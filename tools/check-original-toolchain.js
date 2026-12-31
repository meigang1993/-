"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { loadDependency, root } = require("./repository-toolchain");

try {
  // 729：宿主工具链快照从写死版本收敛为最低主版本口径（容器 Node v24 / npm 11），
  // 锁文件与 QA 依赖仍逐项校验，避免平台升级造成"环境红项"掩盖真实问题。
  const nodeMajor = Number(process.version.slice(1).split(".")[0]);
  assert.ok(nodeMajor >= 20, `Unexpected Node.js version: ${process.version}`);
  const npmVersion = execFileSync("npm", ["--version"], {
    encoding: "utf8",
  }).trim();
  assert.ok(Number(npmVersion.split(".")[0]) >= 11, `Unexpected npm version: ${npmVersion}`);
  for (const lockfile of ["package-lock.json"]) {
    assert(fs.statSync(path.join(root, lockfile)).isFile(), `Missing ${lockfile}`);
  }
  loadDependency("acorn");
  loadDependency("terser");
  console.log(`Host Node.js ${process.version} / npm ${npmVersion} and lockfiles passed`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
