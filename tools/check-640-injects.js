// 640 魔王城正常通关复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
module.exports = {
  relockEntry: f => { f.future = f.future.replace(
    '    requiresFlag: "demonCastleUnlocked",',
    '    devLocked: true,\n    requiresFlag: "demonCastleUnlocked",'); },
  noRoute18: f => { f.future = f.future.replace("layers: 18, rest: [17], boss: [18]", "layers: 12, rest: [11], boss: [12]"); },
  noRequiresFlag: f => { f.future = f.future.replace('    requiresFlag: "demonCastleUnlocked",\n', ""); },
  noStartGuard: f => { f.dungeon = f.dungeon.replace("if (mission.devLocked) return outcomes.rejected;", ""); },
  noSettleGuard: f => { f.settle = f.settle.replace("|| mission?.devLocked) return outcomes.rejected;", "|| false) return outcomes.rejected;"); },
  noStoreGuard: f => { f.migration = f.migration.replace("if (!mission || mission.devLocked) return false;", "if (!mission) return false;"); },
  noRenderGuard: f => { f.render = f.render.replace("if (mission?.devLocked) return false;", ""); },
  noEliteUnlock: f => { f.settle = f.settle.replace(
    'if (id === "four_general_preshi") window.DemonCastlePreshiLock?.unlockAfterElite?.(core, text => notices.push(text));', ""); },
  noCompleteBattle: f => { f.rewards = f.rewards.replace("async function completeBattle(state, win)", "async function completeBattleX(state, win)"); },
  noMemory: f => { f.agents = f.agents.replace("640 魔王城正常通关复查", "640X 魔王城正常通关复查"); },
  noDiary: f => { f.diary = f.diary.replace("## §640 魔王城正常通关复查", "## §640X 魔王城正常通关复查"); },
  noNotice: f => { f.notice = f.notice.replace("【640 魔王城正常通关复查", "【639 魔王城重新开放"); },
};
