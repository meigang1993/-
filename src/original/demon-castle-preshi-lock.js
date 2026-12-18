// 573 魔王城正式开放：普雷希暂时锁定 / 首次击败四大将普雷希自动重新解锁。
// 单一真相源：剧情完成（local-core-events）、老档迁移（StoreUnlockMigrations）、
// 服务端结算（LocalCoreDungeonSettlement）、客户端结算（DungeonSettlementActions）共用。
// 「保留之前等级、属性强化」：锁定只写 c.locked，绝不碰 level/exp/stats/enhance/hp；
// 重新解锁只清 locked 并回满 hp，其余字段一字不动（ServerCoreApply.applyChars 也按
// level/exp/强化重算 stats，同样不会丢）。
window.DemonCastlePreshiLock = (() => {
  const ELITE_ID = "four_general_preshi";
  const LOCK_FLAG = "preshiDemonCastleLock";
  const OPEN_FLAG = "demonCastleUnlocked";
  const character = state => (state?.chars || []).find(c => c.id === "preshi");
  const defeated = state => (state?.defeatedElites || []).includes(ELITE_ID);
  const TEXT = "首次击败四大将普雷希：普雷希重新解锁，之前等级与属性强化全部保留。";
  // 副本开放时暂时锁定：只锁已解锁过的普雷希；未获得角色不误锁、不误记锁定标记。
  function lockOnOpen(state) {
    const c = character(state);
    if (!c || c.locked || defeated(state)) return false;
    c.locked = true;
    state.flags = state.flags || {};
    state.flags[LOCK_FLAG] = true;
    // 编队里若带着普雷希，暂时锁定期不能出战，先移出队伍（角色数据完整保留）。
    if (Array.isArray(state.party)) state.party = state.party.filter(id => id !== "preshi");
    return true;
  }
  // 老档迁移：481 骨架期已完成剧情的老档在正式开放时同样进入锁定期。
  function syncOpenState(state) {
    if (!state?.flags?.[OPEN_FLAG] || state.flags[LOCK_FLAG] || defeated(state)) return false;
    return lockOnOpen(state);
  }
  // 首次击败四大将普雷希：仅因本副本暂时锁定的角色自动重新解锁。
  function unlockAfterElite(state, notify) {
    if (!state?.flags?.[LOCK_FLAG]) return false;
    const c = character(state);
    if (!c || !c.locked) { delete state.flags[LOCK_FLAG]; return false; }
    c.locked = false;
    c.hp = c.stats?.maxHp || c.hp;
    delete state.flags[LOCK_FLAG];
    if (notify) notify(TEXT); else state.log?.unshift?.(TEXT);
    return true;
  }
  return { ELITE_ID, LOCK_FLAG, OPEN_FLAG, TEXT, lockOnOpen, syncOpenState, unlockAfterElite };
})();
