// 620 四大将玛薇卡护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 618 出包轮纪律：注入必须全局替换，否则记忆回执二次提及锚点会让断言假绿。
const expected = {
  noEliteData: ["A1", "A7"], noGroup: ["A1", "A7"], noCards: ["A2", "A7"],
  noRelics: ["A2", "A7"], noArt: ["A3"], noManifest: ["A4"],
  noDungeonPool: ["A5"], noCoverageSource: ["A5"], noTactics: ["A5"],
  noSkillHook: ["A6"], noDamageHook: ["A6"], noHealHook: ["A6"],
  noTurnHook: ["A6"], noConsumeHook: ["A6"], noResponseHook: ["A6"],
  noAIHook: ["A6"], noWindAttribute: ["A6"], noWindFx: ["A6"],
  noBlackBar: ["A6"], noLines: ["A8"], noNotice: ["A8"], noCatalog: ["A9"],
};
const injects = {
  noEliteData: f => { f.data = f.data.split('id: "four_general_mavica"').join('id: "four_general_mavica_x"'); },
  noGroup: f => { f.data = f.data.split('"elf_ninja", "four_general_mavica", "elf_ninja"')
    .join('"four_general_mavica", "elf_ninja", "elf_ninja"'); },
  noCards: f => { f.cards = f.cards.split("C.eliteCards.push(...cards);").join("void 0;"); },
  noRelics: f => { f.relics = f.relics.split("Object.assign(window.GameDataRelics, relics);").join("void 0;"); },
  noArt: f => { f.art = f.art.split("card-art-wind-slash.c65a3a8b.webp").join("card-art-wind-slash.xxx.webp"); },
  noManifest: f => { f.manifest = f.manifest.split('"data-demon-castle-mavica.js"').join('"data-demon-castle-mavica-x.js"'); },
  noDungeonPool: f => { f.dungeon = f.dungeon.split("four_general_mavica: window.GameDataDemonCastleMavicaGroup").join("four_general_mavica_x: []"); },
  noCoverageSource: f => { f.coverage = f.coverage.split('"data-demon-castle-mavica-cards.js"').join('"data-demon-castle-mavica-x.js"'); },
  noTactics: f => { f.tactics = f.tactics.split("if (card.flowerElixir)").join("if (false)"); },
  noSkillHook: f => { f.hooks = f.hooks.split("DemonCastleMavicaSkills?.handleSkillCard").join("DemonCastleMavicaSkillsX?.handleSkillCard"); },
  noDamageHook: f => { f.hit = f.hit.split("convertSlashDamage").join("noSlashConversion"); },
  noHealHook: f => { f.hp = f.hp.split("afterAnyHeal").join("noSymbiosisHook"); },
  noTurnHook: f => { f.turnStart = f.turnStart.split("onEnemyTurnStart").join("noLeafHook"); },
  noConsumeHook: f => { f.cardsSystem = f.cardsSystem.split("redirectUsedConsumable").join("noThroneHook"); },
  noResponseHook: f => { f.attackFlow = f.attackFlow.split("blocksResponse").join("noWindResponseHook"); },
  noAIHook: f => { f.battleAI = f.battleAI.split("DemonCastleMavicaAI?.aiMove").join("DemonCastleMavicaAIX?.aiMove"); },
  noWindAttribute: f => { f.attributes = f.attributes.split('wind: "风"').join('wind: "岚"'); },
  noWindFx: f => { f.fxCss = f.fxCss.split(".damage-attribute-wind::before").join(".damage-attribute-wind-x::before"); },
  noBlackBar: f => { f.combatBar = f.combatBar.split("bar-mavica-lost").join("bar-mavica-x"); },
  noLines: f => { f.lines = f.lines.split("four_general_mavica:").join("four_general_mavica_x:"); },
  noNotice: f => { f.notice = f.notice.split("【620 四大将玛薇卡】").join("【620X 四大将玛薇卡】"); },
  noCatalog: f => { f.catalog = f.catalog.split('"check-620-mavica.js"').join('"check-620-mavica-x.js"'); },
};
module.exports = injects;
module.exports.expected = expected;
