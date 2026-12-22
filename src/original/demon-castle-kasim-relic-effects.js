// 633 四大将凯西姆 · 饰品专用结算：⚔️【海神之叉】
// ⭐【人鱼女王母乳】是锁定技，已在 demon-castle-kasim-skills.js 的 afterCardPlayed
// 链里实现；本文件只承担主动饰品卡的专用结算，挂到主模块的 handleRelicEffect。
// 复合伤害口径与 620【风杀】/ 385【巨蛋演出】一致：hybridAttack + magicDamage，
// 走统一伤害出口（含护甲 / 响应 / 统计 / 飘字），不手搓 hp 扣减。
if (!window.DemonCastleKasimSkills)
  throw new Error("[demon-castle-kasim-relic-effects] 主模块未装配：demon-castle-kasim-skills.js 必须先加载");
(() => {
  const S = window.DemonCastleKasimSkills, C = window.DemonCastleKasimCommon;
  const { log, line, compound } = C;

  function seaGodFork(state, actor, target, api = {}) {
    if (!S.canSeaGodFork(state, actor) || !target || target.hp <= 0
      || target.side === actor.side) return false;
    actor.usedSeaGodFork = true;
    const amount = compound(actor);
    line(state, actor, "海神之叉", target);
    log(state, `${actor.name} 发动海神之叉，手中无【杀】牌，对${target.name}造成${amount}点攻击力与魔力复合伤害。`);
    const damage = api.damage || window.BattleSystem?.damage;
    damage?.(state, target, amount, "海神之叉", actor,
      { name: "海神之叉", type: "skill", _skill: true, hybridAttack: true,
        magicDamage: true, attackType: "magic", ignoreResponse: true,
        noIntentCost: true, skipDamageModify: true });
    return true;
  }

  function handleRelicEffect(state, actor, target, card, api = {}) {
    if (card.seaGodFork) return seaGodFork(state, actor, target, api);
    return false;
  }
  Object.assign(S, { handleRelicEffect, seaGodFork });
})();
