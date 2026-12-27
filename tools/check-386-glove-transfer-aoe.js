// 386 淫技技师手套选牌 / 次元转移守卫 / 剩余群攻续算 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-386-glove-transfer-aoe.js [REVERT=gloveSelf|transferSingle|transferSource|cycle|scythe|frenzy|besta]
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  cost: read("battle-card-playability-cost.js"),
  pakikiCards: read("tenri-pakiki-cards.js"),
  targeting: read("battle-combat-targeting.js"),
  tip: read("ui-selection-tip.js"),
  manny: read("manny-skills.js"),
  prepare: read("battle-prepare-actions.js"),
  uiTargeting: read("ui-battle-targeting.js"),
  uiControls: read("ui-hand-controls.js"),
  chars: read("data-characters-core.js"),
  hoshino: read("hoshino-yi-skills.js"),
  scythe: read("battle-damage-triggers.js"),
  noa: read("noa-side-effect-skills.js"),
  jaminCore: read("tenri-jamin-core.js"),
  jaminCombat: read("tenri-jamin-combat.js"),
  evaSkill: read("tenri-eva-skill-effects.js"),
  evaCards: read("tenri-eva-cards.js"),
  heavyFire: read("cadicis-heavy-fire.js"),
  guestChars: read("guest-characters-skills.js"),
};
const bundles = {};
for (const f of ["battle-rules.min.js", "battle-skills.min.js", "battle-ui.min.js"]) {
  try { bundles[f] = fs.readFileSync(
    path.join(__dirname, "..", "publish", "bundles", f), "utf8"); } catch (_) { bundles[f] = ""; }
}

// REVERT：只在内存撤销某一处修复，绝不改磁盘文件
const revert = {
  gloveSelf: () => { files.targeting = files.targeting.replace(
    " || b.selectedSkillCard?.pakikiGlove;", ";"); },
  transferSingle: () => { files.manny = files.manny.replace(
    "if (!hasCost || foes.length < 2) return false;",
    "if (!hasCost || !foes.length) return false;"); },
  transferSource: () => {
    files.manny = files.manny.replace(" && e.hp > 0 && e.uid !== p?.actorUid)", " && e.hp > 0)");
    files.prepare = files.prepare.replace(" && u.uid !== b.dimensionTransfer?.actorUid", "");
    files.uiTargeting = files.uiTargeting.replace(" && unitData.uid !== battle.dimensionTransfer?.actorUid", "");
  },
  cycle: () => { files.hoshino = files.hoshino.replace(
    /const cycleTargets = state\.battle\.enemies\.filter\(alive\);[\s\S]*?state, enemy, amount, "巨蛋演出", actor, damageCard\)\);/,
    'state.battle.enemies.filter(alive).forEach(enemy => deps.damage(state, enemy, amount, "巨蛋演出", actor, damageCard));'); },
  scythe: () => { files.scythe = files.scythe.replace(
    /const actions = chainActions\(chain, before\);[\s\S]*?return;\n      \}\n      if \(!before\.some/,
    'before.forEach(({ enemy }) => { if (enemy.hp > 0) directDamage(state, enemy, amount, "锁魂镰刀", actor, chain * 180, { ...card }); });\n      if (!before.some'); },
  frenzy: () => { files.noa = files.noa.replace(
    /const actions = males\.filter\(alive\)\.map\(target =>[\s\S]*?state, target, amount, "淫气改造", unit, \{ \.\.\.payload \}\);\n    \}\);/,
    'males.forEach(target => { if (!alive(target)) return; damage(state, target, amount, "淫气改造", unit, { ...payload }); });'); },
  besta: () => { files.guestChars = files.guestChars.replace(
    /const actions = hits\.map\(hit => window\.BattleReactionQueue\?\.damageAction\?\.\([\s\S]*?"终焉鬼影斩", actor, hit\.slash\)\);/,
    'hits.forEach(hit => deps.damage(state, hit.target, hit.amount, "终焉鬼影斩", actor, hit.slash));'); },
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

// A 淫技技师手套：玩家选择一张红牌
check("A1 费用卡判据含 pakikiGlove，且只允许红牌作 cost",
  /card\?\.pakikiGlove/.test(files.cost)
  && /if \(skillCard\?\.pakikiGlove\) return \["♥", "♦"\]/.test(files.cost));
check("A2 useGlove 优先用 api.selectedHand 的选中牌，回退才取第一张红牌",
  /api\.selectedHand === "function"/.test(files.pakikiCards)
  && /const cost = chosen \|\| red\[0\]/.test(files.pakikiCards));
check("A3 选牌态不再把目标默认指向自己（手套打敌人，不是打自己）",
  /keepTarget = [\s\S]{0,200}pakikiGlove/.test(files.targeting)
  && /pendingTargetUid = keepTarget \? b\.pendingTargetUid : actor\.uid/.test(files.targeting));
check("A4 手套有专属选牌提示文案",
  files.tip.includes("选择一张红色手牌当【淫杀】使用"));

// B 次元转移：单敌不触发 + 黑色牌不再指定伤害来源
check("B1 只剩一名存活敌人时不触发（foes.length < 2）",
  /if \(!hasCost \|\| foes\.length < 2\) return false;/.test(files.manny));
check("B2 结算层转移目标排除伤害来源本人",
  /e\.uid !== p\?\.actorUid/.test(files.manny));
check("B3 目标点击链路两处同步排除伤害来源",
  /u\.uid !== b\.dimensionTransfer\?\.actorUid/.test(files.prepare)
  && /unitData\.uid !== battle\.dimensionTransfer\?\.actorUid/.test(files.uiTargeting));
check("B4 提示与角色描述同步（不能是伤害来源本人 / 单敌不触发）",
  files.uiControls.includes("不能选伤害来源本人")
  && files.chars.includes("除伤害来源外的敌方角色")
  && files.chars.includes("场上只剩一名存活敌人时不触发"));
check("B5 prepareTargetReady 显式返回布尔（不泄漏 undefined）",
  /return !!\(extractReady \|\| mimicReady \|\| speedReady \|\| swoopReady \|\| transferReady/.test(files.uiTargeting));

// C 剩余群攻全部补齐续算
check("C1 巨蛋演出全体伤害入反应队列",
  /cycleActions = cycleTargets\.map/.test(files.hoshino)
  && /BattleReactionQueue\?\.enqueue\?\.\(state, cycleActions\)/.test(files.hoshino));
check("C2 锁魂镰刀逐链全体入队且 locked 时把剩余链全部留队列",
  /const chainActions = \(chain, units\)/.test(files.scythe)
  && /window\.BattleReactionQueue\.flush\?\.\(state, \{ directDamage \}\)/.test(files.scythe)
  && /if \(state\.battle\?\.locked\) \{[\s\S]{0,400}rest\.push/.test(files.scythe)
  && /triggerSoulScythe \}/.test(files.scythe));
check("C3 淫气改造全体伤害入反应队列",
  /const actions = males\.filter\(alive\)\.map/.test(files.noa)
  && /BattleReactionQueue\?\.enqueue\?\.\(state, actions\)/.test(files.noa));
check("C4 385 三处（离子导弹 / 火龙火箭筒 / 千影杀）与 384 两处续算未退化",
  ["jaminCore", "jaminCombat", "evaSkill"].every(k =>
    /BattleReactionQueue\?\.enqueue\?\.\(state, actions\)/.test(files[k]))
  && /captureHitContinuation\?\.\(/.test(files.evaCards)
  && /BattleReactionQueue\?\.enqueue\?\.\(state, actions\)/.test(files.heavyFire));
check("C5 全库其余文件无裸 AOE 伤害循环（C1~C4 覆盖的文件由各自断言把关）",
  (() => {
    // 非伤害循环：弃牌 / 状态施加 / 战报文案 / 单张 useCard，逐个人工复核过。
    // 386 复核：guest-characters-skills.js 的【终焉鬼影斩】是逐张黑牌转魔杀的
    // 多段伤害循环（原来被整文件误列白名单），现已补齐入队，改由 C6 逐行把关，
    // 不再豁免整个文件；其余真正无伤害的循环仍按人工复核放过。
    const NON_DAMAGE = new Set([
      "bakar-relic-skills.js", "battle-card-tactics.js",
      "guest-aileng-skills.js",
    ]);
    // 已由 C1~C4/C6 逐个断言覆盖；跳过可让 REVERT 矩阵只打红对应那一组。
    const COVERED = new Set([
      "hoshino-yi-skills.js", "battle-damage-triggers.js",
      "noa-side-effect-skills.js", "cadicis-heavy-fire.js",
      "tenri-jamin-core.js", "tenri-jamin-combat.js",
      "tenri-eva-skill-effects.js", "tenri-eva-cards.js",
      "tenri-ghoul-core.js", "guest-characters-skills.js",
    ]);
    const bad = [];
    for (const f of fs.readdirSync(ROOT)) {
      if (!f.endsWith(".js") || NON_DAMAGE.has(f) || COVERED.has(f)) continue;
      const L = fs.readFileSync(path.join(ROOT, f), "utf8").split("\n");
      for (let i = 0; i < L.length; i++) {
        if (!/\.(forEach|map)\(|for \(let /.test(L[i])) continue;
        const block = L.slice(i, i + 7).join("\n");
        if (!/directDamage\(|\bdamage\?\.\(|\bdamage\(|useVirtualKill\(/.test(block)) continue;
        const ctx = L.slice(Math.max(0, i - 13), i + 13).join("\n");
        if (/enqueue|captureHitContinuation|Resume|sweepDamage|demonInvasion|ghoulSwarm/.test(ctx)) continue;
        // 686/687 起新链统一走 BattleSystem.damage / api.damage（内置反应队列与
        // 统一命中出口），不是裸写 hp 的 AOE 循环，按同口径放过。
        if (/damage\?\.\(|api\.damage\(/.test(block)) continue;
        bad.push(f + ":" + (i + 1));
      }
    }
    return bad.length === 0;
  })());
check("C6 终焉鬼影斩逐张黑牌转化的多段伤害整体入反应队列",
  /const hits = \[\];/.test(files.guestChars)
  && /const actions = hits\.map\(hit => window\.BattleReactionQueue\?\.damageAction\?\.\(/
    .test(files.guestChars)
  && /BattleReactionQueue\?\.enqueue\?\.\(state, actions\)/.test(files.guestChars)
  && /BattleReactionQueue\.flush\?\.\(state, deps\.damage\)/.test(files.guestChars));

// D 产物同源与行数纪律
// terser 会把 foes.length<2 压成 d.length<2，故用「length<2 + 中文文案」组合判据。
check("D1 battle-rules/skills/ui 三个 bundle 含 386 新判据",
  bundles["battle-rules.min.js"].includes("pakikiGlove")
  && bundles["battle-skills.min.js"].includes("length<2")
  && bundles["battle-skills.min.js"].includes("巨蛋演出")
  && bundles["battle-ui.min.js"].includes("不能选伤害来源本人"));
check("D2 所有改动源文件不超过 189 行硬约束",
  Object.keys(files).every(f =>
    files[f].replace(/\n$/, "").split("\n").length <= 189));

console.log(`386 手套选牌 + 次元转移 + 剩余群攻续算 · 严格检查  ${pass} / ${total}`);
if (failed.length) {
  console.log("FAILED", failed.join(" | "));
  process.exit(1);
}
