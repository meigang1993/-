// 492 桌面版 ZIP 口径 · 静态契约 + 交付物护栏（含 REVERT 反向矩阵）
// 用户「桌面怎么都是分卷，360压缩打不开」：480 的 .001/.002 字节分片撤销，
// 桌面版压成 1 个独立可解压 ZIP（内含单文件 app.asar）。
// 用法：node tools/check-492-desktop-zip.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const OPS = "/data/workspace/ops/package";
const D = "/data/workspace/deliveries";
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(f, "utf8");
const sha = b => crypto.createHash("sha256").update(b).digest("hex");
const ASAR_SHA = "386c4a3b95d48e5b519dba468fba5220093a9af29d168c15b751d33fc214a643";
const f = {
  discipline: read(path.join(OPS, "PACKAGING_DISCIPLINE.md")),
  agents: read(path.join(ROOT, ".ohmyagent/AGENTS.md")),
  diary: read(path.join(ROOT, "docs/开发日记.md")),
  english: read(path.join(ROOT, "docs/original/game-settings.md")),
  catalog: read(path.join(ROOT, "tools/qa-test-catalog.js")),
  audit475: read(path.join(ROOT, "tools/check-475-memory-test-audit.js")),
  guard480: read(path.join(ROOT, "tools/check-480-desktop-split.js")),
  filesList: fs.readdirSync(D).filter(x => fs.statSync(path.join(D, x)).isFile()).sort().join("\n"),
  asarSha: sha(fs.readFileSync("/data/workspace/deliveries_backup/670-split/app.asar")),
};
const INJECTS = require("./check-492-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 200)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const DIS = f.discipline;
const files = f.filesList.split("\n").filter(Boolean);
const zips = files.filter(x => x.endsWith(".zip"));
const pieces = files.filter(x => /\.app\.asar\.\d{3}$/.test(x));
const sizes = Object.fromEntries(files.map(x => [x, fs.statSync(path.join(D, x)).size]));

// ---------- A 静态契约（492 纪律） ----------
check("A1 纪律标题为 492 起、写明取代 480 与用户反馈「360压缩打不开」",
  DIS.startsWith("# 出包长期口径（492 起")
  && has(DIS, "**取代**：480") && has(DIS, "「桌面怎么都是分卷，360压缩打不开」")
  && has(DIS, "→ **492 桌面版压成单个独立 ZIP**"));
check("A2 核心三句：桌面版不是字节分卷 / 压成 1 个 ZIP / deliveries 恒 3 个 ZIP",
  has(DIS, "**桌面版不是 2 个压缩包，也不是字节分卷**")
  && has(DIS, "压成 **1 个 ZIP**") && has(DIS, "3 个文件、3 个各自独立可解压的 `.zip`")
  && has(DIS, "480 曾给桌面版开的") && has(DIS, "切片例外**已撤销**"));
check("A3 480 历史口径留档、549 分组细则、492 落地记录三章节俱在",
  has(DIS, "## 480 历史口径留档（已被 492 取代，勿再执行）")
  && has(DIS, "## 549 分组细则") && has(DIS, "## 492 落地记录")
  && has(DIS, "f5a99dd0661a13b8e5f80afcddbf5ec5547a0833968820db561ba0a63652f5b2"));
check("A4 第 4 步为压单 ZIP、给玩家说明不需要合并工具、约束不变",
  has(DIS, "4. **桌面版压成 1 个独立 ZIP**（492 核心，取代 480 切片）")
  && has(DIS, "包内恰好 1 个条目 `app.asar`")
  && has(DIS, "**不需要任何合并 / 分卷工具**")
  && has(DIS, "推送轮次**不出包**；出包轮次**不推送**"));

check("A5 613 口径演进：完整项目 ZIP 自 613 起分 3 个压缩包（612 两件均逼近 49M 上限）",
  has(DIS, "## 613 口径演进")
  && has(DIS, "自 613 起，完整项目 ZIP 分 3 个压缩包")
  && has(DIS, "因为2个都49了")
  && has(DIS, "本演进**从下一次出包（613 包）起执行"));

// ---------- B 交付物真实形态 ----------
check("B1 deliveries 恰好 4 文件 = 4 个 ZIP（完整 3 + 桌面 1）；无 .00N 分片 / .z01 / 裸 asar",
  files.length === 4 && zips.length === 4 && pieces.length === 0
  && !files.some(x => x.endsWith(".z01") || x.endsWith(".asar"))
  && zips.filter(x => /桌面版/.test(x)).length === 1, files);
// 565 用户「桌面版不再限制包大小，记住」：取代 564 的 49 MiB 临时放行，
// 桌面版单 ZIP 不设任何体积上限（仅校验文件非空）；完整项目三件仍三口径全过。
// A 组静态契约与 11 组 REVERT 一字未动。
check("B2 完整项目三件三口径全过、桌面版不再限制包大小（565 起）",
  Object.entries(sizes).every(([f, v]) => /桌面版/.test(f)
    ? v > 0
    : (v <= 49_000_000 && v < 50_000_000 && v <= 49 * 1024 * 1024)), sizes);
const zipRows = (() => {
  try {
    return JSON.parse(execFileSync("python3", ["-c",
      "import zipfile,sys,json;print(json.dumps([[p,zipfile.ZipFile(p).testzip(),zipfile.ZipFile(p).namelist()] for p in sys.argv[1:]]))",
      ...zips.map(x => path.join(D, x))], { encoding: "utf8" }));
  } catch (e) { return []; }
})();
check("B3 四个 ZIP 各自 testzip() 通过（360 压缩可直接打开）",
  zipRows.length === zips.length && zipRows.length > 0
  && zipRows.every(([, bad, names]) => bad === null && names.length > 0), zipRows);
const dz = zips.find(x => /桌面版/.test(x));
const dzRow = zipRows.find(([p]) => p === path.join(D, dz || ""));
let fromZip = Buffer.alloc(0);
if (dz) {
  try {
    fromZip = Buffer.from(execFileSync("python3", ["-c",
      "import zipfile,sys;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read('app.asar'))",
      path.join(D, dz)], { maxBuffer: 80 * 1024 * 1024 }));
  } catch (e) { /* 断言里报红 */ }
}
check("B4 桌面版 ZIP 包内单条目 app.asar、解压字节等于 670 原件且 SHA 一致",
  !!dz && dzRow && dzRow[2].length === 1 && dzRow[2][0] === "app.asar"
  && fromZip.length > 0 && sha(fromZip) === f.asarSha && f.asarSha === ASAR_SHA,
  { zip: dz, entries: dzRow && dzRow[2], size: fromZip.length, sha: sha(fromZip) });
// 576 清理垃圾后的最小备份口径：549-slices / 538 历史备份已移除，
// 只保留上一版三件 ZIP 与当前版 asar 原件；纪律里的历史留档字符串仍保留。
check("B5 576 清理后最小备份：旧 667 四件在 deliveries_backup/667/、670 asar 原件在 670-split",
  fs.readdirSync("/data/workspace/deliveries_backup/667").length === 4
  && fs.existsSync("/data/workspace/deliveries_backup/670-split/app.asar")
  && !fs.existsSync("/data/workspace/deliveries_backup/549-slices")
  && has(DIS, "deliveries_backup/549-slices/"));

// ---------- C 四处同步与夹具 ----------
check("C1 AGENTS 492 条目 / 开发日记 §492 / 英文契约 492 canonical 同步",
  has(f.agents, "- **492 桌面版") && has(f.diary, "## §492 桌面版")
  && has(f.english, "492 desktop zip (canonical)"));
check("C2 QA catalog 登记 492 两项、475 计数夹具同步 981",
  has(f.catalog, '"check-492-desktop-zip.js"')
  && has(f.catalog, '"check-492-injects.js"')
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length));
check("C3 480 护栏 A 组同步为 492 口径、B 组纪律锚点与 6 组 REVERT 不动",
  has(f.guard480, "492 口径夹具同步")
  && has(f.guard480, 'check("A1 deliveries 恰好 4 文件')
  && has(f.guard480, 'check("B1 纪律核心三句')
  && has(f.guard480, "noZipOnly: t =>"));

console.log(`\n492 桌面版 ZIP 口径护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
