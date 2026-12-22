// 601 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noCap: ["A1", "B1"], noCapSource: ["A1", "B1"],
  noCapMargin: ["A1", "B1"], noLazyCap: ["A1"],
  noLog30: ["A1", "B1"], noLimit1000: ["A1"], noValidation: ["A1", "B2"],
  noStealEvent: ["A3"], noStealRunner: ["A3"], noStealFace: ["A3"],
  noClearPending: ["A3"], noLive601: ["A4"], noNotice601: ["A5"],
  noCatalog: ["A6"], noMemory: ["A5", "A6"], noVersion: ["A6"],
  noPanelCount: ["A2"],
};
const injects = {
  noCap: f => { f.log = f.log.replace(
    ".slice(0, battleLogCap())", ""); },
  noCapSource: f => { f.log = f.log.replace(
    "window.GameStoreSaveLimits?.limits?.lists?.battleLog ?? 1000", "1000"); },
  noCapMargin: f => { f.log = f.log.replace(") - 1);", ") - 0);"); },
  noLazyCap: f => { f.log = f.log.replace("惰性取上限", "取上限"); },
  noLog30: f => { f.log = f.log.replace("slice(0, 30)", "slice(0, 10)"); },
  noLimit1000: f => { f.limits = f.limits.replace("battleLog: 1000", "battleLog: 500"); },
  noValidation: f => { f.validation = f.validation.replace(
    "Object.entries(limits.lists).some(([key, max]) => raw[key] != null",
    "Object.entries({}).some(([key, max]) => raw[key] != null"); },
  noStealEvent: f => { f.boss = f.boss.replace(
    "battle.animQueue?.push({ type: \"stealCard\"", "battle.animQueue?.push({ type: \"stealCardX\""); },
  noStealRunner: f => { f.runner = f.runner.replace(
    "await handlers.stealCard(event, renderThrottled, active)", "// no steal handler"); },
  noStealFace: f => { f.transfers = f.transfers.split("revealFace: false").join("revealFace: true"); },
  noClearPending: f => { f.motion = f.motion.replace(
    "(event.cards || []).forEach(card => { delete card._pendingDraw; });", "// no clear"); },
  noLive601: f => { f.live601 = f.live601.split("BattleEffects.drain").join("BattleEffects.NO_DRAIN"); },
  noNotice601: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-601-magic-eye-flight-and-battlelog.js",', '"check-601X.js",'); },
  noMemory: f => { f.agents = f.agents.replace(
    "601 回归魔眼移牌动画与牌局记录上限复查", "601X 验收"); },
  noVersion: f => { f.pkg = f.pkg.replace(/"version": "26\.0915\.\d+"/, '"version": "26.0915.001"'); },
  noPanelCount: f => { f.panel = f.panel.replace("<small>${entries.length}条</small>", "<small>条</small>"); },
};
module.exports = injects;
module.exports.expected = expected;
