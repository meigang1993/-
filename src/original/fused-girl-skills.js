// 453 聚合层：按 405 纪律在取子模块前逐个 typeof 校验，缺一显式抛错，
// 避免跨模块解构拿到 undefined、调用点又全是可选链导致「点了没反应零报错」。
window.FusedGirlSkills = (() => {
  const C = window.FusedGirlCore;
  const NEED = ["shouldPrompt", "open", "resolve", "skip", "clear", "targets", "isFused"];
  const missing = NEED.filter(k => typeof C?.[k] !== "function");
  if (missing.length) throw new Error("453 FusedGirlCore 装配不完整：" + missing.join(","));
  return {
    isFused: u => C.isFused(u),
    shouldPromptSwoop: (u, b) => C.shouldPrompt(u, b),
    openSwoop: (s, u, b) => C.open(s, u, b),
    resolveSwoop: (s, u, target) => C.resolve(s, u, s.battle, target),
    skipSwoop: (s, b) => C.skip(s, b),
    clearSwoop: b => C.clear(b),
    swoopTargets: (s, b) => C.targets(s, b),
  };
})();
