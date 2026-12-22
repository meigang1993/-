// 602 复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noCap: ["A1", "B1"], noCapSource: ["A1"], noCapMargin: ["A1", "B1"],
  noLog30: ["A1", "B1"], noLimit1000: ["A1"], noValidation: ["A1", "B1", "B2"],
  noLive602: ["A2"], noFixedGroup: ["A2"], noWhenIdle: ["A2", "A3"],
  noStable: ["A3"], noPointers: ["A4"], noBubbleSkip: ["A4"],
  noNotice602: ["A5"], noChecklist: ["A5"], noMemory: ["A5"],
  noCatalog: ["A6"], noVersion: ["A6"],
};
const injects = {
  noCap: f => { f.log = f.log.replace(".slice(0, battleLogCap())", ""); },
  noCapSource: f => { f.log = f.log.replace(
    "window.GameStoreSaveLimits?.limits?.lists?.battleLog ?? 1000", "1000"); },
  noCapMargin: f => { f.log = f.log.replace(") - 1);", ") - 0);"); },
  noLog30: f => { f.log = f.log.replace("slice(0, 30)", "slice(0, 10)"); },
  noLimit1000: f => { f.limits = f.limits.replace("battleLog: 1000", "battleLog: 500"); },
  noValidation: f => { f.validation = f.validation.replace(
    "Object.entries(limits.lists).some(([key, max]) => raw[key] != null",
    "Object.entries({}).some(([key, max]) => raw[key] != null"); },
  noLive602: f => { f.live602 = f.live602.replace("for (let k = 0; k < 8; k++)", "for (let k = 0; k < 7; k++)"); },
  noFixedGroup: f => { f.live602 = f.live602.replace(
    '["demon_witch", "assassin_sakura_risa", "demon_witch"]',
    '["demon_witch"]'); },
  noWhenIdle: f => { f.live602 = f.live602.split("BattleEffects.whenIdle").join("BattleEffects.NO_IDLE"); },
  noStable: f => { f.persist = f.persist.replace(
    "!window.BattleEffects?.animating && !window.BattleEffects?.draining",
    "true"); },
  noPointers: f => { f.bindings = f.bindings.split("onpointerdown").join("onclick"); },
  noBubbleSkip: f => { f.bubble = f.bubble.split("battle.locked = false;").join("battle.locked = true;"); },
  noNotice602: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noChecklist: f => { f.g497 = f.g497.split("㈭").join("ZZZ"); },
  noMemory: f => { f.agents = f.agents.replace("602 玩家反馈复查", "602X 验收"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-602-player-report-recheck.js",', '"check-602X.js",'); },
  noVersion: f => { f.pkg = f.pkg.replace(/"version": "26\.0915\.\d+"/, '"version": "26.0915.001"'); },
};
module.exports = injects;
module.exports.expected = expected;
