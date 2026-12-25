// 651 起时点快照注入重定为动态口径（公告结构 / 计数 / 版本戳互校）。
// 628 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
  noZeroReturn: ["A1", "A5"], noHitSkip: ["A1"], noFlowerGuard: ["A1", "A5"],
  noRecentClean: ["A2", "A4"], noArchiveClean: ["A2"], noLatest: ["A2"],
  noNotice: ["A2", "A4"],
  noLive: ["A3"],
  noCatalog: ["A4"], noAudit: ["A4"], noVersion: ["A4"],
  noAgents: ["A4"], noDiary: ["A4"], noEnglish: ["A4"],
  noContinuation: ["A6"], no627Guard: ["A6"], no346Guard: ["A6"],
  noSplitHard: ["A6"],
};
const injects = {
  noZeroReturn: f => { f.skills = f.skills
    .split('return "zero";').join('return true;'); },
  noHitSkip: f => { f.hit = f.hit
    .split('if (slashCap !== "zero")').join('if (true)'); },
  noFlowerGuard: f => { f.effects = f.effects
    .split('if (!S.canReviveWithElixir?.(target)) return false;').join('if (false) return false;'); },
  noRecentClean: f => { f.recent = f.recent
    .split('window.UpdateNoticeRecent = [{ title: "2026年12月22日 · 今日更新", items: [')
    .join('window.UpdateNoticeRecent = [{ title: "2026年12月11日 · 今日更新", items: [')
    .replace('"] }];\n', '", "【450 鬼舞辻无零】历史条目" }, { title: "2026年12月7日 · 今日更新", items: [] }];\n'); },
  noArchiveClean: f => { f.archive = f.archive
    .split('window.UpdateNoticeArchive = [];')
    .join('window.UpdateNoticeArchive = [{ title: "2026年12月7日 · 今日更新", items: [] }];'); },
  // 663 旧时点删除：公告日期会随轮次更新，按当前 latest 结构动态替换，
  // 让 A2 的「latest 元信息与 recent 标题同源」判据真实打红。
  noLatest: f => { f.notice = f.notice.replace(
    /iso: "\d{4}-\d{2}-\d{2}", label: "[^"]+", badge: "[\d.]+"/,
    'iso: "2026-12-11", label: "2026年12月11日", badge: "2026.12.11"'); },
  noNotice: f => { f.recent = f.recent
    .split("window.UpdateNoticeRecent = [{ title:").join("window.UpdateNoticeRecent = [{ headline:"); },
  noLive: f => { f.live = f.live.split('ck("C7').join('ckX("C7'); },
  noCatalog: f => { f.catalog = f.catalog
    .split('"check-628-four-recheck.js",').join('"check-628X.js",'); },
  noAudit: f => { f.audit475 = f.audit475.replace(/C\.tests\.length === \d+/, "C.tests.length === 1"); },
  noVersion: f => { f.html = f.html.replace(/20260915-\d+/, "20260915-1"); },
  noAgents: f => { f.agents = f.agents.split("628 四项复查").join("628X 四项复查"); },
  noDiary: f => { f.diary = f.diary.split("## §628").join("## 628X"); },
  noEnglish: f => { f.english = f.english.split("628 canon").join("628X canon"); },
  noContinuation: f => { f.reactionQueue = f.reactionQueue
    .split("battle.manualDodgeResume = base").join("battle.manualDodgeResumeX = base"); },
  no627Guard: f => { f.g627 = f.g627.split("627 手动响应牌").join("627X 手动响应牌"); },
  no346Guard: f => { f.g346 = f.g346.split("628 清理后单一最新条目").join("628X 清理后单一最新条目"); },
  noSplitHard: f => { f.lineCount = f.lineCount.split("const HARD = 189;").join("const HARD = 199;"); },
};
module.exports = injects;
module.exports.expected = expected;
