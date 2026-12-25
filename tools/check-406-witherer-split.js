// 406 安全拆分专项：ruins-witherer-skills.js 的【百眼魅魔】整块搬出。
//
// 三层证据：
//   A 组  静态装配契约（子模块 / bundle 顺序 / 全局名 / 防呆 / 两级守卫 / 导出面）。
//   B 组  VM 等价对照 —— 把「拆分前原版」全文固化成 fixture，在两个独立 vm 上下文里
//         分别装配【原版】与【拆分版】，跑同一组输入（覆盖 endTurn / resumeHundredEyes
//         的全部早返回与挂起分支），逐条比对日志、战报、手牌、HP、续算标记等可观测输出。
//         378 J10 纪律：fixture 是不随 git HEAD 变化的外部基准，杜绝「内联版与拆分版
//         一起抄错仍判绿」的固有盲区。
//   C 组  REVERT 反向矩阵 —— 删守卫 / 颠倒顺序 / 改坏函数体 / 漏装配，逐项精准打红。
//
// 用法：node tools/check-406-witherer-split.js
//       REVERT=noGolden|noGuard|noBundle|noExport|swapBody|noAssembly node tools/check-406-witherer-split.js
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const exists = rel => fs.existsSync(path.join(ROOT, rel));
const results = [];
const check = (id, name, ok, extra) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {})}`);
};

// ---------------- 源码读取（REVERT 注入只作用于本护栏内存，不改产品文件） -------------
const SRC = {
  helpers: read("src/original/battle-common-helpers.js"),
  common: read("src/original/ruins-witherer-common.js"),
  vk: read("src/original/ruins-witherer-virtual-kill.js"),
  he: read("src/original/ruins-witherer-hundred-eyes.js"),
  main: read("src/original/ruins-witherer-skills.js"),
  hp: read("src/original/hp-value.js"),
  golden: read("tools/fixtures/ruins-witherer-skills-before-406.txt"),
  bundles: read("tools/publish-bundles.json"),
  globals: read("src/original/runtime-globals.js"),
  deps: read("tools/check-test-module-deps.js"),
  assembly: read("tools/check-split-assembly.js"),
  relations: read("tools/validate-relations.js"),
  catalog: read("tools/qa-test-catalog.js"),
  notice: read("src/original/update-notice-recent.js"),
};
const GOLDEN_SHA256 = "a89deaae31530234d0307d93354785463a914b97390a21cc9342a1df8456fb32";
// A 组看注入后的 SRC.*（静态契约）；B 组永远跑 ORIG.*（真实产品行为），
// 这样「删守卫 / 漏导出」类 REVERT 只精准打红 A 项，不会连带打崩 VM 装配。
const ORIG = { hp: SRC.hp, common: SRC.common, vk: SRC.vk, he: SRC.he,
  main: SRC.main, golden: SRC.golden };
let loadSub = true;
let runHe = ORIG.he;
function inject(name) {
  switch (name) {
    case "noGolden":
      SRC.golden = SRC.golden.replace("function endTurn(state, unit) {", "function endTurnBROKEN(state, unit) {");
      break;
    case "noGuard":
      SRC.main = SRC.main.replace(
        '  if (typeof endTurn !== "function" || typeof resumeHundredEyes !== "function") {\n'
        + '    throw new Error("[ruins-witherer-hundred-eyes] 入口不全：endTurn / resumeHundredEyes 必须全部为函数");\n'
        + '  }\n', "");
      break;
    case "noBundle":
      SRC.bundles = SRC.bundles.replace(
        '    "ruins-witherer-hundred-eyes.js",\n    "ruins-witherer-skills.js"',
        '    "ruins-witherer-skills.js",\n    "ruins-witherer-hundred-eyes.js"');
      break;
    case "noExport":
      SRC.he = SRC.he.replace(
        "return { endTurn, resumeHundredEyes, scheduleDeferredShares };",
        "return { endTurn, scheduleDeferredShares };");
      break;
    case "swapBody":
      // 改错一个判据但结构不变：等价对照必须打红（防「一起抄错仍判绿」）
      runHe = ORIG.he.replace('card.suit === "♥"', 'card.suit === "♦"');
      break;
    case "noAssembly":
      loadSub = false;
      break;
    default:
      break;
  }
}
if (REVERT) inject(REVERT);

// ---------------- A 组：静态装配契约 ----------------
const bundleList = JSON.parse(SRC.bundles)["battle-skills"];
const idx = f => bundleList.indexOf(f);
const mainHas = s => SRC.main.includes(s);

check("A1", "子模块落盘且两文件都在 189 行红线内",
  exists("src/original/ruins-witherer-hundred-eyes.js")
  && SRC.he.split("\n").length <= 189 && SRC.main.split("\n").length <= 189,
  { he: SRC.he.split("\n").length, main: SRC.main.split("\n").length });
check("A2", "拆分前原版 fixture 与固化 SHA256 逐字节一致（外部基准，不读 git HEAD）",
  crypto.createHash("sha256").update(SRC.golden).digest("hex") === GOLDEN_SHA256,
  { sha: crypto.createHash("sha256").update(SRC.golden).digest("hex") });
check("A3", "bundle 装配顺序 common < virtual-kill < hundred-eyes < skills",
  idx("ruins-witherer-common.js") >= 0
  && idx("ruins-witherer-common.js") < idx("ruins-witherer-virtual-kill.js")
  && idx("ruins-witherer-virtual-kill.js") < idx("ruins-witherer-hundred-eyes.js")
  && idx("ruins-witherer-hundred-eyes.js") < idx("ruins-witherer-skills.js"),
  { common: idx("ruins-witherer-common.js"), vk: idx("ruins-witherer-virtual-kill.js"),
    he: idx("ruins-witherer-hundred-eyes.js"), main: idx("ruins-witherer-skills.js") });
check("A4", "全局名 / 模块依赖防呆 / 装配清单 / 关系表四处登记齐全",
  SRC.globals.includes('"RuinsWithererHundredEyes"')
  && SRC.deps.includes('dep: "ruins-witherer-hundred-eyes.js"')
  && SRC.assembly.includes('"ruins-witherer-hundred-eyes.js"')
  && SRC.relations.includes('"ruins-witherer-hundred-eyes.js"'));
check("A5", "主文件无百眼块残留实现，函数体逐字搬进子模块",
  !mainHas("function endTurn(state, unit)")
  && !mainHas("function resumeHundredEyes(state)")
  && !mainHas("function scheduleDeferredShares")
  && SRC.he.includes("battle.hundredEyesResume = {")
  && SRC.he.includes("battle._deferSharePrompts = true;")
  && SRC.he.includes("scheduleDeferredShares(state, battle);"));
check("A6", "两级守卫：缺模块显式抛错 + 解构前逐个 typeof 校验（405 纪律）",
  mainHas("[ruins-witherer-hundred-eyes] 模块未装配")
  && mainHas("[ruins-witherer-hundred-eyes] 入口不全")
  && mainHas('typeof endTurn !== "function"')
  && mainHas('typeof resumeHundredEyes !== "function"')
  && mainHas("typeof window.RuinsWithererHundredEyes !== \"function\""));
check("A7", "子模块只定义并导出三个入口，无隐式全局依赖",
  SRC.he.includes("return { endTurn, resumeHundredEyes, scheduleDeferredShares };")
  && SRC.he.includes("window.RuinsWithererHundredEyes = ({ visible, alive, log, timeStopped, fireHundredEyes }) =>")
  && !SRC.he.includes("window.RuinsWithererVirtualKill")
  && !SRC.he.includes("window.RuinsWithererCommon"));
check("A8", "对外导出面 6 项与拆分前逐项一致，同名转发零调用方改动",
  /return \{[^}]*modifyOutgoingDamage, afterDamage, endTurn, resumeHundredEyes,[\s\S]*?aiTacticBonus, aiTacticTarget/.test(SRC.main)
  && /return \{[^}]*modifyOutgoingDamage, afterDamage, endTurn, resumeHundredEyes,[\s\S]*?aiTacticBonus, aiTacticTarget/.test(SRC.golden));
check("A9", "专项实机 / QA 登记 / 公告 / 文档四处同步",
  exists("tools/test-406-witherer-split-live.js")
  && SRC.catalog.includes("test-406-witherer-split-live.js")
  && (SRC.notice.match(/title: "/g) || []).length === 1);

// ---------------- B 组：VM 等价对照 ----------------
function makeCtx() {
  const c = { console, setTimeout, clearTimeout };
  c.window = c; c.globalThis = c;
  vm.createContext(c);
  vm.runInContext(SRC.helpers, c, { filename: "battle-common-helpers.js" });
  // 依赖桩：所有 window.* 惰性读取，装配前一次装好
  c.BattleLog = { add: (state, text) => (state.__log ||= []).push(String(text)) };
  c.BattleLines = { skill: (state, unit, name, target) =>
    (state.__lines ||= []).push([unit?.name, name, target?.name || null]) };
  c.BattleCards = {
    put: (battle, unit, card, pile, opts) =>
      (battle.__put ||= []).push([unit?.name, card?.name, pile, !!opts?.showDiscard]),
    putMany: (battle, unit, cards, pile, opts) =>
      (battle.__put ||= []).push([unit?.name, cards?.length, pile, !!opts?.showDiscard]),
  };
  c.BattleStatusCards = { isStatus: card => !!card?.isStatus };
  c.CardUtils = {
    isEntityCard: card => !!card && !card.virtual && !card._skill && card.type !== "skill",
    isKillCard: card => !!card && (card.type === "slash" || /杀$/.test(card.name || "")),
    copyPlayable: (base, opts) => ({ ...base, ...opts }),
  };
  c.BattleDamageLifecycle = { delayUntilHitSettled: () => false };
  c.BattleSystem = {
    useVirtualKill: (state, actor, target, card) => {
      const b = state.battle;
      (b.__vk ||= []).push([actor?.name, target?.name, card?.name]);
      if (b.__lockAt != null && b.__vk.length >= b.__lockAt) b.locked = true;
    },
    pushFloat: (battle, uid, kind, amount) =>
      (battle.__floats ||= []).push([uid, kind, amount]),
  };
  c.BattleEffects = { pushFloat: (battle, uid, kind, amount) =>
    (battle.__floats ||= []).push([uid, kind, amount]) };
  c.GameRandom = { sample: list => (list || [])[0] };
  c.MieryulaTimeStop = { isSkillDisabled: unit => !!unit?.__stopped };
  c.SakuraRisaSkills = { preventDeath: () => {} };
  c.HoshinoKaiichiShareQueue = () => ({
    scheduleShare: state => { state.__scheduled = (state.__scheduled || 0) + 1; },
    activateShare: () => false,
  });
  return c;
}

function assemble(ctx, mode) {
  const run = (src, name) => vm.runInContext(src, ctx, { filename: name });
  run(ORIG.hp, "hp-value.js");
  run(ORIG.common, "ruins-witherer-common.js");
  run(ORIG.vk, "ruins-witherer-virtual-kill.js");
  if (mode === "new") {
    if (loadSub) run(runHe, "ruins-witherer-hundred-eyes.js");
    run(ORIG.main, "ruins-witherer-skills.js");
  } else {
    run(ORIG.golden, "ruins-witherer-skills-before-406.txt");
  }
}

const ctxOld = makeCtx(), ctxNew = makeCtx();
let asmOldErr = null, asmNewErr = null;
try { assemble(ctxOld, "old"); } catch (e) { asmOldErr = String(e); }
try { assemble(ctxNew, "new"); } catch (e) { asmNewErr = String(e); }
check("B1", "两个独立 vm 上下文装配成功（原版 / 拆分版）",
  !asmOldErr && !asmNewErr && !!ctxOld.RuinsWithererSkills && !!ctxNew.RuinsWithererSkills,
  { asmOldErr, asmNewErr });

// 构造一组确定性输入，覆盖 endTurn / resumeHundredEyes 全部早返回与挂起分支
function mkState(cfg) {
  const allies = [];
  for (let i = 0; i < cfg.allies; i++) {
    allies.push({ uid: "a" + i, name: "友" + i, side: "ally", hp: 100,
      stats: { attack: 10 }, hand: [] });
  }
  const witherer = { uid: "w", name: "1312", side: "enemy", ai: "ruins_witherer",
    hp: 200, __stopped: !!cfg.stopped, stats: { attack: 10 },
    hand: (cfg.hearts || []).map((suit, i) => ({ name: "红桃" + i, suit, type: "tactic" }))
      .concat((cfg.nonHearts || []).map((suit, i) => ({ name: "杂牌" + i, suit, type: "slash" }))) };
  const battle = {
    allies, enemies: [witherer], locked: !!cfg.locked,
    kaiichiShareQueue: cfg.shareQueue ? [{ unitUid: allies[0]?.uid, maxCount: 1 }] : [],
    __lockAt: cfg.lockAt ?? null,
  };
  if (cfg.resume) battle.hundredEyesResume = {
    withererUid: "w", allyUids: allies.map(u => u.uid) };
  if (cfg.resumeDead) battle.hundredEyesResume = {
    withererUid: "nobody", allyUids: allies.map(u => u.uid) };
  const state = { battle, __log: [], __lines: [] };
  return { state, battle, witherer, allies };
}
const CARDS = [
  null, { name: "杀", type: "slash" }, { name: "战术", type: "tactic" },
  { name: "技能", type: "skill" }, { name: "虚拟杀", type: "slash", virtual: true },
];
const GENDERS = [undefined, "male", "female", "none"];
const CASES = [];
// modifyOutgoingDamage / afterDamage / aiTactic* 组合
for (const ai of ["ruins_witherer", "other"]) for (const stopped of [false, true])
  for (const card of CARDS) for (const gender of GENDERS) {
    CASES.push({ kind: "damage", ai, stopped, card, gender, amount: 10, hpLoss: 6 });
  }
// endTurn 组合
for (const ai of ["ruins_witherer", "other"]) for (const stopped of [false, true])
  for (const hearts of [[], ["♥"], ["♥", "♥", "♥"]]) for (const allies of [0, 1, 3])
    for (const locked of [false, true]) for (const shareQueue of [false, true])
      for (const lockAt of [null, 2]) {
        CASES.push({ kind: "endTurn", ai, stopped, hearts, nonHearts: ["♠"],
          allies, locked, shareQueue, lockAt });
      }
// resumeHundredEyes 组合
for (const mode of ["none", "normal", "dead", "locked"]) for (const allies of [0, 1, 3])
  for (const shareQueue of [false, true]) for (const lockAt of [null, 2]) {
    CASES.push({ kind: "resume", mode, allies, hearts: [], nonHearts: [],
      shareQueue, lockAt, locked: mode === "locked" });
  }

function snap(api, cfg) {
  const { state, battle, witherer, allies } = mkState(cfg);
  const damage = { delayUntilHitSettled: () => false };
  const out = {};
  try {
    if (cfg.kind === "damage") {
      const actor = { name: "来源", side: "ally", ai: cfg.ai, hp: 100,
        __stopped: cfg.stopped, stats: { attack: 10 }, hand: [] };
      const target = { name: "目标", side: "enemy", ai: "ruins_witherer",
        hp: 100, gender: cfg.gender, stats: { attack: 10 }, hand: [] };
      out.modify = api.modifyOutgoingDamage(state, actor, target, cfg.amount, cfg.card);
      const target2 = { name: "凋零者", side: "enemy", ai: "ruins_witherer", hp: 100,
        stats: { attack: 10 }, hand: [{ name: "杂牌", suit: "♠", type: "slash" }] };
      api.afterDamage(state, actor, target2, cfg.card, cfg.hpLoss, damage);
      out.bonus = api.aiTacticBonus(actor);
      out.aiTarget = api.aiTacticTarget({ alive: l => l, topBy: l => l[0] }, actor, [target]);
    } else if (cfg.kind === "endTurn") {
      battle.__lockAt = cfg.lockAt;
      api.endTurn(state, witherer);
    } else if (cfg.kind === "resume") {
      battle.__lockAt = cfg.lockAt;
      api.resumeHundredEyes(state);
    }
  } catch (e) { out.error = String(e); }
  out.log = state.__log;
  out.lines = state.__lines;
  out.put = battle.__put || [];
  out.vk = battle.__vk || [];
  out.floats = battle.__floats || [];
  out.scheduled = state.__scheduled || 0;
  out.defer = !!battle._deferSharePrompts;
  out.resume = battle.hundredEyesResume
    ? JSON.stringify(battle.hundredEyesResume) : null;
  out.locked = !!battle.locked;
  out.hp = [witherer, ...allies].map(u => [u.uid, u.hp, u.hand.length]);
  return out;
}

let compared = 0, drift = [], evalErr = null, keysOk = false;
try {
  const A = ctxOld.RuinsWithererSkills, Bv = ctxNew.RuinsWithererSkills;
  keysOk = !!A && !!Bv
    && JSON.stringify(Object.keys(A)) === JSON.stringify(Object.keys(Bv));
  for (const cfg of CASES) {
    const a = snap(A, cfg), b = snap(Bv, cfg);
    compared += 1;
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      if (drift.length < 4) drift.push({ cfg, a, b });
    }
  }
} catch (e) { evalErr = String(e); }
check("B2", "导出面键顺序逐项一致（六项同名转发）", keysOk,
  { old: ctxOld.RuinsWithererSkills && Object.keys(ctxOld.RuinsWithererSkills),
    now: ctxNew.RuinsWithererSkills && Object.keys(ctxNew.RuinsWithererSkills) });
check("B3", `等价对照：原版 vs 拆分版跑同一组 ${compared} 个输入零行为漂移`,
  !evalErr && compared === CASES.length && drift.length === 0,
  { evalErr, compared, total: CASES.length, drift });

// 缺模块 / 半装配必须显式抛错（405 静默失效通道）
function missingErr(partial) {
  const c = makeCtx();
  try {
    vm.runInContext(ORIG.hp, c, { filename: "hp.js" });
    vm.runInContext(ORIG.common, c, { filename: "common.js" });
    vm.runInContext(ORIG.vk, c, { filename: "vk.js" });
    if (partial) {
      vm.runInContext("window.RuinsWithererHundredEyes = () => ({ endTurn() {}, scheduleDeferredShares() {} });", c);
    }
    vm.runInContext(ORIG.main, c, { filename: "main.js" });
    return null;
  } catch (e) { return String(e); }
}
const e1 = missingErr(false), e2 = missingErr(true);
check("B4", "子模块整个缺失 → 显式抛错，不静默放行",
  !!e1 && e1.includes("[ruins-witherer-hundred-eyes] 模块未装配"), e1 || "(未抛错)");
check("B5", "子模块在但漏导出 resumeHundredEyes → 入口级守卫显式抛错",
  !!e2 && e2.includes("[ruins-witherer-hundred-eyes] 入口不全"), e2 || "(未抛错)");

// ---------------- C 组：REVERT 精准反向验证 ----------------
const EXPECT = {
  noGolden: ["A2"], noGuard: ["A6"], noBundle: ["A3"], noExport: ["A7"],
  swapBody: ["B3"], noAssembly: ["B1", "B2", "B3"],
}[REVERT] || [];
const red = results.filter(r => !r.ok).map(r => r.id);
console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
if (!REVERT) {
  console.log(`RESULT ${results.length - red.length}/${results.length}`);
  if (red.length) process.exit(1);
} else {
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
}
