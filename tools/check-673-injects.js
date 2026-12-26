// 673 三决斗牌拼杀收敛与支援补跑挂起修复护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noClashBreak: ["A1"], no99: ["A1"],
  noAutoLimit: ["A2"], noCanClash: ["A2"],
  noSnapshotClean: ["A3", "A4"], noSupportInstant: ["A3"], noFinishResume: ["A3"],
  noCatalog: ["A5"], noAudit475: ["A5"], noNotice: ["A5"],
};
const injects = {
  noClashBreak: f => { f.cardTactics = f.cardTactics.replace(
    "if (i < 0) break; const slash = holder.hand.splice(i, 1)[0];",
    "const slash = holder.hand[0];"); },
  no99: f => { f.demonEffects = f.demonEffects.replace(
    "while (rounds++ < 99)", "while (rounds++ < 99999)"); },
  noAutoLimit: f => { f.autoEnemy = f.autoEnemy.replace(
    "const ENEMY_AUTO_PLAY_LIMIT = 48;", "const ENEMY_AUTO_PLAY_LIMIT = 99999;"); },
  noCanClash: f => { f.tactics = f.tactics.replace(
    "const canClash = (ctx, u, card, old) => window.CardDuelSlash?.duelSlashNeed?.(card)",
    "const canClash = (ctx, u, card, old) => false"); },
  noSnapshotClean: f => { f.specials = f.specials.replace(
    "delete snapshot._supportHandoff;", "// deleted"); },
  noSupportInstant: f => { f.effects = f.effects.replace(
    "if (card.support) return run(() => window.TenriJaminSkills?.useSupport",
    "if (false) return run(() => window.TenriJaminSkills?.useSupport"); },
  // 同串在 resolveAilengDrill 也出现一次，必须锚定 finish 的下一行才算命中。
  noFinishResume: f => { f.share = f.share.replace(
    "await window.BattleSystem?.resumeInterruptedActions?.(actionState);\n    BattleSystem.checkEnd(actionState);",
    "// resume disabled\n    BattleSystem.checkEnd(actionState);"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-673-duel-clash-and-support-resume.js",', '"check-673X.js",'); },
  noAudit475: f => { f.audit475 = f.audit475.replace(
    "C.tests.length === " + require("./qa-test-catalog.js").tests.length,
    "C.tests.length === 990"); },
  noNotice: f => { f.notice = f.notice.replace("【新副本内容】", "【673X】"); },
};
module.exports = injects;
module.exports.expected = expected;
