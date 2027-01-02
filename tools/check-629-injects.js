// 629 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
noSameName: ["A1"],
noUnifiedHeal: ["A1"], noSpecials: ["A1"],
noRisaReset: ["A1"], noFlowerGuard: ["A1", "A2"],
noAiGuard: ["A2"], noBlockedGuard: ["A2"], noTargetGuard: ["A2"],
no628Chain: ["A5"],
};
const injects = {
  noSameName: f => { f.skills = f.skills
    .split("const same = (unit.hand || []).find(c => c && c.name === cost.name);")
    .join("const same = S.visible(unit).find(c => c.name === cost.name);"); },
  noUnifiedHeal: f => { f.effects = f.effects
    .split("function unifiedHeal(state, actor, unit, amount, api)")
    .join("function unifiedHealX(state, actor, unit, amount, api)")
    .split("unifiedHeal(state, actor, u, amount, api);")
    .join("unifiedHealX(state, actor, u, amount, api);"); },
  noSpecials: f => { f.combat = f.combat
    .split("{ ...deps, specials, damage, directDamage, useCard, selectedHand, moveHand,")
    .join("{ ...deps, damage, directDamage, useCard, selectedHand, moveHand,"); },
  noRisaReset: f => { f.effects = f.effects
    .split("delete target.risaRevivePending;").join("// no risa reset"); },
  noFlowerGuard: f => { f.effects = f.effects
    .split("if (!S.canReviveWithElixir?.(target)) return false;")
    .join("if (!(max > 0)) return false;")
    .split("function canReviveWithElixir(unit)").join("function canReviveWithElixirX(unit)"); },
  noAiGuard: f => { f.ai = f.ai
    .split("&& S()?.canReviveWithElixir?.(u));").join(");"); },
  noBlockedGuard: f => { f.playability = f.playability
    .split("&& window.DemonCastleMavicaSkills?.canReviveWithElixir?.(unit))) return true;")
    .join(")) return true;"); },
  noTargetGuard: f => { f.targeting = f.targeting
    .split("&& window.DemonCastleMavicaSkills?.canReviveWithElixir?.(u) !== false)))")
    .join("))"); },
  no628Chain: f => { f.g628 = f.g628.split("628 四项复查护栏").join("628X 四项复查护栏"); },
};
module.exports = injects;
module.exports.expected = expected;
