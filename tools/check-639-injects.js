// 639 魔王城重新开放 · 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 每个注入只破坏一处 639 口径，验证 A 组对应断言精准打红。
module.exports = {
  recloseEntry: f => { f.future = f.future.replace(
    '    requiresFlag: "demonCastleUnlocked",',
    '    devLocked: true,\n    devHint: "未开发完成（怪物设计中）",\n    requiresFlag: "demonCastleUnlocked",'); },
  noReopenComment: f => { f.future = f.future.replace("639 副本做完按用户「开放魔王城」成对去掉 devLocked / devHint 重新开放。", "594 因副本未完成回锁入口。"); },
  noServerLockHook: f => { f.core = f.core.replace("window.DemonCastlePreshiLock?.lockOnOpen?.(core)", "0"); },
  noClientLockHook: f => { f.unlock = f.unlock.replace("window.DemonCastlePreshiLock?.syncOpenState?.(window.state)", "false"); },
  noSyncParty: f => { f.unlock = f.unlock.replace("window.DemonCastlePreshiLock?.syncParty?.(window.state);", ""); },
  noMigrationHook: f => { f.migration = f.migration.replace("window.DemonCastlePreshiLock?.syncOpenState?.(state);", ""); },
  noCoreUnlockHook: f => { f.coreSettle = f.coreSettle.replace(
    'if (id === "four_general_preshi") window.DemonCastlePreshiLock?.unlockAfterElite?.(core, text => notices.push(text));', ""); },
  noClientUnlockHook: f => { f.settleActions = f.settleActions.replace(
    'if (id === "four_general_preshi") window.DemonCastlePreshiLock?.unlockAfterElite?.(state);', ""); },
  noLevelRetention: f => { f.lock = f.lock.replace("c.hp = c.stats?.maxHp || c.hp;", "c.level = 1; c.exp = 0; c.enhance = {};"); },
  noMemory: f => { f.agents = f.agents.replace("639 魔王城重新开放", "639X 魔王城重新开放"); },
  noDiary: f => { f.diary = f.diary.replace("## §639 魔王城重新开放", "## §639X 魔王城重新开放"); },
  noNotice: f => { f.notice = f.notice.replace("window.UpdateNoticeRecent = [{ title:", "window.UpdateNoticeRecentX ="); },
};
