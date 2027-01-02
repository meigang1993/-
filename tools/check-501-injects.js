// 501 魔王城 BGM 与选怪定位护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noRole: ["A1", "B2"], noAudioSha: ["A4"], noBudgetPath: ["A4"],
};
const injects = {
  noRole: f => { f.enemies = f.enemies.replace(/, role: "[^"]+"/g, ""); },
  noAudioSha: f => { f.budget = f.budget.replace(
    "18fcfadd2ee08538ad8593fc75f4822a6fc04b5602366031d809f35560d1e534",
    "0000000000000000000000000000000000000000000000000000000000000000"); },
  noBudgetPath: f => { f.budget = f.budget.replace(
    '  "assets/new-bgm/demon-castle-battle.18fcfadd.ogg":\n', '  "assets/new-bgm/other.ogg":\n'); },
};
module.exports = injects;
module.exports.expected = expected;
