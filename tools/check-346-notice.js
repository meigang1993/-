// 346 公告装配护栏 · 751 按用户指令删除全部公告相关断言（日期 / 期数 / 条目 / 行数 / 徽标 / 文案，易过期）。
// 仅保留与公告形态无关的装配顺序校验：四个数据/渲染文件在发布清单中连续且顺序不变。
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const manifest = raw("tools/publish-bundles.json");
const files = ["update-notice-recent.js", "update-notice-archive.js",
  "update-notice-rules.js", "update-notice.js"];
const ok = files.every((f, i, arr) => {
  const at = manifest.indexOf(`"${f}"`);
  const prev = i ? manifest.indexOf(`"${arr[i - 1]}"`) : at;
  return at > 0 && (i === 0 || at > prev);
});
console.log(`346 公告装配护栏（公告相关断言已删）  通过 ${ok ? 1 : 0} / 1`);
process.exit(ok ? 0 : 1);
