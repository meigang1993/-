// 642 二轮克隆消重的夹具装配引导（仅测试固件使用，不参与产品 bundle）。
// 5 个共享模块各自零依赖、纯声明式、重复执行幂等（后加载覆盖先加载，内容相同），
// 与 publish-bundle-shared.js 的 SHARED_SOURCES 纪律一致。产品侧由 bundle 顺序保证
// 先于消费方装配；但大量历史夹具自己维护装配清单或直接 require 源文件，清单里没有
// 这 5 个新模块，消费方顶层解构 window.Xxx 就会抛 TypeError。此模块给这些夹具一个
// 统一入口，一次把共享模块装进目标 context，避免逐个补清单、也避免改产品代码。
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const DIR = path.resolve(__dirname, "..", "src", "original");
const FILES = Object.freeze([
  "battle-common-helpers.js",
  "battle-play-phase-hooks.js",
  "ledger-hash.js",
  "tenri-content-registry.js",
  "unlock-event-view.js",
]);

function install(context = global) {
  const c = context || global;
  if (!c.window) c.window = c;
  FILES.forEach(file => {
    const src = fs.readFileSync(path.join(DIR, file), "utf8");
    if (c === global) vm.runInThisContext(src, { filename: file });
    else vm.runInNewContext(src, c, { filename: file });
  });
  return c;
}

module.exports = { FILES, install };
