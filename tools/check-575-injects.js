// 575 角色普雷希新技能护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noCharSkill: ["A1"],
  noEliteGuard: ["A2", "B1", "B2", "B3"],
  noLines: ["A2"],
  noAccess: ["A2", "B3"],
  noNotice: ["A3"],
  noCatalog: ["A3"],
  noCounts: ["A3"],
  noAgents: ["A3"],
  noDiary: ["A3"],
  noEnglish: ["A3"],
  noVersion: ["A3"],
  noSync574: ["A4"],
  no399: ["A4"],
};
const injects = {
  noCharSkill: f => { f.chars = f.chars.replace(
    'card: { name: "女王调教", type: "skill", queenTraining: true, noIntentCost: true, icon: "🔺" }',
    'card: { name: "女王调教X", type: "skill" }'); },
  noEliteGuard: f => { f.skills = f.skills.replace('|| has(u, "女王调教");', ";"); },
  noLines: f => { f.lines = f.lines.replace(
    '"男人，在魅魔族眼里就是加油机罢了。", "女王调教": "今日，好好教训你这个不听话的家伙♥"',
    '"男人，在魅魔族眼里就是加油机罢了。", "女王调教X": "今日"'); },
  noAccess: f => { f.access = f.access.replace(
    '{ flags: ["queenTraining"], name: "女王调教", target: "enemy" },',
    '{ flags: ["queenTrainingX"], name: "女王调教", target: "enemy" },'); },
  noNotice: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-575-character-preshi-training.js",', '"check-575X.js",'); },
  noCounts: f => { f.audit475 = f.audit475.replace("C.tests.length === 928", "C.tests.length === 819"); },
  noAgents: f => { f.agents = f.agents.replace("- **575 角色普雷希新技能", "- **575X 角色普雷希新技能"); },
  noDiary: f => { f.diary = f.diary.split("## §575").join("## §599"); },
  noEnglish: f => { f.english = f.english.replace("575 character preshi training (canonical)", "575X"); },
  noVersion: f => { f.html = f.html.replace(/20260915-670/g, "20260915-538"); },
  noSync574: f => { f.live574 = f.live574.replace(
    'E.charSkills.join() === "女王威压,女王榨取,女王调教" && E.charInState === 3',
    'E.charSkills.join() === "女王威压,女王榨取" && E.charInState === 2'); },
  no399: f => { f.audit399 = f.audit399.replace(
    "dataFiles.length === 37 && skills.length === 195", "dataFiles.length === 34 && skills.length === 191"); },
};
module.exports = injects;
module.exports.expected = expected;
