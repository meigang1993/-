// 575 角色普雷希新技能护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noEliteGuard: ["A2", "B1", "B2", "B3"],
noLines: ["A2"],
noAccess: ["A2", "B3"],
noSync574: ["A4"],
};
const injects = {
  noEliteGuard: f => { f.skills = f.skills.replace('|| has(u, "女王调教");', ";"); },
  noLines: f => { f.lines = f.lines.replace(
    '"男人，在魅魔族眼里就是加油机罢了。", "女王调教": "今日，好好教训你这个不听话的家伙♥"',
    '"男人，在魅魔族眼里就是加油机罢了。", "女王调教X": "今日"'); },
  noAccess: f => { f.access = f.access.replace(
    '{ flags: ["queenTraining"], name: "女王调教", target: "enemy" },',
    '{ flags: ["queenTrainingX"], name: "女王调教", target: "enemy" },'); },
  noSync574: f => { f.live574 = f.live574.replace(
    'E.charSkills.join() === "女王威压,女王榨取,女王调教" && E.charInState === 3',
    'E.charSkills.join() === "女王威压,女王榨取" && E.charInState === 2'); },
};
module.exports = injects;
module.exports.expected = expected;
