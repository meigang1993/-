// 629 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
  noReviveSource: ["A1", "A4"], noSameName: ["A1"],
  noUnifiedHeal: ["A1"], noSpecials: ["A1"],
  noRisaReset: ["A1"], noFlowerGuard: ["A1", "A2"],
  noAiGuard: ["A2"], noBlockedGuard: ["A2"], noTargetGuard: ["A2"],
  noNotice: ["A3", "A6"], noLive: ["A3"],
  noCatalog: ["A3"], noAudit: ["A3"], noVersion: ["A3"],
  noAgents: ["A3"], noDiary: ["A3"], noEnglish: ["A3"],
  no628Chain: ["A5"], noSplitHard: ["A6"], noNoticeClean: ["A3", "A6"],
};
const injects = {
  noReviveSource: f => { f.skills = f.skills
    .split("function canReviveWithElixir(unit)").join("function canReviveWithElixirX(unit)")
    .split("canReviveWithElixir };").join("canReviveWithElixirX };"); },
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
  noNotice: f => { f.recent = f.recent
    .split("window.UpdateNoticeRecent = [{ title:").join("window.UpdateNoticeRecent = [{ headline:"); },
  noLive: f => { f.live = f.live.split('ck("C7').join('ckX("C7'); },
  noCatalog: f => { f.catalog = f.catalog
    .split('"check-629-mavica-recheck.js",').join('"check-629X.js",'); },
  noAudit: f => { f.audit475 = f.audit475.replace(/C\.tests\.length === \d+/, "C.tests.length === 1"); },
  noVersion: f => { f.html = f.html.replace(/20260915-\d+/, "20260915-1"); },
  noAgents: f => { f.agents = f.agents.split("629 再次复查玛薇卡").join("629X 复查"); },
  noDiary: f => { f.diary = f.diary.split("## §629").join("## 629X"); },
  noEnglish: f => { f.english = f.english.split("629 canon").join("629X canon"); },
  no628Chain: f => { f.g628 = f.g628.split("628 四项复查护栏").join("628X 四项复查护栏"); },
  noSplitHard: f => { f.lineCount = f.lineCount.split("const HARD = 189;").join("const HARD = 199;"); },
  noNoticeClean: f => { f.recent = f.recent
    .replace('"] }];\n', '", "【450 鬼舞辻无零】历史条目" }, { title: "2026年12月7日 · 今日更新", items: [] }];\n'); },
};
module.exports = injects;
module.exports.expected = expected;
