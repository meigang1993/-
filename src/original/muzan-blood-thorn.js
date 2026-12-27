// 450 ⭐【尸鬼术血刺】锁定技：受到实体牌或虚拟牌造成的生命值/护甲值伤害后判定。
// 判据与 407【电磁反制装置】同口径（CardUtils.isEntityOrVirtualCard），但归属
// 是「受击方」而非攻击者；状态 DOT / type:"skill" 纯技能载荷一律不触发。
// 反打走 type:"skill" 载荷，不会被自己或对方血刺二次结算（防 A→B→A 自激）。
window.MuzanBloodThorn = (() => {
  const C = () => window.MuzanCommon;
  // 判定牌优先走既有状态卡判定链（带 judgement 动画与牌堆回收），缺模块时
  // 自行按同一口径从牌堆翻一张，保证真实战斗与 VM 夹具行为一致。
  function drawJudge(state, unit, skill, successOf, resume) {
    if (window.BattleStatusCardTriggers?.drawJudge)
      return window.BattleStatusCardTriggers.drawJudge(state, unit, skill, successOf, resume);
    window.BattlePileStats?.reshuffle?.(unit);
    const card = unit.deck?.pop?.() || { suit: "♠", name: "判定" };
    const success = successOf(card);
    if (!card._pendingDraw) (unit.discard ||= []).push(card);
    state.battle?.animQueue?.push({
      type: "judgement", id: window.GameRandom?.id?.("sc") || "jg", skill,
      suit: card.suit, name: card.name, card, discardTo: unit.discard,
      success, color: C().black(card) ? "black" : "red", uid: unit.uid,
    });
    return { card, success };
  }
  function afterDamage(state, actor, target, card, hpLoss, blockLoss, api = {}) {
    const c = C(); if (!c) return false;
    if (!c.hasSkill(target, "尸鬼术血刺") || !c.isMuzan(target)) return false;
    // 637：受击判定类技能，判定者（血刺拥有者）被击杀后不再触发判定。
    // isMuzan 已含 hp>0，这里按统一口径显式再守一次，防止判据演进后漏挡。
    if (!window.BattleCounterattackRules?.canJudgeOnHit?.(target, target)) return false;
    if (!actor || actor.uid === target.uid) return false;
    // 452 连击断续修复：伤害来源可能在本次连击的前一段被红判反打打死。
    // 旧写法 actor.hp<=0 直接 return 整段不判定，后续段全部丢判定（实测
    // 3 段只判 1 段）。描述是「受到伤害后你进行判定」，判定应逐段进行；
    // 仅红判反打在来源已阵亡时无有效目标，跳过反打且不写虚报战报。
    const actorDead = actor.hp <= 0;
    // 「生命值或护甲值伤害」：护甲全额吸收时 hpLoss=0 但 blockLoss>0，
    // 只看 hpLoss 会漏判（与夏娃重刃 / 疯狂刺刀同一口径）。
    if (!(hpLoss > 0 || blockLoss > 0)) return false;
    if (c.stopped(target)) return false;
    if (!window.CardUtils?.isEntityOrVirtualCard?.(card)) return false;
    const result = drawJudge(state, target, "尸鬼术血刺", c.red,
      () => afterDamage(state, actor, target, card, hpLoss, blockLoss, api));
    if (!result) return true;  // 命运邪眼挂起中，等 pick 续跑
    const { card: judged, success: isRed } = result;
    c.line(state, target, "尸鬼术血刺");
    c.log(state, `${target.name} 发动尸鬼术血刺，判定${judged.suit}${judged.name}（${isRed ? "红色" : "黑色"}）。`);
    if (isRed) {
      const amount = c.stat(target, "magic");
      const payload = { name: "尸鬼术血刺", type: "skill",
        ignoreResponse: true, skipDamageModify: true };
      if (!actorDead) {
        if (api.directDamage) api.directDamage(state, actor, amount, "尸鬼术血刺", target, 0, payload);
        else api.damage?.(state, actor, amount, "尸鬼术血刺", target, payload);
        c.log(state, `红判：${target.name} 对${actor.name}造成${amount}点伤害。`);
      } else {
        c.log(state, `红判：${target.name} 的伤害来源${actor.name}已阵亡，反打无效。`);
      }
    } else {
      const cards = c.visibleHand(actor).slice(0, 2);
      if (cards.length) {
        // putMany 只负责入堆、不动 hand（全库弃牌都由调用方先重建手牌数组）。
        // 漏重建会让「弃置2张牌」变成凭空复制2张进弃牌堆、来源手牌一张不少。
        const removed = new Set(cards);
        actor.hand = (actor.hand || []).filter(card => !removed.has(card));
        // 与血墙同口径：重建后清掉失效的选牌索引，避免指向已弃掉的牌。
        if (state.battle?.activeUid === actor.uid) {
          const b = state.battle;
          b.selectedCardIndex = null; b.selectedCostCardIndex = null;
          b.selectedSkillCard = null; b.discardPick = null;
        }
        window.BattleCards?.putMany?.(state.battle, actor, cards.map(c.safeDiscard),
          "discard", { showDiscard: true });
        c.syncMagic(state, actor);
        c.log(state, `黑判：${target.name} 弃置${actor.name}${cards.length}张牌。`);
      } else {
        // 牌堆已空 / 被封魔时 draw 可能一张都摸不到：战报按实际到手数写，
        // 不能无条件虚报「改为摸2张牌」（与全库 BattleDrawFeedback 口径一致）。
        const drawn = api.draw?.(target, 2, state.battle);
        const result = window.BattleDrawFeedback?.action?.(target, 2, drawn) || "摸2张牌";
        c.log(state, `黑判：${actor.name} 没有牌，${target.name} 改为${result}。`);
      }
    }
    return true;
  }
  return { afterDamage, drawJudge };
})();
