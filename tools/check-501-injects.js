// 501 魔王城 BGM 与选怪定位护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noBgm: ["A3", "B1", "B2"], noRole: ["A1", "B2"], noAudioSha: ["A4"], noBudgetPath: ["A4"],
  noPlayableWhitelist: ["A4"], noNotice: ["A6"], noAgents: ["A6"], noDiary: ["A6"],
  noEnglish: ["A6"], noCatalog: ["A6"], noAudit475: ["A6"], noVersion: ["A6"],
};
const injects = {
  noBgm: f => { f.future = f.future.replace(
    '    bgm: "./assets/new-bgm/demon-castle-battle.18fcfadd.ogg",\n', ""); },
  noRole: f => { f.enemies = f.enemies.replace(/, role: "[^"]+"/g, ""); },
  noAudioSha: f => { f.budget = f.budget.replace(
    "18fcfadd2ee08538ad8593fc75f4822a6fc04b5602366031d809f35560d1e534",
    "0000000000000000000000000000000000000000000000000000000000000000"); },
  noBudgetPath: f => { f.budget = f.budget.replace(
    '  "assets/new-bgm/demon-castle-battle.18fcfadd.ogg":\n', '  "assets/new-bgm/other.ogg":\n'); },
  noPlayableWhitelist: f => { f.bgmPlayable = f.bgmPlayable.replace(
    '"demon-castle-battle.18fcfadd.ogg"', '"other.ogg"'); },
  // 663 旧时点删除：628 公告内嵌早已被 654 清空，改用当前结构锚点。
  noNotice: f => { f.notice = f.notice.replace("window.UpdateNoticeRecent = [{ title:", "window.UpdateNoticeRecentX = [{ title:"); },
  noAgents: f => { f.agents = f.agents.replace("- **501 魔王城 BGM", "- **501X 魔王城 BGM"); },
  // 501-sync 后开发日记同时有 §501 修复节与 §501 推送回执节，须全局替换。
  noDiary: f => { f.diary = f.diary.replace(/## §501/g, "## §599"); },
  noEnglish: f => { f.english = f.english.replace("501 demon castle BGM and picker role (canonical)", "501X"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-501-demon-castle-bgm-role.js",', '"check-501X.js",'); },
  // 576/577：475 计数夹具随登记演进（820→823），反向注入按当前值动态替换，
  // 不硬编码过期数字，否则注入字面命中不到、REVERT 假精准。
  noAudit475: f => { f.audit475 = f.audit475.replace(/C\.tests\.length === \d+/g, "C.tests.length === 799"); },
  // 663 旧时点删除：不再写死 691，按当前版本戳动态替换以破坏 html/pkg 互校。
  noVersion: f => { f.html = f.html.replace(/20260915-\d+/g, "20260915-562"); },
};
module.exports = injects;
module.exports.expected = expected;
