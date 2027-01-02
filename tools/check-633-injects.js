// 633 凯西姆复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
noHealActual: ["A2"],
noElite: ["A1"], noCards: ["A1"], noBundles: ["A1", "A3"],
noSkillHook: ["A3"], noResumeHook: ["A3"],
noAIMove: ["A3"], noAIShield: ["A3"], noPlayKasim: ["A3"],
noOnce: ["A3"], noTurnReset: ["A3"],
noCommon: ["A4"], noWaterGate: ["A4"], noFaceDown: ["A4"], noForkPayload: ["A4"],
noFleshLog: ["A2"],
noFieldMarks: ["A9"], noNegativeSource: ["A9"], noPurifyFirst: ["A9"],
noPlayabilitySource: ["A9"],
noFleshFirst: ["A10"], noAiLogicPool: ["A10"],
noHeroicAuditCanon: ["A10"], noLiveB3: ["A10"],
};
const injects = {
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
  noFleshLog: f => { f.cardFx = f.cardFx
    .split("if (!api?.specials?.healUnit)").join("if (true)"); },
  noFieldMarks: f => { f.common = f.common.split("const FIELD_MARKS = Object.freeze([").join("const FIELD_MARKS_X = Object.freeze(["); },
  noNegativeSource: f => { f.common = f.common.split("function hasNegativeMark(unit)").join("function hasNegativeMarkX(unit)"); },
  noPurifyFirst: f => { f.ai = f.ai
    .split("    const water = hand.find(c => c.mermaidHolyWater);")
    .join("    const water = null;"); },
  noPlayabilitySource: f => { f.playKasim = f.playKasim
    .split("DemonCastleKasimCommon?.hasNegativeMark?.(u)")
    .join("DemonCastleKasimCommon?.hasNegativeMarkX?.(u)"); },
  noFleshFirst: f => { f.ai = f.ai
    .split("633 英雄级怪物池实机：原排 ④ 会被 ③ 水牢术抢先")
    .join("历史注释"); },
  noAiLogicPool: f => { f.elite = f.elite
    .split("两张消耗牌都不发动后才优先发动水牢术")
    .join("优先发动水牢术"); },
  noHeroicAuditCanon: f => { f.audit475 = f.audit475
    .split("633 凯西姆英雄级怪物池实机：登记 1 项").join("历史登记"); },
  noLiveB3: f => { f.heroicLive = f.heroicLive.split('ck("B3').join('ckX("B3'); },
};
module.exports = injects;
module.exports.expected = expected;
