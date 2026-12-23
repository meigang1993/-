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
  // 477：所有技能发动（有台词 / 有发动动作）的统一补线入口。台词系统
  // BattleLines.skill 是全库角色 / 怪物 / 饰品 / 状态牌技能的单一挂点，
  // 在这里按技能名接线，覆盖 334 技能卡与虚拟牌、373 自动发动之外的整类技能。
  // 同一次发动只推一条 targetLine 事件：事件同时承载指向线与技能图标飞行。
  function iconFields(card, actor) {
    return window.BattleSkillIcon?.of?.(card, actor)
      || { name: "技能", text: "⭐", html: "⭐", kind: "passive" };
  }
  // 唯一推送入口：record / zone 共用，避免开出第二条画线 / 飞图标通道。
  const pushLine = (b, fields) => b.animQueue.push({ type: "targetLine", id: nextId(), ...fields });
  // 无明确目标（自我增益 / 全体无指定 / 纯标记效果）：线画到公共区，
  // 图标由 BattleSkillIconFlight 飞到同一公共区，两者仍然成对。
  function zone(state, actor, name) {
    const b = state?.battle;
    if (!b?.animQueue || !actor?.uid || !name) return false;
    const card = { name, type: "skill", _skill: true, skillName: name };
    const icon = iconFields(card, actor);
    pushLine(b, {
      uid: actor.uid, side: actor.side,
      targetUid: null, targetUids: null, zoneLine: true,
      enemyLine: actor.side === "enemy",
      card, cardName: name, castName: name,
      icon: icon.text, iconHtml: icon.html, iconKind: icon.kind,
      clearHold: true, holdMs: HOLD_MS,
    });
    return true;
  }
  // 台词入口常常只传 unit 与技能名、不带 target；按选目标态推断真实目标，
  // 让指向线连到目标而不是一律落到公共区（推断不到才走 zone）。
  function inferredTargets(b, actor) {
    const ids = Array.isArray(b?.pendingTargetUids) && b.pendingTargetUids.length
      ? b.pendingTargetUids : b?.pendingTargetUid ? [b.pendingTargetUid] : [];
    const all = (b.allies || []).concat(b.enemies || []);
    return [...new Set(ids)].map(uid => all.find(unit => unit?.uid === uid))
      .filter(unit => unit && unit.hp > 0 && unit.uid !== actor.uid);
  }
  function cast(state, actor, name, target) {
    const b = state?.battle;
    if (!b?.animQueue || !actor?.uid || !name) return false;
    // 同一次发动（同一发动者）只推一条线：record / mark 先推过就交给它们，
    // 台词名与技能名不一致时也不叠加第二条。
    if (b.animQueue.some(e => e?.type === "targetLine" && e.uid === actor.uid)) return false;
    // 334 口径：普通实体牌的指向线由飞牌动画负责。无明确目标、且挂在
    // 实体牌出牌链内部（played 栈顶是普通实体牌 + 队列已有该牌出手轨迹）
    // 的锁定技台词属于「主牌附属触发」，不再补一条独立发动线；带 target
    // 的反制 / 触发类台词不受影响。
    const top = b.played?.[0];
    // 638：弃牌/拆牌类技能与饰品发动时，showDiscard / showForcedDiscard 会把被弃
    // 的牌快照 unshift 到 played 栈顶（「弃置了」/「被弃置」/ dismantled），队列里
    // 同时有本次发动产生的 discardBatch。旧判据把它当成「实体牌出牌链内部的主牌
    // 轨迹」，把主动发动误判成主牌附属触发，整条发动线 + 图标飞行被豁免，玩家看到
    // 的就是弃牌类/拆牌类技能与饰品没有飞行动画。真正的轨迹由 revealPlayed 写入
    // （使用了 / 发动了 / 打出了），两者按 _playedAction 区分，477 口径不变。
    const discardSnapshot = !!top && (top._playedAction === "弃置了"
      || top._playedAction === "被弃置" || !!top.dismantled);
    if (!target && top && !discardSnapshot && !top.skillName && !top.virtual
      && !window.CardArt?.isSkill?.(top)
      && b.animQueue.some(e => e?.type === "discardBatch")) return false;
    const live = target && target.uid && target.hp > 0 && target.uid !== actor.uid;
    const units = live ? [target] : inferredTargets(b, actor);
    return units.length ? mark(state, actor, units, name) : zone(state, actor, name);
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
    if (!valid.length) return false;
    // 472：发动线同时承载技能图标飞行，图标与技能栏 UICommonSkillModel 同源；
    // 牌引用按 virtualPlay / enemyPlay 既有惯例带进事件，供飞行去重与图标解析。
    const icon = iconFields(card, actor);
    const name = card.name || card.skillName || icon.name || "技能";
    // 477：台词入口先推的公共区事件被后续 mark / record 升级成有目标事件，
    // 而不是再推一条，保证同一次发动只画一条线、只飞一次图标。
    const pending = [...b.animQueue].reverse().find(event =>
      event && event.type === "targetLine" && event.uid === actor.uid && event.zoneLine);
    if (alreadyQueued(state, actor.uid, valid, card) && !pending) return false;
    const fields = {
      uid: actor.uid, side: actor.side,
      targetUid: valid[0], targetUids: valid.length > 1 ? valid : null,
      zoneLine: false,
      enemyLine: actor.side === "enemy",
      card, cardName: card.name || card.skillName || icon.name || "技能",
      castName: name,
      icon: icon.text, iconHtml: icon.html, iconKind: icon.kind,
      clearHold: true,
      holdMs: HOLD_MS,
    };
    if (pending) Object.assign(pending, fields);
    else pushLine(b, fields);
    return true;
  }
  return { record, mark, isSkillLike, isExcluded, groupUids, HOLD_MS, cast, zone };
})();
