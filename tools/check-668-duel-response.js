// 668【文武决斗还有没有 BUG】复查护栏：攻击力杀牌 / 魔力杀牌能否响应决斗，
// 以及 AI 决斗目标判据与结算链同源修复。旧护栏按 412 起纪律不复用、不改写。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const S = path.join(ROOT, "src", "original");
const read = f => fs.readFileSync(f, "utf8");
const has = (s, x) => s.includes(x);
const REVERT = process.env.REVERT || "";
const INJECTS = require("./check-668-injects.js");
const f = {
  duelSlash: read(path.join(S, "card-duel-slash.js")),
  tactics: read(path.join(S, "battle-ai-tactics.js")),
  cardTactics: read(path.join(S, "battle-card-tactics.js")),
  ivandi: read(path.join(S, "ivandi-common.js")),
  cardUtils: read(path.join(S, "card-utils.js")),
  catalog: read(path.join(ROOT, "tools", "qa-test-catalog.js")),
  audit475: read(path.join(ROOT, "tools", "check-475-memory-test-audit.js")),
  html: read(path.join(ROOT, "publish", "index.html")),
  pkg: read(path.join(ROOT, "electron-entry", "package.json")),
  notice: read(path.join(S, "update-notice-recent.js")),
};
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, note) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { red.push(name.slice(0, 2)); console.log(`❌ ${name}${note !== undefined ? "  ← " + JSON.stringify(note).slice(0, 300) : ""}`); }
};

// ---------- A1 两类杀牌响应判据真相源 ----------
// 669 调整：真相源由牌面元素属性改为伤害基础值（攻击力/魔力），
// 实体模板与虚拟牌带 duelStatKey 显式键；本护栏同步当前形态口径。
check("A1 CardDuelSlash 单一真相源：攻击力/魔力基础值分类、决斗需求与严格相等",
  has(f.duelSlash, 'return window.CardUtils?.damageStatKey?.({}, card) || "";')
  && has(f.duelSlash, 'const key = duelCard?.duelStatKey || duelCard?._ivandiStatKey;')
  && has(f.duelSlash, 'if (key === "attack" || key === "magic") return key;')
  && has(f.duelSlash, 'return duelCard?.magicDuel ? "magic" : duelCard?.duel ? "attack" : "";')
  && has(f.duelSlash, 'return !!need && duelSlashKind(card) === need;')
  && has(f.duelSlash, '不过滤 _pendingDraw'));
// ---------- A2 结算链同源 ----------
check("A2 与我一战 / 魔法对决结算链共用 isDuelSlash、拼杀不过滤待播牌",
  has(f.cardTactics, 'const duelSlash = (card, duelCard) => !!window.CardDuelSlash?.isDuelSlash?.(card, duelCard);')
  && (f.cardTactics.match(/findIndex\(c => duelSlash\(c, card\)\)/g) || []).length === 2
  && has(f.cardTactics, 'function magicDuel(')
  && has(f.cardTactics, 'function duel('));
// ---------- A3 668 修复：AI 决策口径与结算链同源 ----------
check("A3 AI 决斗目标判据走 canClash / CardDuelSlash，四处传 card，淫斗保留旧启发式",
  has(f.tactics, 'const canClash = (ctx, u, card, old) => window.CardDuelSlash?.duelSlashNeed?.(card)')
  && has(f.tactics, 'window.CardDuelSlash.isDuelSlash(c, card)) : old(u)')
  && has(f.tactics, 'if (card.magicDuel) return magicDuelTarget(ctx, foes, card) ? 76 : 0;')
  && has(f.tactics, 'if (card.duel) return duelTarget(ctx, actor, foes, card) ? 92 : 0;')
  && has(f.tactics, 'if (card.magicDuel) return magicDuelTarget(ctx, foes, card);')
  && has(f.tactics, 'if (card.duel) return duelTarget(ctx, actor, foes, card);')
  && has(f.tactics, 'if (card.pleasureDuel) return duelTarget(ctx, actor, foes) || ctx.targetByPolicy(foes) || actor;')
  && !has(f.tactics, 'ctx.hasBasicKill(u) || ctx.hasBasicKill(actor)'));
// ---------- A4 VM 真实执行 AI 战术模块 ----------
const aiVm = (() => {
  try {
  const box = { window: {}, console, Math, Object, Array, Set, Map };
  box.window.window = box.window;
  box.window.CardDuelSlash = {
    duelSlashNeed: c => c?.magicDuel ? "magic" : c?.duel ? "physical" : "",
    isDuelSlash: (c, d) => c?.name === (d?.duel ? "毒杀" : "魅杀"),
  };
  vm.createContext(box);
  vm.runInContext(f.tactics, box);
  const T = box.window.BattleAITactics;
  const ctx = {
    alive: u => (u || []).filter(x => x.hp > 0), visible: u => (u?.hand || []).length,
    topBy: (items, score) => items.reduce((best, x) => !best || score(x) > best.s ? { x, s: score(x) } : best, null)?.x,
    hasBasicKill: u => (u?.hand || []).some(c => c.name === "杀（普攻）"),
    hasMagicKill: u => (u?.hand || []).some(c => c.name === "魔杀"),
    stat: () => 10, hpPct: () => 1,
  };
  const foes = [{ uid: "p", name: "有毒杀", hp: 100, hand: [{ name: "毒杀" }] },
    { uid: "m", name: "有魅杀", hp: 100, hand: [{ name: "魅杀" }] }];
  const ai = { uid: "e", name: "AI", hp: 100, hand: [] };
  const duel = { name: "与我一战", type: "tactic", duel: true };
  const md = { name: "魔法对决", type: "tactic", magicDuel: true };
  const move = card => T.tacticMove(ctx, { ...ai, hand: [card] }, [], foes, [card], () => null, 1);
  const r = move(duel), m = move(md);
  return { duel: r?.target?.name, duelScore: r?.score, magic: m?.target?.name, magicScore: m?.score };
  } catch (e) { return { err: String(e.message || e) }; }
})();
check("A4 VM 真实模块：AI 避开能拼物理决斗的毒杀目标、避开能拼魔法决斗的魅杀目标",
  aiVm.duel === "有魅杀" && aiVm.duelScore >= 90
  && aiVm.magic === "有毒杀" && aiVm.magicScore >= 70, aiVm);
// ---------- A5 虚拟决斗牌响应链 ----------
check("A5 两张虚拟决斗牌走 fromEntity（virtual:true）、可被看破响应、决斗需求正确",
  has(f.ivandi, 'window.CardUtils?.fromEntity?.(name, {')
  && has(f.ivandi, 'ivandiDuelVirtual: true, _ivandiStatKey: statKey')
  && has(f.cardUtils, 'const isCounterableTactic = card => !!(card?.type === "tactic" && !card.ignoreResponse && (!card._skill || card.virtual || card.convertedFrom || card._repeat));')
  && has(f.cardUtils, 'const isSingleKillCard = card => isSingleKill(card) && !card._pendingDraw;'));
// ---------- A6 版本戳 / 公告 ----------
check("A6 版本戳两处互校且 ≥747（轮次无关）/ 公告仍 1 期 1 条（654 口径）",
  (() => { const a = (f.html.match(/20260915-(\d+)/) || [])[1] || "", b = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!a && a === b && Number(a) >= 747; })()
  && (f.notice.match(/title: "/g) || []).length === 1 && has(f.notice, '【新副本内容】'));
// ---------- A7 登记与计数 ----------
check("A7 catalog 登记 668 三项、475 C1 计数与 catalog 动态同源",
  has(f.catalog, '"check-668-duel-response.js",')
  && has(f.catalog, '"check-668-injects.js",')
  && has(f.catalog, '"test-668-duel-response-live.js",')
  && has(f.audit475, 'C.tests.length === ' + require("./qa-test-catalog.js").tests.length)
  && require("./qa-test-catalog.js").tests.length >= 995);
// ---------- A8 源码红线 ----------
check("A8 battle-ai-tactics.js 守 189 行硬约束、card-duel-slash.js 真相源未漂移",
  f.tactics.split(/\r?\n/).length <= 189
  && f.duelSlash.split(/\r?\n/).length <= 189);

console.log(`\n668 决斗响应 / AI 口径护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
