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
    core?.record(state, `${unit?.name || "切尔西"}选择了${victims.length}名敌方角色，发动怪盗神影手各获得其一张手牌。`);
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
  return { activate, advancePick, skipPhantomPick, clearPick };
})();
