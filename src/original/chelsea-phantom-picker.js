// 708【怪盗神影手】多选目标统一发动 / 逐敌选牌推进（316 安全拆分）。
// 主模块 chelsea-skills.js 只做严格转发；依赖在调用时从 window 取，
// 装配顺序由 publish-bundles.json 保证（本文件排在 chelsea-skills.js 之前亦可）。
window.ChelseaPhantomPicker = (() => {
  const C = () => window.NewCharacter677Core;
  const S = () => window.ChelseaSkills;
  // 统一发动：把多选名单固化为结算队列，按名单顺序逐个展示手牌各选 1 张。
  function activate(state) {
    const b = state?.battle, prompt = S()?.picker?.(state);
    if (!b || !prompt || prompt.stage !== "select") return false;
    const victims = prompt.victims || [];
    if (!victims.length) return false;
    prompt.stage = "pick"; prompt.queue = victims.slice(); prompt.index = -1;
    const core = C(), unit = core?.byUid(b, prompt.unitUid);
    core?.record(state, `${unit?.name || "切尔西"}选择了${victims.length}名敌方角色，发动怪盗神影手各获得其一张手牌，所得【杀】牌不消耗淫气。`);
    const r = advancePick(state, prompt);
    if (r === "opened" && typeof render === "function") render();
    return true;
  }
  function clearPick(state, prompt) {
    const b = state?.battle;
    prompt.targetUid = null;
    if (b?.handReveal?.mode === "chelseaPhantom") b.handReveal = null;
  }
  // 推进到名单下一位；阵亡 / 已无手牌的敌人跳过。走完全部名单自动收口。
  function advancePick(state, given) {
    const core = C(), b = state?.battle, prompt = given || S()?.picker?.(state);
    if (!core || !b || !prompt) return "finished";
    const unit = core.byUid(b, prompt.unitUid);
    prompt.index = (prompt.index ?? -1) + 1;
    const uid = prompt.queue?.[prompt.index];
    clearPick(state, prompt);
    if (!uid) { S()?.finish?.(state); return "finished"; }
    const victim = core.byUid(b, uid);
    if (!victim || victim.side === unit?.side || !core.alive(victim)
      || !core.visibleHand(victim).length) return advancePick(state, prompt);
    S()?.openPick?.(state, unit, victim);
    return "opened";
  }
  // 手牌展示点关闭 = 放弃该敌人这一张，继续下一位（挂起态不卡死）。
  function skipPhantomPick(state) {
    const prompt = S()?.picker?.(state);
    if (!prompt || prompt.stage !== "pick") return false;
    const r = advancePick(state, prompt);
    if (r === "opened" && typeof render === "function") render();
    return true;
  }
  // 718【偷牌动画时序】：resolvePhantomPick 里同步 advancePick → openPick 会让
  // 下一名敌人的选牌弹窗与 stealCard 移牌飞牌、盗贼灵巧 drawBatch 摸牌动画
  // 同时出现。改为等整条动画队列播完（whenIdle）才推进下一位；token 防重入，
  // 挂起态被放弃 / 收口后不再弹出，vm 夹具无动画层时由调用方同步兜底。
  async function advanceAfterAnimations(state, prompt) {
    const b = state?.battle;
    if (!b || !prompt) return "finished";
    const token = (b._chelseaPhantomAdvanceToken || 0) + 1;
    b._chelseaPhantomAdvanceToken = token;
    try {
      // render 触发 drain 播放队列；resolveHandReveal 的 onStep 也会 render，
      // 双调由 BattleEffectDrain 的 animating/draining 守卫收口，不会重播。
      if (typeof render === "function") render();
      await window.BattleEffects?.whenIdle?.();
    } catch (_) { /* 动画异常恢复后照常推进，不卡挂起态 */ }
    if (b._chelseaPhantomAdvanceToken !== token
      || b.chelseaPhantomHand !== prompt || prompt.stage !== "pick"
      || !Array.isArray(prompt.queue)) return "finished";
    delete b._chelseaPhantomAdvanceToken;
    const r = advancePick(state, prompt);
    if (r === "opened" && typeof render === "function") render();
    return r;
  }
  // 718：chelsea-skills.js 只做一行转发（189 行硬约束），异常与无动画层兜底收口在这里。
  function deferAdvance(state, prompt) {
    const deferred = advanceAfterAnimations(state, prompt);
    if (deferred) Promise.resolve(deferred).catch(() => {});
    else {
      const r = advancePick(state, prompt);
      if (r === "opened" && typeof render === "function") render();
    }
  }
  return { activate, advancePick, advanceAfterAnimations, deferAdvance, skipPhantomPick, clearPick };
})();
