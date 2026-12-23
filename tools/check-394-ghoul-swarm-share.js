// 394 群尸齐攻 × 半魅魔血 主杀被吞 · 静态护栏 + REVERT 反向验证
// 用法：node tools/check-394-ghoul-swarm-share.js [REVERT=noDeferMain|noDeferResume|noSchedule|eagerActivate|catalog|notice|diary|agents|settings]
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  core: read("tenri-ghoul-core.js"),
  // 642 二轮消重：scheduleDeferredShares 的实现收口到共享 helper，护栏与
  // REVERT 注入必须同时覆盖 helper，否则「只调度不激活」的反向验证改不到真实代码。
  helpers: read("battle-common-helpers.js"),
  bundle: fs.readFileSync(path.join(__dirname, "..", "publish", "bundles", "battle-skills.min.js"), "utf8"),
  attackFlow: read("battle-combat-attack-flow.js"),
  shareQueue: read("hoshino-kaiichi-share-queue.js"),
  witherer: read("ruins-witherer-hundred-eyes.js") + "\n" + read("ruins-witherer-skills.js"),
  resume: read("battle-manual-continuation-resume.js"),
  catalog: fs.readFileSync(path.join(__dirname, "qa-test-catalog.js"), "utf8"),
  notice: read("update-notice-recent.js"),
  diary: fs.readFileSync(path.join(__dirname, "..", "docs", "开发日记.md"), "utf8"),
  agents: fs.readFileSync(path.join(__dirname, "..", ".ohmyagent", "AGENTS.md"), "utf8"),
  settings: fs.readFileSync(path.join(__dirname, "..", "docs", "original", "game-settings.md"), "utf8"),
};
const revert = {
  noDeferMain: () => {
    files.core = files.core.replace("    battle._deferSharePrompts = true;\n", "");
    files.bundle = files.bundle.replace("s._deferSharePrompts=!0;try{", "try{");
  },
  noDeferResume: () => {
    files.core = files.core.replace("    b._deferSharePrompts = true;\n", "");
    files.bundle = files.bundle.replace("a._deferSharePrompts=!0;try{", "try{");
  },
  noSchedule: () => {
    files.core = files.core.replace(/      scheduleDeferredShares\(state, (?:battle|b)\);\n/g, "");
    files.bundle = files.bundle.replace(/,scheduleDeferredShares\([a-z],[a-z]\)/g, "");
  },
  eagerActivate: () => {
    files.helpers = files.helpers.replace(
      "    window.HoshinoKaiichiShareQueue?.(deps)?.scheduleShare?.(state);",
      "    window.HoshinoKaiichiShare?.(deps)?.activateShare?.(state);");
  },
  catalog: () => {
    files.catalog = files.catalog
      .replace(/"check-394-ghoul-swarm-share.js",\n/, "")
      .replace(/"test-394-ghoul-swarm-share-live.js",\n/, "");
  },
  notice: () => { files.notice = files.notice.replace("【394 群尸齐攻】", "【已撤销】"); },
  diary: () => { files.diary = files.diary.replace("## 2026-12-06 · §394", "## 已撤销"); },
  agents: () => { files.agents = files.agents.replace("- 394：", "- 已撤销："); },
  settings: () => { files.settings = files.settings.replace("**394 ghoul swarm share defer**", "**revoked**"); },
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
const c = files.core, b = files.bundle, h = files.helpers;

// ---------- 源码契约 ----------
const iMain = c.indexOf("function beforeKillTargeted");
const iResume = c.indexOf("function resumeGhoulSwarm");
const iHelper = c.indexOf("function scheduleDeferredShares");
T("01 beforeKillTargeted 期间设 _deferSharePrompts 并在 finally 清除",
  iMain > 0 && /battle\._deferSharePrompts = true;/.test(c.slice(iMain, iHelper))
  && /finally \{\s*delete battle\._deferSharePrompts;/.test(c.slice(iMain, iHelper)));
T("02 resumeGhoulSwarm 续算链同样设/清 defer",
  iResume > 0 && /b\._deferSharePrompts = true;/.test(c.slice(iResume))
  && /finally \{\s*delete b\._deferSharePrompts;/.test(c.slice(iResume)));
T("03 两处驱动结束后都调 scheduleDeferredShares（薄封装转发不计入）",
  (c.match(/^\s+scheduleDeferredShares\(state, (?:battle|b)\);$/gm) || []).length === 2
  && /window\.BattleCommonHelpers\.scheduleDeferredShares\(state, battle\);/.test(c));
T("04 只调度不立即激活：共享 helper 内不得出现 activateShare（会同步置锁再吞主杀）",
  iHelper > 0 && /BattleCommonHelpers\.scheduleDeferredShares/.test(c.slice(iHelper))
  && /scheduleShare\?\.\(state\)/.test(h) && !/activateShare/.test(h));
T("05 共享 helper 传工厂所需 alive / allUnits",
  /alive: unit => !!unit && unit\.hp > 0/.test(h)
  && /allUnits: field => \(field\?\.allies \|\| \[\]\)\.concat\(field\?\.enemies \|\| \[\]\)/.test(h));
T("06 392 主循环 / 续算链的目标存活守卫仍在",
  /if \(!alive\(target\)\) break;/.test(c) && /if \(!alive\(target\)\) return;/.test(c));
T("07 385 挂起 ghoulSwarmResume 与 392 技能载荷排除仍在",
  /battle\.ghoulSwarmResume = \{/.test(c) && /b\.ghoulSwarmResume = \{ \.\.\.pending/.test(c)
  && /card\.type === "skill" \|\| card\._evaShadowSlash/.test(c)
  && /card\._ghoulSwarmDone/.test(c));
// 406 收口：旧断言写 3 处，但百眼 endTurn / resumeHundredEyes 各有一处 defer，
// 加群尸 beforeKillTargeted / resumeGhoulSwarm 两处，历史产物一直是 4 处（实测
// 3727b5a 与 406 后同为 4），属护栏自身漏算，不是拆分引入的增量。顺带把 406 的
// 装配顺序也纳入产物同源判据。
T("08 压缩产物同源：4 处 defer（百眼驱动+续算 / 群尸主循环+续算）与两处 helper 调度都在",
  (b.match(/_deferSharePrompts=!0/g) || []).length === 4
  && (b.match(/,scheduleDeferredShares\([a-z],[a-z]\)/g) || []).length === 4
  && /HoshinoKaiichiShareQueue/.test(b)
  && b.indexOf("RuinsWithererHundredEyes=") > 0
  && b.indexOf("RuinsWithererHundredEyes=") < b.indexOf("window.RuinsWithererSkills="));
T("09 攻击流程的 locked 守卫未被改动（根因成立，修在技能侧）",
  /if \(checkDefeat\(state\) \|\| state\.battle\?\.locked\) return;/.test(files.attackFlow));
T("10 半魅魔血弹窗工厂仍认 _deferSharePrompts（推迟判据有效）",
  /if \(battle\._deferSharePrompts\) return false;/.test(files.shareQueue));
T("11 百眼魅魔的同类 defer 范式仍在（对照，勿误删）",
  /battle\._deferSharePrompts = true;/.test(files.witherer)
  && /delete battle\._deferSharePrompts;/.test(files.witherer));
T("12 385 续算入口仍接 resumeGhoulSwarm",
  /TenriGhoulSkills\?\.resumeGhoulSwarm/.test(files.resume));

// ---------- 资产登记 / 文档 ----------
T("13 QA 目录登记 394 护栏与实机脚本",
  ["check-394-ghoul-swarm-share.js", "test-394-ghoul-swarm-share-live.js"]
    .every(f => files.catalog.includes('"' + f + '"')));
T("14 公告含【628 四项复查 / 公告清理】且仍为 149 行",
  files.notice.includes("【628 四项复查 / 公告清理】") && files.notice.trimEnd().split("\n").length === 5);
T("15 公告写明 2/3/4 人修复前 12/18/24 → 18/24/30",
  /12 \/ 18 \/ 24/.test(files.notice) && /18 \/ 24 \/ 30/.test(files.notice));
T("16 开发日记含 §394", files.diary.includes("## 2026-12-06 · §394"));
T("17 AGENTS 含 394 纪律", files.agents.includes("- 394："));
T("18 英文契约含 394 ghoul swarm share defer",
  files.settings.includes("**394 ghoul swarm share defer**"));
T("19 核心文件未超 189 行硬约束", c.trimEnd().split("\n").length <= 189);

console.log(`\nCHECK ${pass}/${total}` + (REVERT ? `  REVERT=${REVERT}` : ""));
if (!REVERT && pass !== total) process.exit(1);
if (REVERT && pass === total) process.exit(2);  // 反向验证必须打红
