// 632 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
noBaseKeep: ["A1", "A4"],
noHitSkip: ["A1"], noHitHook: ["A1"],
noTestRecovery: ["A2"], noDefeatFlag: ["A2"], noDrain: ["A2"],
noHeroCopy: ["A3"], noHealParty: ["A3"], noSyncRatio: ["A3"],
};
const injects = {
  noBaseKeep: f => { f.skills = f.skills
    .split("target.maxHpBase ??= before;").join(""); },
  noHitSkip: f => { f.hit = f.hit.split('if (slashCap !== "zero")').join("if (true)"); },
  noHitHook: f => { f.hit = f.hit
    .split("window.DemonCastleMavicaSkills?.convertSlashDamage?.(")
    .join("window.NoPoisonFlowerHook?.("); },
  noTestRecovery: f => { f.defeat = f.defeat
    .split("a.hp = a.maxHp; a.block = 0;").join("a.hp = a.maxHpBase || a.maxHp;"); },
  noDefeatFlag: f => { f.defeat = f.defeat
    .split("b.failedTriggered = true; b.pendingDefeat = true; b.locked = true;")
    .join(""); },
  noDrain: f => { f.drain = f.drain
    .split("window.BattleSystem?.settlePending?.(state)").join("false"); },
  noHeroCopy: f => { f.setup = f.setup
    .split("const bonus = relicStats(state, c.id), stats = withLimits({ ...(fullHp ? (c.testStats || c.stats) : c.stats) });")
    .join("const bonus = relicStats(state, c.id), stats = c.stats;"); },
  noHealParty: f => { f.outcomes = f.outcomes
    .split("if (c) c.hp = c.stats.maxHp; }); }")
    .join("if (c) c.hp = c.hp; }); }"); },
  noSyncRatio: f => { f.nodeRewards = f.nodeRewards
    .split("Math.round(character.stats.maxHp * ratio)")
    .join("Math.round(ally.maxHp * ratio)"); },
};
module.exports = injects;
module.exports.expected = expected;
