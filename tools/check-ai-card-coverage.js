// 309 补充：全库卡牌 AI 覆盖护栏。
// 口径：把 GameDataCards.cardCodex 的每一张牌都喂给敌方 AI 的 tacticMove，
// 在 8 组「合理战况」矩阵里跑两遍——minScore=1（理论上能不能被选）与
// minScore=70（battle-ai.js 主流程真正会选的门槛）。两者都必须至少命中
// 一个场景，否则就是「AI 不会用」：要么评分恒 0，要么补了分支却永远卡在
// fallback 之后。slash 走杀牌规划、response 走自动响应链，单列静态校验。
// 614：魔王城 571/591/606 六张掉落牌此前没进审计（只加载 54 张旧牌），
// 评分链路也漏补分支；现把三个数据源纳入 VM 装配并加 B3/C3/D3 断言。
// REVERT=<组> 精准打红（651 起补研究所装配与 noGhoulAphrodisiac 组）。
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = process.env.REVERT || "";
const D = f => {
  let s = fs.readFileSync(path.join(DIR, f), "utf8");
  const r = REPL[REVERT];
  if (r && r[0] === f) {
    // 值可以是单替换 [old,new]，也可以是多替换 [[old,new],...]：
    // 「空手目标」有两道防线（评分层 0 分 + 目标层不 fallback），
    // 单独撤掉一道不会退化，必须成对撤才能验证双保险确实生效。
    const pairs = Array.isArray(r[1]) ? r[1] : [[r[1], r[2]]];
    for (const [old, next] of pairs) {
      if (!s.includes(old)) throw new Error(`REVERT=${REVERT} 目标未命中：${old.slice(0, 70)}`);
      s = s.replace(old, next);
    }
  }
  return s;
};
const REPL = {
  taunt: ["battle-ai-tactics.js", "    if (card.taunt) {\n      const holder", "    if (false) {\n      const holder"],
  support: ["battle-ai-tactics.js", "    if (card.support) {\n      const partner", "    if (false) {\n      const partner"],
  supportLow: ["battle-ai-tactics.js", "      return 72 + Math.max(0, handLimit(partner)", "      return 42 + Math.max(0, handLimit(partner)"],
  tauntHand: ["battle-ai-tactics.js", [
    ["      if (!holder) return 0;", "      if (false) return 0;"],
    ["      return armed || holder || null;", "      return armed || ctx.targetByPolicy(foes) || actor;"],
  ]],
  targetFallback: ["battle-ai-tactics.js", "      return armed || holder || null;", "      return armed || ctx.targetByPolicy(foes) || actor;"],
  noMermaidFlesh: ["battle-ai-tactics.js",
    "if (card.mermaidFlesh) return hpPct(actor) < .6 ? 82 : 0;",
    "if (false) return hpPct(actor) < .6 ? 82 : 0;"],
  noMermaidHolyWater: ["battle-ai-tactics.js",
    "if (card.mermaidHolyWater) return purifyTarget(team) ? 86 : 0;",
    "if (false) return purifyTarget(team) ? 86 : 0;"],
  noAncientMemory: ["battle-ai-tactics.js",
    "if (card.ancientMemory) {\n      const candidates",
    "if (false) {\n      const candidates"],
  noGhoulAphrodisiac: ["battle-ai-tactics.js",
    "    if (card.ghoulAphrodisiac) {", "    if (false) {"],
  noNewCardBranches: ["battle-ai-tactics.js", [
    ["if (card.pleasureDuel) return duelTarget", "if (false) return duelTarget"],
    ["if (card.pleasureParty) return aliveFoes.length >= 2", "if (false) return aliveFoes.length >= 2"],
  ]],
};
const EXPECT = {
  taunt: ["C"], support: ["C"], supportLow: ["D"],
  tauntHand: ["E"], targetFallback: ["E"],
  noNewCardBranches: ["B", "C", "D"],
  noMermaidFlesh: ["C", "D"], noMermaidHolyWater: ["C", "D"], noAncientMemory: ["C", "D"],
  noGhoulAphrodisiac: ["C", "D"],
};
const results = [];
const check = (g, n, ok, d = "") => results.push({ g, n, ok: !!ok, d });

const sandbox = { console, window: {} };
sandbox.window.window = sandbox.window;
const ctx = vm.createContext(sandbox);
vm.runInContext("window.GameData = { enemies: {} }; var GameEconomy = { shop: { defaultCardPrice: 1000 } }; window.GameEconomy = GameEconomy;", ctx);
["data-cards.js", "data-ruins-content.js",
  // 642 二轮消重后 data-tenri-jamin-content.js 改走 TenriContentRegistry，
  // 独立 VM 夹具必须自己装配该共享模块（643 装配清单纪律），否则顶层就抛错。
  "tenri-content-registry.js", "data-tenri-jamin-content.js",
  // 651：研究所另外三组掉落内容（帕琦琦 / 夏娃 / 食尸鬼领主）此前也漏在审计装配清单外，
  // 与 614/647 同款「没进审计所以没发现【媚药】评分恒 0」。共享 registry 已在上方装配。
  "data-tenri-pakiki-content.js", "data-tenri-eva-content.js", "data-tenri-ghoul-content.js",
  "data-demon-castle-cards.js", "data-demon-castle-boss-cards.js",
  "data-demon-castle-besta-cards.js", "data-demon-castle-mavica-cards.js",
  // 647：633 凯西姆 / 642 盖伊两组掉落牌此前漏在审计装配清单之外，
  // 与 614 同款「没进审计所以没发现评分恒 0」；guy-common 为 damageTactic 同源判据。
  "data-demon-castle-kasim-cards.js", "data-demon-castle-guy-cards.js",
  "demon-castle-guy-common.js",
  "battle-ai-tactics.js"]
  .forEach(f => vm.runInContext(D(f), ctx, { filename: f }));
vm.runInContext(`
  window.CardUtils = {
    isKillCard: c => !!c && (c.type === "slash" || c.isKill),
    isEntitySingleKill: c => !!c && c.type === "slash" && !c.virtual && !c.sweep,
    magicBulletCards: u => (u.hand || []).filter(c => c && !c._pendingDraw),
  };
  window.BattleStatusCards = { isStatus: c => !!(c && c.type === "status"), has: () => false };
  window.RuinsWithererSkills = null; window.RuinsEnemySkills = null;
  window.BattleAIConfig = {};
`, ctx);

const audit = vm.runInContext(`(() => {
  const W = window;
  const codex = W.GameDataCards.cardCodex;
  const slash = { name: "杀（普攻）", type: "slash", suit: "♠" };
  const mk = (uid, side, hp, maxHp, hand, opt = {}) => ({
    uid, side, hp, maxHp, hand, stats: opt.stats || { attack: 20, magic: 15 },
    intent: opt.intent ?? 1, intentMaxBonus: 0, skills: [], block: 0,
    statuses: [], gender: "female", soulChain: false,
  });
  const scenes = [];
  scenes.push({ id: "S1", actor: mk("e0", "enemy", 100, 100, [slash]),
    team: [mk("e0", "enemy", 100, 100, [slash]), mk("e1", "enemy", 60, 100, [])],
    foes: [mk("a0", "ally", 100, 100, [slash, { name: "闪", type: "response" }]),
           mk("a1", "ally", 100, 100, [{ name: "闪", type: "response" }])] });
  scenes.push({ id: "S2", actor: mk("e0", "enemy", 100, 100, [slash]),
    team: [mk("e0", "enemy", 100, 100, [slash])], foes: [mk("a0", "ally", 100, 100, [])] });
  scenes.push({ id: "S3", actor: mk("e0", "enemy", 100, 100, []),
    team: [mk("e0", "enemy", 100, 100, []), mk("e1", "enemy", 100, 100, [slash])],
    foes: [mk("a0", "ally", 100, 100, [slash, slash, slash])] });
  scenes.push({ id: "S4", actor: mk("e0", "enemy", 40, 100, [slash], { intent: 0 }),
    team: [mk("e0", "enemy", 40, 100, [slash]), mk("e1", "enemy", 20, 100, [slash])],
    foes: [mk("a0", "ally", 100, 100, [slash, slash]), mk("a1", "ally", 100, 100, [slash])] });
  scenes.push({ id: "S5", actor: mk("e0", "enemy", 80, 100, [slash, slash]),
    team: [mk("e0", "enemy", 80, 100, [slash]), mk("e1", "enemy", 100, 100, [slash]), mk("e2", "enemy", 100, 100, [])],
    foes: [mk("a0", "ally", 100, 100, [slash, { type: "status", name: "眩晕" }]),
           mk("a1", "ally", 100, 100, [slash, slash])] });
  scenes.push({ id: "S6", actor: mk("e0", "enemy", 15, 100, [{ name: "闪", type: "response" }]),
    team: [mk("e0", "enemy", 15, 100, []), mk("e1", "enemy", 100, 100, [])],
    foes: [mk("a0", "ally", 100, 100, [{ name: "闪", type: "response" }, { name: "杀", type: "slash" }])] });
  // S7：敌人全部空手、队友全满手全满血 —— 嘲讽/拆解/偷窃之类必须放弃。
  scenes.push({ id: "S7", actor: mk("e0", "enemy", 100, 100, [slash]),
    team: [mk("e0", "enemy", 100, 100, [slash, slash, slash, slash]),
           mk("e1", "enemy", 100, 100, [slash, slash, slash, slash])],
    foes: [mk("a0", "ally", 100, 100, []), mk("a1", "ally", 100, 100, [])] });
  // S8：3 敌 3 队友、混合受伤与缺牌，尽量覆盖多目标分支。
  scenes.push({ id: "S8", actor: mk("e0", "enemy", 70, 100, [slash, slash]),
    team: [mk("e0", "enemy", 70, 100, [slash]), mk("e1", "enemy", 30, 100, []), mk("e2", "enemy", 100, 100, [])],
    foes: [mk("a0", "ally", 100, 100, [slash, slash]), mk("a1", "ally", 60, 100, [{ name: "闪", type: "response" }]),
           mk("a2", "ally", 100, 100, [slash])] });
  // 620【花妖秘药】：我方有已阵亡的其他角色才可复活，新增专属反向场景。
  scenes.push({ id: "S9", actor: mk("e0", "enemy", 80, 100, [slash]),
    team: [mk("e0", "enemy", 80, 100, [slash]), mk("e1", "enemy", 0, 100, [])],
    foes: [mk("a0", "ally", 100, 100, [slash]),
           mk("a1", "ally", 100, 100, [{ name: "闪", type: "response" }])] });
  // 651：研究所收益场景（3 敌 2 队友、混合手牌），供【媚药】等主动牌覆盖。
  scenes.push({ id: "S11", actor: mk("e0", "enemy", 90, 100, [slash], { intent: 1 }),
    team: [mk("e0", "enemy", 90, 100, [slash]), mk("e1", "enemy", 70, 100, [])],
    foes: [mk("a0", "ally", 100, 100, [slash]), mk("a1", "ally", 80, 100, [{ name: "闪", type: "response" }])] });
  // 647：残血 + 手里有能翻倍的战术牌 + 队友带负面标记与状态牌，
  // 覆盖【人鱼肉】【远古记忆】【人鱼圣水】三张 633/642 掉落牌的收益场景。
  const s10Actor = mk("e0", "enemy", 40, 100,
    [{ name: "淫肉派对", type: "tactic", pleasureParty: true }]);
  const s10Ally = mk("e1", "enemy", 100, 100, [{ name: "眩晕", type: "status" }]);
  s10Ally.statuses = ["毒"];
  scenes.push({ id: "S10", actor: s10Actor,
    team: [s10Actor, s10Ally],
    foes: [mk("a0", "ally", 100, 100, [slash]), mk("a1", "ally", 100, 100, [])] });
  function buildCtx(sc) {
    const { actor, team, foes } = sc;
    const alive = us => (us || []).filter(u => u && u.hp > 0);
    const visible = u => (u?.hand || []).filter(c => c && !c._pendingDraw).length;
    const handLimit = () => 4;
    const otherAlly = () => team.find(u => u.uid !== actor.uid && u.hp > 0) || null;
    const withHand = us => (us || []).find(u => u.hp > 0 && visible(u) > 0) || null;
    return {
      alive, hpPct: u => (u?.hp || 0) / (u?.maxHp || 1), visible, handLimit,
      healTarget: us => alive(us).filter(u => u.hp < u.maxHp)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] || null,
      lowHandAllies: us => alive(us).filter(u => visible(u) < handLimit(u)),
      withHand, hasDodge: u => (u?.hand || []).some(c => c && c.name === "闪"),
      keyCount: u => (u?.hand || []).filter(c => c && c.type === "tactic").length,
      stat: (u, k) => u?.stats?.[k] || 0, slashScore: () => 40,
      slashTarget: () => alive(foes)[0] || null,
      magicBulletTarget: (_a, us) => withHand(alive(us)) || null,
      borrowPartner: () => otherAlly(), otherAlly, comboPartner: () => otherAlly(),
      targetByPolicy: us => alive(us || foes)[0] || null,
      topBy: (arr, f) => (arr || []).slice().sort((a, b) => f(b) - f(a))[0] || null,
      hasBasicKill: u => (u?.hand || []).some(c => c && c.type === "slash"),
      hasMagicKill: () => false, singleKill: c => !!c && c.type === "slash" && !c.sweep,
      ensureSlash: () => slash,
      // 618：冰哈酒评分与 canPlay 单一真相源对齐，VM 装配同源 stub——
      // 淫气 0 的实体杀牌不可打出、给 1 点淫气即可打出（冰哈酒要解锁的牌）。
      canPlay: (a, c) => !!c && !(c.type === "slash" && !c.noIntentCost
        && (a.intent || 0) <= 0),
    };
  }
  const run = (card, sc, minScore) => {
    const c = buildCtx(sc);
    const test = JSON.parse(JSON.stringify(card));
    try { return !!W.BattleAITactics.tacticMove(c, sc.actor, sc.team, sc.foes,
      [test], c.ensureSlash, minScore); } catch (e) { return false; }
  };
  const rows = codex.map(def => {
    const card = { ...def };
    ["suits", "suitsText", "source", "enemy"].forEach(k => delete card[k]);
    const active = ["tactic", "consume", "obstacle"].includes(card.type);
    const hit1 = active ? scenes.filter(sc => run(card, sc, 1)).map(sc => sc.id) : [];
    const hit70 = active ? scenes.filter(sc => run(card, sc, 70)).map(sc => sc.id) : [];
    const s7 = active ? run(card, scenes[6], 70) : false;
    return { name: def.name, type: def.type, active, hit1, hit70, s7,
      effects: Object.keys(def).filter(k => ![
        "name","type","price","suits","text","suitsText","source","enemy","power","scale",
        "attackType","magicDamage","targetless","allyTarget","excludeSelf","responseKind",
        "sweep","fixedRepeats","ignoreResponse","healScale","clashResponse",
        "chainBySlash","vulnerable","allyDrawCards","charge",
      ].includes(k)) };
  });
  return { rows, sceneIds: scenes.map(s => s.id) };
})()`, ctx);

const active = audit.rows.filter(r => r.active);
const never = active.filter(r => !r.hit1.length);
const lowOnly = active.filter(r => r.hit1.length && !r.hit70.length);
const responses = audit.rows.filter(r => r.type === "response");
const slashes = audit.rows.filter(r => r.type === "slash");

// ---------- A 数据源覆盖 ----------
check("A", "A1 全库卡牌枚举完整（651 起 72 张，含研究所 8 张与魔王城 12 张）",
  audit.rows.length === 72 && active.length === 37
  && slashes.length === 28 && responses.length === 7,
  `total=${audit.rows.length} active=${active.length} slash=${slashes.length} response=${responses.length}`);
check("A", "A2 场景矩阵 11 组，含「敌人全部空手」S7、「已阵亡队友」S9、「残血/负面标记/战术牌」S10 与「研究所收益」S11",
  audit.sceneIds.length === 11 && audit.sceneIds.includes("S7")
  && audit.sceneIds.includes("S9") && audit.sceneIds.includes("S10")
  && audit.sceneIds.includes("S11"), audit.sceneIds.join("/"));
check("A", "A3 杰明两张掉落牌都在 cardCodex 里且是主动牌",
  ["嘲讽", "支援"].every(n => active.some(r => r.name === n)));
check("A", "A4 614 魔王城六张掉落牌全部纳入审计（4 主动 + 2 杀牌）",
  ["淫斗", "淫肉派对", "速杀", "整理箱", "暗杀", "冰哈酒"]
    .every(n => audit.rows.some(r => r.name === n))
  && ["淫斗", "淫肉派对", "整理箱", "冰哈酒"].every(n => active.some(r => r.name === n))
  && ["速杀", "暗杀"].every(n => slashes.some(r => r.name === n)));

check("A", "A5 620 玛薇卡两张掉落牌纳入审计且花妖秘药只在有阵亡队友时评分",
  ["风杀", "花妖秘药"].every(n => audit.rows.some(r => r.name === n))
  && slashes.some(r => r.name === "风杀")
  && (active.find(r => r.name === "花妖秘药")?.hit1.join("/") || "") === "S9"
  && (active.find(r => r.name === "花妖秘药")?.hit70.join("/") || "") === "S9");
check("A", "A6 647 633/642 四张掉落牌全部纳入审计（3 主动 + 1 杀牌）",
  ["人鱼肉", "人鱼圣水", "远古记忆", "狂野杀"].every(n => audit.rows.some(r => r.name === n))
  && ["人鱼肉", "人鱼圣水", "远古记忆"].every(n => active.some(r => r.name === n))
  && slashes.some(r => r.name === "狂野杀"));
check("A", "A7 651 研究所 8 张掉落牌全部纳入审计（3 主动 + 1 障碍/消耗 + 3 杀牌）",
  ["淫杀", "零头小利", "嘲讽", "支援", "拳斗杀", "大乱杀", "投掷粪球", "媚药"]
    .every(n => audit.rows.some(r => r.name === n))
  && ["零头小利", "嘲讽", "支援", "投掷粪球", "媚药"].every(n => active.some(r => r.name === n))
  && ["淫杀", "拳斗杀", "大乱杀"].every(n => slashes.some(r => r.name === n)));

// ---------- B 评分分支静态存在 ----------
{
  const src = fs.readFileSync(path.join(DIR, "battle-ai-tactics.js"), "utf8");
  const referenced = new Set([...src.matchAll(/card\.([A-Za-z][A-Za-z0-9_]*)/g)].map(m => m[1]));
  // 每张主动牌至少有一个效果字段被 tacticScore/tacticTarget/tacticMove 引用。
  const orphan = active.filter(r => r.name !== "支援" && r.name !== "嘲讽"
    && !r.effects.some(k => referenced.has(k)));
  check("B", "B1 每张主动牌至少有一个效果字段被 AI 评分链引用",
    orphan.length === 0, orphan.map(r => r.name + ":" + r.effects.join(",")).join(" | "));
  check("B", "B3 614 魔王城 4 张主动牌效果字段都进入 AI 评分链",
    ["pleasureDuel", "pleasureParty", "organizeBox", "iceHaLiquor"]
      .every(k => referenced.has(k)), [...referenced].filter(k => k[0] === "_").join(","));
  check("B", "B4 647 三张新牌效果字段都进入 AI 评分链",
    ["mermaidFlesh", "mermaidHolyWater", "ancientMemory"]
      .every(k => referenced.has(k)), [...referenced].filter(k => k[0] === "_").join(","));
  check("B", "B5 651 研究所牌效果字段都进入 AI 评分链",
    ["smallProfit", "taunt", "support", "statusKey", "ghoulAphrodisiac"]
      .every(k => referenced.has(k)), [...referenced].filter(k => k[0] === "_").join(","));
  check("B", "B2 嘲讽与支援各有 tacticScore / tacticTarget / tacticMove 三处分支",
    /if \(card\.taunt\) \{/.test(src) && /if \(card\.support\) \{/.test(src)
    && /card\._supportCard = weak/.test(src) && (src.match(/if \(card\.taunt\) \{/g) || []).length === 2
    && (src.match(/if \(card\.support\) \{/g) || []).length === 2);
}

// ---------- C 理论可达（minScore=1） ----------
{
  check("C", "C1 没有任何主动牌评分恒 0（AI 完全不会用）",
    never.length === 0, never.map(r => r.name).join("/"));
  check("C", "C3 614 魔王城 4 张主动牌都不评分恒 0、可被 tacticMove 选中",
    ["淫斗", "淫肉派对", "整理箱", "冰哈酒"].every(n => (active.find(r => r.name === n)?.hit1.length || 0) > 0),
    ["淫斗", "淫肉派对", "整理箱", "冰哈酒"].map(n => n + "=" + (active.find(r => r.name === n)?.hit1.join("/") || "0")).join(" "));
  check("C", "C4 647 三张新牌都不评分恒 0、可被 tacticMove 选中",
    ["人鱼肉", "人鱼圣水", "远古记忆"].every(n => (active.find(r => r.name === n)?.hit1.length || 0) > 0),
    ["人鱼肉", "人鱼圣水", "远古记忆"].map(n => n + "=" + (active.find(r => r.name === n)?.hit1.join("/") || "0")).join(" "));
  check("C", "C5 651 研究所 5 张主动牌都不评分恒 0、可被 tacticMove 选中",
    ["零头小利", "嘲讽", "支援", "投掷粪球", "媚药"]
      .every(n => (active.find(r => r.name === n)?.hit1.length || 0) > 0),
    ["零头小利", "嘲讽", "支援", "投掷粪球", "媚药"].map(n => n + "=" + (active.find(r => r.name === n)?.hit1.join("/") || "0")).join(" "));
  check("C", "C2 嘲讽与支援都能被 tacticMove 选中",
    ["嘲讽", "支援"].every(n => active.find(r => r.name === n)?.hit1.length > 0),
    ["嘲讽", "支援"].map(n => n + "=" + (active.find(r => r.name === n)?.hit1.join("/") || "0")).join(" "));
}

// ---------- D 主流程可达（minScore=70） ----------
{
  check("D", "D1 没有任何主动牌只卡在 70 门槛之下（补了分支却不会主动用）",
    lowOnly.length === 0, lowOnly.map(r => `${r.name}(${r.hit1.join("/")})`).join(" | "));
  check("D", "D3 614 魔王城 4 张主动牌都跨过主流程 70 门槛（补了分支就会用）",
    ["淫斗", "淫肉派对", "整理箱", "冰哈酒"].every(n => (active.find(r => r.name === n)?.hit70.length || 0) > 0),
    ["淫斗", "淫肉派对", "整理箱", "冰哈酒"].map(n => n + "=" + (active.find(r => r.name === n)?.hit70.join("/") || "0")).join(" "));
  check("D", "D4 647 三张新牌都跨过主流程 70 门槛（补了分支就会用）",
    ["人鱼肉", "人鱼圣水", "远古记忆"].every(n => (active.find(r => r.name === n)?.hit70.length || 0) > 0),
    ["人鱼肉", "人鱼圣水", "远古记忆"].map(n => n + "=" + (active.find(r => r.name === n)?.hit70.join("/") || "0")).join(" "));
  check("D", "D5 651 研究所 5 张主动牌都跨过主流程 70 门槛（媚药 72 分）",
    ["零头小利", "嘲讽", "支援", "投掷粪球", "媚药"]
      .every(n => (active.find(r => r.name === n)?.hit70.length || 0) > 0),
    ["零头小利", "嘲讽", "支援", "投掷粪球", "媚药"].map(n => n + "=" + (active.find(r => r.name === n)?.hit70.join("/") || "0")).join(" "));
  check("D", "D2 支援评分基础 72 踩过主流程门槛",
    active.find(r => r.name === "支援")?.hit70.length > 0,
    "支援 hit70=" + (active.find(r => r.name === "支援")?.hit70.join("/") || "0"));
}

// ---------- E 嘲讽空手目标（S7 反向） ----------
{
  const taunt = active.find(r => r.name === "嘲讽");
  check("E", "E1 敌人全部空手时嘲讽在 S7 不被 AI 选中",
    taunt && !taunt.s7, "嘲讽 S7=" + !!taunt?.s7);
  check("E", "E2 拆解/偷窃等需要手牌的牌在 S7 同样不选（口径一致）",
    ["拆解", "偷窃", "魔弹特攻"].every(n => !active.find(r => r.name === n)?.s7));
  const aiSrc = D("battle-ai-tactics.js");
  check("E", "E3 评分层：没有有牌敌人时嘲讽直接 0 分",
    /if \(!holder\) return 0;/.test(aiSrc));
  check("E", "E5 647 无收益场景不放三张新牌（满血不吃人鱼肉 / 无标记不净化 / 无战术牌不蓄力）",
    !active.find(r => r.name === "人鱼肉")?.hit70.includes("S1")
    && !active.find(r => r.name === "人鱼圣水")?.s7
    && !active.find(r => r.name === "远古记忆")?.hit70.includes("S3"));
  check("E", "E4 目标层：嘲讽绝不 fallback 到空手敌人或自己",
    /return armed \|\| holder \|\| null;/.test(aiSrc)
    && !/card\.taunt[\s\S]{0,300}ctx\.targetByPolicy\(foes\) \|\| actor/.test(aiSrc));
}

// ---------- F 非主动牌通路 ----------
{
  const chain = ["battle-combat-responses.js", "battle-damage-resolution.js",
    "battle-dodge-response.js", "battle-manual-continuation.js",
    "battle-ai-helpers.js", "battle-card-tactics.js"]
    .map(f => fs.readFileSync(path.join(DIR, f), "utf8")).join("\n");
  const miss = responses.filter(r => !r.effects.some(k => chain.includes(k)));
  check("F", "F1 7 张响应牌效果字段都在自动响应链里有引用",
    responses.length === 7 && miss.length === 0,
    miss.map(r => r.name + ":" + r.effects.join(",")).join(" | "));
  check("F", "F2 28 张杀牌统一走 slash 规划（type=slash 即入候选，含研究所 3 张与魔王城速杀/暗杀/风杀/狂野杀）",
    slashes.length === 28 && slashes.every(r => r.type === "slash"));
}

const failed = results.filter(r => !r.ok);
const byGroup = {};
results.forEach(r => { (byGroup[r.g] ||= []).push(r); });
console.log(`全库卡牌 AI 覆盖护栏  通过 ${results.length - failed.length} / ${results.length}`
  + `  （卡牌 ${audit.rows.length} / 主动 ${active.length} / 场景 ${audit.sceneIds.length}）`);
Object.keys(byGroup).sort().forEach(g =>
  console.log(`  ${g}: ${byGroup[g].filter(r => r.ok).length}/${byGroup[g].length}` +
    (REVERT && EXPECT[REVERT]?.includes(g) ? "  ← REVERT 目标组" : "")));
failed.forEach(r => console.log(`  ✘ ${r.g} ${r.n}${r.d ? " — " + r.d : ""}`));
if (REVERT) {
  const hit = failed.some(r => EXPECT[REVERT]?.includes(r.g));
  console.log(hit ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL`);
  process.exit(hit ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
