// 501 魔王城 BGM 与选怪定位护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noBgm: ["A3", "B1", "B2"], noRole: ["A1", "B2"], noAudioSha: ["A4"], noBudgetPath: ["A4"],
  noPlayableWhitelist: ["A4"], noNotice: ["A6"], noAgents: ["A6"], noDiary: ["A6"],
  noEnglish: ["A6"], noCatalog: ["A6"], noAudit475: ["A6"], noVersion: ["A6"],
};
const injects = {
  noBgm: f => { f.future = f.future.replace(
    '    bgm: "./assets/new-bgm/demon-castle-battle.18cccf0b.ogg",\n', ""); },
  noRole: f => { f.enemies = f.enemies.replace(/, role: "[^"]+"/g, ""); },
  noAudioSha: f => { f.budget = f.budget.replace(
    "18cccf0b9a0836012f1ead089eff29dd29f36ee2ac23ef108f80a1bd65c14d0e",
    "0000000000000000000000000000000000000000000000000000000000000000"); },
  noBudgetPath: f => { f.budget = f.budget.replace(
    '  "assets/new-bgm/demon-castle-battle.18cccf0b.ogg":\n', '  "assets/new-bgm/other.ogg":\n'); },
  noPlayableWhitelist: f => { f.bgmPlayable = f.bgmPlayable.replace(
    '"demon-castle-battle.18cccf0b.ogg"', '"other.ogg"'); },
  noNotice: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noAgents: f => { f.agents = f.agents.replace("- **501 魔王城 BGM", "- **501X 魔王城 BGM"); },
  // 501-sync 后开发日记同时有 §501 修复节与 §501 推送回执节，须全局替换。
  noDiary: f => { f.diary = f.diary.replace(/## §501/g, "## §599"); },
  noEnglish: f => { f.english = f.english.replace("501 demon castle BGM and picker role (canonical)", "501X"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-501-demon-castle-bgm-role.js",', '"check-501X.js",'); },
  // 576/577：475 计数夹具随登记演进（820→823），反向注入按当前值动态替换，
  // 不硬编码过期数字，否则注入字面命中不到、REVERT 假精准。
  noAudit475: f => { f.audit475 = f.audit475.replace(/C\.tests\.length === \d+/g, "C.tests.length === 799"); },
  noVersion: f => { f.html = f.html.replace(/20260915-670/g, "20260915-562"); },
};
module.exports = injects;
module.exports.expected = expected;
