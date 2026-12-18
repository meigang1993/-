// 484 本地提交性能风险记忆 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-484-git-perf-risk.js [REVERT=<key>]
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
  hook: read(path.join(ROOT, ".githooks/pre-commit")),
  audit: read(path.join(ROOT, "tools/check-475-memory-test-audit.js")),
  script: read(path.join(OFF, "bin/fast-git-config.sh")),
  receipt: read(path.join(OFF, "releases/484-git-perf-receipt.md")),
};
const INJECTS = require("./check-484-injects.js");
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
const A = files.agents.slice(files.agents.indexOf("484 本地提交性能优化风险记忆"));
check("A1 AGENTS 484 风险条目：根因 / 三项配置 / 理论漏检 / 兜底 / 不进远端",
  /484 本地提交性能优化风险记忆/.test(files.agents)
  && ["checkStat=minimal", "trustctime=false", "untrackedCache=true", "mtime", "size",
      "漏检", "兜底", "不进推送清单"].every(k => A.includes(k)));
check("A2 AGENTS 风险条目写明缓解纪律：幂等脚本 / 拆开执行 / 不回滚 / 不改 hook",
  ["fast-git-config.sh", "拆开执行", "不回滚优化", ".githooks/pre-commit", "理论风险"]
    .every(k => A.includes(k)));
const D = files.diary.slice(files.diary.indexOf("## §484"));
check("A3 开发日记 §484 同步风险本体与缓解纪律",
  /## §484 本地提交性能优化风险记忆/.test(files.diary)
  && ["理论风险", "mtime", "漏检", "兜底", "拆开执行"].every(k => D.includes(k)));
const S = files.settings.slice(files.settings.indexOf("## 484 git commit performance optimization"));
check("A4 英文契约 484 canonical：risk / mtime+size / mitigation / local-only boundary",
  /## 484 git commit performance optimization and risk \(canonical\)/.test(files.settings)
  && ["Risk to remember", "mtime", "size", "miss unstaged changes", "Mitigation",
      "split commit commands", "local-only"].every(k => S.includes(k)));
check("B1 幂等脚本头部固化风险提示与三项配置",
  ["已知风险", "漏检", "兜底", "core.checkStat minimal", "core.trustctime false",
   "core.untrackedCache true"].every(k => files.script.includes(k)));
check("B2 484 回执补注「用户明确要求记住」与落地清单",
  /用户 2026-12-14 明确要求「记住风险」/.test(files.receipt)
  && /check-484-git-perf-risk\.js/.test(files.receipt));
check("B3 .githooks/pre-commit 未被改动（门禁五项与 diff 守门仍在、不含 checkStat）",
  ["git diff --quiet --", "build-publish-bundles.js --check", "check-static.js",
   "check-resources.js", "check-asset-budget.js", "check-script-contracts.js"]
    .every(k => files.hook.includes(k)) && !files.hook.includes("checkStat"));
check("B4 QA catalog 登记 484 护栏与注入表",
  ['"check-484-git-perf-risk.js"', '"check-484-injects.js"']
    .every(k => files.catalog.includes(k)));
check("B5 475 计数夹具随登记同步 763→765→767→769→772→775→778→781→783→802→808（484 风险 + 485 并行 + 486 清理 + 492 桌面版 ZIP + 566 锚点自愈，lives / groups 不变）",
  /C\.tests\.length === 817/.test(files.audit) && /817 tests/.test(files.audit)
  && /484 风险记忆/.test(files.audit));
const total = pass + red.length;
console.log(`\n484 提交性能风险记忆护栏  ${pass} / ${total}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
