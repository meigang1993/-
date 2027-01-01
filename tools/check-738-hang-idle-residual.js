// 738 护栏：挂起态竞态补漏静态清点 + 实机矩阵 + REVERT 精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-738-hang-idle-residual-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["agents"] = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F["settings"] = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F["diagList"] = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_73[78]/.test(x)).join(",");
const INJECTS = {
  noSafeHelper: f => { f["battle-action-guard.js"] = f["battle-action-guard.js"].replace(
    "  async function whenIdleSafe() {", "  async function whenIdleSafeDisabled() {"); },
  noSafeGuard: f => { f["battle-action-guard.js"] = f["battle-action-guard.js"].replace(
    "if (battle?.animQueue?.length && !BE.animating && !BE.draining) return;",
    "// 738 REVERT"); },
  noSafeExport: f => { f["battle-action-guard.js"] = f["battle-action-guard.js"].replace(
    "reset, whenIdle, whenIdleSafe };", "reset, whenIdle };"); },
  noWallSkip: f => { f["battle-action-prompt-bindings.js"] = f["battle-action-prompt-bindings.js"].replace(
    "      // 738：血墙挂起态与其余挂起排队入口同口径跳过动画链空闲等待。\n      skipBattleEffectsIdle: true,\n", ""); },
  noHandSafe: f => { f["battle-action-hand-bindings.js"] = f["battle-action-hand-bindings.js"].replace(
    "await BattleActionGuard.whenIdleSafe?.();", "await BattleEffects.whenIdle?.();"); },
  noPrepareSafe: f => { f["battle-prepare-actions.js"] = f["battle-prepare-actions.js"].replace(
    "render(); await BattleActionGuard.whenIdleSafe?.();", "render(); await BattleEffects.whenIdle?.();"); },
  noAppSafe: f => { f["app-battle-bindings.js"] = f["app-battle-bindings.js"].replace(
    "await BattleActionGuard.whenIdleSafe?.();", "await BattleEffects.whenIdle?.();"); },
  noWaitEffectsSafe: f => { f["battle.js"] = f["battle.js"].replace(
    "  const waitEffects = async () => {\n    const safe = window.BattleActionGuard?.whenIdleSafe;\n    if (safe) await safe(); else await window.BattleEffects?.whenIdle?.();\n  };",
    "  const waitEffects = async () => { await window.BattleEffects?.whenIdle?.(); };"); },
  noS2: f => { f["test-738-hang-idle-residual-live.js"] =
    f["test-738-hang-idle-residual-live.js"].replace('ck("S2 738 修复组', 'void 0; ck("X2'); },
  noS3: f => { f["test-738-hang-idle-residual-live.js"] =
    f["test-738-hang-idle-residual-live.js"].replace('ck("S3 对照 737', 'void 0; ck("X3'); },
  noS5: f => { f["test-738-hang-idle-residual-live.js"] =
    f["test-738-hang-idle-residual-live.js"].replace('ck("S5 竞态下 2 个守卫态', 'void 0; ck("X5'); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-738-hang-idle-residual-live.js",', '"test-738-x-live.js",'); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"check-738-hang-idle-residual.js",', '"check-738-x.js",'); },
  noTimeout: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    '"test-738-hang-idle-residual-live.js": 600,', '"test-738-x-live.js": 600,'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §738 挂起态竞态补漏", "## §737 补记"); },
  diagLeft: f => { f["diagList"] = "_diag_738_probe.js"; },
};
const EXPECTED = {
  noSafeHelper: ["A1"], noSafeGuard: ["A1"], noSafeExport: ["A1"],
  noWallSkip: ["A1"], noHandSafe: ["A1"], noPrepareSafe: ["A1"],
  noAppSafe: ["A1"], noWaitEffectsSafe: ["A1"],
  noS2: ["A2"], noS3: ["A2"], noS5: ["A2"],
  noCatalog: ["A3"], noCheckCatalog: ["A3"], noTimeout: ["A3"],
  noDiary: ["A3"], diagLeft: ["A3"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass++; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 240)}` : ""));
};
const S = f => F[f] || "";
const G = S("battle-action-guard.js"), P = S("battle-action-prompt-bindings.js");
check("A1 738 两层修复全在位：whenIdleSafe 助手/守卫/导出、血墙 skip、5 处收口等待与 waitEffects 同源",
  has(G, "async function whenIdleSafe()")
  && has(G, "if (battle?.animQueue?.length && !BE.animating && !BE.draining) return;")
  && has(G, "reset, whenIdle, whenIdleSafe };")
  && has(P, "      // 738：血墙挂起态与其余挂起排队入口同口径跳过动画链空闲等待。\n      skipBattleEffectsIdle: true,")
  && has(S("battle-action-hand-bindings.js"), "await BattleActionGuard.whenIdleSafe?.();")
  && (S("battle-prepare-actions.js").match(/await BattleActionGuard\.whenIdleSafe\?\.\(\)/g) || []).length === 2
  && has(S("app-battle-bindings.js"), "await BattleActionGuard.whenIdleSafe?.();")
  && has(S("battle.js"), "if (safe) await safe(); else await window.BattleEffects?.whenIdle?.();"),
  { helper: has(G, "async function whenIdleSafe()"),
    wall: has(P, "      // 738：血墙挂起态与其余挂起排队入口同口径跳过动画链空闲等待。\n      skipBattleEffectsIdle: true,"),
    waitEffects: has(S("battle.js"), "if (safe) await safe();"),
    prepare: (S("battle-prepare-actions.js").match(/whenIdleSafe/g) || []).length });
const L = S("test-738-hang-idle-residual-live.js");
check("A2 738 实机 3 组 × 8 挂起态 24 轮、真实竞态构造、guardProbe 与 S1~S6 断言齐全",
  has(L, 'const modes = ["738修复", "对照737", "738无竞态"]')
  && has(L, 'const CORE = ["半魅魔血", "新月之歌", "萌虎慰劳", "血之狂暴", "支援", "血墙跳过"]')
  && has(L, 'const GUARDED = ["指挥官责任", "借刀杀人选牌"]')
  && has(L, "b.animQueue.push({ type: \"noopRaceProbe\" })")
  && has(L, "W.BattleEffects.whenIdle = () => (b.animQueue?.length")
  && has(L, "guardProbe")
  && ['ck("S1 3 组', 'ck("S2 738 修复组', 'ck("S3 对照 737',
      'ck("S4 738 无竞态基线', 'ck("S5 竞态下 2 个守卫态', 'ck("S6 全程零 JS 错误']
    .every(x => has(L, x)),
  { race: has(L, "W.BattleEffects.whenIdle = () => (b.animQueue?.length"),
    s3: has(L, 'ck("S3 对照 737'), s5: has(L, 'ck("S5 竞态下 2 个守卫态') });
check("A3 catalog 登记两项与 timeout、开发日记 §738、AGENTS/英文契约回执、无 737/738 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-738-hang-idle-residual-live.js",')
  && has(S("qa-test-catalog.js"), '"check-738-hang-idle-residual.js",')
  && has(S("qa-test-catalog.js"), '"test-738-hang-idle-residual-live.js": 600')
  && has(F.diary, "## §738 挂起态竞态补漏")
  && has(F.agents, "738 挂起态竞态")
  && has(F.settings, "738 hang idle")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-738-hang-idle-residual.js",'),
    diary: has(F.diary, "## §738 挂起态竞态补漏"), diag: F.diagList });
console.log(`\n738 挂起态竞态补漏护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = EXPECTED[R];
  const ok = red.length === 1 && red[0] === want[0];
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
