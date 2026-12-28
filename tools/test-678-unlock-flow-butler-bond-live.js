// 678 真实 publish 实机：解锁流程端到端（击败→回大厅自动弹→完成/X→孕育殿堂兑换）、
// 管家手册 41 分母、羁绊任务池对新三角色覆盖。真实 DOM 点击 + 真实 ServerCore 链。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass += 1; console.log("OK " + n); } else { fail += 1; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 900) : "")); } };

(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    // ---------- 0. 干净前置 ----------
    await p.evaluate(() => {
      const s = window.state;
      s.chars.forEach(c => { c.locked = !(c.id === "lokar" || c.id === "besta_doll" || c.id === "angelica"); });
      // 安洁莉卡已解锁是 677 前置；把她的既有「别墅重逢」剧情记为已完成，
      // 否则 HallUnlockEvents.triggerAll 会先弹 lukaUnlock（属正常既有链，不是 677 缺陷）。
      s.flags = { lukaUnlockSeen: true }; s.defeatedElites = []; s.unlockEvents = { version: 2, completed: {} };
      s.bounties = []; s.pendingBountyRewards = []; s.butlerManual = false; s.butlerTab = "boss";
      s.party = ["lokar", "angelica"]; s.adv = null; s.hallModal = null;
      s.battle = null; s.explore = null; s.view = "hall"; s.resources.essence = 0;
      window.render?.();
    });
    await sleep(200);

    // ---------- A. 真实触发链：击败盖伊 → 回大厅自动排队弹窗 ----------
    const A = await p.evaluate(() => {
      const s = window.state;
      s.defeatedElites.push("four_general_guy");
      window.render?.();
      return { modal: s.hallModal, pending: !!s.flags.dargalisCaravanUnlockPending,
        party: [...s.party], angelica: !s.chars.find(c => c.id === "angelica").locked,
        defeated: s.defeatedElites.includes("four_general_guy") };
    });
    ck("A1 安洁莉卡在队 + 首次击败盖伊后回大厅自动排 dargalisCaravanUnlock（不手设 hallModal）",
      A.modal === "dargalisCaravanUnlock" && A.pending && A.party.includes("angelica")
      && A.angelica && A.defeated, A);
    const dlg = p.locator(".villa-modal .adv-event");
    ck("A2 剧情弹窗真实渲染（标题/说话人/完成按钮/X）",
      (await dlg.locator("h2").textContent() || "").includes("霸龙王子来访")
      && (await dlg.locator(".adv-name").textContent() || "").includes("达尔格力斯")
      && await p.locator(".villa-modal .info-close[data-close-modal]").count() === 1);
    await p.locator("[data-adv-skip]").click();
    ck("A3 完成按钮可点击", await p.locator("[data-dargalis-caravan-unlock-complete]").count() === 1);
    await p.locator("[data-dargalis-caravan-unlock-complete]").click();
    await sleep(350);
    const A4 = await p.evaluate(() => {
      const s = window.state;
      return { modal: s.hallModal, dargalis: !s.chars.find(c => c.id === "dargalis").locked,
        swordFlag: !!s.flags.virtualDragonSwordNurseryUnlocked,
        seen: !!s.flags.dargalisCaravanUnlockSeen,
        completed: !!s.unlockEvents?.completed?.dargalis_caravan,
        swordLocked: s.chars.find(c => c.id === "virtual_dragon_sword")?.locked };
    });
    ck("A4 完成按钮真解锁达尔格力斯并开虚龙剑 160 兑换（进度全写、虚龙剑仍锁定）",
      A4.modal === null && A4.dargalis && A4.swordFlag && A4.seen && A4.completed && A4.swordLocked, A4);
    const A5 = await p.evaluate(() => { window.state.view = "hall"; window.render?.(); return window.state.hallModal; });
    ck("A5 完成后 render 不重弹", A5 === null, { modal: A5 });

    // ---------- B. 孕育殿堂真实花 160 精华兑换虚龙剑 ----------
    const B0 = await p.evaluate(() => {
      const s = window.state;
      s.resources.essence = 200; s.view = "nursery"; window.render?.();
      const btn = document.querySelector('[data-unlock="virtual_dragon_sword"]');
      return { has: !!btn, disabled: btn?.disabled, cost: s.chars.find(c => c.id === "virtual_dragon_sword")?.unlockCost,
        flag: s.chars.find(c => c.id === "virtual_dragon_sword")?.unlockFlag };
    });
    ck("B1 剧情完成后孕育殿堂出现虚龙剑 160 唤醒按钮（可点、unlockFlag 同源）",
      B0.has && !B0.disabled && B0.cost === 160 && B0.flag === "virtualDragonSwordNurseryUnlocked", B0);
    await p.locator('[data-unlock="virtual_dragon_sword"]').click();
    await sleep(350);
    const B2 = await p.evaluate(() => {
      const s = window.state, c = s.chars.find(x => x.id === "virtual_dragon_sword");
      return { unlocked: !c.locked, essence: s.resources.essence, flash: s.codexFlashId };
    });
    ck("B2 点唤醒真实扣 160 精华并解锁虚龙剑", B2.unlocked && B2.essence === 40 && B2.flash === "virtual_dragon_sword", B2);

    // ---------- C. 切尔西：击败贝丝妲 → 回大厅自动排队 → 点 X 解锁 ----------
    const C1 = await p.evaluate(() => {
      const s = window.state;
      s.view = "hall"; s.defeatedElites.push("breaker_besta"); s.hallModal = null;
      window.render?.();
      return { modal: s.hallModal, pending: !!s.flags.chelseaUnlockPending };
    });
    ck("C1 首次击败破灭者贝丝妲后回大厅自动排 chelseaArrivalUnlock",
      C1.modal === "chelseaArrivalUnlock" && C1.pending, C1);
    ck("C2 剧情弹窗与 X 按钮渲染",
      (await dlg.locator("h2").textContent() || "").includes("月光公主来访")
      && await p.locator(".villa-modal .info-close[data-close-modal]").count() === 1);
    await p.locator(".villa-modal .info-close[data-close-modal]").click();
    await sleep(350);
    const C3 = await p.evaluate(() => {
      const s = window.state;
      return { modal: s.hallModal, chelsea: !s.chars.find(c => c.id === "chelsea").locked,
        seen: !!s.flags.chelseaUnlockSeen, completed: !!s.unlockEvents?.completed?.chelsea_arrival };
    });
    ck("C3 点 X 等价完成：切尔西真解锁且标记/进度全写",
      C3.modal === null && C3.chelsea && C3.seen && C3.completed, C3);

    // ---------- D. 管家手册 ----------
    const D = await p.evaluate(() => {
      const s = window.state, P = window.ButlerManualProgress;
      const list = P.heroList(s), overall = P.overall(s);
      const expected = (window.GameData.characters || []).length;
      s.butlerManual = true; s.butlerTab = "hero"; s.view = "hall"; window.render?.();
      const grid = [...document.querySelectorAll(".butler-hero-grid .butler-hero")];
      return { total: list.length, overallTotal: overall.heroes.total, expected,
        ids: ["dargalis", "virtual_dragon_sword", "chelsea"].map(id => list.some(h => h.id === id)),
        unlocked: ["dargalis", "virtual_dragon_sword", "chelsea"].map(id => list.find(h => h.id === id)?.unlocked),
        arts: ["dargalis", "virtual_dragon_sword", "chelsea"].map(id => list.find(h => h.id === id)?.art),
        domCount: grid.length, domNames: grid.map(g => g.querySelector("b")?.textContent),
        sum: document.querySelector(".butler-sum")?.textContent };
    });
    ck("D1 管家手册魅魔目标分母按角色模板同源且三新角色全部在表（已解锁态正确）",
      D.expected === 42 && D.total === D.expected && D.overallTotal === D.expected
      && D.ids.every(Boolean) && D.unlocked.every(Boolean)
      && D.arts.every(a => /\.webp$/.test(a || "")), D);
    ck("D2 手册 DOM 渲染全角色格、含三角色名与「已满级 X / 总数」",
      D.domCount === D.expected && ["达尔格力斯", "虚龙剑", "切尔西"].every(n => D.domNames.includes(n))
      && new RegExp("已满级：\\d+ \\/ " + D.expected).test(D.sum || ""), { domCount: D.domCount, sum: D.sum });

    // ---------- E. 羁绊任务 ----------
    const E = await p.evaluate(() => {
      const s = window.state, T = window.BountyTasks;
      const G = window.BountyTaskGenerator({ prepareTask: T.prepareTask });
      s.butlerManual = false; s.bounties = []; window.BountySystem?.ensure?.(s);
      const current = s.bounties.map(t => ({ type: t.type, charId: t.charId, missionId: t.missionId }));
      const bondValid = current.filter(t => t.type === "bond")
        .every(t => G.isUnlockedBond(s, t));
      // 反复生成统计：解锁后的三角色必须都能被抽进 bond 池
      const seen = new Set(); const invalid = [];
      for (let i = 0; i < 400; i += 1) {
        const t = T.generate(s, { hunt: new Set(), bond: new Set() });
        if (!t) continue;
        if (t.type === "bond") {
          seen.add(t.charId);
          if (!G.isUnlockedBond(s, t)) invalid.push(t.charId);
        }
      }
      return { count: s.bounties.length, max: T.maxCount(s), current,
        bondValid, invalid, seen: [...seen], newThree: ["dargalis", "virtual_dragon_sword", "chelsea"] };
    });
    ck("E1 赏金任务 ensure 生成有效任务、bond 任务对应角色均已解锁",
      E.count > 0 && E.count <= E.max && E.bondValid, E);
    ck("E2 羁绊任务池覆盖三位新角色（400 次真实生成抽样）且 isUnlockedBond 全有效",
      E.newThree.every(id => E.seen.includes(id)) && E.invalid.length === 0, E);

    // ---------- F. 服务端纵深：剧情未完成时不得直调兑换虚龙剑 ----------
    const F = await p.evaluate(async () => {
      const s = window.state;
      const c = s.chars.find(x => x.id === "virtual_dragon_sword");
      c.locked = true; s.flags.virtualDragonSwordNurseryUnlocked = false; s.resources.essence = 200;
      const r = await window.ServerCore.call("unlockChar", { id: "virtual_dragon_sword" }, s);
      return { ok: r?.ok, changed: r?.changed, locked: c.locked, essence: s.resources.essence };
    });
    ck("F1 剧情未开放时服务端拒绝直调兑换虚龙剑（与 roman/muzan 同口径）",
      !(F.changed || F.ok) || F.locked, F);

    const bad = HELP.relevantErrors(errors);
    ck("G1 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 1200));
    fail += 1;
  } finally { await br.close(); }
  console.log(`\n678 解锁流程 / 管家手册 / 羁绊任务实机  ${pass} 通过 / ${fail} 失败`);
  if (fail) process.exit(1);
})();
