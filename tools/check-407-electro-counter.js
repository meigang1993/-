// 407 · 电磁反制装置触发口径回正 专项护栏（静态契约 + 真实 VM 行为 + REVERT 反证）。
//
// 口径：由「仅【杀】（实体或虚拟）」改为「受到实体牌或虚拟牌伤害」——
//   CardUtils.isEntityOrVirtualCard(damageCard)：实体牌（含战术牌/转换牌）与
//   虚拟牌都触发；type:"skill" 纯技能载荷、燃烧/毒/感电 DOT 一律不触发。
//
// 用法：node tools/check-407-electro-counter.js
//       REVERT=noJudge|noDesc|noNotice|noCatalog node tools/check-407-electro-counter.js
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const read = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const exists = rel => fs.existsSync(path.join(ROOT, rel));
const results = [];
const check = (id, name, ok, extra) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {})}`);
};

const SRC = {
  main: read("src/original/machine-factory-skills.js"),
  data: read("src/original/data-machine-factory-enemies.js"),
  cards: read("src/original/card-utils.js"),
  notice: read("src/original/update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  settings: read("docs/original/game-settings.md"),
  qa: read("tools/qa-test-catalog.js"),
};
function inject(name) {
  switch (name) {
    case "noJudge":
      SRC.main = SRC.main.replace(
        "!window.CardUtils?.isEntityOrVirtualCard?.(damageCard)", "false", 1);
      break;
    case "noDesc":
      SRC.data = SRC.data.replace("受到实体牌或虚拟牌伤害后", "仅由【杀】（实体或虚拟）触发", 1);
      break;
    case "noNotice":
      SRC.notice = SRC.notice.replace("【407 电磁反制装置】", "【已撤销】", 1);
      break;
    case "noCatalog":
      SRC.qa = SRC.qa.replace('  "check-407-electro-counter.js",\n', "", 1);
      break;
    default:
      break;
  }
}
if (REVERT) inject(REVERT);

// ── A 组：静态契约 ──
const mainCode = SRC.main.split("\n").filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
check("A1", "源码判据走 CardUtils.isEntityOrVirtualCard，且已不接 306 杀牌统一判据",
  mainCode.includes("isEntityOrVirtualCard?.(damageCard)")
  && !mainCode.includes("isSingleTriggerCard") && !mainCode.includes("isTriggerCard")
  && mainCode.includes('name: "电磁反制装置"')
  && mainCode.includes('type: "skill"')
  && SRC.main.includes("407 口径"),
  { hasJudge: mainCode.includes("isEntityOrVirtualCard?.(damageCard)"),
    hasOld: mainCode.includes("BattleCounterattackRules") });
check("A2", "角色评价与【歼灭模式】技能 text 都写明「受到实体牌或虚拟牌伤害后」",
  (SRC.data.match(/受到实体牌或虚拟牌伤害后/g) || []).length === 2
  && !SRC.data.includes("仅由【杀】（实体或虚拟）触发"));
check("A3", "公告 / AGENTS / 开发日记 / 英文契约四处 407 记忆同步，公告仍 149 行",
  (SRC.notice.match(/title: "/g) || []).length === 1
  && SRC.notice.trimEnd().split(/\r?\n/).length === 13
  && SRC.agents.includes("407 电磁反制装置口径回正")
  && SRC.agents.includes("- **306 反击类触发口径（历史口径，护栏 C1/C2/C4 依赖）**")
  && SRC.diary.includes("§407 电磁反制装置")
  && SRC.settings.includes("407 electro-counter trigger"));
check("A4", "QA 登记两个新脚本且均已落盘；306 护栏仍专职守住新口径",
  SRC.qa.includes("test-407-electro-counter-live.js")
  && SRC.qa.includes("check-407-electro-counter.js")
  && exists("tools/test-407-electro-counter-live.js")
  && exists("tools/check-407-electro-counter.js")
  && read("tools/check-counterattack-triggers.js").includes("isEntityOrVirtualCard?.(damageCard)"));

// ── B 组：真实 VM（CardUtils + MachineFactorySkills 工厂实例）──
function buildCtx() {
  const c = { console, setTimeout, clearTimeout };
  c.window = c; c.globalThis = c; vm.createContext(c);
  c.BattleLog = { add: (state, text) => (state.__log ||= []).push(String(text)) };
  c.BattleLines = { skill: (state, unit, name) => (state.__lines ||= []).push(String(name)) };
  c.GameRandom = { id: () => "jg407" };
  c.BattleSystem = { holdVisual: () => {} };
  c.BattlePileStats = { reshuffle: () => {} };
  c.CardUtils = undefined;
  vm.runInContext(SRC.cards, c, { filename: "card-utils.js" });
  // 637 起 afterDamage 先走 canJudgeOnHit（判定者存活口径），VM 装真实模块。
  vm.runInContext(read("src/original/battle-counterattack-rules.js"), c,
    { filename: "battle-counterattack-rules.js" });
  vm.runInContext(SRC.main, c, { filename: "machine-factory-skills.js" });
  return c;
}
function makeFixture(c, judgeSuccess = true) {
  const calls = [];
  const state = { __log: [], __lines: [], battle: { animQueue: [] } };
  const bull = {
    uid: "w", name: "机械牛头王", ai: "mechanical_bull_king",
    annihilationMode: true, hp: 200, maxHp: 500,
    stats: { attack: 10 }, deck: [{ suit: "♠", name: "判定" }], discard: [],
  };
  const actor = { uid: "a", name: "玩家", side: "ally", hp: 100 };
  state.battle.enemies = [bull]; state.battle.allies = [actor];
  const damage = (s, target, amount, source, from, card) => {
    calls.push({ target: target?.uid, amount, source, from: from?.uid,
      cardType: card?.type, cardName: card?.name });
    return { hpLoss: amount };
  };
  const machine = c.MachineFactorySkills({
    alive: units => (units || []).filter(u => u.hp > 0),
    stat: (u, k) => u.stats?.[k] || 0,
    black: card => card.suit === "♠" || card.suit === "♣",
    hpPct: u => u.hp / Math.max(1, u.maxHp || 1),
    markStatus: () => {},
    drawJudge: (battle, unit, skill) => {
      const card = { suit: "♠", name: "判定" };
      battle.animQueue?.push({ type: "judgement", skill, card });
      return { card, success: judgeSuccess };
    },
  });
  return { state, bull, actor, damage, machine, calls };
}
const E = () => ({ name: "杀（普攻）", type: "slash", suit: "♠" });
const V = () => ({ ...E(), virtual: true });
const T = () => ({ name: "枪林弹雨", type: "tactic", suit: "♠", hybridAttack: true });
const VT = () => ({ ...T(), virtual: true });
const SK = () => ({ name: "燃烧", type: "skill", burningTick: true });
const DOT = () => ({ name: "中毒结算", type: "skill", poisonTick: true });

try {
  const ctx = buildCtx();
  check("B0", "VM 装配真实 CardUtils 与装置工厂成功",
    typeof ctx.CardUtils?.isEntityOrVirtualCard === "function"
    && typeof ctx.MachineFactorySkills === "function");

  const matrix = [
    ["实体杀", E(), true], ["虚拟杀", V(), true],
    ["实体战术牌", T(), true], ["虚拟战术牌", VT(), true],
    ["技能载荷", SK(), false], ["状态DOT", DOT(), false],
    ["无牌", null, false],
  ];
  const bad = [];
  for (const [label, card, want] of matrix) {
    const f = makeFixture(ctx);
    f.machine.afterDamage(f.state, f.actor, f.bull, 10, f.damage, card);
    const got = f.calls.length > 0;
    if (got !== want) bad.push({ label, want, got });
  }
  check("B1", `VM：${matrix.length} 类伤害载荷触发矩阵全部符合 407 口径`, bad.length === 0, bad);

  // 早返回边界：hpLoss=0 / 非牛王 / 未进歼灭 / hp>=60% / 攻击者已死 / 自伤
  const edges = [];
  const edgeCases = [
    ["无 hpLoss", f => f.machine.afterDamage(f.state, f.actor, f.bull, 0, f.damage, E())],
    ["非机械牛头王", f => { const x = { ...f.bull, ai: "other" }; f.machine.afterDamage(f.state, f.actor, x, 10, f.damage, E()); }],
    ["未进歼灭模式", f => { const x = { ...f.bull, annihilationMode: false }; f.machine.afterDamage(f.state, f.actor, x, 10, f.damage, E()); }],
    ["血量 >=60%", f => { const x = { ...f.bull, hp: 400 }; f.machine.afterDamage(f.state, f.actor, x, 10, f.damage, E()); }],
    ["攻击者已阵亡", f => { const a = { ...f.actor, hp: 0 }; f.machine.afterDamage(f.state, a, f.bull, 10, f.damage, E()); }],
    ["自伤", f => f.machine.afterDamage(f.state, f.bull, f.bull, 10, f.damage, E())],
  ];
  for (const [label, run] of edgeCases) {
    const f = makeFixture(ctx);
    run(f);
    if (f.calls.length !== 0) edges.push({ label, calls: f.calls.length });
  }
  check("B2", `VM：${edgeCases.length} 组早返回边界全部零反制`, edges.length === 0, edges);

  // 连击 3 段 / 全体 3 目标 / 判定失败 / 防自激
  const fCombo = makeFixture(ctx);
  for (let i = 0; i < 3; i++) {
    fCombo.machine.afterDamage(fCombo.state, fCombo.actor, fCombo.bull,
      10, fCombo.damage, { ...E(), name: "杀（普攻）·段" + (i + 1) });
  }
  const fAoe = makeFixture(ctx);
  const others = [{ ...fAoe.bull, uid: "e0", ai: "other" }, { ...fAoe.bull, uid: "e1", ai: "other" }];
  fAoe.machine.afterDamage(fAoe.state, fAoe.actor, fAoe.bull, 10, fAoe.damage, { ...E(), sweep: true });
  others.forEach(u => fAoe.machine.afterDamage(fAoe.state, fAoe.actor, u, 10, fAoe.damage, E()));
  const fFail = makeFixture(ctx, false);
  fFail.machine.afterDamage(fFail.state, fFail.actor, fFail.bull, 10, fFail.damage, E());
  const fSelf = makeFixture(ctx);
  const counterPayload = { name: "电磁反制装置", type: "skill", shock: true, ignoreResponse: true };
  fSelf.machine.afterDamage(fSelf.state, fSelf.actor, fSelf.bull, 10, fSelf.damage, counterPayload);
  check("B3", "VM：连击 3 段各反制 1 次、全体只反制 1 次、黑判失败零伤害、反制载荷不二次触发",
    fCombo.calls.length === 3 && fCombo.calls.every(x => x.cardType === "skill")
    && fAoe.calls.length === 1
    && fFail.calls.length === 0
    && fFail.state.__log.some(t => /电磁反制判定/.test(t))
    && fSelf.calls.length === 0,
    { combo: fCombo.calls.length, aoe: fAoe.calls.length,
      fail: fFail.calls.length, self: fSelf.calls.length });
} catch (e) {
  check("B0", "VM 装配未抛异常", false, { error: String(e).slice(0, 220) });
}

const EXPECT = {
  noJudge: ["A1", "B1", "B3"], noDesc: ["A2"],
  noNotice: ["A3"], noCatalog: ["A4"],
}[REVERT] || [];
const red = results.filter(r => !r.ok).map(r => r.id);
console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
if (!REVERT) {
  console.log(`RESULT ${results.length - red.length}/${results.length}`);
  process.exit(red.length ? 1 : 0);
}
const same = JSON.stringify(red) === JSON.stringify(EXPECT);
console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
process.exit(same ? 0 : 1);
