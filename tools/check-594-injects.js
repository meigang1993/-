// 594 入口回锁与艾恩链复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noDevLocked: ["A1"], noDevHint: ["A1"],
  // noEntryOpen / noRestore 会让同一个 VM 上下文的锁链段与艾恩段一起挂起，
  // B2 属可解释的连带（同一 vmRun 内），不算误伤无关断言。
  noEntryOpen: ["A2", "B1", "B2"], noLockGuard: ["A2", "B1"],
  noSyncGuard: ["A2", "B1"], noRestore: ["A2", "B1", "B2"],
  noCoreHook: ["A2"], noMigrationHook: ["A2"], noUnlockNote: ["A2"],
  noCleanupFlag: ["A3"], noRapierBatch: ["A3", "B2"],
  noBlockLossHook: ["A3"], noBlockLossArg: ["A3"], noTriggerArg: ["A3"],
  noNotice594: ["A4"], noVersion: ["A4"], noCatalog: ["A4"],
  noMemory: ["A4"], noLive: ["A4"],
};
const injects = {
  noDevLocked: f => { f.future = f.future.replace("devLocked: true,", "devLocked: false,"); },
  noDevHint: f => { f.future = f.future.replace('devHint: "未开发完成（怪物设计中）"',
    'devHint: "副本已开放"'); },
  noEntryOpen: f => { f.lock = f.lock.replace("function entryOpen() {", "function entryOpenX() {")
    .replace("return { ELITE_ID, LOCK_FLAG, OPEN_FLAG, TEXT, entryOpen, restoreWhileClosed,",
      "return { ELITE_ID, LOCK_FLAG, OPEN_FLAG, TEXT, restoreWhileClosed,"); },
  noLockGuard: f => { f.lock = f.lock.replace("    if (!entryOpen()) return false;\n", ""); },
  noSyncGuard: f => { f.lock = f.lock.replace("    if (!entryOpen()) return restoreWhileClosed(state);\n", ""); },
  noRestore: f => { f.lock = f.lock.replace("function restoreWhileClosed(state) {", "function restoreWhileClosedX(state) {"); },
  noCoreHook: f => { f.core = f.core.replace("window.DemonCastlePreshiLock?.lockOnOpen?.(core)",
    "window.DemonCastlePreshiLock?.lockOnOpenX?.(core)"); },
  noMigrationHook: f => { f.migration = f.migration.replace("window.DemonCastlePreshiLock?.syncOpenState?.(state);", ""); },
  noUnlockNote: f => { f.unlock = f.unlock.split("副本尚未做完，入口暂不开放，普雷希不会被锁定")
    .join("副本已开放，普雷希暂时锁定"); },
  noCleanupFlag: f => { f.cleanup = f.cleanup.replace('"_einRepeatApplied",', '"_einRepeatAppliedX",'); },
  noRapierBatch: f => { f.bossEffects = f.bossEffects.replace(
    "if (window.BattleCards?.putMany) window.BattleCards.putMany(b, actor, consumables);\n    else consumables.forEach(c => put(b, actor, c));",
    "consumables.forEach(c => put(b, actor, c));"); },
  noBlockLossHook: f => { f.hooks = f.hooks.replace("if (hpLoss || blockLoss) window.DemonCastleBossSkills?.recordHit?.",
    "if (hpLoss) window.DemonCastleBossSkills?.recordHit?."); },
  noBlockLossArg: f => { f.hooks = f.hooks.replace("directDamage = null, blockLoss = 0)",
    "directDamage = null)"); },
  noTriggerArg: f => { f.triggers = f.triggers.replace("cardUser, directDamage, blockLoss)",
    "cardUser, directDamage)"); },
  noNotice594: f => { f.notice = f.notice.replace("【594 魔王城入口回锁与领主链严格复查】", "【594X】"); },
  noVersion: f => { f.html = f.html.replace(/20260915-659/g, "20260915-589"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-594-demon-castle-relock-and-ein-audit.js",',
    '"check-594X.js",'); },
  noMemory: f => { f.agents = f.agents.replace("594 入口回锁与艾恩链严格复查", "594X 入口回锁"); },
  noLive: f => { f.live = f.live.split("discardBatch").join("discard-batch-z"); },
};
module.exports = injects;
module.exports.expected = expected;
