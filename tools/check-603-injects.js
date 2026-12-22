// 603 图鉴解锁描述 + 萌虎跑跑移牌动画护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noCodexHint: ["A1"], noInfoHint: ["A1"], noNurseryHint: ["A1"],
  noFiveHints: ["A2"], noKaiichi: ["A2"], noWarriorHint: ["A2", "A3"],
  noDifficulty: ["A3"], noWarriorName: ["A3"], noGuard462: ["A3"],
  noCoreEvents: ["A4"], noPlainHints: ["A4"],
  noRootAnchor: ["A5", "B1"], noPending: ["A5"], noCleanup: ["A5"],
  noStealFly: ["A5"], noSpecialsChain: ["A5"],
  noLive603: ["A6"], noLive603Count: ["A6"],
  noNotice603: ["A7"], noMemory603: ["A7"], noCatalog: ["A7"],
  noVersion: ["A7"], noChecklist: ["A7"],
};
const injects = {
  noCodexHint: f => { f.codex = f.codex.replace("GameData.unlockHints?.[c.id]", "{}[c.id]"); },
  noInfoHint: f => { f.info = f.info.replace("window.GameData?.unlockHints?.[u.id]", "null"); },
  noNurseryHint: f => { f.nursery = f.nursery.replace("GameData.unlockHints?.[c.id]", "null"); },
  noFiveHints: f => { f.hints = f.hints.replace('hitwell: "首次击败内英组杀手伊迪斯后触发剧情加入"',
    'hitwell: "特殊剧情解锁"'); },
  noKaiichi: f => { f.hints = f.hints.replace(
    'hoshino_kaiichi: "首次通关兽人地下城·冒险级后与星野依一同触发剧情加入"',
    'hoshino_kaiichi: "解锁星野依后自动加入"'); },
  noWarriorHint: f => { f.hints = f.hints.replace(
    'artina: "首次通关兽人地下城·勇士级触发剧情加入"',
    'artina: "特殊剧情解锁"'); },
  noDifficulty: f => { f.ivandi = f.ivandi.replace('DIFFICULTY: "warrior"', 'DIFFICULTY: "normal"'); },
  noWarriorName: f => { f.world = f.world.replace('warrior: { name: "勇士级"', 'warrior: { name: "勇士"'); },
  noGuard462: f => { f.guard462 = f.guard462.replace("第一次通关水下列车·勇士级触发剧情加入",
    "第一次通关水下列车触发剧情加入"); },
  noCoreEvents: f => { f.coreEvents = f.coreEvents.replace(
    'core.defeatedElites?.includes("pursuer_edis")', 'core.flags.hitwellUnlockSeen'); },
  noPlainHints: f => { f.hints = f.hints.replace('ophelia: "首次通关水下列车后触发剧情加入"',
    'ophelia: "首次通关水下列车·勇士级后触发剧情加入"'); },
  noRootAnchor: f => { f.gerda = f.gerda.replace(
    "const root = card?._entitySourceCard || card;", "const root = card;"); },
  noPending: f => { f.gerda = f.gerda.replace("given._pendingDraw = true", "// no pending"); },
  noCleanup: f => { f.cleanup = f.cleanup.replace('"_gerdaRunPaid"', '"_gerdaRunPaidX"'); },
  noStealFly: f => { f.transfers = f.transfers.replace(/steal-card-fly/g, "card-transfer-flight"); },
  noSpecialsChain: f => { f.specials = f.specials.replace("const hitCard = { ...targetCard };",
    "const hitCard = targetCard;"); },
  noLive603: f => { f.live603 = f.live603.replace("W.BattleEffects.drain(st, W.render)",
    "// no real drain"); },
  noLive603Count: f => { f.live603 = f.live603.replace('ck("B4 全程零相关 JS 错误"',
    'ckX("B4 全程零相关 JS 错误"'); },
  noNotice603: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noMemory603: f => { f.agents = f.agents.replace("603 图鉴解锁条件描述", "603X 图鉴解锁描述"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-603-codex-hints-and-gerda-move.js",',
    '"check-603X.js",'); },
  noVersion: f => { f.pkg = f.pkg.replace(/"version": "26\.0915\.\d+"/, '"version": "26.0915.001"'); },
  noChecklist: f => { f.g497 = f.g497.split("㈮").join("ZZZ"); },
};
module.exports = injects;
module.exports.expected = expected;
