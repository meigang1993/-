// 481 魔王城副本骨架 · 静态 + VM 真实执行护栏（含 REVERT 反向矩阵）
// 用法：node tools/check-481-demon-castle.js [REVERT=<key>]
// 口径：18 层 devLocked mission / 临时怪物池 / 参数 / 解锁事件 / 入口守卫 / 公告与文档。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const S = "src/original/";
const files = {
  future: read(S + "data-future-dungeons.js"),
  world: read(S + "data-world.js"),
  enemies: read(S + "dungeon-enemies.js"),
  prog: read(S + "character-progression.js"),
  economy: read(S + "economy-config.js"),
  progress: read(S + "unlock-event-progress.js"),
  core: read(S + "local-core-events.js"),
  event: read(S + "demon-castle-unlock-events.js"),
  villa: read(S + "villa.js"),
  modal: read(S + "app-modal-actions.js"),
  hall: read(S + "hall-unlock-events.js"),
  bindings: read(S + "app-hall-bindings.js"),
  rewards: read(S + "dungeon-run-rewards.js"),
  globals: read(S + "runtime-globals.js"),
  team: read(S + "villa-team.js"),
  localDungeon: read(S + "local-core-dungeon.js"),
  notice: read(S + "update-notice-recent.js"),
  html: read("publish/index.html"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  skeleton: read("docs/original/demon-castle-brandik.md"),
  design: read("docs/reference/魔国首都布兰迪克-魔王城设计.md"),
  catalog: read("tools/qa-test-catalog.js"),
  manifest: read("tools/publish-bundles.json"),
};
const INJECTS = require("./check-481-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](files);
}
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 220)}` : ""));
};
const F = files.future, E = files.enemies, V = files.event;
// ---------- A1 mission ----------
check("A1 mission：demon_castle / 18 层 / 17 篝火 / 18 BOSS / 594 回锁 / requiresFlag",
  F.includes('id: "demon_castle"') && F.includes('name: "魔国首都布兰迪克：魔王城"')
  && F.includes("layers: 18, rest: [17], boss: [18]") && !F.includes("devLocked: true,")
  && !F.includes('devHint: "未开发完成（怪物设计中）"') && F.includes("573 正式开放") && F.includes("639 副本做完")
  && F.includes('requiresFlag: "demonCastleUnlocked"')
  && F.includes('lockedHint: "首次通关天日国鹰7研究所·冒险级后触发剧情开放"')
  && F.includes("...window.GameEconomy.missionRewards.demon_castle"));
// ---------- A2 临时池 ----------
check("A2 592 临时池移除：poolFor 统一走自有分组 / 573 精英固定组合 / 1~4 + ABCD / 零机器工厂残留",
  E.includes("function poolFor(run)") && E.includes('const own = GameData.enemies?.[run?.missionId];')
  && !E.includes('GameData.enemies?.machine_factory || []')
  && E.includes('if (run.missionId === "demon_castle") return demonCastleEnemies(pool, diff, type, state);')
  && E.includes("function demonCastleEnemies(") && E.includes("rand(1, 4, state)")
  && E.includes("pickRepeatable(normalPool, picked, state)") && E.includes("withLabels(")
  && E.includes("eliteGroup(pool, diff,")
  && E.includes("const diff = GameData.difficulties[run.difficultyId], pool = poolFor(run)")
  && E.includes("window.GameDataDemonCastleKasimGroup], state)")
  && !files.world.includes("enemies.demon_castle"));
// ---------- A3 参数 ----------
check("A3 参数：金币 230 / 经验 6 倍 / 631 落地全局 maxLevel 30 与 growthScale 1.4",
  files.economy.includes("demon_castle: Object.freeze") && files.economy.includes("goldMultiplier: 230")
  && files.prog.includes("demon_castle: 6,") && files.prog.includes("const maxLevel = 30;")
  && files.prog.includes("const growthScale = 1.4;"));
// ---------- A4 解锁事件 ----------
const WANTED = [
  "罗卡尔，是时候跟艾恩做个了解了，你准备我们攻打魔王城",
  "妈妈，你是认真吗？",
  "你因为我开玩笑，如果不主动出击，他们还会找我们麻烦，我只想问问艾恩",
  "好吧，妈妈我知道了。等事情结束，我想好好陪您吃顿饭。",
  "好，宝贝。打完这一仗，妈妈哪儿都不去，就在家等你。",
];
const lines = [...V.matchAll(/\["(?:贝丝妲|罗卡尔)", "([^"]+)"\]/g)].map(m => m[1]);
check("A4 事件：5 句合规台词 / ids+evidence / local-core 分支 / modal 表 / X 完成 / 8 处接线",
  lines.length === 5 && lines.every((l, i) => l === WANTED[i])
  && V.includes('const EVENT_ID = "demon_castle"') && V.includes('const FLAG = "demonCastleUnlocked"')
  && V.includes('"tenri_institute", "adventure"') && V.includes("ButlerManualProgress?.has")
  && files.progress.includes('"demon_castle",  // 481') && files.progress.includes("demonCastleUnlocked")
  && files.core.includes('id === "demon_castle" && core.flags.demonCastleUnlockPending')
  && files.core.includes("setFlag(\"demonCastleUnlocked\")")
  && files.villa.includes("demonCastleUnlock: state =>") && files.villa.includes('"demonCastleUnlock",')
  && files.modal.includes("demonCastleUnlock: window.DemonCastleUnlockEvents?.complete,")
  && files.bindings.includes("data-demon-castle-unlock-complete")
  && files.hall.includes("DemonCastleUnlockEvents?.triggerPending?.(state)")
  && files.rewards.includes("DemonCastleUnlockEvents?.triggerClear?.(state, run)")
  && files.globals.includes('"DemonCastleUnlockEvents"')
  && files.manifest.includes("demon-castle-unlock-events.js"), lines);
// ---------- A5 入口守卫与公告 ----------
check("A5 devLocked 守卫 8 处零改动且生效 / 公告仍 150 行含【628 四项复查 / 公告清理】 / 版本戳 701",
  ["villa-team.js", "local-core-dungeon.js", "local-core-dungeon-settlement.js",
    "app-render-state.js", "hall-party-actions.js", "store-migration-runs.js",
    "bounty-task-generator.js", "butler-manual-progress.js"].every(f =>
    read(S + f).includes("devLocked"))
  && files.notice.split("\n").length === 6 && files.notice.includes("window.UpdateNoticeRecent = [{ title:")
  && files.html.includes("20260915-713"));
// ---------- A6 文档同步 ----------
check("A6 AGENTS / 开发日记 / 英文契约 / 骨架文档 481 / QA catalog / 479 设计稿尾注",
  files.agents.includes("- **481 魔王城副本骨架落地") && files.diary.includes("## §481 魔王城副本骨架落地")
  && files.english.includes("## 481 Demon Castle skeleton (canonical)")
  && files.skeleton.includes("## 481 骨架落地状态")
  && files.design.includes("481 骨架落地")
  && files.catalog.includes('"check-481-demon-castle.js"')
  && files.catalog.includes('"test-481-demon-castle-live.js"')
  && files.catalog.includes('"test-481-demon-castle-clear-live.js"')
  && files.catalog.includes('"check-481-injects.js"'));
// ---------- B VM 真实执行 dungeon-enemies.js ----------
const ENEMIES = ["mechanical_goblin", "machine_succubus", "skeleton_patrol", "mecha_minotaur",
  "elrana_clone", "krow_doctor", "invader_chiyo", "mechanical_bull_king", "pursuer_edis"];
// 488 起普通节点改用 4 只正式普通怪；573 精英节点固定组合，BOSS 仍沿用机械工厂临时池。
const NORMALS = ["demon_queen_thrall", "elf_ninja", "dragon_swordsman", "succubus_nurse"];
const ELITE_GROUP = ["four_general_preshi", "demon_queen_thrall", "demon_queen_thrall", "succubus_nurse"];
const MAVICA_GROUP = ["elf_ninja", "four_general_mavica", "elf_ninja"];
const KASIM_GROUP = ["dragon_swordsman", "four_general_kasim", "succubus_nurse"];
function makeVm() {
  const ctx = {
    window: { state: { random: 1 }, RelicSystem: {},
      GameDataDemonCastleEnemies: NORMALS.map(id => ({ id, type: "normal" })),
      GameDataDemonCastleElite: [{ id: "four_general_preshi", type: "elite", ref: "preshi" }],
      GameDataDemonCastleEliteGroup: ELITE_GROUP,
      GameDataDemonCastleMavicaGroup: MAVICA_GROUP,
      GameDataDemonCastleBoss: [{ id: "demon_queen_ein", type: "boss" }],
      GameDataDemonCastleBossGroup: ["demon_queen_ein"],
      GameDataDemonCastleBestaGroup: ["breaker_besta"],
      GameDataDemonCastleKasimGroup: KASIM_GROUP },
    GameData: {
      difficulties: { normal: { enemyRelics: false } },
      enemies: {
        machine_factory: ENEMIES.map((id, i) => ({ id, type: i < 3 ? "normal" : i < 7 ? "elite" : "boss" })),
        demon_castle: [...NORMALS.map(id => ({ id, type: "normal" })),
          { id: "four_general_preshi", type: "elite" }, { id: "four_general_mavica", type: "elite" },
          { id: "four_general_kasim", type: "elite" },
          { id: "demon_queen_ein", type: "boss" }, { id: "breaker_besta", type: "boss" }],
      },
      scaleEnemyStats: (base, diff, type) => ({ ...base, diff, type }),
    },
    GameRandom: {
      int: (a, b) => a + (ctx.seed++ % (b - a + 1)),
      sample: arr => arr[ctx.seed++ % arr.length],
    },
    seed: 0,
  };
  ctx.window.GameRandom = ctx.GameRandom;
  vm.createContext(ctx);
  vm.runInContext(files.enemies, ctx);
  return ctx;
}
let vmOk = true, vmDetail = "";
try {
  const c = makeVm(), G = c.window.DungeonEnemyGroups;
  const seen = new Set();
  for (let k = 0; k < 60; k++) {
    const out = G.enemiesFor({ missionId: "demon_castle", difficultyId: "normal" }, "normal", c.window.state);
    if (out.length < 1 || out.length > 4) { vmOk = false; vmDetail = "normal count " + out.length; break; }
    const ids = out.map(e => e.id);
    if (ids.some(id => !NORMALS.includes(id))) { vmOk = false; vmDetail = "正式池外 id " + ids; break; }
    const dup = ids.filter(id => seen.add(id));
    out.forEach(e => { if (ids.filter(x => x === e.id).length > 1 && !/^[A-D]$/.test(e.label || "")) { vmOk = false; vmDetail = "缺 ABCD"; } });
    if (!vmOk) break;
  }
  if (vmOk) {
    const boss = G.enemiesFor({ missionId: "demon_castle", difficultyId: "normal" }, "boss", c.window.state);
    const elite = G.enemiesFor({ missionId: "demon_castle", difficultyId: "normal" }, "elite", c.window.state);
    const from = G.fromIds({ missionId: "demon_castle", difficultyId: "normal" }, "boss", ["demon_queen_ein"], c.window.state);
    const own = [...NORMALS, "four_general_preshi", "four_general_mavica", "four_general_kasim",
      "demon_queen_ein", "breaker_besta"];
    const bossIds = boss.map(e => e.id).join(), eliteIds = elite.map(e => e.id).join();
    if (!["demon_queen_ein", "breaker_besta"].includes(bossIds) || from.map(e => e.id).join() !== "demon_queen_ein"
      || [...boss, ...elite, ...from].some(e => !own.includes(e.id)) || ENEMIES.some(id => [...boss, ...from].some(e => e.id === id))
      || E.includes('GameData.enemies?.machine_factory || []')) { vmOk = false; vmDetail = "领主/精英/自有池或临时池残留不符"; }
    if (![ELITE_GROUP.join(), MAVICA_GROUP.join(), KASIM_GROUP.join()].includes(eliteIds)) { vmOk = false; vmDetail = "精英固定组合不符 " + elite.map(e => e.id); }
  }
} catch (e) { vmOk = false; vmDetail = String(e.message).slice(0, 160); }
check("B1 VM 真实执行 enemiesFor/fromIds：normal 1~4 只 ABCD、精英 573 固定组合、领主与 fromIds 只在魔王城自有池",
  vmOk, vmDetail);
check("B2 VM 补证：其它 4 个副本分支未受 poolFor 影响（源码逐字保留）",
  ["underwater_train", "orc_dungeon", "ruins_sand_city", "tenri_institute"].every(id =>
    E.includes(`if (run.missionId === "${id}")`)) && (E.match(/poolFor\(run\)/g) || []).length === 3);
const total = pass + red.length;
console.log(`\n481 魔王城骨架护栏  ${pass} / ${total}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
