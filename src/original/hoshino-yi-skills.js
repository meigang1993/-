window.HoshinoYiSkills = (() => {
  const suits = ["♥", "♦", "♠", "♣"];
  const alive = unit => unit && unit.hp > 0;
  const hasSkill = (unit, name) => (unit?.skills || []).some(skill => skill.name === name);
  const MISSION_TARGET = 20;
  const stat = (unit, key) => (unit.stats?.[key] || 0) + (key === "attack" ? (unit.tempAttack || 0) : key === "magic" ? (unit.tempMagic || 0) : 0);
  const color = suit => ["♥", "♦"].includes(suit) ? "red" : ["♠", "♣"].includes(suit) ? "black" : "";

  // 实体牌判定统一走 CardUtils.isEntityCard（单一来源），与卡露娜【同频歌姬】同口径：
  // 技能牌/虚拟牌不再参与颜色记录、花色记录与使命计数。
  const isEntityCard = card => !!window.CardUtils?.isEntityCard?.(card);

  function afterCardPlayed(state, actor, target, card, deps) {
    if (card?._repeat || !alive(actor) || actor.ref !== "hoshino_yi") return;
    if (!isEntityCard(card)) return;
    if (!actor.hoshinoMissionResult) actor.hoshinoMissionCards = (actor.hoshinoMissionCards || 0) + 1;
    const currentColor = color(card.suit), previousColor = actor.hoshinoLastColor;
    const previousSuit = actor.hoshinoLastSuit;
    if (currentColor && previousColor && currentColor !== previousColor && hasSkill(actor, "偶像之星")) {
      // 仅星野依本人摸牌：此前诺诺卡在场时也摸一张，已按需求移除。
      const cards = deps.draw(actor, 1, state.battle);
      window.BattleLines?.skill(state, actor, "偶像之星");
      window.BattleLog.add(state, `${actor.name}交替使用不同颜色的牌，`
        + `${window.BattleDrawFeedback.action(actor, 1, cards)}。`);
    }
    if (currentColor) actor.hoshinoLastColor = currentColor;
    if (suits.includes(card.suit)) {
      if (actor.hoshinoMissionResult === "success" && previousSuit && previousSuit !== card.suit) {
        const H = window.BattleHpValue;
        const atkGain = H.pctStacks(H.currentStat(actor, "attack", actor.hoshinoGrantAttack || 0), 10, 1);
        const magGain = H.pctStacks(H.currentStat(actor, "magic", actor.hoshinoGrantMagic || 0), 10, 1);
        actor.tempAttack = (actor.tempAttack || 0) + atkGain;
        actor.tempMagic = (actor.tempMagic || 0) + magGain;
        actor.hoshinoGrantAttack = (actor.hoshinoGrantAttack || 0) + atkGain;
        actor.hoshinoGrantMagic = (actor.hoshinoGrantMagic || 0) + magGain;
        window.BattleLog.add(state, `${actor.name}使用不同花色的牌，梦想真理令其本回合攻击力+${atkGain}、魔力+${magGain}（各+10%当前属性，同快照线性叠加）。`);
      }
      actor.hoshinoLastSuit = card.suit;
      actor.hoshinoSuitSet = [...new Set([...(actor.hoshinoSuitSet || []), card.suit])];
      if (actor.hoshinoSuitSet.length === 4) resolveSuitCycle(state, actor, deps);
    }
    if (!actor.hoshinoMissionResult && actor.hoshinoMissionCards >= MISSION_TARGET) resolveMission(state, actor, "success");
  }

  function resolveSuitCycle(state, actor, deps) {
    actor.hoshinoSuitSet = [];
    window.BattleLines?.skill(state, actor, "巨蛋演出");
    window.BattleTargetLine?.mark?.(state, actor,
      state.battle.enemies.filter(alive), "巨蛋演出");
    const amount = stat(actor, "attack") + stat(actor, "magic");
    const damageCard = {
      name: "巨蛋演出",
      type: "skill",
      magicDamage: true,
      attackType: "magic",
      hybridAttack: true,
      skipDamageModify: true,
    };
    // 385：全体伤害动作入反应队列；受击方弹窗挂起时剩余目标留队列，
    // 解锁后由 resumeInterruptedActions 补跑，避免裸 forEach 把后续目标吞掉。
    const cycleTargets = state.battle.enemies.filter(alive);
    const cycleActions = cycleTargets.map(enemy =>
      window.BattleReactionQueue?.damageAction?.(actor, enemy, amount,
        "巨蛋演出", { ...damageCard }));
    const queued = cycleActions.length && cycleActions.every(Boolean)
      && window.BattleReactionQueue?.enqueue?.(state, cycleActions);
    if (queued) window.BattleReactionQueue.flush?.(state, deps.damage);
    else cycleTargets.forEach(enemy => deps.damage(
      state, enemy, amount, "巨蛋演出", actor, damageCard));
    window.BattleLog.add(state, `${actor.name}集齐四种花色，巨蛋演出对敌方全体造成${amount}点物理魔法复合伤害。`);
    if (actor.hoshinoMissionResult !== "failure") return;
    state.battle.enemies.filter(alive).forEach(enemy => {
      const index = enemy.hand.findIndex(card => !card._pendingDraw);
      if (index < 0) {
        window.BattleLog.add(state, `${enemy.name}没有可弃置的手牌。`);
        return;
      }
      const discarded = enemy.hand.splice(index, 1)[0];
      window.BattleCards?.put(state.battle, enemy, discarded, "discard", { forcedDiscard: true });
      window.BattleLog.add(state, `${actor.name}的梦想真理令${enemy.name}弃置${discarded.suit || ""}${discarded.name}。`);
    });
  }

  function endTurn(state, unit) {
    if (unit?.ref !== "hoshino_yi") return;
    delete unit.hoshinoLastColor;
    delete unit.hoshinoLastSuit;
    unit.hoshinoSuitSet = [];
    if (!alive(unit) || unit.hoshinoMissionResult) return;
    unit.hoshinoMissionTurns = (unit.hoshinoMissionTurns || 0) + 1;
    if (unit.hoshinoMissionTurns >= 3) resolveMission(state, unit, unit.hoshinoMissionCards >= MISSION_TARGET ? "success" : "failure");
  }

  function resolveMission(state, actor, result) {
    actor.hoshinoMissionResult = result;
    delete actor.hoshinoMissionCards;
    actor.art = "./assets/new-portraits/hoshino-yi-witherer.82c7b817.webp";
    actor.avatar = actor.art;
    window.BattleLines?.skill(state, actor, result === "success" ? "梦想真理成功" : "梦想真理失败");
    const nonoka = state.battle.allies.find(unit => unit.ref === "nonoka" && alive(unit));
    const kaiichi = state.battle.allies.find(unit => unit.ref === "hoshino_kaiichi" && alive(unit));
    if (nonoka) window.BattleLines?.skill(state, nonoka, "梦想真理揭露", actor);
    if (kaiichi) window.BattleLines?.skill(state, kaiichi, "梦想真理亲子", actor);
    window.BattleLog.add(state, `${actor.name}的梦想真理${result === "success" ? "成功" : "失败"}。`);
  }

  return { afterCardPlayed, endTurn };
})();
