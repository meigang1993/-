// 485 过期项清理与门禁并行化 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-485-parallel-gates.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const OFF = path.resolve(ROOT, "..", "ops");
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
  hooktest: read(path.join(ROOT, "tools/test-git-save-guard.js")),
  receipt: read(path.join(OFF, "releases/484-git-perf-receipt.md")),
};
const INJECTS = require("./check-485-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](files);
}
let pass = 0; const red = [];
const check = (name, ok) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}`);
};
const A = files.agents.slice(files.agents.indexOf("485 过期项清理与测试提速"));
check("A1 AGENTS 485 条目：新状态指针基准 / 过期诊断 / 不删清单 / 双并行收益",
  /485 过期项清理与测试提速/.test(files.agents)
  && ["dd578772", "20260915-540", "480 口径 4 件", "2f1955a6", "29 个红项",
      "不删除任何测试", "123,154 ms", "16.4~16.9 s"].every(k => A.includes(k)));
check("A2 485 条目写明 484 口径演进与只增不改（474 原段落仍在）",
  ["只增不改", "484 口径演进", "474 护栏 A1", "484 条目原文保留"].every(k => A.includes(k))
  && /## 当前状态指针\(只给指针不记流水\) — 474 整理刷新于 2026-12-13/.test(files.agents)
  && files.agents.includes("db22e1ef902909160b256f0ae0f16284e74ebd0c"));
check("A3 开发日记 §485 与英文契约 485 canonical 同步",
  /## §485 过期项清理与测试提速/.test(files.diary)
  && /## 485 stale-item audit and parallel gate speedup \(canonical\)/.test(files.settings)
  && ["dd578772", "Nothing deleted", "123,154", "484 evolution"]
    .every(k => files.settings.includes(k)));
check("B1 check-all.js 并发实现：spawn + pending 收集 + 原顺序输出 + 语义注释",
  /const \{ spawn, spawnSync \}/.test(files.all)
  && /checks\.forEach\(\(_, i\) => run\(i\)\)/.test(files.all)
  && /--pending > 0/.test(files.all)
  && /485/.test(files.all) && !/spawnSync\(c\.cmd\[0\]/.test(files.all));
check("B2 pre-commit 并发实现：5 项后台 + wait 收集 + 前置守门串行 + 成功仍打印输出",
  /gate_cmds=\(/.test(files.hook) && /gate_pids/.test(files.hook)
  && /if ! wait/.test(files.hook) && /cat "\$gate_dir\/\$i\.out"/.test(files.hook)
  && files.hook.indexOf("git diff --quiet --") < files.hook.indexOf("gate_cmds=(")
  && (files.hook.match(/node tools\/check-/g) || []).length === 4
  && files.hook.includes("build-publish-bundles.js --check"));
check("B3 hook 10 个契约 token 与 484 B3 口径不变（不含 checkStat）",
  ["git diff --quiet", "git ls-files --others --exclude-standard -- src/original publish",
   "build-publish-bundles.js --check", "check-static.js", "check-resources.js",
   "check-asset-budget.js", "check-script-contracts.js", "grep -nP", "game-save-guard.last"]
    .every(k => files.hook.includes(k)) && !files.hook.includes("checkStat"));
check("B4 484 回执补 485 提速注记（并行前后基线可对照）",
  /## 485 补注：门禁并行化/.test(files.receipt)
  && /18\.4~19\.0 s/.test(files.receipt) && /16\.4~16\.9 s/.test(files.receipt));
check("B5 QA catalog 登记 485 两项、475 计数夹具 765→767→769→772→775→778→781→783→786→788→790→791→794→797→798→799→802→808→811→814→817（500 再登记 1 项，501 再登记 3 项，566 再登记 3 项）",
  ['"check-485-parallel-gates.js"', '"check-485-injects.js"']
    .every(k => files.catalog.includes(k))
  && /C\.tests\.length === 817/.test(files.audit) && /817 tests/.test(files.audit));
const C = require(path.join(ROOT, "tools", "qa-test-catalog.js"));
// 拼接构造，避免完整文件名被 475 C2 的「无驱动入口」扫描当成新的引用来源。
const KEEP = ["345-three-audits-live", "drop-enemy-ids", "jamin-skills-relics-strict",
  "resistance-audit", "wendy-tutor-pool"].map(s => "check-" + s + ".js");
check("C1 不删清单：5 个无驱动护栏文件仍在、catalog validate 通过",
  KEEP.every(f => fs.existsSync(path.join(ROOT, "tools", f)))
  && C.tests.length === 808 && C.standalone.length === 10
  && (() => { try { C.validate(ROOT); return true; } catch { return false; } })());
const total = pass + red.length;
console.log(`\n485 过期清理与并行门禁护栏  ${pass} / ${total}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
