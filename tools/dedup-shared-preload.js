// QA runner 的 Node 预加载（仅测试进程使用，不参与产品 bundle）。
// 642 二轮克隆消重后有大量历史夹具自行维护装配清单或直接 require 源文件，
// 清单里没有 5 个共享模块，消费方顶层解构即抛 TypeError。统一在进程启动时
// 按 bundle 顺序把共享模块装好，重复装配幂等，产品运行时完全不受影响。
global.window = global.window || global;
require("./dedup-shared-bootstrap").install();
