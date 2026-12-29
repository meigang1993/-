// 695【命运邪眼】改判统一拦截层（316 安全拆分：判定覆盖面从状态牌扩到全库判定链）。
// 698：连续判定链改为「每张判定牌生效前都询问一次」，与状态牌 judgement 循环
// 同口径（686 offer → pick → 结算 → 继续剩余牌）。挂起键仍是 fateEyePrompt，
// kind 区分 status / chain；resume 是「从本张判定处重入」的无前置闭包。
// 所有闭包（resume / successOf / run）只存在内存；落盘由 store-compact 清整键
// （693 纪律），不会把函数引用写进存档。
window.EmilFateEyeIntercept = (() => {
  const C = () => window.EmilCore;
  const black = c => ["♠", "♣"].includes(c?.suit);
  // 判定牌生效前的唯一询问点：由各判定产生点的 drawJudge/guardDraw 调用。
  // _fateEyeForced（已改判）/ _fateEyePass（本次不发动）是 settle 给重入链
  // 的一次性通行证，见到它们就不再询问，直接揭牌，避免同一次判定无限弹窗。
  function shouldAsk(state, unit, skill, resume) {
    const b = state?.battle, c = C(), d = c.D();
    if (!b || !unit || !resume || b[d.EYE_PROMPT] || b._fateEyeForced
      || b._fateEyePass) return false;
    const emil = c.emilOf(b);
    if (!emil || !c.visible(emil).length) return false;
    b[d.EYE_PROMPT] = { kind: "chain", unitUid: unit.uid, emilUid: emil.uid,
      skill, resume };
    b.locked = true;
    // 702：挂起期间把原判定牌亮出来给玩家确认（只展示、不 pop、不结算）。
    previewCard(state, unit, skill);
    c.record(state, `${emil.name} 可以发动命运邪眼，打出一张手牌替换${unit.name} 的${skill}判定牌。`);
    return true;
  }
  // 702「判定牌弹窗没有显示，玩家不知道判定牌，没办法确认」：鬼才口径下判定牌
  // 应先翻开给玩家看，但「生效前」仍可改判——展示 ≠ 生效。这里只看牌堆顶、
  // 不 pop、不结算 success、不进弃牌堆、不推进动画链，仅把判定弹窗的数据源
  // 设成 fateEyePending 预览态；不发动时原链 run(null) 会 pop 到同一张牌。
  function previewCard(state, unit, skill) {
    const b = state?.battle;
    if (!b || !unit) return;
    window.BattlePileStats?.reshuffle?.(unit);
    const card = unit.deck?.[unit.deck.length - 1] || { suit: "♠", name: "判定" };
    // 不带判定事件类型标记：这是弹窗预览态，不是 animQueue 判定事件，
    // 329 全量审计据此把「事件产生点」与「预览展示」区分开。
    b.judgement = { id: window.GameRandom?.id?.("fep") || "fate-eye-preview",
      skill, suit: card.suit, name: card.name, card,
      uid: unit.uid, success: false, fateEyePending: true };
  }
  // 玩家做出选择（改判 / 不发动 / 放弃 / 落盘清理）后撤掉预览，让动画链
  // 正常展示最终判定牌；只清自己那一份，不误伤正在播放的判定弹窗。
  function dismissPreview(state) {
    const b = state?.battle;
    if (b?.judgement?.fateEyePending) b.judgement = null;
  }
  // 取出改判牌，由 guardDraw 在揭牌前消费。
  function forcedCard(state) {
    const b = state?.battle;
    if (!b) return null;
    if (b._fateEyeForced) { const card = b._fateEyeForced; delete b._fateEyeForced; return card; }
    return null;
  }
  // 由 EmilFateEye.pick 的 chain 分支调用：消费改判牌 → 解除挂起 → 重入原链。
  // index=null 视为「不发动」，本次判定正常揭牌；两者都会继续链，下一张判定
  // 会再次询问（698 连续触发口径）。
  function settle(state, p, index) {
    const b = state?.battle, c = C(), d = c.D();
    if (!b || !p || p.kind !== "chain") return false;
    const unit = c.byUid(b, p.unitUid), emil = c.byUid(b, p.emilUid);
    if (!unit || !emil) return false;
    let chosen = null;
    if (index != null) {
      chosen = c.visible(emil)[index];
      if (!chosen) return false;  // 非法索引保留挂起，允许重选
    }
    b[d.EYE_PROMPT] = null; b.locked = false;
    dismissPreview(state);
    if (chosen) {
      emil.hand.splice(emil.hand.indexOf(chosen), 1);
      // 「打出一张手牌」：归属守卫同源，敌方来源牌归还敌方共享堆（681/682 口径）。
      window.BattleCards?.put?.(b, emil, chosen, "discard", { skipAnim: true });
      // 697：战斗级名单记录本次改判牌，供判定动画 commit 跳过重复入堆
      // （牌可能延迟到 guardDraw 之后才被 push 进 animQueue，如爆头一击）。
      (b._fateEyeReplacementUids ||= []).push(chosen.uid);
      b._fateEyeForced = chosen;
      c.line(state, emil, "命运邪眼");
      c.record(state, `${emil.name} 发动命运邪眼，打出${chosen.suit}${chosen.name}替换${unit.name} 的${p.skill}判定牌。`);
    } else {
      b._fateEyePass = true;  // 不发动：重入时正常揭牌，不再二次询问本次
      c.record(state, `${emil.name} 不发动命运邪眼，${unit.name} 的${p.skill}判定牌正常生效。`);
    }
    const resume = p.resume;
    let ok;
    try {
      ok = resume(state) !== false;
      // 698：resume 走到下一张判定会再次挂起；只有当前链不再挂起时，
      // 才逐条驱动挂起期间排队的其它判定链，遇到新挂起即停（不覆盖提示）。
      if (!b[d.EYE_PROMPT]) drainPending(state);
    } finally {
      delete b._fateEyeForced; delete b._fateEyePass;
      // 709：判定链全部收口后，补跑命运邪眼挂起期间暂停的回合开始链。
      if (!b[d.EYE_PROMPT]) { b._fateEyePendingResumes = []; flushPhaseResume(state); }
    }
    return ok;
  }
  // 709：回合开始链在状态牌判定挂起时停住，把「phase 3 起」的续跑闭包放在
  // battle._fateEyePhaseResume（函数引用，落盘由 store-compact 清掉）。
  // 所有命运邪眼收口点（status pick / chain settle / cancel）统一从这里驱动，
  // 只在没有新挂起、界面未锁时调用一次；闭包自身取走即删，天然幂等。
  function flushPhaseResume(state) {
    const b = state?.battle, d = C().D();
    if (!b || b[d.EYE_PROMPT] || b.locked) return false;
    const r = b._fateEyePhaseResume;
    if (r) { delete b._fateEyePhaseResume; r(state); }
    // 709：回合开始链恢复后，把被挂起推迟的「准备阶段收口」继续跑完。
    // phaseResume 若弹出神影手询问（locked），旧收口闭包不再挂在
    // idleResolvers 上等待（否则永不 resolve、残留到跨局）；交给按钮的
    // finishDrawPhase 重入 finishPrepare 重新收口。
    const prep = b._fateEyePrepareResume;
    if (prep) {
      delete b._fateEyePrepareResume;
      if (!b[d.EYE_PROMPT] && !b.locked) prep();
    }
    // 710：准备阶段技能判定挂起没有上面两个专用闭包时，兜底驱动最外层
    // 回合推进循环（advanceToInput 从当前 unit 重入，不重复 beginTurn）。
    // 若内层刚弹出神影手询问等新挂起，保留闭包等下一次收口。
    const turn = b._fateEyeTurnResume;
    if (turn && !r && !prep && !b[d.EYE_PROMPT] && !b.locked) {
      delete b._fateEyeTurnResume;
      turn();
    }
    return !!(r || prep || turn);
  }
  // 各判定产生点统一包装：挂起返回 null；否则把改判牌（可能为空）交给揭牌逻辑。
  // run(forced) 里 forced 非空时不得再从牌堆揭牌、也不得把该牌推进弃牌堆
  // （改判牌已在 settle 经 BattleCards.put 由归属守卫托管，681/682 口径）。
  function guardDraw(state, unit, skill, resume, run) {
    if (shouldAsk(state, unit, skill, resume)) return null;
    const b = state?.battle, d = C().D();
    // 696 断续修复：已有改判挂起时，本次判定链不能悄悄揭牌结算（那会让
    // 同链其余判定绕过改判、把判定事件挤进挂起期动画），而是排队等收口。
    if (b?.[d.EYE_PROMPT]) {
      if (resume) (b._fateEyePendingResumes ||= []).push(resume);
      return null;
    }
    const forced = forcedCard(state), queue = b?.animQueue;
    const mark = queue?.length || 0;
    if (b?._fateEyePass) delete b._fateEyePass;  // 一次性「不发动」通行证
    // 702：预览已展示但未生效的原判定牌，改判时各 run(forced) 都不会再 pop，
    // 由拦截层统一从判定者牌堆顶取下放回其共享弃牌堆（与 686 status 分支同口径）。
    if (forced) {
      window.BattlePileStats?.reshuffle?.(unit);
      const original = unit.deck?.pop();
      // 706：同 status 分支，原判定牌按归属归堆，避免我方来源牌被塞进敌方堆。
      if (original && !original._pendingDraw) window.BattleCards?.put?.(b, unit, original,
        "discard", { skipAnim: true, skipAfterHandLost: true });
    }
    const result = run(forced);
    // 697 副作用修复：改判牌已经 put 归堆，判定动画 commit 原会把 evt.card
    // 再推入 evt.discardTo（判定者的个体弃牌堆），跨阵营时一牌两堆。
    // 698 替换演出：同一处给本次新推的判定事件打上替换标记，覆盖全库
    // 判定产生点，不改各产生点自身逻辑。
    if (forced && queue) {
      queue.slice(mark).forEach(e => {
        if (e && e.type === "judgement" && e.card === forced) {
          delete e.discardTo;
          e.fateEyeReplace = true;
          e.replaceCard = forced;
        }
      });
    }
    return result;
  }
  // 挂起期排队的判定链补跑（settle 改判后 / cancel 放弃改判后都要跑，避免丢链）。
  // 698：逐条驱动，遇到新挂起即停并保留剩余队列；每条被驱动的链自己会询问，
  // 不再用 _fateEyePassAll 压制整链（那会让连续判定只问第一张）。
  function drainPending(state) {
    const b = state?.battle, d = C().D();
    if (!b) return;
    const pending = b._fateEyePendingResumes || [];
    while (pending.length && !b[d.EYE_PROMPT]) {
      const fn = pending.shift();
      try { fn(state); } catch (_) {}
    }
    b._fateEyePendingResumes = pending;
  }
  // cancel（放弃/异常清理）沿用同一补跑口径。
  const flushPending = drainPending;
  // 该牌是否是本次/本回合已由命运邪眼打出并入堆的改判牌（判定动画 commit 用）。
  function isReplacement(state, card) {
    const list = state?.battle?._fateEyeReplacementUids;
    return !!card?.uid && Array.isArray(list) && list.includes(card.uid);
  }
  return { shouldAsk, forcedCard, settle, guardDraw, flushPending, flushPhaseResume, isReplacement,
    previewCard, dismissPreview, black };
})();
