// 465 护栏 REVERT 注入表（内存替换，不落盘）与期望精确打红组。
const INJECT = {
  noMuzanIntro: { "src/original/battle-line-data.js": [
    ['    muzan: window.GameDataMuzan?.characters?.[0]?.entrance\n'
     + '      || "最初食尸鬼鬼舞辻无零参战。被囚百年，力量未复，护女儿却不必靠力量。",\n', '']] },
  noFusedIntro: { "src/original/battle-line-data.js": [
    ['    fused_girl: window.GameDataFusedGirl?.characters?.[0]?.entrance\n'
     + '      || "六个姐妹，一个身体。母亲大人，这次换我们一起保护你。",\n', '']] },
  noIvandiIntro: { "src/original/battle-line-data.js": [
    ['    ivandi: window.GameDataIvandi?.characters?.[0]?.entrance\n'
     + '      || "巴比伦大魅魔伊万迪参战。文武双全，谁来与我一战？",\n', '']] },
  noMuzanEntrance: { "src/original/data-muzan.js": [
    ['entrance: "最初食尸鬼鬼舞辻无零参战。被囚百年，力量未复，护女儿却不必靠力量。"',
     'entrance: ""']] },
  noFusedEntrance: { "src/original/data-fused-girl.js": [
    ['entrance: "六个姐妹，一个身体。母亲大人，这次换我们一起保护你。"',
     'entrance: ""']] },
  noIvandiEntrance: { "src/original/data-ivandi.js": [
    ['entrance: "巴比伦大魅魔伊万迪参战。文武双全，谁来与我一战？"',
     'entrance: ""']] },
  hardcodeIntro: { "src/original/battle-line-data.js": [
    ['    muzan: window.GameDataMuzan?.characters?.[0]?.entrance',
     '    muzan: "写死的台词" || window.GameDataMuzan?.characters?.[0]?.entrance']] },
  noControlSlash: { "src/original/underwater-train-control-skills.js": [
    ['    const duelSlash = c => !!window.CardDuelSlash?.isDuelSlash?.(c, duelCard);',
     '    const duelSlash = c => c.name === "杀（普攻）" && !c._pendingDraw;']] },
  noControlDuelArg: { "src/original/underwater-train-control-skills.js": [
    ["const n = resolveControlDuel(state, first, second, damage, duel);",
     "const n = resolveControlDuel(state, first, second, damage);"]] },
  noPendingRule: { "src/original/card-duel-slash.js": [
    ['if (!window.CardUtils?.isSingleKill?.(card)) return "";',
     'if (card?._pendingDraw || !window.CardUtils?.isSingleKill?.(card)) return "";']] },
  noNotice: { "src/original/update-notice-recent.js": [
    ["【465 三新角色登场台词", "【465X 三新角色登场台词"]] },
  noDocs: { ".ohmyagent/AGENTS.md": [
    ["465 四项复查纪律", "465X 四项复查纪律"]] },
  noQa: { "tools/qa-test-catalog.js": [
    ['"check-465-intro-duel.js",', '"check-465-intro-duelX.js",']] },
};
const EXPECTED = {
  noMuzanIntro: ["A1", "A3"], noFusedIntro: ["A1", "A3"], noIvandiIntro: ["A1", "A3"],
  noMuzanEntrance: ["A1", "A2"], noFusedEntrance: ["A1", "A2"],
  noIvandiEntrance: ["A1", "A2"],
  hardcodeIntro: ["A1", "A3"],
  noControlSlash: ["B1", "C1"], noControlDuelArg: ["C1"],
  noPendingRule: ["B1"],
  noNotice: ["D1"], noDocs: ["D2"], noQa: ["D2"],
};
module.exports = { INJECT, EXPECTED };
