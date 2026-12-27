// 战斗主链路「专用结算」聚合层：帕琦琪 / 夏娃两张技能卡分发统一转发。
// 从 battle-combat.js 整体搬出（两个 if 块共 10 行 → 主文件 5 行调用），
// 守住 189 行硬约束。按 316 安全拆分纪律：同 bundle 的 pakiki 子模块缺失时
// 显式抛错；跨 bundle 的 eva 子模块用可选链惰性转发，加载期零副作用。
if (!window.BattleCombatPakikiHooks)
  throw new Error("[battle-combat-skill-hooks] 子模块未装配：battle-combat-pakiki-hooks.js 必须先加载");
window.BattleCombatSkillHooks = (() => {
  function handleSkillCard(state, actor, target, card, api) {
    if (window.BattleCombatPakikiHooks.handleSkillCard(
      state, actor, target, card, api)) return true;
    if (window.TenriGhoulSkills?.handleSkillCard?.(
      state, actor, target, card, api)) return true;
    // 606 暗影奇袭 / 妈妈母乳 / 冰哈酒。
    if (window.DemonCastleBestaSkills?.handleSkillCard?.(
      state, actor, target, card, api)) return true;
    // 620 阿娜温女王母乳 / 花妖秘药。
    if (window.DemonCastleMavicaSkills?.handleSkillCard?.(
      state, actor, target, card, api)) return true;
    // 633 水牢术 / 人鱼肉 / 人鱼圣水 / 海神之叉。
    if (window.DemonCastleKasimSkills?.handleSkillCard?.(
      state, actor, target, card, api)) return true;
    // 642 远古记忆 / 龙眼双刃斧 / 霸龙女王母乳。
    if (window.DemonCastleGuySkills?.handleSkillCard?.(
      state, actor, target, card, api)) return true;
    // 686【触手陷阱】：红牌当【束缚陷阱】，转换产物与代价牌按归属落堆。
    if (window.EmilTrap?.handleSkillCard?.(
      state, actor, target, card, api)) return true;
    // 677【异次元搬运】：任意张手牌交给一名其他我方角色。
    if (window.DargalisSkills?.handleSkillCard?.(
      state, actor, target, card, api)) return true;
    return !!window.BattleCombatEvaHooks?.handleSkillCard?.(
      state, actor, target, card, api);
  }
  return { handleSkillCard };
})();
