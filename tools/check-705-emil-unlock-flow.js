// 705 护栏：埃米尔解锁流程（击败魔后艾恩 → 排队剧情 → 点击/X 等价 → 100 精华兑换）。
// 支持 REVERT 注入精准打红，按 686/695/700/704 矩阵同口径。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  emilEvents: "src/original/emil-unlock-events.js",
  data: "src/original/data-emil.js",
  rewards: "src/original/dungeon-run-rewards.js",
  hall: "src/original/hall-unlock-events.js",
  newChar: "src/original/new-character-unlock-events.js",
  villa: "src/original/villa.js",
  actions: "src/original/app-modal-actions.js",
  bindings: "src/original/app-hall-bindings.js",
  coreEvents: "src/original/local-core-events.js",
  progress: "src/original/unlock-event-progress.js",
  nursery: "src/original/local-core-character.js",
  catalog: "tools/qa-test-catalog.js",
  diary: "docs/开发日记.md",
  html: "publish/index.html",
  pkg: "electron-entry/package.json",
}).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  noClearHook: f => { f.rewards = f.rewards.replace("window.EmilUnlockEvents?.triggerClear?.(state, run);", "void run;"); },
  noPendingHook: f => { f.rewards = f.rewards.replace("window.EmilUnlockEvents?.triggerPending?.(state);", "void state;"); },
  noHallChain: f => { f.hall = f.hall.replace("if (window.EmilUnlockEvents?.triggerPending?.(state)) return;  // 686", "void state;"); },
  noVillaMap: f => { f.villa = f.villa.replace("emilAwakeningUnlock: state => window.EmilUnlockEvents?.emilAwakeningUnlock?.(state) || \"\",", "emilAwakeningUnlock: () => \"\","); },
  noXAction: f => { f.actions = f.actions.replace("emilAwakeningUnlock: window.completeEmilAwakeningUnlockEvent,", "void 0,"); },
  noBtnBind: f => { f.bindings = f.bindings.replace("emil-awakening-unlock-complete", "emil-x-complete"); },
  noCoreBranch: f => { f.coreEvents = f.coreEvents.replace('setFlag("emilNurseryUnlocked");', "void 0;"); },
  noProgressId: f => { f.progress = f.progress.replace('"emil_awakening",  // 686', '"emil_x",  // 686'); },
  noUnlockFlagGuard: f => { f.nursery = f.nursery.split("?.unlockFlag").join("?.unlockGateX"); },
  noCatalog: f => { f.catalog = f.catalog.replace('"test-705-emil-unlock-flow-x-live.js",', '"test-705-x-live.js",'); },
  noCheckCatalog: f => { f.catalog = f.catalog.replace('"check-705-emil-unlock-flow.js",', '"check-705-x.js",'); },
  noDiary: f => { f.diary = f.diary.replace("## §705 改判录像", "## §704 补记"); },
};
const EXPECTED = {
  noClearHook: ["A1"], noPendingHook: ["A1"], noHallChain: ["A1"],
  noVillaMap: ["A2"], noXAction: ["A2"], noBtnBind: ["A2"],
  noCoreBranch: ["A3"], noProgressId: ["A3"],
  noUnlockFlagGuard: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 通关挂点与回大厅自动排队：triggerClear 只置 pending，finish/triggerAll/triggerPending 三处同源登记",
  has(F.emilEvents, "function triggerClear(state, run)")
  && has(F.emilEvents, "state.flags[d.PENDING_FLAG] = true")
  && has(F.emilEvents, "function triggerPending(state)")
  && has(F.emilEvents, 'state.hallModal = "emilAwakeningUnlock"')
  && has(F.rewards, "window.EmilUnlockEvents?.triggerClear?.(state, run);")
  && has(F.rewards, "window.EmilUnlockEvents?.triggerPending?.(state);")
  && has(F.hall, "if (window.EmilUnlockEvents?.triggerPending?.(state)) return;  // 686")
  && has(F.newChar, "window.EmilUnlockEvents?.triggerPending?.(state)"));
check("A2 656 四处登记纪律：弹窗渲染、X 等价完成、完成按钮绑定都指向同一完成函数",
  has(F.villa, "emilAwakeningUnlock: state => window.EmilUnlockEvents?.emilAwakeningUnlock?.(state)")
  && has(F.villa, '"emilAwakeningUnlock"')
  && has(F.actions, "emilAwakeningUnlock: window.completeEmilAwakeningUnlockEvent,")
  && has(F.actions, "function completeClosableEventModal()")
  && has(F.bindings, "emil-awakening-unlock-complete")
  && has(F.emilEvents, "window.completeEmilAwakeningUnlockEvent = complete;")
  && has(F.emilEvents, '"emil-awakening-unlock-complete"'));
check("A3 剧情完成只开放兑换不直接入队：本地核心写 seen/nursery、清 pending，进度表登记事件",
  has(F.coreEvents, 'else if (id === "emil_awakening"')
  && has(F.coreEvents, 'setFlag("emilUnlockSeen")')
  && has(F.coreEvents, 'setFlag("emilNurseryUnlocked")')
  && has(F.coreEvents, 'clearFlag("emilUnlockPending")')
  && !/else if \(id === "emil_awakening"[\s\S]{0,400}?unlock\("emil"\)/.test(F.coreEvents)
  && has(F.progress, '"emil_awakening",  // 686')
  && has(F.progress, "emil_awakening: state => !!state.flags?.emilUnlockSeen")
  && has(F.emilEvents, "state.flags[d.NURSERY_FLAG] = true;"));
check("A4 孕育殿堂 100 精华兑换与服务端纵深守卫：unlockFlag 同源、未开放拒绝绕过",
  has(F.data, 'NURSERY_FLAG: "emilNurseryUnlocked", DEFEAT_TARGET: "demon_queen_ein"')
  && has(F.data, "UNLOCK_COST: 100")
  && has(F.nursery, "?.unlockFlag")
  && has(F.emilEvents, '"unlockEvent", { id: d?.UNLOCK_EVENT }'));
check("A5 705 实机与护栏登记 catalog / 开发日记 §705 / 版本戳 html 与 electron 同源",
  has(F.catalog, "test-705-emil-unlock-flow-x-live.js")
  && has(F.catalog, "check-705-emil-unlock-flow.js")
  && has(F.diary, "## §705 改判录像")
  && (() => {
    const h = (F.html.match(/20260915-(\d+)/) || [])[1] || "";
    const e = (F.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!h && h === e;
  })());
const want = R && EXPECTED[R];
if (R) {
  const ok = want && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`705 埃米尔解锁流程 / X 等价护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
