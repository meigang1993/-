window.BattleAISkillEvaluation = (() => {
  const {
    HEAL_THRESHOLD, alive, hpPct, visible, handLimit, hearts,
    targetByPolicy, healTarget, keepValue,
  } = window.BattleAIHelpers;
  const { costCard, otherAlly, ailengChargeTarget } =
    window.BattleAISkillHelpers;

  function skillScore(actor, card, team, foes) {
    const otherTeam = team.filter(unit => unit.uid !== actor.uid);
    const low = healTarget(team);
    const otherLow = healTarget(otherTeam);
    const hasFoe = alive(foes).length > 0;
    const partner = otherAlly(actor, team);
    if (card.demonPoker) return skillCost(actor, card) ? 74 : 0;
    if (card.elranaBag) {
      const count = bagIndexes(actor).length;
      return count ? (visible(actor) > handLimit(actor) ? 90 : 58 + count) : 0;
    }
    if (card.armyOrder) {
      return window.BakarSkills?.armyOrderIndexes?.(actor).length
        && alive(foes).length ? 112 : 0;
    }
    // 680 异次元搬运：有可交出的牌且有其他队友时才发动，避免 AI 空转。
    if (card.dargalisCarry) {
      const n = bagIndexes(actor).length;
      return n && partner ? 40 + n : 0;
    }
    if (card.bertisWhip || card.aceContribution) return partner ? 55 : 0;
    if (card.idolKiss) {
      return actor.hand.some(item => !item._pendingDraw
        && !window.BattleStatusCardRegistry?.isStatus?.(item))
        && (hpPct(actor) < HEAL_THRESHOLD || otherLow) ? 55 : 0;
    }
    if (card.elranaHeal) {
      return actor.hand.some(item => !item._pendingDraw) && low ? 80 : 0;
    }
    if (card.ailengCharge) {
      const target = ailengChargeTarget(actor, team);
      return target
        ? 35 + (target.ref === "besta" ? visible(actor) * 4 : hearts(actor) * 12)
        : 0;
    }
    if (card.bloodPact || card.crazyShooting) {
      return skillCost(actor, card) ? 50 : 0;
    }
    if (card.allyTarget) return low ? 80 : 0;
    // 384【尸女乳房】：饰品主动卡是 targetless，通用评分原本无条件给 60 分，
    // 绕过 TenriGhoulAI 的「生命值受损 + 本出牌阶段限一次 + 有可弃牌」判据。
    // 满血或本阶段已发动时 AI 仍返回乳房决策，结算层只写「已发动过」，
    // 表现为合成少女满血也一直发动。与专属 AI 同一口径，这里直接判 0 分。
    if (card.ghoulBreast) {
      const b = window.state?.battle;
      const turn = b?.turn ?? 0;
      const maxHp = window.BattleHpValue?.maxHp?.(actor)
        ?? actor.maxHp ?? actor.stats?.maxHp ?? 0;
      const canDiscard = (actor.hand || []).some(c => c && !c._pendingDraw
        && !c._skill && !c._pakikiHappyToy);
      return actor.hp < maxHp && actor.ghoulBreastTurn !== turn && canDiscard ? 60 : 0;
    }
    if (card.block || card.charge || card.drawCards || card.targetless
      || card.mannyArmory || card.mannyBarrett || card.millerSlot
      || card.wendyTutor) return 60;
    // 预约只认实体单体【杀】：手牌里只有群体杀/虚拟杀时发动会白耗限一次。
    if (card.ultimateBlade) return hasFoe && actor.hand.some(item =>
      !item._pendingDraw && window.CardUtils?.isEntitySingleKill?.(item)) ? 65 : 0;
    if (card.berserkWill) return (actor.rageMarks || 0) >= 3 ? 70 : 25;
    if (card.bertisTakeFood) {
      return team.some(unit =>
        unit.ref === "bertis" && unit.hp > 0 && (unit.food || 0) > 0) ? 55 : 0;
    }
    if (card.mimicVoice) return hasFoe ? 50 : 0;
    return (card.power || card.damage || 0) + (hasFoe ? 20 : 0);
  }

  function skillTarget(actor, card, team, foes) {
    if (card.bertisWhip || card.aceContribution || card.idolKiss || card.dargalisCarry) {
      return otherAlly(actor, team);
    }
    if (card.ailengCharge) return ailengChargeTarget(actor, team);
    if (card.allyTarget || card.elranaHeal) {
      return healTarget(team) || actor;
    }
    if (card.elranaBag || card.armyOrder || card.targetless || card.block
      || card.charge || card.drawCards || card.mannyArmory || card.mannyBarrett
      || card.millerSlot || card.berserkWill
      || card.wendyTutor) return actor;
    return targetByPolicy(foes);
  }

  function bagIndexes(actor) {
    const cards = (actor.hand || []).map((card, index) => ({ card, index }))
      .filter(item => !item.card._pendingDraw);
    const weak = cards.filter(item => keepValue(item.card) <= 10)
      .sort((left, right) => keepValue(left.card) - keepValue(right.card));
    if (visible(actor) > handLimit(actor)) {
      return cards.sort((left, right) =>
        keepValue(left.card) - keepValue(right.card))
        .slice(0, visible(actor) - handLimit(actor))
        .map(item => item.index);
    }
    return weak.slice(0, Math.min(2, weak.length)).map(item => item.index);
  }

  function skillCost(actor, card) {
    const hand = actor.hand.filter(item => !item._pendingDraw);
    if (card.idolKiss) return costCard(hand, card,
      item => !window.BattleStatusCardRegistry?.isStatus?.(item));
    if (card.elranaHeal || card.bloodPact) {
      return costCard(hand, card);
    }
    if (card.demonPoker) {
      return costCard(hand, card, item => item.type !== "tactic" && !item._skill);
    }
    if (card.crazyShooting) {
      return costCard(
        hand, card, item => item.suit === "♥" || item.suit === "♦");
    }
    return null;
  }

  return { skillScore, skillTarget, bagIndexes, skillCost };
})();
