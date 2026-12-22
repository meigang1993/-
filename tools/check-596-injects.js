// 596 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noGainBase: ["A1", "B1"],
  noSlashScore: ["A1", "B1"],
  noDupPenalty: ["A1", "B1"],
  noTopByCall: ["A1"],
  // noExport 让同一 VM 上下文的 gainValue 缺失，B1 属可解释连带。
  noExport: ["A1", "B1"],
  noThornLive: ["A2"],
  noThornHook: ["A2"],
  noHeroicLive: ["A3"],
  noRapierGuard: ["A3"],
  noChecklist: ["A4"],
  noChecklistGuard: ["A4"],
  noNotice596: ["A5"], noVersion: ["A5"], noCatalog: ["A5"],
  noMemory: ["A5"], noLive596: ["A5"],
};
const injects = {
  noGainBase: f => { f.helpers = f.helpers.replace("value += AI_GAIN_ATTACK_BASE;", ""); },
  noSlashScore: f => { f.helpers = f.helpers.replace(
    "value += planner.slashScore(actor, card, targetByPolicy(foes, true));", ""); },
  noDupPenalty: f => { f.helpers = f.helpers.replace(
    "return value - sameName * 12 - Math.min(3, sameKey) * 2;", "return value;"); },
  noTopByCall: f => { f.pakiki = f.pakiki.replace(
    "H.topBy(shown, c => H.gainValue(c, actor))", "shown[0]"); },
  noExport: f => { f.helpers = f.helpers.replace("keepValue, gainValue, keyCount",
    "keepValue, keyCount"); },
  noThornLive: f => { f.live595 = f.live595.replace(
    'ck("B6 血刺也是受击类', 'ck("B6X 血刺也是受击类'); },
  noThornHook: f => { f.triggers = f.triggers.replace(
    "MuzanSkills?.afterDamage?.(", "MuzanSkills?.afterDamageX?.("); },
  noHeroicLive: f => { f.live596 = f.live596.split("霸王色抗性").join("抗性X"); },
  noRapierGuard: f => { f.bossAI = f.bossAI.replace(
    "if (actor?.intent > 0 || !ctx) return null;", "if (!ctx) return null;"); },
  noChecklist: f => { f.agents = f.agents.split("㈥").join("(六)"); },
  noChecklistGuard: f => { f.g497 = f.g497.replace('check("A9 596/600/601 必检清单增补',
    'check("A9X 596 必检清单增补'); },
  noNotice596: f => { f.notice = f.notice.replace(
    "【596 零头小利评分选牌与英雄级艾恩复查】", "【596X】"); },
  noVersion: f => { f.html = f.html.replace(/20260915-668/g, "20260915-589"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-596-profit-score-heroic-ein.js",',
    '"check-596X.js",'); },
  noMemory: f => { f.agents = f.agents.replace(
    "596 零头小利评分选牌与英雄级艾恩复查", "596X 复查"); },
  noLive596: f => { f.live596 = f.live596.replace(
    "596 英雄级艾恩技能与饰品实机", "596X 实机"); },
};
module.exports = injects;
module.exports.expected = expected;
