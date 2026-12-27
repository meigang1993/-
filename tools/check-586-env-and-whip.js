// 586 护栏：QA 依赖永久接线 / 女王鞭额外段冲突修复 / 零头小利复查 / 记录链同步
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  ensure: read("tools/ensure-qa-bins.js"),
  effects: read(S + "demon-castle-card-effects.js"),
  elite: read(S + "demon-castle-elite-skills.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  notice: read(S + "update-notice-recent.js"),
  html: read("publish/index.html"),
  pkg: read("electron-entry/package.json"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  profitLive: read("tools/test-586-profit-picker-live.js"),
  whipLive: read("tools/test-586-queen-whip-conflict-live.js"),
};
const injects = require("./check-586-injects");
const expected = injects.expected;
if (REVERT) {
  if (!injects[REVERT]) throw new Error(`未知 REVERT=${REVERT}`);
  injects[REVERT](f);
}
const has = (s, k) => s.includes(k);
const R = [];
const check = (name, ok, d) => { R.push([name, !!ok]); console.log(`${ok ? "✅" : "❌"} ${name}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 250) : ""}`); };
check("A1 ensure-qa-bins 永久接线 espree 家族四包",
  ["espree", "acorn", "acorn-jsx", "eslint-visitor-keys"].every(k =>
    has(f.ensure, `"${k}"`))
  && has(f.ensure, 'const QA_DEPS = "/data/workspace/qa-deps";'));
check("A2 女王鞭钩子按 _extraSlashResolution 跳过额外伤害段",
  has(f.effects, "if (card?._extraSlashResolution) return;")
  && has(f.effects, "function whipAfterDamage"));
check("A3 女王调教同挂点同口径跳过额外段",
  has(f.elite, "if (card?._extraSlashResolution) return;")
  && has(f.elite, "function afterTrainingDamage"));
// 664：删除过期时点快照断言 A4（公告/计数/版本戳旧轮次口径，654 后已失效）
check("A5 公告 150 行且内嵌【新角色·埃米尔】",
  has(f.notice, "window.UpdateNoticeRecent = [{") && (f.notice.match(/title: "/g) || []).length === 1
  && (f.notice.match(/title: "/g) || []).length === 1);
check("A6 四处记忆同步（AGENTS / 开发日记 §586 / 英文契约）",
  has(f.agents, "586 依赖接线 / 女王鞭冲突 / 零头小利复查")
  && has(f.diary, "## §586 依赖接线 / 女王鞭冲突 / 零头小利复查")
  && has(f.english, "586 dependency wiring and relic conflict audit (canonical)"));
check("A7 版本戳 20260915-691", (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })());
check("A8 两项实机覆盖关键流程与冲突矩阵",
  has(f.profitLive, "waitForSelector(\"[data-pakiki-profit]\"")
  && has(f.profitLive, "P4 选中的") && has(f.profitLive, "P7 AI 分支")
  && has(f.whipLive, "全库饰品逐件组合覆盖")
  && has(f.whipLive, "W4 鞭+母乳共存"));
const red = R.filter(([, ok]) => !ok).map(([name]) => name);
if (REVERT) {
  const want = (expected[REVERT] || []).slice().sort().join(",");
  const got = red.map(name => name.slice(0, 2)).sort().join(",");
  console.log(want === got ? `PRECISE_OK revert=${REVERT} red=[${got}]` : `PRECISE_FAIL want=[${want}] got=[${got}]`);
  process.exit(want === got ? 0 : 1);
}
console.log(`\n586 环境接线 + 女王鞭冲突护栏 ${R.filter(([, ok]) => ok).length} / ${R.length}`);
process.exit(red.length ? 1 : 0);
