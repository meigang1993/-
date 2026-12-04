// 实机：神奇怀表（时停）对研究所精英技能是否真的失效。
// 真实 publish bundle + Chromium + 真实 BattleSetup.create / MieryulaSkills。
//
// 修复前：帕琦琦的梦判定 / 梦无效化 / 梦穴突袭、杰明的射线每回合雷伤都在
// 「别人的回合里由敌方发动」，通用中枢按当前行动单位判时停拦不到，时停期间
// 仍照常播台词、结算伤害。本测试在时停前 / 时停后 / 解除后各跑一遍四个入口，
// 断言「平时能发动 → 时停全失效 → 解除后恢复」。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
require("./repository-toolchain");
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.goto("file://" + path.join(ROOT, "publish/index.html"),
    { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData,
    null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
    window.GameBundles.load("dungeon"),
  ]));
  await page.waitForFunction(() => !!window.BattleSetup && !!window.MieryulaSkills
    && !!window.MieryulaTimeStop && !!window.TenriPakikiCombat
    && !!window.TenriJaminCombat && !!window.DungeonEnemyGroups,
    null, { timeout: 30000 });

  const out = await page.evaluate(async () => {
    const W = window, R = {};
    const state = W.state;
    state.chars = (W.GameData.characters || []).map(c => ({ ...c }));
    state.party = ["ophelia"];
    state.deck = Array.from({ length: 240 }, (_, i) => ({
      name: "牌" + i, suit: ["♠", "♥", "♣", "♦"][i % 4], type: "tactic", text: "" }));
    state.explore = null; state.view = "hall"; state.log = []; state.battleLog = [];
    state.resources = { relics: [] }; state.equipment = {}; state.testEquipment = {};
    state.testRelics = []; state.testCards = []; state.testBattleStarting = false;
    state.hallModal = null;
    state.settings = Object.assign({}, state.settings || {}, { manualResponse: false });
    delete state.battle;
    W.GameAssets = Object.assign({}, W.GameAssets, { preloadBattle: () => Promise.resolve([]) });
    W.BattleEffects = Object.assign({}, W.BattleEffects, {
      whenIdle: () => Promise.resolve(true),
      play: async (s, commit) => { try { return commit?.(); } catch (e) { return false; } },
      recover: () => {},
    });
    W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
    W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
    W.GameBGM = Object.assign({}, W.GameBGM,
      { unlock: () => {}, update: () => {}, playCurrent: () => {},
        suspend: () => {}, resume: () => {} });

    let lines = [], logs = [];
    const origSkill = W.BattleLines.skill, origLog = W.BattleLog.add;
    W.BattleLines.skill = function (s, unit, name, target) {
      lines.push({ unit: unit?.name || unit?.id, name });
      return origSkill?.apply(this, arguments);
    };
    W.BattleLog.add = function (s, text) { logs.push(String(text)); return origLog?.apply(this, arguments); };

    // 研究所精英战：防爆队 + 帕琦琦 + 突击队
    const group = W.DungeonEnemyGroups.fromIds(
      { missionId: "tenri_institute", difficultyId: "normal" }, "elite",
      ["tenri_guard", "tenri_pakiki", "tenri_assault"], state);
    await W.BattleSetup().create(state, "tenri_institute", null,
      { enemies: group, test: true, allyIds: ["ophelia"], isCurrent: () => true });
    const b = state.battle;
    const pakiki = b.enemies.find(e => e.ai === "tenri_pakiki" || e.id === "tenri_pakiki");
    const player = b.allies[0];
    // 补一个杰明作为射线施加者
    const jamin = { uid: "e_jamin", side: "enemy", id: "tenri_jamin", ai: "tenri_jamin",
      name: "魔王军枪炮师杰明", hp: 400, maxHp: 400, statuses: [], hand: [], block: 0,
      stats: { attack: 30, magic: 10, speed: 20 } };
    b.enemies.push(jamin);
    const caster = { uid: "a_mieryula", side: "ally", ref: "mieryula", id: "mieryula",
      name: "米尔尤拉", hp: 60, maxHp: 60, statuses: [], hand: [], stats: {} };
    b.allies.push(caster);

    const triggers = W.BattleStatusCardTriggers;
    const origJudge = triggers?.drawJudge;
    if (triggers) triggers.drawJudge = () => ({ card: { name: "判定牌", suit: "♥" }, ok: true });

    function probe() {
      lines.length = 0; logs.length = 0;
      delete player.pakikiDream; delete player.jaminRay;
      player.pakikiSensitive = 0;
      const res = {};
      // A 梦穴突袭（玩家用实体消耗牌）
      const consume = { name: "治疗药水", type: "consume", suit: "♥", power: 0 };
      try { W.TenriPakikiCombat.interceptConsume(state, player, b.enemies[0], consume,
        { useVirtualKill: () => {} }); } catch (e) { res.errA = String(e); }
      res.A = lines.some(x => x.name === "梦穴突袭");
      lines.length = 0;
      // B 快乐梦境·无效（带梦标记对帕琦琦用实体牌）
      player.pakikiDream = { sourceUid: pakiki?.uid, sourceName: pakiki?.name || "帕琦琦" };
      const entity = { name: "杀（普攻）", type: "slash", suit: "♠", power: 0, scale: "attack" };
      try { res.Braw = W.TenriPakikiCombat.interceptCard(state, player, pakiki, entity); }
      catch (e) { res.errB = String(e); }
      res.B = lines.some(x => x.name === "快乐梦境·无效");
      lines.length = 0;
      // C 快乐梦境红判（准备阶段）
      try { W.TenriPakikiCombat.prepare(state, player, { directDamage: () => ({ hpLoss: 1 }) }); }
      catch (e) { res.errC = String(e); }
      res.C = lines.some(x => x.name && x.name.startsWith("快乐梦境"));
      lines.length = 0; logs.length = 0;
      // D 卫星射线每回合雷伤（准备阶段）
      player.jaminRay = { sourceUid: jamin.uid, sourceSide: "enemy",
        sourceName: jamin.name, attack: 30 };
      try { W.TenriJaminCombat.prepare(state, player, { directDamage: () => ({ hpLoss: 1 }) }); }
      catch (e) { res.errD = String(e); }
      res.D = logs.some(x => x.includes("射线"));
      delete player.jaminRay; delete player.pakikiDream;
      return res;
    }

    R.before = probe();
    W.MieryulaSkills.handleSpecialCard(state, caster, caster,
      { name: "神奇怀表", mieryulaTimeStop: true }, {}, {});
    R.marked = b.enemies.filter(e => (e.statuses || []).includes("时停")).map(e => e.id);
    R.targetLines = (b.animQueue || []).filter(e => e?.type === "targetLine")
      .map(e => ({ name: e.cardName, uids: e.targetUids || [e.targetUid] }));
    R.after = probe();
    W.MieryulaTimeStop.clear(state);
    R.restored = probe();

    if (triggers) triggers.drawJudge = origJudge;
    W.BattleLines.skill = origSkill;
    W.BattleLog.add = origLog;
    return R;
  });

  let pass = 0, fail = 0;
  const ck = (name, cond, extra = "") => {
    if (cond) { pass++; console.log(`  ✅ ${name}`); }
    else { fail++; console.log(`  ❌ ${name}${extra ? "  ← " + extra : ""}`); }
  };
  console.log("神奇怀表 × 研究所怪物 时停实机");
  ck("研究所 4 名敌方全部被标记时停", out.marked.length === 4,
    JSON.stringify(out.marked));
  ck("目标线一次画到全体研究所怪物",
    out.targetLines.some(x => x.name === "神奇怀表" && x.uids.length === 4),
    JSON.stringify(out.targetLines));
  const keys = ["A", "B", "C", "D"];
  const names = { A: "梦穴突袭", B: "快乐梦境·无效", C: "快乐梦境判定", D: "卫星射线每回合雷伤" };
  for (const k of keys) {
    ck(`${names[k]}：时停前发动 / 时停中不发动 / 解除后恢复`,
      out.before[k] === true && out.after[k] === false && out.restored[k] === true,
      JSON.stringify({ before: out.before[k], after: out.after[k], restored: out.restored[k] }));
  }
  ck("实机过程零 JS 错误", errors.length === 0, errors.slice(0, 3).join(" | "));
  console.log(`\n  通过 ${pass} / ${pass + fail}`);
  await browser.close();
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e); process.exit(1); });
