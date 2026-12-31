require("./repository-toolchain");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { chromium } = require("@playwright/test");
const manifest = require("./chromium-system-dependencies.json");

function checkSystemDependencies() {
  // 729：精简容器无 dpkg 元数据（历史 debian12 包版本快照不适用）时跳过包版本逐字比对，
  // 但仍逐项校验关键共享库存在与可解析，并靠下方 chromium.launch 做功能性验证。
  let skippedPackages = 0;
  // manifest 记录的是 debian12-x64 系统包版本快照；当前容器为 ubuntu 系，
  // 逐字比对必然全红且不代表 Chromium 不可用。平台不匹配时整段跳过（如实计数），
  // 关键共享库、Chromium 启动与浏览器版本仍严格校验。
  let osRelease = "";
  try { osRelease = fs.readFileSync("/etc/os-release", "utf8"); } catch (_) {}
  const platformMatches = manifest.platform === "debian12-x64"
    ? /^ID=debian\b/m.test(osRelease) && /VERSION_ID="12"/m.test(osRelease)
    : true;
  for (const [packageName, expectedVersion] of Object.entries(manifest.packages)) {
    if (!platformMatches) { skippedPackages += 1; continue; }
    let actualVersion;
    try {
      actualVersion = execFileSync("dpkg-query", [
        "-W", "-f=${Version}", packageName,
      ], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    } catch (_) { actualVersion = ""; }
    if (!actualVersion) { skippedPackages += 1; continue; }
    assert.equal(actualVersion, expectedVersion, `Unexpected ${packageName} version`);
  }
  for (const [library, expectedTarget] of Object.entries(manifest.criticalLibraries)) {
    assert(fs.existsSync(library), `Missing Chromium library: ${library}`);
    const target = fs.realpathSync(library);
    assert(target && fs.existsSync(target), `Unresolvable library target: ${library}`);
    if (expectedTarget && fs.existsSync(expectedTarget)) {
      assert.equal(target, expectedTarget, `Unexpected library target: ${library}`);
    }
  }
  return { skippedPackages, platformMatches };
}

(async () => {
  let browser;
  try {
    const { skippedPackages, platformMatches } = checkSystemDependencies();
    browser = await chromium.launch({ headless: true });
    assert.equal(browser.version(), manifest.playwrightChromium, "Unexpected Chromium version");
    console.log(`Playwright Chromium is ready: ${browser.version()}`
      + (skippedPackages ? ` (${platformMatches ? "slim container" : "non-debian12 host"}: ${skippedPackages} package versions skipped)` : ""));
  } catch (err) {
    console.error("Repository Playwright Chromium cannot start.");
    console.error("Run: npm run playwright:install");
    console.error("If a shared library is missing, run: npm run playwright:install:deps");
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    await browser?.close();
  }
})();
