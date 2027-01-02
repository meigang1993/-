// 637 死亡结算 × 受击判定类技能 × 属性强化 100 次 · REVERT 反向注入矩阵
// 纯内存字符串替换，模拟「修复被回退 / 挂点漏补」，让护栏精准打红。
const expected = {
noJudgeOwnerHp: ["A1"], noJudgeTargetHp: ["A1"],
noJudgePendingOwner: ["A1"], noJudgePendingTarget: ["A1"],
noJudgeExport: ["A1"], noJudgeComment: ["A1"],
noMachineHook: ["A2"], noMachineComment: ["A2"],
noThornHook: ["A2"], noThornComment: ["A2"],
noElegyHook: ["A2"], noElegyOwnerHook: ["A2"], noElegyComment: ["A2"],
noFatalNow: ["A3"], noFatalCheck: ["A3"], noFatalComment: ["A3"],
noPendingFatal: ["A3"], noDiscardDead: ["A3"],
noStartedAt: ["A4"], noStartedAtClear: ["A4"],
noPreserveFallback: ["A4"], noPreserveComment: ["A4"],
noRevivalReset: ["A4"], noRisaReset: ["A4"], noMavicaReset: ["A4"],
noMax100: ["A5"], noCleanCap: ["A5"], noStepCap: ["A5"],
noHint100: ["A5"], hint70: ["A5"], noLocalCap: ["A5"], noStoreNormalize: ["A5"],
noKasimArt: ["A7"], noKasimBgm: ["A7"], noKasimComment: ["A7"],
noBudgetSha: ["A7"], noPlayableSha: ["A7"],
};
const injects = {
  noJudgeOwnerHp: f => { f.rules = f.rules
    .split("return !!owner && owner.hp > 0 && !!target && target.hp > 0")
    .join("return !!owner && !!target && target.hp > 0"); },
  noJudgeTargetHp: f => { f.rules = f.rules
    .split("return !!owner && owner.hp > 0 && !!target && target.hp > 0")
    .join("return !!owner && owner.hp > 0 && !!target"); },
  noJudgePendingOwner: f => { f.rules = f.rules
    .split("&& !window.SakuraRisaSkills?.pendingRevival?.(owner)")
    .join(""); },
  noJudgePendingTarget: f => { f.rules = f.rules
    .split("&& !window.SakuraRisaSkills?.pendingRevival?.(target);")
    .join(";"); },
  noJudgeExport: f => { f.rules = f.rules
    .split("return { isTriggerCard, isSingleTriggerCard, markCounterCard, canJudgeOnHit };")
    .join("return { isTriggerCard, isSingleTriggerCard, markCounterCard };"); },
  noJudgeComment: f => { f.rules = f.rules
    .split("637【受击判定类技能】共同口径").join("历史注释"); },
  noMachineHook: f => { f.machine = f.machine
    .split('|| !window.BattleCounterattackRules?.canJudgeOnHit?.(target, target)')
    .join(""); },
  noMachineComment: f => { f.machine = f.machine
    .split("637：受击判定类技能，判定者（本装置拥有者）被击杀后不再触发判定。")
    .join("历史注释"); },
  noThornHook: f => { f.thorn = f.thorn
    .split('if (!window.BattleCounterattackRules?.canJudgeOnHit?.(target, target)) return false;')
    .join(""); },
  noThornComment: f => { f.thorn = f.thorn
    .split("637：受击判定类技能，判定者（血刺拥有者）被击杀后不再触发判定。")
    .join("历史注释"); },
  noElegyHook: f => { f.elegy = f.elegy
    .split('if (!window.BattleCounterattackRules?.canJudgeOnHit?.(target, target)) return false;')
    .join(""); },
  noElegyOwnerHook: f => { f.elegy = f.elegy
    .split('&& window.BattleCounterattackRules?.canJudgeOnHit?.(u, target)')
    .join(""); },
  noElegyComment: f => { f.elegy = f.elegy
    .split("637：受击判定类技能，受击方（触发者）被本次伤害击杀后不再触发判定")
    .join("历史注释"); },
  noFatalNow: f => { f.handlers = f.handlers
    .split("const fatalNow = fatal(unit);").join("const fatalNowX = fatal(unit);"); },
  noFatalCheck: f => { f.handlers = f.handlers
    .split("if (fatalNow) window.BattleSystem?.checkDefeat?.(state);").join(""); },
  noFatalComment: f => { f.handlers = f.handlers
    .split("637：致命浮字已播完（事件已 shift 出队列），此刻立即收口阵亡弃牌。")
    .join("历史注释"); },
  noPendingFatal: f => { f.defeat = f.defeat
    .split("if (pendingFatalAnim(b)) return false;").join(""); },
  noDiscardDead: f => { f.defeat = f.defeat
    .split("if (!b.test) discardDeadHands(state, b);").join(""); },
  noStartedAt: f => { f.units = f.units
    .split("unitData.deathAnimStartedAt = performance.now();").join(""); },
  noStartedAtClear: f => { f.units = f.units
    .split("delete unitData.deathAnimStartedAt;").join(""); },
  noPreserveFallback: f => { f.preservation = f.preservation
    .split("if (unit?.deathAnimStartedAt != null) time = performance.now() - unit.deathAnimStartedAt;")
    .join(""); },
  noPreserveComment: f => { f.preservation = f.preservation
    .split("637：整屏重建可能发生在动画对象刚创建").join("历史说明"); },
  noRevivalReset: f => { f.ghoulRevival = f.ghoulRevival
    .split("deathAnimStartedAt").join("deathAnimStartedX"); },
  noRisaReset: f => { f.risaRevival = f.risaRevival
    .split("deathAnimStartedAt").join("deathAnimStartedX"); },
  noMavicaReset: f => { f.mavicaEffects = f.mavicaEffects
    .split("deathAnimStartedAt").join("deathAnimStartedX"); },
  noMax100: f => { f.enhance = f.enhance
    .split("const MAX_LEVEL = 100;").join("const MAX_LEVEL = 70;"); },
  noCleanCap: f => { f.enhance = f.enhance
    .split("return Math.min(MAX_LEVEL, raw);").join("return raw;"); },
  noStepCap: f => { f.enhance = f.enhance
    .split("next[key] = Math.min(MAX_LEVEL, next[key] + 1);")
    .join("next[key] = next[key] + 1;"); },
  noHint100: f => { f.uiInfo = f.uiInfo
    .split("各项分别累计，每项最多 100 次，达上限后该项不可再强化。")
    .join("各项分别累计。"); },
  hint70: f => { f.uiInfo = f.uiInfo
    .split("各项分别累计，每项最多 100 次，达上限后该项不可再强化。")
    .join("各项分别累计，每项最多 70 次，达上限后该项不可再强化。"); },
  noLocalCap: f => { f.localChar = f.localChar
    .split("if (levels[key] >= enhance.MAX_LEVEL) return outcomes.rejected;")
    .join(""); },
  noStoreNormalize: f => { f.store = f.store
    .split("window.CharacterEnhance?.normalize?.(c)").join("null"); },
  noKasimArt: f => { f.kasimData = f.kasimData
    .split('art: "./assets/demon-castle-enemies/four-general-kasim.396072ba.webp",')
    .join(""); },
  noKasimBgm: f => { f.kasimData = f.kasimData
    .split('bgm: "./assets/new-bgm/four-general-kasim.331b9390.ogg",')
    .join(""); },
  noKasimComment: f => { f.kasimData = f.kasimData
    .split("637 立绘与 BGM 取自 482/487 魔王城素材合集").join("历史注释"); },
  noBudgetSha: f => { f.budget = f.budget
    .split('"assets/new-bgm/four-general-kasim.331b9390.ogg":')
    .join('"assets/new-bgm/four-general-kasim-X.331b9390.ogg":'); },
  noPlayableSha: f => { f.bgmPlayable = f.bgmPlayable
    .split('"four-general-kasim.331b9390.ogg"').join('"four-general-kasim-X.331b9390.ogg"'); },
};
module.exports = injects;
module.exports.expected = expected;
