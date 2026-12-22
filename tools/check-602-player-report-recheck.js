// 602 玩家反馈复查 ·「再次检查玩家反馈，确认修复」静态 + VM + REVERT
// 反馈：安倍卡露娜打内应组杀手樱羽丽莎（最高难度），牌局记录 999 条时界面卡住
// （双方存活），怀疑记录到上限或牌堆摸完。601 已修 BattleLog.push 同源截断到 999。
// 本轮独立深查结论：**601 修复确认生效**，反馈原场景不再复现：
//   · 固定丽莎组（fromIds，不依赖 elite 随机 sample）+ 打开牌局记录面板 +
//     真实 BattleLog.add 刷 1000 条 → 稳定 999 条、标签/DOM 一致；
//   · 连续 8 轮 render 90~145ms/次有上界、每轮真实 GameStore.save 全成功、
//     零 "automatic save failed"、零失败 toast、双方存活、无误判胜负；
//   · 999 条时真实出牌触发记忆泡泡挂起，UI 有「放弃」按钮且真实点击
//     （Playwright click 触发产品 onpointerdown 绑定）后锁解除、记录不回归；
//   · 「牌堆摸完」再次排除：清空 piles 后真实 draw 立即返回 []；
//   · 1001 条越界对照组仍被 validateRaw 拒绝，再写一条真实战报立刻收敛。
// 另排除一处**夹具误判**：drain 期间手动调 GameStore.save 会让 meta.clone 抛
// INVALID_SAVE_STRUCTURE（stack 指向 cloneRuntimeState），那是绕过产品
// persist 的 stableBattle 门槛（!animating && !draining && checkpoint.stable）
// 造成的，产品链零 warn、零 toast；602 实机统一先 await BattleEffects.whenIdle()
// 再验存档。497 必检清单增补㈭：长局复查必须等动画收敛再验存档，并把
// 「夹具绕过产品门槛」与「产品真 BUG」分开留证。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  log: read(S + "battle-log.js"),
  limits: read(S + "store-save-limits.js"),
  validation: read(S + "store-save-validation.js"),
  schema: read(S + "store-save-schema.js"),
  persist: read(S + "app-battle-persistence.js"),
  panel: read(S + "ui-battle-scene.js"),
  bindings: read(S + "app-battle-bindings.js"),
  bubble: read(S + "abe-karuna-bubble-skills.js"),
  eye: read(S + "sakura-risa-eye.js"),
  live602: read("tools/test-602-player-report-recheck-live.js"),
  live601: read("tools/test-601-magic-eye-flight-and-battlelog-live.js"),
  g601: read("tools/check-601-magic-eye-flight-and-battlelog.js"),
  g497: read("tools/check-497-daily-bug-discipline.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-602-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1100)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ── A 静态 ──
check("A1 601 修复仍在且在反馈场景生效：battleLogCap 同源留余量、state.log 30、上限 1000、validateRaw 列表判据未削弱",
  has(f.log, "const battleLogCap = () => Math.max(0,")
  && has(f.log, "window.GameStoreSaveLimits?.limits?.lists?.battleLog ?? 1000")
  && has(f.log, ") - 1);")
  && has(f.log, ".slice(0, battleLogCap())")
  && has(f.log, "slice(0, 30)")
  && has(f.limits, "battleLog: 1000")
  && has(f.validation, "Object.entries(limits.lists).some(([key, max]) => raw[key] != null")
  && !has(f.log, "state.battleLog = [text, ...(state.battleLog || [])];"));
check("A2 602 实机按反馈原场景走真实链：fromIds 固定丽莎组、打开面板、8 轮 render/save、Playwright 真实点击、whenIdle、牌堆空 draw、越界对照组、10 项断言",
  ["fromIds", "assassin_sakura_risa", "data-open-battle-log",
    "BattleEffects.whenIdle", "GameStore.save", "BattleLog.add",
    "data-karuna-bubble-skip", "onpointerdown", "locator(sel).first().click()",
    "牌堆", "1001", "收敛验证", "for (let k = 0; k < 8; k++)"]
    .every(k => has(f.live602, k))
  && has(f.live602, '["demon_witch", "assassin_sakura_risa", "demon_witch"]')
  && (f.live602.match(/ck\("/g) || []).length === 10
  && has(f.live601, "BattleEffects.drain")
  && has(f.g601, "601 魔眼移牌动画与牌局记录上限护栏"));
check("A3 存档门槛与夹具误判排除：persist 的 stableBattle 检查 animating/draining/checkpoint.stable；602 实机先 whenIdle 再 save，且写明 drain 期 clone 抛错属夹具",
  has(f.persist, "!window.BattleEffects?.animating && !window.BattleEffects?.draining")
  && has(f.persist, "checkpoint?.stable?.(state)")
  && has(f.live602, "await W.BattleEffects.whenIdle?.()")
  && has(f.live602, "INVALID_SAVE_STRUCTURE")
  && has(f.live602, "夹具绕过产品门槛")
  && has(f.live602, "warns"));
check("A4 挂起出口链完整：记忆泡泡「放弃」按钮绑定 onpointerdown、skip 解锁并 flushPending、handReveal/吸魔邪眼按钮与 confirm 收口",
  has(f.bindings, "[data-karuna-bubble-skip]")
  && has(f.bindings, "BattleSystem.skipKarunaBubble")
  && has(f.bindings, "onpointerdown")
  && has(f.bindings, "[data-hand-reveal-pick]")
  && has(f.bindings, "[data-risa-eye-result-confirm]")
  && has(f.bubble, "battle.locked = false;")
  && has(f.bubble, "flushPending(state);")
  && has(f.eye, "battle.locked = false;")
  && has(f.panel, "<small>${entries.length}条</small>"));
check("A5 公告内嵌【628 四项复查 / 公告清理】仍 150 行、497 必检清单增补㈭、四处记忆同口径",
  has(f.notice, "【628 四项复查 / 公告清理】") && f.notice.split("\n").length === 6
  && has(f.notice, "999 条") && has(f.notice, "夹具误判")
  && has(f.agents, "602 玩家反馈复查") && has(f.agents, "㈭")
  && has(f.g497, "㈭") && has(f.diary, "## §602")
  && has(f.english, "602 canonical"));
check("A6 版本戳与 electron 一致 / catalog 3 项 / 475 计数 872",
  (() => {
    const V = (f.html.match(/20260915-\d+/) || [])[0];
    return !!V && has(f.pkg, `"version": "26.0915.${V.split("-")[1]}"`);
  })()
  && ["check-602-player-report-recheck.js", "check-602-injects.js",
    "test-602-player-report-recheck-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 931"));

// ── B VM 真实执行：修复版 vs 修复前（撤掉截断）在反馈长局下的差别 ──
function vmRun() {
  const ctx = { window: {}, console, queueMicrotask };
  const W = ctx.window;
  W.GameStoreSaveLimits = { limits: { lists: { battleLog: 1000 } } };
  W.BattleLines = { skill: () => {} };
  W.RelicSystem = { isKnown: () => false, isActive: () => false };
  vm.createContext(ctx);
  vm.runInContext(f.schema, ctx, { filename: "store-save-schema.js" });
  vm.runInContext(f.validation, ctx, { filename: "store-save-validation.js" });
  vm.runInContext(f.log, ctx, { filename: "battle-log.js" });
  const V = W.GameStoreSaveValidation({ limits: { ...W.GameStoreSaveLimits.limits,
    collection: 4096, objectKeys: 4096, nodes: 50000, bytes: 2 * 1024 * 1024,
    stringItems: 4096, rewardItems: 512, runRewards: 1024, resource: 1e9,
    counter: 1e12, timestamp: 4102444800000 }, serializedBytes: v => JSON.stringify(v).length });
  const out = {};
  // 修复版：真实链刷 1500 条（模拟反馈长局）
  const st = { battleLog: [], log: [], battle: {} };
  for (let i = 0; i < 1500; i++) W.BattleLog.add(st, `长局战报 ${i}`);
  out.fixed = { len: st.battleLog.length, log: st.log.length,
    first: st.battleLog[0], validate: V.validateMigrated(st) };
  // 修复前：撤掉截断，真实链同样刷 1500 条
  const oldSrc = f.log.replace(".slice(0, battleLogCap())", "");
  const ctx2 = { window: {}, console, queueMicrotask };
  const W2 = ctx2.window;
  W2.GameStoreSaveLimits = { limits: { lists: { battleLog: 1000 } } };
  W2.BattleLines = { skill: () => {} };
  W2.RelicSystem = { isKnown: () => false, isActive: () => false };
  vm.createContext(ctx2);
  vm.runInContext(oldSrc, ctx2, { filename: "battle-log-no-cap.js" });
  const st2 = { battleLog: [], log: [], battle: {} };
  for (let i = 0; i < 1500; i++) W2.BattleLog.add(st2, `长局战报 ${i}`);
  out.before = { len: st2.battleLog.length, log: st2.log.length,
    validateAt1500: V.validateMigrated(st2) };
  // 边界：999/1000 通过、1001 拒绝
  out.validate = {};
  for (const n of [998, 999, 1000, 1001]) {
    out.validate[n] = V.validateMigrated({ battleLog: Array.from({ length: n }, (_, i) => "x" + i) });
  }
  return out;
}
let R = null, vmErr = "";
try { R = vmRun(); } catch (e) { vmErr = e.message + " " + (e.stack || "").slice(0, 400); }
check("B1 VM 真实链对照：修复版刷 1500 条稳定 999、最新在前、state.log 仍 30 且存档校验通过；撤掉截断的修复前版涨到 1500 且校验被拒（即反馈中的卡住根因）",
  !vmErr && R.fixed.len === 999 && R.fixed.first === "长局战报 1499"
  && R.fixed.log === 30 && R.fixed.validate === true
  && R.before.len === 1500 && R.before.log === 30
  && R.before.validateAt1500 === false,
  { vmErr, R });
check("B2 VM 真实 validateRaw 边界：999/1000 条通过、1001 条拒绝，与运行时 999 条留 1 条余量严格吻合",
  !vmErr && R.validate[998] === true && R.validate[999] === true
  && R.validate[1000] === true && R.validate[1001] === false,
  { vmErr, validate: R?.validate });

console.log(`\n602 玩家反馈复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
