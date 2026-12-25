// 620 四大将玛薇卡：削命毒花 / 飞叶快刀 / 植物共体 / 花妖王座 / 风杀不可响应
// 挂点（与 606 同款「框架只加一行可选链转发」）：
//   battle-damage-hit.js  → convertSlashDamage（单体杀伤害改为削生命最大值）
//   battle-turn-start.js  → onEnemyTurnStart（敌方回合开始时发动飞叶快刀）
//   hp-value.js           → afterAnyHeal（任一其他角色恢复生命值时同步恢复）
//   battle-cards-system.js→ redirectUsedConsumable（消耗牌改弃入弃牌堆 + 摸 1 张）
//   battle-combat-responses.js / battle-damage-attributes.js → 风杀速度不可响应
// 专用结算（阿娜温女王母乳 / 花妖秘药）在 demon-castle-mavica-card-effects.js，
// 由 BattleCombatSkillHooks.handleSkillCard 单一转发（347「包装既有 API」口径）。
// UI 补充（黑色血条显示被削上限）不写进技能描述，按 614 长期纪律只落实现层。
window.DemonCastleMavicaSkills = (() => {
  const log = (s, t) => window.BattleLog.add(s, t);
  const line = (s, u, n, t) => window.BattleLines?.skill?.(s, u, n, t);
  const has = (u, n) => !!u?.skills?.some(k => k.name === n);
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const visible = u => (u?.hand || []).filter(c => c && !c._pendingDraw);
  const units = b => (b?.allies || []).concat(b?.enemies || []);
  const isMavica = u => u?.ai === "four_general_mavica"
    || u?.id === "four_general_mavica" || has(u, "削命毒花");
  const stateOf = b => window.state?.battle === b ? window.state : { battle: b };
  const equipped = (state, u, name) => !!window.RelicSystem?.hasEquipped?.(state, u, name);
  const H = () => window.BattleHpValue;
  const h_clean = v => Math.max(0, Number(v) || 0);

  // 623【阿娜温女王母乳】发动条件单一真相源：第一对同花色可见手牌。
  // 结算 / 专属 AI / canPlay 置灰三处共用，杜绝「返回发动不了的卡」空转。
  function milkPair(actor) {
    const hand = visible(actor);
    for (let i = 0; i < hand.length; i++)
      for (let j = i + 1; j < hand.length; j++)
        if (hand[i]?.suit && hand[i].suit === hand[j]?.suit)
          return [hand[i], hand[j]];
    return null;
  }

  // ⭐【削命毒花】：使用单体【杀】造成伤害时，把该次伤害改为减少目标生命最大值。
  // 生命最大值到 0 时目标死亡；被削减的上限本场战斗无法恢复（maxHpBase 留存原值，
  // 任何治疗/复活都只按已削减的 maxHp 计算，绝不回写 base）。
  // 628：归零致死是「上限消失」而非「生命流失」，不触发复活类技能；
  // 返回 "zero" 由 battle-damage-hit 命中出口统一跳过 preventDeath。
  // 623：护甲值伤害同样算「造成的伤害」（581/594/600 真实命中口径）。
  // 此前只按 hpLoss，护甲全额吸收时 hpLoss=0 → 削命毒花整段不发动，
  // 战报仍写「造成0伤害（护甲抵消X）」，白打一次单体杀。
  function convertSlashDamage(state, actor, target, card, hpLoss, blocked = 0) {
    const loss = h_clean(hpLoss) + h_clean(blocked);
    if (!(loss > 0) || !isMavica(actor) || stopped(actor)
      || !has(actor, "削命毒花") || !target || target.side === actor.side) return false;
    if (!window.CardUtils?.isSingleKill?.(card)) return false;
    const h = H();
    const before = h.maxHp(target);
    const after = Math.max(0, h.clean(before - loss));
    if (before === after) return false;
    target.maxHpBase ??= before;
    target.maxHpLost = h.clean((target.maxHpLost || 0) + (before - after));
    target.maxHp = after;
    if (target.stats) target.stats.maxHp = after;
    target.hp = h.clean(Math.min(h.hp(target), after));
    if (target.visualHp != null) target.visualHp = h.clean(Math.min(target.visualHp, after));
    line(state, actor, "削命毒花", target);
    log(state, `${actor.name} 的削命毒花把${loss}点伤害改为削减${target.name}的生命最大值（${before}→${after}，累计削减${target.maxHpLost}）。`);
    if (after <= 0) {
      target.hp = 0;
      // 664 用户口径「秘药不能复活被毒花杀死的角色」：归零即死是「上限消失」，
      // 打显式标记而非只看 maxHp>0。否则任何后续复活/存档/治疗链把 maxHp 写回
      // （如增援部队满血复活友军）就会绕过 629 守卫，让秘药复活本场已无法恢复的死者。
      target.poisonFlowerDeath = true;
      log(state, `${target.name} 的生命最大值降至0，立即死亡。`);
      // 628：上限归零即死压过一切复活/防死类技能（六体女尸 / 不死食尸鬼 /
      // 快速复生）。返回 "zero" 让命中出口跳过 preventDeath，否则会白扣 1 枚
      // 女体「防死回满血(0)」或挂待复活后按 0 上限复活成 0 血、日志自相矛盾。
      return "zero";
    }
    return true;
  }

  // 🔵【飞叶快刀】：敌方一名角色回合开始时，弃 1 张牌；该角色须弃同名牌，
  // 否则对其造成等同魔力的风属性伤害。按每个存活玛薇卡、每个敌方回合各判一次。
  function onEnemyTurnStart(state, unit) {
    const b = state.battle;
    if (!b || !unit || b.locked) return;
    for (const m of units(b)) {
      if (m.hp <= 0 || m.side === unit.side || !isMavica(m) || stopped(m)
        || !has(m, "飞叶快刀")) continue;
      const cost = visible(m)[0];
      if (!cost) continue;
      m.hand.splice(m.hand.indexOf(cost), 1);
      window.BattleCards?.put?.(b, m, cost, "discard", { showDiscard: true });
      line(state, m, "飞叶快刀", unit);
      log(state, `${m.name} 发动飞叶快刀，弃置${cost.suit || ""}${cost.name}。`);
      // 629：同名牌判据不过滤 _pendingDraw 动画待播牌（458/465 拼杀同款纪律）。
      // 目标手里明明有刚摸到的同名牌却被 visible() 滤掉，会写「没有同名牌」
      // 照常挨风伤、同名牌还留在手里，日志与实际手牌自相矛盾。
      const same = (unit.hand || []).find(c => c && c.name === cost.name);
      if (same) {
        unit.hand.splice(unit.hand.indexOf(same), 1);
        window.BattleCards?.put?.(b, unit, same, "discard", { showDiscard: true });
        log(state, `${unit.name} 弃置同名${same.suit || ""}${same.name}，抵消飞叶快刀。`);
      } else {
        const amount = (m.stats?.magic || 0) + (m.tempMagic || 0);
        log(state, `${unit.name} 没有同名牌，飞叶快刀造成${amount}点风属性伤害。`);
        window.BattleSystem?.damage?.(state, unit, amount, "飞叶快刀", m,
          { name: "飞叶快刀", type: "skill", _skill: true, wind: true,
            magicDamage: true, ignoreResponse: true, noIntentCost: true });
      }
    }
  }

  // ⭐【植物共体】：每当一名其他角色恢复生命值时，玛薇卡也恢复等量。
  // 挂在 BattleHpValue.applyHeal 的统一出口，直接写 hp 不再走 applyHeal，避免递归。
  function afterAnyHeal(unit, healed) {
    const b = window.state?.battle, h = H();
    if (!b || !(healed > 0)) return;
    for (const m of units(b)) {
      if (m === unit || m.hp <= 0 || !isMavica(m) || stopped(m)
        || !has(m, "植物共体")) continue;
      const before = h.hp(m);
      m.hp = h.clean(Math.min(h.maxHp(m), before + h.clean(healed)));
      const real = h.clean(m.hp - before);
      if (real <= 0) continue;
      // 663：同步恢复也要显示恢复数字。此链直接写 hp 不走 applyHeal（避免递归），
      // 常规治疗由调用方 pushFloat，植物共体的受益者此前只有战报、没有飘字。
      window.BattleSystem?.pushFloat?.(b, m.uid, "heal", real);
      line(window.state, m, "植物共体");
      log(window.state, `${m.name} 的植物共体触发，随${unit?.name || "队友"}恢复${real}点生命。`);
    }
  }

  // ⭐【花妖王座】：使用的消耗牌不进消耗区、改弃入弃牌堆，且摸 1 张牌。
  // 虚无牌/伊迪斯拷贝仍按既有口径进消耗区（虚无定义优先，不属「使用消耗牌」）。
  function redirectUsedConsumable(b, holder, card, pile) {
    if (pile !== "consumed" || !holder || card?.void || card?.copiedByEdis) return pile;
    const state = stateOf(b);
    if (!isMavica(holder) || stopped(holder)
      || !equipped(state, holder, "花妖王座")) return pile;
    line(state, holder, "花妖王座");
    log(state, `${holder.name} 的花妖王座触发，消耗牌改弃入弃牌堆并摸1张牌。`);
    window.BattleSystem?.draw?.(holder, 1, b);
    return "discard";
  }

  // 630【阿娜温女王母乳】AI 发动必要条件单一真相源：我方任意存活角色不满血。
  // 用户「只有我方任意角色不满血才会使用阿娜温女王母乳」。同阵营取 battle 的
  // allies/enemies（卡面「我方全体」口径），生命一律走 BattleHpValue.hp/maxHp：
  // 旧内联写法 u.hp < (u.maxHp || u.stats?.maxHp || 0) 有两处漂移——
  // ① 中间值 IEEE754 尾巴（399.99999999999994/400）会被误判成不满血，全员满血
  //    仍白弃两张同花色牌；clean 两位小数后判为满血，杜绝浪费；
  // ② maxHp 为 0/空时回落 stats.maxHp 与削命毒花削减后的真相源不一致。
  // 专属 AI 与 630 护栏共用此函数，通用技能位对母乳卡的屏蔽链保持全屏蔽
  // （623：无同花色对时 60 分空卡会把 autoEnemy 拖成 48 次空转）。
  function hasHurtAlly(state, actor) {
    const b = state?.battle || window.state?.battle, h = H();
    if (!b || !actor) return false;
    const team = actor.side === "enemy" ? b.enemies : b.allies;
    return (team || []).some(u => u && h.hp(u) > 0 && h.hp(u) < h.maxHp(u));
  }

  // 629【花妖秘药】复活条件单一真相源：死者且生命最大值仍大于 0。
  // 628 归零即死压过复活类技能后，专用结算 / AI / 置灰 / 目标判据四处必须同源，
  // 否则 AI 或玩家会反复点一张对 0 上限死者注定发动失败的秘药（490 剑心同款空转）。
  // 664：额外排除 poisonFlowerDeath（被削命毒花归零即死），即使后续链路把 maxHp
  // 写回也不得用秘药复活；上限未归零、只被削过上限的死者仍按削减后 maxHp 复活（628 C5）。
  function canReviveWithElixir(unit) {
    return !!unit && unit.hp <= 0 && (H()?.maxHp?.(unit) ?? 0) > 0 && !unit.poisonFlowerDeath;
  }

  // 【风杀】：指定目标时若速度大于目标，此【杀】不可响应（可被【闪】抵消口径不变）。
  function blocksResponse(actor, target, card) {
    // 656：时停按技能归属方禁用，attack-flow 直调此钩子时同样要判。
    if (!card?.speedGreaterNoResponse || !actor || !target || stopped(actor)) return false;
    // 625：旧口径自加 tempSpeed（全库零写入的幽灵字段），与风杀伤害
    // statOf(actor,"speed") / BattleHpValue.currentStat 漂移；现统一走全库真相源。
    const cur = u => window.BattleHpValue?.currentStat?.(u, "speed")
      ?? Math.max(0, Number(u?.stats?.speed) || 0);
    return cur(actor) > cur(target);
  }

  return { log, line, has, stopped, visible, units, isMavica, stateOf, equipped,
    convertSlashDamage, onEnemyTurnStart, afterAnyHeal,
    redirectUsedConsumable, blocksResponse, milkPair, hasHurtAlly, canReviveWithElixir };
})();
