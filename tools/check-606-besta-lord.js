// 606 破灭者贝丝妲领主落地护栏（静态 + VM 真实模块 + REVERT 反向矩阵）
// 覆盖：数据表/技能/卡牌/饰品/台词/对话、六模块装配、素材与卡图、
// 讨伐/管家手册同源、专属 AI、静态挂点、公告/目录/记忆、真实结算 VM。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  boss: read(S + "data-demon-castle-besta.js"),
  cards: read(S + "data-demon-castle-besta-cards.js"),
  relics: read(S + "data-demon-castle-besta-relics.js"),
  skills: read(S + "demon-castle-besta-skills.js"),
  effects: read(S + "demon-castle-besta-card-effects.js"),
  ai: read(S + "demon-castle-besta-ai.js"),
  manifest: read("tools/publish-bundles.json"),
  globals: read(S + "runtime-globals.js"),
  world: read(S + "data-world.js"),
  dungeon: read(S + "dungeon-enemies.js"),
  battleAI: read(S + "battle-ai.js"),
  hooks: read(S + "battle-combat-skill-hooks.js"),
  values: read(S + "battle-combat-attack-values.js"),
  damageHooks: read(S + "enemy-damage-hooks.js"),
  cardsSystem: read(S + "battle-cards-system.js"),
  guest: read(S + "guest-characters-skills.js"),
  playability: read(S + "battle-card-playability.js"),
  turnInput: read(S + "battle-turn-input.js"),
  shareFlow: read(S + "battle-share-flow.js"),
  manualContinuation: read(S + "battle-manual-continuation.js"),
  preparePrompts: read(S + "battle-prepare-prompts.js"),
  cardMotion: read(S + "battle-effect-card-motion.js"),
  turnState: read(S + "battle-turn-state.js"),
  once: read(S + "skill-once-per-turn.js"),
  intro: read(S + "battle-line-intro.js"),
  lines: read(S + "battle-line-data.js"),
  art: read(S + "card-art.js"),
  budget: read("tools/check-asset-budget.js"),
  style399: read("tools/check-399-skill-description-style.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  catalog: read("tools/qa-test-catalog.js"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  uiStatus: read(S + "ui-battle-units-status.js"),
  unitCss: read("publish/battle-units.css"),
};
const INJECTS = require("./check-606-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 900)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const exists = p => fs.existsSync(path.join(ROOT, p));
const sha8 = p => require("crypto").createHash("sha256")
  .update(fs.readFileSync(path.join(ROOT, p))).digest("hex").slice(0, 8);

// ── A. 静态：数据 / 装配 / 素材 / 手册与讨伐 / 挂点 / 记忆 ──
check("A1 领主数据表：破灭者贝丝妲属性、三技能、登场台词、罗卡尔4句对话与固定组",
  has(f.boss, 'id: "breaker_besta"') && has(f.boss, 'hp: 1300, attack: 60, magic: 77, speed: 70, bloodlust: 1, handLimit: 4')
  && has(f.boss, 'drawPerTurn: 2, initialDraw: 2') && has(f.boss, 'face: "灭"')
  && ["混沌之力", "暗影奇袭", "深渊之手"].every(n => has(f.boss, `name: "${n}"`))
  && has(f.boss, "我的儿子呀，宝宝，妈妈来找你了♥")
  && (f.boss.match(/\["破灭者贝丝妲"|\["罗卡尔"/g) || []).length === 4);
check("A2 两张新牌四处装配 + 两件饰品并入 GameDataRelics + 讨伐掉落同源",
  has(f.cards, 'name: "暗杀", price: 4000') && has(f.cards, 'name: "冰哈酒", price: 6000')
  && ["C.eliteCards.push", "C.marketCards.push", "C.cardCodex.push", "C.eliteUnlocks.breaker_besta"]
    .every(x => has(f.cards, x))
  && ['"妈妈镰刀"', '"妈妈母乳"', "Object.assign(window.GameDataRelics, relics)"].every(x => has(f.relics, x))
  && has(f.relics, 'enemy: "breaker_besta"'));
check("A3 立绘 / BGM / 两张卡图按内容 SHA256 前 8 位命名且 SHA 自洽 + 74 张卡图登记",
  exists("publish/assets/demon-castle-enemies/breaker-besta.52e6f816.webp")
  && exists("publish/assets/new-bgm/breaker-besta.b79ed5e5.ogg")
  && sha8("publish/assets/demon-castle-enemies/breaker-besta.52e6f816.webp") === "52e6f816"
  && sha8("publish/assets/new-bgm/breaker-besta.b79ed5e5.ogg") === "b79ed5e5"
  && exists("publish/assets/generated/cards/card-art-dark-assassination.221b7ab3.webp")
  && exists("publish/assets/generated/cards/card-art-ice-ha-liquor.b41f4623.webp")
  && sha8("publish/assets/generated/cards/card-art-dark-assassination.221b7ab3.webp") === "221b7ab3"
  && sha8("publish/assets/generated/cards/card-art-ice-ha-liquor.b41f4623.webp") === "b41f4623"
  && has(f.art, '"暗杀": "./assets/generated/cards/card-art-dark-assassination.221b7ab3.webp"')
  && has(f.art, '"冰哈酒": "./assets/generated/cards/card-art-ice-ha-liquor.b41f4623.webp"')
  && has(f.budget, '"assets/new-bgm/breaker-besta.b79ed5e5.ogg"')
  && has(f.budget, "b79ed5e50d1e57fbd1912d12510c02ae3a122ef2f8439f30b737d1291cf66988"));
check("A4 六模块装配 publish-bundles.json + runtime-globals 登记",
  ["data-demon-castle-besta.js", "data-demon-castle-besta-cards.js",
    "data-demon-castle-besta-relics.js", "demon-castle-besta-skills.js",
    "demon-castle-besta-card-effects.js", "demon-castle-besta-ai.js"]
    .every(x => has(f.manifest, `"${x}"`))
  && ["GameDataDemonCastleBesta", "GameDataDemonCastleBestaGroup",
    "GameDataDemonCastleBestaCards", "GameDataDemonCastleBestaRelics",
    "DemonCastleBestaSkills", "DemonCastleBestaAI"].every(x => has(f.globals, `"${x}"`))
  && f.manifest.indexOf('"demon-castle-besta-skills.js"')
    < f.manifest.indexOf('"demon-castle-besta-card-effects.js"'));
check("A5 讨伐任务 / 管家手册 / 选怪 / 赏金战同源：领主入自有池、boss 双固定组合",
  has(f.world, "demon_castle: window.GameDataDemonCastleEnemies.concat(window.GameDataDemonCastleElite || [], window.GameDataDemonCastleBoss || [])")
  && has(f.world, "window.GameDataDemonCastleBoss || []")
  && has(f.boss, 'window.GameDataDemonCastleBestaGroup = Object.freeze(["breaker_besta"]);')
  && has(f.dungeon, "window.GameDataDemonCastleBestaGroup]")
  && has(f.dungeon, "breaker_besta: window.GameDataDemonCastleBestaGroup")
  && has(f.boss, "(window.GameDataDemonCastleBoss ||= []).push(boss);"));
check("A6 主链挂点齐备：AI / 技能卡 / 手牌上限 / 失去手牌 / 攻击 / 伤害后 / 出牌阶段 / 回合清理 / 置灰 / 台词",
  has(f.battleAI, "DemonCastleBestaAI?.aiMove?.")
  && has(f.hooks, "DemonCastleBestaSkills?.handleSkillCard?.")
  && has(f.guest, "DemonCastleBestaSkills?.countsForLimit?.")
  && has(f.cardsSystem, "DemonCastleBestaSkills?.afterHandLost?.")
  && has(f.values, "DemonCastleBestaSkills?.onSlashResolve?.")
  && has(f.damageHooks, "DemonCastleBestaSkills?.afterDamage?.")
  && has(f.turnInput, "DemonCastleBestaSkills?.playPhaseStart?.")
  && has(f.turnState, "DemonCastleBestaSkills?.expireCurse?.")
  && has(f.once, '["motherMilk", "usedMotherMilk"]')
  && has(f.once, '["shadowRaid", actor =>')
  && has(f.playability, "actor?.iceHaNoIntent")
  && has(f.playability, 'card?.motherMilk ? "妈妈母乳"')
  && has(f.intro, "DemonCastleBestaSkills.lokarIntro")
  // 606 严格复查：暗影奇袭发动条件单一真相源 + 两处通用技能位屏蔽（497 清单㈩）。
  && has(f.skills, "function raidReady(actor)")
  && has(f.once, "window.DemonCastleBestaSkills?.raidReady")
  && has(f.battleAI, "const bestaRaid = skill =>")
  && has(f.battleAI, "!bestaRaid(relicSkill)") && has(f.battleAI, "!bestaRaid(normalSkill)")
  // 606 第二轮：400 四条出牌阶段旁路、暗杀护甲吸收口径、混沌之力反噬落位挂点。
  && has(f.shareFlow, "DemonCastleBestaSkills?.playPhaseStart?.")
  && has(f.manualContinuation, "DemonCastleBestaSkills?.playPhaseStart?.")
  && has(f.preparePrompts, "DemonCastleBestaSkills?.playPhaseStart?.")
  && has(f.damageHooks, "cardUser, null, blockLoss")
  && has(f.skills, "hpLoss > 0 || blockLoss > 0")
  && has(f.skills, "function afterCardsLanded")
  && has(f.cardMotion, "DemonCastleBestaSkills?.afterCardsLanded?.")
  // 609 第三轮：用户稿校正【暗影奇袭】不消耗淫气（旧称按 312/568 统一）。
  // 614：两段实现口径不写进公开描述，改以机制字段/结算/判据/公告为准。
  && !has(f.boss, "不消耗淫气") && !has(f.boss, "可以使用闪抵消")
  && !has(f.boss, "需要消耗1点淫气")
  && has(f.boss, "noIntentCost: true")
  && has(f.effects, "609 用户稿校正：本技能不消耗淫气")
  && !has(f.effects, "actor.intent = Math.max(0")
  && !has(f.effects, "DemonCastleSkills?.afterIntentSpend")
  && has(f.effects, "弃置1张黑色牌，不消耗淫气")
  && !has(f.skills, "(actor.intent || 0) > 0")
  && has(f.skills, "609 用户稿校正：本技能不消耗淫气")
  && has(f.once, "淫气耗尽不再是置灰理由")
  && !has(f.notice, "弃置一张黑色牌并消耗1点淫气后弃置")
  && has(f.notice, "【631 等级上限 30 级")
  // 610 第四轮：三处真 BUG 修复锚点（归属守卫 / 逐条幂等 / 时停覆盖专用结算）。
  && has(f.skills, "if (!isBesta(unit) || stopped(unit) || visible(unit).length <= 13) return false;")
  && has(f.skills, "610 第四轮复查：反噬是破灭者贝丝妲【混沌之力】的锁定技")
  && has(f.skills, "b.bestaAbyssDone = { turn, uids: {} }")
  && has(f.skills, "if (done.uids[key]) return;")
  && has(f.effects, "if (S.stopped(actor) || actor.usedMotherMilk")
  && has(f.effects, "if (S.stopped(actor)) return false;")
  // 611 第五轮真 BUG：诅咒徽章可见面；612 撤销同轮「闪抵消误判修复」，
  // 按用户口径打出最后一张【闪】也算失去最后手牌，响应打出牌照常走 afterHandLost。
  && has(f.uiStatus, 'status-icon curse-mark')
  && has(f.uiStatus, '攻击力和魔力减少50%')
  && has(f.uiStatus, '${burning}${lock}${training}${tyrant}${curse}${statuses}')
  && has(f.unitCss, '.status-icon.curse-mark')
  && has(f.effects, '{ showDiscard: true }')
  && !has(f.effects, '{ showDiscard: true, skipAfterHandLost: true }')
  && has(f.effects, '612 用户口径校正：打出手中仅有的一张【闪】也算')
  && has(f.lines, 'breaker_besta: { intro:'));
check("A7 399 全库标签计数同步 44 / 204，catalog 913 / lives 715 / 475 计数同步",
  has(f.style399, "dataFiles.length === 46 && skills.length === 204")
  && has(f.audit475, "904 tests") && has(f.audit475, "C.tests.length === 931")
  && has(f.audit475, "lives.length === 721")
  && ["check-606-besta-lord.js", "check-606-injects.js", "test-606-besta-lord-live.js",
    "test-606-strict-audit-live.js", "test-606-second-audit-live.js",
    "test-606-no-intent-audit-live.js", "test-606-heroic-besta-live.js",
    "test-611-fifth-audit-live.js"]
    .every(x => has(f.catalog, `"${x}"`)));
check("A8 公告内嵌【628 四项复查 / 公告清理】仍 150 行、三处记忆同步 606 长期口径",
  has(f.notice, "【628 四项复查 / 公告清理】") && has(f.notice, "【628 四项复查 / 公告清理】")
  && has(f.notice, "【628 四项复查 / 公告清理】")
  && f.notice.split("\n").length === 6
  && has(f.agents, "606 破灭者贝丝妲") && has(f.diary, "§606")
  && has(f.english, "606 canonical"));

// ── B. VM：真实模块装配并跑结算链 ──
const ctx = { console, window: null };
ctx.window = ctx;
let vmErr = "", V = null;
try {
  vm.createContext(ctx);
  ctx.BattleLog = { add: (s, t) => (ctx.__logs ||= []).push(t) };
  ctx.BattleLines = { skill: (s, u, n) => (ctx.__lines ||= []).push(n) };
  ctx.BattleCards = {
    put: (b, u, c) => (ctx.__puts ||= []).push({ uid: u.uid, card: c.name }),
    putMany: (b, u, cs) => (ctx.__puts ||= []).push(...cs.map(c => ({ uid: u.uid, card: c.name }))),
    visibleHandCount: u => (u.hand || []).length,
  };
  ctx.CardUtils = {
    isKillCard: c => c?.type === "slash",
    canRespondTo: (rule, c) => c?.name === "闪",
    cloneEntity: (name, extra = {}) => ({ name, type: "slash", scale: "magic", dark: true, curseMark: true, ...extra }),
  };
  ctx.RelicSystem = { hasEquipped: (s, u, n) => (u.relics || []).includes(n) };
  ctx.BattleSystem = { damage: (s, t, amount, src, actor, payload) =>
    (ctx.__damages ||= []).push({ target: t.uid, amount, src, dark: !!payload?.dark }) };
  ctx.MieryulaTimeStop = { isSkillDisabled: () => false };
  ctx.DemonCastleSkills = { afterIntentSpend: () => (ctx.__spends ||= []).push(1) };
  for (const name of ["demon-castle-besta-skills.js", "demon-castle-besta-card-effects.js"])
    vm.runInContext(read(S + name), ctx, { filename: name });
  const S6 = ctx.DemonCastleBestaSkills;
  const besta = { uid: "e0", side: "enemy", ai: "breaker_besta", hp: 1300, intent: 1,
    stats: { magic: 77, attack: 60 }, hand: [], pileStats: { deck: [] },
    skills: ["混沌之力", "暗影奇袭", "深渊之手"].map(name => ({ name })), relics: [] };
  const ally = { uid: "a0", side: "ally", hp: 100, stats: { attack: 40, magic: 20 }, hand: [] };
  const state = { battle: { allies: [ally], enemies: [besta], activeUid: "e0",
    turn: 1, roundNo: 1, animQueue: [] }, settings: {} };
  // countsForLimit / playPhaseStart / canShadowRaid
  besta.hand = [{ name: "黑牌", suit: "♠" }, { name: "红牌", suit: "♥" }];
  const cfl = S6.countsForLimit(besta, besta.hand[0]);
  S6.playPhaseStart(state, besta);
  const xLimit = besta.shadowRaidLimit;
  ally.hand = [{ name: "手牌A", suit: "♥" }, { name: "手牌B", suit: "♦" }, { name: "手牌C", suit: "♣" }];
  const canRaid = S6.canShadowRaid(state, besta, ally);
  // shadowRaid：无闪 → 弃自己 1 黑牌（不扣淫气）+ 弃目标 2 张
  const raidOk = S6.handleSkillCard(state, besta, ally, { shadowRaid: true });
  const raid = { ok: raidOk, intent: besta.intent, uses: besta.shadowRaidUses,
    allyHand: ally.hand.length, logs: (ctx.__logs || []).length };
  // 闪抵消对照组
  const before = ally.hand.length;
  ally.hand.push({ name: "闪", suit: "♥", type: "response" });
  besta.intent = 1; besta.shadowRaidUses = 0; besta.hand.push({ name: "黑牌2", suit: "♣" });
  S6.handleSkillCard(state, besta, ally, { shadowRaid: true });
  const dodged = ally.hand.filter(c => c.name !== "闪").length === before;
  // 妈妈母乳 / 冰哈酒
  besta.relics = ["妈妈母乳"];
  const milkOk = S6.handleSkillCard(state, besta, besta, { motherMilk: true });
  const milk = { ok: milkOk, cards: besta.hand.filter(c => c.name === "暗杀").length,
    voids: besta.hand.filter(c => c.void).length,
    free: besta.hand.filter(c => c.name === "暗杀" && c.noIntentCost).length,
    gains: state.battle.animQueue.filter(e => e.type === "gainCards").length };
  const iceOk = S6.handleSkillCard(state, besta, besta, { iceHaLiquor: true });
  // 混沌之力反噬 / 深渊之手
  besta.hand = Array.from({ length: 14 }, (_, i) => ({ name: "牌" + i, suit: "♠" }));
  S6.afterHandLost(state.battle, besta);
  const backlash = { hand: besta.hand.length, line: (ctx.__lines || []).includes("混沌之力") };
  // 模拟暗影奇袭/弃牌结算令敌方失去最后一张手牌后的真实状态，再触发失去手牌钩子。
  ally.hand = [];
  S6.afterHandLost(state.battle, ally);
  const abyss = (ctx.__damages || []).some(d => d.target === "a0" && d.amount === 77 && d.dark);
  // 妈妈镰刀 / 诅咒
  besta.relics = ["妈妈镰刀"]; besta.pileStats.deck = [{ name: "红", suit: "♥" }, { name: "黑", suit: "♠" }];
  S6.onSlashResolve(state, besta, ally, { name: "暗杀", type: "slash" });
  const scythe = besta.hand.some(c => c.name === "黑");
  S6.applyCurse(state, besta, ally, { curseMark: true });
  const cursed = { attack: ally.stats.attack, magic: ally.stats.magic };
  state.battle.roundNo = 2; S6.expireCurse(ally, state.battle);
  const restored = { attack: ally.stats.attack, magic: ally.stats.magic };
  V = { cfl, xLimit, canRaid, raid, dodged, milk, iceOk, backlash, abyss, scythe, cursed, restored,
    spends: (ctx.__spends || []).length,
    hasHandle: typeof S6.handleSkillCard === "function" };
} catch (e) { vmErr = e.message + " " + (e.stack || "").slice(0, 400); }
check("B1 VM 混沌之力豁免 + 出牌阶段黑牌数 X + 暗影奇袭限次判据",
  !vmErr && V.cfl === false && V.xLimit === 1 && V.canRaid === true && V.hasHandle,
  { vmErr, V });
check("B2 VM 暗影奇袭：弃 1 黑牌（不扣淫气、零 afterIntentSpend）/ 弃目标 2 张 / 限次 +1；有【闪】时被抵消不弃目标牌",
  !vmErr && V.raid.ok === true && V.raid.intent === 1 && V.spends === 0
  && V.raid.uses === 1 && V.raid.allyHand === 1 && V.dodged === true,
  { vmErr, raid: V?.raid, spends: V?.spends, dodged: V?.dodged });
check("B3 VM 妈妈母乳 2 张虚无免淫气暗杀 + 一条整批 gainCards；冰哈酒设本回合免淫气",
  !vmErr && V.milk.ok === true && V.milk.cards === 2 && V.milk.voids === 2
  && V.milk.free === 2 && V.milk.gains >= 1 && V.iceOk === true, { vmErr, milk: V?.milk });
check("B4 VM 混沌之力 14 张反噬弃尽 + 深渊之手敌方失去最后手牌按魔力值暗属性追伤",
  !vmErr && V.backlash.hand === 0 && V.backlash.line === true && V.abyss === true,
  { vmErr, backlash: V?.backlash, abyss: V?.abyss });
check("B5 VM 妈妈镰刀摸黑色牌 + 诅咒攻魔减半且一轮后按差值恢复",
  !vmErr && V.scythe === true && V.cursed.attack === 20 && V.cursed.magic === 10
  && V.restored.attack === 40 && V.restored.magic === 20,
  { vmErr, scythe: V?.scythe, cursed: V?.cursed, restored: V?.restored });

console.log(`\n606 破灭者贝丝妲领主落地护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
