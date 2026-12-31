// 726【判定弹窗动画时序】：改判产生的「替换判定牌动画」（698 飞入换牌演出）
// 播完之前，下一张判定（红缨连鬼斩 / 影舞步 / 连续状态牌）的预览弹窗不能
// 瞬间覆盖它——与 718【怪盗神影手】advanceAfterAnimations 同口径：render 驱动
// drain 播完整条动画队列 → BattleEffects.whenIdle() → 才让下一张弹窗露面。
// 纯渲染/时序层：逻辑挂起、改判牌消费、判定结算与回合推进链完全不动。
// 装配顺序见 tools/publish-bundles.json（battle-rules，先于拦截层/预览层）。
window.EmilFateEyeTiming = (() => {
  const NEXT = "_fateEyeNextJudge", DEFER = "_fateEyeJudgeDeferToken";
  // 判定队列里还有未播完的替换演出（判定动画 handler 播完会清队列并标记 done）。
  function pendingReplace(battle) {
    return !!battle && (battle.animQueue || []).some(e => e?.type === "judgement"
      && e.fateEyeReplace && !e.fateEyeReplaceDone);
  }
  // 暂存下一张判定预览态；动画结束后由展示函数取回，弹窗才出现。
  // 732：暂存必须绑定「产生它的那次挂起」——跨影舞步/鬼斩连续判定与多状态牌
  // 链时，上一链的暂存若在动画收口后仍被下一链取用，就会把首次判定牌贴到
  // 新弹窗上；链已收口或换了挂起对象时直接丢弃。
  function hold(battle, card) {
    if (!battle || !card) return;
    // 预览对象自身带 card 字段（牌面），不能用 `card.card` 判记录，
    // 否则暂存会把弹窗态解包成裸牌，接管后弹窗丢掉来源与待确认标记。
    const rec = card.__fateEyeHeld ? card : null;
    const c = rec ? rec.card : card;
    battle[NEXT] = { __fateEyeHeld: true, card: c,
      prompt: rec ? rec.prompt : (battle.fateEyePrompt || null) };
  }
  const show = battle => {
    const held = battle?.[NEXT];
    if (!held) return null;
    delete battle[NEXT];
    const rec = held.__fateEyeHeld ? held : { card: held.card || held };
    if (rec.prompt && battle.fateEyePrompt !== rec.prompt) return null;
    return rec.card || null;
  };
  // 动画结束后重新 render 一次，让被推迟的预览弹窗显示（token 防重入）。
  function deferRender(state) {
    const b = state?.battle;
    if (!b || !pendingReplace(b)) return false;
    const token = (b[DEFER] || 0) + 1;
    b[DEFER] = token;
    const run = async () => {
      // 可能同时挂多条判定动画：逐轮等 whenIdle，直到替换演出队列真正播完，
      // 再消费暂存的预览；过早消费会让下一张弹窗永久丢失（726 实机复现）。
      for (let i = 0; i < 20 && state.battle === b && b[DEFER] === token; i++) {
        try {
          if (typeof render === "function") render();
          await window.BattleEffects?.whenIdle?.();
        } catch (_) { /* 动画异常恢复后照常重绘，不留隐藏弹窗 */ }
        if (!pendingReplace(b)) break;
        await new Promise(r => setTimeout(r, 25));
      }
      if (state.battle !== b || b[DEFER] !== token) return;
      // 732：已确认（settled）的旧预览不再是当前弹窗，先撤掉再按 726 判据
      // 接管；否则「已在展示别的预览」会把下一张暂存无限回流、弹窗不消失。
      if (b.judgement?.fateEyePending && b.judgement?.fateEyeSettled) b.judgement = null;
      const next = show(b);
      // 727：判定链已经在动画播完前收口（玩家已确认/不发动）时，暂存的
      // 下一张预览不再需要，必须丢弃；早前无条件 hold 回去会让
      // _fateEyeNextJudge 永久残留，影响下次触发时的判定弹窗显示。
      if (next && b.fateEyePrompt && !b.judgement?.fateEyePending) {
        // 替换演出事件刚播完时弹窗还指向它，直接接管为下一张预览态。
        b.judgement = next;
      } else if (next && b.fateEyePrompt) hold(b, next);  // 已在展示别的预览则保留
      if (typeof render === "function") render();
    };
    Promise.resolve(run()).catch(() => {});
    return true;
  }
  return { pendingReplace, hold, show, deferRender };
})();
