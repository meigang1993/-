// 480 桌面版按 50M 切片口径 · 静态 + 交付物护栏（含 REVERT 反向矩阵）
// 用法：node tools/check-480-desktop-split.js [REVERT=<key>]
// 口径：只有 ZIP 内容才能用 2 个压缩包；桌面版是字节分片，不是压缩包。
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const OPS = "/data/workspace/ops/package";
const D = "/data/workspace/deliveries";
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(f, "utf8");
const sha = b => crypto.createHash("sha256").update(b).digest("hex");
const texts = {
  discipline: read(path.join(OPS, "PACKAGING_DISCIPLINE.md")),
  agents: read(path.join(ROOT, ".ohmyagent/AGENTS.md")),
  diary: read(path.join(ROOT, "docs/开发日记.md")),
  settings: read(path.join(ROOT, "docs/original/game-settings.md")),
};
const REV = {
  noZipOnly: t => { t.discipline = t.discipline.replace(
    "**只有 ZIP 内容才能用「2 个压缩包」**", "**桌面版也可以用 2 个压缩包**"); },
  noByteSplit: t => { t.discipline = t.discipline.replace(
    "按 **50M 界限字节切片**分开", "压成 2 个独立 ZIP"); },
  noNotArchive: t => { t.discipline = t.discipline.replace(
    "**桌面版不是 2 个压缩包**", "**桌面版是 2 个压缩包**"); },
  noAgents: t => { t.agents = t.agents.replace("- **480 桌面版", "- **480X 桌面版"); },
  noDiary: t => { t.diary = t.diary.replace("## §480 桌面版", "## §480X 桌面版"); },
  noEnglish: t => { t.settings = t.settings.replace(
    "480 desktop split (canonical)", "480X desktop split"); },
};
if (REVERT) {
  if (!REV[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  REV[REVERT](texts);
}
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 180)}` : ""));
};
const DIS = texts.discipline;
const files = fs.readdirSync(D).filter(f => fs.statSync(path.join(D, f)).isFile()).sort();
const zips = files.filter(f => f.endsWith(".zip"));
const pieces = files.filter(f => /\.app\.asar\.\d{3}$/.test(f));
const sizes = Object.fromEntries(files.map(f => [f, fs.statSync(path.join(D, f)).size]));
// ---------- A 交付物形态 ----------
check("A1 deliveries 恰好 4 文件 = 2 个 ZIP 压缩包 + 2 个 .00N 字节分片",
  files.length === 4 && zips.length === 2 && pieces.length === 2
  && !files.some(f => f.endsWith(".z01") || f.endsWith(".asar")
    || /桌面版.*\.zip$/.test(f)), files);
check("A2 全部 4 件 ≤49,000,000 / <50,000,000 / ≤49 MiB 三口径全过",
  Object.values(sizes).every(v => v <= 49_000_000 && v < 50_000_000 && v <= 49 * 1024 * 1024), sizes);
const { execFileSync } = require("child_process");
let zipOk, zipDetail;
try {
  const out = execFileSync("python3", ["-c",
    "import zipfile,sys,json;print(json.dumps([(p,zipfile.ZipFile(p).testzip(),len(zipfile.ZipFile(p).infolist())) for p in sys.argv[1:]]))",
    ...zips.map(f => path.join(D, f))], { encoding: "utf8" });
  const rows = JSON.parse(out);
  zipOk = rows.every(([, bad, n]) => bad === null && n > 0);
  zipDetail = out.trim();
} catch (e) { zipOk = false; zipDetail = String(e.message).slice(0, 120); }
check("A3 两个 ZIP 各自独立可解压（真实 ZipFile.testzip 通过）",
  zipOk && DIS.includes("单独就能解压"), zipDetail);
const bak = "/data/workspace/deliveries_backup/538-split/app.asar";
const orig = fs.readFileSync(bak);
const joined = Buffer.concat(pieces.sort().map(f => fs.readFileSync(path.join(D, f))));
check("A4 分片按序合并逐字节等于 538 asar 原件且 SHA256 一致",
  joined.equals(orig) && sha(joined) === "197b806fdc5c04e4ce06f5797bbc2e5e1cb527ec85c8c2f38b4df191be200141",
  { joined: joined.length, orig: orig.length, sha: sha(joined) });
check("A5 分片不是压缩包、无 ZIP 结构，桌面版旧 ZIP 已备份",
  pieces.every(f => fs.readFileSync(path.join(D, f)).slice(0, 2).toString() !== "PK")
  && fs.existsSync("/data/workspace/deliveries_backup/538/魅魔杀-桌面版-20261213-538.zip"));
// ---------- B 长期口径已记住 ----------
check("B1 纪律核心三句：只有 ZIP 能 2 个压缩包 / 桌面版不是压缩包 / 按 50M 字节切片",
  DIS.includes("**只有 ZIP 内容才能用「2 个压缩包」**")
  && DIS.includes("**桌面版不是 2 个压缩包**") && DIS.includes("按 **50M 界限字节切片**分开")
  && DIS.includes("切片**不是压缩包**") && DIS.includes("恰好 2 个是 `.zip` 压缩包"));
check("B2 纪律写明 480 取代 471、469 对完整项目仍有效、469 禁切片只针对完整项目 ZIP",
  DIS.includes("# 出包长期口径（480 起") && DIS.includes("**取代**：471")
  && DIS.includes("469「2 个独立 ZIP」对完整项目仍然有效")
  && DIS.includes("**只针对完整项目 ZIP**") && DIS.includes("桌面版**不得**再产出"));
check("B3 AGENTS 480 条目 / 开发日记 §480 / 英文契约 480 canonical 同步",
  texts.agents.includes("- **480 桌面版")
  && texts.diary.includes("## §480 桌面版")
  && texts.settings.includes("480 desktop split (canonical)"));
console.log(`\n480 桌面版分片口径护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = { noZipOnly: ["B1"], noByteSplit: ["B1"], noNotArchive: ["B1"],
    noAgents: ["B3"], noDiary: ["B3"], noEnglish: ["B3"] }[REVERT];
  const ok = red.length === 1 && red[0] === want[0];
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
