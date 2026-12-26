// 488 魔王城 4 只普通怪技能与 AI（2026-12-15 用户稿）
// 挂点：spendIntent 后（精华喷射）/ hitWithoutDodge 前（替身术）/
//       attack.resolve 前（剑心同色不可响应）/ BattleCombatCardEffects（剑心、打针）。
// 技能发动一律走 BattleLines.skill 单一挂点，478 自动补指向线 + 图标飞行。
window.DemonCastleSkills = (() => {
  const U = () => window.CardUtils;
  const HP = () => window.BattleHpValue;
  const H = () => window.BattleAIHelpers;
  const log = (s, t) => window.BattleLog.add(s, t);
  const line = (s, u, n, t) => window.BattleLines?.skill?.(s, u, n, t);
  const vis = u => (u?.hand || []).filter(c => c && !c._pendingDraw);
  const has = (u, n) => !!u?.skills?.some(k => k.name === n);
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const units = s => (s?.battle?.allies || []).concat(s?.battle?.enemies || []);
  const team = (s, u) => units(s).filter(x => x.side === u?.side && x.hp > 0);
  const discard = (s, u, c) => {
    const i = (u.hand || []).indexOf(c);
    if (i < 0) return false;
    u.hand.splice(i, 1);
    window.BattleCards?.put?.(s.battle, u, c, "discard", { showDiscard: true });
    return true;
  };
  const colorOf = c => ["♥", "♦"].includes(c?.suit) ? "red"
    : ["♠", "♣"].includes(c?.suit) ? "black"
      : c?.color === "red" || c?.color === "black" ? c.color : "";
  const cardName = c => `${c?.suit || ""}${c?.name || "牌"}`;
  const magicOf = u => HP()?.currentStat?.(u, "magic") || u?.stats?.magic || 0;

  // 🔵【精华喷射】：我方其他角色消耗淫气后，弃一张牌使其恢复 1 点淫气。
  // AI 逻辑「女性角色存活时不会对男性发动此技能」按消耗者性别与同阵营存活女性判定。
  function afterIntentSpend(state, actor, spent, intentMax) {
    if (!spent || !state?.battle) return;
    team(state, actor).forEach(u => {
      if (u === actor || !has(u, "精华喷射") || stopped(u)) return;
      const cost = vis(u)[0];
      if (!cost) return;
      if (actor.gender === "male"
        && team(state, u).some(x => x.gender === "female" && x !== actor)) return;
      discard(state, u, cost);
      // 489 BUG-2：走全库统一 intentMax（含罗曼血之狂暴 / 奥菲莉娅的
      // intentMaxBonus 本回合上限加成），且「恢复 1 点」绝不反向砍掉已有淫气。
      const before = actor.intent || 0;
      const cap = typeof intentMax === "function" ? intentMax(actor)
        : Math.min(99, Math.max(1, (actor.stats?.bloodlust || 1) + (actor.intentMaxBonus || 0) + (window.NoaSideEffectSkills?.intentMaxBonus?.(actor) || 0)));
      actor.intent = Math.min(Math.max(cap, before), before + 1);
      line(state, u, "精华喷射", actor);
      log(state, `${u.name} 弃置${cardName(cost)}发动精华喷射，${actor.name}恢复1点淫气（${before}→${actor.intent}）。`);
    });
  }

  // 🔵【替身术】：即将受到实体牌或虚拟牌伤害时弃一张牌防止此伤害。
  // 状态 DOT / 纯技能载荷（type=skill）不触发，与 407 电磁反制装置同口径。
  function preventIncomingDamage(state, target, card, actor) {
    // 489 BUG-4：与 407 电磁反制装置 / 心血之咒同口径，走 CardUtils 单一真相源，
    // 不再自写一份（技能卡载体 / 障碍牌 / generatedBySkill 非 virtual 三类载荷会漂移）。
    if (!has(target, "替身术") || stopped(target)
      || !U()?.isEntityOrVirtualCard?.(card)) return false;
    const cost = vis(target)[0];
    if (!cost) return false;
    discard(state, target, cost);
    line(state, target, "替身术", actor);
    log(state, `${target.name} 弃置${cardName(cost)}发动替身术，防止${card?.name || "此次"}伤害。`);
    return true;
  }

  // ⚔️【剑心】：展示一张牌，本回合同色牌不可响应。标记随回合结束由既有清理链复位。
  function swordHeartActive(actor, card) {
    // 490：按 400 复查五「时停按技能归属方禁用技能」口径补守卫，
    // 避免时停单位经非本回合出牌入口（虚拟牌 / 复制 / 反击）仍吃到不可响应。
    return !stopped(actor) && has(actor, "剑心") && !!actor.swordHeartColor
      && colorOf(card) === actor.swordHeartColor;
  }
  function useSwordHeart(state, actor) {
    if (actor.usedSwordHeart || stopped(actor)) return true;
    // 490：展示牌必须是「有颜色」的牌；若第一张是无花色生成牌，
    // 取到第一张有颜色的可见牌，与 aiMove 的展示守卫逐字对齐。
    const shown = vis(actor).find(c => colorOf(c));
    const color = colorOf(shown);
    if (!shown || !color) {
      log(state, `${actor.name} 发动剑心失败：没有可展示的牌，限一次未消耗。`);
      return true;
    }
    actor.usedSwordHeart = true;
    actor.swordHeartColor = color;
    state.battle.animQueue?.push({ type: "revealCards",
      id: window.GameRandom.id("rv"), title: `${actor.name} 展示`, cards: [{ ...shown }] });
    line(state, actor, "剑心", actor);
    log(state, `${actor.name} 展示${cardName(shown)}发动剑心：本回合使用${color === "red" ? "红" : "黑"}色牌不可响应。`);
    return true;
  }

  // ⚔️【打针】：弃一张实体【杀】按魔力值治疗我方一名角色；群体【杀】改为全体。
  function useInjection(state, actor, target, api) {
    if (actor.usedInjection || stopped(actor)) return true;
    const u = U();
    const cost = vis(actor).find(c => u?.isEntityCard?.(c) && u?.isKillCard?.(c));
    const victim = target && target.hp > 0 && target.side === actor.side ? target : null;
    // 491：群杀版「改为我方全体恢复」不依赖指定目标，先算 group 再定失败判据；
    // 此前 target 为敌方/空时整段失败、不弃牌不治疗，还误报「没有合法的我方目标」。
    const group = !!u?.isGroupTargetCard?.(cost);
    if (!cost || (!group && !victim)) {
      log(state, `${actor.name} 发动打针失败：${!cost ? "没有实体【杀】牌" : "没有合法的我方目标"}，限一次未消耗。`);
      return true;
    }
    actor.usedInjection = true;
    // 489 BUG-3：治疗一律走 BattleCardSpecials.healUnit 统一链（beforeHeal 恢复封锁 /
    // BattleStats.heal / clearHolyScar 圣痕解除 / onHeal 母亲照片 / 各 afterHeal 钩子 /
    // pushFloat 飘字），此前直接 applyHeal 把整条钩子链绕过去了。
    const amount = magicOf(actor);
    const healCard = { name: "打针", heal: amount, flatHeal: true };
    // 489：发动台词 / 478 指向线登记在弃牌动画之前，避免群体【杀】的无目标公共区线
    // 被 334「实体牌出牌链内附属台词」判据当作主牌附属而豁免掉。
    line(state, actor, "打针", group ? null : victim);
    discard(state, actor, cost);
    (group ? team(state, actor) : [victim]).forEach(unit =>
      api?.specials?.healUnit?.(state, actor, unit, healCard));
    log(state, `${actor.name} 弃置${cardName(cost)}发动打针${group ? "（群体【杀】牌，改为我方全体恢复）" : ""}，${group ? "我方全体" : victim.name}按魔力值${amount}恢复生命。`);
    return true;
  }

  function useSkillCard(state, actor, target, card, api) {
    if (card.demonCastleSwordHeart) return useSwordHeart(state, actor);
    if (card.demonCastleInjection) return useInjection(state, actor, target, api);
    return false;
  }

  // AI：龙人剑士先展示再只打同色牌；魅魔护士对不满血的我方角色发动打针。
  // 精奴 / 忍者由上面两个触发挂点自动决策，不抢 characterMoves。
  function aiMove(state, actor, mates, foes, rawHand, canPlay, ctx) {
    if (!actor || !ctx || stopped(actor) || !window.DemonCastleSkills) return null;
    const u = U(), h = H();
    // 490：无可展示牌（手牌空 / 全 _pendingDraw / 全无颜色）时不返回剑心卡。
    // 否则 useSwordHeart 失败且不消耗限一次，AI 每次决策都重复点空卡，
    // autoEnemy 打到 48 次上限（每轮 450ms，出牌阶段卡死约 21 秒）。
    const showable = actor.ai === "dragon_swordsman" ? vis(actor).find(c => colorOf(c)) : null;
    if (actor.ai === "dragon_swordsman" && !actor.usedSwordHeart && !actor.swordHeartColor
      && showable)
      return { card: { name: "剑心", type: "skill", _skill: true,
        demonCastleSwordHeart: true, targetless: true, noIntentCost: true }, target: actor };
    if (actor.ai === "dragon_swordsman" && actor.swordHeartColor) {
      // 490：AI 逻辑「使用展示后同颜色手牌」不止杀牌；同色可打牌里
      // 优先杀牌，无杀牌时选同色无目标 / 友方目标牌，绝不回落到异色牌。
      const hand = (rawHand || []).filter(c => c && !c._pendingDraw
        && canPlay(actor, c) && colorOf(c) === actor.swordHeartColor);
      const kills = hand.filter(c => u?.isKillCard?.(c));
      const picks = kills.length ? kills
        : hand.filter(c => c.targetless || c.allyTarget);
      if (!picks.length) {
        // 491：展示后无同色可打牌 → 返回「停止出牌」信号（autoEnemy 的
        // !move.card 判据直接 break），不再回落默认 AI 打异色牌；
        // 与 490 公告「绝不回落异色牌」和用户稿「使用展示后同颜色手牌」对齐。
        return { card: null, target: null };
      }
      const target = kills.length
        ? (ctx.slashTarget?.(actor, foes, kills) || h?.targetByPolicy?.(foes))
        : actor;
      const card = kills.length
        ? h?.topBy?.(kills, c => ctx.slashScore(actor, c, target))
        : picks[0];
      return card && target ? { card, target } : null;
    }
    if (actor.ai === "succubus_nurse" && !actor.usedInjection) {
      const cost = vis(actor).find(c => u?.isEntityCard?.(c) && u?.isKillCard?.(c));
      const hurt = (mates || []).filter(x => x.hp > 0
        && x.hp < (HP()?.maxHp?.(x) || x.hp));
      if (cost && hurt.length)
        return { card: { name: "打针", type: "skill", _skill: true,
          demonCastleInjection: true, allyTarget: true, noIntentCost: true },
          target: hurt[0] };
    }
    return null;
  }

  return { afterIntentSpend, preventIncomingDamage, swordHeartActive,
    useSkillCard, aiMove };
})();
