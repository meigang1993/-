// 383 技能牌飞牌动画删除 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-383-skill-flight.js [REVERT=root|motion|play|burn|trailExit|line]
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "src", "original");
const bundle = path.join(__dirname, "..", "publish", "bundles", "battle-presentation.min.js");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(root, f), "utf8");
const files = {
  dom: read("battle-effect-card-dom.js"),
  motion: read("battle-effect-card-motion.js"),
  exit: read("battle-effect-card-transfers-exit.js"),
  play: read("battle-effect-play.js"),
  plays: read("battle-effect-card-plays.js"),
  events: read("battle-card-animation-events.js"),
  runner: read("battle-effect-event-runner.js"),
  targetLine: read("battle-effect-target-line.js"),
  combat: read("battle-combat.js"),
  effects: read("battle-effects.js"),
  trailUI: read("ui-battle-trail.js"),
};
let bundleText = "";
try { bundleText = fs.readFileSync(bundle, "utf8"); } catch (_) {}

// REVERT：在内存里撤销某一处修复，绝不改磁盘文件
const revert = {
  root: () => { files.events = files.events.replace(
    "!card?._destinationSettled && !isSkillFlightCard(card)",
    "!card?._destinationSettled"); },
  motion: () => { files.motion = files.motion.replace(
    "Object.keys(api).forEach(k => { const fn = api[k]; api[k] = (...args) => fn(strip(args[0]), ...args.slice(1)); });",
    ""); },
  play: () => { files.play = files.play.replace(
    "if (isSkillCard(playedSource) || isSkillCard(played)) return commit();", ""); },
  burn: () => { files.exit = files.exit.replace(
    "if (!isSkillFlightCard(event.card)) {", "if (true) {"); },
  trailExit: () => { files.exit = files.exit.replace(
    "const entries = (event.entries || []).filter(\n      entry => !isSkillFlightCard(entry?.card));",
    "const entries = event.entries || [];"); },
  line: () => { files.runner = files.runner.replace(
    '} else if (event.type === "targetLine") {',
    '} else if (event.type === "targetLineRemoved") {'); },
};
if (REVERT) {
  if (!revert[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  revert[REVERT]();
}

let pass = 0, total = 0;
const failed = [];
const check = (name, cond) => {
  total += 1; if (cond) pass += 1; else failed.push(name);
  console.log(`${cond ? "✅" : "❌"} ${name}`);
};

// A 统一判据
check("A1 飞行牌 DOM 模块导出 isSkillFlightCard",
  /return \{[^}]*isSkillFlightCard[^}]*\}/s.test(files.dom));
check("A2 判据覆盖 _skill / skillName / type:skill，排除 virtual / convertedFrom",
  /card\._skill \|\| card\.skillName \|\| card\.type === "skill"/.test(files.dom)
  && /!card\.virtual && !card\.convertedFrom/.test(files.dom));
check("A3 stripSkillFlightCards 同步收窄 count",
  /count: kept\.length/.test(files.dom));
// B 单张飞牌入口
check("B1 玩家出牌 playCard 有技能牌守卫",
  /if \(isSkillCard\(playedSource\) \|\| isSkillCard\(played\)\) return commit\(\);/.test(files.play));
check("B2 enemyPlay / virtualPlay 两处都有技能牌守卫",
  (files.plays.match(/if \(!isSkillCard\(event\.card\)\)/g) || []).length === 2);
check("B3 两处守卫与统一判据同源（含未装配兜底）",
  (files.play.match(/window\.BattleEffectCardDOM\?\.isSkillFlightCard/g) || []).length >= 1
  && (files.plays.match(/window\.BattleEffectCardDOM\?\.isSkillFlightCard/g) || []).length >= 1);
// C 批量飞行底层
check("C1 motion 四个批量入口统一 strip 包装",
  /Object\.keys\(api\)\.forEach/.test(files.motion)
  && /fn\(strip\(args\[0\]\), \.\.\.args\.slice\(1\)\)/.test(files.motion));
check("C2 motion 包装有未装配兜底，不会抛错",
  /\?\.stripSkillFlightCards\?\.\(o \|\| \{\}\) \|\| o \|\| \{\}/.test(files.motion));
check("C3 单张飞牌（played-card-flight）只由已守卫的两处调用",
  !/BattleEffectPlayedCardFlight/.test(files.events)
  && !/flyPlay\(/.test(files.exit));
// D 回合回收 / 消耗
check("D1 queueTurnTrailExit 从根上排除技能牌",
  /!card\?\._destinationSettled && !isSkillFlightCard\(card\)/.test(files.events));
check("D2 trailExit handler 再过滤一次（双保险）",
  /entry => !isSkillFlightCard\(entry\?\.card\)/.test(files.exit));
check("D3 burnCard 跳过技能牌飞行但保留轨迹清理",
  /if \(!isSkillFlightCard\(event\.card\)\) \{/.test(files.exit)
  && /if \(event\.trailId\)/.test(files.exit));
check("D4 出牌区 UI 仍过滤技能牌（数据层快照不动）",
  /\.filter\(card => !isSkillCard\(card\)\)/.test(files.trailUI));
// E 指向线必须保留
check("E1 targetLine 事件分发仍在",
  /event\.type === "targetLine"/.test(files.runner)
  && /handlers\.targetLine\(/.test(files.runner));
check("E2 结算层 BattleTargetLine.record 挂点仍在",
  /window\.BattleTargetLine\?\.record\?\.\(state, actor, target, card\)/.test(files.combat));
check("E3 选目标指向线 choose / sync 仍在",
  /function choose\(state, uid\)/.test(files.effects)
  && /function sync\(state\)/.test(files.effects));
check("E4 targetLine 只画线不飞牌",
  /不飞牌/.test(files.targetLine));
// F 产物同源
check("F1 battle-presentation bundle 含统一判据与过滤",
  bundleText.includes("isSkillFlightCard")
  && bundleText.includes("stripSkillFlightCards"));
check("F2 运行时源码无超 189 行文件",
  fs.readdirSync(root).filter(f => f.endsWith(".js"))
    .every(f => fs.readFileSync(path.join(root, f), "utf8").split("\n").length <= 189));

console.log(`383 技能牌飞牌护栏  ${pass} / ${total}` + (failed.length ? `  FAIL=${failed.join(",")}` : ""));
if (REVERT) {
  // 反向矩阵：只应有对应组打红，其它组保持绿
  const own = {
    root: ["D1"], motion: ["C1"], play: ["B1"],
    burn: ["D3"], trailExit: ["D2"], line: ["E1"],
  }[REVERT];
  const hit = n => failed.some(f => f.startsWith(n + " "));
  const other = failed.filter(f => !own.some(n => f.startsWith(n + " ")));
  const ok = own.every(hit) && other.length === 0;
  console.log(`REVERT=${REVERT} own=${own.filter(hit).length}/${own.length} other=${other.length} → ${ok ? "PRECISE_OK" : "IMPRECISE"}`);
  if (!ok) process.exit(1);
} else if (failed.length) process.exit(1);
