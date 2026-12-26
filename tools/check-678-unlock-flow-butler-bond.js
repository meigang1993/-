// 678 解锁流程 / 管家手册 / 羁绊任务专项护栏：真实链长期纪律 + REVERT 反向矩阵。
// 用户「检查解锁流程，管家手册，羁绊任务」：查出并修 2 处真缺口——
// ① 服务端 unlockChar 缺 unlockFlag 纵深守卫（剧情未完成可直调 160 兑换虚龙剑）；
// ② 两段 677 事件的 triggerClear 未挂通关结算（triggerPending 虽能兜底，但结算链不完整）。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const INJ = R ? require("./check-678-injects.js") : null;
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const F = {
  coreChar: read(S + "local-core-character.js"), runRewards: read(S + "dungeon-run-rewards.js"),
  dargalisEvents: read(S + "dargalis-unlock-events.js"), chelseaEvents: read(S + "chelsea-unlock-events.js"),
  hall: read(S + "hall-unlock-events.js"), newEvents: read(S + "new-character-unlock-events.js"),
  villa: read(S + "villa.js"), modal: read(S + "app-modal-actions.js"),
  binds: read(S + "app-hall-bindings.js"), progress: read(S + "unlock-event-progress.js"),
  core: read(S + "local-core-events.js"), pages: read(S + "app-render-pages.js"),
  butler: read(S + "butler-manual-progress.js"), butlerView: read(S + "butler-manual.js"),
  bondGen: read(S + "bounty-task-generator.js"), bondTasks: read(S + "bounty-tasks.js"),
  bondRepair: read(S + "bounty-task-repair.js"),
  sword: read(S + "data-virtual-dragon-sword.js"),
  catalog: read("tools/qa-test-catalog.js"), audit475: read("tools/check-475-memory-test-audit.js"),
  live: read("tools/test-678-unlock-flow-butler-bond-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
if (R && INJ[R]) INJ[R](F);
const has = (s, x) => !!s && s.includes(x);
let pass = 0; const red = [];
const check = (name, ok, d) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };

check("A1 服务端孕育兑换带 unlockFlag 纵深守卫，虚龙剑 160/flag 数据同源",
  has(F.coreChar, "const gate = c?.unlockFlag")
  && has(F.coreChar, "if (gate && !core.flags?.[gate]) return outcomes.rejected;")
  && has(F.sword, "unlockCost: 160")
  && has(F.sword, 'unlockFlag: "virtualDragonSwordNurseryUnlocked"')
  && has(F.pages, "if (c.unlockFlag) return !!state.flags?.[c.unlockFlag];"));
check("A2 通关结算挂两段 triggerClear、安洁莉卡在队以 run 实战队伍核对",
  has(F.runRewards, "window.DargalisUnlockEvents?.triggerClear?.(state, run)")
  && has(F.runRewards, "window.ChelseaUnlockEvents?.triggerClear?.(state, run)")
  && has(F.dargalisEvents, "run?.activeParty || run?.party")
  && has(F.dargalisEvents, "angelicaInParty(state, run)")
  && has(F.dargalisEvents, 'if (!c?.locked) return false;')
  && has(F.chelseaEvents, 'if (!window.UnlockEventView?.defeated?.(state, d?.DEFEAT_TARGET)) return false;'));
check("A3 解锁链四处登记 + progress/local-core + 两条触发链全同源（656 A3 纪律）",
  ["dargalisCaravanUnlock", "chelseaArrivalUnlock"].every(k => has(F.villa, k))
  && ["completeDargalisCaravanUnlockEvent", "completeChelseaArrivalUnlockEvent"].every(k => has(F.modal, k))
  && ["data-dargalis-caravan-unlock-complete", "data-chelsea-arrival-unlock-complete"].every(k => has(F.binds, k))
  && ['"dargalis_caravan"', '"chelsea_arrival"'].every(k => has(F.progress, k))
  && ['id === "dargalis_caravan"', 'id === "chelsea_arrival"'].every(k => has(F.core, k))
  && has(F.hall, "DargalisUnlockEvents?.triggerPending")
  && has(F.hall, "ChelseaUnlockEvents?.triggerPending")
  && has(F.newEvents, "DargalisUnlockEvents?.triggerPending")
  && has(F.newEvents, "ChelseaUnlockEvents?.triggerPending"));
check("A4 管家手册分母 41 按 GameData.characters 模板动态同源，未解锁占位灰剪影",
  has(F.butler, "window.GameData?.characters")
  && has(F.butler, "当前 41") && has(F.butler, "heroes.length")
  && has(F.butlerView, "已满级：${maxed} / ${list.length}")
  && has(F.butlerView, "h.unlocked ? \"\" : \"locked\""));
check("A5 羁绊任务池按 state.chars 已解锁角色动态同源、修复器与生成器同口径",
  has(F.bondGen, "const all = Array.isArray(state.chars) ? state.chars : []")
  && has(F.bondGen, "all.filter(character => !character.locked && !used.has(character.id))")
  && has(F.bondGen, "isUnlockedBond")
  && has(F.bondTasks, "window.BountyTaskGenerator({ prepareTask })")
  && has(F.bondRepair, "generator.isUnlockedBond(state, task)"));
check("A6 678 实机覆盖解锁流程/兑换/管家手册/羁绊/服务端守卫全断言",
  ["A1", "A4", "B2", "C3", "D1", "D2", "E1", "E2", "F1", "G1"]
    .every(k => has(F.live, `ck("${k}`)));
check("A7 catalog 登记 678 三项、475 C1 计数动态同源",
  ["check-678-unlock-flow-butler-bond.js", "check-678-injects.js",
    "test-678-unlock-flow-butler-bond-live.js"].every(f => has(F.catalog, `"${f}"`))
  && has(F.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(F.audit475, "lives.length === " + fs.readdirSync(path.join(ROOT, "tools"))
    .filter(n => n.startsWith("test-") && n.endsWith(".js")).length));
const hv = (F.html.match(/20260915-(\d+)/) || [])[1] || "";
const pv = (F.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
check("A8 版本戳两处互校且不低于 678 基线 760", !!hv && hv === pv && Number(hv) >= 760, { hv, pv });

const EXPECTED = R && INJ.expected[R];
if (R) {
  const got = red.slice();
  const ok = EXPECTED && got.length === EXPECTED.length && EXPECTED.every((x, i) => got[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${EXPECTED}] got=[${got}]`);
  if (!ok) process.exit(1);
} else {
  red.forEach(x => console.log("❌ " + x));
  console.log(`678 解锁流程 / 管家手册 / 羁绊任务护栏  ${pass} / 8`);
  if (red.length) process.exit(1);
}
