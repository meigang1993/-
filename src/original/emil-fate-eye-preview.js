// 719 安全拆分（189 行硬约束）：emil-fate-eye-intercept.js 的判定牌预览态三函数。
// 702 预览态只展示不生效；717 软清理 + 事件接管保证弹窗连续；719 接管标记
// 让命运邪眼不再第二次播「牌背翻正面」。装配顺序见 publish-bundles.json。
window.EmilFateEyePreview = (() => {
  // 「生效前」仍可改判——展示 ≠ 生效。只看牌堆顶、不 pop、不结算 success、
  // 不进弃牌堆、不推进动画链，仅把判定弹窗的数据源设成 fateEyePending 预览态；
  // 不发动时原链 run(null) 会 pop 到同一张牌。
  function previewCard(state, unit, skill) {
    const b = state?.battle;
    if (!b || !unit) return;
    window.BattlePileStats?.reshuffle?.(unit);
    const card = unit.deck?.[unit.deck.length - 1] || { suit: "♠", name: "判定" };
    // 不带判定事件类型标记：这是弹窗预览态，不是 animQueue 判定事件，
    // 329 全量审计据此把「事件产生点」与「预览展示」区分开。
    const preview = { id: window.GameRandom?.id?.("fep") || "fate-eye-preview",
      skill, suit: card.suit, name: card.name, card,
      uid: unit.uid, success: false, fateEyePending: true };
    // 726：上一张改判的「替换判定牌动画」还没播完，下一张预览弹窗先暂存，
    // 动画结束（whenIdle）后再露面，避免弹窗瞬间跳到下一张、演出被打断。
    const T = window.EmilFateEyeTiming;
    if (T?.pendingReplace?.(b) && T?.deferRender?.(state)) {
      T.hold(b, preview);
      return;
    }
    b.judgement = preview;
  }
  // 玩家做出选择（改判 / 不发动 / 放弃 / 落盘清理）后撤掉预览，让动画链
  // 正常展示最终判定牌；只清自己那一份，不误伤正在播放的判定弹窗。
  // 717：旧写法直接把 b.judgement 清成 null 会「闪一下」，改为软标记 settled。
  function dismissPreview(state) {
    const b = state?.battle;
    if (b?.judgement?.fateEyePending) b.judgement.fateEyeSettled = true;
  }
  // 判定事件入队后把软清理态的弹窗直接换成该事件（含 fateEyeReplace 演出），
  // 动画 handler 播到它时 id 相同不再重复设、结束时照常清掉；无事件时
  // settled 态由 flushPhaseResume / 回合清理兜底撤掉。
  function adoptJudgementEvent(state, mark) {
    const b = state?.battle;
    if (!b?.judgement?.fateEyeSettled) return;
    // 732：mark 可以是事件身份快照（Set，732 起）或旧的数字下标（717/718
    // 状态牌分支仍传 b.animQueue.length - 1）。队列在 settle 内被同步 drain
    // 过，纯下标会错位；快照按「本次新入队的判定事件」定位，稳定可靠。
    const list = b.animQueue || [];
    const fresh = mark instanceof Set ? list.filter(e => !mark.has(e))
      : list.slice(typeof mark === "number" ? mark : 0);
    const evt = fresh.find(e => e?.type === "judgement");
    if (evt) {
      // 719：预览态已翻开过判定牌（牌背翻正面一次），接管态不再翻第二次；
      // UI 据此禁用 judgeBack / judgeFlip，替换演出仍按 698 口径播一次。
      evt.fateEyeRevealed = true;
      b.judgement = evt;
    } else if (b.judgement?.fateEyeSettled) {
      // 判定动画已经播完（队列里不再有本次事件）：旧预览不能继续占位，
      // 否则下一张判定预览被误判为「已在展示别的预览」而永久暂存。
      b.judgement = null;
    }
  }
  return { previewCard, dismissPreview, adoptJudgementEvent };
})();
