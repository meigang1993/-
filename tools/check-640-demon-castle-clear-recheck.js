// 640 魔王城正常通关复查护栏（静态 + VM 真实执行 + REVERT 反向矩阵）
// 用户「检查魔王城是否正常通关」：639 开放态下 18 层通关链完整——出征守卫放行、
// 三型节点自有池、逐节点结算、BOSS 通关、结算层/存档恢复/渲染层 devLocked 守卫不再拒绝
// 魔王城 run、首次击败四大将普雷希自动重新解锁、金币经验与难度链入账。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  future: read(S + "data-future-dungeons.js"),
  dungeon: read(S + "local-core-dungeon.js"),
  settle: read(S + "local-core-dungeon-settlement.js"),
  migration: read(S + "store-migration-runs.js"),
  render: read(S + "app-render-state.js"),
  enemies: read(S + "dungeon-enemies.js"),
  rewards: read(S + "dungeon-node-rewards.js"),
  dr: read(S + "dungeon-rewards.js"),
  actions: read(S + "dungeon-settlement-actions.js"),
  lock: read(S + "demon-castle-preshi-lock.js"),
  unlock: read(S + "demon-castle-unlock-events.js"),
  core: read(S + "local-core-events.js"),
  villaTeam: read(S + "villa-team.js"),
  hallActions: read(S + "hall-party-actions.js"),
  manual: read(S + "butler-manual-progress.js"),
  bounty: read(S + "bounty-task-generator.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  live: read("tools/test-640-demon-castle-clear-recheck-live.js"),
};
const INJECTS = require("./check-640-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const GUARDS = ["villa-team.js", "local-core-dungeon.js", "local-core-dungeon-settlement.js",
  "app-render-state.js", "hall-party-actions.js", "store-migration-runs.js",
  "bounty-task-generator.js", "butler-manual-progress.js"];

// ---------- A 静态 ----------
check("A1 639 开放态 mission：无 devLocked/devHint、18 层 / 17 篝火 / 18 BOSS、requiresFlag 把关、8 处守卫源码仍在",
  !has(f.future, "devLocked: true,") && !has(f.future, 'devHint: "未开发完成（怪物设计中）"')
  && has(f.future, "639 副本做完按用户「开放魔王城」成对去掉 devLocked / devHint 重新开放")
  && has(f.future, 'requiresFlag: "demonCastleUnlocked"')
  && has(f.future, "layers: 18, rest: [17], boss: [18]")
  && GUARDS.every(n => has(read(S + n), "devLocked")));
check("A2 通关链五处守卫：startDungeon / settleDungeon / 存档恢复 / 渲染层 / 客户端出征，均只按 devLocked 拒绝且本 mission 已放行",
  has(f.dungeon, "if (mission.devLocked) return outcomes.rejected;")
  && has(f.dungeon, "if (mission.requiresFlag && !core.flags?.[mission.requiresFlag]) return outcomes.rejected;")
  && has(f.settle, "|| mission?.devLocked) return outcomes.rejected;")
  && has(f.migration, "if (!mission || mission.devLocked) return false;")
  && has(f.render, "if (mission?.devLocked) return false;")
  && has(f.hallActions, "if (m.devLocked) return log(m.devHint || \"未开发完成\"), render();")
  && has(f.villaTeam, "const missionOpen = flagOpen && !mission.devLocked;"));
check("A3 节点与结算链：三型节点自有池 / 领主双组合 / completeBattle / confirmReward / finish / 两处结算挂点",
  has(f.enemies, "const own = GameData.enemies?.[run?.missionId];")
  && !has(f.enemies, "GameData.enemies?.machine_factory || []")
  && has(f.enemies, "window.GameDataDemonCastleBossGroup, window.GameDataDemonCastleBestaGroup], state)")
  && has(f.enemies, "window.GameDataDemonCastleEliteGroup, window.GameDataDemonCastleMavicaGroup,")
  && has(f.enemies, "window.GameDataDemonCastleKasimGroup], state)")
  && has(f.rewards, "async function completeBattle(state, win)")
  && has(f.settle, 'if (id === "four_general_preshi") window.DemonCastlePreshiLock?.unlockAfterElite?.(core, text => notices.push(text));')
  && has(f.actions, 'if (id === "four_general_preshi") window.DemonCastlePreshiLock?.unlockAfterElite?.(state);')
  && has(f.dr, "confirmReward") && has(f.actions, "queueDungeonCompletion"));
check("A4 四处同步：公告 640 / AGENTS 640 / 开发日记 §640 / 英文契约 / catalog 3 项 / 475 计数 949 / 版本戳",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1
  && has(f.agents, "640 魔王城正常通关复查") && has(f.diary, "## §640 魔王城正常通关复查")
  && has(f.english, "640 demon castle clear recheck")
  && ["check-640-demon-castle-clear-recheck.js", "check-640-injects.js",
    "test-640-demon-castle-clear-recheck-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })() && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })()
  && has(f.live, "640 魔王城正常通关复查实机"));

// ---------- B VM 真实执行：真实 mission + 出征 + 存档恢复 + 三型节点 + 锁链 ----------
function vmRun() {
  const ctx = { window: { GameEconomy: { missionRewards: { orc_dungeon: {}, demon_castle: {} } },
    GameDataRuinsSandCity: null, GameDataTenriInstitute: null },
    GameData: { difficulties: { normal: { reward: 100, dropRate: 20 } } } };
  vm.createContext(ctx);
  vm.runInContext(f.future, ctx);
  vm.runInContext(f.lock, ctx);
  // 真实运行态：startup 把 GameDataFutureDungeons 聚合进 GameData.missions。
  ctx.GameData.missions = ctx.window.GameDataFutureDungeons;
  const W = ctx.window, G = ctx.GameData;
  const R = {};
  const mission = G.missions.find(m => m.id === "demon_castle");
  R.open = W.DemonCastlePreshiLock.entryOpen() && !mission.devLocked
    && mission.route.layers === 18 && mission.requiresFlag === "demonCastleUnlocked";

  // ① 真实 local-core-dungeon.js startDungeon（桩齐最小依赖）
  ctx.window.LocalCoreUtils = { n: x => Number(x) || 0, addResource: (a, b) => a + b,
    outcomes: { rejected: "rejected", changed: "changed", reconciled: "reconciled" },
    assertInventoryCapacity: () => {} };
  ctx.window.LocalCoreDungeonSettlement = { settleDungeon: () => "changed" };
  ctx.window.DungeonUnlocks = { migrate: () => {}, has: () => true };
  vm.runInContext(f.dungeon, ctx);
  const core = () => ({ chars: [], flags: { demonCastleUnlocked: true }, resources: { gold: 0 },
    pendingRun: null, localRunState: null });
  R.start = W.LocalCoreDungeonOps.startDungeon(core(), { missionId: "demon_castle", difficultyId: "normal" });
  const locked = core(); locked.flags.demonCastleUnlocked = false;
  R.startNoFlag = W.LocalCoreDungeonOps.startDungeon(locked, { missionId: "demon_castle", difficultyId: "normal" });
  mission.devLocked = true;
  R.startClosed = W.LocalCoreDungeonOps.startDungeon(core(), { missionId: "demon_castle", difficultyId: "normal" });
  delete mission.devLocked;

  // ② 真实 store-migration-runs.js validDungeonRun / recoverBrokenDungeonState
  vm.runInContext(f.migration, ctx);
  const run = { missionId: "demon_castle", difficultyId: "normal", complete: false,
    layers: [[{ id: "n1", type: "normal", enemies: [] }]], pending: null };
  const saved = { view: "dungeon", explore: run, battle: null, log: [] };
  W.StoreRunMigrations.recoverBrokenDungeonState(saved);
  R.restoreKept = saved.view === "dungeon" && saved.explore === run;
  mission.devLocked = true;
  const closed = { view: "dungeon", explore: run, battle: null, log: [] };
  W.StoreRunMigrations.recoverBrokenDungeonState(closed);
  R.restoreClosed = closed.view === "hall" && closed.explore === null;
  delete mission.devLocked;

  // ③ 真实 dungeon-enemies.js 三型节点只在自有池
  W.state = { random: 1 };
  W.RelicSystem = {};
  const normals = ["demon_queen_thrall", "elf_ninja", "dragon_swordsman", "succubus_nurse"];
  W.GameDataDemonCastleEnemies = normals.map(id => ({ id, type: "normal" }));
  W.GameDataDemonCastleEliteGroup = ["four_general_preshi", "demon_queen_thrall", "demon_queen_thrall", "succubus_nurse"];
  W.GameDataDemonCastleMavicaGroup = ["elf_ninja", "four_general_mavica", "elf_ninja"];
  W.GameDataDemonCastleKasimGroup = ["dragon_swordsman", "four_general_kasim", "succubus_nurse"];
  // 642 第四精英盖伊：夹具口径同步（组合内 id 均在自有池，与 633 同款）。
  W.GameDataDemonCastleGuyGroup = ["dragon_swordsman", "four_general_guy", "dragon_swordsman"];
  W.GameDataDemonCastleBossGroup = ["demon_queen_ein"];
  W.GameDataDemonCastleBestaGroup = ["breaker_besta"];
  const own = normals.map(id => ({ id, type: "normal" })).concat([
    { id: "four_general_preshi", type: "elite" }, { id: "four_general_mavica", type: "elite" },
    { id: "four_general_kasim", type: "elite" }, { id: "four_general_guy", type: "elite" },
    { id: "dragon_swordsman", type: "normal" }, { id: "demon_queen_ein", type: "boss" },
    { id: "breaker_besta", type: "boss" }]);
  G.enemies = { demon_castle: own, machine_factory: [{ id: "mecha_minotaur", type: "normal" }] };
  G.scaleEnemyStats = (base, diff, type) => ({ ...base, diff, type });
  const seed = { i: 0 };
  W.GameRandom = { int: (a, b) => a + (seed.i++ % (b - a + 1)), sample: arr => arr[seed.i++ % arr.length] };
  vm.runInContext(f.enemies, ctx);
  const groups = W.DungeonEnemyGroups, dRun = { missionId: "demon_castle", difficultyId: "normal" };
  const ids = k => groups.enemiesFor(dRun, k, W.state).map(e => e.id);
  const all = [];
  for (let k = 0; k < 40; k++) all.push(...ids("normal"));
  R.nodes = all.every(id => normals.includes(id)) && ids("elite").every(id => own.some(e => e.id === id))
    && ids("boss").every(id => own.some(e => e.id === id))
    && ![...ids("elite"), ...ids("boss")].includes("mecha_minotaur");

  // ④ 639 锁链：剧情完成重新锁定 → 首次击败四大将重新解锁（通关途中不卡链）
  const st = { flags: { demonCastleUnlocked: true }, party: ["preshi", "lokar"],
    chars: [{ id: "preshi", locked: false, level: 12, exp: 37,
      enhance: { attack: 3 }, stats: { maxHp: 160 }, hp: 120 }], defeatedElites: [], log: [] };
  const before = JSON.stringify(st.chars[0]);
  R.lock = W.DemonCastlePreshiLock.lockOnOpen(st) && st.chars[0].locked
    && st.flags.preshiDemonCastleLock && st.party.join() === "lokar";
  R.unlock = W.DemonCastlePreshiLock.unlockAfterElite(st) && !st.chars[0].locked
    && !st.flags.preshiDemonCastleLock && st.chars[0].hp === 160
    && st.chars[0].level === 12 && st.chars[0].enhance.attack === 3
    && JSON.stringify(st.chars[0]).replace('"hp":160', '"hp":120') === before
    && W.DemonCastlePreshiLock.unlockAfterElite(st) === false;
  return R;
}
const VM = vmRun();
check("B1 VM 出征链：真实 startDungeon 放行、剧情标记未写仍拒绝、注入 devLocked 立刻拒绝",
  VM.open && VM.start === "changed" && VM.startNoFlag === "rejected" && VM.startClosed === "rejected", VM);
check("B2 VM 存档恢复：639 开放态魔王城 run 保留、注入 devLocked 时按 594 口径清回大厅",
  VM.restoreKept && VM.restoreClosed, VM);
check("B3 VM 三型节点自有池零机器工厂怪 + 639 锁链通关途中不卡链（重新锁定 / 自动重新解锁 / 等级强化保留 / 幂等）",
  VM.nodes && VM.lock && VM.unlock, VM);

console.log(`\n640 魔王城正常通关复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
process.exit(red.length ? 1 : 0);
