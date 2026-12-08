// 337/340/341 严格检查：【夏娃重刃】领主落地（数据表 / 三技能 / 两牌 / 两饰品 / AI /
// 单人 BOSS 池 / 讨伐与管家手册自动纳入 / 未压缩素材 / 两张新卡图）
// + 340 迅捷螳螂刀玩家手动指定额外目标 + 341 三处组合/战报/残留标记 BUG 修复。
// A 组静态契约 + B 组 vm 真实装配端到端 + 源码级 REVERT 反向验证。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const ENEMIES = "src/original/data-tenri-institute-enemies.js";
const CONTENT = "src/original/data-tenri-eva-content.js";
const DUNGEON = "src/original/dungeon-enemies.js";
const CORE = "src/original/tenri-eva-core.js";
const EFFECTS = "src/original/tenri-eva-skill-effects.js";
const CARDS = "src/original/tenri-eva-cards.js";
const AI = "src/original/tenri-eva-ai.js";
const AGG = "src/original/tenri-eva-skills.js";
const HOOKS = "src/original/battle-combat-skill-hooks.js";
const HAND = "src/original/battle-card-playability-hand.js";
const COMBAT = "src/original/battle-combat.js";
const TARGETING = "src/original/battle-combat-targeting.js";
const SELECTION = "src/original/battle-action-selection.js";
const EFFECTS_UI = "src/original/battle-effects.js";
const UI_TIP = "src/original/ui-selection-tip.js";
const UI_UNITS = "src/original/ui-battle-units.js";
const DAMAGE_ENTRY = "src/original/battle-damage.js";
const LIFECYCLE = "src/original/battle-damage-lifecycle.js";
const ATTACK_FLOW = "src/original/battle-combat-attack-flow.js";
const ATTACK_VALUES = "src/original/battle-combat-attack-values.js";
const REPL = {
  bossType: [ENEMIES, 'id: "tenri_eva", name: "夏娃重刃", type: "boss"', 'id: "tenri_eva", name: "夏娃重刃", type: "elite"'],
  bossStats: [ENEMIES, 'hp: 800, attack: 50, magic: 38, speed: 52, bloodlust: 2, handLimit: 4, drawPerTurn: 1, initialDraw: 1', 'hp: 800, attack: 50, magic: 38, speed: 52, bloodlust: 2, handLimit: 4, drawPerTurn: 4, initialDraw: 5'],
  // 347 起 BOSS 节点在「夏娃单人」与「食尸鬼三人组」间等概率，锚点同步到 choices.push。
  soloBoss: [DUNGEON, 'choices.push(["tenri_eva"])', 'choices.push(["tenri_guard", "tenri_eva"])'],
  noTear: [EFFECTS, 'return amount * 2;', 'return amount;'],
  tearNoWound: [EFFECTS, 'if (!target || target.hp >= maxHp(target)) return amount;', 'if (!target) return amount;'],
  noExtraTurn: [EFFECTS, 'b.roundOrder.splice(index, 0, unit.uid);', 'void index;'],
  noSuppress: [EFFECTS, 'if (!b || b.tenriEvaExtraTurnUid !== actor?.uid || !isEva(actor)) return false;', 'if (!b) return false;'],
  noShadowCount: [EFFECTS, 'actor.evaSlashThisTurn = (actor.evaSlashThisTurn || 0) + 1;', 'void 0;'],
  noFistArmor: [CARDS, 'actor.block = (actor.block || 0) + gain;', 'void gain;'],
  rampageSingle: [CARDS, 'foes.forEach(foe => {', 'foes.slice(0, 1).forEach(foe => {'],
  rampageNoHybrid: [CARDS, 'const amount = stat(actor, "attack") + stat(actor, "magic");', 'const amount = stat(actor, "attack");'],
  noMasterworkDraw: [CARDS, 'const drawnCount = drawnCards?.drawSignal?.drawn\n      ?? (Array.isArray(drawnCards) ? drawnCards.length : n);', 'const drawnCount = n;'],
  noMantisChain: [CARDS, 'const others = aliveFoes(state, actor).filter(u => u.uid !== target?.uid);', 'const others = [];'],
  aiNoWounded: [AI, 'const wounded = aliveFoes.filter(f => f.hp < C.maxHp(f));', 'const wounded = [];'],
  aggNotForwarding: [AGG, 'modifyOutgoingDamage: S.modifyOutgoingDamage,', 'modifyOutgoingDamage: () => 0,'],
  hooksNotChain: [HOOKS, 'return !!window.BattleCombatEvaHooks?.handleSkillCard?.(', 'return false && !!window.BattleCombatEvaHooks?.handleSkillCard?.('],
  noEvaEndTurn: ["src/original/battle-end-phase.js", 'TenriEvaSkills?.endTurn', 'TenriEvaSkills?.disabledEndTurn'],
  noSlashAndDodge: ["src/original/card-utils.js", 'required && required.slashAndDodge', 'false && required.slashAndDodge'],
  noEvaResponse: ["src/original/battle-damage.js", 'card?.evaRampage ? { slashAndDodge: true }', 'false ? { slashAndDodge: true }'],
  rampageNoPay: [CARDS, 'if (payload._evaRampagePay) payRampageIntent(state, actor, card, api);', 'void payload._evaRampagePay;'],
  masterworkIntentGate: [HAND,
    'if (card.evaMasterwork && !(actor.hand || [])\n      .some(item => item.type === "consume" && !item._pendingDraw)) return true;',
    'if (card.evaMasterwork && (actor.intent || 0) > 0) return true;'],
  // 339 遗留：两组纯文本扰动，只让 A15/A16 的源码契约断言失效，不改变运行语义。
  mantisNoSingleGuard: [CARDS, 'if (!others.length) return;', 'if (!others.length) { return; }'],
  mantisKeepMainAlias: [CARDS, '.filter(u => u.uid !== target?.uid)',
    '.filter(u => u.uid !== target?.uid && true)'],
  // 340：玩家手动指定链路的反向组（结算分支 / 多选层 / UI 层 / 判据）。
  mantisNoPlayerChoice: [CARDS,
    'const playerPath = !!card._evaMantisPlayerChoice\n      && mantisExtraPickable(state, actor, card);',
    'const playerPath = !!card._evaMantisPlayerChoice;'],
  mantisIgnorePlayerUid: [CARDS, 'others.find(u => u.uid === card._evaMantisExtraUid)',
    'others[0]'],
  mantisNoPickableGate: [CARDS, 'return aliveFoes(state, actor).length >= 2;', 'return true;'],
  mantisNoMultiTarget: [TARGETING,
    'if (b.mantisExtraPickable || window.TenriEvaSkills?.mantisExtraPickable?.(state, actor, source)) {',
    'if (false) {'],
  mantisNoTargetingFlag: [TARGETING, 'source._evaMantisPlayerChoice = true;', 'void 0;'],
  mantisNoConfirmGate: [SELECTION,
    'state.battle?.mantisExtraPickable) return render();', 'false) return render();'],
  // 341：三处真 BUG 的源码级反向组，每组只让对应 A/B 断言失效。
  tearShadowPayload: [EFFECTS, 'card.type === "skill" || card._evaShadowSlash', 'false'],
  masterworkFakeDraw: [CARDS, '摸${drawnCount}张牌', '摸${n}张牌'],
  mantisStalePlayerPath: [CARDS,
    'const playerPath = !!card._evaMantisPlayerChoice\n      && mantisExtraPickable(state, actor, card);',
    'const playerPath = !!card._evaMantisPlayerChoice;'],
  mantisNoStaleCleanup: [TARGETING,
    '} else if (source._evaMantisPlayerChoice) {', '} else if (false) {'],
  aiLogicStale: [ENEMIES,
    '魔王名器手牌有消耗牌时即可发动（淫气耗尽时收益最大），出牌阶段限一次。',
    '魔王名器在淫气耗尽且手牌有消耗牌时发动。'],
  // 342：牌上标记清理 / 连锁伤害基数 / 多段日志去重的反向组。
  evaKeepStaleMarks: ["src/original/battle-card-cleanup.js",
    '"_tenriAssaultBonus", "_tenriRailgun", "_evaCounted", "_evaTearLogged",\n    "_evaNoResponseLogged", "_evaMantisLogged"',
    '"_tenriAssaultBonus", "_tenriRailgun"'],
  evaChainNoAmount: [DAMAGE_ENTRY,
    "state, actor, target, card, lifecycle.damage, out, amount,\n        baseAmount);",
    "state, actor, target, card, lifecycle.damage, out, amount);"],
  evaChainFixedAttack: [CARDS,
    'const amount = Number.isFinite(hitAmount) ? hitAmount : stat(actor, "attack");',
    'const amount = stat(actor, "attack");'],
  evaMantisNoDedup: [CARDS, "if (!card._evaMantisLogged) {", "if (true) {"],
  // 343：额外目标按自身状态重算按目标判定的饰品修正。
  evaNoBasePass: [ATTACK_FLOW,
    "values.slashTargetAmount(state, actor, target, card, amount), amount);",
    "values.slashTargetAmount(state, actor, target, card, amount));"],
  evaNoTargetRulesExport: [ATTACK_VALUES,
    "window.BattleCombatAttackValues.applyTargetRules = slashTargetAmount;",
    "// removed"],
  evaChainUsesMainAmount: [CARDS,
    "Number.isFinite(baseAmount) ? baseAmount : amount", "amount"],
  evaChainNoTargetRules: [CARDS,
    "const extraAmount = window.BattleCombatAttackValues?.applyTargetRules?.(\n      state, actor, extra, extraCard, base) ?? base;",
    "const extraAmount = base;"],
  // 344：撤掉两处大乱杀响应守卫，A32/A33 应分别变红。
  wingNoStartGuard: ["src/original/battle-damage-resolution.js",
    "&& !wingNeedsKill) {", ") {"],
  wingNoSecondGuard: ["src/original/battle-dodge-deflect.js",
    "&& wingCanSupplyKill) {", ") {"],
  // 345：三组反向分别让 A34 / A35 / A36 单独变红。
  pkNoMagicFace: ["src/original/data-tenri-pakiki-content.js",
    'magicDamage: true, scale: "magic", attackType: "magic",', ""],
  poolNarrow: ["src/original/mieryula-skills.js",
    "const codex = window.GameData?.cardCodex || [];",
    "const codex = window.GameData?.baseDeck || [];"],
  tenriBorrowRuins: ["src/original/data-world.js",
    "tenri_institute: window.GameDataTenriInstitute.enemies",
    "tenri_institute: window.GameDataRuinsSandCityEnemies"],
};
const EXPECT = {
  bossType: ["A"], bossStats: ["A"], soloBoss: ["A"],
  noTear: ["B"], tearNoWound: ["B"], noExtraTurn: ["B"], noSuppress: ["B"],
  noShadowCount: ["B"], noFistArmor: ["B"], rampageSingle: ["B"],
  // 339：该反向组把 others 整段置空，A16 的源码契约与 B8 的行为同时失效。
  rampageNoHybrid: ["B"], noMasterworkDraw: ["A", "B"], noMantisChain: ["A", "B"],
  aiNoWounded: ["B"], aggNotForwarding: ["A", "B"], hooksNotChain: ["A"],
  noEvaEndTurn: ["A"], noSlashAndDodge: ["A"], noEvaResponse: ["A"],
  rampageNoPay: ["A", "B"], masterworkIntentGate: ["A"],
  mantisNoSingleGuard: ["A"], mantisKeepMainAlias: ["A"],
  mantisNoPlayerChoice: ["A", "B"], mantisIgnorePlayerUid: ["A", "B"],
  mantisNoPickableGate: ["A", "B"], mantisNoMultiTarget: ["A"],
  mantisNoTargetingFlag: ["A"], mantisNoConfirmGate: ["A"],
  tearShadowPayload: ["A", "B"], masterworkFakeDraw: ["A", "B"],
  mantisStalePlayerPath: ["A", "B"], mantisNoStaleCleanup: ["A"],
  aiLogicStale: ["A"],
  evaKeepStaleMarks: ["A", "B"], evaChainNoAmount: ["A"],
  evaChainFixedAttack: ["A", "B"], evaMantisNoDedup: ["A"],
  evaNoBasePass: ["A"], evaNoTargetRulesExport: ["A"],
  evaChainUsesMainAmount: ["A", "B"], evaChainNoTargetRules: ["A", "B"],
  wingNoStartGuard: ["A"], wingNoSecondGuard: ["A"],
  pkNoMagicFace: ["A"], poolNarrow: ["A"], tenriBorrowRuins: ["A"],
};
function src(p) {
  let s = raw(p);
  const r = REPL[REVERT];
  if (r && r[0] === p) {
    if (!s.includes(r[1])) throw new Error("REVERT 锚点失效: " + REVERT);
    s = s.replace(r[1], r[2], 1);
  }
  return s;
}
const results = [];
const check = (g, n, ok, d = "") => results.push({ g, n, ok: !!ok, d });
const has = (p, t) => src(p).includes(t);
const sha = p => crypto.createHash("sha256")
  .update(fs.readFileSync(path.join(ROOT, p))).digest("hex");

// ---------------- A 组：静态契约 ----------------
const enemies = src(ENEMIES);
check("A", "A1 怪物表含领主【夏娃重刃】且普通级数值/淫气/摸牌加成全对",
  /id: "tenri_eva", name: "夏娃重刃", type: "boss"/.test(enemies)
  && /hp: 800, attack: 50, magic: 38, speed: 52, bloodlust: 2, handLimit: 4, drawPerTurn: 1, initialDraw: 1/.test(enemies)
  && enemies.includes('entrance: "老鼠进来了吗？'));
check("A", "A2 三技能描述与用户稿一致（撕裂/斯安威斯坦/千影杀），旧资源名统一写作淫气",
  ["撕裂伤口", "斯安威斯坦", "魔王千影杀"].every(n => enemies.includes(n))
  && !/杀\s*意/.test(enemies) && enemies.includes("淫气"));
check("A", "A3 BOSS 节点含夏娃单人战（347 起与食尸鬼三人组等概率），精英节点口径不变",
  /choices\.push\(\["tenri_eva"\]\)/.test(src(DUNGEON))
  && /if \(pool\.some\(e => e\.id === "tenri_eva"\)\) choices\.push\(\["tenri_eva"\]\)/.test(src(DUNGEON))
  && src(DUNGEON).includes('"tenri_guard", "tenri_pakiki", "tenri_assault"'));
const content = src(CONTENT);
check("A", "A4 两张掉落牌（淫气成本/复合伤害/双响应）与两件饰品、背景原稿齐备",
  ["拳斗杀", "大乱杀", "迅捷螳螂刀", "魔王名器"].every(n => content.includes(n))
  && content.includes("需要消耗1点淫气才能使用")
  && content.includes("1张单体【杀】和1张【闪】")
  && content.includes("鬼舞辻无零") === false
  && content.includes("三川集团"));
check("A", "A5 掉落注册进 eliteCards / cardCodex / eliteUnlocks，饰品并入 GameDataFutureRelics",
  content.includes("G.eliteCards.push(...cards)")
  && content.includes("G.eliteUnlocks.tenri_eva")
  && raw("src/original/data-future-relics.js").includes("GameDataTenriEvaContent?.relics"));
const art = src("src/original/card-art.js");
check("A", "A6 两张新卡图登记、card-art 68 张、立绘 lossless WebP 与未压缩 BGM SHA 正确",
  art.includes("card-art-fist-kill.bcb753f8.webp")
  && art.includes("card-art-rampage-kill.c3356f77.webp")
  && fs.readdirSync(path.join(ROOT, "publish/assets/generated/cards"))
    .filter(f => f.startsWith("card-art-")).length === 68
  && sha("publish/assets/tenri-enemies/eva.ef135ba4.webp").startsWith("ef135ba4")
  && sha("publish/assets/new-bgm/eva.c7fe06c3.ogg").startsWith("c7fe06c3"));
check("A", "A7 未压缩 BGM 白名单带 SHA256 硬校验（不压缩、不转码）",
  src("tools/check-asset-budget.js").includes("eva.c7fe06c3.ogg")
  && src("tools/check-asset-budget.js").includes(
    "c7fe06c35340ca97b7849c3211cf87c7070c421b7fd6bdbc19ba3ef42993c0d2"));
check("A", "A8 台词数据含登场 + 三技能 + 不可响应台词",
  ["intro", "撕裂伤口", "斯安威斯坦", "斯安威斯坦·不可响应", "魔王千影杀"]
    .every(k => src("src/original/battle-line-data.js").includes(k)));
check("A", "A9 挂点齐备：结束阶段 / 出牌后 / 受击后 / 伤害修正 / 不可响应 / 响应规则 / 连锁 / AI",
  src("src/original/battle-end-phase.js").includes("TenriEvaSkills?.endTurn")
  && src("src/original/battle-card-resume-hooks.js").includes("TenriEvaSkills?.afterCardPlayed")
  && src("src/original/battle-damage-triggers.js").includes("TenriEvaSkills?.afterDamage")
  && src("src/original/battle-damage-resolution-modifiers.js").includes("TenriEvaSkills?.modifyOutgoingDamage")
  && src("src/original/battle-damage-resolution.js").includes("evaNoResponse")
  && src("src/original/battle-damage.js").includes("chainExtraTarget")
  && src("src/original/battle-ai.js").includes("TenriEvaSkills?.aiMove")
  && src("src/original/battle-dodge-deflect.js").includes("card?.evaRampage")
  && src("src/original/card-utils.js").includes("required && required.slashAndDodge")
  && src("src/original/battle-damage.js").includes(
    "card?.evaRampage ? { slashAndDodge: true }"));
check("A", "A10 安全拆分：7 个新模块 + 聚合层 + hooks 全部登记 manifest、顺序正确、主文件 ≤189 行",
  (() => {
    const m = JSON.parse(raw("tools/publish-bundles.json"));
    const s = m.startup, bs = m["battle-skills"], br = m["battle-rules"];
    const eva = ["tenri-eva-core.js", "tenri-eva-skill-effects.js",
      "tenri-eva-cards.js", "tenri-eva-ai.js", "tenri-eva-skills.js", "tenri-eva-hooks.js"];
    return s.includes("data-tenri-eva-content.js")
      && eva.every(f => bs.includes(f))
      && bs.indexOf("tenri-eva-core.js") < bs.indexOf("tenri-eva-skills.js")
      && br.includes("battle-combat-skill-hooks.js")
      && br.indexOf("battle-combat-skill-hooks.js") < br.indexOf("battle-combat.js")
      && fs.readFileSync(path.join(ROOT, "src/original/battle-combat.js"), "utf8").split("\n").length <= 189
      && eva.concat("data-tenri-eva-content.js", "battle-combat-skill-hooks.js")
        .every(f => raw("src/original/" + f).split("\n").length <= 189);
  })());
check("A", "A11 聚合层严格转发、技能卡 hooks 链接帕琦琪与夏娃、加载期零副作用",
  src(AGG).includes("throw new Error") && src(AGG).includes("modifyOutgoingDamage: S.modifyOutgoingDamage")
  && src(HOOKS).includes("BattleCombatPakikiHooks.handleSkillCard")
  && src(HOOKS).includes("return !!window.BattleCombatEvaHooks?.handleSkillCard")
  && src("src/original/battle-combat.js").includes("BattleCombatSkillHooks?.handleSkillCard"));
check("A", "A12 公告 149 行含 337 条目；docs / 英文契约 / 记忆文件 / QA 目录同步",
  raw("src/original/update-notice-recent.js").trimEnd().split("\n").length === 149
  && raw("src/original/update-notice-recent.js").includes("337 夏娃重刃")
  && raw("docs/05-怪物与怪物技能与饰品.txt").includes("夏娃重刃")
  && raw("docs/12-新副本素材-废墟沙城.txt").includes("夏娃重刃")
  && raw("docs/original/game-settings.md").includes("## 337 eva-heavy-blade contract")
  && raw(".ohmyagent/AGENTS.md").includes("337 夏娃重刃")
  && raw("tools/qa-test-catalog.js").includes("check-tenri-eva-strict.js"));
check("A", "A13 两张新卡淫气口径：牌面各写 1 点、大乱杀专用结算补扣、免淫气判据透传",
  (content.match(/需要消耗1点淫气才能使用/g) || []).length === 2
  && src(CARDS).includes("function payRampageIntent(state, actor, card, api)")
  && src(CARDS).includes("if (payload._evaRampagePay) payRampageIntent")
  && src(CARDS).includes("api?.hasNoIntentCost?.(actor, card)")
  && src(COMBAT).includes("intentMax: deps.intentMax, hasNoIntentCost,"));
check("A", "A14 魔王名器置灰只认「手牌有消耗牌」，不额外要求淫气耗尽",
  src(HAND).includes("if (card.evaMasterwork && !(actor.hand || [])")
  && !src(HAND).includes("card.evaMasterwork && ((actor.intent || 0) > 0")
  && content.includes("手牌有消耗牌时即可发动"));
// 340：玩家手动指定额外目标（可不追加），敌方 AI / 直接结算仍自动采样。
check("A", "A15 迅捷螳螂刀：无其它存活敌人直接返回；多选判据要求≥2 名存活敌方",
  src(CARDS).includes("if (!others.length) return;")
  && src(CARDS).includes("return aliveFoes(state, actor).length >= 2;"));
check("A", "A16 结算层：玩家按指定 uid 定向追加、未指定不追加；AI 仍自动采样，且排除主目标",
  src(CARDS).includes("card._evaMantisPlayerChoice")
  && src(CARDS).includes("others.find(u => u.uid === card._evaMantisExtraUid)")
  && src(CARDS).includes("window.GameRandom?.sample?.(others, state)")
  && src(CARDS).includes(".filter(u => u.uid !== target?.uid)"));
check("A", "A17 选目标层：chooseTarget 维护 pendingTargetUids、透传数组、写手动标记",
  src(TARGETING).includes("if (b.mantisExtraPickable || window.TenriEvaSkills?.mantisExtraPickable?.(state, actor, source)) {")
  && src(TARGETING).includes("source._evaMantisPlayerChoice = true;")
  && src(TARGETING).includes("source._evaMantisExtraUid = targetUid[1] || null;")
  && src(TARGETING).includes("(card?.soulChain || b.mantisExtraPickable)"));
check("A", "A18 UI 层：点目标不自动出牌、可不追加、提示与头像标记区分「目标/额外」",
  src(SELECTION).includes("state.battle?.mantisExtraPickable) return render();")
  && src(EFFECTS_UI).includes("if (b?.mantisExtraPickable) return !!b?.pendingTargetUid;")
  && src(UI_TIP).includes("不选则只打主目标")
  && src(UI_UNITS).includes('"额外"'));
check("A", "A19 饰品 aiLogic 明确「玩家手动 / 敌方自动 / 单敌人不发动」",
  content.includes("玩家侧在选目标阶段手动指定另一名敌方（可不选）")
  && content.includes("敌方 AI 有多个存活目标时自动追加一名")
  && content.includes("只剩一个敌人时不发动"));
// 341：三处真 BUG 的静态契约（组合伤害 / 战报实摸数 / 残留标记清理 / aiLogic 口径）。
check("A", "A20 撕裂伤口排除技能伤害载荷：type skill 或千影杀专属标记都不翻倍",
  src(EFFECTS).includes('card.type === "skill" || card._evaShadowSlash')
  && src(EFFECTS).includes("341 修复：CardUtils.isKillCard"));
check("A", "A21 魔王名器战报写 draw() 实摸数，不再固定写弃牌数 n",
  src(CARDS).includes("const drawnCount = drawnCards?.drawSignal?.drawn")
  && src(CARDS).includes("?? (Array.isArray(drawnCards) ? drawnCards.length : n)")
  && src(CARDS).includes("摸${drawnCount}张牌"));
check("A", "A22 螳螂刀只认玩家本次手动路径；非多选态清掉牌上残留旧标记",
  src(CARDS).includes("const playerPath = !!card._evaMantisPlayerChoice")
  && src(CARDS).includes("&& mantisExtraPickable(state, actor, card)")
  && src(TARGETING).includes("} else if (source._evaMantisPlayerChoice) {")
  && src(TARGETING).includes("delete source._evaMantisExtraUid;"));
check("A", "A23 研究所 aiLogic 与 AI 注释同步 338 口径（不再要求淫气耗尽）",
  !enemies.includes("魔王名器在淫气耗尽且手牌有消耗牌时发动")
  && enemies.includes("魔王名器手牌有消耗牌时即可发动")
  && src(AI).includes("338 起不再要求淫气耗尽"));
// 342：牌对象标记残留 + 螳螂刀连锁伤害口径的静态契约。
check("A", "A24 出牌收尾 clearPlayFlags 清掉四个夏娃牌上标记（重洗/跨回合不残留）",
  ["_evaCounted", "_evaTearLogged", "_evaNoResponseLogged", "_evaMantisLogged"]
    .every(k => src("src/original/battle-card-cleanup.js").includes(k)));
check("A", "A25 连锁伤害额与未修正基数同时由主结算透传（342 + 343）",
  src("src/original/battle-damage.js").includes(
    "state, actor, target, card, lifecycle.damage, out, amount,")
  && src("src/original/battle-damage.js").includes("baseAmount);"));
check("A", "A26 螳螂刀优先用 hitAmount，直接调用时回退攻击力",
  src(CARDS).includes("Number.isFinite(hitAmount) ? hitAmount : stat(actor, \"attack\")"));
check("A", "A27 同一次出牌多段结算只写一条螳螂刀触发战报",
  src(CARDS).includes("if (!card._evaMantisLogged) {")
  && src(CARDS).includes("card._evaMantisLogged = true;"));
// 343：按目标判定的饰品不能随主目标 amount 串给额外目标。
check("A", "A28 攻击流程把未做按目标修正的基数透传 hitTarget",
  ["src/original/battle-combat-attack-flow.js",
    "src/original/battle-combat-responses.js"].every(p => src(p).includes(
      "slashTargetAmount(state, actor, target, card, amount), amount")));
check("A", "A29 hitTarget / lifecycle.damage / 伤害出口三处逐层透传 baseAmount",
  src("src/original/battle-combat-attack-values.js").includes(
    "card.name, actor, card,\n        baseAmount);")
  && src("src/original/battle-damage-lifecycle.js").includes(
    "actor, card,\n        baseAmount);")
  && src("src/original/battle-damage.js").includes("card, baseAmount) => {"));
check("A", "A30 目标修正规则单一入口 applyTargetRules 已暴露给连锁复用",
  src("src/original/battle-combat-attack-values.js").includes(
    "window.BattleCombatAttackValues.applyTargetRules = slashTargetAmount;"));
check("A", "A31 螳螂刀对额外目标用未修正基数重跑目标修正（不沿用主目标 amount）",
  src(CARDS).includes("Number.isFinite(baseAmount) ? baseAmount : amount")
  && src(CARDS).includes("applyTargetRules?.")
  && src(CARDS).includes("extra, extraCard, base)"));
// 344：大乱杀「1 杀 + 1 闪」与神速之翼的响应链口径。
check("A", "A32 大乱杀无杀型响应牌时，神速之翼不得起手补闪（避免白丢牌）",
  src("src/original/battle-damage-resolution.js").includes(
    "const wingNeedsKill = !!effectiveCard?.evaRampage;")
  && src("src/original/battle-damage-resolution.js").includes(
    "&& !wingNeedsKill) {"));
check("A", "A33 autoDodge 第二张回退：第一张已是闪时不得再补闪充当杀",
  src("src/original/battle-dodge-deflect.js").includes(
    "const wingCanSupplyKill = !(card?.evaRampage")
  && src("src/original/battle-dodge-deflect.js").includes(
    "&& wingCanSupplyKill) {"));
// 345：渴血杀戮牌池 / 研究所怪物池 / 淫杀牌面口径。
check("A", "A34 实体淫杀牌面带 magicDamage/scale/attackType（与结算载荷同源）",
  src("src/original/data-tenri-pakiki-content.js").includes(
    'magicDamage: true, scale: "magic", attackType: "magic",')
  && src("src/original/tenri-pakiki-cards.js").includes(
    'magicDamage: true, scale: "magic", damageTypes: ["pleasure"]'));
check("A", "A35 渴血杀戮牌池取自全库 GameData.cardCodex（含新杀牌）",
  src("src/original/mieryula-skills.js").includes(
    "const codex = window.GameData?.cardCodex || [];")
  && src("src/original/mieryula-skills.js").includes(
    "sources.filter(card => card.type === \"slash\""));
check("A", "A36 研究所怪物池指向自有数据，不再借用废墟沙城池",
  src("src/original/data-world.js").includes(
    "tenri_institute: window.GameDataTenriInstitute.enemies")
  && src("src/original/data-world.js").includes(
    "ruins_sand_city: window.GameDataRuinsSandCityEnemies")
  && !src("src/original/data-world.js").includes(
    "tenri_institute: window.GameDataRuinsSandCityEnemies"));

// ---------------- B 组：vm 真实装配端到端 ----------------
(() => {
  const logs = [], lines = [], damages = [], floats = [];
  const ctx = {
    console, Math, Object, Array, Set, Number, String, JSON, Error, void: undefined,
    window: {},
  };
  ctx.window.BattleLog = { add: (_s, t) => logs.push(t) };
  ctx.window.BattleLines = { skill: (_s, _u, n) => lines.push(n) };
  ctx.window.CardUtils = {
    isEntityCard: c => !!c && !c.virtual && !c._skill,
    isSingleKillCard: c => !!c && c.type === "slash" && !c.sweep,
    isKillCard: c => !!c && c.type === "slash",
  };
  ctx.window.RelicSystem = { hasEquipped: (_s, _u, n) => n === "迅捷螳螂刀" || n === "魔王名器" };
  ctx.window.GameRandom = { sample: a => a[0] };
  ctx.window.BattleCards = {
    putMany: (_b, _u, list) => { (ctx._discarded ||= []).push(...list); return list.length; },
    showDiscard: () => {},
  };
  ctx.window.BattleSystem = {
    damage: (_s, t, a, src, _u, card) => { damages.push({ t, a, src, card }); return { hpLoss: a }; },
    pushFloat: (_b, uid, kind, v) => floats.push({ uid, kind, v }),
  };
  // HOOKS 加载期要求同 bundle 的 pakiki 子模块已装配（316 显式抛错纪律）。
  ctx.window.BattleCombatPakikiHooks = { handleSkillCard: () => false };
  vm.createContext(ctx);
  const load = p => vm.runInContext(src(p), ctx, { filename: p });
  [CORE, EFFECTS, CARDS, AI, AGG, HOOKS].forEach(load);
  // HOOKS 依赖 BattleCombatPakikiHooks（同 bundle 先加载），这里补最小桩。
  const S = ctx.window.TenriEvaSkills;
  check("B", "B1 6 个模块装配成功，聚合层导出 20 个挂点、身份判据正确",
    !!S && typeof S.modifyOutgoingDamage === "function"
    && S.isEva({ id: "tenri_eva" }) && !S.isEva({ id: "tenri_pakiki" }));
  const eva = { id: "tenri_eva", ai: "tenri_eva", uid: "e1", name: "夏娃重刃",
    side: "enemy", hp: 900, maxHp: 900, intent: 0, block: 0, hand: [], discard: [],
    stats: { attack: 60, magic: 45, bloodlust: 2 },
    skills: [{ name: "撕裂伤口" }, { name: "斯安威斯坦" }, { name: "魔王千影杀" }] };
  const foe = (uid, hp) => ({ uid, name: uid, side: "ally", hp, maxHp: 1000,
    hand: [], stats: { attack: 10, magic: 10 }, block: 0 });
  const state = { battle: { allies: [foe("a1", 1000), foe("a2", 400)],
    enemies: [eva], roundOrder: ["e1", "a1"], roundIndex: 1, roundNo: 2, turn: 3 } };
  const slash = { name: "杀", type: "slash", suit: "♠" };
  check("B", "B2 撕裂伤口：残血目标翻倍、满血目标不翻倍、技能牌不触发",
    S.modifyOutgoingDamage(state, eva, state.battle.allies[1], 60, slash) === 120
    && S.modifyOutgoingDamage(state, eva, state.battle.allies[0], 60, slash) === 60
    && S.modifyOutgoingDamage(state, eva, state.battle.allies[1], 60,
      { ...slash, _skill: true }) === 60);
  S.afterCardPlayed(state, eva, null, { ...slash });
  S.afterCardPlayed(state, eva, null, { ...slash, name: "离子导弹" });
  S.afterCardPlayed(state, eva, null, { ...slash, name: "拳斗杀2" });
  const before = state.battle.roundOrder.slice();
  damages.length = 0;
  S.endTurn(state, eva, { damage: ctx.window.BattleSystem.damage });
  check("B", "B3 魔王千影杀按本回合 3 张杀对 2 名敌方各 3 段攻击力伤害",
    damages.length === 6 && damages.every(d => d.a === 60 && d.src === "魔王千影杀")
    && eva.evaSlashThisTurn === 0);
  check("B", "B4 斯安威斯坦插入 1 个额外回合、限一轮一次、额外回合结束清标记不无限连锁",
    state.battle.roundOrder.length === before.length + 1
    && state.battle.tenriEvaExtraTurnUid === "e1"
    && (() => { const n = state.battle.roundOrder.length;
      S.endTurn(state, eva, {});
      return state.battle.roundOrder.length === n
        && !state.battle.tenriEvaExtraTurnUid; })());
  // 389 起 suppressesResponse 要求额外回合标记绑定当前 roundNo；B4 的第二次
  // endTurn 会清掉 tenriEvaExtraRoundNo，手动恢复标记时必须同步写回，
  // 否则 B5 夹具读到跨轮残留口径而恒红（产品 endTurn 本身是正确设置的）。
  state.battle.tenriEvaExtraTurnUid = "e1";
  state.battle.tenriEvaExtraRoundNo = state.battle.roundNo;
  check("B", "B5 斯安威斯坦额外回合：实体杀不可响应、虚拟杀与技能牌不误压",
    S.suppressesResponse(state, eva, slash) === true
    && S.suppressesResponse(state, eva, { ...slash, virtual: true }) === false
    && S.suppressesResponse(state, eva, { ...slash, _skill: true }) === false
    && S.suppressesResponse(state, { id: "other" }, slash) === false);
  delete state.battle.tenriEvaExtraTurnUid;
  floats.length = 0; eva.block = 0;
  S.afterDamage(state, eva, state.battle.allies[0], { fistKill: true }, 30, 20);
  check("B", "B6 拳斗杀：生命值+护甲值伤害 50 → 获得 50 护甲，0 伤害不加甲",
    eva.block === 50 && floats.length === 1 && floats[0].kind === "armor-gain"
    && (() => { S.afterDamage(state, eva, null, { fistKill: true }, 0, 0);
      return eva.block === 50; })());
  damages.length = 0;
  const rampage = { name: "大乱杀", type: "slash", rampageKill: true, evaRampage: true };
  S.handleSkillCard(state, eva, null, rampage, { damage: ctx.window.BattleSystem.damage });
  check("B", "B7 大乱杀：攻+魔 105 复合伤害、全体 2 人、forceAutoResponse 同步响应",
    damages.length === 2 && damages.every(d => d.a === 105
      && d.card.evaRampage === true && d.card.forceAutoResponse === true
      && d.card.hybridAttack === true));
  state.battle.allies = [foe("a1", 1000), foe("a2", 1000)];
  damages.length = 0;
  S.chainExtraTarget(state, eva, state.battle.allies[0], slash,
    ctx.window.BattleSystem.damage, { hpLoss: 60 });
  check("B", "B8 迅捷螳螂刀：实体单体杀额外指定另一名存活敌方、只连锁一次",
    damages.length === 1 && damages[0].t.uid === "a2"
    && damages[0].card._evaMantisExtra === true
    && (() => { damages.length = 0;
      S.chainExtraTarget(state, eva, state.battle.allies[0],
        { ...slash, _evaMantisExtra: true }, ctx.window.BattleSystem.damage, {});
      return damages.length === 0; })());
  eva.hand = [
    { name: "愈魔瓶", type: "consume" }, { name: "物资补给", type: "consume" },
    { name: "杀", type: "slash" },
  ];
  eva.intent = 0; eva.usedEvaMasterworkTurn = null;
  let drawn = 0;
  S.useMasterwork(state, eva, { evaMasterwork: true },
    { draw: (_u, n) => { drawn = n; return n; } });
  check("B", "B9 魔王名器：弃 2 张消耗牌（进出牌区）、摸 2 张、淫气重置、限一次",
    drawn === 2 && eva.hand.length === 1 && eva.hand[0].type === "slash"
    && (ctx._discarded || []).length === 2 && eva.intent === 2
    && (() => { logs.length = 0; S.useMasterwork(state, eva,
      { evaMasterwork: true }, { draw: () => 0 });
      return logs.some(l => l.includes("已发动过")); })());
  const helper = {
    alive: a => a,
    topBy: (a, f) => a.slice().sort((x, y) => f(y) - f(x))[0],
    targetByPolicy: a => a[0],
  };
  ctx.window.BattleAIHelpers = helper;
  state.battle.allies = [foe("a1", 1000), foe("a2", 400)];
  const p2 = S.aiMove(state, eva, [], state.battle.allies,
    [{ ...slash, name: "杀A" }], () => true,
    { slashScore: () => 10, slashTarget: () => null });
  check("B", "B10 AI 撕裂伤口优先打残血目标（allies[1] 不满时指向它）",
    !!p2 && p2.target.uid === "a2" && p2.card.name === "杀A",
    p2 && { target: p2.target.uid, card: p2.card.name });
  eva.intent = 2; damages.length = 0; logs.length = 0;
  S.handleSkillCard(state, eva, null, { ...rampage },
    { damage: ctx.window.BattleSystem.damage });
  check("B", "B11 大乱杀专用结算按牌面扣 1 点淫气（2→1）并写战报",
    eva.intent === 1 && damages.length === 2
    && logs.some(l => l.includes("淫气消耗1点，剩余1")),
    { intent: eva.intent, logs: logs.slice(0, 3) });
  eva.intent = 2; damages.length = 0; logs.length = 0;
  S.handleSkillCard(state, eva, null, { ...rampage },
    { damage: ctx.window.BattleSystem.damage, hasNoIntentCost: () => true });
  check("B", "B12 免淫气判据透传时不扣淫气、写「不消耗淫气」战报",
    eva.intent === 2 && logs.some(l => l.includes("不消耗淫气")),
    { intent: eva.intent, logs: logs.slice(0, 3) });
  // 340：玩家手动指定分支（vm 真实模块，不重实现结算逻辑）。
  const mkEnemy = (uid, hp) => ({ uid, name: uid, side: "enemy", hp, maxHp: 1000,
    hand: [], block: 0, stats: { attack: 10 } });
  const player = { uid: "p1", name: "玩家", side: "ally", hp: 1000, maxHp: 1000,
    hand: [], block: 0, stats: { attack: 60, magic: 45 } };
  const pState = { battle: { allies: [player],
    enemies: [mkEnemy("e1", 1000), mkEnemy("e2", 1000), mkEnemy("e3", 1000)] } };
  const dmg = ctx.window.BattleSystem.damage;
  // vm 直接连调 chainExtraTarget 不走真实出牌收尾，B8 写在 slash 本体上的
  // 日志去重标记会被后续 {...slash} 继承；这里模拟一次 clearPlayFlags。
  delete slash._evaMantisLogged;
  damages.length = 0; logs.length = 0;
  S.chainExtraTarget(pState, player, pState.battle.enemies[0],
    { ...slash, _evaMantisPlayerChoice: true, _evaMantisExtraUid: "e3" }, dmg, {});
  check("B", "B13 340 玩家手动指定 e3：只定向追加 e3，不随机补另一个",
    damages.length === 1 && damages[0].t.uid === "e3"
    && logs.some(l => /额外指定e3/.test(l)),
    { damages: damages.map(d => d.t.uid), logs: logs.slice(0, 2) });
  damages.length = 0; logs.length = 0;
  S.chainExtraTarget(pState, player, pState.battle.enemies[0],
    { ...slash, _evaMantisPlayerChoice: true, _evaMantisExtraUid: null }, dmg, {});
  check("B", "B14 340 玩家未指定额外目标（可不追加）：连锁整段不发动",
    damages.length === 0 && !logs.some(l => /迅捷螳螂刀触发/.test(l)));
  damages.length = 0; logs.length = 0;
  S.chainExtraTarget(pState, player, pState.battle.enemies[0], { ...slash }, dmg, {});
  check("B", "B15 340 无玩家标记（敌方 AI / 直接结算）仍自动采样一名额外目标",
    damages.length === 1 && ["e2", "e3"].includes(damages[0].t.uid),
    damages.map(d => d.t.uid));
  check("B", "B16 340 多选判据：玩家侧+佩戴+≥2 敌方开启，敌方侧/AI 角色/单敌人关闭",
    S.mantisExtraPickable(pState, player, slash) === true
    && S.mantisExtraPickable(pState, { ...player, side: "enemy" }, slash) === false
    && S.mantisExtraPickable(pState, { ...player, ai: "test" }, slash) === false
    && S.mantisExtraPickable({ battle: { allies: [player],
      enemies: [mkEnemy("e1", 1000)] } }, player, slash) === false);

  // 341 ①：真实 CardUtils.isKillCard 按「名字以杀结尾」判定，魔王千影杀的
  // 技能伤害载荷会被误判成单体【杀】牌。vm 的简化 mock 原本只认 type:"slash"，
  // 这里临时换成真实语义再验组合，验完立刻恢复，不影响其它用例。
  const realIsSingleKill = ctx.window.CardUtils.isSingleKillCard;
  ctx.window.CardUtils.isSingleKillCard = c => !!c && !c.sweep
    && (c.type === "slash" || /杀$/.test(c.name || ""));
  const shadowPayload = { type: "skill", name: "魔王千影杀",
    skipDamageModify: true, ignoreResponse: true, _evaShadowSlash: true };
  const shadowNoTear = S.modifyOutgoingDamage(
    state, eva, state.battle.allies[1], 60, shadowPayload);
  const slashStillTear = S.modifyOutgoingDamage(
    state, eva, state.battle.allies[1], 60, { ...slash });
  ctx.window.CardUtils.isSingleKillCard = realIsSingleKill;
  check("B", "B17 341 千影杀技能载荷不被撕裂伤口翻倍；实体杀仍正常翻倍",
    shadowNoTear === 60 && slashStillTear === 120,
    { shadowNoTear, slashStillTear });

  // 341 ②：敌方 AI 复用带旧手动标记的牌，应忽略标记、仍自动采样一名。
  const foeActor = { uid: "f0", name: "敌方AI", side: "enemy", ai: "tenri_eva",
    hp: 1000, maxHp: 1000, stats: { attack: 60, magic: 45 }, hand: [], block: 0 };
  const staleState = { battle: { allies: [mkEnemy("a1", 1000), mkEnemy("a2", 1000)],
    enemies: [foeActor] } };
  damages.length = 0; logs.length = 0;
  S.chainExtraTarget(staleState, foeActor, staleState.battle.allies[0],
    { ...slash, _evaMantisPlayerChoice: true,
      _evaMantisExtraUid: "已阵亡的旧uid" }, dmg, {});
  check("B", "B18 341 敌方 AI 复用带旧手动标记的牌：仍自动采样一名额外目标",
    damages.length === 1 && damages[0].t.uid === "a2"
    && logs.some(l => /迅捷螳螂刀触发/.test(l)),
    { damages: damages.map(d => d.t.uid), logs: logs.slice(0, 3) });

  // 341 ③：draw() 带非枚举 drawSignal，牌库空 / 只摸到 1 张时战报写实数。
  const signaled = (cards, n) => {
    Object.defineProperty(cards, "drawSignal",
      { value: { drawn: n }, enumerable: false, configurable: true, writable: true });
    return cards;
  };
  const mwActor = { uid: "mw", name: "玩家", side: "ally",
    hand: [{ name: "愈魔瓶", type: "consume" }, { name: "物资补给", type: "consume" }],
    stats: { bloodlust: 2 }, intent: 0, usedEvaMasterworkTurn: null, discard: [] };
  const mwState = { battle: { turn: 11 } };
  logs.length = 0;
  S.useMasterwork(mwState, mwActor, { name: "魔王名器" },
    { draw: () => signaled([], 0) });
  const emptyLog = logs.slice(), emptyIntent = mwActor.intent;
  logs.length = 0;
  mwState.battle.turn = 12;
  mwActor.hand = [{ name: "愈魔瓶", type: "consume" },
    { name: "物资补给", type: "consume" }];
  S.useMasterwork(mwState, mwActor, { name: "魔王名器" },
    { draw: () => signaled([{ name: "牌A" }], 1) });
  check("B", "B19 341 魔王名器战报写实际摸牌数：空牌库摸0张、只摸到1张写1张",
    emptyLog.some(l => /弃置2张消耗牌，摸0张牌/.test(l))
    && emptyIntent === 2
    && logs.some(l => /弃置2张消耗牌，摸1张牌/.test(l)),
    { emptyLog, partial: logs.slice() });
  // 342：clearPlayFlags 清标记后，同一牌对象可重新计数；连锁优先用透传伤害基数。
  load("src/original/battle-card-cleanup.js");
  const reuseCard = { ...slash };
  const reuseEva = { id: "tenri_eva", ai: "tenri_eva", uid: "e1", name: "夏娃重刃",
    side: "enemy", hp: 900, maxHp: 900, intent: 0, block: 0, hand: [], discard: [],
    stats: { attack: 60, magic: 45, bloodlust: 2 },
    skills: [{ name: "撕裂伤口" }, { name: "斯安威斯坦" }, { name: "魔王千影杀" }] };
  const reuseState = { battle: { allies: [], enemies: [reuseEva], turn: 1 } };
  S.afterCardPlayed(reuseState, reuseEva, null, reuseCard);
  const reuseN1 = reuseEva.evaSlashThisTurn;
  ctx.window.BattleCardCleanup.clearPlayFlags(reuseCard);
  const cleared = !reuseCard._evaCounted; // 清标记后、第二次使用前的状态
  S.afterCardPlayed(reuseState, reuseEva, null, reuseCard);
  check("B", "B20 342 出牌收尾清标记后同一杀牌可重新计入千影杀（1→2）",
    reuseN1 === 1 && cleared && reuseEva.evaSlashThisTurn === 2,
    { n1: reuseN1, cleared, n2: reuseEva.evaSlashThisTurn });
  damages.length = 0;
  const chainState = { battle: { allies: [foe("a1", 1000), foe("a2", 1000)],
    enemies: [reuseEva], turn: 1 } };
  S.chainExtraTarget(chainState, reuseEva, chainState.battle.allies[0],
    { ...slash }, ctx.window.BattleSystem.damage, {}, 45);
  check("B", "B21 342 螳螂刀连锁沿用主结算伤害基数（魔力口径 45，不再写死攻击力 60）",
    damages.length === 1 && damages[0].a === 45, damages.slice());
  // 343：注入「按目标判定」的真实语义桩（名刀鬼切按血量 / 圣鹰剑按同目标标记），
  // 验证额外目标用未修正基数重算、不沿用主目标已翻倍的 amount。
  ctx.window.BattleCombatAttackValues = {
    applyTargetRules: (_s, _a, target, _c, amount) =>
      (target.hp < 300 || target._eagleMarked ? amount * 2 : amount),
  };
  const targetState = (uids, hps, markedUid) => {
    const allies = uids.map((uid, i) => {
      const unit = foe(uid, hps[i]);
      if (uid === markedUid) unit._eagleMarked = true;
      return unit;
    });
    return { battle: { allies, enemies: [reuseEva], turn: 40 } };
  };
  damages.length = 0; logs.length = 0;
  const t1 = targetState(["w1", "w2"], [200, 1000]);
  S.chainExtraTarget(t1, reuseEva, t1.battle.allies[0], { ...slash },
    ctx.window.BattleSystem.damage, {}, 120, 60);
  check("B", "B22 343 名刀鬼切：主目标残血翻倍不串给满血额外目标（额外 60，非 120）",
    damages.length === 1 && damages[0].t.uid === "w2" && damages[0].a === 60,
    damages.slice());
  damages.length = 0;
  const t2 = targetState(["x1", "x2"], [1000, 200]);
  S.chainExtraTarget(t2, reuseEva, t2.battle.allies[0], { ...slash },
    ctx.window.BattleSystem.damage, {}, 60, 60);
  check("B", "B23 343 名刀鬼切：额外目标自身残血要吃自己的翻倍（额外 120，非 60）",
    damages.length === 1 && damages[0].t.uid === "x2" && damages[0].a === 120,
    damages.slice());
  damages.length = 0;
  const t3 = targetState(["y1", "y2"], [1000, 1000], "y1");
  S.chainExtraTarget(t3, reuseEva, t3.battle.allies[0], { ...slash },
    ctx.window.BattleSystem.damage, {}, 120, 60);
  check("B", "B24 343 圣鹰剑：只标记主目标时额外目标不跟着翻倍（额外 60，非 120）",
    damages.length === 1 && damages[0].t.uid === "y2" && damages[0].a === 60,
    damages.slice());
})();

const failed = results.filter(r => !r.ok);
console.log(`337/345 夏娃重刃领主 / 三技能 / 两牌两饰品  严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + JSON.stringify(r.d).slice(0, 400) : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own >= 1 && !other ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own >= 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
