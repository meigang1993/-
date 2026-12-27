// 633 四大将凯西姆 · 三个技能与共用判据（主模块）
// 挂点（与 606/620 同款「框架只加一行可选链转发」）：
//   battle-card-resume-hooks.js → afterCardPlayed（海神波动计数 / 人鱼女王母乳）
//   battle-damage-triggers.js   → afterDamage（人鱼悲歌四花色判定）
//   battle-combat-skill-hooks.js→ handleSkillCard（专用结算单一转发）
//   battle-ai.js               → aiMove（专属决策位）
// 专用结算拆在 card-effects / relic-effects 两个子模块，本文件只做判据与分发，
// 守住 189 行硬约束（用户「创建几个文件防行数」口径）。
if (!window.DemonCastleKasimCommon)
  throw new Error("[demon-castle-kasim-skills] 公共模块未装配：demon-castle-kasim-common.js 必须先加载");
window.DemonCastleKasimSkills = (() => {
  const C = window.DemonCastleKasimCommon;
  const { log, line, has, stopped, visible, units, isKasim, equipped, H,
    WAVE_STEP, stat, compound, entityCard, teamOf, aliveFoes, drawJudge } = C;

  // ⚔️【水牢术】发动条件单一真相源：会技能 / 限一次 / 2 张可弃牌 / 有存活敌方。
  // 结算 / 专属 AI / canPlay 置灰三处共用，杜绝「返回发动不了的卡」空转（623 口径）。
  function waterPrisonPair(actor) {
    const hand = visible(actor);
    return hand.length >= 2 ? hand.slice(0, 2) : null;
  }
  function canWaterPrison(state, actor) {
    return !!actor && has(actor, "水牢术") && !stopped(actor)
      && !actor.usedWaterPrison && !!waterPrisonPair(actor)
      && aliveFoes(actor, state?.battle).length > 0;
  }
  // ⚔️【海神之叉】发动条件单一真相源：装备 / 限一次 / 手中无【杀】/ 有存活敌方。
  function canSeaGodFork(state, actor) {
    return !!actor && equipped(state, actor, "海神之叉") && !stopped(actor)
      && !actor.usedSeaGodFork
      && !visible(actor).some(c => window.CardUtils?.isKillCard?.(c))
      && aliveFoes(actor, state?.battle).length > 0;
  }
  // 【人鱼女王母乳】「我方手牌数最少的角色」单一真相源：只数存活同阵营角色，
  // 否则手牌为空的阵亡角色会永远抢走这一张补牌（490 同款空转）。
  function leastHandAlly(state, owner) {
    const team = teamOf(owner, state?.battle).filter(u => u && u.hp > 0);
    if (!team.length) return null;
    return team.reduce((best, u) =>
      visible(u).length < visible(best).length ? u : best, team[0]);
  }

  // ⭐【人鱼女王母乳】：使用实体牌时我方手牌最少者摸 1 张。
  // _repeat 是【克罗研究记录】的额外结算，不算「使用一张实体牌」（与星野依同口径）。
  function queenMilk(state, actor, card, deps) {
    if (!equipped(state, actor, "人鱼女王母乳") || stopped(actor)
      || card?._repeat || !entityCard(card)) return false;
    const target = leastHandAlly(state, actor);
    if (!target) return false;
    const draw = deps?.draw || window.BattleSystem?.draw;
    const got = draw?.(target, 1, state.battle);
    line(state, actor, "人鱼女王母乳", target);
    log(state, `${actor.name} 的人鱼女王母乳触发，我方手牌最少的${target.name}${window.BattleDrawFeedback?.action?.(target, 1, got) || "摸1张牌"}。`);
    return true;
  }

  // ⭐【海神波动】：敌方角色「在回合内」使用每 5 次实体牌，按每名存活凯西姆各追一次伤害。
  // 计数按 (battle.turn, 出牌者 uid) 分桶，回合切换自动失效；只在 activeUid 与
  // 出牌者一致的那个回合内计，响应牌 / 额外回合的牌同样由 afterCardPlayed 转发。
  function waveCount(state, actor) {
    const b = state.battle;
    const box = (b.kasimWave && typeof b.kasimWave === "object" && b.kasimWave.turn === b.turn)
      ? b.kasimWave : (b.kasimWave = { turn: b.turn, uids: {} });
    const key = actor?.uid || "?";
    box.uids[key] = (box.uids[key] || 0) + 1;
    return box.uids[key];
  }
  function seaGodWave(state, actor, card, deps) {
    if (!entityCard(card) || card?._repeat || !actor) return false;
    const b = state.battle;
    if (b?.activeUid && b.activeUid !== actor.uid) return false;
    const wave = units(b).filter(u => u && u.hp > 0 && isKasim(u)
      && !stopped(u) && has(u, "海神波动") && u.side !== actor.side);
    if (!wave.length) return false;
    const count = waveCount(state, actor);
    if (count % WAVE_STEP !== 0) return false;
    const damage = deps?.damage || window.BattleSystem?.damage;
    wave.forEach(kasim => {
      const amount = stat(kasim, "attack");
      line(state, kasim, "海神波动", actor);
      log(state, `${kasim.name} 的海神波动触发，${actor.name}本回合使用第${count}张实体牌，造成${amount}点伤害。`);
      damage?.(state, actor, amount, "海神波动", kasim,
        { name: "海神波动", type: "skill", _skill: true, ignoreResponse: true,
          noIntentCost: true, skipDamageModify: true });
    });
    return true;
  }

  function afterCardPlayed(state, actor, target, card, deps = {}) {
    queenMilk(state, actor, card, deps);
    seaGodWave(state, actor, card, deps);
  }

  // 弃置来源 2 张牌：先重建手牌数组再入堆（450 血刺口径），并清掉失效选牌索引。
  function discardFrom(state, actor, count) {
    const taken = visible(actor).slice(0, count);
    if (!taken.length) return [];
    const removed = new Set(taken);
    actor.hand = (actor.hand || []).filter(c => !removed.has(c));
    if (state.battle?.activeUid === actor.uid) {
      const b = state.battle;
      b.selectedCardIndex = null; b.selectedCostCardIndex = null;
      b.selectedSkillCard = null; b.discardPick = null;
    }
    window.BattleCards?.putMany?.(state.battle, actor, taken, "discard",
      { showDiscard: true });
    log(state, `弃置${actor.name}${taken.length}张牌。`);
    return taken;
  }

  // ⭐【人鱼悲歌】：我方一名角色受到实体牌伤害后判定，按花色四选一。
  // 「造成的伤害值」含护甲值伤害（581/594/600/623 真实命中口径）；反打走
  // type:"skill" 载荷，不会被自身或其它血刺类技能二次结算（450 防自激同款）。
  function mermaidElegy(state, actor, target, card, hpLoss, blockLoss, api = {}) {
    const amount = Math.max(0, Number(hpLoss) || 0) + Math.max(0, Number(blockLoss) || 0);
    if (!(amount > 0) || !target || target.uid === actor?.uid
      || !entityCard(card)) return false;
    // 637：受击判定类技能，受击方（触发者）被本次伤害击杀后不再触发判定，
    // 否则毒花归零即死之后仍会 drawJudge，判定弹窗挤进死亡动画链、弃牌被挂起。
    if (!window.BattleCounterattackRules?.canJudgeOnHit?.(target, target)) return false;
    const elegies = units(state.battle).filter(u => u && u.hp > 0 && isKasim(u)
      && !stopped(u) && has(u, "人鱼悲歌") && u.side === target.side
      && window.BattleCounterattackRules?.canJudgeOnHit?.(u, target));
    if (!elegies.length) return false;
    const damage = api.damage || window.BattleSystem?.damage;
    const direct = api.directDamage || window.BattleSystem?.directDamage;
    const draw = api.draw || window.BattleSystem?.draw;
    elegies.forEach(kasim => {
      // 698：逐个 kasim 的判定抽成无前置 step，改判挂起后从「本张判定」
      // 重入，不会重跑整条 mermaidElegy 把已处理的凯西姆再判一次。
      const step = () => {
      const result = drawJudge(state, kasim, "人鱼悲歌", step);
      if (!result) return;  // 命运邪眼挂起中，等 pick 续跑
      const { card: judged } = result;
      const suit = judged?.suit;
      line(state, kasim, "人鱼悲歌", target);
      log(state, `${kasim.name} 发动人鱼悲歌，判定${suit || "?"}${judged?.name || "无牌"}。`);
      if (suit === "♥") {
        // 633 二轮复查：此前手搓 healCap + applyHeal，绕过 beforeHeal 恢复封锁 /
        // 圣痕解除 / onHeal / afterHeal（629 统一治疗链纪律）。改走公共治疗链，
        // 真实 api 无 specials 时按同一组公开挂点复刻。
        const healed = C.unifiedHeal(state, kasim, kasim, amount, api, "人鱼悲歌");
        log(state, `♥红桃：${kasim.name}恢复${healed}点生命值（本次实体牌伤害${amount}）。`);
      } else if (suit === "♦") {
        const got = draw?.(kasim, 2, state.battle);
        log(state, `♦方块：${kasim.name}${window.BattleDrawFeedback?.action?.(kasim, 2, got) || "摸2张牌"}。`);
      } else if (suit === "♣") {
        if (actor && actor.hp > 0) discardFrom(state, actor, 2);
        else log(state, `♣梅花：伤害来源${actor?.name || "目标"}已阵亡，弃牌无效。`);
      } else if (suit === "♠") {
        const hit = compound(kasim);
        if (actor && actor.hp > 0) {
          const payload = { name: "人鱼悲歌", type: "skill", _skill: true,
            hybridAttack: true, magicDamage: true, attackType: "magic",
            ignoreResponse: true, noIntentCost: true, skipDamageModify: true };
          if (direct) direct(state, actor, hit, "人鱼悲歌", kasim, 0, payload);
          else damage?.(state, actor, hit, "人鱼悲歌", kasim, payload);
          log(state, `♠黑桃：${kasim.name}对${actor.name}造成${hit}点攻击力与魔力复合伤害。`);
        } else log(state, `♠黑桃：伤害来源${actor?.name || "目标"}已阵亡，复合伤害无效。`);
      }
      };
      step();
    });
    return true;
  }
  function afterDamage(state, actor, target, card, hpLoss, blockLoss, api = {}) {
    return mermaidElegy(state, actor, target, card, hpLoss, blockLoss, api);
  }

  // 专用结算单一转发：两个子模块把实现挂到本对象上，缺失时静默返回 false
  // （跨 bundle 惰性转发，347「包装既有 API」口径）。
  function handleSkillCard(state, actor, target, card, api = {}) {
    if (window.DemonCastleKasimSkills?.handleCardEffect?.(state, actor, target, card, api)) return true;
    return !!window.DemonCastleKasimSkills?.handleRelicEffect?.(state, actor, target, card, api);
  }

  return { afterCardPlayed, afterDamage, handleSkillCard,
    waterPrisonPair, canWaterPrison, canSeaGodFork, leastHandAlly,
    queenMilk, seaGodWave, mermaidElegy, discardFrom, waveCount };
})();
