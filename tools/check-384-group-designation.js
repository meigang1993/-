// 384 一次性指定全体 + 尸女乳房 AI · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-384-group-designation.js [REVERT=ram|shadow|aiScore|breastFull]
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(root, f), "utf8");
const files = {
  evaCards: read("tenri-eva-cards.js"),
  evaSkills: read("tenri-eva-skill-effects.js"),
  aiScore: read("battle-ai-skill-evaluation.js"),
  ghoulCards: read("tenri-ghoul-cards.js"),
  ghoulAI: read("tenri-ghoul-ai.js"),
};
const bundles = {};
for (const f of ["battle-skills.min.js", "battle-presentation.min.js", "battle-ai.min.js"]) {
  try { bundles[f] = fs.readFileSync(
    path.join(__dirname, "..", "publish", "bundles", f), "utf8"); } catch (_) { bundles[f] = ""; }
}

// REVERT：只在内存撤销某一处修复，绝不改磁盘文件
const revert = {
  ram: () => {
    files.evaCards = files.evaCards
      .replace("allTargets: targetUids, targetUids, aoeLineShown: true", "allTargets: true")
      .replace(/if \(!card\._playedFlightDone && !state\.battle\?\._manualGroupFlightShown\) \{[\s\S]*?\n    \}\n/, "")
      .replace(/\s*const group = \{ card: payload, targetUids, nextTargetIndex: ti \+ 1 \};\n\s*if \(window\.BattleReactionQueue\?\.captureHitContinuation\?\([\s\S]*?return true;\n/, "\n");
  },
  shadow: () => {
    files.evaSkills = files.evaSkills
      .replace(/for \(let i = 0; i < count; i\+\+\) \{\n\s*const living = foes\.filter\(alive\);\n\s*if \(!living\.length\) break;\n\s*living\.forEach\(foe => \{\n\s*dmg\?\.\(state, foe, amount, "魔王千影杀", unit, \{ \.\.\.payload \}\);\n\s*\}\);\n\s*\}/,
        "foes.forEach(foe => { for (let i = 0; i < count && alive(foe); i++) dmg?.(state, foe, amount, \"魔王千影杀\", unit, { ...payload }); });")
      .replace("allTargets: targetUids, targetUids, aoeLineShown: true };", "");
  },
  aiScore: () => {
    files.aiScore = files.aiScore.replace(/if \(card\.ghoulBreast\) \{[\s\S]*?\n    \}\n/, "");
  },
  breastFull: () => {
    files.ghoulCards = files.ghoulCards.replace(
      /if \(maxHp && actor\.hp >= maxHp\) \{[\s\S]*?\n    \}\n/, "");
  },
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

// A 大乱杀：一次性全体指定（机枪扫杀口径）
check("A1 大乱杀构造存活敌方 uid 数组",
  /const targetUids = foes\.map\(u => u\.uid\)/.test(files.evaCards));
check("A2 载荷用 uid 数组而非布尔 allTargets:true",
  /allTargets: targetUids, targetUids, aoeLineShown: true/.test(files.evaCards)
  && !/allTargets: true/.test(files.evaCards));
check("A3 一条群体 virtualPlay 事件带 targetUids",
  /type: "virtualPlay"[\s\S]{0,260}targetUids, card: payload/.test(files.evaCards));
check("A4 逐目标带 nextTargetIndex 并接群体续算",
  /nextTargetIndex: ti \+ 1/.test(files.evaCards)
  && /captureHitContinuation\?\.\(/.test(files.evaCards));
check("A5 战报写明一次性指定全体",
  files.evaCards.includes("一次性指定${foes.length}名敌方角色为目标"));

// B 魔王千影杀：一次指定全体，按轮次全体结算
check("B1 千影杀构造全体 uid 数组并写进载荷",
  /const targetUids = foes\.map\(u => u\.uid\)/.test(files.evaSkills)
  && /allTargets: targetUids, targetUids, aoeLineShown: true/.test(files.evaSkills));
check("B2 按轮次全体（不是按目标分组连打）",
  /for \(let i = 0; i < count; i\+\+\)/.test(files.evaSkills)
  && /living\.forEach\(foe =>/.test(files.evaSkills)
  && !/foes\.forEach\(foe => \{\s*for \(let i = 0; i < count/.test(files.evaSkills));
check("B3 保留 mark 一次画全体目标线 / 免响应 / 跳过伤害修正",
  /BattleTargetLine\?\.mark\?\.\(state, unit, foes, "魔王千影杀"\)/.test(files.evaSkills)
  && /ignoreResponse: true/.test(files.evaSkills)
  && /skipDamageModify: true/.test(files.evaSkills));
check("B4 战报写明一次性指定全体",
  files.evaSkills.includes("一次性指定${foes.length}名敌方角色"));

// C 尸女乳房：AI 满血/限一次守卫 + 结算层防白弃牌
check("C1 通用饰品评分对 ghoulBreast 判血量 / 限一次 / 可弃牌",
  /if \(card\.ghoulBreast\) \{/.test(files.aiScore)
  && /actor\.hp < maxHp && actor\.ghoulBreastTurn !== turn && canDiscard/.test(files.aiScore));
check("C2 专属 AI 同样判血量 / 限一次 / 可弃牌（348 口径未退化）",
  /actor\.hp < maxHp && actor\.ghoulBreastTurn !== turn && discardable/.test(files.ghoulAI));
check("C3 结算层满血不发动且不弃牌、不写限一次标记",
  /if \(maxHp && actor\.hp >= maxHp\)/.test(files.ghoulCards)
  && files.ghoulCards.indexOf("if (maxHp && actor.hp >= maxHp)")
    < files.ghoulCards.indexOf("actor.ghoulBreastTurn = turn"));
check("C4 残血正常结算仍保留（弃牌 / 回血 / 写标记）",
  /actor\.ghoulBreastTurn = turn/.test(files.ghoulCards)
  && /H\?\.applyHeal\?\.\(actor, healed\)/.test(files.ghoulCards));

// D 压缩产物同源（中文文案与对象键在 terser 后保留）
check("D1 battle-skills bundle 含大乱杀/千影杀/乳房新文案与判据",
  bundles["battle-skills.min.js"].includes("一次性指定")
  && bundles["battle-skills.min.js"].includes("生命值已满，尸女乳房不发动")
  && bundles["battle-skills.min.js"].includes("ghoulBreast"));
check("D2 battle-ai bundle 含 ghoulBreast 评分守卫",
  bundles["battle-ai.min.js"].includes("ghoulBreast"));
check("D3 battle-presentation bundle 仍含群体事件字段",
  bundles["battle-presentation.min.js"].includes("virtualPlay"));

console.log(`384 一次性全体指定 + 尸女乳房 AI · 严格检查  ${pass} / ${total}`);
if (failed.length) {
  console.log("FAILED", failed.join(" | "));
  process.exit(1);
}
