// 630 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
  noHurtSource: ["A1", "A2"], noHurtExport: ["A1", "A2"],
  noAiUse: ["A1"], oldInline: ["A1"],
  noDataText: ["A1"], noRelicText: ["A1"], noChainComment: ["A1"],
  noNotice: ["A3", "A5"], noCatalog: ["A3"], noAudit: ["A3"], noVersion: ["A3"],
  noAgents: ["A3"], noDiary: ["A3"], noEnglish: ["A3"], noLive: ["A3"],
  noShield: ["A1", "A4"], no629Chain: ["A4"],
  noCleanUse: ["A1", "A2"], noTeamSide: ["A2"],
  noSplitHard: ["A5"], noNoticeClean: ["A3", "A5"],
};
const injects = {
  noHurtSource: f => { f.skills = f.skills
    .split("function hasHurtAlly(state, actor)").join("function hasHurtAllyX(state, actor)"); },
  noHurtExport: f => { f.skills = f.skills
    .split("milkPair, hasHurtAlly, canReviveWithElixir };")
    .join("milkPair, canReviveWithElixir };"); },
  noAiUse: f => { f.ai = f.ai
    .split("S()?.hasHurtAlly?.(s, actor)").join("true"); },
  oldInline: f => { f.ai = f.ai
    .split("&& S()?.hasHurtAlly?.(s, actor))")
    .join("&& (s.battle?.enemies || []).some(u => u.hp > 0 && u.hp < (u.maxHp || u.stats?.maxHp || 0)))"); },
  noDataText: f => { f.data = f.data
    .split("只有我方任意角色不满血才弃两张同花色牌为全队恢复")
    .join("优先弃两张同花色牌为全队恢复"); },
  noRelicText: f => { f.relics = f.relics
    .split('"只有我方任意角色不满血时才弃两张同花色牌为全队恢复。"')
    .join('"弃两张同花色牌为全队恢复，有不满血队友时优先发动。"'); },
  noChainComment: f => { f.battleAI = f.battleAI
    .split("630：母乳全权归专属 AI").join("母乳全权归专属 AI"); },
  noNotice: f => { f.recent = f.recent
    .split("window.UpdateNoticeRecent = [{ title:").join("window.UpdateNoticeRecent = [{ headline:"); },
  noCatalog: f => { f.catalog = f.catalog
    .split('"check-630-mavica-ai-milk.js",').join('"check-630X.js",'); },
  noAudit: f => { f.audit475 = f.audit475.replace(/C\.tests\.length === \d+/, "C.tests.length === 1"); },
  noVersion: f => { f.html = f.html.replace(/20260915-\d+/, "20260915-1"); },
  noAgents: f => { f.agents = f.agents.split("630 调整玛薇卡AI").join("630X 调整玛薇卡AI"); },
  noDiary: f => { f.diary = f.diary.split("## §630").join("## 630X"); },
  noEnglish: f => { f.english = f.english.split("630 canon").join("630X canon"); },
  noLive: f => { f.live = f.live.split('ck("C4').join('ckX("C4'); },
  noShield: f => { f.battleAI = f.battleAI
    .split("&& !mavicaMilk(relicSkill) && !window.DemonCastleKasimCommon?.activeSkill?.(actor, relicSkill?.card)")
    .join(")"); },
  no629Chain: f => { f.g629 = f.g629.split("629 再次复查玛薇卡护栏").join("629X 再次复查护栏"); },
  noSplitHard: f => { f.lineCount = f.lineCount.split("const HARD = 189;").join("const HARD = 199;"); },
  noCleanUse: f => { f.skills = f.skills
    .split("h.hp(u) > 0 && h.hp(u) < h.maxHp(u)")
    .join("u.hp > 0 && u.hp < (u.maxHp || u.stats?.maxHp || 0)"); },
  noTeamSide: f => { f.skills = f.skills
    .split("const team = actor.side === \"enemy\" ? b.enemies : b.allies;")
    .join("const team = b.allies;"); },
  noNoticeClean: f => { f.recent = f.recent
    .replace('"] }];\n', '", "【450 鬼舞辻无零】历史条目" }, { title: "2026年12月7日 · 今日更新", items: [] }];\n'); },
};
module.exports = injects;
module.exports.expected = expected;
