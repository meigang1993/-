// 727 静态护栏 + REVERT 反向矩阵：触手陷阱原牌飞牌、全副本难度独立解锁、
// 齐攻 × 鬼斩命运收口续算、判定预览暂存丢弃。用法：REVERT=<组名> node ...
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT || "";
const F = {};
for (const fn of fs.readdirSync(path.join(ROOT, "src", "original")).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(ROOT, "src", "original", fn), "utf8");
for (const fn of ["qa-test-catalog.js", "publish-bundles.json",
  "test-727-trap-flight-cross-unlock-swarm-slash-live.js",
  "test-dungeon-cross-unlock-live.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F.diary = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F.agents = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F.settings = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F.check372 = fs.readFileSync(path.join(ROOT, "tools", "check-372-discard-flight-strict.js"), "utf8");
const INJECTS = {
  noTrapFlight: f => { f["emil-tentacle-trap.js"] = f["emil-tentacle-trap.js"].replace(
    'put?.(b, actor, cost, "discard", { showDiscard: true })',
    'put?.(b, actor, cost, "discard", { skipAnim: true })'); },
  noRevealPlayed: f => { f["emil-tentacle-trap.js"] = f["emil-tentacle-trap.js"].replace(
    "window.BattleSystem?.revealPlayed?.(b, trap, { uid: actor.uid });", "void trap;"); },
  noSwarmDefer: f => { f["tenri-ghoul-core.js"] = f["tenri-ghoul-core.js"].replace(
    "if (battle.fateEyePrompt) {\n      battle.ghoulSwarmResume",
    "if (false) {\n      battle.ghoulSwarmResume"); },
  noSwarmDrive: f => { f["emil-fate-eye-resume.js"] = f["emil-fate-eye-resume.js"].replace(
    "window.TenriGhoulSkills?.resumeGhoulSwarm?.(state);", "void swarm;"); },
  noTimingDrop: f => { f["emil-fate-eye-timing.js"] = f["emil-fate-eye-timing.js"].replace(
    "} else if (next && b.fateEyePrompt) hold(b, next);", "} else if (next) hold(b, next);"); },
  noUnlockScope: f => { f["dungeon-unlocks.js"] = f["dungeon-unlocks.js"].replace(
    "return [DEFAULT_ID];", "return clean(state.unlockedDifficulties || [DEFAULT_ID]);"); },
  noUnlockNext: f => { f["dungeon-unlocks.js"] = f["dungeon-unlocks.js"].replace(
    "return unlock(state, missionId, next) ? next : null;",
    "return unlock(state, \"machine_factory\", next) ? next : null;"); },
  noMigrate: f => { f["store-migrations.js"] = f["store-migrations.js"].replace(
    "window.DungeonUnlocks?.migrate?.(state);", "void state;"); },
  noCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"]
    .split("test-727-trap-flight-cross-unlock-swarm-slash-live.js").join("void-727-live.js"); },
  noCheckCatalog: f => { f["qa-test-catalog.js"] = f["qa-test-catalog.js"].replace(
    "check-727-trap-flight-cross-unlock-swarm-slash.js", "void-727-check.js"); },
  noDiary: f => { f.diary = f.diary.replace("## §727 触手陷阱原牌飞牌", "## §727-void 触手陷阱原牌飞牌"); },
};
const EXPECT = {
  noTrapFlight: ["A1"], noRevealPlayed: ["A1"],
  noSwarmDefer: ["A2"], noSwarmDrive: ["A3"], noTimingDrop: ["A4"],
  noUnlockScope: ["A5"], noUnlockNext: ["A5"], noMigrate: ["A5"],
  noCatalog: ["A7"], noCheckCatalog: ["A7"], noDiary: ["A7"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 触手陷阱：代价红牌 put(discard,{showDiscard:true}) 与转换产物 revealPlayed 都在，产物仍静默入堆",
  has(F["emil-tentacle-trap.js"], 'put?.(b, actor, cost, "discard", { showDiscard: true })')
  && has(F["emil-tentacle-trap.js"], "window.BattleSystem?.revealPlayed?.(b, trap, { uid: actor.uid });")
  && has(F["emil-tentacle-trap.js"], 'put?.(b, actor, trap, "discard", { skipAnim: true })')
  && has(F.check372, '"emil-tentacle-trap.js"'));
check("A2 齐攻：判定挂起期整批登记 ghoulSwarmResume 而不执行扩散（727 断续修复）",
  has(F["tenri-ghoul-core.js"], "if (battle.fateEyePrompt) {")
  && has(F["tenri-ghoul-core.js"], "battle.ghoulSwarmResume = { actorUid: actor.uid")
  && has(F["tenri-ghoul-core.js"], "mateUids: mates.map(u => u.uid), card: base")
  && has(F["tenri-ghoul-core.js"], "window.BattleSystem?.useVirtualKill?.(state, mate, target, virtual);"));
check("A3 命运收口：flushPhaseResume 在补跑队列与闭包之后驱动 resumeGhoulSwarm",
  has(F["emil-fate-eye-resume.js"], "const swarm = b.ghoulSwarmResume;")
  && has(F["emil-fate-eye-resume.js"], "window.TenriGhoulSkills?.resumeGhoulSwarm?.(state);")
  && F["emil-fate-eye-resume.js"].indexOf("const swarm = b.ghoulSwarmResume;")
    > F["emil-fate-eye-resume.js"].indexOf("const finals = b._fateEyeCardFinalizes;"));
check("A4 726 动画时序：判定链已收口时丢弃暂存预览，不回流 _fateEyeNextJudge",
  has(F["emil-fate-eye-timing.js"], "if (next && b.fateEyePrompt && !b.judgement?.fateEyePending)")
  && has(F["emil-fate-eye-timing.js"], "} else if (next && b.fateEyePrompt) hold(b, next);")
  && has(F["battle-turn-state.js"], "_fateEyeNextJudge"));
check("A5 副本难度独立：按 missionId 的表/链/迁移/UI 判据全在位，派生字段不作判据",
  has(F["dungeon-unlocks.js"], "function unlockNext(state, missionId, difficultyId)")
  && has(F["dungeon-unlocks.js"], "return unlock(state, missionId, next) ? next : null;")
  && has(F["dungeon-unlocks.js"], "return [DEFAULT_ID];")
  && has(F["dungeon-unlocks.js"], "function chain(state, missionId)")
  && has(F["dungeon-unlocks.js"], "function migrate(state)")
  && ["dungeon-events.js", "hall-party-actions.js", "villa-team.js",
    "local-core-dungeon.js"].every(f => has(F[f], "window.DungeonUnlocks"))
  && ["store-migrations.js", "local-core-dungeon.js", "server-core-apply.js"]
    .every(f => has(F[f], "window.DungeonUnlocks?.migrate?."))
  && has(F["dungeon-run-rewards.js"], "unlockNext?.(state, missionId, difficultyId)"));
check("A6 189 行硬约束：本轮改动模块均在限内",
  ["emil-tentacle-trap.js", "tenri-ghoul-core.js", "emil-fate-eye-resume.js",
    "emil-fate-eye-timing.js", "dungeon-unlocks.js"]
    .every(f => F[f].split("\n").length <= 189));
check("A7 727 实机 / 护栏 / catalog / 三处记忆与历史夹具口径同步登记",
  has(F["qa-test-catalog.js"], "test-727-trap-flight-cross-unlock-swarm-slash-live.js")
  && has(F["qa-test-catalog.js"], "check-727-trap-flight-cross-unlock-swarm-slash.js")
  && has(F.diary, "## §727 触手陷阱原牌飞牌")
  && has(F.agents, "727")
  && has(F.settings, "727")
  && has(F["test-dungeon-cross-unlock-live.js"], "round.missions.length"));
const want = R && EXPECT[R];
if (R) {
  const ok = want && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`727 触手陷阱飞牌 / 副本独立解锁 / 齐攻×鬼斩护栏  ${pass} / 7`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
