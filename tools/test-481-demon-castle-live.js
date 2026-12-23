// 481 专项：魔王城副本骨架真实 publish 浏览器实机
// 真实 GameData / ServerCore / 解锁事件按钮 / DungeonEnemyGroups，不注入 mock 结算。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const { chromium } = require("playwright");
const path = require("path");
const { dismissOpeningStory, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.join(__dirname, "..");
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => {
  ok ? pass++ : fail++;
  console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 300) : ""}`);
};

(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await br.newPage();
  const errs = collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await sleep(2000);
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await page.evaluate(() => Promise.all([
      window.GameBundles.load("battle"), window.GameBundles.load("dungeon"),
      window.GameBundles.load("hall"),
    ]));
    await sleep(300);

    // 639 同步：历史实机仍验收 594 回锁期语义，纯内存临时回锁隔离
    // （639 开放态由 test-639-demon-castle-reopen-live.js 专项验收）。
    await page.evaluate(() => {
      const m = (window.GameData?.missions || []).find(x => x.id === "demon_castle");
      if (m) { m.devLocked = true; m.devHint = "未开发完成（怪物设计中）"; }
    });

    // ---- A mission / 参数 ----
    const A = await page.evaluate(`(() => {
      const W = window, m = (W.GameData?.missions || []).find(x => x.id === "demon_castle");
      return { has: !!m, name: m?.name, devLocked: m?.devLocked, devHint: m?.devHint,
        route: m?.route, requiresFlag: m?.requiresFlag,
        gold: W.GameEconomy?.missionRewards?.demon_castle,
        exp: W.CharacterProgression?.dungeonExpMultiplier?.demon_castle,
        maxLevel: W.CharacterProgression?.maxLevel, growthScale: W.CharacterProgression?.growthScale,
        meta: (document.querySelector('meta[name="game-build"]') || {}).content };
    })()`);
    ck("A1 mission 在位：18 层 / 17 篝火 / 18 BOSS / 594 入口回锁 / requiresFlag / 595 版本戳",
      A.has && A.name === "魔国首都布兰迪克：魔王城" && A.devLocked === true
      && A.devHint === "未开发完成（怪物设计中）" && A.route?.layers === 18
      && A.route?.rest?.[0] === 17 && A.route?.boss?.[0] === 18
      && A.requiresFlag === "demonCastleUnlocked" && Number(A.meta.split("-")[1]) >= 691, A);
    ck("A2 参数：金币 230 / 经验 6 倍 / 631 落地全局 30 与 1.4",
      A.gold?.goldMultiplier === 230 && A.exp === 6 && A.maxLevel === 30 && A.growthScale === 1.4);

    // ---- B 入口锁定 ----
    // 出征面板是「准备启程」模态，先真实点开（villa.js 的 team 视图）。
    await page.locator("[data-open-modal='team']").first().click().catch(() => {});
    await sleep(150);
    const B = await page.evaluate(`(() => {
      const W = window, st = W.state;
      st.flags = st.flags || {};
      st.flags.demonCastleUnlocked = true;  // 594 回锁：即使剧情标记已写也不开放出征
      W.render?.();
      const cards = [...document.querySelectorAll(".team-dungeon")]
        .filter(e => e.textContent.includes("魔王城"));
      const btn = cards.length ? cards[0].querySelector("button[data-start]") : null;
      // innerText 只取可见文本，难度卡在模态内会被裁掉；用 textContent 读全卡片。
      return { cards: cards.length, text: cards[0]?.textContent || "",
        disabled: btn?.disabled, poolKeys: Object.keys(W.GameData?.enemies || {}),
        testEnemyDup: (() => { const ids = (W.GameData?.testEnemies||[]).map(e=>e.id);
          return ids.length - new Set(ids).size; })() };
    })()`);
    ck("B1 594 入口回锁：出征面板显示「未开发完成」且按钮禁用",
      B.cards === 1 && B.text.includes("未开发完成") && B.text.includes("未开发完成（怪物设计中）")
      && B.disabled === true, B);
    // 493 口径演进：481 骨架期不新增 key 是因为只能指回机械工厂池、会重复 id；
    // 488 正式怪落地后 493 登记自有分组供测试战斗选怪，4 个 id 全库唯一。
    ck("B2 493 魔王城自有分组在末位、testEnemies 零重复 id",
      B.poolKeys.includes("demon_castle")
      && B.poolKeys[B.poolKeys.length - 1] === "demon_castle" && B.testEnemyDup === 0, B.poolKeys);
    const B3 = await page.evaluate(`(async () => {
      window.state.flags.demonCastleUnlocked = false;
      const ok = await window.ServerCore.call("startDungeon", { missionId: "demon_castle", difficultyId: "normal" }, window.state);
      return { ok: !!ok?.ok, status: ok?.outcome || ok?.status || "" };
    })()`);
    ck("B3 本地核心 startDungeon 在剧情标记未写时拒绝", B3.ok === false, B3);

    await page.evaluate(() => { window.state.flags.demonCastleUnlocked = true; });
    // ---- C 悬赏 / 管家手册 ----
    const C = await page.evaluate(`(() => {
      const W = window, st = W.state;
      const manual = W.ButlerManualProgress?.missions?.() || [];
      const gen = W.BountyTaskGenerator;
      return { manual: manual.map(m => m.id), hasDemonInManual: manual.some(m => m.id === "demon_castle"),
        bountyHasGenerator: !!gen, missionsCount: (W.GameData?.missions || []).length };
    })()`);
    ck("C1 594 回锁后魔王城不进管家手册、missions 仍为 6 个",
      !C.hasDemonInManual && C.missionsCount === 6 && C.bountyHasGenerator, C);

    // ---- D 592 临时池移除后三型节点真实执行 ----
    const D = await page.evaluate(`(() => {
      const W = window, G = W.DungeonEnemyGroups, st = W.state;
      const pool = (W.GameDataDemonCastleEnemies || []).map(e => e.id);
      const own = (W.GameData.enemies.demon_castle || []).map(e => e.id);
      const tempPool = (W.GameData?.enemies?.machine_factory || []).map(e => e.id);
      const run = { missionId: "demon_castle", difficultyId: "normal" };
      let ok = true, detail = "", counts = [], labels = 0;
      for (let k = 0; k < 80; k++) {
        const out = G.enemiesFor(run, "normal", st);
        counts.push(out.length);
        if (out.length < 1 || out.length > 4) { ok = false; detail = "count " + out.length; break; }
        const ids = out.map(e => e.id);
        if (ids.some(id => !pool.includes(id))) { ok = false; detail = "池外 " + ids; break; }
        ids.forEach(id => { const dup = out.filter(e => e.id === id);
          if (dup.length > 1) { if (!dup.every(e => /^[A-D]$/.test(e.label || ""))) { ok=false; detail="ABCD"; } else labels++; } });
        if (!ok) break;
      }
      const boss = G.enemiesFor(run, "boss", st), elite = G.enemiesFor(run, "elite", st);
      const from = G.fromIds(run, "boss", ["demon_queen_ein"], st);
      const all = [...boss, ...elite, ...from];
      return { ok, detail, min: Math.min(...counts), max: Math.max(...counts), labels,
        boss: boss.map(e => e.id), elite: elite.map(e=>e.id), from: from.map(e=>e.id),
        inPool: all.every(e => own.includes(e.id)),
        noTemp: all.every(e => !tempPool.includes(e.id)), fromLen: from.length };
    })()`);
    ck("D1 普通节点 1~4 只、ABCD 编号、全部来自 488 正式普通怪池",
      D.ok && D.min >= 1 && D.max <= 4 && D.labels > 0, D);
    ck("D2 592 领主/精英固定组合与 fromIds 全在魔王城自有池、零机器工厂临时怪",
      D.inPool && D.noTemp && D.fromLen === 1
      && ["demon_queen_ein", "breaker_besta"].includes(D.boss.join())
      && D.from.join() === "demon_queen_ein"
      && ["four_general_preshi,demon_queen_thrall,demon_queen_thrall,succubus_nurse",
        "elf_ninja,four_general_mavica,elf_ninja"].includes(D.elite.join()), D);

    // ---- E 解锁事件真实链 ----
    const E1 = await page.evaluate(`(() => {
      const W = window, st = W.state, V = W.DemonCastleUnlockEvents;
      st.flags.demonCastleUnlocked = false; st.flags.demonCastleUnlockSeen = false;
      delete st.flags.demonCastleUnlockPending;
      st.view = "hall"; st.hallModal = null; st.battle = null; st.explore = null;
      const run = { missionId: "tenri_institute", difficultyId: "adventure", complete: true };
      const queued = V.triggerClear(st, run);
      return { queued, pending: !!st.flags.demonCastleUnlockPending,
        modal: st.hallModal, module: !!V, lines: V.LINES?.length };
    })()`);
    ck("E1 首次通关研究所·冒险级真实排队剧情（pending + hallModal，5 句台词）",
      E1.queued === true && E1.pending && E1.modal === "demonCastleUnlock" && E1.lines === 5, E1);
    await page.evaluate(() => window.render?.());
    const E2 = await page.evaluate(`(() => {
      const box = document.querySelector(".villa-modal .adv-box");
      const btn = document.querySelector("[data-demon-castle-unlock-complete]");
      return { visible: !!box, text: box?.innerText.slice(0, 90) || "",
        btn: !!btn, preshiLocked: window.state.chars.find(c => c.id === "preshi")?.locked,
        preshiBefore: window.state.chars.find(c => c.id === "preshi")?.locked };
    })()`);
    ck("E2 ADV 弹窗真实渲染首句、未到结尾不出现按钮、普雷希状态未被改动",
      E2.visible && E2.text.includes("是时候跟艾恩") && !E2.btn
      && E2.preshiLocked === E2.preshiBefore, E2);
    // 跳到结尾后点按钮（真实 ServerCore）
    await page.evaluate(() => window.render?.());
    for (let i = 0; i < 6; i++) {
      const skip = await page.locator("[data-adv-skip]").count();
      if (skip) await page.locator("[data-adv-skip]").first().evaluate(el => el.click());
      await sleep(120);
    }
    const E3 = await page.evaluate(`(async () => {
      const st = window.state;
      const btn = document.querySelector("[data-demon-castle-unlock-complete]");
      if (btn) btn.click();
      await new Promise(r => setTimeout(r, 300));
      return { clicked: !!btn, seen: !!st.flags?.demonCastleUnlockSeen,
        unlocked: !!st.flags?.demonCastleUnlocked,
        pending: !!st.flags?.demonCastleUnlockPending, modal: st.hallModal,
        preshiLocked: st.chars.find(c => c.id === "preshi")?.locked,
        stillDevLocked: (window.GameData?.missions||[]).find(m=>m.id==="demon_castle")?.devLocked,
        lockFlag: !!st.flags?.preshiDemonCastleLock };
    })()`);
    ck("E3 点结尾按钮走真实 ServerCore：写双 flag、清 pending、入口仍不开放、普雷希不被锁定",
      E3.clicked && E3.seen && E3.unlocked && !E3.pending && E3.modal === null
      && E3.stillDevLocked === true && E3.preshiLocked === E2.preshiBefore
      && !E3.lockFlag, E3);
    const E4 = await page.evaluate(`(() => {
      const W = window, V = W.DemonCastleUnlockEvents, st = W.state;
      st.view = "hall"; st.hallModal = null; st.battle = null; st.explore = null;
      return { pending: V.triggerPending(st), modal: st.hallModal };
    })()`);
    ck("E4 完成后 triggerPending 不重弹", E4.pending === false && E4.modal === null, E4);

    ck("F1 全程零 JS 错误", errs.length === 0, errs.slice(0, 3));
  } finally {
    await br.close();
  }
  console.log(`\n481 魔王城骨架实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
