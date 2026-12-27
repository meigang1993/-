window.BattleEffectHandlers = (() => {
  const U = window.BattleEffectUtils;
  const { center, hideLine, nextFrame, publicZone, setLine, targetArt,
    unitEl, unitArt, handSpot, wait } = U;
  if (!window.BattleEffectTargetLine) throw new Error("[battle-effect-handlers] 子模块未装配：battle-effect-target-line.js 必须先加载");
  const cards = window.BattleEffectCards(U);
  const motion = window.BattleEffectCardMotion(U);
  const targetLineFx = window.BattleEffectTargetLine(U);
  const DEATH_ANIM_MS = 760, CLASH_WAIT_MS = 1700, JUDGEMENT_WAIT_MS = 1100, DICE_WAIT_MS = 900, REVEAL_WAIT_MS = 1000;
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
  async function judgement(state, evt, renderStep, active = () => true) {
    // 698 替换演出：延迟入队的判定事件由改判牌名单补打标记，与 guardDraw 同源。
    if (window.EmilFateEyeIntercept?.isReplacement?.(state, evt.card)) evt.fateEyeReplace = true;
    state.battle.judgement = evt; renderStep();
    // 328：中性判定没有成败，不再播成功/失败音效（黑色被标成失败会误导）。
    if (!window.CardUtils?.isNeutralJudgement?.(evt)) BattleFX.judgeResult(evt.success);
    await wait(JUDGEMENT_WAIT_MS);
    if (!active()) return;
    // 697：改判牌已由 put 归堆，commit 不得再推入判定者弃牌堆（跨阵营会一牌两堆）。
    if (evt.discardTo && evt.card && !evt.discardTo.includes(evt.card) && !window.EmilFateEyeIntercept?.isReplacement?.(state, evt.card)) evt.discardTo.push(evt.card);
    evt.commit?.();
    if (state.battle?.judgement?.id === evt.id) state.battle.judgement = null; const fatal = applyDeferredDeath(state, evt.uid); renderStep(); if (fatal) await wait(DEATH_ANIM_MS);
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
  async function response(state, evt, renderStep, active = () => true) {
    const actor = state.battle?.allies?.concat(state.battle?.enemies || [])
      .find(unit => unit.uid === evt.uid);
    if (actor && evt.visualHandCount != null) {
      const current = actor.visualHandCount ?? evt.visualHandBefore
        ?? evt.visualHandCount - evt.visualHandDelta;
      actor.visualHandCount = evt.visualHandDelta == null
        ? evt.visualHandCount
        : Math.max(0, current + evt.visualHandDelta);
      renderStep();
      if (!active()) return;
    }
    const card = evt.card, origin = handSpot(evt.uid, evt.side) || unitArt(evt.uid), zone = publicZone();
    if (card && origin && zone) await popResponse(card, origin, zone, evt.side === "enemy", active);
    else { renderStep(); BattleFX.beep(120); await wait(320); }
    if (!active()) return;
    const trailCard = recordResponse(state, evt);
    renderStep();
    if (trailCard?._destinationPile === "consumed") {
      state.battle?.animQueue?.unshift({
        type: "burnCard", card: trailCard,
        uid: evt.uid, side: evt.side,
        fromPublic: true, trailId: trailCard._cardAnimationId,
      });
    }
  }
  function recordResponse(state, evt) {
    const b = state.battle;
    if (!b || !evt?.card || evt._trailRecorded) return;
    const actor = (b.allies || []).concat(b.enemies || []).find(unit => unit.uid === evt.uid);
    const snapshot = (raw, source) => {
      const card = window.CardUtils?.clean?.(raw) || { ...raw };
      const skillName = window.UICommon?.activeSkillName?.(actor, source || raw) || "";
      if (skillName) card.skillName = skillName;
      card._playedByName = actor?.name || "";
      card._playedAction = evt.action || responseAction(card);
      card._destinationPile = evt.pile || (card.void || card.copiedByEdis
        ? "consumed" : "discard");
      card._destinationSide = evt.destinationSide || actor?.side || evt.side || "ally";
      card._cardAnimationId = evt.id;
      return card;
    };
    // 一次打出多张响应牌（双闪：圣剑无双 / 坦克炮弹 / 肉欲之欢 / 克罗女性目标）：
    // 实际消耗几张就在出牌区记录几张，此前只记录合并卡「闪×2」导致只显示 1 张。
    if (evt.cards?.length > 1) {
      const recorded = evt.cards.map(raw => snapshot(raw, evt.card));
      recorded.slice().reverse().forEach(card => (b.played ||= []).unshift(card));
      evt._trailRecorded = true;
      return recorded[0];
    }
    const card = snapshot(evt.card, evt.card);
    (b.played ||= []).unshift(card);
    evt._trailRecorded = true;
    return card;
  }
  // 使用/打出口径（三国杀）：响应单体【杀】＝使用，响应 AOE／决斗＝打出。
  // 弹反与【闪】同为响应单体【杀】的响应牌，故记「使用了」；
  // 无谋冲拳／佯攻／后空翻卡面描述为「打出此牌」，记「打出了」。
  const responseAction = card => card?.type === "slash"
    || card?.reckless || card?.feint || card?.backflip
    || ["无谋冲拳", "佯攻", "后空翻"].includes(card?.name)
      ? "打出了" : "使用了";
  async function revealCards(state, evt, renderStep, active = () => true) {
    state.battle.revealCards = evt; renderStep(); BattleFX.beep(); await wait(evt.duration || REVEAL_WAIT_MS);
    if (!active()) return;
    if (state.battle?.revealCards?.id === evt.id) state.battle.revealCards = null; renderStep();
  }
  async function slashText(
    evt, state = null, renderStep = null, active = () => true,
  ) {
    let targeted = false;
    if (evt.targetUid && state && renderStep) {
      renderStep();
      await nextFrame();
      if (!active()) return;
      const from = unitArt(evt.uid), to = targetArt(evt.targetUid);
      if (from && to && evt.targetUid !== evt.uid) {
        setLine(center(from), center(to), true,
          evt.enemyLine != null ? !!evt.enemyLine : evt.side === "enemy");
        targeted = true;
      }
    }
    const unit = unitEl(evt.uid), host = unit?.querySelector(".unit-main") || unitArt(evt.uid);
    if (!host) {
      if (targeted) hideLine();
      return;
    }
    const text = document.createElement("span"), seq = (Number(host.dataset.slashTextSeq || 0) + 1) % 5;
    host.dataset.slashTextSeq = String(seq);
    text.className = `slash-text ${evt.side === "enemy" ? "enemy" : "ally"}`;
    text.textContent = "杀";
    text.style.setProperty("--slash-offset", `${(seq - 2) * 12}px`);
    window.BattleEffectAnimation?.stampCssTiming?.(text);
    host.appendChild(text);
    setTimeout(
      () => text.remove(),
      window.BattleEffectAnimation?.scaleMs?.(2000) ?? 2000,
    );
    if (targeted) {
      await wait(180);
      if (active()) hideLine();
    }
  }
  async function popResponse(card, origin, zone, enemy, active) {
    await motion.flyFrontCards({
      cards: [card], from: origin, to: zone,
      className: "response-card-fly", enemy, fadeOut: false, active,
    });
  }
  function applyVisual(state, evt, renderStep) {
    const unit = state.battle?.allies?.concat(state.battle?.enemies || []).find(u => u.uid === evt.uid);
    if (!unit) return false;
    const waitsForJudge = (evt.kind === "damage" || evt.kind === "hp-loss") && (evt.visualHp ?? unit.hp) <= 0 && !window.SakuraRisaSkills?.pendingRevival?.(unit) && state.battle?.animQueue?.some(e => e.type === "judgement" && e.uid === evt.uid);
    if (waitsForJudge) unit.deferredDeathVisual = { hp: evt.visualHp ?? unit.hp, block: evt.visualBlock, defense: evt.visualDefense };
    else if (evt.visualHp != null) unit.visualHp = evt.visualHp;
    else if (evt.kind === "damage" || evt.kind === "hp-loss" || evt.kind === "heal") unit.visualHp = unit.hp;
    if (evt.visualBlock != null) unit.visualBlock = evt.visualBlock;
    else if (/^armor/.test(evt.kind || "")) unit.visualBlock = unit.block || 0;
    if (evt.visualDefense != null) unit.visualDefense = evt.visualDefense;
    else if (/^defense/.test(evt.kind || "")) unit.visualDefense = unit.defenseSystem || 0;
    evt.commit?.();
    renderStep();
    const fatalNow = fatal(unit);
    // 637：致命浮字已播完（事件已 shift 出队列），此刻立即收口阵亡弃牌。
    // 原口径把 checkDefeat 留到整条 animQueue 排空后的 settlePending，判定/目标线
    // 等无关事件会把「被击倒，弃置所有手牌」拖到几秒后甚至挂起（毒花击杀实测
    // 4.4s），玩家看到的是「死亡动画都播完了牌还没弃」。pendingFatalAnim 仍守在
    // checkDefeat 内：若队列里还有指向该死者的伤害浮字则照旧挂起，纪律不变。
    if (fatalNow) window.BattleSystem?.checkDefeat?.(state);
    return fatalNow;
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
  function clearVisuals(state) {
    state.battle?.allies?.concat(state.battle?.enemies || []).forEach(u => { delete u.visualHp; delete u.visualBlock; delete u.visualDefense; delete u.visualHandCount; });
  }
  return { DEATH_ANIM_MS, ...cards, ...targetLineFx, clash, judgement, dice, revealCards, response, slashText, applyVisual, clearVisuals };
})();
