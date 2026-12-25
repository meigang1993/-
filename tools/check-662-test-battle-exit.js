// 662 测试战斗撤退后「开始战斗」置灰修复：单一真相源出口 + VM 真实执行 + REVERT 反向矩阵。
// 复现：启动链 startTestBattle 要等 BattleSystem.start resolve 才清 testBattleStarting；
// 玩家在链结束前撤退，配置弹窗按残留启动态渲染成「进入中…」且 disabled，导航与 setView 也被锁。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const REPL = {
  noClearStarting: ["outcomes", "    state.testBattleStarting = false;\n", ""],
  noRetreatWire: ["outcomes", "if (state.battle?.test) { backToTestConfig(state); return; }", "if (state.battle?.test) { state.hallModal = \"testBattle\"; state.view = \"hall\"; state.battle = null; return; }"],
  noVictoryWire: ["outcomes", "    if (state.battle?.test) { backToTestConfig(state); return; }", "    if (state.battle?.test) { state.battle = null; state.view = \"hall\"; state.hallModal = \"testBattle\"; return; }"],
  noGuardReset: ["outcomes", "    window.AppActionGuard?.reset?.();\n", ""],
  noBattleExport: ["battle", "    backToTestConfig: outcomes.backToTestConfig,\n", ""],
  noReturnTestWire: ["bindings", "window.BattleSystem.backToTestConfig(state); render(); persist();", "window.BattleFX?.leave?.(state); state.battle = null; state.view = \"hall\"; state.hallModal = \"testBattle\"; render(); persist();"],
  noRecoveryClear: ["recovery", "    state.testBattleStarting = false;\n", ""],
};
const f = {
  outcomes: read("src/original/battle-outcomes.js"), battle: read("src/original/battle.js"),
  bindings: read("src/original/app-battle-bindings.js"), recovery: read("src/original/store-unlock-recovery.js"),
  compact: read("src/original/store-compact.js"), villa: read("src/original/villa-test.js"),
  catalog: read("tools/qa-test-catalog.js"), audit475: read("tools/check-475-memory-test-audit.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  notice: read("src/original/update-notice-recent.js"), hall: read("publish/bundles/hall.min.js"),
};
if (REVERT) {
  const r = REPL[REVERT];
  if (!r) throw new Error("未知 REVERT=" + REVERT);
  if (!f[r[0]].includes(r[1])) throw new Error("REVERT 目标未命中 " + REVERT);
  f[r[0]] = f[r[0]].replace(r[1], r[2]);
}
let pass = 0; const red = [];
const ck = (g, n, ok, d) => { if (ok) pass += 1; else red.push(g); console.log(`${ok ? "✅" : "❌"} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 260)}` : "")); };
const has = (s, x) => !!s && s.includes(x);

// A 静态契约：三处出口 + 读档恢复同源，旧内联逻辑零残留
ck("A", "A1 backToTestConfig 清启动态/loading/战斗态并回配置、重置旧启动链",
  has(f.outcomes, "function backToTestConfig(state)")
  && has(f.outcomes, "state.testBattleStarting = false")
  && has(f.outcomes, "state.loadingBattleName = null")
  && has(f.outcomes, "state.loadingBattleProgress = null")
  && has(f.outcomes, "state.battle = null")
  && has(f.outcomes, 'state.view = "hall"')
  && has(f.outcomes, 'state.hallModal = "testBattle"')
  && has(f.outcomes, "window.AppActionGuard?.reset?.()"));
ck("A", "A2 retreat / continueVictory 测试分支都走单一出口、无重复内联恢复",
  (f.outcomes.match(/backToTestConfig\(state\); return;/g) || []).length === 2
  && has(f.outcomes, "return { continueVictory, retreat, returnHall, settlePending, backToTestConfig }")
  && !has(f.outcomes, 'state.hallModal = "testBattle"; state.view = "hall"; state.battle = null; return;'));
ck("A", "A3 BattleSystem 暴露出口、data-return-test 复用出口",
  has(f.battle, "backToTestConfig: outcomes.backToTestConfig")
  && has(f.bindings, "window.BattleSystem.backToTestConfig(state); render(); persist();")
  && !has(f.bindings, "[data-return-test]\")?.addEventListener(\"click\", e => { if (!lockControl(e.currentTarget)) return; window.BattleFX?.leave?.(state);"));
ck("A", "A4 读档中断恢复与存档瘦身同口径、配置弹窗模板仍按启动态判置灰",
  has(f.recovery, "state.testBattleStarting = false")
  && has(f.compact, '"bountyPopup", "sortieStarting", "testBattleStarting",')
  && has(f.villa, 'state.testBattleStarting ? "进入中…"')
  && has(f.villa, "ready && !state.testBattleStarting"));
ck("A", "A5 修复落点进 hall bundle（启动链与出口同 bundle）",
  has(f.hall, "backToTestConfig") || has(read("publish/bundles/battle-flow.min.js"), "backToTestConfig"));

// B VM 真实执行：装配工厂后真调三出口，断言状态与副作用
function runExit(which) {
  const calls = { log: 0, fx: 0, guard: 0 };
  const ctx = { window: { BattleFX: { leave: () => calls.fx++ }, AppActionGuard: { reset: () => calls.guard++ } }, console };
  vm.createContext(ctx);
  vm.runInContext(f.outcomes, ctx);
  const O = ctx.window.BattleOutcomes({ clearBattleLog: () => calls.log++, finishBattle: () => {}, combat: {} });
  const s = { battle: { test: true }, testBattleStarting: true, loadingBattleName: "测试战斗",
    loadingBattleProgress: 42, view: "battle", hallModal: null, log: [] };
  if (which === "retreat") O.retreat(s);
  else if (which === "victory") O.continueVictory(s);
  else O.backToTestConfig(s);
  return { s, calls };
}
const R = runExit("retreat"), V = runExit("victory"), E = runExit("direct");
const clean = ({ s, calls }) => s.testBattleStarting === false && s.battle === null
  && s.view === "hall" && s.hallModal === "testBattle"
  && s.loadingBattleName === null && s.loadingBattleProgress === null
  && calls.log === 1 && calls.fx === 1 && calls.guard === 1;
ck("B", "B1 retreat / continueVictory / 直接出口三路径状态一致、副作用各一次",
  clean(R) && clean(V) && clean(E), { R: [R.s, R.calls], V: [V.s, V.calls], E: [E.s, E.calls] });
ck("B", "B2 非测试撤退仍走 healParty 正式口径（不误清测试配置）", (() => {
  const ctx = { window: { BattleFX: { leave() {} }, AppActionGuard: { reset() {} } }, console };
  vm.createContext(ctx); vm.runInContext(f.outcomes, ctx);
  const O = ctx.window.BattleOutcomes({ clearBattleLog() {}, finishBattle() {}, combat: {} });
  const s = { battle: { exploration: false }, party: ["a"], chars: [{ id: "a", hp: 1, stats: { maxHp: 99 } }], log: [], view: "battle" };
  O.retreat(s);
  return s.chars[0].hp === 99 && s.view === "hall" && s.battle === null && s.hallModal === undefined;
})());
ck("B", "B3 exploration 战斗撤退仍按既有守卫不动", (() => {
  const ctx = { window: {}, console }; vm.createContext(ctx); vm.runInContext(f.outcomes, ctx);
  const O = ctx.window.BattleOutcomes({ clearBattleLog() {}, finishBattle() {}, combat: {} });
  const s = { battle: { exploration: true }, view: "battle" }; O.retreat(s);
  return s.view === "battle" && !!s.battle;
})());

// C 交付物
ck("C", "C1 catalog 登记 662 两项", ["check-662-test-battle-exit.js", "test-662-test-retreat-button-live.js"].every(x => has(f.catalog, `"${x}"`)));
ck("C", "C2 475 计数与 catalog / lives 动态同源", has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length) && has(f.audit475, "lives.length === " + fs.readdirSync(path.join(__dirname)).filter(n => n.startsWith("test-") && n.endsWith(".js")).length));
const hv = (f.html.match(/20260915-(\d+)/) || [])[1] || "", pv = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
ck("C", "C3 版本戳两处互校且 ≥738", !!hv && hv === pv && Number(hv) >= 738, { hv, pv });
ck("C", "C4 公告仍 1 期 1 条（654 口径未动，不写测试说明）",
  (f.notice.match(/title:/g) || []).length === 1 && has(f.notice, "【新副本内容】") && !has(f.notice, "护栏"));

const EXPECT = { noClearStarting: ["A", "B"], noRetreatWire: ["A", "B"], noVictoryWire: ["A", "B"],
  noGuardReset: ["A", "B"], noBattleExport: ["A"], noReturnTestWire: ["A"], noRecoveryClear: ["A"] };
console.log(`662 测试战斗退出护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red}]` : ""));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
