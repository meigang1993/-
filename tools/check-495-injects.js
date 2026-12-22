// 495/496 移动原牌护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 对 f.src（guest-aileng-skills.js 源码）的替换会真实进入 VM 执行，属行为级反向验证。
const expected = {
  noAgents495: ["A1"], noDiary495: ["A1"], noEnglish495: ["A1"], noNotice495: ["A1"],
  noSourceAnchor: ["A2"], noCatalog495: ["A3"], noCounts794: ["A3"], noNotice150: ["A3"],
  noShareCard: ["B1", "B2", "B3", "B4", "B6", "B9"], noPileScope: ["B1", "B2", "B4", "B6"],
  noOriginGuard: ["B2", "B6"], noMoveSplice: ["B4", "B5", "B9"], noNeverDuplicate: ["A2", "B7"],
  noRepeatExclude: ["B8"], noDeckScope: ["B9"],
};
const injects = {
  noAgents495: f => { f.agents = f.agents.replace("- **495 转换手牌归属继承", "- **495X 转换手牌归属继承"); },
  noDiary495: f => { f.diary = f.diary.replace("## §495", "## §497"); },
  noEnglish495: f => { f.english = f.english.replace(
    "495 converted-hand loan (canonical)", "495X converted-hand loan"); },
  noNotice495: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noSourceAnchor: f => { f.src = f.src.replace("只移动、绝不复制", "找不到时按模板复制一份"); },
  noCatalog495: f => { f.catalog = f.catalog.replace(
    '"check-495-aileng-converted-loan.js",', '"check-495-aileng-converted-loanX.js",'); },
  noCounts794: f => { f.audit475 = f.audit475.replace("C.tests.length === 922", "C.tests.length === 791"); },
  noNotice150: f => { f.notice += "\n// extra line to break 6"; },
  noShareCard: f => { f.src = f.src.replace(
    "    const shareCard = source && source !== card && !!card.convertedFrom && !card.virtual\n      && pileOf(state.battle, source) ? source : card;",
    "    const shareCard = card;"); },
  noPileScope: f => { f.src = f.src.replace(
    "    for (const unit of (battle?.allies || []).concat(battle?.enemies || [])) {",
    "    for (const unit of (battle?.allies || []).slice(0, 1)) {"); },
  noOriginGuard: f => { f.src = f.src.replace(
    "    if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = actor.uid;",
    "    if (!card.stolenFromUid) card.stolenFromUid = actor.uid;"); },
  noMoveSplice: f => { f.src = f.src.replace(
    "    pile.splice(pile.indexOf(card), 1);\n", ""); },
  noRepeatExclude: f => { f.src = f.src.replace(" || card?._repeat", ""); },
  noDeckScope: f => { f.src = f.src.replace(
    "[unit?.hand, unit?.discard, unit?.consumed, unit?.deck]",
    "[unit?.hand, unit?.discard, unit?.consumed]"); },
  noNeverDuplicate: f => { f.src = f.src.replace(
    `    if (!pile || !card?.name) {
      battle.ailengDrillPicker = null; battle.locked = false;
      window.BattleLog.add(state, \`\${actor.name} 的战斗演练未能交出\${card?.name || "卡牌"}：该牌已不在牌堆。\`);
      return true;
    }`,
    `    if (!pile || !card?.name) {
      receiver.hand.push(window.CardUtils.copyPlayable(card));
      battle.ailengDrillPicker = null; battle.locked = false;
      return true;
    }`); },
};
module.exports = injects;
module.exports.expected = expected;
