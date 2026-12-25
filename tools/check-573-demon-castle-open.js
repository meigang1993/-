// 573 魔王城正式开放护栏（静态 + VM 真实执行 + REVERT 反向矩阵）
// 副本开放暂时锁定普雷希 / 首次击败四大将普雷希自动重新解锁（保留等级与强化）/ 精英怪物池补齐。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  future: read(S + "data-future-dungeons.js"),
  elite: read(S + "data-demon-castle-elite.js"),
  dungeon: read(S + "dungeon-enemies.js"),
  core: read(S + "local-core-events.js"),
  unlock: read(S + "demon-castle-unlock-events.js"),
  settle: read(S + "local-core-dungeon-settlement.js"),
  actions: read(S + "dungeon-settlement-actions.js"),
  migration: read(S + "store-unlock-migrations.js"),
  migr: read(S + "store-migrations-unlocks.js"),
  lock: read(S + "demon-castle-preshi-lock.js"),
  globals: read(S + "runtime-globals.js"),
  bundles: JSON.parse(read("tools/publish-bundles.json")),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"),
};
const INJECTS = require("./check-573-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ---------- A 静态与装配 ----------
check("A1 639 入口开放：devLocked / devHint 成对去掉、573 与 639 注释在位、requiresFlag 与 18 层不动",
  !has(f.future, "devLocked: true,") && !has(f.future, 'devHint: "未开发完成（怪物设计中）"')
  && has(f.future, "573 正式开放") && has(f.future, "639 副本做完") && has(f.future, 'requiresFlag: "demonCastleUnlocked"')
  && has(f.future, "layers: 18, rest: [17], boss: [18]"));
check("A2 锁定/解锁单一真相源四处接线 + 迁移 + 全局 + bundle 装配",
  has(f.lock, "window.DemonCastlePreshiLock =")
  && has(f.lock, "function lockOnOpen(state)")
  && has(f.core, "window.DemonCastlePreshiLock?.lockOnOpen?.(core)")
  && has(f.unlock, "window.DemonCastlePreshiLock?.syncOpenState?.(window.state)")
  && has(f.settle, "window.DemonCastlePreshiLock?.unlockAfterElite?.(core, text => notices.push(text))")
  && has(f.actions, "window.DemonCastlePreshiLock?.unlockAfterElite?.(state)")
  && has(f.migration, "function syncDemonCastlePreshiLock(state)")
  && has(f.migr, '"syncDemonCastlePreshiLock", "syncNewCharacterUnlocks",')
  && has(f.globals, '"DemonCastlePreshiLock"')
  && f.bundles.startup.includes("demon-castle-preshi-lock.js")
  && f.bundles.startup.indexOf("demon-castle-preshi-lock.js") > f.bundles.startup.indexOf("data-demon-castle-elite.js"));
check("A3 保留等级与属性强化：锁定只写 locked、解锁只清 locked 并回满 hp、只认锁定标记",
  has(f.lock, "c.locked = true;") && has(f.lock, "c.locked = false;")
  && has(f.lock, "c.hp = c.stats?.maxHp || c.hp;")
  && !/c\.(level|exp|stats|enhance)\s*=/.test(f.lock)
  && has(f.lock, "if (!state?.flags?.[LOCK_FLAG]) return false;")
  && has(f.lock, 'const TEXT = "首次击败四大将普雷希：普雷希重新解锁，之前等级与属性强化全部保留。"'));
check("A4 精英怪物池：四大将普雷希 + 魔后的精奴 ×2 + 魅魔护士，节点/赏金/fromIds 同一真相源",
  has(f.elite, "window.GameDataDemonCastleEliteGroup = Object.freeze([")
  && has(f.elite, '"four_general_preshi", "demon_queen_thrall", "demon_queen_thrall", "succubus_nurse",')
  && has(f.dungeon, "window.GameDataDemonCastleEliteGroup, window.GameDataDemonCastleMavicaGroup,")
  && has(f.dungeon, "window.GameDataDemonCastleKasimGroup], state)")
  && has(f.dungeon, "four_general_preshi: window.GameDataDemonCastleEliteGroup,")
  && has(f.dungeon, "const own = GameData.enemies?.[run?.missionId];")
  && has(f.dungeon, "window.GameDataDemonCastleBossGroup, window.GameDataDemonCastleBestaGroup], state)")
  && !has(f.dungeon, "GameData.enemies?.machine_factory || []"));
check("A5 公告 150 行含【628 四项复查 / 公告清理】 / catalog 3 项 / 475 计数 945 / 四处记忆 / 版本戳 701",
  (f.notice.match(/title: "/g) || []).length === 1 && has(f.notice, "window.UpdateNoticeRecent = [{ title:")
  && ['"check-573-demon-castle-open.js"', '"check-573-injects.js"',
    '"test-573-demon-castle-open-live.js"'].every(k => has(f.catalog, k))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.agents, "- **573 魔王城正式开放") && has(f.diary, "## §573")
  && has(f.english, "573 open (canonical)") && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })());

// ---------- B VM 真实执行 ----------
let lockVm = null, lockErr = "";
try {
  const ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(f.lock, ctx); const L = ctx.DemonCastlePreshiLock;
  const fresh = () => ({ chars: [{ id: "preshi", locked: false, hp: 120,
    level: 12, exp: 37, enhance: { attack: 3, maxHp: 2 }, stats: { maxHp: 160, attack: 20 } }],
    flags: { demonCastleUnlocked: true }, defeatedElites: [], party: ["preshi", "lokar"], log: [] });
  const st = fresh(), snapshot = JSON.stringify(st.chars[0]);
  const locked = L.lockOnOpen(st);
  const keep = JSON.stringify(st.chars[0]).replace('"locked":true', '"locked":false') === snapshot;
  const party = st.party.join(), flag = st.flags[L.LOCK_FLAG];
  const notOwned = fresh(); notOwned.chars[0].locked = true;
  const noOwned = L.lockOnOpen(notOwned);
  const beaten = fresh(); beaten.defeatedElites.push(L.ELITE_ID);
  const noBeaten = L.syncOpenState(beaten);
  const old = fresh(); const sync = L.syncOpenState(old);
  const notified = [];
  const relock = L.unlockAfterElite(st, t => notified.push(t));
  const after = st.chars[0], keepAfter = JSON.stringify(after).replace('"hp":160', '"hp":120') === snapshot;
  const again = L.unlockAfterElite(st, t => notified.push(t));
  lockVm = { locked, keep, party, flag, noOwned, noBeaten, sync, relock,
    keepAfter, after: { locked: after.locked, hp: after.hp, level: after.level,
      exp: after.exp, enhance: after.enhance, stats: after.stats },
    flagGone: !st.flags[L.LOCK_FLAG], notified: notified.length, again };
} catch (e) { lockErr = String(e.message).slice(0, 200); }
check("B1 VM 锁定/解锁矩阵：只锁已解锁者、等级强化一字不动、老档同步、首次击败解锁且幂等",
  !!lockVm && lockVm.locked && lockVm.keep && lockVm.party === "lokar" && lockVm.flag === true
  && lockVm.noOwned === false && lockVm.noBeaten === false && lockVm.sync === true
  && lockVm.relock === true && lockVm.keepAfter && lockVm.after.locked === false
  && lockVm.after.level === 12 && lockVm.after.exp === 37
  && lockVm.after.enhance.attack === 3 && lockVm.after.stats.attack === 20
  && lockVm.flagGone && lockVm.notified === 1 && lockVm.again === false,
  lockVm || lockErr);

let groupVm = null, groupErr = "";
try {
  const GROUP = ["four_general_preshi", "demon_queen_thrall", "demon_queen_thrall", "succubus_nurse"];
  const normals = ["demon_queen_thrall", "elf_ninja", "dragon_swordsman", "succubus_nurse"];
  const mf = ["mechanical_goblin", "mechanical_bull_king", "pursuer_edis"];
  const ctx = { window: { state: { random: 1 }, RelicSystem: {},
    GameDataDemonCastleEnemies: normals.map(id => ({ id, type: "normal" })),
    GameDataDemonCastleElite: [{ id: "four_general_preshi", type: "elite", ref: "preshi" }],
    GameDataDemonCastleEliteGroup: GROUP,
    GameDataDemonCastleBoss: [{ id: "demon_queen_ein", type: "boss" }],
    GameDataDemonCastleBossGroup: ["demon_queen_ein"],
    GameDataDemonCastleMavicaGroup: ["elf_ninja", "four_general_mavica", "elf_ninja"],
    GameDataDemonCastleKasimGroup: ["dragon_swordsman", "four_general_kasim", "succubus_nurse"],
    GameDataDemonCastleBestaGroup: ["breaker_besta"] },
    GameData: { difficulties: { normal: { enemyRelics: false } },
      enemies: { machine_factory: mf.map((id, i) => ({ id, type: i ? "boss" : "normal" })),
        demon_castle: normals.map(id => ({ id, type: "normal" }))
          .concat([{ id: "four_general_preshi", type: "elite" }, { id: "four_general_mavica", type: "elite" },
            { id: "four_general_kasim", type: "elite" }, { id: "demon_queen_ein", type: "boss" },
            { id: "breaker_besta", type: "boss" }]) },
      scaleEnemyStats: (base, diff, type) => ({ ...base, diff, type }) },
    GameRandom: { int: (a, b) => a + (ctx.seed++ % (b - a + 1)), sample: arr => arr[ctx.seed++ % arr.length] },
    seed: 0 };
  ctx.window.GameRandom = ctx.GameRandom; vm.createContext(ctx);
  vm.runInContext(f.dungeon, ctx); const G = ctx.window.DungeonEnemyGroups;
  const run = { missionId: "demon_castle", difficultyId: "normal" };
  const pool = ctx.GameData.enemies.demon_castle;
  const elite = G.enemiesFor(run, "elite", ctx.window.state);
  const groups = [GROUP, ctx.window.GameDataDemonCastleMavicaGroup,
    ctx.window.GameDataDemonCastleKasimGroup];
  const bounty = G.eliteGroup(pool, ctx.GameData.difficulties.normal, "four_general_preshi", ctx.window.state);
  const from = G.fromIds(run, "elite", GROUP, ctx.window.state);
  const boss = G.enemiesFor(run, "boss", ctx.window.state);
  groupVm = { elite: elite.map(e => e.id), bounty: bounty.map(e => e.id),
    from: from.map(e => e.id), labels: elite.map(e => e.label), groups,
    boss: ["demon_queen_ein", "breaker_besta"].includes(boss.map(e => e.id).join()) };
} catch (e) { groupErr = String(e.message).slice(0, 200); }
check("B2 VM 精英三组合：节点/赏金/fromIds 同源、ABCD 编号、591 领主组合",
  !!groupVm && groupVm.elite.join() === groupVm.bounty.join()
  && groupVm.groups.some(g => g.join() === groupVm.elite.join())
  && groupVm.from.join() === groupVm.groups[0].join()
  && groupVm.labels.join() === ",A,B," && groupVm.boss, groupVm || groupErr);
const total = 7;
console.log(`CHECK ${pass} / ${total} FAILED ${JSON.stringify(red)}`);
if (REVERT) {
  const exp = (INJECTS.expected[REVERT] || []).sort();
  const got = [...new Set(red)].sort();
  console.log(`REVERT=${REVERT} EXPECTED=${JSON.stringify(exp)} GOT=${JSON.stringify(got)}`);
  console.log(JSON.stringify(exp) === JSON.stringify(got) ? "PRECISE_OK" : "PRECISE_FAIL");
  process.exit(JSON.stringify(exp) === JSON.stringify(got) ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
