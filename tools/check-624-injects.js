// 624 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
  noWindSound: ["A1", "A7"], noWindAudio: ["A1"], noMagicFallback: ["A1", "A7"],
  noData: ["A2"], no623Chain: ["A2"], noSplitHard: ["A3"], noSplitDiscipline: ["A3"],
  noAgentsDiscipline: ["A3"], noDiaryDiscipline: ["A3"], noEnglishDiscipline: ["A3"],
  no616Fixture: ["A4"], noNotice: ["A5"], noCatalog: ["A5"], noAudit: ["A5"],
  noVersion: ["A5"], noLive: ["A6"], no623Guard: ["A8"],
};
const injects = {
  noWindSound: f => { f.fx = f.fx.split('const type = windHit ? "wind" : isMagicAttack(evt) ? "magic" : typesOf(evt)[0];').join('const type = isMagicAttack(evt) ? "magic" : typesOf(evt)[0];'); },
  noWindAudio: f => { f.audio = f.audio.split('else if (type === "wind") { noise(.26, .1, 2600);').join('else if (type === "windX") { noise(.26, .1, 2600);'); },
  noMagicFallback: f => { f.fx = f.fx.split('else if (type === "magic" && window.BattleAudio?.magicHit) window.BattleAudio.magicHit();').join('else if (type === "magicX" && window.BattleAudio?.magicHit) window.BattleAudio.magicHit();'); },
  noData: f => { f.data = f.data.split('削命毒花').join('X1')
    .split('飞叶快刀').join('X2').split('植物共体').join('X3'); },
  no623Chain: f => { f.skills = f.skills.split("function milkPair(actor) {").join("function milkPairX(actor) {"); },
  noSplitHard: f => { f.lineCount = f.lineCount.split("const HARD = 189;").join("const HARD = 199;"); },
  noSplitDiscipline: f => { f.agents = f.agents.split("禁止靠精简注释、合并空行、压缩字符串长度凑行数").join("允许精简注释、合并空行凑行数"); },
  noAgentsDiscipline: f => { f.agents = f.agents.split("624 重申：行数到达 190 就安全拆分不要压缩").join("624X 重申"); },
  noDiaryDiscipline: f => { f.diary = f.diary.split("行数到达 190 就安全拆分不要压缩").join("行数到达 199 再考虑"); },
  noEnglishDiscipline: f => { f.english = f.english.split("split at 190, never compress").join("split at 199, may compress"); },
  no616Fixture: f => { f.g616 = f.g616.split('&& !mavicaMilk(relicSkill)) return relicSkill;"').join(') return relicSkill;"'); },
  noNotice: f => { f.notice = f.notice.split("【624 玛薇卡终轮复查 / 风属性专属音效接线】").join("【624X 玛薇卡终轮复查】"); },
  noCatalog: f => { f.catalog = f.catalog.split('"check-624-mavica-final-recheck.js",').join('"check-624X.js",'); },
  noAudit: f => { f.audit475 = f.audit475.split("C.tests.length === 910").join("C.tests.length === 895"); },
  noVersion: f => { f.html = f.html.split("20260915-659").join("20260915-589"); },
  noLive: f => { f.live = f.live.split('ck("C2').join('ckX("C2'); },
  no623Guard: f => { f.catalog = f.catalog.split('"check-623-mavica-recheck.js",').join('"check-623X.js",'); },
};
module.exports = injects;
module.exports.expected = expected;
