// 472 技能图标飞行 + 指向线 · 静态护栏 + VM 矩阵 + REVERT 反向矩阵
// 用法：node tools/check-472-skill-icon-flight.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(SRC, f), "utf8");
const PUB = path.join(ROOT, "publish");
const files = {
  icon: read("battle-skill-icon.js"),
  flight: read("battle-skill-icon-flight.js"),
  record: read("battle-target-line.js"),
  handler: read("battle-effect-target-line.js"),
  play: read("battle-effect-play.js"),
  styles: read("runtime-battle-styles.js"),
  dom: read("battle-effect-card-dom.js"),
  catalog: fs.readFileSync(path.join(ROOT, "tools/qa-test-catalog.js"), "utf8"),
  bundles: fs.readFileSync(path.join(ROOT, "tools/publish-bundles.json"), "utf8"),
  globals: read("runtime-globals.js"),
};
let css = "", pres = "";
try { css = fs.readFileSync(path.join(PUB, "battle-skill-icon-flight.css"), "utf8"); } catch (_) {}
try { pres = fs.readFileSync(path.join(PUB, "bundles/battle-presentation.min.js"), "utf8"); } catch (_) {}

const INJECTS = require("./check-472-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](files);
}

let pass = 0; const failed = [];
const check = (name, ok) => {
  if (ok) pass += 1; else failed.push(name);
  console.log(`${ok ? "✅" : "❌"} ${name}`);
};
// VM：真实执行图标真相源，构造最小 window 桩
function iconApi() {
  const ctx = { window: {}, console };
  ctx.window.TenriJaminChargeIcon = { svg: () => '<svg class="mag"></svg>' };
  ctx.window.UICommonSkillModel = () => ({
    skillIcon: s => s?.card?.icon || s?.icon || (s?.type === "active" ? "⚔️" : "⭐"),
    skillsOf: u => u?.__skills || [],
  });
  ctx.window.RelicSystem = { skillIcon: n => n === "离子导弹" ? "⚔️" : "" };
  vm.runInNewContext(files.icon, ctx, { filename: "battle-skill-icon.js" });
  return ctx.window.BattleSkillIcon;
}
const I = iconApi();
// A 图标真相源
check("A1 模块导出 of / esc / fallback / skillOf", !!I
  && ["of", "esc", "fallback", "skillOf"].every(k => typeof I[k] === "function"));
const actor = { __skills: [
  { name: "偶像之吻", type: "active", icon: "⚔️" },
  { name: "离子导弹", type: "active", icon: "勾玉" },
  { name: "尸鬼术血刺", type: "passive", icon: "⭐" },
] };
check("A2 主动技取 ⚔️ / 被动技取 ⭐，与技能栏同源",
  I.of({ name: "偶像之吻", _skill: true }, actor).text === "⚔️"
  && I.of({ name: "尸鬼术血刺", _skill: true }, actor).text === "⭐");
check("A3 勾玉技能取内联 SVG 且 kind=magatama",
  I.of({ name: "离子导弹", _skill: true }, actor).kind === "magatama"
  && I.of({ name: "离子导弹", _skill: true }, actor).html.includes("<svg"));
check("A4 虚拟 / 转换 / 突袭牌用 ✦ 且 kind=virtual",
  ["virtual", "convertedFrom", "_entityConversion", "_pakikiRaid"].every(k =>
    I.of({ name: "杀", [k]: true }, actor).text === "✦"
    && I.of({ name: "杀", [k]: true }, actor).kind === "virtual"));
check("A5 饰品主动技走 RelicSystem.skillIcon，无技能对象时兜底不为空",
  I.of({ name: "离子导弹", _relicSkill: true }, null).text === "⚔️"
  && !!I.of({ name: "未知", _skill: true }, null).text);
check("A6 图标 html 经转义（非勾玉）", I.esc("<x>") === "&lt;x&gt;");
// B 飞行模块
check("B1 飞行模块导出 fly / badge / points / done",
  /return \{ fly, badge, points, FLY_MS, done \}/.test(files.flight));
check("B2 起终点与指向线同源（center / unitArt / targetArt / publicZone）",
  /const \{ center, unitArt, targetArt, publicZone, runAnim, nextFrame \} = U/.test(files.flight)
  && /from: center\(from\), to: center\(to\)/.test(files.flight));
check("B3 飞行创建 .skill-icon-flight 徽章，绝不创建 .flying-card 牌面",
  /className = `skill-icon-flight/.test(files.flight)
  && !/BattleEffectCardDOM[?.]*front|className = `flying-card/.test(files.flight));
check("B4 飞行前后打 _skillIconFlightDone 去重 + 记录 __skillIconFlights",
  /if \(event\.card\) event\.card\._skillIconFlightDone = true;/.test(files.flight)
  && /const done = \(card\) => !!card\?\._skillIconFlightDone/.test(files.flight)
  && /__skillIconFlights/.test(files.flight));
check("B5 走 runAnim 与战斗速度同源，且播 cardMove 音效",
  /runAnim\(el,/.test(files.flight) && /BattleFX\?\.cardMove/.test(files.flight));
// C 接线：所有技能牌路径
check("C1 record 推 targetLine 事件附带 card / icon / iconHtml / iconKind",
  /card, cardName: card\.name/.test(files.record)
  && /icon: icon\.text, iconHtml: icon\.html, iconKind: icon\.kind/.test(files.record));
check("C2 record 图标取 BattleSkillIcon.of(card, actor) 单一真相源",
  /window\.BattleSkillIcon\?\.of\?\.\(card, actor\)/.test(files.record));
check("C3 发动线 handler 画线后并行播图标飞行（Promise.all）",
  /Promise\.all\(\[/.test(files.handler)
  && /iconFlight\.fly\(state, event, active\)/.test(files.handler)
  && /setLine\(|setLines\(/.test(files.handler));
check("C4 无目标技能牌由 playCard helper 补成对事件（477：不再单独飞图标）",
  /function flyTargetlessSkillIcon/.test(files.play)
  && /function zone\(state, actor, name\)/.test(files.record)
  && /zoneLine: true/.test(files.record)
  && /zoneLine \? publicZone\?\.\(\)/.test(files.handler));
check("C5 383 纪律仍在：技能牌不飞牌面、出牌区仍过滤",
  /isSkillFlightCard/.test(files.dom)
  && /if \(isSkillCard\(playedSource\) \|\| isSkillCard\(played\)\) return commit\(\);/.test(files.play));
// D 装配 / 资源 / 文档
check("D1 presentation 组按序登记两个新模块（icon → flight → target-line）", (() => {
  const v = JSON.parse(REVERT === "noBundle" ? files.bundles : files.bundles)["battle-presentation"];
  const a = v.indexOf("battle-skill-icon.js"), b = v.indexOf("battle-skill-icon-flight.js"),
    c = v.indexOf("battle-effect-target-line.js");
  return a >= 0 && b > a && c > b;
})());
check("D2 runtime-globals 登记 BattleSkillIcon / BattleSkillIconFlight",
  /"BattleSkillIcon", "BattleSkillIconFlight"/.test(files.globals));
check("D3 样式进 GameBattleStyles.core 且 CSS 在位",
  /"\.\/battle-skill-icon-flight\.css"/.test(files.styles)
  && /\.skill-icon-flight \{/.test(css)
  && /\.skill-icon-flight\.enemy-icon/.test(css));
check("D4 QA catalog 登记 472 护栏与实机",
  /check-472-skill-icon-flight\.js/.test(files.catalog)
  && /test-472-skill-icon-flight-live\.js/.test(files.catalog));
check("D5 battle-presentation 产物含 472 挂点",
  pres.includes("skill-icon-flight") && pres.includes("BattleSkillIcon"));
check("D6 运行时源码无超 189 行文件",
  fs.readdirSync(SRC).filter(f => f.endsWith(".js"))
    .every(f => read(f).split("\n").length <= 189));

console.log(`472 技能图标飞行护栏  ${pass} / ${pass + failed.length}` + (failed.length ? `  FAIL=${failed.join(",")}` : ""));
if (REVERT) {
  const own = INJECTS.expected[REVERT];
  const hit = n => failed.some(f => f.startsWith(n + " "));
  const other = failed.filter(f => !own.some(n => f.startsWith(n + " ")));
  const ok = own.every(hit) && other.length === 0;
  console.log(`REVERT=${REVERT} own=${own.filter(hit).length}/${own.length} other=${other.length} → ${ok ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(ok ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
