// 604 断续复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noDamageActionFlags: ["A2", "B1", "B2"],
noPaidCleanup: ["A1"],
noDinAnchor: ["A2", "B1", "B2"],
noDodgeResumeInherit: ["A2", "B1", "B2"],
noHitResumeCopy: ["A2"],
noHitResumeGroupCopy: ["A2"],
noSweepAnchor: ["A2"],
noSweepHitCopy: ["A2"],
noEinPlayFlags: ["A3"],
noResumeEntry: ["A3"],
noLive604: ["A4"],
noLiveCount: ["A4"],
no595A3: ["A3"],
};
const injects = {
  noPaidCleanup: f => { f.cleanup = f.cleanup.replace('"_gerdaRunPaid"', '"_gerdaRunPaidX"'); },
  noDamageActionFlags: f => { f.queue = f.queue.replace(
    "{ ...card, ...(battle.einPlayFlags || {}) }));",
    "{ ...card, _entitySourceCard: null, ...(battle.einPlayFlags || {}) }));"); },
  noDinAnchor: f => { f.queue = f.queue.replace(
    "card: { ...groupCard },", "card: { ...groupCard, _entitySourceCard: null },"); },
  noDodgeResumeInherit: f => { f.dodgeResume = f.dodgeResume.replace(
    "battle.manualDodgeResume = { ...pending, card: { ...pending.card, ...playFlags } };",
    "battle.manualDodgeResume = { ...pending, card: { ...pending.card, _entitySourceCard: null, ...playFlags } };"); },
  noHitResumeCopy: f => { f.hitResume = f.hitResume.replace(
    "const hitCard = { ...pending.card };", "const hitCard = pending.card;"); },
  noHitResumeGroupCopy: f => { f.hitResume = f.hitResume.replace(
    "const hitCard = { ...targetCard };", "const hitCard = targetCard;"); },
  noSweepAnchor: f => { f.specials = f.specials.replace(
    "aoeLineShown: true, _entitySourceCard: card },", "aoeLineShown: true, _entitySourceCard: null },"); },
  noSweepHitCopy: f => { f.specials = f.specials.replace(
    "const hitCard = { ...targetCard };", "const hitCard = targetCard;"); },
  noEinPlayFlags: f => { f.flow = f.flow.replace(
    "delete state.battle.einPlayFlags;", "// no delete"); },
  noResumeEntry: f => { f.resumeEntry = f.resumeEntry.replace(
    "window.BattleReactionQueue?.flush?.(state, combat.damage)", "// no flush"); },
  noLive604: f => { f.live604 = f.live604.replace(
    "604 暴虐 / 魔天剑制 × 萌虎跑跑断续复查实机", "604X 断续实机"); },
  noLiveCount: f => { f.live604 = f.live604.replace('ck("B9 全程零 JS 错误"',
    'ckX("B9 全程零 JS 错误"'); },
  no595A3: f => { f.g595 = f.g595.replace("595 艾恩链断续复查护栏", "595X 断续护栏"); },
};
module.exports = injects;
module.exports.expected = expected;
