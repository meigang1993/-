// 458【伊万迪】技能运行时聚合层：两个技能拆在独立子模块，这里只做同名转发。
// 405 拆分纪律：子模块整体缺失、或存在但漏导出 / 导出不是函数时，跨模块解构
// 得到 undefined，而全库调用点都是可选链 —— 会「点了没反应且零报错」。
// 必须在解构前逐个 typeof 校验，缺一显式抛错（错误信息带全部入口名）。
window.IvandiSkills = (() => {
  if (!window.IvandiCommon || !window.IvandiDuel || !window.IvandiGrowth)
    throw new Error("[ivandi] 子模块未装配：ivandi-common / ivandi-duel / ivandi-growth 必须先于 ivandi-skills.js 加载");
  const REQUIRED = {
    IvandiDuel: ["resolveDuel", "resetOnDamage"],
    IvandiGrowth: ["afterDamage"],
  };
  for (const [mod, names] of Object.entries(REQUIRED)) {
    for (const name of names) {
      if (typeof window[mod]?.[name] !== "function")
        throw new Error(`[ivandi] ${mod} 入口不全：${names.join(" / ")} 必须全部为函数（缺 ${name}）`);
    }
  }
  return {
    resolveDuel: (state, actor, target, card, draw) =>
      window.IvandiDuel.resolveDuel(state, actor, target, card, draw),
    resetDuelOnDamage: (state, actor, target, card, hpLoss, blockLoss) =>
      window.IvandiDuel.resetOnDamage(state, actor, target, card, hpLoss, blockLoss),
    afterDamage: (state, actor, target, card, hpLoss, blockLoss) =>
      window.IvandiGrowth.afterDamage(state, actor, target, card, hpLoss, blockLoss),
    duelPreview: (unit, battle) => window.IvandiCommon.duelPreview(unit, battle),
  };
})();
