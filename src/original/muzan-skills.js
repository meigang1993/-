// 450【鬼舞辻无零】技能运行时聚合层：三个技能拆在独立子模块，这里只做同名转发。
// 405 拆分纪律：子模块整体缺失、或存在但漏导出 / 导出不是函数时，跨模块解构
// 得到 undefined，而全库调用点都是可选链 —— 会「点了没反应且零报错」。必须在
// 解构前逐个 typeof 校验，缺一显式抛错（错误信息带全部入口名）。
window.MuzanSkills = (() => {
  if (!window.MuzanCommon || !window.MuzanBloodThorn
    || !window.MuzanBloodWall || !window.MuzanEvolution)
    throw new Error("[muzan] 子模块未装配：muzan-common / muzan-blood-thorn / muzan-blood-wall / muzan-evolution 必须先于 muzan-skills.js 加载");
  const REQUIRED = {
    MuzanBloodThorn: ["afterDamage", "drawJudge"],
    MuzanBloodWall: ["preview", "shouldPrompt", "open", "clear", "activate", "skip"],
    MuzanEvolution: ["afterAnyDeath", "applyGrowth", "base", "battleStart"],
  };
  for (const [mod, names] of Object.entries(REQUIRED)) {
    for (const name of names) {
      if (typeof window[mod]?.[name] !== "function")
        throw new Error(`[muzan] ${mod} 入口不全：${names.join(" / ")} 必须全部为函数（缺 ${name}）`);
    }
  }
  const thorn = window.MuzanBloodThorn;
  const wall = window.MuzanBloodWall;
  const evolution = window.MuzanEvolution;
  return {
    afterDamage: (state, actor, target, card, hpLoss, blockLoss, api) =>
      thorn.afterDamage(state, actor, target, card, hpLoss, blockLoss, api),
    previewBloodWall: unit => wall.preview(unit),
    shouldPromptBloodWall: (unit, battle) => wall.shouldPrompt(unit, battle),
    openBloodWall: (state, unit, battle) => wall.open(state, unit, battle),
    clearBloodWall: battle => wall.clear(battle),
    activateBloodWall: state => wall.activate(state),
    skipBloodWall: state => wall.skip(state),
    afterAnyDeath: state => evolution.afterAnyDeath(state),
    applyGrowth: (unit, times) => evolution.applyGrowth(unit, times),
    battleStart: state => evolution.battleStart(state),
  };
})();
