"use strict";

/*
 * 聚合巡检：一次跑全部 5 项 pre-commit check + 行数巡检，
 * 统一输出每项状态 (PASS/FAIL) 与耗时，最后汇总。
 *
 * 与 .githooks/pre-commit 等价的快速本地验证。
 * 485 起 7 项并发执行（均为纯读校验、互不写文件），按原顺序输出结果，
 * 输出格式 / 退出码语义与串行版一致；容器 3 核下实测 123s → 17s。
 *
 * 用法: node tools/check-all.js
 * 退出码: 任一失败返回 1，全部通过返回 0。
 */

const { spawn, spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");

// 项目特定 fallback: 当前终端 PATH 缺 git 时, 尝试本地安装路径。
// 让工具在任何终端都能直接跑, 不必重启加载 PowerShell profile。
const gitFallback = "E:\\AI\\Git\\cmd";
function buildEnv() {
  const env = { ...process.env };
  try {
    const probe = spawnSync("git", ["--version"], { encoding: "utf8", windowsHide: true });
    if (probe.status === 0) return env;
  } catch {}
  if (fs.existsSync(gitFallback)) {
    // Windows env key 大小写不敏感: 找到真实 key 再覆盖, 避免新增 PATH 覆盖 Path
    const pathKey = Object.keys(env).find(k => k.toLowerCase() === "path") || "PATH";
    env[pathKey] = gitFallback + ";" + (env[pathKey] || "");
  }
  return env;
}
const childEnv = buildEnv();

// 5 项 pre-commit check + 行数巡检
const checks = [
  { name: "check:bundles",       cmd: ["node", "tools/build-publish-bundles.js", "--check"] },
  { name: "check:static",        cmd: ["node", "tools/check-static.js"] },
  { name: "check:resources",    cmd: ["node", "tools/check-resources.js"] },
  { name: "check:asset-budget", cmd: ["node", "tools/check-asset-budget.js"] },
  { name: "check:scripts",      cmd: ["node", "tools/check-script-contracts.js"] },
  { name: "check:module-deps",  cmd: ["node", "tools/check-test-module-deps.js"] },
  { name: "check:lines",        cmd: ["node", "tools/line-count.js", "--short"] },
];

const results = new Array(checks.length);
const startAll = Date.now();
let pending = checks.length;

// 485: 并发启动，全部结束后一次性按原顺序输出，避免交错日志。
function run(i) {
  const c = checks[i];
  const t0 = Date.now();
  const child = spawn(c.cmd[0], c.cmd.slice(1), {
    cwd: root,
    windowsHide: true,
    env: childEnv,
  });
  let stdout = "", stderr = "";
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", d => { stdout += d; });
  child.stderr.on("data", d => { stderr += d; });
  child.on("error", err => {
    results[i] = { name: c.name, ok: false, ms: Date.now() - t0, stdout, stderr, error: err };
    finish();
  });
  child.on("close", status => {
    results[i] = { name: c.name, ok: status === 0, ms: Date.now() - t0, stdout, stderr };
    finish();
  });
}

function finish() {
  if (--pending > 0) return;
  for (const r of results) {
    const flag = r.ok ? "PASS" : "FAIL";
    const head = `[${flag}] ${r.name.padEnd(20)} ${r.ms}ms`;
    if (r.ok) {
      const oneLine = (r.stdout || "").trim().split(/\r?\n/).pop() || "";
      console.log(`${head}  ${oneLine}`);
    } else {
      console.log(head);
      if (r.error) console.log(`        | spawn error: ${r.error.message}`);
      const stream = (r.stdout || "") + (r.stderr || "");
      const lines = stream.split(/\r?\n/).filter(Boolean);
      for (const l of lines.slice(0, 10)) console.log(`        | ${l}`);
      if (lines.length > 10) console.log(`        | ... (${lines.length - 10} more lines)`);
    }
  }
  const total = Date.now() - startAll;
  const failed = results.filter(r => !r.ok);
  console.log("-".repeat(72));
  if (failed.length === 0) {
    console.log(`[OK] ${results.length}/${results.length} 通过, 总耗时 ${total}ms`);
    process.exit(0);
  }
  console.error(`[FAIL] ${failed.length}/${results.length} 失败, 总耗时 ${total}ms`);
  for (const r of failed) console.error(`  - ${r.name}`);
  process.exit(1);
}

checks.forEach((_, i) => run(i));
