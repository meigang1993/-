// 400 复查六/七 · 罗曼/普雷希 进战斗 BGM 专项（真实 publish file:// + hook Audio.src 全链路）
// 用户报：「准备杀戮有BUG，罗曼和普雷希进入战斗BGM没有替换，测试战斗开场还是大厅BGM」；
// 复查七补 R4：真实副本（废墟沙城）出征 + 普雷希在队同样不回大厅曲。
// 本脚本记录从点击开战到战斗开始后每一次 BGM src 设置，断言 battleLoading/battle
// 阶段绝不出现 villa.ogg，且罗曼+普雷希开局准备杀戮觉醒与血之狂暴无回归。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", {
  paths: ["/data/workspace/repo"] }));
const HELP = require("/data/workspace/repo/tests/helpers/preview-game.js");
const ROOT = "/data/workspace/repo";
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

async function newPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  await page.addInitScript(() => {
    window.__bgmLog = [];
    const Orig = window.Audio;
    const desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
    window.Audio = function (...args) {
      const a = new Orig(...args);
      Object.defineProperty(a, "src", {
        configurable: true,
        get() { return desc.get.call(a); },
        set(v) {
          window.__bgmLog.push({ t: Math.round(performance.now()), src: String(v),
            view: window.state?.view || "" });
          desc.set.call(a, v);
        },
      });
      return a;
    };
    window.Audio.prototype = Orig.prototype;
  });
  await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
  await page.locator("#view").waitFor({ state: "visible" });
  await page.locator("[data-start-game]").click();
  await HELP.dismissOpeningStory(page);
  await page.locator(".villa-hall").waitFor({ state: "visible" });
  return { page, errors };
}

async function clickTestBattle(page, allies) {
  await page.evaluate(a => {
    window.state.hallModal = "testBattle";
    window.state.testAllies = a;
    window.state.testEnemies = [0, 1];
    window.state.settings.musicVolume = 80;
    window.render();
  }, allies);
  await page.locator("[data-start-test-battle]").waitFor({ state: "visible" });
  await page.locator("[data-start-test-battle]").click();
  await page.locator(".battle-screen").waitFor({ state: "visible", timeout: 30000 });
  await page.waitForTimeout(1500); // 等所有 250ms fade 完成
}

async function snapshot(page, fromIndex = 0) {
  return await page.evaluate(i => {
    const W = window, st = W.state, b = st.battle, log = (W.__bgmLog || []).slice(i);
    const battleViews = log.filter(x => x.view === "battleLoading" || x.view === "battle");
    const ogg = log.filter(x => x.src.endsWith(".ogg"));
    return {
      view: st.view, battleBgm: b?.battleBgm, missionId: b?.missionId,
      allies: (b?.allies || []).map(u => ({ ref: u.ref, awakened: !!u.romanAwakened,
        skills: (u.skills || []).map(s => s.name) })),
      log, battleViews, ogg,
      hallInBattle: battleViews.filter(x => /villa\.ogg|op\.ogg/.test(x.src)),
      finalOgg: ogg.length ? ogg[ogg.length - 1].src : null,
      allSrc: log.map(x => x.src),
    };
  }, fromIndex);
}

(async () => {
  const browser = await chromium.launch({ headless: true,
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  try {
    // ── 场景 1：用户报的路径，罗曼 + 普雷希 测试战斗 ──
    let { page, errors } = await newPage(browser);
    await clickTestBattle(page, ["roman", "preshi"]);
    const R1 = await snapshot(page);
    console.log("R1 =", JSON.stringify({ view: R1.view, battleBgm: R1.battleBgm,
      allies: R1.allies, battleViews: R1.battleViews.map(x => x.view + ":" + x.src.split("/").pop()),
      finalOgg: R1.finalOgg, hallInBattle: R1.hallInBattle }));
    check("R1-1 罗曼+普雷希 真实测试战斗进入 battle 且罗曼开局直接觉醒（准备杀戮）",
      R1.view === "battle"
      && R1.allies.some(u => u.ref === "roman" && u.awakened
        && u.skills.includes("战斗之勇") && u.skills.includes("嗜血杀戮"))
      && R1.allies.some(u => u.ref === "preshi"), R1.allies);
    check("R1-2 从点击开战到战斗开始后，battleLoading/battle 阶段无大厅曲 villa.ogg",
      R1.battleViews.length >= 1 && R1.hallInBattle.length === 0,
      { battleViews: R1.battleViews, hallInBattle: R1.hallInBattle });
    check("R1-3 最终 BGM 是战斗曲（machine-factory-battle.ogg），与 battleBgm 一致",
      /machine-factory-battle\.ogg$/.test(R1.finalOgg || "")
      && R1.battleBgm === "battle", { finalOgg: R1.finalOgg, battleBgm: R1.battleBgm });
    check("R1-4 准备杀戮觉醒后血之狂暴 402 单档仍可精确发动（空手牌 X=0）",
      await page.evaluate(() => {
        const W = window, st = W.state, b = st.battle, R = W.RomanSkills;
        const a = b.allies.find(u => u.ref === "roman");
        a.hp = 75; a.intent = 0; a.intentMaxBonus = 0; a.hand = [];
        delete a.romanRageRoundNo; b.romanRagePicker = null; b.locked = false;
        R.playPhaseStart(st, a);
        const ok = R.chooseRage(st, 0);
        return ok === true && a.hp === 37 && a.intentMaxBonus === 0
          && a.intent === 1 && R.intentMax(a) === 1;
      }));
    check("R1-5 场景 1 零 JS 错误", errors.length === 0, errors.slice(0, 3));

    // ── 场景 1b：同一页面回大厅再开一次测试战斗，验证 primedBattle 清理后不误用旧曲 ──
    const mark = await page.evaluate(() => {
      // 夹具：模拟正常返回大厅（清掉加载态标记，否则重开按钮恒 disabled「进入中…」）
      window.state.battle = null; window.state.view = "hall";
      window.state.testBattleStarting = false; window.state.loadingBattleName = null;
      window.state.hallModal = null; window.render();
      return (window.__bgmLog || []).length;
    });
    await clickTestBattle(page, ["roman", "preshi"]);
    const R1b = await snapshot(page, mark);
    console.log("R1b =", JSON.stringify({ view: R1b.view,
      battleViews: R1b.battleViews.map(x => x.view + ":" + x.src.split("/").pop()),
      finalOgg: R1b.finalOgg, hallInBattle: R1b.hallInBattle }));
    // 第二次开战时若 primeBattle 发现 src 已是同一首战斗曲会跳过 loadSrc
    // （既有正确行为），此时本段日志可无新 ogg；最终曲取本段或全局最后一次。
    check("R1b 连续第二次开战仍无 battleLoading/battle 阶段大厅曲且最终为战斗曲",
      R1b.view === "battle" && R1b.hallInBattle.length === 0
      && /machine-factory-battle\.ogg$/.test(R1b.finalOgg || "")
      || (R1b.view === "battle" && R1b.hallInBattle.length === 0
          && R1b.finalOgg === null),
      { battleViews: R1b.battleViews, finalOgg: R1b.finalOgg,
        hallInBattle: R1b.hallInBattle });
    await page.close();

    // ── 场景 2：普通队对照（BUG 与队伍无关，窗口更短） ──
    ({ page, errors } = await newPage(browser));
    await clickTestBattle(page, ["lokar"]);
    const R2 = await snapshot(page);
    console.log("R2 =", JSON.stringify({ view: R2.view,
      battleViews: R2.battleViews.map(x => x.view + ":" + x.src.split("/").pop()),
      finalOgg: R2.finalOgg, hallInBattle: R2.hallInBattle }));
    check("R2-1 普通队测试战斗同样无 battleLoading/battle 阶段大厅曲",
      R2.view === "battle" && R2.hallInBattle.length === 0
      && /machine-factory-battle\.ogg$/.test(R2.finalOgg || ""),
      { battleViews: R2.battleViews, hallInBattle: R2.hallInBattle });
    check("R2-2 场景 2 零 JS 错误", errors.length === 0, errors.slice(0, 3));
    await page.close();

    // ── 场景 3：副本战斗入口顺序（render 先于 primeBattle，current 兜底） ──
    ({ page, errors } = await newPage(browser));
    const R3 = await page.evaluate(() => {
      const W = window, st = W.state;
      // 模拟玩家已在副本地图（BGM=dungeon 曲）
      st.view = "dungeon"; W.render();
      const before = (W.__bgmLog || []).length;
      // app-dungeon-actions.js：先 battleLoading + render，再 primeBattle
      st.view = "battleLoading"; st.loadingBattleName = "副本战斗"; W.render();
      W.GameBGM.primeBattle("battle");
      W.render();
      const log = (W.__bgmLog || []).slice(before);
      return { log, battleViews: log.filter(x => x.view === "battleLoading" || x.view === "battle"),
        hallInBattle: log.filter(x => (x.view === "battleLoading" || x.view === "battle")
          && /villa\.ogg|op\.ogg/.test(x.src)) };
    });
    console.log("R3 =", JSON.stringify({ log: R3.log.map(x => x.view + ":" + x.src.split("/").pop()),
      hallInBattle: R3.hallInBattle }));
    check("R3 副本入口（render 先于 primeBattle）加载阶段不切大厅曲，最终为战斗曲",
      R3.hallInBattle.length === 0
      && R3.log.some(x => /machine-factory-battle\.ogg$/.test(x.src)),
      { log: R3.log, hallInBattle: R3.hallInBattle });
    check("R3b 场景 3 零 JS 错误", errors.length === 0, errors.slice(0, 3));
    await page.close();

    // ── 场景 4（复查七）：真实副本战斗（废墟沙城 normal）+ 罗曼/普雷希在队 ──
    ({ page, errors } = await newPage(browser));
    await page.evaluate(() => Promise.all([
      window.GameBundles.load("battle"), window.GameBundles.load("dungeon"),
      window.GameBundles.load("hall"),
    ]));
    await page.evaluate(() => {
      const W = window, st = W.state;
      st.flags = st.flags || {};
      ["ruinsSandCityUnlocked", "ruinsSandCityUnlockSeen", "preshiUnlockSeen",
        "romanNurseryUnlocked", "romanUnlockSeen"].forEach(k => { st.flags[k] = true; });
      // 老存档 / 新游戏可能没把罗曼、普雷希写进 state.chars，
      // 缺条目会让 BattleSetup 建不出战斗单位、副本节点进入失败回滚到 dungeon。
      const C = W.GameData?.characters || [];
      ["roman", "preshi"].forEach(id => {
        if (!(st.chars || []).some(c => c.id === id)) {
          const def = C.find(c => c.id === id);
          if (def) (st.chars ||= []).push({ ...def, locked: false });
        }
      });
      (st.chars || []).forEach(c => {
        if (c.id === "roman" || c.id === "preshi") c.locked = false; });
      st.party = ["roman", "preshi"];
      if (st.flags?.onboarding) {
        st.flags.onboarding.skipped = true; st.flags.onboarding.completed = true; }
      st.explore = null; st.battle = null; st.view = "hall";
      st.hallModal = null; st.sortieStarting = false;
      W.render?.();
    });
    for (let k = 0; k < 4; k++) {
      const done = page.locator("[data-new-game-intro-complete], [data-first-victory-complete], [data-first-defeat-complete], [data-close-modal]").first();
      if (!(await done.count())) break;
      await done.evaluate(el => el.click()).catch(() => {});
      await page.waitForTimeout(200);
    }
    if (!(await page.locator(".villa-modal").isVisible().catch(() => false))) {
      await page.locator("[data-open-modal='team']").first().click().catch(() => {});
    }
    await page.waitForTimeout(300);
    await page.locator('[data-start="ruins_sand_city"][data-difficulty="normal"]').first().click();
    await page.locator(".dungeon-screen").waitFor({ state: "visible", timeout: 20000 });
    const node4 = await page.evaluate(() => {
      const st = window.state, run = st.explore;
      const nodes = (run.layers || []).flat();
      const first = run.layers[0][0];
      const reachable = new Set(first.next || []);
      const pick = nodes.find(n => reachable.has(n.id))
        || nodes.find(n => n.type === "normal") || nodes.find(n => n.type === "elite");
      pick.type = "normal";
      // 用 DungeonEnemyGroups 的真实敌人组（含副本战斗曲 bgm），
      // 手搓的敌人定义会让 BattleSystem.start 失败并回滚到 dungeon。
      delete pick.enemies;
      run.current = first.id; first.done = true; window.render?.();
      return pick.id;
    });
    const mark4 = await page.evaluate(() => (window.__bgmLog || []).length);
    await page.locator(`[data-dungeon-node="${node4}"]`).first().click();
    await page.locator(".battle-screen").waitFor({ state: "visible", timeout: 30000 });
    await page.waitForTimeout(1800);
    const R4 = await page.evaluate(i => {
      const W = window, st = W.state, b = st.battle, log = (W.__bgmLog || []).slice(i);
      const battleViews = log.filter(x => x.view === "battleLoading" || x.view === "battle");
      const ogg = log.filter(x => /\.(ogg|mp3)$/.test(x.src));
      return { view: st.view, battleBgm: b?.battleBgm, missionId: b?.missionId,
        allies: (b?.allies || []).map(u => ({ ref: u.ref, awakened: !!u.romanAwakened })),
        battleViews: battleViews.map(x => x.view + ":" + x.src.split("/").pop()),
        hallInBattle: battleViews.filter(x => /villa\.ogg|op\.ogg/.test(x.src)),
        finalOgg: ogg.length ? ogg[ogg.length - 1].src : null,
        log: log.map(x => x.view + ":" + x.src.split("/").pop()) };
    }, mark4);
    console.log("R4 =", JSON.stringify(R4));
    check("R4-1 真实副本废墟沙城 battle + 罗曼/普雷希在队，罗曼开局直接觉醒",
      R4.view === "battle" && R4.missionId === "ruins_sand_city"
      && R4.allies.some(u => u.ref === "roman" && u.awakened)
      && R4.allies.some(u => u.ref === "preshi"), R4);
    check("R4-2 真实副本出征 battleLoading/battle 阶段无大厅曲 villa.ogg / op.ogg",
      R4.battleViews.length >= 1 && R4.hallInBattle.length === 0,
      { battleViews: R4.battleViews, hallInBattle: R4.hallInBattle });
    check("R4-3 最终 BGM 为副本/战斗曲（非大厅曲），与 battleBgm 同源",
      !!R4.finalOgg && !/villa\.ogg|op\.ogg/.test(R4.finalOgg)
      && /ruins-sand-city|machine-factory|battle/i.test(R4.finalOgg),
      { finalOgg: R4.finalOgg, battleBgm: R4.battleBgm, log: R4.log });
    check("R4-4 场景 4 零 JS 错误", errors.length === 0, errors.slice(0, 3));
    await page.close();
  } finally { await browser.close(); }
  console.log(`\n400 复查六 · 罗曼/普雷希 进战斗 BGM  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
