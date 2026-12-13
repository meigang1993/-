// 450 ↑【尸鬼进化】成长技：场上有角色死亡后，攻/魔基础值各 +10%（复利，
// 四舍五入为整数显示），持续「整个副本 run」。只改战斗单位 unit.stats
// （400 觉醒同款纪律：绝不写 state.chars 角色模板）；副本 run 内跨节点战斗
// 靠 state.explore.muzanEvolutionStacks 在开战时重放，离开副本（通关 / 失败 /
// 撤退）时 state.explore 置 null，属性自然恢复原值。
// 每个阵亡单位只计一次（_muzanDeathCounted），待复活单位不计。
window.MuzanEvolution = (() => {
  const C = () => window.MuzanCommon;
  function base(unit) {
    if (!unit._muzanGrowthBase) unit._muzanGrowthBase = {
      attack: unit.stats?.attack || 0, magic: unit.stats?.magic || 0,
    };
    return unit._muzanGrowthBase;
  }
  function applyGrowth(unit, times) {
    const c = C(); if (!c || !unit?.stats || times <= 0) return false;
    const rate = c.D()?.GROWTH_RATE ?? 0.1;
    const baseVal = base(unit);
    for (let i = 0; i < times; i++) {
      baseVal.attack *= 1 + rate;
      baseVal.magic *= 1 + rate;
    }
    unit.muzanEvolutionStacks = (unit.muzanEvolutionStacks || 0) + times;
    // 战斗数值一律整数（全库属性整数口径），成长基数保留浮点以支持复利。
    unit.stats.attack = Math.round(baseVal.attack);
    unit.stats.magic = Math.round(baseVal.magic);
    return true;
  }
  function afterAnyDeath(state) {
    const c = C(), b = state?.battle;
    if (!c || !b) return 0;
    const all = [...(b.allies || []), ...(b.enemies || [])];
    // 476：复活后二次阵亡必须重新计一次（316 同款：不挂持久一次性守卫）。
    // 只清「已复活却仍带死亡标记」的单位；本批死者 hp<=0 的幂等标记不受影响，
    // 时停期间被禁用的死亡也不会在解除后凭空补发。
    all.forEach(u => { if (u && u.hp > 0 && u._muzanDeathCounted) delete u._muzanDeathCounted; });
    const dead = all.filter(u => u && u.hp <= 0 && !u._muzanDeathCounted
      && !window.SakuraRisaSkills?.pendingRevival?.(u));
    if (!dead.length) return 0;
    dead.forEach(u => { u._muzanDeathCounted = true; });
    const muzans = all.filter(u => c.isMuzan(u)
      && c.hasSkill(u, "尸鬼进化") && !c.stopped(u));
    if (!muzans.length) return dead.length;
    muzans.forEach(u => {
      applyGrowth(u, dead.length);
      c.log(state, `${u.name} 发动尸鬼进化：场上${dead.length}名角色阵亡，攻击力${u.stats.attack}、魔力${u.stats.magic}。`);
      c.line(state, u, "尸鬼进化");
    });
    // 整个副本 run 持续：把最新层数同步进 state.explore，供下一场节点战斗
    // 在 BattleSetup.create 里重放。以在场无零的最高 stacks 为准（时停跳过
    // 的个体在下一场按 run 累计值补齐，符合「持续本局游戏」口径）。
    if (b.exploration && state.explore && muzans.length) {
      state.explore.muzanEvolutionStacks = Math.max(
        Number(state.explore.muzanEvolutionStacks) || 0,
        ...muzans.map(u => u.muzanEvolutionStacks || 0));
    }
    return dead.length;
  }
  // 副本内每场新战斗都由 BattleSetup.create 从模板新建 hero() 单位，
  // 这里把整个 run 累计的成长层数重放到新单位上（不累加到旧战场）。
  function battleStart(state) {
    const c = C(), b = state?.battle;
    if (!c || !b || !b.exploration || !state.explore) return false;
    const stacks = Math.max(0, Math.floor(Number(state.explore.muzanEvolutionStacks) || 0));
    if (!stacks) return false;
    const units = (b.allies || []).filter(u => c.isMuzan(u)
      && c.hasSkill(u, "尸鬼进化"));
    if (!units.length) return false;
    units.forEach(u => applyGrowth(u, stacks));
    c.log(state, `尸鬼进化：副本内已累计${stacks}次阵亡，${units.map(u => u.name).join("、")} 按本局成长值重放（攻击力${units[0].stats.attack}、魔力${units[0].stats.magic}）。`);
    return true;
  }
  return { afterAnyDeath, applyGrowth, base, battleStart };
})();
