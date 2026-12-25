// 671 魔王城掉落牌专属卡图护栏：12 张掉落牌全有专属图、4 张新图规格自洽、
// 静态 + VM 真实执行双重口径；兼查 592/633 两处过期时点快照已清理。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const S = "src/original/";
const CARDS = "publish/assets/generated/cards/";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const has = (s, x) => s.includes(x);
const sha8 = b => crypto.createHash("sha256").update(b).digest("hex").slice(0, 8);
const DATA_FILES = [
  "data-demon-castle-cards.js", "data-demon-castle-boss-cards.js",
  "data-demon-castle-besta-cards.js", "data-demon-castle-mavica-cards.js",
  "data-demon-castle-kasim-cards.js", "data-demon-castle-guy-cards.js",
];
const NEW4 = {
  "远古记忆": "card-art-ancient-memory.91810cd8.webp",
  "狂野杀": "card-art-wild-slash.07661112.webp",
  "人鱼肉": "card-art-mermaid-flesh.2113c3c6.webp",
  "人鱼圣水": "card-art-mermaid-holy-water.eee653ec.webp",
};
const art = read(S + "card-art.js");
const catalog = read("tools/qa-test-catalog.js");
const f592 = read("tools/check-592-demon-castle-pool-and-card-art.js");
const f633 = read("tools/test-633-heroic-kasim-pool-live.js");
const index = read("publish/index.html");
const epkg = read("electron-entry/package.json");
let pass = 0; const red = [];
const check = (name, ok, extra) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else { red.push(id); console.log(`FAIL ${name}`, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)); }
};

// 从六个掉落数据文件提取牌名，作为单一真相源，不写死清单。
const names = DATA_FILES.flatMap(f =>
  [...read(S + f).matchAll(/name: "([^"]+)"/g)].map(m => m[1]));
check("A1 魔王城 6 个掉落数据源恰好 12 张牌且互不重复",
  names.length === 12 && new Set(names).size === 12, names);

// 每个牌名都必须在 card-art.js 里有专属 card-art 注册。
const reg = Object.fromEntries([...art.matchAll(/"([^"]+)": "\.\/assets\/generated\/cards\/(card-art-[^"]+\.webp)"/g)]
  .map(m => [m[1], m[2]]));
check("A2 12 张掉落牌全部注册专属卡图（非类型兜底）",
  names.every(n => !!reg[n]) && names.every(n => reg[n].startsWith("card-art-")),
  names.map(n => [n, reg[n]]));

const allFiles = fs.readdirSync(path.join(ROOT, CARDS)).filter(x => /^card-art-.*\.webp$/.test(x));
check("A3 12 张专属图互不重复、文件全部在位",
  new Set(names.map(n => reg[n])).size === 12 && names.every(n => allFiles.includes(reg[n])),
  names.map(n => reg[n]));

// 4 张新图：RIFF/WEBP 容器、内容 SHA8 与文件名自洽、384×384。
const dims = {};
for (const [name, file] of Object.entries(NEW4)) {
  const p = path.join(ROOT, CARDS, file);
  const b = fs.readFileSync(p);
  dims[name] = execFileSync("python3", ["-c",
    "from PIL import Image;import sys;print('%d,%d'%Image.open(sys.argv[1]).size)", p],
    { encoding: "utf8" }).trim();
  check(`A4 ${name} 卡图容器/SHA8/384×384 自洽`,
    b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP"
    && sha8(b) === file.match(/\.([a-f0-9]{8})\.webp$/)[1] && dims[name] === "384,384",
    { file, size: b.length, dims: dims[name] });
}

// VM 真实执行 card-art.js：CardArt.url 对 12 张都返回专属图且与 fallbackUrl 不同。
const sandbox = { window: {}, console };
vm.createContext(sandbox);
vm.runInContext(art, sandbox, { filename: "src/original/card-art.js" });
const CA = sandbox.window.CardArt;
const urls = Object.fromEntries(names.map(n => [n, CA.url(n)]));
const falls = Object.fromEntries(names.map(n => [n, CA.fallbackUrl(n)]));
check("B1 VM 真实执行：12 张牌 CardArt.url 各指向专属图、互不重复、与 fallbackUrl 不同",
  names.every(n => urls[n].includes(reg[n]) && urls[n] !== falls[n])
  && new Set(Object.values(urls)).size === 12, urls);
check("B2 4 张新牌不再是蓄力/普攻杀/愈魔瓶兜底",
  Object.entries(NEW4).every(([n, f]) => urls[n].includes(f)
    && !/basic-slash|card-art-charge|healing-mana-bottle/.test(urls[n])), urls);

check("C1 592 A3 与 633 A4 两处过期时点快照已改当前口径",
  has(f592, "card-art 目录与 card-art.js 注册同源") && !has(f592, "files.length !== 76")
  && has(f633, "两张消耗牌各有独立卡图") && !has(f633, "card-art-healing-mana-bottle.")
  && has(read(S + "data-demon-castle-guy-cards.js"), "671：两张牌补齐专属卡图")
  && has(read(S + "data-demon-castle-kasim-cards.js"), "671：两张牌补齐专属卡图"));
check("C2 catalog 登记 671 两项、版本戳 index/electron 两处互校",
  has(catalog, '"check-671-demon-castle-card-art.js"')
  && has(catalog, '"test-671-demon-castle-card-art-live.js"')
  && (index.match(/content="(\d{8}-\d+)"/) || [])[1]
    === "20260915-" + (epkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1]);

console.log(`\n671 魔王城卡图护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (red.length) process.exit(1);
