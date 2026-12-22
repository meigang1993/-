// 604 断续复查护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noPerHitPaid: ["A1", "B1", "B2", "B3"],
  noInheritFlags: ["A2", "B1", "B2"],
  noDamageActionFlags: ["A2", "B1", "B2"],
  noPaidCleanup: ["A1"],
  noAllowKillCall: ["A1"],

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
  noNotice604: ["A5"],
  noMemory604: ["A5"],
  noCatalog: ["A5"],
  noCounts872: ["A5"],
  noChecklist: ["A5"],
  noVersion: ["A5"],
  noDiary604: ["A5"],
  noEnglish604: ["A5"],
  noA6History: ["A6"],
  no595Guard: ["A3", "A6"],
  no595A3: ["A3"],
};
const injects = {
  noPerHitPaid: f => { f.gerda = f.gerda.replace(
    "const paid = card._gerdaRunPaid ||= {};",
    "const root = card?._entitySourceCard || card;\n    const paid = root._gerdaRunPaid ||= {};"); },
  noPaidCleanup: f => { f.cleanup = f.cleanup.replace('"_gerdaRunPaid"', '"_gerdaRunPaidX"'); },
  noAllowKillCall: f => { f.damageResolution = f.damageResolution.replace(
    "window.GerdaSkills?.allowKill?.(state, actor, target, card) === false", "false === false"); },
  noInheritFlags: f => { f.queue = f.queue.replace(
    "card: { ...card, ...(battle.einPlayFlags || {}) }",
    "card: { ...card, _entitySourceCard: null, ...(battle.einPlayFlags || {}) }"); },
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
  noNotice604: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noMemory604: f => { f.agents = f.agents.replace("604 暴虐 / 魔天剑制", "604X 复查"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-604-gerda-ein-continuation.js",',
    '"check-604X.js",'); },
  noCounts872: f => { f.audit475 = f.audit475.replace("C.tests.length === 922",
    "C.tests.length === 001"); },
  noChecklist: f => { f.g497 = f.g497.split("㈯").join("ZZZ"); },
  noVersion: f => { f.pkg = f.pkg.replace(/"version": "26\.0915\.\d+"/, '"version": "26.0915.001"'); },
  noDiary604: f => { f.diary = f.diary.replace("## §604", "## 已撤销"); },
  noEnglish604: f => { f.english = f.english.replace("604 canonical", "604X canonical"); },
  noA6History: f => { f.g603 = f.g603.replace("B1 VM 真实群体杀拷贝链对照", "B1X VM 对照"); },
  no595Guard: f => { f.g595 = f.g595.replace("B1 VM 断续锚点全链", "B1X VM 断续锚点"); },
  no595A3: f => { f.g595 = f.g595.replace("595 艾恩链断续复查护栏", "595X 断续护栏"); },
};
module.exports = injects;
module.exports.expected = expected;
