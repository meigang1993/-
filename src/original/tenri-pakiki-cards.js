// 【影眼组幻梦师帕琦琦】牌与饰品：淫杀、零头小利、淫技技师手套、快乐玩具。
window.TenriPakikiCards = (() => {
  const C = window.TenriPakikiCore;
  const { alive, stat, log, line, equipped, discard, pleasureCard, foesOf } = C;

  // 【淫杀】：等同于魔力值的快乐属性伤害 + 「敏感」2 回合；敏感者快乐伤害翻倍。
  function usePleasureKill(state, actor, target, card, api = {}) {
    if (!alive(target) || target.side === actor?.side) return false;
    // 326：翻倍判据与快乐梦境共用 C.pleasureAmount（单一真相源）。
    const amount = C.pleasureAmount(state, target, stat(actor, "magic"));
    // 336：所有【淫杀】都是【杀】牌，一律走统一伤害链，目标可用【闪】抵消。
    // 335 已修实体【淫杀】绕过响应链；本轮用户明确「突袭虚拟淫杀可以闪」，
    // 故【梦穴突袭】生成的虚拟【淫杀】也不再走 directDamage + ignoreResponse。
    // 突袭侧用 forceAutoResponse 保证响应同步结算，避免手动闪面板挂起时
    // 「造成伤害才无效化消耗牌」的判据读到未落地的 hp（见 tenri-pakiki-combat.js）。
    // 【快乐梦境】红/黑判是技能「直接造成的快乐属性伤害」、不是杀牌，仍走
    // directDamage，不在此函数，也不进【闪】响应链。
    const payload = { ...pleasureCard("淫杀"), ...card, name: card?.name || "淫杀",
      type: "slash", damageTypes: ["pleasure"], magicDamage: true,
      ignoreResponse: false, skipCriticalFx: true, ignoreBlock: true };
    log(state, `${actor.name} 使用【淫杀】，指定${target.name}（${amount}点快乐属性伤害）。`);
    const result = (api.damage || window.BattleSystem?.damage)?.(
      state, target, amount, "淫杀", actor, payload);
    // 326：这一击若把目标打死，不再给尸体挂「敏感」（清理期也不会有
    // 准备阶段来递减，会留一个僵尸徽章）。335/336：被【闪】抵消 / 免疫 / 被
    // 护甲或防御系统全吃时不造成伤害，同样不该挂标记。
    if (result?.hpLoss > 0 && alive(target)) {
      target.pakikiSensitive = 2;
      C.mark(target, "敏感");
    }
    return true;
  }

  // 【零头小利】：展示摸牌堆顶 3 张，选 1 张入手，其余入弃牌堆。
  function useSmallProfit(state, actor, card, api = {}) {
    window.BattlePileStats?.reshuffle?.(actor);
    const shown = [];
    for (let i = 0; i < 3 && (actor.deck || []).length; i++) shown.push(actor.deck.pop());
    if (!shown.length) {
      log(state, `${actor.name} 使用零头小利失败：牌堆与弃牌堆均无牌可展示。`);
      return true;
    }
    if (actor.side !== "ally") {
      // 596：AI 改为「根据评分选牌」——用 BattleAIHelpers.gainValue 单一真相源
      // 逐张打分、topBy 取最高分（杀牌叠加 slashScore 进攻价值、同名冗余降权）。
      // 旧自写 rank（杀牌3 / 响应2 / 其它1）分不出威力差，也不看手里已有牌。
      // 此前这里直接调 resolvePakikiProfit，但 picker 只在玩家侧分支设置，
      // AI 分支永远读不到 → 返回 false、展示的 3 张牌凭空消失（真 BUG）。
      const H = window.BattleAIHelpers;
      const rank = c => (window.CardUtils?.isKillCard?.(c) ? 3
        : c?.type === "response" ? 2 : 1);
      const best = (H?.gainValue && H?.topBy
        ? H.topBy(shown, c => H.gainValue(c, actor))
        : shown.slice().sort((a, b) => rank(b) - rank(a))[0]) || shown[0];
      actor.hand ||= []; actor.discard ||= [];
      shown.forEach(card => {
        if (card === best) { card._pendingDraw = true; actor.hand.push(card); }
        else { actor.discard.push(card); window.BattleCards?.showDiscard?.(state.battle, actor, card, "discard"); }
      });
      window.BattleCards?.syncStatusCards?.(actor);
      state.battle?.animQueue?.push({ type: "gainCards", uid: actor.uid, side: actor.side,
        fromZone: "deck", count: 1, cards: [best], stagger: 0 });
      log(state, `${actor.name} 使用零头小利，选择${best.suit || ""}${best.name}加入手牌，其余${shown.length - 1}张置入弃牌堆。`);
      return true;
    }
    const picker = { unitUid: actor.uid, cards: shown };
    state.battle.pakikiProfitPicker = picker;
    state.battle.locked = true;
    log(state, `${actor.name} 使用零头小利，展示${shown.length}张牌，请选择1张加入手牌。`);
    return true;
  }

  function resolvePakikiProfit(state, index) {
    const picker = state?.battle?.pakikiProfitPicker;
    if (!picker) return false;
    const actor = C.units(state).find(u => u?.uid === picker.unitUid);
    const cards = picker.cards || [];
    const picked = Number.isInteger(index) ? cards[index] : null;
    state.battle.pakikiProfitPicker = null;
    state.battle.locked = !!window.BattleCounterTriggers?.hasPromptLock?.(state.battle);
    if (!actor) return true;
    actor.hand ||= [];
    actor.discard ||= [];
    cards.forEach((card, i) => {
      if (card === picked) { card._pendingDraw = true; actor.hand.push(card); }
      else { actor.discard.push(card); window.BattleCards?.showDiscard?.(state.battle, actor, card, "discard"); }
    });
    window.BattleCards?.syncStatusCards?.(actor);
    state.battle.animQueue?.push({
      type: "gainCards", uid: actor.uid, side: actor.side,
      fromZone: "deck", count: picked ? 1 : 0,
      cards: picked ? [picked] : [], stagger: 0,
    });
    log(state, picked
      ? `${actor.name} 选择${picked.suit || ""}${picked.name}加入手牌，其余${cards.length - 1}张置入弃牌堆。`
      : `${actor.name} 未选择，展示的${cards.length}张牌全部置入弃牌堆。`);
    return true;
  }

  // 玩家侧贪食之梦专用面板：指定敌方 / 跳过。
  function resolvePakikiGluttony(state, targetUid) {
    const picker = state?.battle?.pakikiGluttonyPicker;
    if (!picker) return false;
    const actor = C.units(state).find(u => u?.uid === picker.unitUid);
    state.battle.pakikiGluttonyPicker = null;
    state.battle.locked = !!window.BattleCounterTriggers?.hasPromptLock?.(state.battle);
    if (!targetUid) {
      log(state, `${actor?.name || "角色"}跳过贪食之梦。`);
      return true;
    }
    // 面板只列存活敌方；传进来的 uid 必须仍在该列表且目标存活，否则按失败处理，
    // 不能让 transferFood 偷偷改挑手牌最多的另一名敌人（玩家点 A 结算到 B）。
    const legal = (picker.targets || []).some(t => t.uid === targetUid)
      && C.units(state).some(u => u.uid === targetUid && u.hp > 0);
    if (legal && actor) C.transferFood(state, actor, targetUid);
    else log(state, `${actor?.name || "角色"} 发动贪食之梦失败：目标不是存活的敌方角色。`);
    return true;
  }

  // ⚔️【淫技技师手套】：红色牌当【淫杀】使用，不消耗淫气。
  function useGlove(state, actor, target, card, api = {}) {
    if (actor.usedPakikiGloveTurn === state.battle?.turn) {
      log(state, `${actor.name} 的淫技技师手套本出牌阶段已发动过。`);
      return true;
    }
    const red = (actor.hand || []).filter(c => ["♥", "♦"].includes(c?.suit) && !c._pendingDraw);
    if (!red.length) {
      log(state, `${actor.name} 发动淫技技师手套失败：手牌中没有红色牌。`);
      return true;
    }
    const chosen = typeof api.selectedHand === "function"
      ? (() => { const r = api.selectedHand(state, actor); return r?.ok && ["♥", "♦"].includes(r.card?.suit) ? r.card : null; })()
      : null;
    const cost = chosen || red[0];
    const i = actor.hand.indexOf(cost);
    if (i >= 0) actor.hand.splice(i, 1);
    discard(state, actor, [cost]);
    actor.usedPakikiGloveTurn = state.battle?.turn;
    const converted = window.CardUtils.convertAs("淫杀", cost, {
      type: "slash", pleasureKill: true, noIntentCost: true,
      _skill: true, _relicSkill: true, _skipHandMove: true,
      _entitySourceCard: cost, _entityConversion: true,
    });
    log(state, `${actor.name} 发动淫技技师手套，将${cost.suit}${cost.name}当【淫杀】使用且不消耗淫气。`);
    line(state, actor, "淫技技师手套");
    (api.useCard || window.BattleSystem?.useCard)?.(state, actor, target, converted);
    return true;
  }

  // ⭐【快乐玩具】：手牌里的战术牌视为【淫杀】转换牌，不消耗淫气。
  // 就地改写（与凋零者【暴走与极速】同口径），离手后由 revertHappyToy 还原，
  // 否则牌库会被转换产物污染、原战术牌永久消失。
  const CONVERT_KEYS = ["name", "type", "text", "scale", "power", "taunt", "support",
    "smallProfit", "pakikiGlove", "demonPoker", "charge", "targetless"];
  function convertHappyToy(state, actor, card) {
    if (!equipped(state, actor, "快乐玩具") || !card || card._skill
      || card.type !== "tactic" || card._pakikiOriginal || card.virtual) return;
    if (!(actor.hand || []).includes(card)) return;
    const original = { name: card.name, type: card.type };
    CONVERT_KEYS.forEach(k => { if (k in card) original[k] = card[k]; delete card[k]; });
    card._pakikiOriginal = original;
    Object.assign(card, {
      name: "淫杀", type: "slash", pleasureKill: true, noIntentCost: true,
      magicDamage: true, scale: "magic", damageTypes: ["pleasure"],
      convertedFrom: original.name, _pakikiHappyToy: true,
    });
  }
  function revertHappyToy(card) {
    const original = card?._pakikiOriginal;
    if (!original) return;
    ["pleasureKill", "noIntentCost", "magicDamage", "scale", "damageTypes",
      "convertedFrom", "_pakikiHappyToy", "_pakikiOriginal"].forEach(k => delete card[k]);
    Object.assign(card, original);
  }

  function useSkillCard(state, actor, target, card, api = {}) {
    if (card?.pakikiHappyDream) return C.useHappyDream(state, actor, card, api);
    if (card?.pakikiGlove) return useGlove(state, actor, target, card, api);
    if (card?.pleasureKill) return usePleasureKill(state, actor, target, card, api);
    if (card?.smallProfit) return useSmallProfit(state, actor, card, api);
    return false;
  }

  return { usePleasureKill, useSmallProfit, resolvePakikiProfit, resolvePakikiGluttony,
    useGlove, convertHappyToy, revertHappyToy, useSkillCard };
})();
