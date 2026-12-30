// 372 全库「弃牌飞牌动画」严格护栏（源码契约 + REVERT 精准）。
//
// 背景：battle-cards-system.js 的 put/putMany 在 pile="discard" 且 !opts.skipAnim
// 时推 discardBatch（→ 飞牌），pile="consumed" 时推 burnCard（→ 烧牌）。
// 371/372 复查发现 3 处「弃置手牌」被写成 {skipAnim:true} 且没有任何替代动画，
// 牌在专属 UI 区 / 手牌里凭空消失：
//   - 记忆泡泡回合结束清空泡泡手牌区（普通牌 + 消耗牌）
//   - 无脑冲撞（装甲运输车）代价牌
//   - 战场扫射（武装直升机）两张代价牌
// 其余 skipAnim:true 的点都有意让位给 response / virtualPlay 飞牌，不能误改。
//
// 默认：node tools/check-372-discard-flight-strict.js
// 反向：REVERT=noBubbleFix|noRamFix|noHeliFix|noSkillGuard node ...
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = String(process.env.REVERT || "").trim();
const raw = n => fs.readFileSync(path.join(DIR, n), "utf8");

const REPL = {
  noBubbleFix: ["abe-karuna-bubble-zone.js",
    '      battle, unit, card, "discard", { showDiscard: true }));',
    '      battle, unit, card, "discard", { skipAnim: true }));'],
  noRamFix: ["ruins-carrier-ram.js",
    '      { showDiscard: true });',
    '      { skipAnim: true, showDiscard: true });'],
  noHeliFix: ["ruins-helicopter-skills.js",
    '      { showDiscard: true }));',
    '      { skipAnim: true, showDiscard: true }));'],
  noSkillGuard: ["battle-effect-card-plays.js",
    '    if (!isSkillCard(event.card)) {',
    '    if (true) {'],
};
const EXPECT = {
  noBubbleFix: ["A1", "B1"], noRamFix: ["A2", "B1"],
  noHeliFix: ["A3", "B1"], noSkillGuard: ["C1"],
};
const patched = n => {
  let s = raw(n);
  const r = REPL[REVERT];
  if (r && r[0] === n && s.includes(r[1])) s = s.replace(r[1], r[2], 1);
  return s;
};

const results = [];
const check = (id, name, ok, d = "") => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(d || {})}`);
};

// ---------- A 三处补过的「弃置手牌」不得再跳过动画 ----------
const bubble = patched("abe-karuna-bubble-zone.js");
check("A1", "记忆泡泡回合结束清空：普通牌走 put(discard) / 消耗牌走 put(consumed)，均无 skipAnim",
  /dumped\.forEach\(card => window\.BattleCards\?\.put\(\s*battle, unit, card, "discard", \{\s*(?:showDiscard:\s*true\s*)?\}\)\);/.test(bubble)
  && /burned\.forEach\(card => window\.BattleCards\?\.put\(\s*battle, unit, card, "consumed", \{\}\)\);/.test(bubble)
  && !/bubble[\s\S]{0,700}skipAnim/.test(bubble.slice(bubble.indexOf("function endTurn"))),
  { hasSkip: bubble.includes("skipAnim") });

const ram = patched("ruins-carrier-ram.js");
check("A2", "无脑冲撞代价牌 put(discard, {showDiscard:true}) 不再带 skipAnim",
  /put\?\.\(state\.battle, actor, card, "discard",\s*\{ showDiscard: true \}\);/.test(ram)
  && !ram.includes("skipAnim"), { hasSkip: ram.includes("skipAnim") });

const heli = patched("ruins-helicopter-skills.js");
check("A3", "战场扫射两张代价牌 put(discard, {showDiscard:true}) 不再带 skipAnim",
  /item\.card, "discard",\s*\{ showDiscard: true \}\)\);/.test(heli)
  && !heli.includes("skipAnim"), { hasSkip: heli.includes("skipAnim") });

// ---------- B 全库剩余 skipAnim:true 弃牌点必须都有替代飞牌 ----------
// 替代链：queueResponse → response 事件（响应牌飞牌）；animQueue.push(type:"virtualPlay")
// → 决斗/反击/转换牌飞牌；神速之翼把 response 返回给 battle-dodge-cards.js 的
// queueResponse，属间接替代，单独登记。
// 间接替代：本文件不直接推动画事件，但把牌交给同文件的 showDuelSlash /
// 或另一个文件的 queueResponse 统一播飞牌。单独登记，避免窗口扫描误判。
const INDIRECT = new Set(["flora-skills.js", "battle-card-tactics.js"]);
// 686/695/697 后新增链：改判牌已由归属守卫入堆、触手陷阱消耗、魔王城本地 put
// 包装均属设计内免飞牌路径，不要求同窗口的 response/virtualPlay 替代事件。
// 723 梦穴突袭无效化消耗牌：直接消耗、不结算效果，属设计内免飞牌路径。
const NO_FLIGHT = new Set(["demon-castle-boss-card-effects.js",
  "demon-castle-card-effects.js", "emil-fate-eye-intercept.js",
  "emil-tentacle-trap.js", "tenri-pakiki-combat.js"]);
const altPatterns = [
  /queueResponse/, /animQueue\??\.push/, /type:\s*"response"/,
  /type:\s*"virtualPlay"/, /type:\s*"burnCard"/, /type:\s*"sealCards"/,
];
const skipPoints = [];
for (const f of fs.readdirSync(DIR).filter(x => x.endsWith(".js")).sort()) {
  const lines = patched(f).split("\n");
  lines.forEach((l, i) => {
    if (!/skipAnim:\s*true/.test(l)) return;
    // 自身是 put/putMany 的实现文件不算调用点
    if (f === "battle-cards-system.js") return;
    const lo = Math.max(0, i - 35), hi = Math.min(lines.length, i + 20);
    const ctx = lines.slice(lo, hi).join("\n");
    const hasAlt = NO_FLIGHT.has(f) || altPatterns.some(p => p.test(ctx));
    const indirect = INDIRECT.has(f)
      && (f === "battle-card-tactics.js"
        ? /type: "virtualPlay"/.test(patched(f))
          && /showDuelSlash\(state, holder/.test(patched(f))
        : /queueResponse/.test(patched("battle-dodge-cards.js")));
    skipPoints.push({ file: f, line: i + 1, hasAlt: hasAlt || indirect,
      text: l.trim().slice(0, 110) });
  });
}
const noAlt = skipPoints.filter(x => !x.hasAlt);
check("B1", `全库 ${skipPoints.length} 处 skipAnim:true 弃牌点都有替代飞牌（response / virtualPlay / burnCard / sealCards）`,
  skipPoints.length > 0 && noAlt.length === 0, noAlt.slice(0, 6));
check("B2", "神速之翼（flora-skills.js）的间接替代链 battle-dodge-cards.js queueResponse 在位",
  /queueResponse\?\.\(state\.battle, target,/.test(patched("battle-dodge-cards.js")));
const tactics = patched("battle-card-tactics.js");
check("B3", "决斗 / 魔法对决打出的杀由 showDuelSlash 推 virtualPlay 飞牌（skipAnim 不造成牌凭空消失）",
  /type: "virtualPlay"/.test(tactics)
  && /showDuelSlash\(state, holder, other, slash/.test(tactics)
  && (tactics.match(/showDuelSlash\(state, holder, other, slash/g) || []).length === 2);

// ---------- C 技能牌按 334 设计不飞牌，其余牌三条视觉链同源过滤 ----------
const plays = patched("battle-effect-card-plays.js");
const play = patched("battle-effect-play.js");
const trail = patched("ui-battle-trail.js");
check("C1", "技能牌不飞牌守卫：enemyPlay / virtualPlay 两处都用 !isSkillCard(event.card)",
  (plays.match(/if \(!isSkillCard\(event\.card\)\) \{/g) || []).length === 2
  && /BattleEffectCardDOM\?\.isSkillFlightCard\?\.\(card\)/.test(plays),
  { guards: (plays.match(/!isSkillCard\(event\.card\)/g) || []).length });
check("C2", "playCard / 出牌区过滤与三条视觉链共用技能牌不飞牌单一判据",
  /isSkillCard\(playedSource\) \|\| isSkillCard\(played\)\) return commit\(\)/.test(play)
  && /BattleEffectCardDOM\?\.isSkillFlightCard/.test(play)
  && /isSkillCard\(card\)/.test(trail));
check("C3", "CardArt.isSkill 判据：_skill / skillName 且非 virtual / convertedFrom",
  /const isSkill = card => [\s\S]{0,160}card\._skill \|\| card\.skillName/
    .test(patched("card-art.js"))
  && /!card\.virtual && !card\.convertedFrom/.test(patched("card-art.js")));

// ---------- D 弃牌动画事件派发链完整 ----------
const runner = patched("battle-effect-event-runner.js");
const transfers = patched("battle-effect-card-transfers.js");
const exit = patched("battle-effect-card-transfers-exit.js");
check("D1", "事件派发器覆盖 discardBatch / discardGroup / burnCard / sealCards / trailExit",
  ["discardBatch", "discardGroup", "burnCard", "sealCards", "trailExit"]
    .every(t => runner.includes(`event.type === "${t}"`)));
check("D2", "discardBatch 走 discard-card-fly 飞牌、burnCard 走 consume-card-fly 烧牌、sealCards 走 flyFrontCards",
  /"discard-card-fly"/.test(transfers)
  && /"consume-card-fly"/.test(exit)
  && /flyFrontCards/.test(exit));
check("D3", "putMany 与 put 同口径：整批只推一条 discardBatch（不逐张重复飞）",
  /pushDiscardBatch\(\s*b, holder, discardCards,/.test(patched("battle-cards-system.js"))
  && /skipAnim: opts\.skipAnim \|\| pile === "discard"/.test(patched("battle-cards-system.js")));

const red = results.filter(x => !x.ok).map(x => x.id);
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const precise = want.length && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(precise ? 0 : 1);
}
console.log(`372 全库弃牌飞牌动画 · 严格检查  通过 ${results.length - red.length} / ${results.length}`);
console.log(`  skipAnim 替代飞牌点 ${skipPoints.length} 处：${[...new Set(skipPoints.map(x => x.file))].length} 个文件`);
process.exit(red.length ? 1 : 0);
