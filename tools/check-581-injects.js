// 581 四项修复 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 模拟「修复被回退 / 后续新增技能漏补」让护栏精准打红。
const expected = {
  noGainCards: ["A1"], noPendingCards: ["A1"], noDrawGone: ["A1"],
  noOutMark: ["A2"], noInMark: ["A2"], noEmit: ["A2"],
  noDeleteMark: ["A3"], noFinishHitGuard: ["A3"], noFinishHitCall: ["A3"],
  noRunnerBranch: ["A4"], noFxModule: ["A4"], noManifest: ["A4"],
  noCssLink: ["A4"], noCssClass: ["A4"], noFxPush: ["A5"], noFxDedupe: ["A5"],
  noButtonFlex: ["A6"], noButtonWidth: ["A6"],
  noVersion: ["A7"], noNotice: ["A7", "A10"], noCatalog: ["A7"], noAudit475: ["A7"],
  noLive: ["A8"],
  noAgents581: ["A10"], noDiary581: ["A10"], noEnglish581: ["A10"], noNotice582: ["A7", "A10"],
  noDarkPowerModule: ["A5"],
  noGreyDisabled: ["A9"], noGhoulBreastReg: ["A9"], noArmyOrderSkip: ["A9"],
  noBoolSkip: ["A9"], noGhoulEquip: ["A9"], noGreyLive: ["A9"],
};
const injects = {
  noGainCards: f => { f.milk = f.milk.replace('type: "gainCards"', 'type: "draw"'); },
  noPendingCards: f => { f.milk = f.milk.replace("count: gained.length, cards: gained, stagger: 0", "count: 0, cards: [], stagger: 0"); },
  noDrawGone: f => { f.milk = f.milk.replace("syncIncomingHand", "无落位钩子"); },
  noOutMark: f => { f.preshi = f.preshi.replace("card._preshiDoubleOut = true;", 'line(state, actor, "女王威压造成伤害");'); },
  noInMark: f => { f.preshi = f.preshi.replace("card._preshiDoubleIn = true;", 'line(state, target, "女王威压受到伤害");'); },
  noEmit: f => { f.preshi = f.preshi.replace(/emitDamageLine/g, "emitCastRemoved"); },
  noDeleteMark: f => { f.resolution = f.resolution.replace("delete effectiveCard._preshiDoubleOut;", ""); },
  noFinishHitGuard: f => { f.resolution = f.resolution.replace("!result.dodged && (result.hpLoss || result.blockLoss)", "!!result"); },
  noFinishHitCall: f => { f.resolution = f.resolution.replace("return finishHit(getHitWithoutDodge()(", "return getHitWithoutDodge()("); },
  noRunnerBranch: f => { f.runner = f.runner.replace('event.type === "darkAttackFx"', 'event.type === "darkAttackFxRemoved"'); },
  noFxModule: f => { f.fx = f.fx.replace(/window\.BattleDarkAttackFX/g, "window.BattleDarkFXRemoved"); },
  noManifest: f => { f.manifest = f.manifest.replace('"battle-dark-attack-fx.js",', ""); },
  noCssLink: f => { f.html = f.html.replace("battle-dark-attack-fx.css", "battle-dark-attack-fx-removed.css"); },
  noCssClass: f => { f.fxCss = f.fxCss.replace(/\.dark-attack-core/g, ".dark-attack-blade-removed"); },
  noFxPush: f => { f.darkPowerFx = f.darkPowerFx.replace('q.push({ type: "darkAttackFx"', 'q.push({ type: "darkAttackFxRemoved"'); },
  noFxDedupe: f => { f.darkPowerFx = f.darkPowerFx.replace('if (q && !q.some(e => e?.type === "darkAttackFx"', "if (q && true // "); },
  noButtonFlex: f => { f.overlays = f.overlays.replace(".counter-trigger-actions { grid-column: 1 / -1; display: flex;", ".counter-trigger-actions { display: grid;"); },
  noButtonWidth: f => { f.overlays = f.overlays.replace("min-width: 96px; max-width: 180px;", "min-width: 0;"); },
  noVersion: f => { f.html = f.html.replace(/20260915-691/g, "v-legacy"); },
  noNotice: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-581-four-fixes-live.js"', '"test-581-four-fixes-live-removed.js"'); },
  noAudit475: f => { f.audit475 = f.audit475.replace(/C\.tests\.length === \d+/g, "C.tests.length === 799"); },
  noLive: f => { f.live = f.live.replace("E1 浏览器零相关 JS 错误", "E1 占位"); },
};
module.exports = injects;
module.exports.expected = expected;
Object.assign(module.exports.expected, {
  noAgents589: ["A11"], noDiary589: ["A11"], noEnglish589: ["A11"],
});

Object.assign(module.exports, {
  noGreyDisabled: f => { f.handView = f.handView.replace('skill.type === "active" && !state.usable', "false"); },
  noGhoulBreastReg: f => { f.once = f.once.replace('["ghoulBreast", (actor, battle)', '["ghoulBreastRemoved", (actor, battle)'); },
  noArmyOrderSkip: f => { f.once = f.once.replace('"armyOrder",', '"armyOrderRemoved",'); },
  noBoolSkip: f => { f.once = f.once.replace('"targetless", "noIntentCost", "virtual",', '"targetlessRemoved", "noIntentCost", "virtual",'); },
  noGhoulEquip: f => { f.playability = f.playability.replace('card?.ghoulBreast ? "尸女乳房"', 'card?.ghoulBreast ? "尸女乳房X"'); },
  noGreyLive: f => { f.greyLive = f.greyLive.replace("G1 全库主动饰品恰好 13 件", "G1 占位"); },
  noDarkPowerModule: f => { f.manifest = f.manifest.replace('"guest-dark-power-fx.js",', ""); },
});

Object.assign(module.exports, {
  noAgents581: f => { f.agents = f.agents.replace("581 四项修复 + 582 主动饰品置灰全库复查", "581X"); },
  noDiary581: f => { f.diary = f.diary.replace("## §581 四项修复 + §582 主动饰品置灰全库复查", "## §581X"); },
  noEnglish581: f => { f.english = f.english.replace("581 four fixes and 582 active-relic grey-out audit (canonical)", "581X"); },
  noNotice582: f => { f.notice = f.notice.replace("【628 四项复查 / 公告清理", "【628X 公告清理"); },
});

Object.assign(module.exports, {
  noAgents589: f => { f.agents = f.agents.replace("589 长期纪律：主动技没有次数（次数用尽）必须置灰", "589X"); },
  noDiary589: f => { f.diary = f.diary.replace("## §589 主动技次数用尽置灰纪律", "## §589X"); },
  noEnglish589: f => { f.english = f.english.replace("589 active-skill grey-out discipline (canonical)", "589X"); },
});
