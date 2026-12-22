// 395 装甲运输车副本胜利卡关 · 静态护栏 + REVERT 反向验证
// 用法：node tools/check-395-carrier-dungeon-continue.js [REVERT=noSyncCall|noSyncImpl|noRevivalGuard|noBundle|catalog|notice|diary|agents|settings]
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  settlement: read("battle-session-settlement.js"),
  bundle: fs.readFileSync(path.join(__dirname, "..", "publish", "bundles", "battle-flow.min.js"), "utf8"),
  reinforce: read("ruins-elite-prepare-skills.js"),
  nodeRewards: read("dungeon-node-rewards.js"),
  coreSettlement: read("local-core-dungeon-settlement.js"),
  lifecycle: read("battle-damage-lifecycle.js"),
  catalog: fs.readFileSync(path.join(__dirname, "qa-test-catalog.js"), "utf8"),
  notice: read("update-notice-recent.js"),
  diary: fs.readFileSync(path.join(__dirname, "..", "docs", "开发日记.md"), "utf8"),
  agents: fs.readFileSync(path.join(__dirname, "..", ".ohmyagent", "AGENTS.md"), "utf8"),
  settings: fs.readFileSync(path.join(__dirname, "..", "docs", "original", "game-settings.md"), "utf8"),
};
const revert = {
  noSyncCall: () => {
    files.settlement = files.settlement.replace("    syncDefeatedEnemies(battle);\n", "");
    files.bundle = files.bundle.replace(
      /if\(function syncDefeatedEnemies\(e\)\{[^}]*?\}\}\(l\),/, "if(");
  },
  noSyncImpl: () => {
    // 模拟「补齐函数只剩空壳」：去掉实际 push，护栏必须打红
    files.settlement = files.settlement.replace("      ids.push(enemy.id);\n", "");
    files.bundle = files.bundle.replace("t.includes(e.id)||t.push(e.id)", "t.includes(e.id)");
  },
  noRevivalGuard: () => {
    files.settlement = files.settlement.replace(
      '        || window.SakuraRisaSkills?.pendingRevival?.(enemy)\n', "");
    files.bundle = files.bundle.replace(
      "window.SakuraRisaSkills?.pendingRevival?.(e)||", "");
  },
  noBundle: () => {
    // 模拟「bundle 未随源码重建」：整段补齐调用从压缩产物里消失
    const i = files.bundle.indexOf("if(function syncDefeatedEnemies(e){");
    const j = i >= 0 ? files.bundle.indexOf("(l),", i) : -1;
    if (i >= 0 && j > i) {
      files.bundle = files.bundle.slice(0, i) + "if("
        + files.bundle.slice(j + "(l),".length);
    } else {
      files.bundle = files.bundle.replace("syncDefeatedEnemies", "missingSync");
    }
  },
  catalog: () => {
    files.catalog = files.catalog
      .replace(/"check-395-carrier-dungeon-continue.js",\n/, "")
      .replace(/"test-395-carrier-dungeon-continue-live.js",\n/, "");
  },
  notice: () => { files.notice = files.notice.replace("【395 增援部队结算】", "【已撤销】"); },
  diary: () => { files.diary = files.diary.replace("## 2026-12-06 · §395", "## 已撤销"); },
  agents: () => { files.agents = files.agents.replace("- 395：", "- 已撤销："); },
  settings: () => { files.settings = files.settings.replace("**395 carrier dungeon continue**", "**revoked**"); },
};
if (REVERT) {
  if (!revert[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  revert[REVERT]();
}

let pass = 0, total = 0;
const T = (name, ok) => {
  total += 1; if (ok) pass += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}`);
};
const s = files.settlement, b = files.bundle;

// ---------- 源码契约 ----------
T("01 胜利结算入口调用 syncDefeatedEnemies(battle)",
  /const battle = state\.battle;\n    if \(!battle\) return false;\n    syncDefeatedEnemies\(battle\);/.test(s));
T("02 补齐函数按敌方 / hp<=0 / 有 id 过滤",
  /enemy\?\.side !== "enemy" \|\| enemy\.hp > 0 \|\| !enemy\.id/.test(s));
T("03 与 lifecycle.markDefeated 同口径：排除待复活 + 去重",
  /SakuraRisaSkills\?\.pendingRevival\?\.\(enemy\)/.test(s)
  && /ids\.includes\(enemy\.id\)/.test(s)
  && /ids\.push\(enemy\.id\)/.test(s));
T("04 只在 win 分支补齐（败北不写击败名单）",
  s.indexOf("syncDefeatedEnemies(battle);") > s.indexOf("if (!win) {"));
T("05 393 修复未退化：自损致死不推 hp-loss 浮字",
  /if \(lost > 0 && unit\.hp > 0\)/.test(files.reinforce));
T("06 根因成立：增援代价直接 applyDamage，不走 damage 链",
  /BattleHpValue\.applyDamage\(unit, loss\)/.test(files.reinforce)
  && /markDefeated\(state, target\)/.test(files.lifecycle));
T("07 根因成立：副本结算把 defeatedEnemyIds 原样传给 settleDungeon",
  /defeatedEnemyIds: battle\.defeatedEnemyIds \|\| \[\]/.test(files.nodeRewards));
T("08 根因成立：settleDungeon 要求击败名单与节点敌人完全一致",
  /!enemyIds\.every\(id => defeated\.includes\(id\)\) \|\| defeated\.some\(id => !enemyIds\.includes\(id\)\)/.test(files.coreSettlement));
T("09 压缩产物同源（battle-flow.min.js）",
  /function syncDefeatedEnemies\(e\)/.test(b)
  && /e\.defeatedEnemyIds\|\|=\[\]/.test(b)
  && /"enemy"!==e\?\.side\|\|e\.hp>0\|\|!e\.id/.test(b));
T("10 压缩产物里补齐调用在 pendingVictory 分支之前",
  b.indexOf("syncDefeatedEnemies") < b.indexOf("pendingVictory=!0"));

// ---------- 资产登记 / 文档 ----------
T("11 QA 目录登记 395 护栏与实机脚本",
  ["check-395-carrier-dungeon-continue.js",
    "test-395-carrier-dungeon-continue-live.js"]
    .every(f => files.catalog.includes('"' + f + '"')));
T("12 公告含【628 四项复查 / 公告清理】且仍为 149 行",
  files.notice.includes("【628 四项复查 / 公告清理】") && files.notice.trimEnd().split("\n").length === 5);
T("13 公告写明「继续探索」与副本地图",
  files.notice.includes("继续探索") && files.notice.includes("副本地图"));
T("14 开发日记含 §395", files.diary.includes("## 2026-12-06 · §395"));
T("15 AGENTS 含 395 纪律", files.agents.includes("- 395："));
T("16 英文契约含 395 carrier dungeon continue",
  files.settings.includes("**395 carrier dungeon continue**"));
T("17 结算文件未超 189 行硬约束", s.trimEnd().split("\n").length <= 189);

console.log(`\nCHECK ${pass}/${total}` + (REVERT ? `  REVERT=${REVERT}` : ""));
if (!REVERT && pass !== total) process.exit(1);
if (REVERT && pass === total) process.exit(2);  // 反向验证必须打红
