// 606 破灭者贝丝妲护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  noBossData: ["A1"],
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
  noPlayability: ["A6"],
  noIntro: ["A6"],
  no399: ["A7"],
  noCatalog: ["A7"],
  noNotice: ["A8"],
  noAgents: ["A8"],
  noDiary: ["A8"],
  noEnglish: ["A8"],
  noRaidReady: ["A6"], noRaidShield: ["A6"], noStrictLive: ["A7"],
  // 606 第二轮：三条旁路 / 护甲吸收诅咒 / 反噬落位挂点 / 第二轮实机。
  noBypassShare: ["A6"], noBypassManual: ["A6"], noBypassPrepare: ["A6"],
  noCurseBlockLoss: ["A6"], noCurseBlockJudge: ["A6"], noBacklashLanded: ["A6"],
  noSecondLive: ["A7"],
  noIntentFreeText: ["A6"], noRaidIntentSpend: ["A6"], noRaidIntentJudge: ["A6"],
  noNoticeIntentFree: ["A6"], noThirdLive: ["A7"],
  noBacklashOwner: ["A6"], noAbyssPerVictim: ["A6"], noMilkTimeStop: ["A6"],
  noIceTimeStop: ["A6"], noHeroicLive: ["A7"],
  noCurseBadge: ["A6"], revertDodgeSkipHook: ["A6"], noFifthLive: ["A7"],
};
const injects = {
  noBossData: f => { f.boss = f.boss.replace('id: "breaker_besta"', 'id: "breaker_besta_x"'); },
  noBossPush: f => { f.boss = f.boss.replace(
    "(window.GameDataDemonCastleBoss ||= []).push(boss);", "// no push"); },
  noCards: f => { f.cards = f.cards.replace('name: "暗杀", price: 4000', 'name: "暗杀X", price: 4000'); },
  noRelics: f => { f.relics = f.relics.replace('"妈妈镰刀":', '"妈妈镰刀X":'); },
  noBossGroup: f => { f.boss = f.boss.replace(
    'window.GameDataDemonCastleBestaGroup = Object.freeze(["breaker_besta"]);', "// no group"); },
  noArt: f => { f.art = f.art.replace(
    '"暗杀": "./assets/generated/cards/card-art-dark-assassination.221b7ab3.webp",', ""); },
  noBudget: f => { f.budget = f.budget.replace(
    '"assets/new-bgm/breaker-besta.b79ed5e5.ogg":', '"assets/new-bgm/breaker-besta-x.ogg":'); },
  noManifest: f => { f.manifest = f.manifest.replace(
    '"demon-castle-besta-card-effects.js",', '"demon-castle-besta-card-effects-x.js",'); },
  noGlobals: f => { f.globals = f.globals.replace('"DemonCastleBestaAI",', '"DemonCastleBestaAIX",'); },
  noDungeon: f => { f.dungeon = f.dungeon.replace(
    "breaker_besta: window.GameDataDemonCastleBestaGroup,", "// no bounty group"); },
  noHooks: f => { f.hooks = f.hooks.replace(
    "if (window.DemonCastleBestaSkills?.handleSkillCard?.(\n      state, actor, target, card, api)) return true;", "// no hook"); },
  noPlayability: f => { f.playability = f.playability.replace(
    "|| card?.type === \"slash\" && !!actor?.iceHaNoIntent);", "false);"); },
  noIntro: f => { f.intro = f.intro.replace(
    "window.DemonCastleBestaSkills.lokarIntro(bestaBoss, lokar)", "[]"); },
  no399: f => { f.style399 = f.style399.replace(
    "dataFiles.length === 43 && skills.length === 201", "dataFiles.length === 40 && skills.length === 198"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"check-606-besta-lord.js",', '"check-606X.js",'); },
  noNotice: f => { f.notice = f.notice.replace("【606 破灭者贝丝妲】", "【606X】"); },
  // 611：610 推送回执等历史条目也含「606 破灭者贝丝妲」，单处替换不再能打红
  // A8，改为全量替换，保持「记忆漏写即精准打红」的反向覆盖力。
  noAgents: f => { f.agents = f.agents.split("606 破灭者贝丝妲").join("606X"); },
  noDiary: f => { f.diary = f.diary.replace("## §606", "## 已撤销"); },
  noEnglish: f => { f.english = f.english.replace("606 canonical", "606X canonical"); },
  // 606 严格复查：删掉任一防空转纪律即精准打红。
  noRaidReady: f => { f.once = f.once.replace(
    "window.DemonCastleBestaSkills?.raidReady\n      ? !window.DemonCastleBestaSkills.raidReady(actor)\n      : (actor.shadowRaidUses || 0) >= (actor.shadowRaidLimit ?? 0)",
    "(actor.shadowRaidUses || 0) >= (actor.shadowRaidLimit ?? 0)"); },
  noRaidShield: f => { f.battleAI = f.battleAI.replace(
    " && !bestaRaid(normalSkill)", ""); },
  noStrictLive: f => { f.catalog = f.catalog.replace(
    '"test-606-strict-audit-live.js",', '"test-606-strict-audit-liveX.js",'); },
  noBypassShare: f => { f.shareFlow = f.shareFlow.replace(
    "window.DemonCastleBestaSkills?.playPhaseStart?.(state, unit);", "// no besta phase start"); },
  noBypassManual: f => { f.manualContinuation = f.manualContinuation.replace(
    "window.DemonCastleBestaSkills?.playPhaseStart?.(state, unit);", "// no besta phase start"); },
  noBypassPrepare: f => { f.preparePrompts = f.preparePrompts.replace(
    "window.DemonCastleBestaSkills?.playPhaseStart?.(state, unit);", "// no besta phase start"); },
  noCurseBlockLoss: f => { f.damageHooks = f.damageHooks.replace(
    "state, actor, target, card, hpLoss, damage, cardUser, null, blockLoss);",
    "state, actor, target, card, hpLoss, damage, cardUser);"); },
  noCurseBlockJudge: f => { f.skills = f.skills.replace(
    "if (!(hpLoss > 0 || blockLoss > 0) || card?._extraSlashResolution) return;",
    "if (!(hpLoss > 0) || card?._extraSlashResolution) return;"); },
  noBacklashLanded: f => { f.cardMotion = f.cardMotion.replace(
    "window.DemonCastleBestaSkills?.afterCardsLanded?.(event);", "// no besta backlash"); },
  noSecondLive: f => { f.catalog = f.catalog.replace(
    '"test-606-second-audit-live.js",', '"test-606-second-audit-liveX.js",'); },
  // 609：任一「消耗 1 点淫气」残留或新实机漏登即精准打红。
  noIntentFreeText: f => { f.boss = f.boss.replace(
    "不消耗淫气，可以使用闪抵消。", "需要消耗1点淫气，可以使用闪抵消。"); },
  noRaidIntentSpend: f => { f.effects = f.effects.replace(
    "// 609 用户稿校正：本技能不消耗淫气；既不扣 intent 也不触发消耗淫气钩子",
    "actor.intent = Math.max(0, (actor.intent || 0) - 1); // 回退扣费"); },
  noRaidIntentJudge: f => { f.skills = f.skills.replace(
    "return (actor.shadowRaidUses || 0) < limit && visible(actor).some(black);",
    "return (actor.shadowRaidUses || 0) < limit && (actor.intent || 0) > 0 && visible(actor).some(black);"); },
  noNoticeIntentFree: f => { f.notice = f.notice.replace(
    "弃置一张黑色牌后弃置有手牌的敌方目标两张牌、可以使用闪抵消（不消耗淫气）",
    "弃置一张黑色牌并消耗1点淫气后弃置有手牌的敌方目标两张牌、可以使用闪抵消"); },
  noThirdLive: f => { f.catalog = f.catalog.replace(
    '"test-606-no-intent-audit-live.js",', '"test-606-no-intent-audit-liveX.js",'); },
  // 610：三处真 BUG 修复任一回退，或英雄级实机漏登，均精准打红。
  noBacklashOwner: f => { f.skills = f.skills.replace(
    "if (!isBesta(unit) || stopped(unit) || visible(unit).length <= 13) return false;",
    "if (stopped(unit) || visible(unit).length <= 13) return false;"); },
  noAbyssPerVictim: f => { f.skills = f.skills.replace(
    "if (done.uids[key]) return;", "if (b.bestaAbyssDone === key) return;"); },
  noMilkTimeStop: f => { f.effects = f.effects.replace(
    "if (S.stopped(actor) || actor.usedMotherMilk", "if (actor.usedMotherMilk"); },
  noIceTimeStop: f => { f.effects = f.effects.replace(
    "if (S.stopped(actor)) return false;", "// no ice time-stop guard"); },
  noHeroicLive: f => { f.catalog = f.catalog.replace(
    '"test-606-heroic-besta-live.js",', '"test-606-heroic-besta-liveX.js",'); },
  // 611：两处真 BUG 修复任一回退、或第五轮实机漏登，均精准打红。
  noCurseBadge: f => { f.uiStatus = f.uiStatus.replace(
    'status-icon curse-mark', 'status-icon NO-CURSE-MARK'); },
  // 612：撤销误判修复后用「挂回 611 的 skipAfterHandLost」做反向留证，
  // 误判口径一旦回潮即 A6 精准打红。
  revertDodgeSkipHook: f => { f.effects = f.effects.replace(
    '{ showDiscard: true }', '{ showDiscard: true, skipAfterHandLost: true }'); },
  noFifthLive: f => { f.catalog = f.catalog.replace(
    '"test-611-fifth-audit-live.js",', '"test-611-fifth-audit-liveX.js",'); },
};
module.exports = injects;
module.exports.expected = expected;
