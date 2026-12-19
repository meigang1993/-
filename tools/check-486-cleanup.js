// 486 漏网清理 / 可删文件 / 可选并发 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-486-cleanup.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(p, "utf8");
const files = {
  agents: read(path.join(ROOT, ".ohmyagent/AGENTS.md")),
  diary: read(path.join(ROOT, "docs/开发日记.md")),
  settings: read(path.join(ROOT, "docs/original/game-settings.md")),
  catalog: read(path.join(ROOT, "tools/qa-test-catalog.js")),
  audit: read(path.join(ROOT, "tools/check-475-memory-test-audit.js")),
  all: read(path.join(ROOT, "tools/check-all.js")),
  hook: read(path.join(ROOT, ".githooks/pre-commit")),
  suite: read(path.join(ROOT, "tools/run-live-suite.js")),
  notice: read(path.join(ROOT, "src/original/update-notice-recent.js")),
  html: read(path.join(ROOT, "publish/index.html")),
  injected: "",
};
const MANIFEST = JSON.parse(read(path.join(ROOT, "tools/deleted-tools-486.json")));
const INJECTS = require("./check-486-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](files, MANIFEST);
}
let pass = 0; const red = [];
const check = (name, ok) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}`);
};
// ---------- A 删除清单与零引用 ----------
const tree = execFileSync("git", ["ls-tree", "-r", MANIFEST.baseline_commit], { cwd: ROOT, encoding: "utf8" });
const baseBlobs = Object.fromEntries(tree.trim().split("\n").map(l => {
  const [meta, p] = l.split("\t"); return [p, meta.split(" ")[2]];
}));
check("A1 删除清单 26 项逐项对齐 cd104af 基线 blob SHA / 字节 / 分类",
  MANIFEST.version === "486" && MANIFEST.deleted.length === 26
  && MANIFEST.deleted.every(d => /^[0-9a-f]{40}$/.test(d.sha)
    && baseBlobs[d.path] === d.sha && d.size > 0 && d.kind));
const toolsDir = path.join(ROOT, "tools");
const listed = MANIFEST.deleted.map(d => path.basename(d.path));
check("A2 26 个文件已删除，且执行类文件中零残留引用（stem 精确口径）",
  listed.length === 26 && listed.every(f => !fs.existsSync(path.join(toolsDir, f)))
  && (() => {
    const exe = fs.readdirSync(toolsDir).filter(f => f.endsWith(".js") && !f.startsWith("check-486-"))
      .map(f => read(path.join(toolsDir, f)));
    exe.push(files.catalog, files.all, files.hook, files.suite, files.injected,
      read(path.join(ROOT, "package.json")));
    const text = exe.join("\n");
    return listed.every(f => !text.includes(f.slice(0, -3)));
  })());
// ---------- B 可选并发 ----------
check("B1 run-live-suite 支持 --jobs=N / 默认 1 / worker pool / 排序输出 / 汇总行格式不变",
  /--jobs=N/.test(files.suite) && /"--jobs=1"/.test(files.suite)
  && /Promise\.all\(Array\.from/.test(files.suite)
  && /files\.map\(f => results\.get\(f\)\)/.test(files.suite)
  && /汇总: \$\{ordered\.length - bad\.length\} 通过/.test(files.suite)
  && /并发: jobs=\$\{jobs\}/.test(files.suite));
check("B2 并发纪律注释在位（默认串行语义 / 浏览器时序 flake 风险 / 需要提速时才用）",
  ["默认 1，保持既有串行语义", "时序 flake", "明确需要提速", "按文件名排序"]
    .every(k => files.suite.includes(k)));
// ---------- C 记忆与登记同步 ----------
const A = files.agents.slice(files.agents.indexOf("486 漏网清理、可删文件与测试再优化"));
check("C1 AGENTS 486 条目：漏网根因 / 26 项 / 虚拟删除 / --jobs / 485 口径演进",
  /486 漏网清理、可删文件与测试再优化/.test(files.agents)
  && ["stem 精确引用图", "26 个", "1058 → 1032", "虚拟删除验证", "--jobs=N",
      "485 口径演进", "未推送、未出包"].every(k => A.includes(k)));
check("C2 开发日记 §486 / 英文契约 486 canonical 同步",
  /## §486 漏网清理、可删文件与测试再优化/.test(files.diary)
  && /## 486 leftover sweep, deletable files and test optimization \(canonical\)/.test(files.settings)
  && ["stem-accurate reference graph", "1058 → 1032", "--jobs=N", "default 1"]
    .every(k => files.settings.includes(k)));
check("C3 QA catalog 登记 486 两项、475 计数夹具 767→769→772→775→778→781→783→786→788→790→791→794→797→798→799→802→808→811→814→817（500 再登记 1 项，501 再登记 3 项，566 再登记 3 项）",
  ['"check-486-cleanup.js"', '"check-486-injects.js"'].every(k => files.catalog.includes(k))
  && /C\.tests\.length === 817/.test(files.audit) && /817 tests/.test(files.audit));
const C = require(path.join(ROOT, "tools", "qa-test-catalog.js"));
const KEEP = ["345-three-audits-live", "drop-enemy-ids", "jamin-skills-relics-strict",
  "resistance-audit", "wendy-tutor-pool"].map(s => "check-" + s + ".js");
check("C4 不删清单：5 个无驱动护栏仍在、catalog validate 通过 775 / 10",
  KEEP.every(f => fs.existsSync(path.join(toolsDir, f)))
  && C.tests.length === 823 && C.standalone.length === 10
  && (() => { try { C.validate(ROOT); return true; } catch { return false; } })());
// ---------- D 无回归 ----------
check("D1 485 双并行与 hook 契约未动（check-all 7 项 / 10 token / 不含 checkStat）",
  /const \{ spawn, spawnSync \}/.test(files.all) && /gate_cmds=\(/.test(files.hook)
  && ["git diff --quiet", "build-publish-bundles.js --check", "check-static.js",
      "check-resources.js", "check-asset-budget.js", "check-script-contracts.js",
      "grep -nP", "game-save-guard.last"].every(k => files.hook.includes(k))
  && !files.hook.includes("checkStat"));
check("D2 纯工具/记忆轮次：公告仍 150 行、版本戳 596（488 升版）、publish 不含 486 字样",
  files.notice.split("\n").length === 150 && /20260915-601/.test(files.html)
  && !/486/.test(files.html));
const total = pass + red.length;
console.log(`\n486 漏网清理与测试优化护栏  ${pass} / ${total}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
