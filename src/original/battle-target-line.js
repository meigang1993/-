// 【发动目标线】统一入口（2026-12-01）：指定目标的技能 / 虚拟牌技能发动时，
// 从发动者指向目标画一条线。此前只有「选牌选中目标」与「实体牌飞行」两条路径画线：
// 技能牌在 BattleEffectPlay.playCard 里被 isSkillCard 直接 return commit() 跳过，
// AI 自动发动的技能没有选目标过程；梦穴突袭的虚拟【淫杀】在 334 时走
// directDamage 而非杀牌伤害链（queueAttackAnim 不会推 virtualPlay）。336 起
// 该虚拟牌改走统一伤害链，但目标线仍由本模块的 record 补，不重复画线。
// 结算层只留两处可选链调用（useCard / directDamage），判据与去重全部收在这里。
window.BattleTargetLine = (() => {
  const HOLD_MS = 260;
  let seq = 0;
  const nextId = () => `tl${Date.now().toString(36)}${(++seq).toString(36)}`;
  // 技能牌（_skill / skillName / 饰品技能卡）与虚拟牌（virtual / 转换牌 / 突袭牌）
  // 都属于「发动技能」；普通实体牌由飞牌动画负责画线，不在这里重复。
  const isSkillLike = card => !!(card && (
    card._skill || card.skillName || card._relicSkill || card.virtual
    || card._entityConversion || card._pakikiRaid));
  // 响应牌、状态牌是被动结算，不是「指定目标发动」，不画线。
  const isExcluded = card => !!(card?.responseKind || card?.type === "response"
    || card?.type === "status" || card?._noTargetLine);
  const groupUids = card => {
    if (Array.isArray(card?.allTargets) && card.allTargets.length) return card.allTargets;
    if (Array.isArray(card?.targetUids) && card.targetUids.length) return card.targetUids;
    if (Array.isArray(card?._targetUids) && card._targetUids.length) return card._targetUids;
    return [];
  };
  // 队列里已经有同方向的飞行 / 目标线事件就不再补一条（同一发动只画一次）。
  const alreadyQueued = (state, uid, uids, card) =>
    (state?.battle?.animQueue || []).some(event => !!event && event.uid === uid && (
      (event.type === "targetLine"
        && (event.targetUids || [event.targetUid]).join() === uids.join())
      || ((event.type === "virtualPlay" || event.type === "enemyPlay")
        && (event.targetUid === uids[0]
          || (Array.isArray(event.targetUids)
            && event.targetUids.join() === uids.join()))
        && (event.card === card
          || (card?._cardResolutionId
            && event.card?._cardResolutionId === card._cardResolutionId)))
    ));
  // 337~349 新增的「自动发动」技能（准备 / 结束阶段、标记判定、状态触发）
  // 没有技能卡对象：伤害载荷只是 type:"skill" 的纯结算对象，useCard 与
  // directDamage 两处挂点都够不到（或载荷不带 skillLike 字段），334 期
  // 全量审计只覆盖「技能卡 + 虚拟牌」而漏掉了这一整类。这里给有台词、
  // 有明确目标的独立发动补一条轻量线，复用同一套 record 判据与去重。
  // 状态 DOT / 连击追加段 / 技能卡内部载荷仍按 334 口径豁免，不画线。
  function mark(state, actor, targets, cardName) {
    const list = (Array.isArray(targets) ? targets : [targets])
      .filter(t => t && t.uid && t.hp > 0 && t.uid !== actor?.uid);
    if (!actor?.uid || !list.length) return false;
    const card = { name: cardName, type: "skill", _skill: true,
      skillName: cardName };
    if (list.length > 1) card.allTargets = list.map(t => t.uid);
    return record(state, actor, list[0], card);
  }
  function record(state, actor, target, card = null) {
    const b = state?.battle;
    if (!b || !b.animQueue || !actor?.uid || !target?.uid || !card) return false;
    if (!isSkillLike(card) || isExcluded(card)) return false;
    if (target.uid === actor.uid || target.hp <= 0) return false;
    const root = card._entitySourceCard || card;
    // 敌方 AI / 玩家出实体牌时，飞牌动画已经画过线，不重复。
    // 但技能卡在 enemyPlay / playCard 里本就不飞牌（isSkillCard 直接 return），
    // 即使 autoEnemy 预置了 _playedFlightDone 也要补画线。
    const flightShown = (card._playedFlightDone || root?._playedFlightDone)
      && (card._playedTargetUid || root?._playedTargetUid) === target.uid
      && !window.CardArt?.isSkill?.(card) && !window.CardArt?.isSkill?.(root);
    if (flightShown) return false;
    const explicit = groupUids(card);
    const uids = explicit.length ? explicit : [target.uid];
    // 群体牌只给仍存活的目标画线，避免线连到尸体上。
    const living = new Set((b.allies || []).concat(b.enemies || [])
      .filter(unit => unit?.hp > 0).map(unit => unit.uid));
    const valid = [...new Set(uids)].filter(uid => living.has(uid));
    if (!valid.length || alreadyQueued(state, actor.uid, valid, card)) return false;
    // 472：发动线同时承载技能图标飞行，图标与技能栏 UICommonSkillModel 同源；
    // 牌引用按 virtualPlay / enemyPlay 既有惯例带进事件，供飞行去重与图标解析。
    const icon = window.BattleSkillIcon?.of?.(card, actor)
      || { name: "技能", text: "⭐", html: "⭐", kind: "passive" };
    b.animQueue.push({
      type: "targetLine", id: nextId(),
      uid: actor.uid, side: actor.side,
      targetUid: valid[0], targetUids: valid.length > 1 ? valid : null,
      enemyLine: actor.side === "enemy",
      card, cardName: card.name || card.skillName || icon.name || "技能",
      icon: icon.text, iconHtml: icon.html, iconKind: icon.kind,
      clearHold: true,
      holdMs: HOLD_MS,
    });
    return true;
  }
  return { record, mark, isSkillLike, isExcluded, groupUids, HOLD_MS };
})();
