// 388 卡牌图鉴「来源」文案 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-388-card-codex-source.js [REVERT=ruinsMap|ruinsLookup|fishName|catalog]
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  ruins: read("data-ruins-content.js"),
  cards: read("data-cards.js"),
  ruinsEnemies: read("data-ruins-sand-city-enemies.js"),
  trainEnemies: read("data-underwater-train-enemies.js"),
  evaContent: read("data-tenri-eva-content.js"),
  ghoulContent: read("data-tenri-ghoul-content.js"),
  jaminContent: read("data-tenri-jamin-content.js"),
  pakikiContent: read("data-tenri-pakiki-content.js"),
  catalog: fs.readFileSync(path.join(__dirname, "qa-test-catalog.js"), "utf8"),
  notice: read("update-notice-recent.js"),
  diary: fs.readFileSync(path.join(__dirname, "..", "docs", "开发日记.md"), "utf8"),
};

// REVERT：把某一处改回缺陷形态，护栏必须精准报错（不误伤其它组）。
const revert = {
  ruinsMap: () => {
    files.ruins = files.ruins.replace(/  const ruinsEnemyNames = \{[\s\S]*?\n  \};\n/, "");
  },
  ruinsLookup: () => {
    files.ruins = files.ruins.replace(
      "  const enemyName = id => ruinsEnemyNames[id] || id;",
      "  const enemyName = id => Object.values(window.GameData?.enemies || {})\n    .flat().find(item => item.id === id)?.name || id;");
    files.ruins = files.ruins.replace("const ruinsEnemyNames = {", "const unusedRuinsNames = {");
  },
  fishName: () => {
    files.cards = files.cards.replace(/水下列车·鱼人武士安倍麦克/g, "水下列车·鱼人武士");
  },
  catalog: () => {
    files.catalog = files.catalog.replace(/"check-388-card-codex-source.js",\n/, "")
      .replace(/"test-388-card-codex-source-live.js",\n/, "");
  },
};
if (REVERT) {
  if (!revert[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  revert[REVERT]();
}

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });
// 怪物表分散在多个 data-* 文件（水下列车 / 兽人地下城 / 研究所 content 内），
// 全量扫描取并集，避免只盯两个文件把 abe_mike 之类漏掉。
const enemyNames = {};
for (const f of fs.readdirSync(ROOT)) {
  if (!f.endsWith(".js")) continue;
  const s = fs.readFileSync(path.join(ROOT, f), "utf8");
  for (const m of s.matchAll(/\{\s*id:\s*"([^"]+)",\s*name:\s*"([^"]+)"/g))
    enemyNames[m[1]] = m[2];
}

const EXPECTED = {
  mech_ai_dragon: "机械AI龙",
  witherer_1312: "XX型凋零者1312号",
  hilde: "内英组杀手希尔德",
  attack_helicopter: "武装直升机",
  armored_carrier: "装甲运输车",
};

// ---------- A 废墟沙城：本地中文映射取代加载期反查 ----------
check("A1 data-ruins-content.js 内建 ruinsEnemyNames 本地映射表",
  /const ruinsEnemyNames = \{/.test(files.ruins));
for (const [id, name] of Object.entries(EXPECTED)) {
  check(`A2 ${id} → 「${name}」映射逐字正确`,
    new RegExp(`${id}:\\s*"${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`).test(files.ruins)
    && enemyNames[id] === name, { mapped: enemyNames[id] });
}
check("A3 不再靠 window.GameData?.enemies 加载期反查（那时 enemies 还没装配）",
  !/window\.GameData\?\.enemies/.test(files.ruins));
check("A4 enemyName 走本地映射，且仍保留 id 兜底",
  /const enemyName = id => ruinsEnemyNames\[id\] \|\| id;/.test(files.ruins));
check("A5 图鉴 source 模板仍是「废墟沙城·<怪物名>」，未改坏结构",
  /source:\s*`废墟沙城·\$\{enemyName\(card\.enemy\)\}`/.test(files.ruins));

// ---------- B 两张水下列车牌：简称对齐怪物全名 ----------
check("B1 【双重打杀】【暴走杀】来源均为「水下列车·鱼人武士安倍麦克」",
  (files.cards.match(/水下列车·鱼人武士安倍麦克/g) || []).length === 2);
check("B2 不再残留旧简称「水下列车·鱼人武士」",
  !/"水下列车·鱼人武士"/.test(files.cards));
check("B3 怪物表 abe_mike 的 name 与来源全名一致",
  enemyNames.abe_mike === "鱼人武士安倍麦克", { name: enemyNames.abe_mike });

// ---------- C 全库 source 字面量不含英文 enemy id ----------
const contents = [
  ["data-ruins-content.js", files.ruins],
  ["data-tenri-eva-content.js", files.evaContent],
  ["data-tenri-ghoul-content.js", files.ghoulContent],
  ["data-tenri-jamin-content.js", files.jaminContent],
  ["data-tenri-pakiki-content.js", files.pakikiContent],
];
const ids = [...Object.keys(EXPECTED), "tenri_eva", "tenri_merged_ghouls",
  "tenri_jamin", "tenri_pakiki"];
const leaked = [];
for (const [f, s] of contents) {
  for (const m of s.matchAll(/source:\s*[`"]([^`"]*)[`"]/g)) {
    for (const id of ids) if (m[1].includes(id)) leaked.push({ f, source: m[1], id });
  }
}
check("C1 五个副本 content 的 source 字面量零英文 enemy id 泄漏",
  leaked.length === 0, leaked.slice(0, 4));
check("C2 研究所四个 content 仍用硬编码中文 source（与废墟同口径）",
  ["天日国鹰7研究所·夏娃重刃", "天日国鹰7研究所·被合体的食尸鬼少女们",
    "天日国鹰7研究所·魔王军枪炮师杰明", "天日国鹰7研究所·影眼组幻梦师帕琦琦"]
    .every(t => contents.slice(1).some(([, s]) => s.includes(t))));
check("C3 data-cards.js 的 cardSources 全为「副本·中文怪物名」或「初始拥有」",
  !/id:\s*"[^"]+"|·[a-z_]+"/.test(files.cards.slice(
    files.cards.indexOf("const cardSources"), files.cards.indexOf("const codexOf"))));

// ---------- D 收口登记与行纪律 ----------
check("D1 QA 目录登记 388 两个脚本",
  files.catalog.includes("check-388-card-codex-source.js")
  && files.catalog.includes("test-388-card-codex-source-live.js"));
check("D2 公告含【628 四项复查 / 公告清理】条目",
  (files.notice.match(/title: "/g) || []).length === 1);
check("D3 开发日记含 §388 卡牌图鉴来源",
  files.diary.includes("§388 卡牌图鉴来源"));
check("D4 两个改动源文件不超过 189 行硬约束",
  [files.ruins, files.cards].every(s => s.split("\n").length <= 189),
  [files.ruins.split("\n").length, files.cards.split("\n").length]);

const fail = results.filter(r => !r.ok);
results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
console.log(`388 卡牌图鉴来源 · 严格检查  ${results.length - fail.length} / ${results.length}`);
if (fail.length) process.exit(1);
