// 637 死亡结算 × 受击判定类技能 × 属性强化 100 次 · REVERT 反向注入矩阵
// 纯内存字符串替换，模拟「修复被回退 / 挂点漏补」，让护栏精准打红。
const expected = {
  noJudgeFn: ["A1"], noJudgeOwnerHp: ["A1"], noJudgeTargetHp: ["A1"],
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
  noVersion: ["A6"], noNotice: ["A6"], noCatalogGuard: ["A6"],
  noCatalogInjects: ["A6"], noCatalogLive: ["A6"],
  noAudit: ["A6"], noAgents: ["A6"], noDiary: ["A6"], noEnglish: ["A6"],
  noLive: ["A6"], noLiveA3: ["A6"], noLiveE1: ["A6"],
  noHard189: ["A6"], noBundles: ["A6"],
  noKasimArt: ["A7"], noKasimBgm: ["A7"], noKasimComment: ["A7"],
  noBudgetSha: ["A7"], noPlayableSha: ["A7"],
  noLiveG1: ["A7"], noLiveG2: ["A7"], noLiveG3: ["A7"], noLiveG4: ["A7"],
};
const injects = {
  noJudgeFn: f => { f.rules = f.rules
    .split("function canJudgeOnHit(owner, target) {")
    .join("function canJudgeOnHitX(owner, target) {"); },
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
  noVersion: f => { f.html = f.html.split("20260915-696").join("20260915-589"); },
  noNotice: f => { f.recent = f.recent
    .split("【637 死亡结算与受击判定复查").join("【637X 内容"); },
  noCatalogGuard: f => { f.catalog = f.catalog
    .split('"check-637-hit-judge-death.js",').join('"check-637-x.js",'); },
  noCatalogInjects: f => { f.catalog = f.catalog
    .split('"check-637-injects.js",').join('"check-637-x-injects.js",'); },
  noCatalogLive: f => { f.catalog = f.catalog
    .split('"test-637-hit-judge-death-live.js",').join('"test-637-x-live.js",'); },
  noAudit: f => { f.audit475 = f.audit475
    .split("C.tests.length === 941").join("C.tests.length === 938"); },
  noAgents: f => { f.agents = f.agents.split("637 死亡结算 × 受击判定复查").join("637X 内容"); },
  noDiary: f => { f.diary = f.diary.split("## §637").join("## 637-OLD"); },
  noEnglish: f => { f.english = f.english.split("637 death settlement").join("637X settlement"); },
  noLive: f => { f.live = f.live
    .split("637 死亡结算 × 受击判定 × 凯西姆素材 × 强化 100 次真实浏览器实机").join("637X 实机"); },
  noLiveA3: f => { f.live = f.live
    .split('ck("A3 弃牌与死亡动画同步收口').join('ckX("A3X'); },
  noLiveE1: f => { f.live = f.live
    .split('ck("E1 4 项属性强化上限 100 次').join('ckX("E1X'); },
  noHard189: f => { f.lineCount = f.lineCount
    .split("const HARD = 189;").join("const HARD = 200;"); },
  noBundles: f => { f.bundles = f.bundles
    .split('"battle-counterattack-rules.js"').join('"battle-counterattack-rules-x.js"'); },
  noKasimArt: f => { f.kasimData = f.kasimData
    .split('art: "./assets/demon-castle-enemies/four-general-kasim.396072ba.webp",')
    .join(""); },
  noKasimBgm: f => { f.kasimData = f.kasimData
    .split('bgm: "./assets/new-bgm/four-general-kasim.1cb2b504.ogg",')
    .join(""); },
  noKasimComment: f => { f.kasimData = f.kasimData
    .split("637 立绘与 BGM 取自 482/487 魔王城素材合集").join("历史注释"); },
  noBudgetSha: f => { f.budget = f.budget
    .split('"assets/new-bgm/four-general-kasim.1cb2b504.ogg":')
    .join('"assets/new-bgm/four-general-kasim-X.1cb2b504.ogg":'); },
  noPlayableSha: f => { f.bgmPlayable = f.bgmPlayable
    .split('"four-general-kasim.1cb2b504.ogg"').join('"four-general-kasim-X.1cb2b504.ogg"'); },
  noLiveG1: f => { f.live = f.live
    .split('ck("G1 数据表已接入凯西姆立绘与专属曲').join('ckX("G1X'); },
  noLiveG2: f => { f.live = f.live
    .split('ck("G2 真实战斗装配').join('ckX("G2X'); },
  noLiveG3: f => { f.live = f.live
    .split('ck("G3 战斗单位卡渲染真实立绘').join('ckX("G3X'); },
  noLiveG4: f => { f.live = f.live
    .split('ck("G4 专属曲素材真实可解码').join('ckX("G4X'); },
};
module.exports = injects;
module.exports.expected = expected;
