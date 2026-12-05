// 387 迅捷螳螂刀二次点击出牌 + 受击弹窗续算 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-387-mantis-second-click-resume.js [REVERT=secondClick|tip|mantisResume|mantisGuard]
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  selection: read("battle-action-selection.js"),
  targeting: read("battle-combat-targeting.js"),
  tip: read("ui-selection-tip.js"),
  evaCards: read("tenri-eva-cards.js"),
  evaCore: read("tenri-eva-core.js"),
  evaSkills: read("tenri-eva-skills.js"),
  ruinsChain: read("ruins-card-skills.js"),
  damage: read("battle-damage.js"),
  catalog: fs.readFileSync(path.join(__dirname, "qa-test-catalog.js"), "utf8"),
};
const bundles = {};
for (const f of ["battle-rules.min.js", "battle-skills.min.js", "battle-ui.min.js"]) {
  try { bundles[f] = fs.readFileSync(
    path.join(__dirname, "..", "publish", "bundles", f), "utf8"); } catch (_) { bundles[f] = ""; }
}

// REVERT：只在内存撤销某一处修复，绝不改磁盘文件
const revert = {
  secondClick: () => { files.selection = files.selection.replace(
    "    && (pickedTargets[0] === targetUid || pickedTargets.length >= 2);",
    "    && pickedTargets[0] === targetUid;"); },
  tip: () => { files.tip = files.tip.replace(
    "点【确定使用】或再次点击任意已选目标出牌",
    "点【确定使用】或再次点击主目标出牌"); },
  mantisResume: () => { files.evaCards = files.evaCards.replace(
    /    if \(state\.battle\?\.locked && window\.BattleReactionQueue\?\.damageAction[\s\S]*?\} else damage\?\.\(state, extra, extraAmount, source, actor, extraCard\);/,
    '    damage?.(state, extra, extraAmount, source, actor, extraCard);'); },
  mantisGuard: () => { files.evaCards = files.evaCards.replace(
    "    if (!card || !actor || result?.killInvalidated || card._evaMantisExtra) return;",
    "    if (!card || !actor || result?.killInvalidated) return;"); },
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

// A 交互：选满两名后再次点击任意已选目标即出牌
check("A1 selectBattleTarget 的 mantisConfirm 同时覆盖「再点主目标」与「选满两名后点任意已选目标」",
  /const mantisConfirm = state\.battle\?\.mantisExtraPickable/.test(files.selection)
  && /pickedTargets\[0\] === targetUid \|\| pickedTargets\.length >= 2/.test(files.selection)
  && /\|\| mantisConfirm\)\) \{[\s\S]{0,80}await confirmBattleCard\(\)/.test(files.selection));
check("A2 UISelectionTip 提示同步：再次点击任意已选目标出牌",
  files.tip.includes("已指定主目标与额外目标；点【确定使用】或再次点击任意已选目标出牌")
  && files.tip.includes("再次点击主目标或点【确定使用】出牌"));
check("A3 chooseTarget 注释标明 DOM 二次点击在调用前截获、拖放/API 仍保留 toggle",
  /387 起不再\s*\n?\s*\/\/ toggle 取消额外目标|387 起不再 toggle 取消额外目标/.test(files.targeting)
  || /387 起不再[\s\S]{0,40}toggle 取消额外目标/.test(files.targeting));
check("A4 340 既有语义未退化：只选主目标再点主目标仍可出牌，点第 3 名敌人只替换额外目标",
  /pickedTargets\[0\] === targetUid/.test(files.selection)
  && /else list\[1\] = targetUid;/.test(files.targeting));

// B 断续：locked 时额外目标这一击入反应队列
check("B1 chainExtraTarget 在 locked 时构造 damageAction 并 enqueue",
  /state\.battle\?\.locked && window\.BattleReactionQueue\?\.damageAction/.test(files.evaCards)
  && /BattleReactionQueue\.enqueue\(state, \[/.test(files.evaCards)
  && /BattleReactionQueue\.damageAction\(\s*actor, extra, extraAmount, source, extraCard\)/.test(files.evaCards));
check("B2 未挂起时仍同步 damage（正常时序不变），且 locked 分支优先于 damage",
  files.evaCards.indexOf("state.battle?.locked && window.BattleReactionQueue")
    < files.evaCards.indexOf("else damage?.(state, extra")
  && /else damage\?\.\(state, extra, extraAmount, source, actor, extraCard\);/.test(files.evaCards));
check("B3 与【魔之连杀】同口径（locked 检查在伤害之前 + 入队），且伤害出口仍挂在 resolveDamageWithChain",
  /if \(state\.battle\?\.locked\)/.test(files.ruinsChain)
  && /BattleReactionQueue\.enqueue/.test(files.ruinsChain)
  && /chainExtraTarget\?\.\([\s\S]{0,180}lifecycle\.damage, out, amount,[\s\S]{0,60}baseAmount\)/.test(files.damage));
check("B4 342/343 既有语义未退化：防递归标记、玩家手动 uid、按额外目标重算修正、战报一次",
  /card\._evaMantisExtra\) return/.test(files.evaCards)
  && /card\._evaMantisPlayerChoice/.test(files.evaCards)
  && /card\._evaMantisExtraUid/.test(files.evaCards)
  && /applyTargetRules\?\.\(/.test(files.evaCards)
  && /card\._evaMantisLogged/.test(files.evaCards));

// C 判据同源与产物
check("C1 mantisExtraPickable 判据仍是「玩家侧 / 非 AI / 实体单体杀 / 佩戴 / ≥2 存活敌方」",
  /actor\.side !== "ally" \|\| actor\.ai/.test(files.evaCards)
  && /!C\.isEntitySingleKill\(card\) \|\| !equipped\(state, actor, "迅捷螳螂刀"\)/.test(files.evaCards)
  && /aliveFoes\(state, actor\)\.length >= 2/.test(files.evaCards)
  && /isEntitySingleKill/.test(files.evaCore));
check("C2 publish bundle 与源码同源：UI 文案 + 二次点击判据 + 螳螂刀入队续算",
  (() => {
    const ui = bundles["battle-ui.min.js"], sk = bundles["battle-skills.min.js"];
    if (!ui.includes("再次点击任意已选目标出牌")
      || !/length>=2/.test(ui) || !sk.includes("迅捷螳螂刀")) return false;
    // 压缩后变量名会变，属性名保留：在螳螂刀结算段附近必须能找到入队调用。
    let at = -1;
    while ((at = sk.indexOf("_evaMantisExtra", at + 1)) >= 0) {
      const win = sk.slice(Math.max(0, at - 1400), at + 1400);
      if (win.includes("BattleReactionQueue") && win.includes("damageAction")) return true;
    }
    return false;
  })());
check("C3 QA 目录登记 387 三个脚本（含手套玩家选牌专项）",
  ["check-387-mantis-second-click-resume.js",
    "test-387-mantis-second-click-resume-live.js",
    "test-387-glove-player-pick-card-live.js"].every(f => files.catalog.includes(f)));
// 项目硬约束是「不得超过 189 行」（check:lines 用 > 189 判超标）；
// split("\n") 对末尾换行会多算 1，故这里按 <= 190 等价 <=189 实际行数。
check("C4 所有改动源文件不超过 189 行硬约束",
  Object.keys(files).filter(k => k !== "catalog").every(f =>
    files[f].replace(/\n$/, "").split("\n").length <= 189));

console.log(`387 螳螂刀二次点击出牌 + 受击弹窗续算 · 严格检查  ${pass} / ${total}`);
if (failed.length) {
  console.log("FAILED", failed.join(" | "));
  process.exit(1);
}
