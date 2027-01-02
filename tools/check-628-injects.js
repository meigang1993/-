// 651 起时点快照注入重定为动态口径（公告结构 / 计数 / 版本戳互校）。
// 628 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
noHitSkip: ["A1"], noFlowerGuard: ["A1", "A5"],
// 665：A2 公告结构断言已作为过期时点删除，4 个注入改打红现存 A4 同源判据。
noContinuation: ["A6"], no627Guard: ["A6"],
noSplitHard: ["A6"],
};
const injects = {
  noHitSkip: f => { f.hit = f.hit
    .split('if (slashCap !== "zero")').join('if (true)'); },
  noFlowerGuard: f => { f.effects = f.effects
    .split('if (!S.canReviveWithElixir?.(target)) return false;').join('if (false) return false;'); },
  noContinuation: f => { f.reactionQueue = f.reactionQueue
    .split("battle.manualDodgeResume = base").join("battle.manualDodgeResumeX = base"); },
  no627Guard: f => { f.g627 = f.g627.split("627 手动响应牌").join("627X 手动响应牌"); },
  noSplitHard: f => { f.lineCount = f.lineCount.split("const HARD = 189;").join("const HARD = 199;"); },
};
module.exports = injects;
module.exports.expected = expected;
