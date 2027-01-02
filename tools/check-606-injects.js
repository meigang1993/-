// 606 破灭者贝丝妲护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
noBossPush: ["A5"],
noCards: ["A2"],
noRelics: ["A2"],
noBossGroup: ["A5"],
noArt: ["A3"],
noBudget: ["A3"],
noManifest: ["A4"],
noGlobals: ["A4"],
noDungeon: ["A5"],
noHooks: ["A6"],
noIntro: ["A6"],
noRaidReady: ["A6"], noRaidShield: ["A6"],
// 606 第二轮：三条旁路 / 护甲吸收诅咒 / 反噬落位挂点 / 第二轮实机。
noBypassShare: ["A6"], noBypassManual: ["A6"], noBypassPrepare: ["A6"],
noCurseBlockJudge: ["A6"], noBacklashLanded: ["A6"],
noIntentFreeText: ["A6"], noRaidIntentSpend: ["A6"], noRaidIntentJudge: ["A6"],
noBacklashOwner: ["A6"], noAbyssPerVictim: ["A6"], noMilkTimeStop: ["A6"],
noIceTimeStop: ["A6"],
noCurseBadge: ["A6"], revertDodgeSkipHook: ["A6"],
};
const injects = {
  noBossPush: f => { f.boss = f.boss.replace(
    "(window.GameDataDemonCastleBoss ||= []).push(boss);", "// no push"); },
  noCards: f => { f.cards = f.cards.replace('name: "暗杀", price: 4000', 'name: "暗杀X", price: 4000'); },
  noRelics: f => { f.relics = f.relics.replace('"妈妈镰刀":', '"妈妈镰刀X":'); },
  noBossGroup: f => { f.boss = f.boss.replace(
    'window.GameDataDemonCastleBestaGroup = Object.freeze(["breaker_besta"]);', "// no group"); },
  noArt: f => { f.art = f.art.replace(
    '"暗杀": "./assets/generated/cards/card-art-dark-assassination.221b7ab3.webp",', ""); },
  noBudget: f => { f.budget = f.budget.replace(
    '"assets/new-bgm/breaker-besta.b5babe64.ogg":', '"assets/new-bgm/breaker-besta-x.ogg":'); },
  noManifest: f => { f.manifest = f.manifest.replace(
    '"demon-castle-besta-card-effects.js",', '"demon-castle-besta-card-effects-x.js",'); },
  noGlobals: f => { f.globals = f.globals.replace('"DemonCastleBestaAI",', '"DemonCastleBestaAIX",'); },
  noDungeon: f => { f.dungeon = f.dungeon.replace(
    "breaker_besta: window.GameDataDemonCastleBestaGroup,", "// no bounty group"); },
  noHooks: f => { f.hooks = f.hooks.replace(
    "if (window.DemonCastleBestaSkills?.handleSkillCard?.(\n      state, actor, target, card, api)) return true;", "// no hook"); },
  noIntro: f => { f.intro = f.intro.replace(
    "window.DemonCastleBestaSkills.lokarIntro(bestaBoss, lokar)", "[]"); },
  noRaidReady: f => { f.once = f.once.replace(
    "window.DemonCastleBestaSkills?.raidReady\n      ? !window.DemonCastleBestaSkills.raidReady(actor)\n      : (actor.shadowRaidUses || 0) >= (actor.shadowRaidLimit ?? 0)",
    "(actor.shadowRaidUses || 0) >= (actor.shadowRaidLimit ?? 0)"); },
  noRaidShield: f => { f.battleAI = f.battleAI.replace(
    " && !bestaRaid(normalSkill)", ""); },
  noBypassShare: f => { f.shareFlow = f.shareFlow.replace(
    "window.DemonCastleBestaSkills?.playPhaseStart?.(state, unit);", "// no besta phase start"); },
  noBypassManual: f => { f.manualContinuation = f.manualContinuation.replace(
    "window.DemonCastleBestaSkills?.playPhaseStart?.(state, unit);", "// no besta phase start"); },
  noBypassPrepare: f => { f.preparePrompts = f.preparePrompts.replace(
    "window.DemonCastleBestaSkills?.playPhaseStart?.(state, unit);", "// no besta phase start"); },
  noCurseBlockJudge: f => { f.skills = f.skills.replace(
    "if (!(hpLoss > 0 || blockLoss > 0) || card?._extraSlashResolution) return;",
    "if (!(hpLoss > 0) || card?._extraSlashResolution) return;"); },
  noBacklashLanded: f => { f.cardMotion = f.cardMotion.replace(
    "window.DemonCastleBestaSkills?.afterCardsLanded?.(event);", "// no besta backlash"); },
  noIntentFreeText: f => { f.boss = f.boss.replace(
    "noIntentCost: true", "noIntentCost: false"); },
  noRaidIntentSpend: f => { f.effects = f.effects.replace(
    "// 609 用户稿校正：本技能不消耗淫气；既不扣 intent 也不触发消耗淫气钩子",
    "actor.intent = Math.max(0, (actor.intent || 0) - 1); // 回退扣费"); },
  noRaidIntentJudge: f => { f.skills = f.skills.replace(
    "return visible(actor).some(black);",
    "return (actor.intent || 0) > 0 && visible(actor).some(black);"); },
  noBacklashOwner: f => { f.skills = f.skills.replace(
    "if (!isBesta(unit) || stopped(unit) || visible(unit).length <= 13) return false;",
    "if (stopped(unit) || visible(unit).length <= 13) return false;"); },
  noAbyssPerVictim: f => { f.skills = f.skills.replace(
    "if (done.uids[key]) return;", "if (b.bestaAbyssDone === key) return;"); },
  noMilkTimeStop: f => { f.effects = f.effects.replace(
    "if (S.stopped(actor) || actor.usedMotherMilk", "if (actor.usedMotherMilk"); },
  noIceTimeStop: f => { f.effects = f.effects.replace(
    "if (S.stopped(actor)) return false;", "// no ice time-stop guard"); },
  noCurseBadge: f => { f.uiStatus = f.uiStatus.replace(
    'status-icon curse-mark', 'status-icon NO-CURSE-MARK'); },
  // 612：撤销误判修复后用「挂回 611 的 skipAfterHandLost」做反向留证，
  // 误判口径一旦回潮即 A6 精准打红。
  revertDodgeSkipHook: f => { f.effects = f.effects.replace(
    '{ showDiscard: true }', '{ showDiscard: true, skipAfterHandLost: true }'); },
};
module.exports = injects;
module.exports.expected = expected;
