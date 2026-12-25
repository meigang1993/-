// 591 魔王城领主魔后艾恩护栏（静态 + VM 真实执行 + REVERT 反向矩阵）
// 用户稿落地 + 双术语零残留 + 管家手册/讨伐任务同步 + 防行数（≤189）。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  boss: read(S + "data-demon-castle-boss.js"),
  skills: read(S + "demon-castle-boss-skills.js"),
  ai: read(S + "demon-castle-boss-ai.js"),
  cards: read(S + "data-demon-castle-boss-cards.js"),
  effects: read(S + "demon-castle-boss-card-effects.js"),
  relics: read(S + "data-demon-castle-boss-relics.js"),
  world: read(S + "data-world.js"), dungeon: read(S + "dungeon-enemies.js"),
  globals: read(S + "runtime-globals.js"),
  bundles: JSON.parse(read("tools/publish-bundles.json")),
  notice: read(S + "update-notice-recent.js"),
  lines: read(S + "battle-line-data.js"), intro: read(S + "battle-line-intro.js"),
  combat: read(S + "battle-combat-card-effects.js"),
  values: read(S + "battle-combat-attack-values.js"),
  hooks: read(S + "enemy-damage-hooks.js"), endphase: read(S + "battle-end-phase.js"),
  bai: read(S + "battle-ai.js"), units: read(S + "ui-battle-units-status.js"),
  infoMarks: read(S + "ui-info-marks.js"), info: read(S + "ui-info.js"),
  battleUnits: read(S + "ui-battle-units.js"),
  css: read("publish/battle-units.css"), once: read(S + "skill-once-per-turn.js"),
  turnstate: read(S + "battle-turn-state.js"),
  catalog: read("tools/qa-test-catalog.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  live: read("tools/test-591-demon-castle-boss-live.js"),
};
const INJECTS = require("./check-591-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const NEW = ["data-demon-castle-boss.js", "demon-castle-boss-skills.js",
  "demon-castle-boss-ai.js", "data-demon-castle-boss-cards.js",
  "demon-castle-boss-card-effects.js", "data-demon-castle-boss-relics.js"];
const manifest = Object.values(f.bundles).flat();

check("A1 六个新文件都在 bundle 清单、七个新 window 全局名已登记",
  NEW.every(n => manifest.includes(n) && manifest.filter(x => x === n).length === 1)
  && ["GameDataDemonCastleBoss", "GameDataDemonCastleBossGroup", "GameDataDemonCastleBossCards",
      "GameDataDemonCastleBossRelics", "DemonCastleBossSkills", "DemonCastleBossAI",
      "DemonCastleBossCardEffects"].every(n => has(f.globals, `"${n}"`)));
check("A2 防行数：六个新文件与全部被改挂点文件均 ≤189 行",
  [...NEW, "data-world.js", "dungeon-enemies.js", "battle-combat-card-effects.js",
   "battle-combat-attack-values.js", "enemy-damage-hooks.js", "battle-end-phase.js",
   "battle-ai.js", "battle-line-intro.js", "battle-line-data.js",
   "ui-battle-units-status.js", "skill-once-per-turn.js", "battle-turn-state.js"]
    .every(n => read(S + n).split("\n").length <= 189));
check("A3 领主数值与用户稿一致、三技能 / 登场台词 / 9 句贝丝妲对话逐字在位",
  ["hp: 1200", "attack: 64", "magic: 75", "speed: 74", "bloodlust: 2",
   "handLimit: 3", "drawPerTurn: 2", "initialDraw: 3", "type: \"boss\"",
   "拉米亚暴虐", "魔天剑制", "回归魔眼", "乖乖的把罗卡尔交出来"].every(x => has(f.boss, x))
  && (f.boss.match(/\["艾恩"|\["贝丝妲"/g) || []).length === 9
  && has(f.intro, "bestaIntro(ein, besta)") && has(f.lines, "demon_queen_ein:"));
check("A4 三技能 AI 逻辑 / 英雄级魔后刺剑 / 限一次登记与回合清零",
  ["优先使用蓄力", "优先使用摸牌类手牌", "英雄级：没有淫气后发动"].every(x => has(f.boss + f.ai + f.relics, x))
  && has(f.bai, "DemonCastleBossAI?.aiMove") && has(f.once, '["magicEye", "usedMagicEye"]')
  && has(f.once, '["queenRapier", "usedQueenRapier"]')
  && has(f.turnstate, "unit.usedMagicEye = false") && has(f.endphase, "clearRapierBonus"));
check("A5 六挂点接线：gatlingRepeats / 速杀伤害 / 魔眼 / 暴虐 / 宝石 / 徽章",
  has(f.values, "DemonCastleBossSkills?.onSlashResolve")
  && has(f.values, "DemonCastleBossCardEffects?.speedKillAmount")
  && has(f.combat, "card.organizeBox || card.queenRapier || card.magicEye")
  && has(f.hooks, "DemonCastleBossSkills?.afterDamage?") && has(f.hooks, "afterDamageTaken")
  && has(f.endphase, "DemonCastleBossSkills?.endTurn")
  && has(f.units, "tyrant-mark") && has(f.css, ".status-icon.tyrant-mark")
  // 599：回归魔眼花色徽章按拉芙【鬼牌狂欢】同款改到头像中央大圆牌，
  // 591 的「9px 魔眼♥ 状态胶囊」口径作废，护栏同步到新单一真相源。
  && has(f.infoMarks, "function magicEyeSuitMark(u)")
  && has(f.infoMarks, "joker-suit-badge magic-eye-suit-badge")
  && has(f.info, "jokerSuitMark, magicEyeSuitMark, artinaSuitMark")
  && (f.battleUnits.match(/I\.magicEyeSuitMark\(/g) || []).length === 2
  && has(f.css, ".joker-suit-badge.magic-eye-suit-badge")
  && !has(f.units, "status-icon magic-eye-suit"));
check("A6 双术语零残留：六个新文件无「杀意」「武将」、公告内嵌【628 四项复查 / 公告清理】仍 150 行",
  ![f.boss, f.skills, f.ai, f.cards, f.effects, f.relics]
    .some(s => ["杀意", "武将"].some(x => has(s, x)))
  && has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1);
check("A7 掉落与讨伐链：速杀 5000 / 整理箱 6000 / eliteUnlocks / enemy / 分组末尾 / BossGroup",
  ["速杀", "price: 5000", "整理箱", "price: 6000", "魔后刺剑", "魔后宝石"]
    .every(x => has(f.cards + f.relics, x))
  && has(f.cards, "C.eliteUnlocks.demon_queen_ein") && has(f.relics, 'enemy: "demon_queen_ein"')
  && has(f.world, "window.GameDataDemonCastleBoss || []")
  && has(f.boss, "GameDataDemonCastleBossGroup =")
  && has(f.dungeon, "demon_queen_ein: window.GameDataDemonCastleBossGroup")
  && has(f.dungeon, "window.GameDataDemonCastleBestaGroup], state)"));
check("A8 catalog 登记 3 项、四处记忆同步、实机覆盖领主链路",
  ["check-591-demon-castle-boss.js", "check-591-injects.js",
   "test-591-demon-castle-boss-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.agents, "591 魔王城领主") && has(f.diary, "## §591")
  && has(f.english, "591 demon castle boss") && has(f.live, "demon_queen_ein"));

// ---------- B VM 真实执行领主机制（不 mock 结算函数本身） ----------
function bossVm(sources) {
  const logs = [], lines = [];
  const ctx = { window: {
    CardUtils: { isEntityCard: c => !!c && c.type !== "skill" && !c.virtual,
      isSingleKill: c => !!c && !c.sweep && c.type === "slash",
      isGroupKillCard: c => !!c && !!c.sweep },
    BattleLog: { add: (s, t) => logs.push(t) },
    BattleLines: { skill: (s, u, n, t) => lines.push(n) },
    MieryulaTimeStop: { isSkillDisabled: () => false },
    BattleStatusCardTriggers: { drawJudge: () => ({ card: { suit: "♠", name: "判定" } }) },
    BattleSystem: { draw: (u, n) => { ctx.draws.push([u.uid, n]);
      for (let i = 0; i < n; i++) u.hand.push({ name: "摸到的牌", type: "consume" }); return 1; } },
    BattleCards: { syncStatusCards: () => {}, afterHandLost: () => {},
      put: (b, u, c, pile) => (u.discard ||= []).push(c) },
    BattleHpValue: { currentStat: (u, k) => u.stats?.[k] || 0 },
    RelicSystem: { hasEquipped: (s, u, n) => (u.relics || []).includes(n) },
  }, console };
  ctx.draws = [];
  vm.createContext(ctx);
  ["demon-castle-boss-skills.js", "demon-castle-boss-ai.js",
   "demon-castle-boss-card-effects.js"].forEach(n => vm.runInContext(sources[n], ctx));
  return { ctx, logs, lines, draws: ctx.draws, W: ctx.window };
}
let V = null;
try { V = bossVm({ "demon-castle-boss-skills.js": f.skills,
  "demon-castle-boss-ai.js": f.ai, "demon-castle-boss-card-effects.js": f.effects }); }
catch (e) { V = { err: String(e.message) }; }
check("B1 VM 暴虐标记叠加与转移：打新目标清原目标、标记数可叠加",
  !V.err && (() => {
    const S = V.W.DemonCastleBossSkills, ein = { uid: "e0", side: "enemy", name: "魔后艾恩",
      skills: [{ name: "拉米亚暴虐" }, { name: "魔天剑制" }, { name: "回归魔眼" }],
      hand: [], stats: {}, relics: [] };
    const a = { uid: "a0", side: "ally", hp: 100 }, b = { uid: "a1", side: "ally", hp: 100 };
    const st = { battle: { allies: [a, b], enemies: [ein] } };
    // 594 口径：「可叠加」指多次出牌，每次出牌用独立 card；同 card 多段不重复叠。
    const mk = () => ({ name: "杀（普攻）", type: "slash" });
    const card = mk();
    S.afterDamage(st, ein, a, card, 10, () => {}, ein);
    S.afterDamage(st, ein, a, card, 10, () => {}, ein);
    const once = S.marks(a, ein) === 1;
    S.afterDamage(st, ein, a, mk(), 10, () => {}, ein);
    const two = S.marks(a, ein) === 2;
    S.afterDamage(st, ein, b, mk(), 10, () => {}, ein);
    return once && two && S.marks(a, ein) === 0 && S.marks(b, ein) === 1;
  })(), V.err);
check("B2 VM 额外结算：单体按暴虐数、群体按♠数、速杀伤害按速度且快则翻倍",
  !V.err && (() => {
    const K = V.W.DemonCastleBossSkills, E = V.W.DemonCastleBossCardEffects;
    const ein = { uid: "e0", side: "enemy", stats: { speed: 74 },
      skills: [{ name: "拉米亚暴虐" }, { name: "魔天剑制" }],
      hand: [{ suit: "♠" }, { suit: "♠" }, { suit: "♥" }], relics: [] };
    const foe = { uid: "a0", side: "ally", tyrantBy: "e0", tyrantMarks: 3,
      stats: { speed: 50 } };
    const st = { battle: { allies: [foe], enemies: [ein] } };
    const single = { name: "杀（普攻）", type: "slash", gatlingRepeats: 1 };
    K.onSlashResolve(st, ein, foe, single);
    const group = { name: "机枪扫杀", type: "slash", sweep: true, gatlingRepeats: 1 };
    K.onSlashResolve(st, ein, null, group);
    return single.gatlingRepeats === 4 && group.gatlingRepeats === 3
      && E.speedKillAmount(st, ein, foe, { speedKill: true }, 0, (u, k) => u.stats[k]) === 148;
  })(), V.err);
check("B3 VM 回归魔眼判定花色 / 同花色受击夺牌 / 魔后宝石回合结束摸牌",
  !V.err && (() => {
    const K = V.W.DemonCastleBossSkills, E = V.W.DemonCastleBossCardEffects;
    const ein = { uid: "e0", id: "demon_queen_ein", side: "enemy", hp: 1200, hand: [], discard: [], stats: {}, relics: ["魔后宝石"],
      skills: [{ name: "回归魔眼" }] };
    const a = { uid: "a0", side: "ally", hand: [{ name: "闪" }], hp: 100 };
    const st = { battle: { allies: [a], enemies: [ein], animQueue: [] } };
    E.resolve(st, ein, null, { magicEye: true }, {});
    K.afterDamageTaken(st, a, ein, { type: "slash", suit: "♠" }, 10);
    const took = ein.hand.length === 1 && ein.magicEyeSuit === "♠";
    const before = V.draws.length;
    K.endTurn(st, a);
    return took && V.draws.slice(before).some(x => x[0] === "e0" && x[1] === 1)
      && V.logs.some(x => /魔后宝石/.test(x));
  })(), V.err);
check("B4 VM 整理箱等量摸牌 / 魔后刺剑上限加成并重置淫气 / AI 三条逻辑",
  !V.err && (() => {
    const E = V.W.DemonCastleBossCardEffects, A = V.W.DemonCastleBossAI;
    const u = { uid: "a0", intent: 0, hand: [{ name: "整理箱", type: "consume" },
      { name: "愈魔瓶", type: "consume" }], discard: [], stats: { bloodlust: 2 },
      relics: ["魔后刺剑"] };
    const st = { battle: { animQueue: [] } };
    E.organizeBox(st, u, { organizeBox: true }, {});
    const boxOk = u.hand.length === 2 && u.discard.length === 2;
    E.queenRapier(st, u, { queenRapier: true }, {});
    const rapierOk = u.intentMaxBonus === 2 && u.intent === 4;
    const ein = { uid: "e0", side: "enemy", intent: 2, hand: [
      { name: "蓄力", charge: 1, _skill: true },
      { name: "杀（普攻）", type: "slash" }],
      skills: [{ name: "拉米亚暴虐" }], stats: {}, relics: [] };
    const marked = { uid: "a0", side: "ally", hp: 100, tyrantBy: "e0", tyrantMarks: 1 };
    const st2 = { battle: { allies: [marked], enemies: [ein] } };
    const move = A.aiMove(st2, ein, [], [marked], ein.hand, () => true, {});
    return boxOk && rapierOk && move?.card?.charge === 1;
  })(), V.err);

console.log(`\n591 魔王城领主护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
