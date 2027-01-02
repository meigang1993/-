// 385 尸女乳房手牌选弃 + 研究所 AOE 受击续算 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-385-group-resume.js [REVERT=breastCost|breastSettle|missile|rocket|shadow|swarm]
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ROOT = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  cost: read("battle-card-playability-cost.js"),
  selection: read("battle-action-selection.js"),
  uiHand: read("ui-hand-state.js"),
  tip: read("ui-selection-tip.js"),
  ghoulCards: read("tenri-ghoul-cards.js"),
  ghoulCore: read("tenri-ghoul-core.js"),
  ghoulSkills: read("tenri-ghoul-skills.js"),
  resume: read("battle-manual-continuation-resume.js"),
  turnState: read("battle-turn-state.js"),
  validation: read("battle-save-checkpoint-validation.js"),
  compact: read("store-compact.js"),
  jaminCore: read("tenri-jamin-core.js"),
  jaminCombat: read("tenri-jamin-combat.js"),
  evaSkill: read("tenri-eva-skill-effects.js"),
  evaCards: read("tenri-eva-cards.js"),
  heavyFire: read("cadicis-heavy-fire.js"),
};
const bundles = {};
for (const f of ["battle-rules.min.js", "battle-skills.min.js", "battle-flow.min.js"]) {
  try { bundles[f] = fs.readFileSync(
    path.join(__dirname, "..", "publish", "bundles", f), "utf8"); } catch (_) { bundles[f] = ""; }
}

const revert = {
  breastCost: () => {
    files.cost = files.cost.replace(" || card?.pakikiGlove || card?.ghoulBreast);", " || card?.pakikiGlove);")
      .replace("    if (skillCard?.ghoulBreast) return !candidate._skill && !candidate._pakikiHappyToy;\n", "");
    files.selection = files.selection.replace(" || card?.demonPoker || card?.ghoulBreast);", " || card?.demonPoker);");
    files.uiHand = files.uiHand.replace(" || card?.mariaHonorBlessing || card?.ghoulBreast);", " || card?.mariaHonorBlessing);");
  },
  breastSettle: () => { files.ghoulCards = files.ghoulCards.replace(
    /const picked = api\?\.selectedHand\?\.\(state, actor\)\?\.card \|\| actor\?\._activeCostCard;[\s\S]*?visible\(actor\)\.find\(card => !card\._skill && !card\._pakikiHappyToy\);/,
    'const cost = visible(actor).find(card => !card._skill && !card._pakikiHappyToy);'); },
  missile: () => { files.jaminCore = files.jaminCore.replace(
    /const directDamage = api\?\.damage\?\.directDamage;[\s\S]*?"离子导弹", actor, 0, \{ \.\.\.missileCard\(\), nextTargetIndex: i \+ 1 \}\)\);/,
    'targets.forEach(unit => api?.damage?.directDamage?.(state, unit, amount, "离子导弹", actor, 0, missileCard()));'); },
  rocket: () => { files.jaminCombat = files.jaminCombat.replace(
    /const directDamage = damage\?\.directDamage;[\s\S]*?"火龙火箭筒", unit, 0, \{ \.\.\.rocketCard\(\), nextTargetIndex: i \+ 1 \}\)\);/,
    'targets.forEach(enemy => damage?.directDamage?.(state, enemy, amount, "火龙火箭筒", unit, 0, rocketCard()));'); },
  shadow: () => { files.evaSkill = files.evaSkill.replace(
    /const actions = \[\];[\s\S]*?"魔王千影杀", unit, \{ \.\.\.payload \}\)\);\n        \}/,
    'for (let i = 0; i < count; i++) { const living = foes.filter(alive); if (!living.length) break; living.forEach(foe => dmg?.(state, foe, amount, "魔王千影杀", unit, { ...payload })); }'); },
  swarm: () => {
    files.ghoulCore = files.ghoulCore.replace(
      /for \(let i = 0; i < mates\.length; i\+\+\) \{[\s\S]*?\n    \}\n  \}\n  \/\/ 解锁后补跑剩余虚拟杀/,
      'mates.forEach(mate => { const virtual = virtualOf(); if (!virtual) return; window.BattleSystem?.useVirtualKill?.(state, mate, target, virtual); });\n  }\n  // 解锁后补跑剩余虚拟杀');
    files.resume = files.resume.replace(/      \/\/ 385【群尸齐攻】[\s\S]*?\n      \}\n/, "");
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

// A 乳房：玩家手牌区选牌
check("A1 费用卡判据含 ghoulBreast，且只允许普通可见手牌作 cost",
  /card\?\.ghoulBreast/.test(files.cost)
  && /if \(skillCard\?\.ghoulBreast\) return !candidate\._skill/.test(files.cost));
check("A2 两个独立 needsHandChoice 副本都同步 ghoulBreast",
  /ghoulBreast/.test(files.selection) && /ghoulBreast/.test(files.uiHand));
check("A3 useBreast 透传 api 且优先弃玩家选中的牌",
  /function useBreast\(state, actor, api = \{\}\)/.test(files.ghoulCards)
  && /api\?\.selectedHand\?\.\(state, actor\)\?\.card/.test(files.ghoulCards)
  && /const cost = usable\(picked\) \? picked/.test(files.ghoulCards));
check("A4 乳房有专属选牌提示，且满血守卫仍在弃牌判据之前",
  files.tip.includes("选择一张手牌弃置，恢复攻击力+魔力值生命")
  && files.ghoulCards.indexOf("if (maxHp && actor.hp >= maxHp)")
    < files.ghoulCards.indexOf("const cost = usable(picked)"));

// B 研究所 AOE 受击续算
check("B1 离子导弹全体伤害入反应队列",
  /directDamageAction\?\.\(actor, unit, amount/.test(files.jaminCore)
  && /BattleReactionQueue\?\.enqueue\?\.\(state, actions\)/.test(files.jaminCore));
check("B2 火龙火箭筒全体伤害入反应队列",
  /directDamageAction\?\.\(unit, enemy, amount/.test(files.jaminCombat)
  && /BattleReactionQueue\?\.enqueue\?\.\(state, actions\)/.test(files.jaminCombat));
check("B3 魔王千影杀 count 段 × 全体动作整体入队",
  /const actions = \[\];/.test(files.evaSkill)
  && /damageAction\?\.\(unit, foe,/.test(files.evaSkill)
  && /BattleReactionQueue\?\.enqueue\?\.\(state, actions\)/.test(files.evaSkill));
check("B4 大乱杀群体续算与重火力支援入队未退化",
  /captureHitContinuation\?\.\(/.test(files.evaCards)
  && /BattleReactionQueue\?\.enqueue\?\.\(state, actions\)/.test(files.heavyFire));
check("B5 群尸齐攻挂起续算：core 写标记 / 聚合转发 / 续算入口 / 回合清理 / 存档白名单",
  /ghoulSwarmResume = \{/.test(files.ghoulCore)
  && /function resumeGhoulSwarm/.test(files.ghoulCore)
  && /resumeGhoulSwarm: \(state, ctx\)/.test(files.ghoulSkills)
  && /battle\.ghoulSwarmResume\) \{[\s\S]{0,200}resumeGhoulSwarm/.test(files.resume)
  && /b\.ghoulSwarmResume = null/.test(files.turnState)
  && /"ghoulSwarmResume"/.test(files.validation)
  && /"ghoulSwarmResume"/.test(files.compact));

// C 安全拆分双基准（384 + 741 + 744 扩展 + 剔除后仍与 378 原版逐字一致）
{
  const a = files.cost.indexOf("  const needsSingleHand =");
  const b = files.cost.indexOf("\n  return { needsSingleHand", a);
  const body = a >= 0 && b > a ? files.cost.slice(a, b) : "";
  const sha384 = crypto.createHash("sha256").update(body).digest("hex");
  // 741 有意扩展：仅转换类选牌态拒绝状态牌代价（常量 + 早退两处）。
  // 基准仍锁死「除 384 两处与 741 两处外逐字不变」，剔除后再与 378 原版比对；
  // 740 曾把拒绝放在所有选牌态之前，误伤弃置/交牌类，741 收窄到此清单。
  const CANON_741_HEAD = [
    "  // 741【仅转换类技能/饰品】：状态牌带虚无属性，不能作为 convertAs 产物的\n",
    "  // 代价牌（魅魔钢叉 / 刺客胶衣 / 鬼王扑克 / 疯狂射击 / 淫技技师手套 /\n",
    "  // 触手陷阱）。740 曾把这句加在所有选牌态之前，误伤弃置 / 交牌 / 置入\n",
    "  // 消耗堆类（热血契约、回春之手、计算下注、异次元搬运、尸女乳房等）——\n",
    "  // 状态牌本就是合法手牌，723/729 的归属链也覆盖它们，不该被一并拒掉。\n",
    "  const CONVERSION_COST_FLAGS = [\"succubusFork\", \"assassinLatex\", \"demonPoker\",\n",
    "    \"crazyShooting\", \"pakikiGlove\", \"emilTentacleTrap\"];\n",
  ].join("");
  const CANON_741_BODY = [
    "    if (CONVERSION_COST_FLAGS.some(flag => skillCard?.[flag])\n",
    "      && window.BattleStatusCardRegistry?.isStatus?.(candidate)) return false;\n",
  ].join("");
  // 744 有意扩展：偶像之吻「任意牌（排除状态牌）」两行，剔除时还原成 378 的♥判据。
  const CANON_744_HEAD = [
    "    // 744 偶像之吻：任意一张牌作代价，仅排除状态牌（与结算层同一真相源）。\n",
    "    if (skillCard?.idolKiss) return !window.BattleStatusCardRegistry?.isStatus?.(candidate);\n",
  ].join("");
  const CANON_744_HEART = '    if (skillCard?.idolKiss) return candidate.suit === "♥";\n';
  const canonical = body.replace(CANON_741_HEAD, "").replace(CANON_741_BODY, "")
    .replace(CANON_744_HEAD, CANON_744_HEART)
    .replace(" || card?.ghoulBreast);", ");")
    .replace("    if (skillCard?.ghoulBreast) return !candidate._skill && !candidate._pakikiHappyToy;\n", "");
  const sha378 = crypto.createHash("sha256").update(canonical).digest("hex");
  check("C1 cost 模块 384 扩展体 SHA256 与剔除扩展后的 378 原版 SHA256 双基准",
    sha384 === "d611ba83a39ca27c2353edf0ace9f2baaf3d1c6beb67ded8398ae20459b77069"
    && sha378 === "a5db916b1ff82487e2a389639ff5eb50b2369da9fcdbb0ce3a1f7a1957122c03",
    { sha384, sha378 });
}

// D 产物同源
check("D1 三个 bundle 含 385 新判据与文案",
  bundles["battle-rules.min.js"].includes("ghoulBreast")
  && bundles["battle-skills.min.js"].includes("生命值已满，尸女乳房不发动")
  && bundles["battle-skills.min.js"].includes("一次性指定")
  && bundles["battle-flow.min.js"].includes("ghoulSwarmResume"));
check("D2 所有改动源文件不超过 189 行硬约束",
  Object.keys(files).every(f => files[f].replace(/\n$/, "").split("\n").length <= 189));

console.log(`385 乳房选牌 + 研究所 AOE 受击续算 · 严格检查  ${pass} / ${total}`);
if (failed.length) {
  console.log("FAILED", failed.join(" | "));
  process.exit(1);
}
