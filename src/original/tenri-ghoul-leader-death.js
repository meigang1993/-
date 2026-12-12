// 470【被合体的食尸鬼少女们】领主真死后，固定组合的两只【无垢食尸鬼】随同退场。
// 用户反馈「直接杀 BOSS（不管他的小兵）会卡结算界面」：胜负链 checkEnd 要求
// b.enemies 全员 hp<=0，而小兵带【快速复生】，只要另一只活着就会在下个回合满血复活，
// 玩家只杀领主时战斗永远进不了胜利界面。副本 settleDungeon 又要求击败名单与
// node.enemies 完全一致，所以不能只放宽 checkEnd（会变成 395 那种点「继续探索」
// 原地重开胜利界面），必须按最终血量把小兵一并登记进 defeatedEnemyIds。
// 本模块只在「领主 + 无垢食尸鬼」同场且领主真死（hp<=0、女体标记已用尽）时生效；
// 六体女尸防死回满血期间 leader.hp>0，一律不触发。其它副本 / 组合零影响。
window.TenriGhoulLeaderDeath = (() => {
  const ID = "tenri_merged_ghouls";
  const GH = "tenri_ghoul";
  const isLeader = u => u?.side === "enemy"
    && (u.ai === ID || u.id === ID || u.ref === ID);
  const isMinion = u => u?.side === "enemy"
    && (u.ai === GH || u.id === GH || u.ref === GH);
  const log = (state, text) => window.BattleLog?.add?.(state, text);

  function settle(state) {
    const b = state?.battle;
    if (!b || !Array.isArray(b.enemies)) return false;
    const leader = b.enemies.find(isLeader);
    const minions = b.enemies.filter(isMinion);
    // 领主还活着（含六体女尸防死回满血）或没有同场小兵：一律不动。
    if (!leader || leader.hp > 0 || !minions.length) return false;
    if (!minions.some(m => m.hp > 0 || m.tenriRevivePending)) return false;
    const ids = b.defeatedEnemyIds ||= [];
    minions.forEach(m => {
      m.hp = 0;
      m.visualHp = 0;
      m.block = 0;
      m.visualBlock = 0;
      // 清掉【快速复生】待复活标记与徽章：否则 shouldHoldRevival 会继续挡胜利，
      // syncDefeatedEnemies 也会跳过它，副本结算必然缺项。
      delete m.tenriRevivePending;
      delete m.risaRevivePending;
      m.statuses = (m.statuses || []).filter(s => s !== "待复活");
      ["deathShown", "deathAnimationPending", "deferredDeathVisual"]
        .forEach(k => delete m[k]);
      if (m.id && !ids.includes(m.id)) ids.push(m.id);
    });
    if (leader.id && !ids.includes(leader.id)) ids.push(leader.id);
    log(state, `${minions.map(m => m.name).join("、")}随${leader.name}一同倒下，战斗结束。`);
    return true;
  }
  return { ID, GH, isLeader, isMinion, settle };
})();
