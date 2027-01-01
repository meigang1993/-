// 686 埃米尔三技能共用底座（316 安全拆分纪律：同 bundle 先于技能模块装配）。
// 只做「找埃米尔 / 技能判据 / 可见手牌 / 红色牌 / 战报 / 摸牌 / 快乐复合伤害」
// 等口径，不改任何既有技能链；三个技能模块统一从这里取判据，保证同源。
window.EmilCore = (() => {
  const D = () => window.GameDataEmil;
  const skillsOf = unit => window.UICommon?.skillsOf?.(unit) || unit?.skills || [];
  const has = (unit, name) => skillsOf(unit).some(s => s?.name === name);
  const units = b => (b?.allies || []).concat(b?.enemies || []);
  const byUid = (b, uid) => units(b).find(u => u.uid === uid);
  const emilOf = b => (b?.allies || []).find(u =>
    (u.ref === "emil" || u.id === "emil") && u.hp > 0 && has(u, "命运邪眼"));
  const anyEmil = b => (b?.allies || []).find(u =>
    (u.ref === "emil" || u.id === "emil") && u.hp > 0);
  // 740：状态牌带虚无属性、不能打出，也就不能作为命运邪眼的改判牌。
  // 与 ui-hand-view 的 fateEyePickable / disabled 同源；只影响命运邪眼链
  // 与触手陷阱代价校验，不碰其它模块的手牌可见口径。
  const visible = u => (u?.hand || []).filter(c => !c?._pendingDraw
    && !window.BattleStatusCardRegistry?.isStatus?.(c));
  const red = c => ["♥", "♦"].includes(c?.suit);
  const record = (state, text) => window.BattleLog?.add?.(state, text);
  const line = (state, unit, name) => window.BattleLines?.skill?.(state, unit, name);
  const draw = (state, unit, n) => window.BattleSystem?.draw?.(unit, n, state.battle);
  // 675 快乐属性伤害单一真相源：magicDamage + pleasure + skipDamageModify，
  // 逐目标经 TenriPakikiCore.pleasureAmount 判「敏感」翻倍。
  const pleasureAmount = (state, target, base) =>
    window.TenriPakikiCore?.pleasureAmount?.(state, target, base) ?? base;
  const composite = unit => Math.max(0, (unit?.stats?.attack || 0) + (unit?.tempAttack || 0))
    + Math.max(0, (unit?.stats?.magic || 0) + (unit?.tempMagic || 0));
  const payload = () => ({ name: "触手爱抚", type: "skill", emilCaress: true,
    magicDamage: true, damageTypes: ["pleasure"], skipCriticalFx: true,
    ignoreResponse: true, skipDamageModify: true });
  return { D, skillsOf, has, units, byUid, emilOf, anyEmil, visible, red,
    record, line, draw, pleasureAmount, composite, payload };
})();
