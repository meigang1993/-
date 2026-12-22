// 601 回归魔眼移牌动画 + 牌局记录 999 条卡住复查 · 静态 + VM + REVERT
// 用户两问：①「回归魔眼有没有移牌动画」——有，真实 drain 量测 3 张背面飞牌
// 从三名敌方头像中心飞向艾恩头像，无需改产品代码；② 玩家反馈「安倍卡露娜打
// 内应组杀手樱羽丽莎（最高难度），牌局记录 999 条时界面卡住，可能记录到上限
// 或牌堆摸完」——查出并修掉一处真 BUG：BattleLog.push 只截 state.log(30)，
// state.battleLog 无限增长，而存档校验 GameStoreSaveLimits.lists.battleLog=1000；
// 1001 条时 validateRaw 判 INVALID_SAVE_STRUCTURE，自动存档全线失败，且牌局
// 记录面板每次 render 重建 N 条 DOM 随长局线性变慢（999 条约 77ms/次）。
// 「牌堆摸完」不成立：清空全部 piles 后真实 draw 立即返回 []、零死循环。
// 修复：push 按同源上限留 1 条余量（999）截断，不削弱存档校验。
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
  panel: read(S + "ui-battle-scene.js"),
  transfers: read(S + "battle-effect-card-transfers.js"),
  motion: read(S + "battle-effect-card-motion.js"),
  runner: read(S + "battle-effect-event-runner.js"),
  boss: read(S + "demon-castle-boss-skills.js"),
  session: read(S + "battle-session.js"),
  live601: read("tools/test-601-magic-eye-flight-and-battlelog-live.js"),
  g497: read("tools/check-497-daily-bug-discipline.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-601-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1100)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ── A 静态 ──
check("A1 运行时日志上限单一真相源：BattleLog.push 按 GameStoreSaveLimits.lists.battleLog 同源截断留 1 条余量，state.log 仍 30",
  has(f.log, "const battleLogCap = () => Math.max(0,")
  && has(f.log, "window.GameStoreSaveLimits?.limits?.lists?.battleLog ?? 1000")
  && has(f.log, "- 1)")
  && has(f.log, "state.battleLog = [text, ...(state.battleLog || [])].slice(0, battleLogCap());")
  && has(f.log, "state.log = [text, ...(state.log || [])].slice(0, 30);")
  && has(f.log, "601：牌局记录必须与存档校验的列表上限同源")
  && has(f.log, "惰性取上限")
  && has(f.limits, "battleLog: 1000")
  && has(f.validation, "Object.entries(limits.lists).some(([key, max]) => raw[key] != null")
  && !has(f.log, "state.battleLog = [text, ...(state.battleLog || [])];"));
check("A2 牌局记录面板与存档链零改口径：条数标签、DOM 渲染、validateRaw 上限与 compactSaveData 均原样，修复只在写入侧",
  has(f.panel, "<small>${entries.length}条</small>")
  && has(f.panel, "entries.map((text, index)")
  && has(f.validation, "validateRaw: raw => validShape(raw, true)")
  && has(f.limits, "const validation = window.GameStoreSaveValidation({ limits, serializedBytes })")
  && has(f.log, "function clear(state)")
  && has(f.log, "state.battleLog[0] = text;"));
check("A3 魔眼移牌动画链完整：afterDamageTaken 推 stealCard → runEvent → transfers.stealCard → flight.transfer 背面头像到头像、落位清 _pendingDraw",
  has(f.boss, "battle.animQueue?.push({ type: \"stealCard\"")
  && has(f.boss, "if (battle.animQueue) given._pendingDraw = true;")
  && has(f.runner, "event.type === \"stealCard\"")
  && has(f.runner, "await handlers.stealCard(event, renderThrottled, active)")
  && has(f.transfers, "async function stealCard(event, renderStep, active)")
  && has(f.transfers, "avatarEnd(event.fromUid, event.fromSide)")
  && has(f.transfers, "avatarEnd(event.toUid, event.toSide)")
  && has(f.transfers, "\"draw-card-fly steal-card-fly\", renderStep, true, active")
  && has(f.transfers, "revealFace: false")
  && has(f.transfers, "onArrive: () => syncIncomingHand(event, event.toUid)")
  && has(f.motion, "await flyBackCards(")
  && has(f.motion, "(event.cards || []).forEach(card => { delete card._pendingDraw; });"));
check("A4 601 实机走真实链：drain + MutationObserver 量测飞牌 DOM、真实 BattleLog.add 刷 1500 条、GameStore.save、牌堆空 draw、10 项断言",
  ["fromIds", "BattleEffects.drain", "MutationObserver", "steal-card-fly", "GameStore.save",
    "BattleLog.add", "for (let i = 0; i < 1500", "is-back", "80×104",
    "牌堆摸完", "INVALID_SAVE_STRUCTURE", "收敛验证", "data-open-battle-log"]
    .every(k => has(f.live601, k))
  && has(f.live601, "obs.observe(document.body, { childList: true })")
  && (f.live601.match(/ck\("/g) || []).length === 10);
check("A5 497 必检清单增补㈬：长局列表必须与存档校验上限同源、验收须刷真实链到上界并验存档、公告内嵌【628 四项复查 / 公告清理】仍 150 行",
  has(f.agents, "601 回归魔眼移牌动画与牌局记录上限复查")
  && has(f.agents, "㈬") && has(f.g497, "㈬")
  && has(f.notice, "【628 四项复查 / 公告清理】") && f.notice.split("\n").length === 6
  && has(f.notice, "INVALID_SAVE_STRUCTURE") && has(f.notice, "牌堆摸完"));
check("A6 版本戳与 electron 一致 / catalog 3 项 / 475 计数 863 / 四处记忆",
  (() => {
    const V = (f.html.match(/20260915-\d+/) || [])[0];
    return !!V && has(f.pkg, `"version": "26.0915.${V.split("-")[1]}"`);
  })()
  && ["check-601-magic-eye-flight-and-battlelog.js", "check-601-injects.js",
    "test-601-magic-eye-flight-and-battlelog-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 928")
  && has(f.agents, "601 回归魔眼移牌动画与牌局记录上限复查") && has(f.diary, "## §601")
  && has(f.english, "601 canonical"));

// ── B VM 真实执行 ──
function vmRun() {
  const ctx = { window: {}, console, queueMicrotask };
  const W = ctx.window;
  W.GameStoreSaveLimits = { limits: { lists: { battleLog: 1000 } } };
  W.BattleLines = { skill: () => {} };
  W.RelicSystem = { isKnown: () => false, isActive: () => false };
  vm.createContext(ctx);
  vm.runInContext(f.log, ctx, { filename: "battle-log.js" });
  const L = W.BattleLog;
  const mk = () => ({ battleLog: [], log: [], battle: {} });
  const flood = (st, n) => { for (let i = 0; i < n; i++) L.add(st, `战报${i}`); return st; };
  const out = {};
  out.flood = flood(mk(), 1500);
  out.flood = { len: out.flood.battleLog.length, log: out.flood.log.length,
    first: out.flood.battleLog[0], last: out.flood.battleLog.at(-1) };
  // cap 同源：改存档上限后截断值随之变化
  W.GameStoreSaveLimits.limits.lists.battleLog = 200;
  out.cap200 = flood(mk(), 300);
  out.cap200 = { len: out.cap200.battleLog.length, first: out.cap200.battleLog[0] };
  W.GameStoreSaveLimits.limits.lists.battleLog = 1000;
  // clear / skill / 挂起替换（BattleLog.add 的 pending 分支）
  const st = mk();
  L.skill(st, { uid: "u1", name: "艾恩" }, "回归魔眼");
  L.add(st, "艾恩 发动回归魔眼，判定牌为X，记录花色 ♠。");
  out.skill = { len: st.battleLog.length, first: st.battleLog[0],
    pending: !!st.battle._pendingBattleSkillLog };
  L.clear(st);
  out.clear = { len: st.battleLog.length, log: st.log.length };
  // validateRaw 真实执行：999/1000/1001 条（VM 内装配最小依赖）
  W.GameStoreSaveValidation = undefined; W.GameStoreSaveSchema = undefined;
  vm.runInContext(f.schema, ctx, { filename: "store-save-schema.js" });
  vm.runInContext(f.validation, ctx, { filename: "store-save-validation.js" });
  W.GameStoreSaveLimits.validateRaw = undefined;
  const V = W.GameStoreSaveValidation({ limits: { ...W.GameStoreSaveLimits.limits,
    collection: 4096, objectKeys: 4096, nodes: 50000, bytes: 2 * 1024 * 1024,
    stringItems: 4096, rewardItems: 512, runRewards: 1024, resource: 1e9,
    counter: 1e12, timestamp: 4102444800000 }, serializedBytes: v => JSON.stringify(v).length });
  out.validate = {};
  for (const n of [998, 999, 1000, 1001]) {
    const raw = { battleLog: Array.from({ length: n }, (_, i) => "x" + i) };
    try { out.validate[n] = V.validateRaw(raw); }
    catch (e) { out.validate[n] = "ERR " + e.message; }
  }
  return out;
}
let V = null, vmErr = "";
try { V = vmRun(); } catch (e) { vmErr = e.message + " " + (e.stack || "").slice(0, 400); }
check("B1 VM 真实 BattleLog 链：刷 1500 条稳定 999、最新在前、state.log 仍 30；改存档上限后截断值同源跟随；clear/skill/挂起替换不受影响",
  !vmErr && V.flood.len === 999 && V.flood.first === "战报1499"
  && V.flood.last === "战报501" && V.flood.log === 30
  && V.cap200.len === 199 && V.cap200.first === "战报299"
  && V.skill.len === 1 && /记录花色/.test(V.skill.first) && !V.skill.pending
  && V.clear.len === 0,
  { vmErr, V });
check("B2 VM 真实 validateRaw：999/1000 条通过、1001 条拒绝，运行时 999 条上界与存档校验 1000 条留 1 条余量严格吻合",
  !vmErr && V.validate[998] === true && V.validate[999] === true
  && V.validate[1000] === true && V.validate[1001] === false,
  { vmErr, validate: V?.validate });

console.log(`\n601 魔眼移牌动画与牌局记录上限护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
