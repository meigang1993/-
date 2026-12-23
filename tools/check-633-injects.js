// 633 凯西姆复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
  noTargetless: ["A2"], noHealActual: ["A2"],
  noElite: ["A1"], noCards: ["A1"], noBundles: ["A1", "A3"],
  noSkillHook: ["A3"], noResumeHook: ["A3"], noDamageHook: ["A3", "A8"],
  noAIMove: ["A3"], noAIShield: ["A3"], noPlayKasim: ["A3"],
  noOnce: ["A3"], noTurnReset: ["A3"],
  noCommon: ["A4"], noWaterGate: ["A4"], noFaceDown: ["A4"], noForkPayload: ["A4"],
  noNotice: ["A5"], noCatalog: ["A5"], noAudit: ["A5"], noVersion: ["A5"],
  noCodeload: ["A5"], noAgents: ["A5", "A10"], noDiary: ["A5", "A10"],
  noEnglish: ["A5"], noLive: ["A5"],
  noSplitHard: ["A6"], noAuditCanon: ["A6"],
  noCommonHeal: ["A7"], noBeforeHeal: ["A7"], noElegyHeal: ["A7"],
  noFleshLog: ["A2"], noLiveG: ["A5", "A7"],
  tsGuardWrongTarget: ["A8"], noLiveH: ["A5", "A8"],
  noFieldMarks: ["A9"], noNegativeSource: ["A9"], noPurifyFirst: ["A9"],
  noPlayabilitySource: ["A9"], noLiveI: ["A5", "A9"],
  noFleshFirst: ["A10"], noAiLogicPool: ["A10"], noCatalogHeroic: ["A5", "A10"],
  noHeroicAuditCanon: ["A10"], noLiveB3: ["A10"],
};
const injects = {
  noTargetless: f => { f.cards = f.cards.split("targetless: true, suits,").join("selfTarget: true, suits,"); },
  noHealActual: f => { f.cardFx = f.cardFx
    .split("h.healCap(actor, amount), api").join("amount, api"); },
  noElite: f => { f.elite = f.elite.split('id: "four_general_kasim"').join('id: "four_general_kasim_x"'); },
  noCards: f => { f.cards = f.cards.split("C.eliteUnlocks.four_general_kasim").join("C.eliteUnlocks.none_kasim"); },
  noBundles: f => { f.bundles = f.bundles
    .split('"demon-castle-kasim-common.js"').join('"demon-castle-kasim-common-x.js"')
    .split('"battle-card-playability-kasim.js"').join('"battle-card-playability-kasim-x.js"'); },
  noSkillHook: f => { f.skillHooks = f.skillHooks
    .split("window.DemonCastleKasimSkills?.handleSkillCard?.(")
    .join("window.NoKasimSkillHook?.("); },
  noResumeHook: f => { f.resume = f.resume
    .split("window.DemonCastleKasimSkills?.afterCardPlayed?.(")
    .join("window.NoKasimResumeHook?.("); },
  noDamageHook: f => { f.triggers = f.triggers
    .split("window.DemonCastleKasimSkills?.afterDamage?.(")
    .join("window.NoKasimDamageHook?.("); },
  noAIMove: f => { f.battleAI = f.battleAI
    .split("window.DemonCastleKasimAI?.aiMove?.(")
    .join("window.NoKasimAI?.aiMove?.("); },
  noAIShield: f => { f.battleAI = f.battleAI
    .split("window.DemonCastleKasimCommon?.activeSkill?.(actor, relicSkill?.card)")
    .join("false"); },
  noPlayKasim: f => { f.play = f.play
    .split("window.BattleCardPlayabilityKasim?.blocked?.(actor, card, battle)")
    .join("false"); },
  noOnce: f => { f.once = f.once
    .split('["waterPrison", "usedWaterPrison"], ["seaGodFork", "usedSeaGodFork"]')
    .join('["waterPrison", "usedWaterPrisonX"], ["seaGodFork", "usedSeaGodForkX"]'); },
  noTurnReset: f => { f.turnState = f.turnState
    .split("unit.usedWaterPrison = false; unit.usedSeaGodFork = false;")
    .join(""); },
  noCommon: f => { f.common = f.common.split("const NEGATIVE_MARKS = Object.freeze(").join("const NEGATIVE_MARKS_X = Object.freeze("); },
  noWaterGate: f => { f.skills = f.skills
    .split("function canWaterPrison(state, actor)")
    .join("function canWaterPrisonX(state, actor)"); },
  noFaceDown: f => { f.cardFx = f.cardFx
    .split("window.GuardKellySkills?.markFaceDown")
    .join("window.NoFaceDownHook?.markFaceDown"); },
  noForkPayload: f => { f.relicFx = f.relicFx
    .split("hybridAttack: true").join("hybridAttack: false"); },
  noNotice: f => { f.recent = f.recent.split("【637 死亡结算与受击判定复查").join("【635X 内容"); },
  noCatalog: f => { f.catalog = f.catalog.split('"check-633-kasim.js",').join('"check-633X.js",'); },
  noAudit: f => { f.audit475 = f.audit475.split("C.tests.length === 941").join("C.tests.length === 895"); },
  noVersion: f => { f.html = f.html.split("20260915-696").join("20260915-589"); },
  noCodeload: f => { f.codeload = f.codeload
    .split("公告 1 期 1 条 637 最新内容").join("公告 1 期 1 条 630 最新内容"); },
  noAgents: f => { f.agents = f.agents.split("633 凯西姆").join("633X 凯西姆"); },
  noDiary: f => { f.diary = f.diary.split("## §633").join("## 633X"); },
  noEnglish: f => { f.english = f.english.split("633 canon").join("633X canon"); },
  noLive: f => { f.live = f.live.split('ck("F1').join('ckX("F1'); },
  noSplitHard: f => { f.lineCount = f.lineCount.split("const HARD = 189;").join("const HARD = 199;"); },
  noAuditCanon: f => { f.audit475 = f.audit475.split("633 四大将凯西姆").join("633X 凯西姆"); },
  noCommonHeal: f => { f.common = f.common
    .split('function unifiedHeal(state, actor, unit, amount, api = {}, cardName = "人鱼肉")')
    .join('function unifiedHealX(state, actor, unit, amount, api = {}, cardName = "人鱼肉")'); },
  noBeforeHeal: f => { f.common = f.common
    .split("window.EnemySkills?.beforeHeal?.(").join("window.NoBeforeHeal?.("); },
  noElegyHeal: f => { f.skills = f.skills
    .split('C.unifiedHeal(state, kasim, kasim, amount, api, "人鱼悲歌")')
    .join("H().healCap(kasim, amount)"); },
  noFleshLog: f => { f.cardFx = f.cardFx
    .split("if (!api?.specials?.healUnit)").join("if (true)"); },
  noLiveG: f => { f.live = f.live.split('ck("G1').join('ckX("G1'); },
  tsGuardWrongTarget: f => { f.triggers = f.triggers
    .split("    window.DemonCastleKasimSkills?.afterDamage?.(state, actor, target, card,")
    .join("    if (!tsStopped(target))\n    window.DemonCastleKasimSkills?.afterDamage?.(state, actor, target, card,"); },
  noLiveH: f => { f.live = f.live.split('ck("H1').join('ckX("H1'); },
  noFieldMarks: f => { f.common = f.common.split("const FIELD_MARKS = Object.freeze([").join("const FIELD_MARKS_X = Object.freeze(["); },
  noNegativeSource: f => { f.common = f.common.split("function hasNegativeMark(unit)").join("function hasNegativeMarkX(unit)"); },
  noPurifyFirst: f => { f.ai = f.ai
    .split("    const water = hand.find(c => c.mermaidHolyWater);")
    .join("    const water = null;"); },
  noPlayabilitySource: f => { f.playKasim = f.playKasim
    .split("DemonCastleKasimCommon?.hasNegativeMark?.(u)")
    .join("DemonCastleKasimCommon?.hasNegativeMarkX?.(u)"); },
  noLiveI: f => { f.live = f.live.split('ck("I1').join('ckX("I1'); },
  noFleshFirst: f => { f.ai = f.ai
    .split("633 英雄级怪物池实机：原排 ④ 会被 ③ 水牢术抢先")
    .join("历史注释"); },
  noAiLogicPool: f => { f.elite = f.elite
    .split("两张消耗牌都不发动后才优先发动水牢术")
    .join("优先发动水牢术"); },
  noCatalogHeroic: f => { f.catalog = f.catalog
    .split('"test-633-heroic-kasim-pool-live.js"').join('"test-633-heroic-kasim-pool-live-x.js"'); },
  noHeroicAuditCanon: f => { f.audit475 = f.audit475
    .split("633 凯西姆英雄级怪物池实机：登记 1 项").join("历史登记"); },
  noLiveB3: f => { f.heroicLive = f.heroicLive.split('ck("B3').join('ckX("B3'); },
};
module.exports = injects;
module.exports.expected = expected;
