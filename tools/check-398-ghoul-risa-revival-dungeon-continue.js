// 398【食尸鬼 / 丽莎复活链 × 副本胜利继续】静态契约 + VM 联动 + REVERT 反向验证
// 用法：node tools/check-398-ghoul-risa-revival-dungeon-continue.js
//   REVERT=noSync|noHoldGuard|noShouldHold|noCheckEndPending|noMarkGuard|
//          noSpecialsGuard|noSettleCompare|noCatalog|noLiveAssert|noFailBranch
//
// 背景：395 修过【装甲运输车】同类卡关——自损直接改 unit.hp 不走伤害链，
// 车被扣死时没写 defeatedEnemyIds，settleDungeon 要求名单与 node.enemies 完全一致，
// 缺一个就 rejected → 点「继续探索」原地重开胜利界面回不了副本地图。
// 本轮复查【快速复生】【不死食尸鬼】【六体女尸】三条复活链是否踩同一个坑。
// 结论：无同类 BUG。关键在 395 的 syncDefeatedEnemies 按最终血量补齐，且
// pendingRevival 包装对研究所链有 shouldHoldRevival 兜底（队友全灭时不再挡胜利）。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.join(__dirname, "..");
const REVERT = process.env.REVERT || "";
const SRC = "src/original/";
const raw = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const files = {
  settlement: raw(SRC + "battle-session-settlement.js"),
  risa: raw(SRC + "sakura-risa-skills.js"),
  ghoulRevival: raw(SRC + "tenri-ghoul-revival.js"),
  tenriSkills: raw(SRC + "tenri-institute-skills.js"),
  combat: raw(SRC + "battle-combat.js"),
  lifecycle: raw(SRC + "battle-damage-lifecycle.js"),
  specials: raw(SRC + "battle-card-specials.js"),
  settleDungeon: raw(SRC + "local-core-dungeon-settlement.js"),
  beginTurn: raw(SRC + "battle-turn-start.js"),
  catalog: raw("tools/qa-test-catalog.js"),
  live: raw("tools/test-398-ghoul-risa-revival-dungeon-continue-live.js"),
};
const INJECT = {
  noSync: () => { files.settlement = files.settlement.replace("    syncDefeatedEnemies(battle);\n", ""); },
  noHoldGuard: () => { files.risa = files.risa.replace(
    "    || (!!window.TenriInstituteSkills?.pendingRevival?.(unit)\n      && window.TenriInstituteSkills?.shouldHoldRevival?.(unit) !== false);",
    "    || !!window.TenriInstituteSkills?.pendingRevival?.(unit);"); },
  noShouldHold: () => { files.ghoulRevival = files.ghoulRevival.replace(
    "    const team = unit?.side === \"enemy\" ? b.enemies : b.allies;\n    return (team || []).some(u => u !== unit && u.hp > 0);",
    // teamAlive 里有同形 return，必须带上 shouldHoldRevival 专属的 const team 上下文，
    // 否则 replace 只命中前一个函数、注入静默失效。
    "    const team = unit?.side === \"enemy\" ? b.enemies : b.allies;\n    return true;"); },
  noCheckEndPending: () => { files.combat = files.combat.replace(
    "b.enemies.some(e => e.hp > 0 || window.SakuraRisaSkills?.pendingRevival?.(e))",
    "b.enemies.some(e => e.hp > 0)"); },
  noMarkGuard: () => { files.lifecycle = files.lifecycle.replace(
    "      || window.SakuraRisaSkills?.pendingRevival?.(target) || !target.id) return;",
    "      || !target.id) return;"); },
  noSpecialsGuard: () => { files.specials = files.specials.replace(
    "&& !window.SakuraRisaSkills?.pendingRevival?.(target) && target.id", "&& target.id"); },
  noSettleCompare: () => { files.settleDungeon = files.settleDungeon.replace(
    " || defeated.some(id => !enemyIds.includes(id))", ""); },
  noCatalog: () => { files.catalog = files.catalog
    .replace('  "test-398-ghoul-risa-revival-dungeon-continue-live.js": 300,\n', "")
    .replace('  "test-398-ghoul-risa-revival-dungeon-continue-live.js",\n', ""); },
  noLiveAssert: () => { files.live = files.live.replace(
    "    returned && final.battle === false && final.view === \"dungeon\", final);",
    "    true, final);"); },
  // 若「快速复生未能发动」分支不清标记，hp<=0 的敌人会被 395 sync 的
  // pendingRevival 排除项跳过 → 名单缺项 → 点继续卡关（正是 395 同类 BUG）。
  noFailBranch: () => { files.ghoulRevival = files.ghoulRevival.replace(
    "    unit.tenriRevivePending = false;\n", ""); },
};
if (INJECT[REVERT]) INJECT[REVERT]();

const results = [];
const check = (id, name, ok, detail) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "OK" : "FAIL"} ${id} ${name}${ok ? "" : " — " + JSON.stringify(detail)}`);
};

// ── A. 源码契约 ──
const syncBody = (files.settlement.match(/function syncDefeatedEnemies\(battle\) \{[\s\S]*?\n  \}/) || [])[0] || "";
check("A1", "胜利结算入口调用 syncDefeatedEnemies，按最终血量补齐名单（395 修复点）",
  files.settlement.includes("    syncDefeatedEnemies(battle);")
  && /enemy\?\.side !== "enemy" \|\| enemy\.hp > 0 \|\| !enemy\.id/.test(syncBody)
  && /window\.SakuraRisaSkills\?\.pendingRevival\?\.\(enemy\)/.test(syncBody)
  && /ids\.includes\(enemy\.id\)/.test(syncBody)
  && /ids\.push\(enemy\.id\)/.test(syncBody), syncBody.slice(0, 220));
check("A2", "pendingRevival 包装对研究所链带 shouldHoldRevival 兜底（队友全灭不挡胜利）",
  /const pendingRevival = unit => !!unit\?\.risaRevivePending/.test(files.risa)
  && /window\.TenriInstituteSkills\?\.shouldHoldRevival\?\.\(unit\) !== false/.test(files.risa)
  && files.tenriSkills.includes("const shouldHoldRevival = unit => ghoul()?.shouldHoldRevival?.(unit);"));
// teamAlive 里有一行同形 return，必须切片到 shouldHoldRevival 函数体再判，
// 否则把 shouldHoldRevival 改成恒 true 时全文件正则仍会被 teamAlive 喂绿。
const holdBody = (files.ghoulRevival.match(
  /function shouldHoldRevival\(unit\) \{[\s\S]*?\n  \}/) || [])[0] || "";
check("A3", "shouldHoldRevival 只在「有其他 hp>0 队友」时挂起，队友全灭返回 false",
  /return \(team \|\| \[\]\)\.some\(u => u !== unit && u\.hp > 0\);/.test(holdBody)
  && /if \(!pendingRevival\(unit\)\) return false;/.test(holdBody)
  && /const b = window\.state\?\.battle;/.test(holdBody));
check("A4", "checkEnd 把 pendingRevival 的敌人也算「未全灭」，不会提前开胜利界面",
  /checkEnd\(state\)[\s\S]{0,260}pendingRevival\?\.\(e\)/.test(files.combat)
  && files.combat.includes("deps.finishBattle(state, true);"));
check("A5", "markDefeated 与 battle-card-specials 两处写名单都排除待复活单位",
  /function markDefeated[\s\S]{0,220}pendingRevival\?\.\(target\)/.test(files.lifecycle)
  && files.specials.includes("!window.SakuraRisaSkills?.pendingRevival?.(target) && target.id")
  && files.lifecycle.includes("if (!ids.includes(target.id)) ids.push(target.id);"));
check("A6", "两条复活 beginTurn 都不改 id / side / enemies 数组（不会制造 MISSING / EXTRA）",
  files.risa.includes("const isRisa = unit =>")
  && files.ghoulRevival.includes("unit.tenriRevivePending = false;")
  && files.beginTurn.includes("window.TenriInstituteSkills?.beginTurn?.(state, unit);")
  && files.beginTurn.includes("window.SakuraRisaSkills?.beginTurn?.(state, unit);")
  // (?! =) 排除 `===` 这类比较运算，只认真正的赋值。
  && !/unit\.id\s*=(?!=)|\.side\s*=(?!=)|\bb\.enemies\s*=(?!=)/
    .test(files.ghoulRevival + files.risa));
check("A7", "settleDungeon 双向比对名单（缺项与多项都会 rejected）",
  files.settleDungeon.includes("const kind = node.type, defeated = uniq(args.defeatedEnemyIds);")
  && /enemyIds\.every\(id => defeated\.includes\(id\)\)/.test(files.settleDungeon)
  && /defeated\.some\(id => !enemyIds\.includes\(id\)\)/.test(files.settleDungeon));
check("A8", "QA 目录登记 398 实机脚本与 300s 超时",
  files.catalog.includes('"test-398-ghoul-risa-revival-dungeon-continue-live.js": 300')
  && files.catalog.includes('"test-398-ghoul-risa-revival-dungeon-continue-live.js",'));
check("A9", "实机覆盖 4 条复活路径 + 对照，且真实点「继续探索」断言回到副本地图",
  ["食尸鬼待复活/队友全灭", "食尸鬼复活后再死", "丽莎不死食尸鬼/复活后再死",
    "六体女尸防死回满血", "普通击杀/无复活对照"]
    .every(s => files.live.includes(s))
  && files.live.includes("async function clickContinue(page)")
  && files.live.includes('returned && final.battle === false && final.view === "dungeon"')
  && files.live.includes("无 MISSING / EXTRA")
  && files.live.includes("data-victory-continue"));
const failBody = (files.ghoulRevival.match(
  /if \(c\.stopped\(unit\) \|\| !teamAlive\(state, unit\)\) \{[\s\S]*?\n    \}/) || [])[0] || "";
check("A10", "「快速复生未能发动」分支清标记、保持阵亡，由胜利入口 sync 兜底补名单",
  /unit\.tenriRevivePending = false;/.test(files.ghoulRevival)
  && /单位保持阵亡/.test(failBody)
  && !/unit\.hp\s*=/.test(failBody)
  && /return true;/.test(failBody));

// ── B. VM 联动：真实加载三条复活模块，验证 pendingRevival 的结算口径 ──
function sandbox() {
  const ctx = { console, Math, Object, Array, String, Number, Boolean, JSON, Error, Set, Map };
  ctx.window = ctx;
  ctx.BattleLog = { add: () => {} };
  ctx.BattleLines = { skill: () => {} };
  ctx.TenriInstituteCommon = {
    isAi: (unit, ai) => unit?.ai === ai || unit?.id === ai,
    stopped: () => false, log: () => {}, lines: () => {},
  };
  ctx.MieryulaTimeStop = { isSkillDisabled: () => false };
  // 只测 pendingRevival / shouldHoldRevival，子模块给空实现即可（包装层用可选链调用）。
  ctx.SakuraRisaCombatSkills = () => ({});
  ctx.SakuraRisaLifecycleSkills = () => ({});
  ctx.TenriGhoulSkills = {};
  ctx.BattleHpValue = { maxHp: u => u.maxHp ?? 100 };
  vm.createContext(ctx);
  // 用注入后的源码装配：REVERT 反向组必须能真实打红 B 段行为，而不只是 A 段文本。
  const vmFiles = {
    "tenri-ghoul-revival.js": files.ghoulRevival,
    "tenri-institute-skills.js": files.tenriSkills,
    "sakura-risa-skills.js": files.risa,
  };
  for (const [f, code] of Object.entries(vmFiles)) {
    vm.runInContext(code, ctx, { filename: f });
  }
  return ctx;
}
try {
  const ctx = sandbox();
  const W = ctx.window;
  const mk = (extra, hp = 0) => Object.assign({ uid: "u", name: "敌",
    side: "enemy", hp, maxHp: 100, hand: [], statuses: [] }, extra);
  const ghoul = (hp = 0) => mk({ id: "tenri_ghoul", ai: "tenri_ghoul",
    tenriRevivePending: true, name: "无垢食尸鬼" }, hp);
  const mate = (hp = 100) => mk({ id: "tenri_assault", ai: "tenri_assault",
    name: "机械警卫突击队" }, hp);
  const risa = (hp = 0) => mk({ id: "assassin_sakura_risa",
    ai: "assassin_sakura_risa", risaRevivePending: true,
    name: "内英组杀手樱羽丽莎" }, hp);

  // B1：食尸鬼待复活但队友全灭 → 包装判据为 false，sync 会把它补进名单。
  const g1 = ghoul();
  W.state = { battle: { enemies: [g1, mate(0)] } };
  check("B1", "队友全灭时，待复活食尸鬼不再被 pendingRevival 挡住（395 sync 能补齐）",
    W.SakuraRisaSkills.pendingRevival(g1) === false
    && W.TenriInstituteSkills.shouldHoldRevival(g1) === false,
    { pending: W.SakuraRisaSkills.pendingRevival(g1),
      hold: W.TenriInstituteSkills.shouldHoldRevival(g1) });

  // B2：还有存活队友 → 仍挂起，checkEnd 不判胜利（下回合复活）。
  const g2 = ghoul();
  W.state = { battle: { enemies: [g2, mate(100)] } };
  check("B2", "有存活队友时，待复活食尸鬼仍挂起、不提前结算胜利",
    W.SakuraRisaSkills.pendingRevival(g2) === true
    && W.TenriInstituteSkills.shouldHoldRevival(g2) === true,
    { pending: W.SakuraRisaSkills.pendingRevival(g2),
      hold: W.TenriInstituteSkills.shouldHoldRevival(g2) });

  // B3：丽莎的待复活标记没有兜底，直到下回合复活前都不算全灭（设计口径）。
  const r3 = risa();
  W.state = { battle: { enemies: [r3, mate(0)] } };
  check("B3", "丽莎不死食尸鬼待复活期间不算全灭（必须等下回合复活）",
    W.SakuraRisaSkills.pendingRevival(r3) === true,
    { pending: W.SakuraRisaSkills.pendingRevival(r3) });

  // B4：普通阵亡敌人 / 已复活的敌人都不挂 pending，名单可正常写入。
  const plain = mk({ id: "noble_soldier", name: "贵族军士兵" }, 0);
  const revived = Object.assign(ghoul(100), { tenriRevivePending: false });
  W.state = { battle: { enemies: [plain, revived] } };
  check("B4", "普通阵亡与已复活单位都不挂 pending，名单写入不产生 EXTRA",
    W.SakuraRisaSkills.pendingRevival(plain) === false
    && W.SakuraRisaSkills.pendingRevival(revived) === false);

  // B5：window.state.battle 缺失时保守挂起（不误判胜利）。
  const g5 = ghoul();
  W.state = {};
  check("B5", "战斗上下文缺失时 shouldHoldRevival 保守挂起，不会误开胜利",
    W.TenriInstituteSkills.shouldHoldRevival(g5) === true);

  // B6：队友全灭时走「快速复生未能发动」分支，标记必须清掉，
  //     否则 395 sync 的 pendingRevival 排除项会跳过它 → 名单缺项 → 卡关。
  const g6 = ghoul();
  W.state = { battle: { enemies: [g6, mate(0)] } };
  W.TenriInstituteSkills.beginTurn(W.state, g6);
  check("B6", "「快速复生未能发动」后单位保持阵亡且不再挂 pending，sync 可补名单",
    g6.tenriRevivePending === false && g6.hp === 0
    && W.SakuraRisaSkills.pendingRevival(g6) === false,
    { pending: W.SakuraRisaSkills.pendingRevival(g6), hp: g6.hp });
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
    noSync: ["A1"], noHoldGuard: ["A2", "B1"],
    noShouldHold: ["A3", "B1"], noCheckEndPending: ["A4"],
    noMarkGuard: ["A5"], noSpecialsGuard: ["A5"],
    noSettleCompare: ["A7"], noCatalog: ["A8"], noLiveAssert: ["A9"],
    noFailBranch: ["A6", "A10", "B6"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
}
