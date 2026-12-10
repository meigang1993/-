// 453 解锁：无零解锁后「自动解锁」= 自动开放兑换资格，殿堂 110 宝珠唤醒入队。
// 老档兼容：无零已入队 / muzanGhoulUnlocked 已置位但没跑过新 flag 也算开放。
window.FusedGirlUnlock = (() => {
  const D = () => window.GameDataFusedGirl;
  const unlocked = (state, id) => !!(state?.chars || []).find(c => c?.id === id && !c.locked);
  function isEligible(state) {
    const d = D();
    if (state?.flags?.[d?.SHOP_FLAG]) return true;
    return !!state?.flags?.[d?.PREREQ_FLAG || "muzanGhoulUnlocked"]
      || unlocked(state, d?.PREREQ_CHAR || "muzan");
  }
  // 453 复查：资格是「无零已解锁」的派生事实，不落 flag。
  // ServerCoreApply 的 scope.flags 会用 core.flags 整表覆盖 state.flags，
  // 写进去的 fusedGirlShopOpen 下次结算就会被抹掉，属于假状态；
  // 保留只读兼容（老档里若已有该 flag 也算开放）。
  function openShop(state) { return isEligible(state); }
  function gate(core) { return isEligible({ flags: core?.flags, chars: core?.chars }); }
  return { isEligible, openShop, gate };
})();
