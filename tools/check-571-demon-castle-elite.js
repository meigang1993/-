// 571 魔王城精英怪四大将普雷希护栏（静态 + VM 真实执行 + REVERT 反向矩阵）
// 用户稿落地 + 「欲就是淫」长期口径 + 管家手册 / 讨伐任务同步 + 防行数（<190）。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  elite: read(S + "data-demon-castle-elite.js"),
  skills: read(S + "demon-castle-elite-skills.js"),
  cards: read(S + "data-demon-castle-cards.js"),
  effects: read(S + "demon-castle-card-effects.js"),
  relics: read(S + "data-demon-castle-relics.js"),
  world: read(S + "data-world.js"),
  dungeon: read(S + "dungeon-enemies.js"),
  globals: read(S + "runtime-globals.js"),
  bundles: JSON.parse(read("tools/publish-bundles.json")),
  notice: read(S + "update-notice-recent.js"),
  lines: read(S + "battle-line-data.js"),
  intro: read(S + "battle-line-intro.js"),
  combat: read(S + "battle-combat-card-effects.js"),
  hooks: read(S + "enemy-damage-hooks.js"),
  ai: read(S + "battle-ai.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  setup: read(S + "battle-setup.js"), turnstate: read(S + "battle-turn-state.js"),
  once: read(S + "skill-once-per-turn.js"),
};
const INJECTS = require("./check-571-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const NEW = ["data-demon-castle-elite.js", "demon-castle-elite-skills.js",
  "data-demon-castle-cards.js", "demon-castle-card-effects.js", "data-demon-castle-relics.js"];
const manifest = Object.values(f.bundles).flat();

// A 静态与装配
check("A1 五个新文件都在 bundle 清单、各自唯一 window 全局名已登记",
  NEW.every(n => manifest.includes(n) && manifest.filter(x => x === n).length === 1)
  && ["GameDataDemonCastleElite", "DemonCastleEliteSkills", "GameDataDemonCastleCards",
      "DemonCastleCardEffects", "GameDataDemonCastleRelics"].every(n => has(f.globals, `"${n}"`)));
check("A2 防行数：5 个新文件与全部被改挂点文件均 ≤189 行",
  [...NEW, "dungeon-enemies.js", "battle-combat-card-effects.js", "battle-ai.js",
   "battle-line-intro.js", "battle-line-data.js", "enemy-damage-hooks.js"].every(n =>
    read(S + n).split("\n").length <= 189));
check("A3 精英怪数值与用户稿一致、ref=preshi 复用 PreshiSkills、立绘/BGM 在位",
  ["hp: 820", "attack: 51", "magic: 65", "speed: 64", "bloodlust: 1", "handLimit: 4",
   "drawPerTurn: 1", "initialDraw: 1", 'ref: "preshi"',
   "four-general-preshi.362cfd40.webp", "four-general-preshi.ffee1de4.ogg"]
   .every(x => has(f.elite, x))
  && fs.existsSync(path.join(ROOT, "publish/assets/demon-castle-enemies/four-general-preshi.362cfd40.webp"))
  && fs.existsSync(path.join(ROOT, "publish/assets/new-bgm/four-general-preshi.ffee1de4.ogg")));
check("A4 三技能 + 女王榨取/女王调教 AI 逻辑 + 10 句贝丝妲在队特殊对话",
  ["女王威压", "女王榨取", "女王调教", "限定技", "优先对友方男性角色发动",
   "蓄力+单体【杀】", "specialDialogue"].every(x => has(f.elite + f.skills, x))
  && (f.elite.match(/\["普雷希"|\["贝丝妲"/g) || []).length === 10
  && has(f.intro, "bestaIntro(preshi, besta)") && has(f.lines, "four_general_preshi:"));
check("A5 「欲就是淫」：新牌名淫斗/淫肉派对、新文件零欲字牌名、杀意按淫气落地",
  has(f.cards, '"淫斗"') && has(f.cards, '"淫肉派对"') && has(f.effects, "【淫杀】")
  && ![f.elite, f.skills, f.cards, f.effects, f.relics].some(s =>
    ["欲杀", "欲斗", "欲肉", "杀意"].some(x => s.includes(x)))
  && has(f.cards, "price: 4000") && has(f.relics, '"魅魔女王鞭": {')
  && has(f.relics, "魅魔女王母乳") && has(f.relics, "void: true") === false);
check("A6 管家手册 / 讨伐任务链路：分组末尾追加精英、eliteUnlocks 登记普雷希",
  has(f.world, "GameDataDemonCastleEnemies.concat(window.GameDataDemonCastleElite || [], window.GameDataDemonCastleBoss || [])")
  && has(f.cards, "C.eliteUnlocks.four_general_preshi")
  && has(f.dungeon, "window.GameDataDemonCastleEliteGroup, window.GameDataDemonCastleMavicaGroup,")
  && has(f.elite, "window.GameDataDemonCastleEliteGroup =")
  && has(f.relics, 'enemy: "four_general_preshi"'));
check("A7 六处挂点与台词/公告/catalog/四处记忆同步",
  has(f.combat, "queenTraining || card.pleasureDuel || card.pleasureParty || card.queenMilk")
  && has(f.hooks, "afterTrainingDamage") && has(f.hooks, "whipAfterDamage")
  && has(f.ai, "DemonCastleEliteSkills?.aiMove")
  && has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1
  && has(f.catalog, '"check-571-demon-castle-elite.js"')
  && has(f.catalog, '"test-571-demon-castle-elite-live.js"')
  && ["571 魔王城精英怪", "§571", "571 elite (canonical)"].every((x, i) =>
    has([f.agents, f.diary, f.english][i], x)));

// B VM 真实执行（数据表 + 卡牌装配 + 饰品合入 + 技能模块）
let box = null, err = "";
try {
  const ctx = { window: {}, console };
  ctx.window.GameDataCards = { cardFields: d => ({ name: d.name, price: d.price || 0,
    type: d.type, suitsText: "" }), eliteCards: [], marketCards: [], cardCodex: [], eliteUnlocks: {} };
  ctx.window.GameDataRelics = {};
  ctx.window.CardUtils = { isEntityCard: c => !!c && !c.virtual,
    isSingleKill: c => !!c && /杀/.test(c.name || ""),
    isKillCard: c => !!c && /杀/.test(c.name || "") };
  ctx.window.BattleAIHelpers = {}; ctx.window.BattleLog = { add: () => {} };
  ctx.window.BattleLines = { skill: () => null };
  ctx.window.MieryulaTimeStop = { isSkillDisabled: () => false };
  ctx.window.BattleSystem = { draw: () => 1 };
  ctx.window.BattleCards = { put: () => null };
  ctx.window.TenriPakikiCore = { pleasureCard: n => ({ name: n }) };
  ctx.window.RelicSystem = { hasEquipped: () => false };
  vm.createContext(ctx);
  const sources = { "data-demon-castle-elite.js": f.elite,
    "demon-castle-elite-skills.js": f.skills, "data-demon-castle-cards.js": f.cards,
    "data-demon-castle-relics.js": f.relics, "demon-castle-card-effects.js": f.effects };
  Object.entries(sources).forEach(([n, code]) =>
    vm.runInContext(code, ctx, { filename: n }));
  box = ctx;
} catch (e) { err = String(e.stack || e.message).slice(0, 300); }
const W = box?.window;
check("B1 VM 精英怪 1 只、技能 3 个、对话 10 句；女王调教标记与 AI 真实可执行",
  !!W && (() => {
    const e = W.GameDataDemonCastleElite[0];
    const st = { battle: { allies: [{ uid: "a1", side: "ally", hp: 100, hand: [] }],
      enemies: [Object.assign({ uid: "e1", side: "enemy" }, e)] } };
    const preshi = st.battle.enemies[0], foe = st.battle.allies[0];
    const ok = W.DemonCastleEliteSkills.useQueenTraining(st, preshi, foe,
      { queenTraining: true });
    const mv = W.DemonCastleEliteSkills.aiMove(st, preshi, [], [foe],
      [{ name: "杀（普攻）", type: "slash" }], () => true, {});
    return e.skills.length === 3 && e.specialDialogue.length === 10
      && ok && foe.trainedBy === "e1" && mv && mv.target === foe;
  })(), err || "no box");
check("B2 VM 卡牌/饰品装配：2 张牌入商店与掉落、2 件饰品合入、虚无淫杀生成",
  !!W && (() => {
    const C = W.GameDataCards, names = C.eliteCards.map(c => c.name);
    const milk = W.DemonCastleCardEffects.pleasureKill();
    return ["淫斗", "淫肉派对"].every(n => names.filter(x => x === n).length === 4)
      && C.eliteUnlocks.four_general_preshi.length === 2
      && Object.keys(W.GameDataRelics).includes("魅魔女王鞭")
      && Object.keys(W.GameDataRelics).includes("魅魔女王母乳")
      && milk.name === "淫杀";
  })(), err || "no box");
check("A8 检查轮修复链：ref 不被覆盖 / 榨取 active 带复用卡 / stats.handLimit 真消费 / 母乳限一次随回合清零并登记",
  has(f.setup, "ref: e.ref || e.id") && has(f.elite, 'preshiDrain: true')
  && has(f.skills, "source.stats.handLimit = (source.stats.handLimit || 0) + 1;")
  && has(f.skills, 'preshiDrain: true, allyTarget: true, noIntentCost: true')
  && has(f.turnstate, "unit.usedQueenMilk = false;")
  && has(f.once, '["queenMilk", "usedQueenMilk"]'));
check("B3 VM 复用判据与三处修复真实执行：榨取卡优先友方男性 / 调教击杀后 stats.handLimit +1",
  !!W && (() => {
    const e = W.GameDataDemonCastleElite[0];
    const preshi = Object.assign({ uid: "e1", side: "enemy", hand: [],
      stats: { handLimit: 4, bloodlust: 1, magic: 65 } }, e);
    const male = { uid: "a1", side: "enemy", hp: 100, gender: "male", hand: [] };
    const foe = { uid: "a2", side: "ally", hp: 1, gender: "female", hand: [] };
    const st = { battle: { enemies: [preshi, male], allies: [foe] } };
    const drain = W.DemonCastleEliteSkills.aiMove(st, preshi, [], [foe], [], () => true, {});
    W.DemonCastleEliteSkills.useQueenTraining(st, preshi, foe, { queenTraining: true });
    foe.hp = 0;
    const before = preshi.stats.handLimit;
    W.DemonCastleEliteSkills.afterTrainingDamage(st, preshi, foe,
      { name: "杀（普攻）", type: "slash" }, 1, () => {});
    return e.skills[1].type === "active" && e.skills[1].card?.preshiDrain
      && drain?.card?.preshiDrain && drain.target === male
      && preshi.stats.handLimit === before + 1 && preshi.usedQueenTraining === false;
  })(), err || "no box");
const total = 11;
console.log(`CHECK ${pass} / ${total} FAILED ${JSON.stringify(red)}`);
if (REVERT) {
  const exp = (INJECTS.expected[REVERT] || []).sort();
  const got = [...new Set(red)].sort();
  console.log(`REVERT=${REVERT} EXPECTED=${JSON.stringify(exp)} GOT=${JSON.stringify(got)}`);
  console.log(JSON.stringify(exp) === JSON.stringify(got) ? "PRECISE_OK" : "PRECISE_FAIL");
  process.exit(JSON.stringify(exp) === JSON.stringify(got) ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
