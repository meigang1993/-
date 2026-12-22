// 574 英雄级精英池与调教徽章护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noHellGroup: ["A1", "B2"], noRelicFlag: ["A1"],
  noTrainingMark: ["A2", "B1"], noTrainingCond: ["A2", "B1"],
  noTrainingTip: ["A2", "B1"], noStatusJoin: ["A2", "B1"],
  noCss: ["A3"], noPctText: ["A3"],
  noNotice: ["A4"], noCatalog: ["A4"], noCounts: ["A4"],
  noAgents: ["A4"], noDiary: ["A4"], noEnglish: ["A4"], noVersion: ["A4"],
};
const injects = {
  noHellGroup: f => { f.dungeon = f.dungeon.replace(
    "diff, type, window.GameDataDemonCastleEliteGroup, state)", 'diff, type, ["four_general_preshi"], state)'); },
  noRelicFlag: f => { f.world = f.world.replace('enemyRelics: true,', "enemyRelics: false,"); },
  noTrainingMark: f => { f.status = f.status.replace('class="status-icon training-mark"', 'class="status-icon"'); },
  noTrainingCond: f => { f.status = f.status.replace("unitData.trainedBy && unitData.hp > 0", "unitData.trainedBy"); },
  noTrainingTip: f => { f.status = f.status.replace('title="调教：被四大将普雷希【女王调教】标记', 'title="调教X：被四大将普雷希【女王调教】标记'); },
  noStatusJoin: f => { f.status = f.status.replace("${burning}${lock}${training}${tyrant}${magicEye}${statuses}", "${burning}${lock}${tyrant}${magicEye}${statuses}"); },
  noCss: f => { f.css = f.css.replace(".status-icon.training-mark {", ".status-icon.training-mark-x {"); },
  noPctText: f => { f.css = f.css.replace("#a3328c, #4a1246", "#d83f94, #7a1652"); },
  noNotice: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-574-hell-elite-pool.js",', '"check-574X.js",'); },
  noCounts: f => { f.audit475 = f.audit475.replace("C.tests.length === 931", "C.tests.length === 816"); },
  noAgents: f => { f.agents = f.agents.replace("- **574 四大将普雷希英雄级怪物池", "- **574X 四大将普雷希英雄级怪物池"); },
  noDiary: f => { f.diary = f.diary.replace("## §574", "## §599"); },
  noEnglish: f => { f.english = f.english.replace("574 hell pool (canonical)", "574X"); },
  noVersion: f => { f.html = f.html.replace(/20260915-684/g, "20260915-538"); },
};
module.exports = injects;
module.exports.expected = expected;
