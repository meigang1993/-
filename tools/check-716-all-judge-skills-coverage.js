// 716 护栏：全库「搜索所有判定类技能」静态清点 + 命运邪眼双路径 / 神影手 4 名实机登记。
// 静态扫描读 src/original/*.js 源码文本，抽 drawJudge*/guardDraw 判定产生点技能名，
// 与 18 项唯一清单双向比对（漏网 / 多余都打红）；支持 REVERT 注入精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
for (const fn of fs.readdirSync(path.join(ROOT, "src", "original")).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(ROOT, "src", "original", fn), "utf8");
F["716live"] = fs.readFileSync(path.join(ROOT, "tools", "test-716-all-judge-skills-both-paths-live.js"), "utf8");
F["catalog"] = fs.readFileSync(path.join(ROOT, "tools", "qa-test-catalog.js"), "utf8");
F["diary"] = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F["bundles"] = fs.readFileSync(path.join(ROOT, "tools", "publish-bundles.json"), "utf8");

const INJECTS = {
  noProducer: f => { f["enemy-kill-hooks.js"] = f["enemy-kill-hooks.js"]
    .replace('drawJudge(state.battle, actor, "铁甲红怒·红怒"', 'drawJudge(state.battle, actor, "移除红怒"'); },
  noGuard: f => { f["manny-barrett-judge.js"] = f["manny-barrett-judge.js"]
    .replace('"巴特雷", () => run(state, actor)', '"移除巴特雷", () => run(state, actor)'); },
  noStatusKey: f => { f["battle-judge-source.js"] = f["battle-judge-source.js"]
    .replace('"freeze"]', ']'); },
  noMaxTargets: f => { f["chelsea-skills.js"] = f["chelsea-skills.js"]
    .replace("D()?.MAX_TARGETS ?? 4", "D()?.MAX_TARGETS ?? 5"); },
  noVictimGuard: f => { f["chelsea-skills.js"] = f["chelsea-skills.js"]
    .replace("if (victims.length >= maxTargets()) return false;", ""); },
  noLiveCase: f => { f["716live"] = f["716live"].replace('await one("铁甲红怒·红怒"', 'void 0; //'); },
  noLiveBoth: f => { f["716live"] = f["716live"].replace('const a = await run("改判"), s = await run("不发动");', 'const a = await run("改判"), s = a;'); },
  noLive4: f => { const a = "for (let i = 0; i < 4; i++) {";
    const i = f["716live"].lastIndexOf(a);
    f["716live"] = f["716live"].slice(0, i) + "for (let i = 0; i < 3; i++) {" + f["716live"].slice(i + a.length); },
  noCatalog: f => { f["catalog"] = f["catalog"].replace('"test-716-all-judge-skills-both-paths-live.js",', '"test-716-x-live.js",'); },
  noCheckCatalog: f => { f["catalog"] = f["catalog"].replace('"check-716-all-judge-skills-coverage.js",', '"check-716-x.js",'); },
  noDiary: f => { f["diary"] = f["diary"].replace("## §716 全库判定类技能双路径与神影手 4 名专项验收", "## §715 补记"); },
};
const EXPECTED = {
  noProducer: ["A1"], noGuard: ["A1"], noStatusKey: ["A2"], noMaxTargets: ["A3"],
  noVictimGuard: ["A3"], noLiveCase: ["A1"], noLiveBoth: ["A4"], noLive4: ["A4"],
  noCatalog: ["A5"], noCheckCatalog: ["A5"], noDiary: ["A5"],
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }

const LIST = [
  "尸鬼术血刺", "人鱼悲歌", "梦", "回归魔眼", "鬼牌狂欢", "吞食", "影舞步",
  "巴特雷", "爆头一击", "电磁反制装置", "铁甲红怒·铁甲", "铁甲红怒·红怒",
  "红缨连鬼斩", "眩晕", "封魔", "麻痹", "混乱", "冰冻",
];
const SUITS = ["♥", "♦", "♠", "♣"];
// 静态扫描：判定产生点技能名（drawJudge* / guardDraw 字符串参数 / judgement 事件附近 skill 字段）
function scanProducers(F) {
  const found = new Set();
  for (const [fn, s] of Object.entries(F)) {
    if (!fn.endsWith(".js") || fn === "716live") continue;
    for (const m of s.matchAll(/drawJudge(?:Any)?\s*\(([^;]{0,260}?)\)/g)) {
      for (const q of m[1].matchAll(/"([^"]+)"/g)) if (!SUITS.includes(q[1]) && q[1].length > 1) found.add(q[1]);
    }
    for (const m of s.matchAll(/guardDraw\s*\(([^;]{0,260}?)\)/g)) {
      for (const q of m[1].matchAll(/"([^"]+)"/g)) if (!SUITS.includes(q[1]) && q[1].length > 1) found.add(q[1]);
    }
    for (const m of s.matchAll(/type:\s*"judgement"/g)) {
      const ctx = s.slice(Math.max(0, m.index - 260), m.index + 420);
      for (const q of ctx.matchAll(/skill:\s*"([^"]+)"/g)) found.add(q[1]);
    }
  }
  // 只保留与判定链有关的名称（排除纯文案/花色/路径字符串）
  return [...found].filter(n => /[·一-龥]/.test(n) && n.length <= 16
    && !/判定|杀|牌库|模式|来源|阶段|闪|伤害|摸牌|弃置/.test(n));
}
const producers = scanProducers(F);
const allSrc = Object.entries(F).filter(([k]) => k.endsWith(".js") && k !== "716live")
  .map(([, v]) => v).join("\n");
const missingInSrc = LIST.filter(n => !allSrc.includes(n));
const extraProducers = producers.filter(n => !LIST.includes(n));
const judgementFiles = Object.entries(F).filter(([k, v]) => k.endsWith(".js") && v.includes('type: "judgement"'))
  .map(([k]) => k).sort();
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };

check("A1 全库静态搜索判定产生点：18 项唯一清单全部可在源码溯源，抽出的判定技能名无清单外漏网",
  LIST.length === 18 && missingInSrc.length === 0 && extraProducers.length === 0
  && producers.length >= 10 && has(F["716live"], 'await one("铁甲红怒·红怒"'));
check("A2 9 个判定事件产生文件与 5 张判定状态牌同源登记，拦截层唯一 guardDraw 挂点覆盖全库",
  judgementFiles.length === 9
  && judgementFiles.includes("battle-status-card-triggers.js")
  && judgementFiles.includes("gerlot-revenge-skills.js")
  && judgementFiles.includes("manny-barrett-judge.js")
  && has(F["battle-judge-source.js"], '["stun", "seal", "paralysis", "confusion", "freeze"]')
  && has(F["emil-fate-eye-intercept.js"], "function guardDraw(")
  && ["battle-status-card-triggers", "enemy-skills", "underwater-train-skills",
      "gerlot-revenge-skills", "manny-barrett-judge", "ruins-elite-prepare-skills"]
    .every(k => has(F[k + ".js"], "guardDraw")));
check("A3 神影手指定 4 名上限：MAX_TARGETS=4、选敌守卫与选满自动发动、逐敌推进拆分模块在位",
  has(F["chelsea-skills.js"], "D()?.MAX_TARGETS ?? 4")
  && has(F["chelsea-skills.js"], "if (victims.length >= maxTargets()) return false;")
  && has(F["chelsea-skills.js"], "if (victims.length >= maxTargets()) window.ChelseaPhantomPicker?.activate?.(state);")
  && has(F["chelsea-skills.js"], "if (prompt.stage !== \"select\") return false;")
  && has(F["chelsea-phantom-picker.js"], "function advancePick(state, given)")
  && JSON.parse(F["bundles"])["battle-skills"].includes("chelsea-phantom-picker.js"));
check("A4 716 实机：18 条真实链改判/不发动双路径、5 名敌人验 4 名上限、9 项断言齐备",
  has(F["716live"], 'const a = await run("改判"), s = await run("不发动");')
  && has(F["716live"], "C.length === 18")
  && (F["716live"].match(/for \(let i = 0; i < 4; i\+\+\) \{/g) || []).length === 2
  && has(F["716live"], "P.n === 5")
  && has(F["716live"], 'ck("S9 零 JS 错误"')
  && (F["716live"].match(/ck\("S\d/g) || []).length === 9);
check("A5 716 实机 / 护栏登记 catalog 与开发日记 §716",
  has(F["catalog"], '"test-716-all-judge-skills-both-paths-live.js",')
  && has(F["catalog"], '"check-716-all-judge-skills-coverage.js",')
  && has(F["diary"], "## §716 全库判定类技能双路径与神影手 4 名专项验收"));

console.log(`716 全库判定类技能双路径 / 神影手 4 名护栏  ${pass} / 5`);
if (R) {
  const want = EXPECTED[R] || [];
  const own = red.filter(x => want.includes(x)).length;
  const other = red.filter(x => !want.includes(x));
  console.log(`REVERT=${R} ${own >= 1 && !other.length ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other.join(",")}`);
} else {
  console.log(`RED=${JSON.stringify(red)}`);
  console.log(`SCAN producers=${producers.length} missing_in_src=${JSON.stringify(missingInSrc)} extra=${JSON.stringify(extraProducers)} judgement_files=${judgementFiles.length}`);
  if (red.length) process.exitCode = 1;
}
