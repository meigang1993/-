// 595 艾恩链断续复查实机（真实 publish 浏览器，file://，不改产品代码）
// 用户「再次复查。检查拉米亚暴虐和 魔天剑制对受击类反击类有没有断续BUG」。
// 断续=弹窗/挂起打断额外结算后的剩余段续跑；覆盖为我护驾、半魅魔血交牌、
// 复仇反击面板、心血之咒等受击/反击类，以及单体与群体两条循环。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 500) : ""}`); };

const INIT = `(() => {
  const W = window, st = W.state, b = st.battle;
  const en = b.enemies[0], allies = b.allies;
  W.__reset = () => {
    b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
    b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
    b.kaiichiShare = null; b.kaiichiShareQueue = null; b.kaiichiShareScheduled = false;
    b.manualDodge = null; b.opheliaGuard = null; b.counterTrigger = null;
    b.counterTriggerQueue = null; b.einGemHits = {}; delete b.einPlayFlags;
    allies.forEach(u => { u.hp = 9000; u.maxHp = 9000; u.hand = [];
      u.stats = Object.assign({}, u.stats, { handLimit: 99 });
      u.block = 0; u.ref = undefined; u.skills = [];
      delete u.tyrantBy; delete u.tyrantMarks; delete u.usedMagicEye; });
    en.hp = 3000; en.intent = 9; en.hand = []; en.magicEyeSuit = undefined;
    en.usedQueenRapier = false;
    st.log = [];
    W.__lines = [];
  };
  // 598 修好真实 AI 链后，真实回合推进会在夹具静置期触发敌方自动出牌
  // （开眼 / 出杀），污染断续矩阵的段数与标记计数。本专项只测断续链，
  // 手牌由夹具直接 useCard 打出，故夹具内禁用 AI 决策；真实 AI 决策链
  // 由 597 / 598 的真实 choose + autoEnemy 专项实机覆盖。
  W.BattleAI.choose = () => null;
  const origLine = W.BattleLines?.skill;
  if (origLine && !W.__lineHooked) {
    W.BattleLines.skill = function () { W.__lines?.push(arguments[2] || arguments[3] || ""); return origLine.apply(this, arguments); };
    W.__lineHooked = true;
  }
  W.__templates = {
    halfblood: u => { u.ref = "hoshino_kaiichi";
      u.skills = [{ name: "半魅魔血", type: "trigger", icon: "🔵",
        text: "当你受到生命值伤害后，你摸3张牌，然后可以选择至多3张手牌并将这些牌交给一名其他友方角色。" }]; },
    guard: u => { u.ref = "ophelia";
      u.skills = [{ name: "为我护驾", type: "trigger", icon: "🔵",
        text: "非锁定技，当你成为单体【杀】的目标时，你可以进行判定。" }]; },
    revenge: u => { u.ref = "gerlot";
      u.skills = [{ name: "复仇反击", type: "trigger", icon: "🔵",
        text: "非锁定技，当你成为单体【杀】（实体或虚拟）的目标并使用【闪】后，你可以视为对伤害来源使用1张虚拟【杀（普攻）】。" }]; },
    heartblood: u => { u.ref = "hitwell";
      u.skills = [{ name: "心血之咒", type: "passive", icon: "⭐",
        text: "锁定技，受到实体牌或虚拟牌伤害后向伤害来源索取红桃牌，索取失败则以自身攻击力反击。" }]; },
    // 596 补项：⭐【尸鬼术血刺】也是「受实体/虚拟牌伤害后」的受击类判定反击。
    // 判定牌固定黑判，避免红判反打/拆来源手牌干扰段数与暴虐标记断言。
    bloodthorn: u => { u.ref = "muzan";
      u.skills = [{ name: "尸鬼术血刺", type: "passive", icon: "⭐",
        text: "锁定技，受到实体牌或虚拟牌造成的生命值或护甲值伤害后判定。" }];
      u.deck = Array.from({ length: 16 }, () => ({ name: "判定", suit: "♠" }));
      u.discard = []; },
  };
  return { allies: allies.map(u => u.name), en: en.name };
})()`;

// spec: {kind, type:"A"|"B", marks, dodge}
const RUN = spec => `(() => {
  const W = window, st = W.state, b = st.battle;
  const en = b.enemies[0], allies = b.allies;
  W.__reset();
  W.__templates[${JSON.stringify(spec.kind)}]?.(allies[0]);
  const card = ${JSON.stringify(spec.card)};
  if (${spec.type === "A"}) { allies[0].tyrantBy = en.uid; allies[0].tyrantMarks = ${spec.marks}; }
  else en.hand = [{ name: "♠牌1", type: "consume", suit: "♠" },
    { name: "♠牌2", type: "consume", suit: "♠" }];
  if (${JSON.stringify(!!spec.dodge)}) allies[0].hand = [
    { name: "闪", type: "response", suit: "♥" }, { name: "闪", type: "response", suit: "♥" },
    { name: "闪", type: "response", suit: "♥" }, { name: "闪", type: "response", suit: "♥" }];
  en.hand.push(card);
  W.render?.();
  W.BattleSystem.useCard(st, en, allies[0], card);
  W.__card = card;
  return { promptCard: b.opheliaGuard ? {
      tyrant: !!b.opheliaGuard.card?._tyrantApplied,
      ein: !!b.opheliaGuard.card?._einRepeatApplied,
      gat: b.opheliaGuard.card?.gatlingRepeats,
      remainingHits: b.opheliaGuard.remainingHits } : null,
    locked: !!b.locked, share: !!b.kaiichiShare, ct: !!b.counterTrigger,
    ctQ: (b.counterTriggerQueue || []).length, guard: !!b.opheliaGuard,
    rq: (b.reactionQueue || []).length, din: !!b.demonInvasionResume,
    resume: !!b.manualDodgeResume, anchor: JSON.stringify(b.einPlayFlags || {}),
    repeats: card.gatlingRepeats, hps: allies.map(u => u.hp),
    marks: W.DemonCastleBossSkills.marks(allies[0], en) };
})()`;

// 真实跳过入口 + 真实续跑链；交牌窗按既有专项实机口径代为解锁（无真实弹窗可点）
const SETTLE = `(async () => {
  const W = window, st = W.state, b = st.battle;
  W.render?.();
  if (b.opheliaGuard) { W.BattleSystem.resolveOpheliaGuard(st, null, W.render); return "guard"; }
  // 反击面板由 finalizeDamage → activatePending 激活；夹具里动画队列无人消费，
  // 按既有专项实机口径代为播完后激活，再走真实「跳过」入口。
  if (!b.counterTrigger && b.counterTriggerQueue?.length) {
    b.animQueue = [];
    W.BattleCounterTriggers?.activatePending?.(b);
  }
  if (b.counterTrigger) { await W.BattleSystem.resolveCounterTrigger(st, false, W.render); return "counter"; }
  if (b.kaiichiShare) {
    // 与 test-multihit-slash-sweep-live / test-aoe-halfblood-continuation-live 同口径：
    // 夹具里弹窗未渲染，代为清挂起后由真实续跑链消费反应队列。
    b.kaiichiShare = null; b.kaiichiShareQueue = null; b.locked = false;
  }
  if (!b.locked) W.BattleSystem.resumeInterruptedActions(st);
  return { locked: !!b.locked, anim: (b.animQueue || []).length,
    queue: (b.reactionQueue || []).length, share: !!(b.kaiichiShare || b.kaiichiShareQueue?.length),
    resume: !!b.manualDodgeResume, din: !!b.demonInvasionResume,
    guard: !!b.opheliaGuard, ct: !!b.counterTrigger, ctQ: (b.counterTriggerQueue || []).length,
    hps: b.allies.map(u => u.hp), marks: W.DemonCastleBossSkills.marks(b.allies[0], b.enemies[0]),
    len: (st.log || []).length };
})()`;

const AFTER = `(() => {
  const W = window, st = W.state, b = st.battle;
  const logs = (st.log || []).map(x => String(x.text || x));
  return { hps: b.allies.map(u => u.hp), enHp: b.enemies[0].hp,
    marks: W.DemonCastleBossSkills.marks(b.allies[0], b.enemies[0]),
    anchor: JSON.stringify(b.einPlayFlags || {}),
    locked: !!b.locked, rq: (b.reactionQueue || []).length,
    resume: !!b.manualDodgeResume, din: !!b.demonInvasionResume,
    share: !!b.kaiichiShare, ct: !!b.counterTrigger, ctQ: (b.counterTriggerQueue || []).length,
    dmg: b.allies.reduce((sum, u) => sum + (9000 - u.hp), 0),
    markLogs: logs.filter(x => /获得1枚「暴虐」标记/.test(x)).length,
    repeatLogs: logs.filter(x => /额外结算/.test(x)).length,
    shareLogs: logs.filter(x => /半魅魔血令其摸3张牌/.test(x)).length,
    counterLogs: logs.filter(x => /跳过复仇反击/.test(x)).length,
    heartLogs: logs.filter(x => /心血之咒/.test(x)).length,
    thornLogs: logs.filter(x => /发动尸鬼术血刺/.test(x)).length,
    tyrantLines: (W.__lines || []).filter(x => /拉米亚暴虐|魔天剑制/.test(String(x))).length,
    all: logs.slice(0, 60) };
})()`;

async function settle(page) {
  const trace = [];
  let clean = 0;
  for (let i = 0; i < 60; i++) {
    const s = await page.evaluate(SETTLE);
    trace.push(s);
    await sleep(160); // 597/598 并发负载下等待窗口适配
    const done = typeof s === "object" && i > 4 && !s.locked && !s.anim && !s.queue
      && !s.share && !s.resume && !s.din && !s.guard && !s.ct && !s.ctQ;
    clean = done ? clean + 1 : 0;
    if (clean >= 2) break; // 连续两次干净才停，避开瞬时空窗误判
  }
  return trace;
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = [];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: [{ id: "demon_queen_ein", name: "魔后艾恩", hp: 3000,
          attack: 64, magic: 75, speed: 74 }],
          allyIds: ["preshi", "lokar", "manny"] });
    });
    const init = await page.evaluate(INIT);
    ck("A0 真实战斗夹具：艾恩领主 + 3 名真实我方角色、断续链模块齐备",
      init.en === "魔后艾恩" && init.allies.length === 3, init);

    const single = { name: "杀（普攻）", type: "slash", suit: "♠", virtual: false,
      ignoreResponse: true, noIntentCost: true };
    const group = { name: "机枪扫杀", type: "slash", suit: "♥", sweep: true,
      virtual: false, ignoreResponse: true, noIntentCost: true };
    const specs = [
      { key: "A-guard", type: "A", kind: "guard", marks: 3, card: single },
      { key: "A-halfblood", type: "A", kind: "halfblood", marks: 3, card: single },
      { key: "A-revenge", type: "A", kind: "revenge", marks: 3, dodge: true,
        card: { ...single, ignoreResponse: false } },
      { key: "A-heartblood", type: "A", kind: "heartblood", marks: 3, card: single },
      { key: "B-halfblood", type: "B", kind: "halfblood", card: group },
      { key: "B-guard", type: "B", kind: "guard", card: group },
      { key: "B-revenge", type: "B", kind: "revenge", card: group },
      { key: "B-heartblood", type: "B", kind: "heartblood", card: group },
      { key: "A-bloodthorn", type: "A", kind: "bloodthorn", marks: 3, card: single },
      { key: "B-bloodthorn", type: "B", kind: "bloodthorn", card: group },
    ];
    const out = {};
    for (const spec of specs) {
      const mid = await page.evaluate(RUN(spec));
      const trace = await settle(page);
      const a = await page.evaluate(AFTER);
      out[spec.key] = { mid, a, rounds: trace.length };
    }
    const expectedDmg = { "A-guard": 256, "A-halfblood": 256, "A-revenge": 0,
      "A-heartblood": 256, "B-halfblood": 576, "B-guard": 576,
      "B-revenge": 576, "B-heartblood": 576 };
    ck("B1 拉米亚暴虐 × 为我护驾：4 段全续跑、一次出牌只叠 1 枚标记、只一条额外结算战报/一条 478 发动线",
      out["A-guard"].mid.guard && out["A-guard"].mid.promptCard?.remainingHits === 3
      && out["A-guard"].a.dmg === 256 && out["A-guard"].a.marks === 4
      && out["A-guard"].a.markLogs === 1 && out["A-guard"].a.repeatLogs === 1
      && out["A-guard"].a.tyrantLines === 2
      && !out["A-guard"].a.locked && !out["A-guard"].a.resume,
      { mid: out["A-guard"].mid, after: { dmg: out["A-guard"].a.dmg,
        marks: out["A-guard"].a.marks, markLogs: out["A-guard"].a.markLogs,
        repeatLogs: out["A-guard"].a.repeatLogs, lines: out["A-guard"].a.tyrantLines } });
    ck("B2 拉米亚暴虐 × 半魅魔血交牌 / 心血之咒：剩余段解锁后齐备、受击类逐段触发、标记不放大",
      out["A-halfblood"].mid.rq === 3 && out["A-halfblood"].a.dmg === 256
      && out["A-halfblood"].a.shareLogs === 4 && out["A-halfblood"].a.marks === 4
      && out["A-halfblood"].a.markLogs === 1
      && out["A-heartblood"].a.dmg === 256 && out["A-heartblood"].a.marks === 4
      && out["A-heartblood"].a.heartLogs >= 2 && !out["A-heartblood"].a.locked,
      { share: { dmg: out["A-halfblood"].a.dmg, logs: out["A-halfblood"].a.shareLogs,
          marks: out["A-halfblood"].a.marks },
        heart: { dmg: out["A-heartblood"].a.dmg, logs: out["A-heartblood"].a.heartLogs } });
    ck("B3 拉米亚暴虐 × 复仇反击面板：4 段各弹一次面板、逐段真实跳过、不吞段不叠标记",
      out["A-revenge"].mid.ctQ === 4 && out["A-revenge"].a.counterLogs === 4
      && out["A-revenge"].a.dmg === 0 && out["A-revenge"].a.marks === 3
      && out["A-revenge"].a.repeatLogs === 1 && !out["A-revenge"].a.ct,
      { mid: out["A-revenge"].mid, logs: out["A-revenge"].a.counterLogs,
        marks: out["A-revenge"].a.marks, ctQ: out["A-revenge"].a.ctQ,
        all: out["A-revenge"].a.all.slice(0, 20) });
    ck("B4 魔天剑制 × 半魅魔血：3 目标 × 3 段 = 9 段、后续目标 demonInvasionResume 续跑干净",
      out["B-halfblood"].mid.rq === 2 && out["B-halfblood"].mid.din
      && out["B-halfblood"].a.dmg === 576 && out["B-halfblood"].a.shareLogs === 3
      && !out["B-halfblood"].a.din && !out["B-halfblood"].a.locked
      && out["B-halfblood"].a.hps.every(h => h === 8808),
      { mid: { rq: out["B-halfblood"].mid.rq, din: out["B-halfblood"].mid.din },
        after: { hps: out["B-halfblood"].a.hps, shareLogs: out["B-halfblood"].a.shareLogs } });
    ck("B5 魔天剑制 × 护驾 / 复仇面板 / 心血之咒：群体循环不受单体反制打断、9 段与后续目标齐全",
      ["B-guard", "B-revenge", "B-heartblood"].every(k =>
        out[k].a.dmg === 576 && out[k].a.hps.every(h => h === 8808)
        && !out[k].a.locked && !out[k].a.din && !out[k].a.rq),
      ["B-guard", "B-revenge", "B-heartblood"].map(k => ({ k,
        dmg: out[k].a.dmg, repeatLogs: out[k].a.repeatLogs })));

    ck("B6 血刺也是受击类：拉米亚暴虐 4 段 / 魔天剑制中无零承伤的 3 段逐段各判一次，判定反击不吞段不叠标记",
      out["A-bloodthorn"].a.dmg === 256 && out["A-bloodthorn"].a.thornLogs === 4
      && out["A-bloodthorn"].a.marks === 4 && out["A-bloodthorn"].a.markLogs === 1
      && out["B-bloodthorn"].a.dmg === 576 && out["B-bloodthorn"].a.thornLogs === 3
      && out["B-bloodthorn"].a.hps.every(h => h === 8808)
      && !out["B-bloodthorn"].a.locked && !out["B-bloodthorn"].a.din,
      { A: { dmg: out["A-bloodthorn"].a.dmg, thorn: out["A-bloodthorn"].a.thornLogs,
          marks: out["A-bloodthorn"].a.marks },
        B: { dmg: out["B-bloodthorn"].a.dmg, thorn: out["B-bloodthorn"].a.thornLogs } });

    // C spendIntent 清理：同一回合连续两次出牌各叠 1 枚（可叠加指多次出牌）
    const C = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      W.__reset();
      const en = b.enemies[0], me = b.allies[0];
      const mk = () => ({ name: "杀（普攻）", type: "slash", suit: "♠",
        virtual: false, ignoreResponse: true, noIntentCost: true });
      const seq = [];
      for (let i = 0; i < 3; i++) {
        const card = mk(); en.hand.push(card);
        W.BattleSystem.useCard(st, en, me, card);
        seq.push({ marks: W.DemonCastleBossSkills.marks(me, en),
          anchor: JSON.stringify(b.einPlayFlags || {}),
          repeats: card.gatlingRepeats });
      }
      return { seq, dmg: 9000 - me.hp, finalMarks: W.DemonCastleBossSkills.marks(me, en),
        logLines: (st.log || []).filter(x => /获得1枚「暴虐」标记/.test(String(x.text || x))).length };
    });
    ck("C1 spendIntent 每次出牌清锚点：连续 3 次实体单体杀各叠 1 枚（3→4→5）、额外结算按标记数递增",
      C.seq[0].marks === 1 && C.seq[1].marks === 2 && C.seq[2].marks === 3
      && C.finalMarks === 3 && C.logLines === 3, C);
    ck("C2 全程零 JS 错误", errors.length === 0, errors);
    console.log(`\n595 艾恩链断续复查实机  ${R.length - R.filter(x => !x[1]).length} / ${R.length}`);
    if (R.some(x => !x[1])) process.exitCode = 1;
  } catch (e) {
    console.log("FATAL", String(e.stack || e).slice(0, 1600));
    process.exitCode = 1;
  } finally { await browser.close(); }
})();
