// 573 魔王城正式开放：普雷希暂时锁定 / 首次击败四大将普雷希自动重新解锁。
// 594 入口回锁：副本未完成、devLocked 期间锁链休眠；639 副本做完、成对去掉
// devLocked / devHint 后 entryOpen 恢复真值，573 链原样复活，无需改动本文件。
// 回锁期的 restoreWhileClosed 保留作老档兼容（594 期误锁老档恢复）。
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
  // 594：入口状态以 mission.devLocked 为唯一真相源。工具链 VM 未装配 missions
  // 时按「开放」维持既有链语义；真实运行态 startup 已聚合 GameData.missions。
  function entryOpen() {
    const list = window.GameData?.missions || window.GameDataFutureDungeons;
    if (!Array.isArray(list)) return true;
    const mission = list.find(m => m?.id === "demon_castle");
    return !!mission && !mission.devLocked;
  }
  // 入口回锁期间：只认本副本锁定标记，恢复 573 开放期被暂时锁住的普雷希，
  // 与 unlockAfterElite 同口径（清 locked、回满 hp、等级/exp/强化一字不动）。
  function restoreWhileClosed(state) {
    if (!state?.flags?.[LOCK_FLAG]) return false;
    const c = character(state);
    if (c?.locked) { c.locked = false; c.hp = c.stats?.maxHp || c.hp; }
    delete state.flags[LOCK_FLAG];
    return true;
  }
  // 639：编队收口单一真相源。ServerCore 的 LocalCore core 是 state 副本、
  // ServerCoreApply.apply 不回写 party，客户端剧情完成链须显式同步一次，
  // 否则暂时锁定期仍带着锁定角色出征（573 口径「先移出队伍，角色数据完整保留」）。
  function syncParty(state) {
    if (!state?.flags?.[LOCK_FLAG] || !character(state)?.locked) return false;
    if (!Array.isArray(state.party) || !state.party.includes("preshi")) return false;
    state.party = state.party.filter(id => id !== "preshi");
    return true;
  }
  // 副本开放时暂时锁定：只锁已解锁过的普雷希；未获得角色不误锁、不误记锁定标记。
  function lockOnOpen(state) {
    if (!entryOpen()) return false;
    const c = character(state);
    if (!c || c.locked || defeated(state)) return false;
    c.locked = true;
    state.flags = state.flags || {};
    state.flags[LOCK_FLAG] = true;
    // 编队里若带着普雷希，暂时锁定期不能出战，先移出队伍（角色数据完整保留）。
    syncParty(state);
    return true;
  }
  // 老档迁移：开放态下 481 骨架期已完成剧情的老档同样进入锁定期；
  // 594 回锁态下改为恢复 573 开放期被锁的老档，绝不新增锁定。
  function syncOpenState(state) {
    if (!entryOpen()) return restoreWhileClosed(state);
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
  return { ELITE_ID, LOCK_FLAG, OPEN_FLAG, TEXT, entryOpen, restoreWhileClosed,
    lockOnOpen, syncParty, syncOpenState, unlockAfterElite };
})();
