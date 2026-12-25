// 669【攻击力/魔力单体杀响应决斗、虚拟牌同步、文武决斗危险链】护栏。
// 旧护栏按 412 起纪律不复用、不改写；本轮同步 668 的当前形态锚点。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const S = path.join(ROOT, "src", "original");
const read = f => fs.readFileSync(f, "utf8");
const has = (s, x) => s.includes(x);
const REVERT = process.env.REVERT || "";
const INJECTS = require("./check-669-injects.js");
const f = {
  duelSlash: read(path.join(S, "card-duel-slash.js")),
  dataCards: read(path.join(S, "data-cards.js")),
  ivandi: read(path.join(S, "ivandi-common.js")),
  cardTactics: read(path.join(S, "battle-card-tactics.js")),
  tactics: read(path.join(S, "battle-ai-tactics.js")),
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
  else { red.push(name.slice(0, 2)); console.log(`❌ ${name}${note !== undefined ? "  ← " + JSON.stringify(note).slice(0, 320) : ""}`); }
};

// ---------- A1 真相源：基础值判据 ----------
check("A1 CardDuelSlash 669 真相源：damageStatKey 分类、duelStatKey/_ivandiStatKey 显式优先、严格相等",
  has(f.duelSlash, 'return window.CardUtils?.damageStatKey?.({}, card) || "";')
  && has(f.duelSlash, 'const key = duelCard?.duelStatKey || duelCard?._ivandiStatKey;')
  && has(f.duelSlash, 'if (key === "attack" || key === "magic") return key;')
  && has(f.duelSlash, 'return duelCard?.magicDuel ? "magic" : duelCard?.duel ? "attack" : "";')
  && has(f.duelSlash, 'return !!need && duelSlashKind(card) === need;')
  && has(f.duelSlash, '不过滤 _pendingDraw')
  && has(f.duelSlash, 'speed 类（【风杀】）不参与'));
// ---------- A2 实体模板同步 ----------
check("A2 实体两张决斗牌带 duelStatKey 且 cardFields 透传、牌面文案按 464 口径未漂移",
  has(f.dataCards, 'duel: true, duelStatKey: "attack"')
  && has(f.dataCards, 'magicDuel: true, duelStatKey: "magic"')
  && has(f.dataCards, 'duel: !!d.duel, duelStatKey: d.duelStatKey || "",')
  && has(f.dataCards, '目标先打出1张物理单体【杀】，然后你与其轮流打出1张物理单体【杀】')
  && has(f.dataCards, '目标先打出1张魔法单体【杀】，然后你与其轮流打出1张魔法单体【杀】'));
// ---------- A3 虚拟牌同步 ----------
check("A3 文武决斗虚拟牌 duelStatKey 与 _ivandiStatKey 同源、剥字段形态不退化",
  has(f.ivandi, 'duelStatKey: statKey,')
  && has(f.ivandi, 'ivandiDuelVirtual: true, _ivandiStatKey: statKey,')
  && has(f.ivandi, '剥字段形态也不退化成')
  && has(f.ivandi, 'window.CardUtils?.fromEntity?.(name, {'));
// ---------- A4 结算链 / AI 同源 ----------
check("A4 结算链与 AI 决策都读 CardDuelSlash 同一份判据（669 新口径不改挂点）",
  has(f.cardTactics, 'const duelSlash = (card, duelCard) => !!window.CardDuelSlash?.isDuelSlash?.(card, duelCard);')
  && (f.cardTactics.match(/findIndex\(c => duelSlash\(c, card\)\)/g) || []).length === 2
  && has(f.tactics, 'const canClash = (ctx, u, card, old) => window.CardDuelSlash?.duelSlashNeed?.(card)')
  && has(f.tactics, 'window.CardDuelSlash.isDuelSlash(c, card)) : old(u)')
  && has(f.cardUtils, 'if (card?.scale === "speed") return "speed";'));
// ---------- A5 VM 真实执行真相源 ----------
const duelVm = (() => {
  try {
    const box = { window: {}, console, Math, Object, Array, Set, Map };
    box.window.window = box.window;
    box.window.CardUtils = {
      isSingleKill: c => !!c && c.type === "slash" && !c.sweep,
      damageStatKey: (a, c) => c?.scale === "speed" ? "speed" : c?.scale === "magic" ? "magic" : "attack",
    };
    vm.createContext(box);
    vm.runInContext(f.duelSlash, box);
    const D = box.window.CardDuelSlash;
    const atk = { name: "毒杀", type: "slash", scale: "attack" };
    const mag = { name: "魅杀", type: "slash", scale: "magic" };
    const wind = { name: "风杀", type: "slash", scale: "speed" };
    // 实体模板 / 虚拟牌 / 剥字段三种形态的决斗牌
    const duel = { name: "与我一战", type: "tactic", duel: true, duelStatKey: "attack" };
    const md = { name: "魔法对决", type: "tactic", magicDuel: true, duelStatKey: "magic" };
    const vDuel = { name: "与我一战", type: "tactic", virtual: true, duelStatKey: "attack", _ivandiStatKey: "attack" };
    const vMd = { name: "魔法对决", type: "tactic", virtual: true, duelStatKey: "magic", _ivandiStatKey: "magic" };
    const bare = { name: "与我一战", type: "tactic", virtual: true };
    return {
      kinds: [D.duelSlashKind(atk), D.duelSlashKind(mag), D.duelSlashKind(wind)],
      needs: [D.duelSlashNeed(duel), D.duelSlashNeed(md), D.duelSlashNeed(vDuel), D.duelSlashNeed(vMd), D.duelSlashNeed(bare)],
      atkDuel: D.isDuelSlash(atk, duel), atkMd: D.isDuelSlash(atk, md),
      magDuel: D.isDuelSlash(mag, duel), magMd: D.isDuelSlash(mag, md),
      windDuel: D.isDuelSlash(wind, duel), windMd: D.isDuelSlash(wind, md),
      virtual: D.isDuelSlash(atk, vDuel) && D.isDuelSlash(mag, vMd),
      label: [D.duelSlashLabel("attack"), D.duelSlashLabel("magic")],
    };
  } catch (e) { return { err: String(e.message || e) }; }
})();
check("A5 VM 真实执行：攻击力/魔力/速度三类、实体与虚拟与裸形态需求正确、交叉不响应、标签不变",
  duelVm.kinds?.join() === "attack,magic,speed"
  && duelVm.needs?.join() === "attack,magic,attack,magic,"
  && duelVm.atkDuel && !duelVm.atkMd && !duelVm.magDuel && duelVm.magMd
  && !duelVm.windDuel && !duelVm.windMd && duelVm.virtual
  && duelVm.label?.join() === "物理单体【杀】,魔法单体【杀】", duelVm);
// ---------- A6 版本戳 / 公告 ----------
check("A6 版本戳两处互校且 ≥748（轮次无关）/ 公告仍 1 期 1 条（654 口径）",
  (() => { const a = (f.html.match(/20260915-(\d+)/) || [])[1] || "", b = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!a && a === b && Number(a) >= 748; })()
  && (f.notice.match(/title: "/g) || []).length === 1 && has(f.notice, '【新副本内容】'));
// ---------- A7 登记与计数动态同源 ----------
check("A7 catalog 登记 669 三项、475 C1 计数与 catalog 同源",
  has(f.catalog, '"check-669-duel-danger.js",')
  && has(f.catalog, '"check-669-injects.js",')
  && has(f.catalog, '"test-669-duel-danger-live.js",')
  && has(f.audit475, 'C.tests.length === ' + require("./qa-test-catalog.js").tests.length)
  && require("./qa-test-catalog.js").tests.length >= 995);
// ---------- A8 源码红线 ----------
check("A8 三处模块守 189 行硬约束、668 当前形态护栏仍在",
  f.duelSlash.split(/\r?\n/).length <= 189
  && f.ivandi.split(/\r?\n/).length <= 189
  && f.tactics.split(/\r?\n/).length <= 189
  && fs.existsSync(path.join(ROOT, "tools", "check-668-duel-response.js")));

console.log(`\n669 决斗危险口径护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
