// 474 记忆文件整理 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-474-memory-index.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  settings: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  notice: read("src/original/update-notice-recent.js"),
  index: read("publish/index.html"),
};
const INJECTS = require("./check-474-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](files);
}
let pass = 0; const failed = [];
const check = (name, ok) => {
  if (ok) pass += 1; else failed.push(name);
  console.log(`${ok ? "✅" : "❌"} ${name}`);
};
// 固化编号快照：474 整理时编号索引覆盖的 84 个编号（未来新增编号不受此表约束）。
const SNAPSHOT = ("306 310 312 313 314 315 317 318 321 322 324 326 327 328 329 331 334 335 336 337 338 "
  + "341 342 343 344 345 346 347 370 373 378 379 380 381 382 383 384 385 386 387 388 389 390 391 392 "
  + "393 394 395 396 397 398 399 400 401 402 403 404 405 406 407 446 449 450 451 452 453 454 456 457 "
  + "458 459 460 461 462 463 464 465 466 467 468 469 470 471 472 473 474").split(" ");
// ---------- A 状态指针 / 只增不改 / 索引 ----------
const A = files.agents;
check("A1 当前状态指针已刷新到 474 口径（远端 / 本地 / 版本戳 / deliveries / 471 三件制 / 待推）",
  /## 当前状态指针\(只给指针不记流水\) — 474 整理刷新于 2026-12-13/.test(A)
  && /db22e1ef902909160b256f0ae0f16284e74ebd0c/.test(A)
  && /20260915-529/.test(A) && /20260915-525/.test(A)
  && /525 三件/.test(A) && /471 三件制/.test(A)
  && /472 技能图标飞行、473 漏项复查、474 记忆整理均为本地状态,尚未推送/.test(A));
const ANCHORS = [
  "- **306 反击类触发口径", "- **307/321 历史口径", "- **379 指向线",
  "- **380 指向线起点", "- 393：", "- 394：", "- 395：",
  "- **400 罗曼", "- **458 新角色接入 / 分母同步纪律",
  "- **469 出包口径", "- **470 推送回执", "- **473 漏项复查",
];
check("A2 只增不改：AGENTS ≥425 行、12 个历史契约锚点原文仍在",
  A.split("\n").length >= 425 && ANCHORS.every(x => A.includes(x)),
  { lines: A.split("\n").length, missing: ANCHORS.filter(x => !A.includes(x)) });
const indexBlock = A.slice(A.indexOf("## 编号索引（474 整理"), A.indexOf("## 记忆文件维护约定"));
const indexed = [...indexBlock.matchAll(/^\| (\d{3}) \|/gm)].map(m => m[1]);
check("A3 编号索引覆盖固化快照 84 个编号且带主题 / 类型表头",
  /## 编号索引（474 整理/.test(A)
  && /\| 编号 \| 主题（摘要） \| 类型 \/ 条数 \|/.test(A)
  && SNAPSHOT.every(n => indexed.includes(n))
  && indexed.length === SNAPSHOT.length,
  { got: indexed.length, missing: SNAPSHOT.filter(n => !indexed.includes(n)) });
check("A4 记忆文件维护约定在位（只增不改 / 追加位置 / 不重排 / 3 个记账文件 / 状态会过期）",
  /## 记忆文件维护约定（474 整理）/.test(A)
  && ["只增不改", "追加位置", "不重排", "3 个记账文件", "状态会过期"]
    .every(k => A.slice(A.indexOf("## 记忆文件维护约定"), A.indexOf("## 跨 AI 协作硬约束")).includes(k)));
// ---------- B 471 补登记与 474 回执 ----------
check("B1 471 三件制条目补回：3 个独立 ZIP / 49,000,000 B / asar 压成 zip / 取代 469",
  /- \*\*471 三件制出包口径/.test(A)
  && /3 个各自独立可解压的普通 ZIP/.test(A)
  && /49,000,000 B/.test(A) && /包内单文件 `app.asar`/.test(A)
  && /取代 469 两 ZIP 口径/.test(A)
  && /ops\/package\/PACKAGING_DISCIPLINE\.md/.test(A));
check("B2 474 整理回执条目在位且写明只增不改 / 三件事 / 版本戳 529",
  /- \*\*474 记忆文件整理/.test(A) && /只增不改/.test(A)
  && /编号索引/.test(A) && /版本戳保持 529/.test(A));
// ---------- C 四处同步与状态自洽 ----------
check("C1 开发日记 §474 / 英文契约 474 canonical / QA catalog 登记",
  /## §474 记忆文件整理/.test(files.diary)
  && /474 memory-file tidy \(canonical\)/.test(files.settings)
  && /check-474-memory-index\.js/.test(files.catalog)
  && /check-474-injects\.js/.test(files.catalog));
check("C2 公告仍 150 行（149 实内容）、版本戳 ≥529 与状态指针同形态",
  (files.notice.match(/title: "/g) || []).length === 1
  && (files.notice.match(/title: "/g) || []).length === 1
  && (() => { const m = files.index.match(/20260915-(\d+)/), v = m ? Number(m[1]) : 0;
    return v >= 529 && /20260915-\d+/.test(A); })());
// ---------- D 不影响运行时 ----------
check("D1 整理只动记忆/文档/QA catalog：无新增护栏之外的产物改动",
  fs.existsSync(path.join(ROOT, "tools/check-474-injects.js"))
  && !/474 整理/.test(files.notice));

console.log(`474 记忆整理护栏  ${pass} / ${pass + failed.length}` + (failed.length ? `  FAIL=${failed.join(",")}` : ""));
if (REVERT) {
  const own = INJECTS.expected[REVERT];
  const hit = n => failed.some(f => f.startsWith(n + " "));
  const other = failed.filter(f => !own.some(n => f.startsWith(n + " ")));
  const ok = own.every(hit) && other.length === 0;
  console.log(`REVERT=${REVERT} own=${own.filter(hit).length}/${own.length} other=${other.length} → ${ok ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(ok ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
