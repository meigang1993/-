// 574 英雄级精英池与调教徽章护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noRelicFlag: ["A1"],
noTrainingMark: ["A2", "B1"], noTrainingCond: ["A2", "B1"],
noTrainingTip: ["A2", "B1"],
noCss: ["A3"], noPctText: ["A3"],
};
const injects = {
  noRelicFlag: f => { f.world = f.world.replace('enemyRelics: true,', "enemyRelics: false,"); },
  noTrainingMark: f => { f.status = f.status.replace('class="status-icon training-mark"', 'class="status-icon"'); },
  noTrainingCond: f => { f.status = f.status.replace("unitData.trainedBy && unitData.hp > 0", "unitData.trainedBy"); },
  noTrainingTip: f => { f.status = f.status.replace('title="调教：被四大将普雷希【女王调教】标记', 'title="调教X：被四大将普雷希【女王调教】标记'); },
  noCss: f => { f.css = f.css.replace(".status-icon.training-mark {", ".status-icon.training-mark-x {"); },
  noPctText: f => { f.css = f.css.replace("#a3328c, #4a1246", "#d83f94, #7a1652"); },
};
module.exports = injects;
module.exports.expected = expected;
