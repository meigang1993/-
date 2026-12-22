// 470【缝合女尸 BOSS 只杀领主卡结算】静态契约 + VM 真实执行模块 + REVERT 反向验证
// 用法：node tools/check-470-ghoul-leader-death.js
//   REVERT=noHook|noManifest|noGlobal|noReviveClear|noIds|noGuard|noMinionFilter|
//          noCatalog|noLive|noDocs|noSyncCompare|noCheckEndPending|noIdempotent
//
// 背景：固定组合「无垢食尸鬼 + 被合体的食尸鬼少女们 + 无垢食尸鬼」里，小兵带
// 【快速复生】，只要另一只还活着就会下回合满血复活；玩家只杀领主时 checkEnd 的
// 「敌人全灭」永远不成立，进不了胜利界面（玩家反馈＝卡结算界面）。若只放宽
// checkEnd，副本 settleDungeon 的击败名单双向比对又会缺项 rejected，点「继续探索」
// 原地重开胜利界面（395 同类）。故新模块按最终血量把小兵一并退场并登记名单。
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const files = {
  module: raw("src/original/tenri-ghoul-leader-death.js"),
  combat: raw("src/original/battle-combat.js"),
  defeat: raw("src/original/battle-combat-defeat.js"),
  manifest: raw("tools/publish-bundles.json"),
  globals: raw("src/original/runtime-globals.js"),
  settlement: raw("src/original/battle-session-settlement.js"),
  core: raw("src/original/local-core-dungeon-settlement.js"),
  catalog: raw("tools/qa-test-catalog.js"),
  live: raw("tools/test-470-ghoul-leader-death-live.js"),
  notice: raw("src/original/update-notice-recent.js"),
  diary: raw("docs/开发日记.md"),
  agents: raw(".ohmyagent/AGENTS.md"),
  contract: raw("docs/original/game-settings.md"),
};
const INJECT = {
  noHook: () => { files.defeat = files.defeat.replace(" window.TenriGhoulLeaderDeath?.settle?.(state);", ""); },
  noManifest: () => { files.manifest = files.manifest.replace('    "tenri-ghoul-leader-death.js",\n', ""); },
  noGlobal: () => { files.globals = files.globals.replace('"TenriGhoulLeaderDeath", ', ""); },
  noReviveClear: () => { files.module = files.module.replace("      delete m.tenriRevivePending;\n", ""); },
  noIds: () => { files.module = files.module.replace("      if (m.id && !ids.includes(m.id)) ids.push(m.id);\n", ""); },
  noGuard: () => { files.module = files.module.replace("    if (!leader || leader.hp > 0 || !minions.length) return false;", "    if (!leader || !minions.length) return false;"); },
  noMinionFilter: () => { files.module = files.module.replace("  const isMinion = u => u?.side === \"enemy\"\n    && (u.ai === GH || u.id === GH || u.ref === GH);", "  const isMinion = u => u?.side === \"enemy\";"); },
  noIdempotent: () => { files.module = files.module.replace("    if (!minions.some(m => m.hp > 0 || m.tenriRevivePending)) return false;\n", ""); },
  noCatalog: () => { files.catalog = files.catalog.replace('  "test-470-ghoul-leader-death-live.js",\n', ""); },
  noLive: () => { files.live = files.live.replace('只杀领主不管小兵', '领主与小兵一起打'); },
  noDocs: () => { files.notice = files.notice.replace('【470 ', '【469 '); },
  noSyncCompare: () => { files.core = files.core.replace(" || defeated.some(id => !enemyIds.includes(id))", ""); },
  noCheckEndPending: () => { files.combat = files.combat.replace("b.enemies.some(e => e.hp > 0 || window.SakuraRisaSkills?.pendingRevival?.(e))", "b.enemies.some(e => e.hp > 0)"); },
};
if (INJECT[REVERT]) INJECT[REVERT]();
const results = [];
const check = (id, name, ok, detail) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "OK" : "FAIL"} ${id} ${name}${ok ? "" : " — " + JSON.stringify(detail)}`);
};
const manifest = JSON.parse(files.manifest);
const order = manifest["battle-rules"];
check("A1", "胜负链入口 checkDefeat 在敌人全灭判据前调用 TenriGhoulLeaderDeath.settle",
  /window\.TenriGhoulLeaderDeath\?\.settle\?\.\(state\);/.test(files.defeat)
  && files.defeat.indexOf("window.TenriGhoulLeaderDeath?.settle?.(state);")
    < files.defeat.indexOf("if (pendingFatalAnim(b)) return false;")
  && /checkEnd\(state\) \{ const b = state\.battle; if \(!b \|\| checkDefeat\(state\)/.test(files.combat));
check("A2", "battle-rules 装配表在 battle-combat.js 之前登记新模块",
  order.includes("tenri-ghoul-leader-death.js")
  && order.indexOf("tenri-ghoul-leader-death.js") < order.indexOf("battle-combat.js"));
check("A3", "runtime-globals 登记 TenriGhoulLeaderDeath",
  files.globals.includes('"TenriGhoulLeaderDeath"'));
check("A4", "模块清待复活标记 / 徽章 / 死亡视觉并按 id 去重写击败名单",
  /delete m\.tenriRevivePending;/.test(files.module)
  && /m\.statuses = \(m\.statuses \|\| \[\]\)\.filter\(s => s !== "待复活"\);/.test(files.module)
  && /if \(m\.id && !ids\.includes\(m\.id\)\) ids\.push\(m\.id\);/.test(files.module)
  && /m\.hp = 0;/.test(files.module) && /m\.visualHp = 0;/.test(files.module));
check("A5", "QA catalog 登记 470 实机",
  files.catalog.includes('"test-470-ghoul-leader-death-live.js"'));
check("A6", "实机覆盖「只杀领主不管小兵」并真实点继续探索返回副本地图",
  files.live.includes("只杀领主不管小兵") && files.live.includes("async function clickContinue(page)")
  && files.live.includes('returned && final.battle === false && final.view === "dungeon"')
  && files.live.includes("无 MISSING / EXTRA"));
check("A7", "公告内嵌【628 四项复查 / 公告清理】、开发日记 / AGENTS / 英文契约同步",
  files.notice.includes("【628 四项复查 / 公告清理】") && files.diary.includes("【628 四项复查 / 公告清理】")
  && files.agents.includes("470 ") && /470 .*leader|470 .*ghoul/i.test(files.contract));
check("A8", "395 胜利入口补齐名单与 settleDungeon 双向比对仍在",
  files.settlement.includes("    syncDefeatedEnemies(battle);")
  && /enemyIds\.every\(id => defeated\.includes\(id\)\)/.test(files.core)
  && /defeated\.some\(id => !enemyIds\.includes\(id\)\)/.test(files.core));
check("A9", "checkEnd 仍要求敌人全灭（含 pendingRevival），没有放宽胜利口径",
  /b\.enemies\.some\(e => e\.hp > 0 \|\| window\.SakuraRisaSkills\?\.pendingRevival\?\.\(e\)\)/.test(files.combat));
check("A10", "新模块在 189 行红线内", files.module.split("\n").length <= 189,
  files.module.split("\n").length);

// ── VM：真实执行新模块，验证结算口径而非只验文本 ──
function sandbox() {
  const ctx = { console, Math, Object, Array, String, Number, Boolean, JSON, Error, Set, Map };
  ctx.window = ctx;
  ctx.logs = [];
  ctx.BattleLog = { add: (s, t) => ctx.logs.push(t) };
  vm.createContext(ctx);
  vm.runInContext(files.module, ctx, { filename: "tenri-ghoul-leader-death.js" });
  return ctx;
}
const mk = (id, hp, extra = {}) => Object.assign({ uid: id + Math.random(), name: id,
  side: "enemy", id, ref: id, ai: id, hp, maxHp: 100, visualHp: hp,
  block: 0, hand: [], statuses: [] }, extra);
const battleOf = enemies => ({ battle: { enemies, defeatedEnemyIds: [] } });
try {
  const W = sandbox(), A = W.TenriGhoulLeaderDeath;
  const boss = hp => mk("tenri_merged_ghouls", hp, { name: "被合体的食尸鬼少女们" });
  const ghoul = (hp, extra) => mk("tenri_ghoul", hp, Object.assign({ name: "无垢食尸鬼" }, extra));

  let st = battleOf([ghoul(180), boss(440), ghoul(180)]);
  check("B1", "领主存活（含六体女尸防死回满血）时不动小兵、不写名单",
    A.settle(st) === false && st.battle.enemies[0].hp === 180
    && st.battle.defeatedEnemyIds.length === 0 && W.logs.length === 0,
    { enemies: st.battle.enemies.map(e => e.hp), ids: st.battle.defeatedEnemyIds });

  st = battleOf([ghoul(180, { statuses: ["待复活"] }), boss(0, { ghoulBodies: 0 }), ghoul(180)]);
  const ok = A.settle(st), ids = st.battle.defeatedEnemyIds;
  check("B2", "领主真死后两只小兵 hp/visualHp 归零、无待复活残留、名单齐备",
    ok === true && st.battle.enemies.every(e => e.hp === 0 && e.visualHp === 0)
    && st.battle.enemies.every(e => !e.tenriRevivePending)
    && !st.battle.enemies[0].statuses.includes("待复活")
    && JSON.stringify(ids) === JSON.stringify(["tenri_ghoul", "tenri_merged_ghouls"])
    && W.logs.length === 1 && /一同倒下/.test(W.logs[0]),
    { ids, logs: W.logs, enemies: st.battle.enemies.map(e => ({ hp: e.hp, pending: !!e.tenriRevivePending })) });
  check("B3", "幂等：二次 settle 不重复写名单 / 战报",
    A.settle(st) === false && W.logs.length === 1
    && JSON.stringify(st.battle.defeatedEnemyIds) === JSON.stringify(ids));

  st = battleOf([ghoul(0, { tenriRevivePending: true, statuses: ["待复活"] }), boss(0), ghoul(180)]);
  check("B4", "待复活小兵被清标记并补进名单，活着的小兵同步退场",
    A.settle(st) === true && st.battle.enemies.every(e => !e.tenriRevivePending)
    && st.battle.defeatedEnemyIds.includes("tenri_ghoul")
    && st.battle.defeatedEnemyIds.includes("tenri_merged_ghouls"));

  st = battleOf([ghoul(180), mk("tenri_assault", 200), ghoul(180)]);
  check("B5", "无领主组合 / 其它敌方单位一律不误伤",
    A.settle(st) === false && st.battle.enemies[1].hp === 200
    && st.battle.enemies[0].hp === 180 && st.battle.defeatedEnemyIds.length === 0);
  st = battleOf([boss(0)]);
  check("B6", "单独领主（夏娃式单挑组）零改动",
    A.settle(st) === false && st.battle.defeatedEnemyIds.length === 0);
  st = battleOf([{ ...boss(0), side: "ally" }, ghoul(180)]);
  check("B7", "我方【合成少女】等 ally 单位不被当成领主",
    A.settle(st) === false && st.battle.enemies[1].hp === 180);
  st = battleOf([boss(0), mk("tenri_assault", 200), ghoul(180)]);
  check("B8", "同场其它敌方单位不被当成领主小兵误伤",
    A.settle(st) === true && st.battle.enemies[1].hp === 200
    && st.battle.enemies[2].hp === 0);
} catch (e) {
  check("B0", "VM 装配未抛异常", false, { error: String(e).slice(0, 220) });
}
const red = results.filter(r => !r.ok).map(r => r.id);
console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
if (!REVERT) {
  console.log(`RESULT ${results.length - red.length}/${results.length}`);
  if (red.length) process.exit(1);
} else {
  const EXPECT = {
    noHook: ["A1"], noManifest: ["A2"], noGlobal: ["A3"],
    noReviveClear: ["A4", "B4"], noIds: ["A4", "B2", "B4"],
    noGuard: ["B1", "B2", "B3"], noMinionFilter: ["B8"], noIdempotent: ["B3"],
    noCatalog: ["A5"], noLive: ["A6"], noDocs: ["A7"],
    noSyncCompare: ["A8"], noCheckEndPending: ["A9"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
}
