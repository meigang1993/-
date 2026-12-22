// 632 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
  noZeroReturn: ["A1", "A4"], noBaseKeep: ["A1", "A4"],
  noHitSkip: ["A1"], noHitHook: ["A1"],
  noTestRecovery: ["A2"], noDefeatFlag: ["A2"], noDrain: ["A2"],
  noHeroCopy: ["A3"], noHealParty: ["A3"], noSyncRatio: ["A3"],
  noNotice: ["A5"], noCatalog: ["A5"], noAudit: ["A5"], noVersion: ["A5"],
  noAgents: ["A5"], noDiary: ["A5"], noEnglish: ["A5"], noLive: ["A5"],
  noG628: ["A6"], noSplitHard: ["A6"],
};
const injects = {
  noZeroReturn: f => { f.skills = f.skills.split('return "zero";').join('return true;'); },
  noBaseKeep: f => { f.skills = f.skills
    .split("target.maxHpBase ??= before;").join(""); },
  noHitSkip: f => { f.hit = f.hit.split('if (slashCap !== "zero")').join("if (true)"); },
  noHitHook: f => { f.hit = f.hit
    .split("window.DemonCastleMavicaSkills?.convertSlashDamage?.(")
    .join("window.NoPoisonFlowerHook?.("); },
  noTestRecovery: f => { f.defeat = f.defeat
    .split("a.hp = a.maxHp; a.block = 0;").join("a.hp = a.maxHpBase || a.maxHp;"); },
  noDefeatFlag: f => { f.defeat = f.defeat
    .split("b.failedTriggered = true; b.pendingDefeat = true; b.locked = true;")
    .join(""); },
  noDrain: f => { f.drain = f.drain
    .split("window.BattleSystem?.settlePending?.(state)").join("false"); },
  noHeroCopy: f => { f.setup = f.setup
    .split("const bonus = relicStats(state, c.id), stats = withLimits({ ...(fullHp ? (c.testStats || c.stats) : c.stats) });")
    .join("const bonus = relicStats(state, c.id), stats = c.stats;"); },
  noHealParty: f => { f.outcomes = f.outcomes
    .split("if (c) c.hp = c.stats.maxHp; }); }")
    .join("if (c) c.hp = c.hp; }); }"); },
  noSyncRatio: f => { f.nodeRewards = f.nodeRewards
    .split("Math.round(character.stats.maxHp * ratio)")
    .join("Math.round(ally.maxHp * ratio)"); },
  noNotice: f => { f.recent = f.recent.split("【632 削命毒花").join("【632X 毒花"); },
  noCatalog: f => { f.catalog = f.catalog
    .split('"check-632-poison-flower-defeat.js",').join('"check-632X.js",'); },
  noAudit: f => { f.audit475 = f.audit475
    .split("C.tests.length === 928").join("C.tests.length === 895"); },
  noVersion: f => { f.html = f.html.split("20260915-670").join("20260915-589"); },
  noAgents: f => { f.agents = f.agents.split("632 削命毒花").join("632X 毒花"); },
  noDiary: f => { f.diary = f.diary.split("## §632").join("## 632X"); },
  noEnglish: f => { f.english = f.english.split("632 canon").join("632X canon"); },
  noLive: f => { f.live = f.live.split('ck("B2').join('ckX("B2'); },
  noG628: f => { f.g628 = f.g628.split("628 四项复查护栏").join("628X 四项复查护栏"); },
  noSplitHard: f => { f.lineCount = f.lineCount.split("const HARD = 189;").join("const HARD = 199;"); },
};
module.exports = injects;
module.exports.expected = expected;
