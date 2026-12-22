// 496 交牌类技能审计护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 对 f.sources 的替换真实进入全库扫描，属行为级反向验证。
const expected = {
  noAgents496: ["A1"], noDiary496: ["A1"], noEnglish496: ["A1"], noNotice496: ["A1"],
  noShareCopy: ["A2"], noGuardUpgrade: ["A3"], noTempVoid: ["A4"],
  noCatalog496: ["A5"], noCounts794: ["A5"], noNotice150: ["A5"],
  noNewPushSite: ["A2"], noNewNakedGuard: ["A3"], noChecklistDocs: ["B1"],
  noConvertAsAnchor: ["B3"], noNewConvertAs: ["B3"], noDeckScope: ["B3"],
};
const injects = {
  noAgents496: f => { f.agents = f.agents.replace("- **496 交牌类技能", "- **496X 交牌类技能"); },
  noDiary496: f => { f.diary = f.diary.replace("## §496", "## §497"); },
  noEnglish496: f => { f.english = f.english.replace(
    "496 share-original audit (canonical)", "496X share audit"); },
  noNotice496: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noShareCopy: f => { const s = f.sources["ace-skills.js"];
    f.sources["ace-skills.js"] = s.replace("      target.hand.push(card);",
      "      target.hand.push(window.CardUtils.copyPlayable(card));"); },
  noGuardUpgrade: f => { const s = f.sources["ace-skills.js"];
    f.sources["ace-skills.js"] = s.replace(
      "if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = actor.uid;",
      "if (!card.stolenFromUid) card.stolenFromUid = actor.uid;"); },
  noTempVoid: f => { const s = f.sources["wendy-skills.js"];
    f.sources["wendy-skills.js"] = s.replace("temporary: true, void: true,", "temporary: true,"); },
  noCatalog496: f => { f.catalog = f.catalog.replace(
    '"check-496-share-audit.js",', '"check-496-share-auditX.js",'); },
  noCounts794: f => { f.audit475 = f.audit475.replace("C.tests.length === 928", "C.tests.length === 791"); },
  noNotice150: f => { f.notice += "\n// extra line to break 6"; },
  // 模拟"未来新增技能"：新文件含 hand.push 但未登记 PUSH_REGISTRY
  noNewPushSite: f => { f.sources["future-new-share-skill.js"] = "function give(){ target.hand.push(card); }"; },
  // 模拟"未来新增技能"：归属赋值漏 !originSide 守卫
  noNewNakedGuard: f => { f.sources["future-new-loan-skill.js"] = "if (!c.stolenFromUid) c.stolenFromUid = u.uid;"; },
  // 模拟"必检清单文档被删"
  noChecklistDocs: f => { f.agents = f.agents.replace(/497 必检清单/g, "497 清单X"); },
  noConvertAsAnchor: f => { const s = f.sources["tenri-pakiki-cards.js"];
    f.sources["tenri-pakiki-cards.js"] = s.replace("      _entitySourceCard: cost, _entityConversion: true,", "      _entityConversion: true,"); },
  // 模拟"未来新增技能"：新的 convertAs 入口漏写 _entitySourceCard
  noNewConvertAs: f => { f.sources["future-new-convert-skill.js"] =
    "const c = window.CardUtils.convertAs(\"新牌\", cost, { noIntentCost: true });"; },
  noDeckScope: f => { const s = f.sources["guest-aileng-skills.js"];
    f.sources["guest-aileng-skills.js"] = s.replace(
      "[unit?.hand, unit?.discard, unit?.consumed, unit?.deck]",
      "[unit?.hand, unit?.discard, unit?.consumed]"); },
};
module.exports = injects;
module.exports.expected = expected;
