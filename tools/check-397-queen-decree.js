// 397 【兽女王之命】· 静态契约 + VM 行为验证 + REVERT 反向验证
// 用法：node tools/check-397-queen-decree.js
//   REVERT=noSkillText|noLine|noPrompt|noPromptGuard|noGuardCleanup|noSkip|
//          noTargetUI|noSkipPhase|noEndHook|noGrant|noSaveKeys|noSync|
//          noCatalog|noRecoveryKey|noReplaySkip|noSkipClear|noResidueLists|
//          noFixture|noAgents|noDiary|noPickersFixture|noCaptionFixture|
//          noCascade|noRelicGuard|no3Rounds|no3RoundsGuard
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.join(__dirname, "..");
const REVERT = process.env.REVERT || "";
const SRC = "src/original/";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const results = [];
const check = (id, name, ok, extra) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {})}`);
};

const files = {
  chars: raw(SRC + "data-new-characters.js"),
  lines: raw(SRC + "new-character-line-data.js"),
  turnStart: raw(SRC + "battle-turn-start.js") + raw(SRC + "battle-turn-start-prompt-rules.js"),
  prompts: raw(SRC + "battle-prepare-prompts.js"),
  controls: raw(SRC + "ui-hand-controls.js"),
  handState: raw(SRC + "ui-hand-state.js"),
  targeting: raw(SRC + "ui-battle-targeting.js"),
  prepareActions: raw(SRC + "battle-prepare-actions.js"),
  selection: raw(SRC + "battle-action-selection.js"),
  endPhase: raw(SRC + "battle-end-phase.js"),
  gerda: raw(SRC + "gerda-skills.js"),
  helpers: raw(SRC + "battle-runtime-helpers.js"),
  turnState: raw(SRC + "battle-turn-state.js"),
  saveKeys: raw(SRC + "battle-save-checkpoint-validation.js"),
  compact: raw(SRC + "store-compact.js"),
  preparation: raw(SRC + "battle-turn-preparation.js"),
  flow: raw(SRC + "battle-turn-flow.js"),
  battle: raw(SRC + "battle.js"),
  notice: raw(SRC + "update-notice-recent.js"),
  settings: raw("docs/original/game-settings.md"),
  doc03: raw("docs/03-角色与角色技能.txt"),
  catalog: raw("tools/qa-test-catalog.js"),
  recovery: raw(SRC + "app-runtime-recovery.js"),
  replay: raw("tools/battle-replay-harness.js"),
  newCharTests: raw("tools/test-new-character-skills.js"),
  pickersTests: raw("tools/test-ui-battle-pickers.js"),
  captionLive: raw("tools/test-nonlocked-caption-live.js"),
  live: raw("tools/test-397-queen-decree-live.js"),
  live3: raw("tools/test-397-queen-decree-3rounds-live.js"),
  evaTests: ["389", "390", "391"].map(n =>
    raw(`tools/test-${n}-eva-${n === "389" ? "extra-turn" : n === "390" ? "shadow-once" : "shadow-leak"}-live.js`)).join("\n"),
  agents: raw(".ohmyagent/AGENTS.md"),
  diary: raw("docs/开发日记.md"),
};
const INJECT = {
  noSkillText: () => { files.chars = files.chars.replace("准备阶段，你可以跳过本回合的出牌阶段", "结束阶段，你可以摸一张牌"); },
  noLine: () => { files.lines = files.lines.replace('"兽女王之命": "我未来可是成为兽人女王啊，你不干，有的是奴隶干。",', ""); },
  noPrompt: () => { files.turnStart = files.turnStart.replace("      battle.awaitingQueenDecreeUid = unit.uid;\n      battle.queenDecreePrompted = true;\n      record(state, `${unit.name} 可以发动兽女王之命。`);\n      return unit;", ""); },
  noPromptGuard: () => { files.turnStart = files.turnStart.replace("&& !battle.queenDecreePrompted", "&& true"); },
  noGuardCleanup: () => { files.turnState = files.turnState.replace("      delete b.queenDecreePrompted;\n    }", "      delete b.queenDecreePrompted;\n      delete b.queenDecreeExtraUid;\n    }"); },
  noSkip: () => { files.controls = files.controls.replace('<button data-skip-extract="1">跳过兽女王之命</button>', ""); },
  noTargetUI: () => { files.targeting = files.targeting.replace("|| opheliaGuardReady || queenDecreeReady);", "|| opheliaGuardReady);"); },
  noSkipPhase: () => { files.turnStart = files.turnStart.replace("const decreeSkip = battle.queenDecreeSkipUid === unit.uid;", "const decreeSkip = false;"); },
  noEndHook: () => { files.endPhase = files.endPhase.replace("if (!timeStopped) window.GerdaSkills?.resolveQueenDecreeEndTurn?.(state, unit);", ""); },
  noGrant: () => { files.gerda = files.gerda.replace("b.queenDecreeExtraUid = { uid: target.uid, name: target.name };", ""); },
  noSaveKeys: () => { files.saveKeys = files.saveKeys.replace('"queenDecreeSkipUid", "queenDecreeExtraUid",', ""); },
  noSync: () => { files.notice = files.notice.replace("【397 兽女王之命】", "【已撤销】"); },
  noCatalog: () => { files.catalog = files.catalog.replace('  "check-397-queen-decree.js",\n', ""); },
  noRecoveryKey: () => { files.recovery = files.recovery.replace('    "awaitingQueenDecreeUid",\n', ""); },
  noReplaySkip: () => { files.replay = files.replay.replace('    if (battle.awaitingQueenDecreeUid) { bs.skipPrepareSkill(state); actions += 1; continue; }\n', ""); },
  noSkipClear: () => { files.turnState = files.turnState.replace('if (unit?.skipPlayReason === "兽女王之命") {', 'if (false) {'); },
  noResidueLists: () => { files.evaTests = files.evaTests.replace('"queenDecreeExtraUid"', '"OLD_KEY"'); },
  noFixture: () => { files.newCharTests = files.newCharTests.replace('storageEndTurnCalls === 1', 'storageEndTurnCalls === 0'); },
  noAgents: () => { files.agents = files.agents.replace("- **397 兽女王之命", "- **已撤销"); },
  noDiary: () => { files.diary = files.diary.replace("§397 兽女王之命", "已撤销的条目"); },
  noCascade: () => { files.prompts = files.prompts.replace("if (queueRemainingPrompts(state, unit)) {", "if (false) {"); },
  noRelicGuard: () => { files.live = files.live.replace("【H】准备阶段饰品", "【已撤销】"); },
  noPickersFixture: () => { files.pickersTests = files.pickersTests.replace("pakikiProfitPicker: () => \"\", pakikiGluttonyPicker: () => \"\",", ""); },
  noCaptionFixture: () => { files.captionLive = files.captionLive.replace("window.BattleEffects.recover(st);", "window.BattleEffects.animating = false;"); },
  no3Rounds: () => { files.catalog = files.catalog
    .replace('  "test-397-queen-decree-3rounds-live.js": 300,\n', "")
    .replace('  "test-397-queen-decree-3rounds-live.js",\n', ""); },
  no3RoundsGuard: () => { files.live3 = files.live3.replace("perExtraTurn.length === 3", "perExtraTurn.length >= 0"); },
};
if (INJECT[REVERT]) INJECT[REVERT]();

// ── A. 源码契约 ──
const skill = (files.chars.match(/\{ name: "兽女王之命"[^\n]*\}/) || [])[0] || "";
check("A1", "技能表：🔵 非锁定技、准备阶段跳过出牌、回合结束时给额外回合",
  /type: "trigger", icon: "🔵"/.test(skill)
  && /text: "非锁定技，准备阶段，你可以跳过本回合的出牌阶段/.test(skill)
  && skill.includes("本回合结束时") && skill.includes("额外回合"), { skill: skill.slice(0, 160) });
check("A2", "发动台词逐字登记",
  files.lines.includes('"兽女王之命": "我未来可是成为兽人女王啊，你不干，有的是奴隶干。"'));
check("A3", "准备阶段判据：限定格尔达 / 其他存活队友 / 时停守卫 + 挂起标记 + 防重入",
  files.turnStart.includes('unit.ref === "gerda"')
  && files.turnStart.includes("!window.MieryulaTimeStop?.isSkillDisabled?.(unit)")
  && files.turnStart.includes("battle.awaitingQueenDecreeUid = unit.uid;")
  && files.turnStart.includes("!battle.queenDecreePrompted")
  && files.turnStart.includes("battle.queenDecreePrompted = true;")
  && files.turnStart.includes("resolveQueenDecree: preparePrompts.resolveQueenDecree"));
check("A4", "底部提示条：跳过按钮 + 发动与后果说明",
  files.controls.includes('<button data-skip-extract="1">跳过兽女王之命</button>')
  && files.controls.includes("回合结束时令其获得一个额外回合")
  && files.handState.includes("queenDecreeStart: battle.phase === 1")
  && files.handState.includes("modes.queenDecreeStart"));
check("A5", "目标点击：只允许我方其他存活角色，且接入装配链",
  files.targeting.includes("battle.awaitingQueenDecreeUid")
  && files.targeting.includes("unitData.uid !== battle.awaitingQueenDecreeUid")
  && files.targeting.includes("|| opheliaGuardReady || queenDecreeReady || chelseaPhantomReady);")
  && files.prepareActions.includes("async function tryDirectQueenDecree(targetUid)")
  && files.selection.includes("await tryDirectQueenDecree(targetUid)")
  && files.preparation.includes("resolveQueenDecree: start.resolveQueenDecree")
  && files.flow.includes("resolveQueenDecree: preparation.resolveQueenDecree")
  && files.battle.includes("resolveQueenDecree: turnFlow.resolveQueenDecree"));
check("A6", "发动后保留 skipPlayPhase，判定/摸牌/弃牌/结束阶段不旁路",
  files.turnStart.includes("const decreeSkip = battle.queenDecreeSkipUid === unit.uid;")
  && files.turnStart.includes('unit.skipPlayReason = "兽女王之命"')
  && files.prompts.includes("async function finishPrepare(")
  && files.prompts.includes("b.queenDecreeSkipUid = unit.uid;")
  && files.prompts.includes("window.BattleLines?.skill(state, unit, \"兽女王之命\", target)"));
check("A7", "额外回合只在结束阶段全部收口后登记，时停不授予",
  files.endPhase.includes("if (!timeStopped) window.GerdaSkills?.resolveQueenDecreeEndTurn?.(state, unit);")
  && files.endPhase.indexOf("resolveQueenDecreeEndTurn") < files.endPhase.indexOf("BattleTurnState.cleanupTurn")
  && files.endPhase.indexOf("delete b.endPhaseUnitUid") < files.endPhase.indexOf("resolveQueenDecreeEndTurn"));
check("A8", "授予函数：绑定 roundNo、目标存活、消费后清理",
  files.gerda.includes("decree.roundNo !== (b.roundNo || 1)")
  && files.gerda.includes("b.allies.find(item => item.uid === decree.targetUid && alive(item))")
  && files.gerda.includes("b.queenDecreeExtraUid = { uid: target.uid, name: target.name };")
  && files.gerda.includes("resolveQueenDecreeEndTurn"));
check("A9", "nextRoundUnit 一次性优先取，不改 roundOrder / roundIndex",
  files.helpers.includes("const extra = battle.queenDecreeExtraUid;")
  && files.helpers.includes("delete battle.queenDecreeExtraUid;")
  && !/queenDecreeExtraUid[\s\S]{0,400}splice/.test(files.helpers)
  && files.helpers.includes("turnEligible(item)"));
check("A10", "存档稳定点与跨存档压缩都登记 4 个一次性标记",
  ["awaitingQueenDecreeUid", "queenDecree", "queenDecreeSkipUid", "queenDecreeExtraUid"]
    .every(k => files.saveKeys.includes(`"${k}"`) && files.compact.includes(`"${k}"`)));
check("A11", "公告与三份设定文档同步",
  (files.notice.match(/title: "/g) || []).length === 1
  && files.settings.includes("兽女王之命 (397)")
  && files.doc03.includes("1. 兽女王之命（触发）"));
check("A12", "QA 目录登记静态与实机脚本",
  files.catalog.includes('"check-397-queen-decree.js"')
  && files.catalog.includes('"test-397-queen-decree-live.js"'));
check("A13", "回合开始 / 收口清提示标记，但绝不误清待取额外回合",
  files.turnState.includes("delete b.queenDecreePrompted;")
  && files.compact.includes('"queenDecreePrompted"')
  && !/delete b\.queenDecreeExtraUid/.test(files.turnState));
check("A14", "运行时错误恢复 / 自动回放都认得新准备阶段提示",
  files.recovery.includes('"awaitingQueenDecreeUid"')
  && files.replay.includes("battle.awaitingQueenDecreeUid")
  && files.replay.includes("bs.skipPrepareSkill(state)"));
check("A15", "回合收口清掉发动者 unit 上的过期跳过标签与失效日志不串台",
  files.turnState.includes('if (unit?.skipPlayReason === "兽女王之命")')
  && files.turnState.includes("delete unit.skipPlayReason;")
  && files.helpers.includes("window.state?.battle === battle ? window.state"));
check("A16", "389/390/391 三个历史存档残留清单都登记 5 个新键",
  ["awaitingQueenDecreeUid", "queenDecree", "queenDecreeSkipUid",
    "queenDecreeExtraUid", "queenDecreePrompted"]
    .every(k => (files.evaTests.match(new RegExp(`"${k}"`, "g")) || []).length === 3),
  files.evaTests.match(/queenDecree[A-Za-z]*/g));
check("A17", "既有夹具两处历史红项已修 + 397 记账齐备",
  files.newCharTests.includes("battle-card-playability-cost.js")
  && files.newCharTests.includes("battle-card-playability-hand.js")
  && files.newCharTests.includes("storageEndTurnCalls === 1")
  && files.agents.includes("397 兽女王之命")
  && files.diary.includes("§397 兽女王之命"));
check("A18", "另两处改动前红项的夹具修复已固化",
  files.pickersTests.includes("battle-card-playability-cost.js")
  && files.pickersTests.includes("battle-card-playability-hand.js")
  && files.pickersTests.includes("pakikiProfitPicker: () => \"\"")
  && files.pickersTests.includes("pakikiGluttonyPicker: () => \"\"")
  && files.captionLive.includes("window.BattleEffects.recover(st)")
  && files.captionLive.includes("b.enemies[1].uid"));
check("A19", "兽女王之命响应后级联询问其余准备阶段技能，不吞掉它们的发动机会",
  files.prompts.includes("function queueRemainingPrompts(state, unit)")
  && files.prompts.includes("if (queueRemainingPrompts(state, unit)) {")
  && files.prompts.includes("function continueAfterQueenDecree(")
  && files.prompts.includes("return continueAfterQueenDecree(state, unit, onStep, current);")
  && (files.prompts.match(/await continueAfterQueenDecree\(state, unit, onStep, current\)/g) || []).length === 2
  && files.prompts.includes("shouldPromptSpeedAssault(unit, b)")
  && files.prompts.includes("shouldPromptMimic(unit)")
  && files.prompts.includes("shouldPromptExtract(unit, b)")
  && files.prompts.includes("unit.ref === \"besta_doll\""));
check("A20", "实机覆盖多准备阶段技能级联与准备阶段饰品【妖刀村雨】",
  files.live.includes("【G】与其它准备阶段技能并存")
  && files.live.includes("【H】准备阶段饰品")
  && files.live.includes("window.BattlePrepareSequence({")
  && files.live.includes("妖刀村雨")
  && files.live.includes("恢复链重入不重复"));
check("A21", "QA 目录登记 3 回合连续发动实机脚本，逐轮/全队/存档三层都查残留",
  files.catalog.includes('"test-397-queen-decree-3rounds-live.js"')
  && files.catalog.includes('"test-397-queen-decree-3rounds-live.js": 300')
  && files.live3.includes("3 个回合各自发动一次")
  && files.live3.includes("perExtraTurn.length === 3")
  && files.live3.includes("const unitResidue")
  && files.live3.includes("BattleSaveCheckpointValidation")
  && files.live3.includes("V.stable(fake)")
  && files.live3.includes("stripBattleTransientCards")
  && files.live3.includes("roundOrder"));

// ── B. VM 行为验证（始终读磁盘原文，不受 REVERT 注入影响）──
function sandbox() {
  const ctx = { console, Math, Object, Array, String, Number, Boolean, JSON,
    Error, WeakMap, Set, Map, Promise };
  ctx.window = ctx;
  ctx.__logs = [];
  ctx.BattleLog = { add: (_s, t) => ctx.__logs.push(String(t)) };
  vm.createContext(ctx);
  for (const f of ["gerda-skills.js", "battle-runtime-helpers.js",
    "battle-turn-state.js", "battle-save-checkpoint-validation.js"]) {
    vm.runInContext(raw(SRC + f), ctx, { filename: f });
  }
  return ctx;
}
const mkUnit = (uid, side, speed, hp = 10) => ({
  uid, side, name: uid, hp, maxHp: 100, hand: [], discard: [], consumed: [],
  stats: { speed, attack: 1, magic: 1, bloodlust: 1, handLimit: 4 }, skills: [],
});
function battleOf(ctx) {
  const gerda = mkUnit("gerda", "ally", 30), mate = mkUnit("mate", "ally", 20);
  const third = mkUnit("third", "ally", 10), foe = mkUnit("foe", "enemy", 5);
  const b = {
    allies: [gerda, mate, third], enemies: [foe],
    roundOrder: [gerda.uid, mate.uid, third.uid, foe.uid], roundIndex: 1,
    activeUid: gerda.uid, roundNo: 1, turn: 1, phase: 4,
    played: [], shownPlayed: [], animQueue: [], locked: false,
  };
  return { b, gerda, mate, third, foe };
}
try {
  const ctx = sandbox();
  const helpers = ctx.BattleRuntimeHelpers();
  const st = { battle: null };
  const grant = (over = {}) => {
    const { b, gerda, mate, third } = battleOf(ctx);
    b.queenDecree = { unitUid: gerda.uid, targetUid: third.uid,
      targetName: "third", roundNo: 1 };
    b.queenDecreeSkipUid = gerda.uid;
    Object.assign(b, over);
    st.battle = b;
    ctx.GerdaSkills.resolveQueenDecreeEndTurn(st, gerda);
    return { b, gerda, mate, third };
  };
  const g1 = grant();
  check("B1", "回合收口：登记额外回合并清掉本回合标记",
    g1.b.queenDecreeExtraUid?.uid === "third"
    && !g1.b.queenDecree && !g1.b.queenDecreeSkipUid);
  const g2 = grant({ roundNo: 2 });
  check("B2", "跨轮残留不授予（roundNo 绑定）",
    !g2.b.queenDecreeExtraUid && !g2.b.queenDecree);
  const dead = battleOf(ctx);
  dead.b.queenDecree = { unitUid: dead.gerda.uid, targetUid: "third",
    targetName: "third", roundNo: 1 };
  dead.b.queenDecreeSkipUid = dead.gerda.uid;
  dead.b.allies.find(u => u.uid === "third").hp = 0;
  ctx.__logs.length = 0;
  ctx.GerdaSkills.resolveQueenDecreeEndTurn({ battle: dead.b }, dead.gerda);
  check("B3", "目标在授予前阵亡：不授予并写明失效",
    !dead.b.queenDecreeExtraUid
    && ctx.__logs.some(t => t.includes("额外回合失效")), ctx.__logs);

  const { b, third, mate } = battleOf(ctx);
  b.queenDecreeExtraUid = { uid: third.uid, name: "third" };
  const before = JSON.stringify([b.roundOrder, b.roundIndex]);
  const first = helpers.nextRoundUnit(b);
  check("B4", "额外回合优先于原本下一位，且行动顺序表一字未动",
    first?.uid === "third" && JSON.stringify([b.roundOrder, b.roundIndex]) === before
    && !b.queenDecreeExtraUid);
  const second = helpers.nextRoundUnit(b);
  check("B5", "队友回合结束后回到原本的下一位", second?.uid === mate.uid);
  const b2 = battleOf(ctx).b;
  b2.allies.find(u => u.uid === "third").hp = 0;
  b2.queenDecreeExtraUid = { uid: "third", name: "third" };
  check("B6", "目标阵亡时消费标记并正常回退，不卡死",
    helpers.nextRoundUnit(b2)?.uid === "mate" && !b2.queenDecreeExtraUid);

  const b3 = battleOf(ctx).b;
  b3.awaitingQueenDecreeUid = "gerda";
  b3.queenDecree = { unitUid: "gerda" };
  b3.queenDecreeSkipUid = "gerda";
  ctx.BattleTurnState.resetBeginTurn(b3.allies[0], b3, 1);
  ctx.BattleTurnState.cleanupTurn(b3, b3.allies[0], true, b3.allies.concat(b3.enemies));
  check("B7", "回合开始与收口都会清理一次性标记",
    !b3.awaitingQueenDecreeUid && !b3.queenDecree && !b3.queenDecreeSkipUid);

  const b4 = battleOf(ctx).b;
  b4.queenDecreeExtraUid = { uid: "third", name: "third" };
  const state = { view: "battle", battle: b4 };
  const blocked = !ctx.BattleSaveCheckpointValidation.stable(state);
  delete b4.queenDecreeExtraUid;
  const clean = ctx.BattleSaveCheckpointValidation.stable(state);
  check("B8", "存档稳定点拦截待授予额外回合，消费后恢复稳定", blocked && clean);

  // 完整回合收口顺序：授予 → cleanupTurn → nextRoundUnit 取走 → 下一回合
  // resetBeginTurn。任何一步残留 5 个标记之一都算 BUG（尤其 cleanupTurn
  // 不能把刚登记、下一步就要被取走的 extra 删掉）。
  const flow = battleOf(ctx), fb = flow.b;
  Object.assign(fb, {
    awaitingQueenDecreeUid: flow.gerda.uid,
    queenDecree: { unitUid: flow.gerda.uid, targetUid: flow.third.uid,
      targetName: "third", roundNo: 1 },
    queenDecreeSkipUid: flow.gerda.uid,
    queenDecreePrompted: true,
  });
  flow.gerda.skipPlayPhase = true;
  flow.gerda.skipPlayReason = "兽女王之命";
  ctx.GerdaSkills.resolveQueenDecreeEndTurn({ battle: fb }, flow.gerda);
  const kept = !!fb.queenDecreeExtraUid;
  ctx.BattleTurnState.cleanupTurn(fb, flow.gerda, true,
    fb.allies.concat(fb.enemies));
  const keptAfterCleanup = !!fb.queenDecreeExtraUid;
  const grantedUnit = helpers.nextRoundUnit(fb);
  ctx.BattleTurnState.resetBeginTurn(grantedUnit, fb, 1);
  const keys = ["awaitingQueenDecreeUid", "queenDecree", "queenDecreeSkipUid",
    "queenDecreeExtraUid", "queenDecreePrompted"];
  const residue = keys.filter(k => fb[k] != null);
  check("B9", "完整技能流程零残留：5 个标记全清、unit 跳过标签清掉、额外回合没被吞",
    kept && keptAfterCleanup && grantedUnit?.uid === flow.third.uid
    && residue.length === 0 && !flow.gerda.skipPlayPhase
    && !flow.gerda.skipPlayReason,
    { kept, keptAfterCleanup, granted: grantedUnit?.uid, residue,
      unitSkip: flow.gerda.skipPlayPhase });
} catch (e) {
  check("B0", "VM 装配未抛异常", false, { error: String(e).slice(0, 220) });
}

const red = results.filter(r => !r.ok).map(r => r.id);
console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
if (!REVERT) {
  console.log(`RESULT ${results.length - red.length}/${results.length}`);
  if (red.length) process.exit(1);
} else {
  const EXPECT = {
    noSkillText: ["A1"], noLine: ["A2"], noPrompt: ["A3"], noSkip: ["A4"],
    noTargetUI: ["A5"], noSkipPhase: ["A6"], noEndHook: ["A7"], noGrant: ["A8"],
    noSaveKeys: ["A10"], noSync: ["A11"], noCatalog: ["A12"],
    noPromptGuard: ["A3"], noGuardCleanup: ["A13"],
    noRecoveryKey: ["A14"], noReplaySkip: ["A14"], noSkipClear: ["A15"],
    noResidueLists: ["A16"], noFixture: ["A17"], noAgents: ["A17"],
    noDiary: ["A17"], noPickersFixture: ["A18"], noCaptionFixture: ["A18"],
    noCascade: ["A19"], noRelicGuard: ["A20"],
    no3Rounds: ["A21"], no3RoundsGuard: ["A21"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  process.exit(same ? 0 : 1);
}
