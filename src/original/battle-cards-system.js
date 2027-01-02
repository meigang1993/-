window.BattleCards = window.BattleCards || (() => {
  let moveSequence = 0;
  const moveId = card => card?._cardResolutionId
    || `move-${Date.now()}-${++moveSequence}`;
  function syncStatusCards(unit) {
    if (!unit) return;
    if (window.BattleStatusCards?.sync) {
      window.BattleStatusCards.sync(unit);
      return;
    }
    const hasStun = (unit.hand || []).some(c => c.stun);
    unit.statuses = (unit.statuses || []).filter(s => s !== "眩晕");
    if (hasStun) unit.statuses.push("眩晕");
  }
  function afterHandLost(_battle, unit) {
    syncStatusCards(unit);
    // 606 混沌之力反噬 / 深渊之手追伤（跨 bundle 惰性转发，加载期零副作用）。
    window.DemonCastleBestaSkills?.afterHandLost?.(_battle, unit);
  }
  function countsForHand(unit, card) {
    return !!card && !card._pendingDraw
      && (window.GuestCharacterSkills?.countsForLimit?.(unit, card) ?? true);
  }
  function visibleHandCount(unit) {
    return (unit?.hand || []).filter(card => countsForHand(unit, card)).length;
  }
  function queueResponse(b, holder, event, visualHandBefore = visibleHandCount(holder),
    visualHandAfter = visibleHandCount(holder)) {
    if (!b?.animQueue || !event) return null;
    if (visualHandBefore !== visualHandAfter) {
      if (holder && holder.visualHandCount == null) {
        holder.visualHandCount = visualHandBefore;
      }
      Object.assign(event, {
        visualHandBefore,
        visualHandCount: visualHandAfter,
        visualHandDelta: visualHandAfter - visualHandBefore,
      });
    }
    b.animQueue.push(event);
    return event;
  }
  function trailDestination(holder, pile, destination) {
    return {
      _destinationPile: pile,
      _destinationSide: destination?.side || holder?.side || "ally",
    };
  }
  function showForcedDiscard(b, holder, card, pile = "discard", destination = holder, trailId = "") {
    if (!b || !card) return;
    const snapshot = { ...(window.CardUtils?.clean?.(card) || card), dismantled: true, _playedByName: holder?.name || "", _playedAction: "被弃置", ...trailDestination(holder, pile, destination) };
    if (trailId) snapshot._cardAnimationId = trailId;
    b.played = [snapshot, ...(b.played || [])];
  }
  function showDiscard(b, holder, card, pile = "discard", destination = holder, trailId = "") {
    if (!b || !card) return;
    const snapshot = { ...(window.CardUtils?.clean?.(card) || card), _playedByName: holder?.name || "", _playedAction: "弃置了", ...trailDestination(holder, pile, destination) };
    if (trailId) snapshot._cardAnimationId = trailId;
    delete snapshot.dismantled;
    b.played = [snapshot, ...(b.played || [])];
  }
  // 弃牌动画去重：逐张 put() 会为每张牌推一条 discardBatch，队列是串行的，
  // 于是"弃 8 张"要连播 8 段飞行（实测 4565ms，随张数线性变长）。
  // 这里把紧邻的、同一名角色、同一去向的弃牌并进队尾那条事件，
  // 使整批只用一段飞行（实测 475ms）。去向不同则不合并，避免
  // 明弃（toPublic）与暗弃混在一起导致展示错乱。
  function pushDiscardBatch(b, holder, cards, toPublic) {
    const queue = b.animQueue;
    const last = queue[queue.length - 1];
    if (last && last.type === "discardBatch" && last.uid === holder?.uid
      && last.side === holder?.side && !!last.toPublic === !!toPublic) {
      last.count = (last.count || 0) + cards.length;
      last.cards = (last.cards || []).concat(cards);
      return;
    }
    queue.push({
      type: "discardBatch", uid: holder?.uid, side: holder?.side,
      count: cards.length, cards, toPublic: !!toPublic,
    });
  }
  function put(b, holder, card, pile = "discard", opts = {}) {
    if (pile === "discard" && (card?.void || card?.copiedByEdis)) pile = "consumed";
    // 620 【花妖王座】：使用的消耗牌改弃入弃牌堆并摸 1 张（虚无牌不受影响）。
    pile = window.DemonCastleMavicaSkills?.redirectUsedConsumable?.(b, holder, card, pile) ?? pile;
    // 入堆以还原后的副本落地（转换牌），归属判据必须同一份对象：
    // 634 实测此前 fix/destination/战报都按改写态 card 判、入堆却另建
    // revertConvertedCopy 副本，敌方来源牌落我方堆而副本仍带 originSide:"enemy"。
    // 现只生成一次 landed，固化、落点、入堆副本三者完全同源。
    const landed = window.CardOwnership?.landed?.(card) ?? card;
    // 首次结算即把 uid 归属固化成不可变阵营；原主离场时仍按阵营共享堆归还，
    // 不会回落 holder 造成「我方永久占有敌方牌 / 敌方永久失去」。
    window.CardOwnership?.fix?.(b, landed);
    const owner = landed?.stolenFromUid && b?.allies.concat(b.enemies).find(u => u.uid === landed.stolenFromUid), dest = window.CardOwnership?.destination?.(b, holder, landed) || owner || holder, zone = dest?.pileStats || dest;
    if (!zone || !card) return;
    const trailId = opts.showDiscard || opts.forcedDiscard
      || pile === "consumed" && card._playedFlightDone ? moveId(card) : "";
    if (!opts.skipAnim && pile === "discard" && b?.animQueue) {
      pushDiscardBatch(
        b, holder, [card], !!(opts.showDiscard || opts.forcedDiscard));
      // 与摸牌对称：多名角色连续弃牌时把队尾收成 discardGroup 并行播放，
      // 调用方（技能/饰品）不必各自记得调用打包器。
      window.BattleDrawPacker?.packDiscardGroup?.(b);
    }
    if (!opts.skipAnim && pile === "consumed" && b?.animQueue) b.animQueue.push({
      type: "burnCard", card, uid: holder?.uid, side: holder?.side,
      fromPublic: !!card._playedFlightDone, trailId,
    });
    if (opts.forcedDiscard) showForcedDiscard(b, holder, card, pile, dest, trailId);
    else if (opts.showDiscard) showDiscard(b, holder, card, pile, dest, trailId);
    // 入堆存还原后的副本，原对象保持转换态：
    // 弃牌堆/消耗区得到原牌（洗牌后牌库不会被凭空换成刺杀），
    // 而出牌区在动画阶段引用的是原对象，玩家看到的仍是打出的【刺杀】。
    // 683：牌级去重标记只在「本回合已由盗贼灵巧结算」期间有效，入堆即剥除，
    // 与 _pendingDraw 同口径；重洗摸出再交给切尔西仍能触发，不污染共享牌堆。
    delete landed._chelseaDexDone;
    // 690：非出牌结算链的离手（弃牌 / 被拆 / 消耗 / 转交入堆）立即撤销
    // 神影手免淫气资格；正在结算的牌由 spendIntent 消费，本次出牌仍免费。
    if (!card._cardResolutionId) {
      window.ChelseaSkills?.releasePhantomSlash?.(b, card);
      // 746 新月之歌：非结算链的离手同样撤销交出去的杀牌的免淫气资格。
      window.NonokaNewMoonSkills?.releaseFreeSlash?.(b, card);
    }
    (zone[pile] ||= []).push(landed);
    if (!opts.skipAfterHandLost) afterHandLost(b, holder);
  }
  function putMany(b, holder, cards, pile = "discard", opts = {}) {
    const list = (cards || []).filter(Boolean);
    // 返回已处理张数（真值）：调用方若写 `putMany(...) || 逐张 put(...)`，
    // undefined 会让兜底分支再跑一遍，导致弃置的牌被重复入弃牌堆、
    // 出牌区重复显示（坦克炮弹弃2张杀曾显示4张）。
    if (!list.length) return 0;
    const discardCards = pile === "discard"
      ? list.filter(card => !card.void && !card.copiedByEdis) : list;
    if (!opts.skipAnim && pile === "discard" && discardCards.length && b?.animQueue) {
      pushDiscardBatch(
        b, holder, discardCards, !!(opts.showDiscard || opts.forcedDiscard));
      window.BattleDrawPacker?.packDiscardGroup?.(b);
    }
    list.forEach(card => {
      const redirected = pile === "discard" && (card.void || card.copiedByEdis);
      put(b, holder, card, pile, {
        ...opts,
        skipAnim: opts.skipAnim || pile === "discard" && !redirected,
        skipAfterHandLost: true,
      });
    });
    if (!opts.skipAfterHandLost) afterHandLost(b, holder);
    return list.length;
  }
  return {
    afterHandLost, countsForHand, visibleHandCount, queueResponse, syncStatusCards,
    showDiscard, showForcedDiscard, put, putMany,
    // 多角色弃牌的合并入口，实现在 BattleDrawPacker（与摸牌侧同一套逻辑）：
    // 队尾多个「不同角色」的 discardBatch 收成一条 discardGroup 并行播放。
    packDiscardGroup: battle => window.BattleDrawPacker?.packDiscardGroup?.(battle) || 0,
  };
})();
