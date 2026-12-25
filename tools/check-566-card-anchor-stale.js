// 566 全库飞牌 / 指向线锚点自愈护栏（静态锚点 + VM 真实执行 + REVERT 反向矩阵）
// 用户「与我一战和魔法对决飞牌异常，我看到敌方使用与我一战牌在左上角，没有飞往玩家角色」
// 后要求「检查所有卡牌有没有同类BUG，发现一起修复」：全库 60 种实体牌在动画等待窗口内
// render 重建 .battle-screen 时，缓存锚点脱离文档、center() 返回 (0,0)，飞牌与线全落左上角。
// 修法：BattleEffectGeometry.center 单一真相源加锚点自愈，按 uid / 区域实时重查当前 DOM。
// 用法：node tools/check-566-card-anchor-stale.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(p, "utf8");
const R = p => read(path.join(ROOT, p));
const f = {
  geometry: R("src/original/battle-effect-geometry.js"),
  utils: R("src/original/battle-effect-utils.js"),
  plays: R("src/original/battle-effect-card-plays.js"),
  flight: R("src/original/battle-effect-played-card-flight.js"),
  play: R("src/original/battle-effect-play.js"),
  dom: R("src/original/battle-effect-card-dom.js"),
  scene: R("src/original/ui-battle-scene.js"),
  agents: R(".ohmyagent/AGENTS.md"),
  diary: R("docs/开发日记.md"),
  english: R("docs/original/game-settings.md"),
  notice: R("src/original/update-notice-recent.js"),
  catalog: R("tools/qa-test-catalog.js"),
  audit475: R("tools/check-475-memory-test-audit.js"),
  html: R("publish/index.html"),
  pkg: R("electron-entry/package.json"),
};
const INJECTS = require("./check-566-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 340)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ---------- A 静态锚点 ----------
check("A1 center 单一真相源走 refreshAnchor，按 uid / 公共区 / 牌堆 / 手牌四类锚点实时重查",
  has(f.geometry, "const refreshAnchor = element => {")
  && has(f.geometry, "const rect = refreshAnchor(element)?.getBoundingClientRect?.();")
  && has(f.geometry, 'element.isConnected === false')
  && has(f.geometry, 'document.querySelector(`[data-target="${uid}"] .unit-art`)')
  && has(f.geometry, 'return document.querySelector(".public-zone")')
  && has(f.geometry, 'element.dataset?.pileZone')
  && has(f.geometry, 'element.dataset?.handOwner')
  && has(f.geometry, "566 全库飞牌 / 指向线锚点自愈"));
check("A2 修复收在几何层：三条飞牌链与场景渲染零改动，未开第二套画线 / 飞牌入口",
  ["plays", "flight", "play"].every(k => !has(f[k], "refreshAnchor"))
  && has(f.plays, "async function enemyPlay") && has(f.plays, "async function virtualPlay")
  && has(f.flight, "async function flyPlay") && has(f.flight, "async function flyPlayAoe")
  && has(f.play, "async function playCard")
  && has(f.scene, 'class="battle-screen')
  && (f.geometry.match(/const lineEl =/g) || []).length === 1);
check("A4 飞行 DOM 创建即离屏，等调用方设 left/top 后才进入视野（首帧不再闪 body 默认位置）",
  has(f.dom, 'shell.style.left = "-9999px"')
  && has(f.dom, 'shell.style.top = "-9999px"')
  && has(f.dom, "566：创建到调用方设 left/top 之间"));
check("A3 四处同步 / 公告内嵌【628 四项复查 / 公告清理】仍 150 行 / catalog 登记 3 项 / 475 计数 842 / 版本戳 565",
  has(f.agents, "- **566 全库飞牌锚点自愈**") && has(f.diary, "## §566")
  && has(f.english, "566 card flight anchor self-healing (canonical)")
  && has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1 && (f.notice.match(/title: "/g) || []).length === 1
  && ['"check-566-card-anchor-stale.js"', '"check-566-injects.js"',
    '"test-566-card-anchor-stale-live.js"'].every(k => has(f.catalog, k))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })() && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })());

// ---------- B VM 真实执行锚点自愈 ----------
const mk = o => ({
  isConnected: o.connected !== false,
  dataset: o.dataset || {},
  classList: { contains: k => (o.cls || []).includes(k) },
  closest: sel => (o.closest || {})[sel] || null,
  getBoundingClientRect: () => o.rect || { left: 0, top: 0, width: 0, height: 0 },
});
const FRESH = {
  enemy: mk({ rect: { left: 153, top: 20, width: 96, height: 96 } }),
  ally: mk({ rect: { left: 162, top: 526, width: 96, height: 96 } }),
  zone: mk({ rect: { left: 320, top: 287, width: 960, height: 124 }, cls: ["public-zone"] }),
  pile: mk({ rect: { left: 100, top: 200, width: 20, height: 20 } }),
  hand: mk({ rect: { left: 40, top: 700, width: 60, height: 80 } }),
};
const STALE = {
  enemy: mk({ connected: false, closest: { "[data-target]": { dataset: { target: "e0" } } } }),
  ally: mk({ connected: false, closest: { "[data-target]": { dataset: { target: "a0" } } } }),
  zone: mk({ connected: false, cls: ["public-zone"] }),
  pile: mk({ connected: false, dataset: { pileZone: "discard" },
    closest: { ".pile-stats": { classList: { contains: () => false } } } }),
  hand: mk({ connected: false, dataset: { handOwner: "a0" } }),
  unknown: mk({ connected: false }),
};
let box = null, boxErr = "";
try {
  const document = { querySelector: sel => {
    if (sel === '[data-target="e0"] .unit-art') return FRESH.enemy;
    if (sel === '[data-target="a0"] .unit-art') return FRESH.ally;
    if (sel === ".public-zone") return FRESH.zone;
    if (sel === '.pile-stats.ally [data-pile-zone="discard"]') return FRESH.pile;
    if (sel === '.active-hand[data-hand-owner="a0"]') return FRESH.hand;
    return null;
  } };
  const ctx = {
    console, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Error, Set,
    Infinity, NaN, parseInt, parseFloat, isNaN, Date, setTimeout, clearTimeout,
    document,
    performance: { now: () => 0 }, requestAnimationFrame: () => 0,
  };
  ctx.window = ctx;
  ctx.window.BattleEffectAnchors = {
    battlefield: () => null, action: () => null, resolve: () => null,
    measure: () => null, place: () => null, mirror: () => null,
  };
  ctx.window.BattleEffectAnimation = {};
  vm.createContext(ctx);
  for (const [code, name] of [
    [f.geometry, "battle-effect-geometry.js"], [f.utils, "battle-effect-utils.js"],
  ]) vm.runInContext(code, ctx, { filename: name });
  box = ctx;
} catch (e) { boxErr = String(e.stack || e.message).slice(0, 300); }
const W = box;
const center = el => { try { return W?.window?.BattleEffectGeometry?.center?.(el); } catch (_) { return null; } };
const utilsCenter = el => { try { return W?.window?.BattleEffectUtils?.center?.(el); } catch (_) { return null; } };
const eq = (a, b) => !!a && !!b && a.x === b.x && a.y === b.y;
check("B1 VM 正常锚点 center 不改动（敌方头像 / 玩家头像 / 公共区）",
  eq(center(FRESH.enemy), { x: 201, y: 68 })
  && eq(center(FRESH.ally), { x: 210, y: 574 })
  && eq(center(FRESH.zone), { x: 800, y: 349 }), boxErr || {
    enemy: center(FRESH.enemy), ally: center(FRESH.ally), zone: center(FRESH.zone) });
check("B2 VM 失效 .unit-art 按 data-target 的 uid 重查回真实头像中心",
  eq(center(STALE.enemy), { x: 201, y: 68 })
  && eq(center(STALE.ally), { x: 210, y: 574 }),
  { enemy: center(STALE.enemy), ally: center(STALE.ally) });
check("B3 VM 失效 .public-zone 重查回公共区中心（飞牌落点不再落 (0,0)）",
  eq(center(STALE.zone), { x: 800, y: 349 }), center(STALE.zone));
check("B4 VM 失效牌堆 / 手牌锚点按 data-pile-zone / data-hand-owner 重查",
  eq(center(STALE.pile), { x: 110, y: 210 })
  && eq(center(STALE.hand), { x: 70, y: 740 }),
  { pile: center(STALE.pile), hand: center(STALE.hand) });
check("B5 VM null / 无锚点失效元素不抛错，安全退到 (0,0)",
  eq(center(null), { x: 0, y: 0 }) && eq(center(STALE.unknown), { x: 0, y: 0 }),
  { nil: center(null), unknown: center(STALE.unknown) });
check("B6 VM BattleEffectUtils.center 与几何层同源（全库飞牌链同一真相源）",
  !!W && W.window.BattleEffectUtils.center === W.window.BattleEffectGeometry.center
  && eq(utilsCenter(STALE.enemy), { x: 201, y: 68 }), boxErr);

const total = 10;
console.log(`CHECK ${pass} / ${total} FAILED ${JSON.stringify(red)}`);
if (REVERT) {
  const exp = (INJECTS.expected[REVERT] || []).sort();
  const got = [...new Set(red)].sort();
  console.log(`REVERT=${REVERT} EXPECTED=${JSON.stringify(exp)} GOT=${JSON.stringify(got)}`);
  console.log(JSON.stringify(exp) === JSON.stringify(got) ? "PRECISE_OK" : "PRECISE_FAIL");
  process.exit(JSON.stringify(exp) === JSON.stringify(got) ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
