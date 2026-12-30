// 709 安全拆分（189 行硬约束）：battle-effect-handlers.js 的 clash / judgement /
// dice 与 applyDeferredDeath 执行块。只搬执行块、不改语义；装配顺序登记在
// publish-bundles.json。709 判定动画的预览态保护一并放在这里。
window.BattleEffectHandlersJudgement = ({ wait, DEATH_ANIM_MS, unitEl }) => {
  const CLASH_WAIT_MS = 1700, JUDGEMENT_WAIT_MS = 1100, DICE_WAIT_MS = 900;
  const fatal = unit => (unit?.visualHp ?? unit?.hp ?? 0) <= 0 && !window.SakuraRisaSkills?.pendingRevival?.(unit);
  async function clash(state, evt, renderStep, active = () => true) {
    if (state.battle) state.battle.lastClash = evt;
    renderStep();
    const screen = document.querySelector(".battle-screen"), unit = unitEl(evt.uid);
    if (evt.result === "成功") screen?.classList.add("clash-shake");
    if (evt.result === "抵抗") unit?.classList.add("clash-resisted");
    await wait(CLASH_WAIT_MS); if (!active()) return; screen?.classList.remove("clash-shake"); unit?.classList.remove("clash-resisted");
    if (state.battle?.lastClash?.id === evt.id) state.battle.lastClash = null; renderStep();
  }
  function applyDeferredDeath(state, uid) {
    const unit = state.battle?.allies?.concat(state.battle?.enemies || []).find(u => u.uid === uid);
    if (!unit?.deferredDeathVisual) return false;
    const v = unit.deferredDeathVisual;
    unit.visualHp = v.hp;
    if (v.block != null) unit.visualBlock = v.block;
    if (v.defense != null) unit.visualDefense = v.defense;
    delete unit.deferredDeathVisual;
    return fatal(unit);
  }
  async function judgement(state, evt, renderStep, active = () => true) {
    // 698 替换演出：延迟入队的判定事件由改判牌名单补打标记，与 guardDraw 同源。
    if (window.EmilFateEyeIntercept?.isReplacement?.(state, evt.card)) evt.fateEyeReplace = true;
    // 709：连续判定下一张已挂起时，判定牌弹窗是玩家要确认的预览态；
    // 上一张的判定动画不得覆盖它（也不得在结束时清掉），否则下一次
    // 命运邪眼弹窗不显示判定牌。动画效果链 / commit / 归堆仍照常执行。
    const previewing = !!(state.battle?.fateEyePrompt && state.battle?.judgement?.fateEyePending);
    if (!previewing) state.battle.judgement = evt; renderStep();
    // 719：接管态弹窗已在 adoptJudgementEvent 时显示并播过一次替换演出；
    // 判定动画播放到本事件后标记已播，后续 render 重建不再重播飞入/推开动画。
    if (evt.fateEyeRevealed && !previewing) evt.fateEyeReplaceDone = true;
    // 328：中性判定没有成败，不再播成功/失败音效（黑色被标成失败会误导）。
    if (!window.CardUtils?.isNeutralJudgement?.(evt)) BattleFX.judgeResult(evt.success);
    await wait(JUDGEMENT_WAIT_MS);
    if (!active()) return;
    // 697：改判牌已由 put 归堆，commit 不得再推入判定者弃牌堆（跨阵营会一牌两堆）。
    if (evt.discardTo && evt.card && !evt.discardTo.includes(evt.card) && !window.EmilFateEyeIntercept?.isReplacement?.(state, evt.card)) evt.discardTo.push(evt.card);
    evt.commit?.();
    if (state.battle?.judgement?.id === evt.id) state.battle.judgement = null; const fatalNow = applyDeferredDeath(state, evt.uid); renderStep(); if (fatalNow) await wait(DEATH_ANIM_MS);
  }
  async function dice(state, evt, renderStep, active = () => true) {
    // 机械AI龙·电钻火花：弹窗展示骰子点数
    if (!state.battle) return;
    state.battle.dice = evt; renderStep();
    await wait(DICE_WAIT_MS);
    if (!active()) return;
    if (state.battle?.dice?.id === evt.id) state.battle.dice = null;
    renderStep();
  }
  return { clash, judgement, dice };
};
