// 594 入口回锁与艾恩链复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
// noEntryOpen / noRestore 会让同一个 VM 上下文的锁链段与艾恩段一起挂起，
// B2 属可解释的连带（同一 vmRun 内），不算误伤无关断言。
noEntryOpen: ["A2", "B1", "B2"], noLockGuard: ["A2", "B1"],
noSyncGuard: ["A2", "B1"], noRestore: ["A2", "B1", "B2"],
noCoreHook: ["A2"], noMigrationHook: ["A2"],
noCleanupFlag: ["A3"], noRapierBatch: ["A3", "B2"],
noBlockLossHook: ["A3"], noBlockLossArg: ["A3"], noTriggerArg: ["A3"],
};
const injects = {
  noEntryOpen: f => { f.lock = f.lock.replace("function entryOpen() {", "function entryOpenX() {")
    .replace("return { ELITE_ID, LOCK_FLAG, OPEN_FLAG, TEXT, entryOpen, restoreWhileClosed,",
      "return { ELITE_ID, LOCK_FLAG, OPEN_FLAG, TEXT, restoreWhileClosed,"); },
  noLockGuard: f => { f.lock = f.lock.replace("    if (!entryOpen()) return false;\n", ""); },
  noSyncGuard: f => { f.lock = f.lock.replace("    if (!entryOpen()) return restoreWhileClosed(state);\n", ""); },
  noRestore: f => { f.lock = f.lock.replace("function restoreWhileClosed(state) {", "function restoreWhileClosedX(state) {"); },
  noCoreHook: f => { f.core = f.core.replace("window.DemonCastlePreshiLock?.lockOnOpen?.(core)",
    "window.DemonCastlePreshiLock?.lockOnOpenX?.(core)"); },
  noMigrationHook: f => { f.migration = f.migration.replace("window.DemonCastlePreshiLock?.syncOpenState?.(state);", ""); },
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
};
module.exports = injects;
module.exports.expected = expected;
