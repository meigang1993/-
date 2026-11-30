// 316 通用「安全拆分」检查：文件超 189 行硬约束后拆分，必须逐项验证装配安全。
// 触发场景：任何把函数从 A 模块移到 B 模块、或新建子模块以降低行数的改动。
// 纯 Node + vm，不依赖浏览器；REVERT 环境变量用于反向矩阵验证每条断言都精准。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const MAX_LINES = 189;
const results = [];
const check = (group, name, ok, detail = "") => results.push({ group, name, ok: !!ok, detail });
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/publish-bundles.json"), "utf8"));
const src = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
// ---------------- vm 装配（与真实 bundle 同顺序的依赖桩） ----------------
const Ctx = { console, setTimeout, clearTimeout };
Ctx.window = Ctx; Ctx.globalThis = Ctx; vm.createContext(Ctx);
const logs = [];
Ctx.BattleLog = { add: (s, t) => logs.push(t) };
Ctx.BattleLines = { skill: () => {} };
Ctx.RelicSystem = { hasEquipped: () => false };
Ctx.BattleCards = { putMany: () => {}, put: () => {}, syncStatusCards: () => {}, afterHandLost: () => {} };
Ctx.BattlePileStats = { reshuffle: () => {} };
Ctx.BattleStatusCardTriggers = { drawJudge: (state, unit) => {
  const card = unit.deck.pop() || { suit: "♠", name: "判定" };
  unit.discard.push(card); return { card, success: true };
} };
Ctx.BattleCounterTriggers = { hasPromptLock: () => false };
Ctx.CardUtils = {
  isKillCard: c => c?.type === "slash" || /杀$/.test(c?.name || ""),
  isSingleKill: c => !!c && c.type === "slash" && !c.sweep,
  convertAs: (name, cost, extra) => ({ name, suit: cost?.suit, ...extra }),
};
Ctx.GameRandom = { sample: a => a[0], id: () => "x" };
const SPLIT_MODULES = [
  "src/original/tenri-pakiki-core.js",
  "src/original/tenri-pakiki-cards.js",
  "src/original/tenri-pakiki-combat.js",
  "src/original/tenri-pakiki-skills.js",
];
let vmError = null;
try {
  for (const f of SPLIT_MODULES) {
    vm.runInContext(src(f), Ctx, { filename: f });
  }
} catch (e) { vmError = String(e); }
// ---------------- REPL（反向矩阵） ----------------
const REPL = {
  // 把 run 里 core 的 isPakiki 导出删掉，combat 的 onUnitDead 会用到它
  missingDep: ["src/original/tenri-pakiki-core.js",
    "  return { isPakiki, alive, stat, units, findPakiki, foesOf, log, line, mark, unmark,",
    "  return { alive, stat, units, findPakiki, foesOf, log, line, mark, unmark,"],
  // 聚合层转发到错误子模块
  badExport: ["src/original/tenri-pakiki-skills.js",
    "    onUnitDead: B.onUnitDead,", "    onUnitDead: Cards.onUnitDead,"],
  // 聚合层里重复实现（安全拆分禁止复制粘贴）
  dupImpl: ["src/original/tenri-pakiki-skills.js",
    "    onUnitDead: B.onUnitDead,",
    "    onUnitDead: () => false,\n    legacyOnUnitDead: B.onUnitDead,"],
  // 调用点去掉可选链（加载期若未装配会直接抛错）
  noLazy: ["src/original/battle-combat-defeat.js",
    "      window.TenriPakikiSkills?.onUnitDead?.(state, u);",
    "      window.TenriPakikiSkills.onUnitDead(state, u);"],
  // 复活重置守卫回来（316 真 BUG）
  reviveGuard: ["src/original/battle-combat-defeat.js",
    "      window.TenriPakikiSkills?.onUnitDead?.(state, u);",
    "      if (!u.pakikiFoodDeadHandled) { u.pakikiFoodDeadHandled = true; window.TenriPakikiSkills?.onUnitDead?.(state, u); }"],
  // 去掉复活时的 storedDiscarded 重置
  reviveReset: ["src/original/tenri-ghoul-revival.js",
    "    delete unit.storedDiscarded;", "    // removed"],
  // 去掉帕琦琦阵亡分支的幂等早退
  idempotent: ["src/original/tenri-pakiki-combat.js",
    "      if (!holders.length) return;  // 幂等：重复调用 / 已清完不再写日志",
    "      // removed"],
  // 记忆文件纪律删除
  docDiscipline: [".ohmyagent/AGENTS.md", "## 文件超行数时的安全拆分流程（316 起强制）", ""],
  // 契约文档删除
  docContract: ["docs/original/game-settings.md", "316 safe split contract", ""],
  // ---- 317 实际拆分（battle-card-playability.js）副作用反向矩阵 ----
  // 子模块不导出函数：主文件显式抛错应生效
  splitMissingExport: ["src/original/battle-card-playability-hand.js",
    "  return { blockedByHand };", "  return {};"],
  // 调用点漏传 hasHand：所有「无可见手牌」条件会集体失效
  splitSignature: ["src/original/battle-card-playability.js",
    "blockedByHand(actor, card, hasHand)", "blockedByHand(actor, card)"],
  // 函数体引用原工厂闭包变量 deps：拆出去后必然 ReferenceError
  splitClosureLeak: ["src/original/battle-card-playability-hand.js",
    "    return false;\n  }", "    return !deps; // 泄漏：引用原工厂闭包变量\n  }"],
};
const EXPECT = {
  missingDep: ["B"], badExport: ["B"], dupImpl: ["B"], noLazy: ["C"],
  reviveGuard: ["D"], reviveReset: ["D"], idempotent: ["D"],
  docDiscipline: ["E"], docContract: ["E"],
  splitMissingExport: ["H"], splitSignature: ["H"], splitClosureLeak: ["H"],
};
// ---------------- A 通用：行数 / manifest 收录 ----------------
{
  const dir = path.join(ROOT, "src/original");
  const all = fs.readdirSync(dir).filter(f => f.endsWith(".js")).sort();
  const over = all.filter(f => src(`src/original/${f}`).split("\n").length - 1 > MAX_LINES);
  check("A", `A1 全库 ${all.length} 个运行时源码均 <= ${MAX_LINES} 行`,
    over.length === 0, over);
  const flat = new Set(Object.values(manifest).flat());
  const uncovered = all.filter(f => !flat.has(f));
  check("A", `A2 全库运行时源码均被 publish-bundles.json 收录（否则拆分出的模块不会加载）`,
    uncovered.length === 0, uncovered.slice(0, 10));
  // 项目既有设计允许少数基础模块（hp-value / skill-once-per-turn 等）跨 bundle
  // 共享；但**因拆分新产生的子模块**绝不能进两个 bundle，否则重复执行且顺序歧义。
  const SPLIT_FILES = [
    "tenri-pakiki-core.js", "tenri-pakiki-cards.js", "tenri-pakiki-combat.js",
    "tenri-pakiki-skills.js", "battle-combat-pakiki-hooks.js",
    "battle-action-jamin-charge.js", "battle-action-share-selection.js",
    "battle-combat-defeat.js", "battle-card-playability-hand.js",
    "battle-card-playability.js",
  ];
  const bundlesOf = f => Object.entries(manifest)
    .filter(([, list]) => list.includes(f)).map(([k]) => k);
  const double = SPLIT_FILES.filter(f => bundlesOf(f).length > 1)
    .map(f => `${f} in ${bundlesOf(f).join(" & ")}`);
  check("A", "A3 拆分子模块只归属一个 bundle（共享基础模块的跨 bundle 复用不算）",
    double.length === 0, double);
}
// ---------------- B 拆分契约：导出面 / 依赖 / 聚合层 ----------------
{
  check("B", "B1 四个拆分模块按 core → cards → combat → skills 顺序装配无异常",
    !vmError && !!Ctx.TenriPakikiCore && !!Ctx.TenriPakikiCards
    && !!Ctx.TenriPakikiCombat && !!Ctx.TenriPakikiSkills,
    vmError || "");
  const C = Ctx.TenriPakikiCore, Cards = Ctx.TenriPakikiCards,
    B = Ctx.TenriPakikiCombat, S = Ctx.TenriPakikiSkills;
  const combatSrc = (() => {
    let t = src("src/original/tenri-pakiki-combat.js");
    const r = REPL.idempotent;
    if (REVERT === "idempotent" && r) t = t.replace(r[1], r[2], 1);
    return t;
  })();
  // onUnitDead 函数体里引用的 C.xxx 必须在 core 导出面
  const body = combatSrc.split("function onUnitDead")[1]?.split("  return {")[0] || "";
  const depRefs = [...new Set((body.match(/\bC\.(\w+)/g) || []).map(x => x.slice(2)))];
  let coreSrc = src("src/original/tenri-pakiki-core.js");
  if (REVERT === "missingDep") {
    const r = REPL.missingDep;
    coreSrc = coreSrc.replace(r[1], r[2], 1);
    // 重新装配 core 以让导出面真的缺符号
    try { vm.runInContext(coreSrc, Ctx, { filename: "revert-core.js" }); } catch (_) {}
  }
  const C2 = Ctx.TenriPakikiCore;
  check("B", `B2 onUnitDead 跨模块依赖 [${depRefs.join(",")}] 全部在 TenriPakikiCore 导出面`,
    depRefs.length > 0 && depRefs.every(k => typeof C2?.[k] === "function"),
    { refs: depRefs, missing: depRefs.filter(k => typeof C2?.[k] !== "function") });
  // 聚合层转发必须严格指向正确子模块（同一函数引用）
  let skillSrc = src("src/original/tenri-pakiki-skills.js");
  if (REVERT === "badExport" || REVERT === "dupImpl") {
    const r = REPL[REVERT];
    skillSrc = skillSrc.replace(r[1], r[2], 1);
    try { vm.runInContext(skillSrc, Ctx, { filename: "revert-skills.js" }); } catch (_) {}
  }
  const S2 = Ctx.TenriPakikiSkills;
  check("B", "B3 聚合层 onUnitDead 严格转发 TenriPakikiCombat（不是复制实现 / 错模块）",
    typeof S2?.onUnitDead === "function" && S2.onUnitDead === B?.onUnitDead,
    { same: S2?.onUnitDead === B?.onUnitDead });
  check("B", "B4 core / cards 不含 onUnitDead 重复实现（安全拆分=移动而非复制）",
    typeof C?.onUnitDead === "undefined" && typeof Cards?.onUnitDead === "undefined"
    && !/function onUnitDead/.test(skillSrc));
  // manifest 顺序：子模块必须早于聚合层
  const skillBundle = Object.entries(manifest).find(([, list]) =>
    list.includes("tenri-pakiki-skills.js"));
  const list = skillBundle ? skillBundle[1] : [];
  const idx = f => list.indexOf(f);
  check("B", "B5 manifest 装配顺序 core < cards < combat < skills（依赖先于消费者）",
    idx("tenri-pakiki-core.js") >= 0 && idx("tenri-pakiki-core.js") < idx("tenri-pakiki-cards.js")
    && idx("tenri-pakiki-cards.js") < idx("tenri-pakiki-combat.js")
    && idx("tenri-pakiki-combat.js") < idx("tenri-pakiki-skills.js"),
    { bundle: skillBundle?.[0], order: ["core", "cards", "combat", "skills"].map(f => idx("tenri-pakiki-" + f + ".js")) });
  // B 组的 REVERT 只用于静态契约判定；D 组实跑必须用干净装配，否则会连带打红
  // （精准矩阵要求每组只打红自己那一组）。
  if (REVERT === "missingDep") {
    try { vm.runInContext(src("src/original/tenri-pakiki-core.js"), Ctx, { filename: "restore-core.js" }); } catch (_) {}
  }
  if (REVERT === "badExport" || REVERT === "dupImpl") {
    try { vm.runInContext(src("src/original/tenri-pakiki-skills.js"), Ctx, { filename: "restore-skills.js" }); } catch (_) {}
  }
}
// ---------------- C 调用点惰性 / 无加载期副作用 ----------------
{
  let defeatSrc = src("src/original/battle-combat-defeat.js");
  if (REVERT === "noLazy" || REVERT === "reviveGuard") {
    const r = REPL[REVERT];
    defeatSrc = defeatSrc.replace(r[1], r[2], 1);
  }
  check("C", "C1 阵亡钩子用可选链惰性调用（跨 bundle 加载顺序不敏感）",
    /TenriPakikiSkills\?\.onUnitDead\?\.\(/.test(defeatSrc));
  check("C", "C2 挂点位于 discardDeadHands 内、checkDefeat 非 test 分支会走到",
    /function discardDeadHands/.test(defeatSrc)
    && /if \(!b\.test\) discardDeadHands\(state, b\);/.test(defeatSrc)
    && defeatSrc.indexOf("onUnitDead") < defeatSrc.indexOf("deathDiscarded"));
  check("C", "C3 battle-combat-pakiki-hooks / battle-action-jamin-charge 等其它拆分点同样全用可选链",
    ["src/original/battle-combat.js", "src/original/battle-end-phase.js",
      "src/original/app-battle-bindings.js"].every(f => {
      const t = src(f);
      return !/window\.(BattleCombatPakikiHooks|TenriJaminSkills|TenriPakikiSkills)\.(?!\?)/.test(t);
    }));
}
// ---------------- D 316 复活后二次阵亡 / 幂等 / 重置 ----------------
{
  let defeatSrc2 = src("src/original/battle-combat-defeat.js");
  let ghoulSrc = src("src/original/tenri-ghoul-revival.js");
  let combatSrc2 = src("src/original/tenri-pakiki-combat.js");
  if (REVERT === "reviveGuard") defeatSrc2 = defeatSrc2.replace(REPL.reviveGuard[1], REPL.reviveGuard[2], 1);
  if (REVERT === "reviveReset") ghoulSrc = ghoulSrc.replace(REPL.reviveReset[1], REPL.reviveReset[2], 1);
  if (REVERT === "idempotent") combatSrc2 = combatSrc2.replace(REPL.idempotent[1], REPL.idempotent[2], 1);
  check("D", "D1 阵亡清算不挂持久一次性守卫（复活后二次阵亡仍会清算）",
    !/pakikiFoodDeadHandled/.test(defeatSrc2));
  check("D", "D2 两处复活（快速复生 / 丽莎）均重置 deathDiscarded 与 storedDiscarded",
    ["src/original/tenri-ghoul-revival.js", "src/original/sakura-risa-lifecycle-skills.js"]
      .every(f => {
        const t = f === "src/original/tenri-ghoul-revival.js" ? ghoulSrc : src(f);
        return /delete unit\.deathDiscarded;/.test(t) && /delete unit\.storedDiscarded;/.test(t);
      }));
  check("D", "D3 onUnitDead 三重幂等：持有者分支无标记即返回 / 施术者分支无标记早退 / 清完不写日志",
    /if \(!unit\?\.pakikiFood\) return;/.test(combatSrc2)
    && /if \(!holders\.length\) return;/.test(combatSrc2)
    && /if \(cleared\)|holders\.length\} 枚/.test(combatSrc2));
  // 真实 vm 跑「复活 → 再获标记 → 二次阵亡」
  const mk = (uid, side, extra = {}) => Object.assign({ uid, side, name: uid, ref: uid,
    hp: 300, maxHp: 300, block: 0, intent: 2, gender: "female",
    stats: { attack: 40, magic: 52, speed: 30, maxHp: 300, bloodlust: 2, handLimit: 5 },
    hand: [], deck: [], discard: [], consumed: [], statuses: [], skills: [] }, extra);
  const st = (allies, enemies) => ({ log: [], battle: { allies, enemies, turn: 1, phase: 4,
    activeUid: allies[0]?.uid, locked: false, animQueue: [], played: [], combo: 0,
    failedTriggered: false, pendingDefeat: false } });
  const S = Ctx.TenriPakikiSkills;
  const p = mk("p", "enemy", { ref: "tenri_pakiki", id: "tenri_pakiki", name: "帕琦琦", hp: 600, maxHp: 600 });
  const mate = mk("mate", "ally", { hp: 200 });
  const g = mk("g", "ally", { ref: "tenri_ghoul", ai: "tenri_ghoul", name: "食尸鬼",
    pakikiFood: true, statuses: ["食能"], hand: [{ name: "1" }] });
  const state = st([g, mate], [p]); Ctx.state = state;
  // 用当前（可能被 REVERT 改过的）defeat 源码重新装配
  try { vm.runInContext(defeatSrc2, Ctx, { filename: "revert-defeat.js" }); } catch (_) {}
  const defeat = Ctx.BattleCombatDefeat({ deps: {},
    allUnits: b => b.allies.concat(b.enemies), pendingFatalAnim: () => false,
    clearSelection: () => {} });
  g.hp = 0; logs.length = 0;
  defeat.discardDeadHands(state, state.battle);
  const firstOk = !!p.pakikiFood && !g.pakikiFood;
  // 复活（用当前 REVERT 后的 ghoul 源码）
  try { vm.runInContext(ghoulSrc, Ctx, { filename: "revert-ghoul.js" }); } catch (_) {}
  Ctx.TenriInstituteCommon = { isAi: () => true, stopped: () => false,
    lines: () => {}, log: (s, t) => logs.push(t) };
  Ctx.BattleHpValue = { maxHp: u => u.maxHp };
  g.tenriRevivePending = true;
  Ctx.TenriGhoulRevival?.beginTurn?.(state, g);
  // 重新授予食能
  state.battle.pakikiGluttonyPicker = { unitUid: "p", targets: [{ uid: "g" }] };
  S.resolvePakikiGluttony(state, "g");
  const reGranted = !!g.pakikiFood;
  logs.length = 0; g.hp = 0; g.tenriRevivePending = false;
  defeat.discardDeadHands(state, state.battle);
  check("D", "D4 实跑：复活后再获食能、二次阵亡仍清算回帕琦琦且尸体无残留",
    firstOk && g.hp === 0 && reGranted
    && !!p.pakikiFood && !g.pakikiFood && !g.statuses.includes("食能")
    && logs.some(t => /转移回帕琦琦/.test(t)),
    { firstOk, reGranted, pFood: !!p.pakikiFood, gFood: !!g.pakikiFood, logs: logs.slice() });
  // 幂等：重复结算不写食能日志
  logs.length = 0;
  defeat.discardDeadHands(state, state.battle);
  check("D", "D5 重复结算幂等（不重复写食能日志 / 不重复挂标记）",
    logs.filter(t => /食能/.test(t)).length === 0 && !g.pakikiFood, logs.slice());
}
// ---------------- E 记忆文件 / 契约 / 公告 / QA ----------------
{
  let agents = src(".ohmyagent/AGENTS.md");
  let settings = src("docs/original/game-settings.md");
  if (REVERT === "docDiscipline") agents = agents.replace(REPL.docDiscipline[1], REPL.docDiscipline[2], 1);
  if (REVERT === "docContract") settings = settings.replace(REPL.docContract[1], REPL.docContract[2], 1);
  const notice = src("src/original/update-notice-recent.js");
  const diary = src("docs/开发日记.md");
  const catalog = src("tools/qa-test-catalog.js");
  check("E", "E1 记忆文件写入「文件超行数时的安全拆分流程」强制纪律",
    /## 文件超行数时的安全拆分流程（316 起强制）/.test(agents)
    && /禁止靠精简注释|禁止用删注释/.test(agents)
    && /check-safe-split\.js/.test(agents));
  check("E", "E2 英文设定契约 / 公告 / 开发日记 / QA 目录同步 316/317",
    /316 safe split contract/.test(settings)
    && /316 再次复查与安全拆分/.test(notice)
    && /§316/.test(diary) && /§317/.test(diary)
    && /317 pakiki relic conflict contract/.test(settings)
    && /check-safe-split\.js/.test(catalog)
    && /check-tenri-pakiki-relics\.js/.test(catalog));
  check("E", "E3 公告仍 149 行、版本戳 >=317（数值比较，兼容 320+）",
    notice.trimEnd().split("\n").length === 149
    && (Number((src("publish/index.html")
      .match(/content="\d{8}-(\d+)"/) || [])[1] || 0) >= 317));
}

// ---------------- H 317 实际拆分副作用专项：battle-card-playability.js ----------------
// 用户点名复查：拆出 blockedByHand 后有没有 BUG / 行为漂移 / 隐式副作用。
// 最硬的证据是「等价对照」：把子模块函数体内联回主文件，生成假设未拆分的
// 等价版本，两个 vm 上下文跑同一组输入，逐条比对全部导出函数的输出。
{
  const HAND = "src/original/battle-card-playability-hand.js";
  const MAIN = "src/original/battle-card-playability.js";
  let handSrc = src(HAND), mainSrc = src(MAIN);
  if (REVERT === "splitMissingExport")
    handSrc = handSrc.replace("  return { blockedByHand };", "  return {};", 1);
  if (REVERT === "splitSignature")
    mainSrc = mainSrc.replace("blockedByHand(actor, card, hasHand)", "blockedByHand(actor, card)", 1);
  if (REVERT === "splitClosureLeak")
    handSrc = handSrc.replace("    return false;\n  }",
      "    return !deps; // 泄漏：引用原工厂闭包变量\n  }", 1);

  check("H", "H1 拆出函数签名 (actor, card, hasHand) 与调用点逐字一致",
    /function blockedByHand\(actor, card, hasHand\)/.test(handSrc)
    && /blockedByHand\(actor, card, hasHand\)/.test(mainSrc));
  const fnBody = handSrc.split("function blockedByHand")[1]
    ?.split("  return { blockedByHand }")[0] || "";
  const closureVars = ["deps", "sameSideUnits", "opposingUnits", "effectiveCard",
    "hasVisibleHand", "oncePerTurnRegistry", "timeStopTable",
    "mieryulaSkillsRegistry", "canSelectHandCost", "hasNoIntentCost",
    "canComboAttack", "canBorrowSlash", "canMagicBullet", "blockedByUsage",
    "blockedByBattle", "standardSuits"];
  const leaked = closureVars.filter(v => new RegExp("\\b" + v + "\\b").test(fnBody));
  check("H", "H2 搬走的函数体不引用原工厂任何闭包变量（零隐式依赖）",
    leaked.length === 0, leaked);
  check("H", "H3 主文件无残留同名实现，子模块只定义/导出这一个函数",
    !/function blockedByHand\(/.test(mainSrc)
    && (handSrc.match(/^  function /gm) || []).length === 1
    && /return \{ blockedByHand \};/.test(handSrc));
  check("H", "H4 缺模块时显式抛错而非静默兜底，且用严格解构引用一次",
    /if \(!window\.BattleCardPlayabilityHand\?\.blockedByHand\)\s*throw new Error/.test(mainSrc)
    && /const \{ blockedByHand \} = window\.BattleCardPlayabilityHand;/.test(mainSrc)
    && !/blockedByHand \|\| \(\(\) => false\)/.test(mainSrc));
  const hBundle = Object.entries(manifest).find(([, list]) =>
    list.includes("battle-card-playability.js"));
  const list = hBundle ? hBundle[1] : [];
  check("H", "H5 子模块与消费者同属 battle-rules 且索引紧邻、子模块在前",
    !!hBundle && hBundle[0] === "battle-rules"
    && list.indexOf("battle-card-playability-hand.js") === list.indexOf("battle-card-playability.js") - 1
    && list.filter(f => f === "battle-card-playability-hand.js").length === 1);
  let rules = "";
  try { rules = fs.readFileSync(path.join(ROOT, "publish/bundles/battle-rules.min.js"), "utf8"); } catch (_) {}
  const iHand = rules.indexOf("BattleCardPlayabilityHand="),
    iMain = rules.indexOf("BattleCardPlayability=");
  check("H", "H6 产物 battle-rules.min.js 同源：两者都已打包且子模块在前",
    iHand >= 0 && iMain >= 0 && iHand < iMain, { iHand, iMain });
  check("H", "H8 既有 test-angelica-berserk-will-clickable 断言在拆分后仍命中",
    /if \(blockedByUsage\(actor, card, battle\) \|\| blockedByHand\(actor, card, hasHand\)\) return false;/.test(mainSrc)
    && /test-angelica-berserk-will-clickable\.js/.test(
      fs.readFileSync(path.join(ROOT, "tools/qa-test-catalog.js"), "utf8")));

  // ---- H7 等价对照：内联版 vs 拆分版 ----
  const handFnStart = handSrc.indexOf("  function blockedByHand");
  const handFnEnd = handSrc.indexOf("  return { blockedByHand };");
  const handFn = handFnStart >= 0 && handFnEnd > handFnStart
    ? handSrc.slice(handFnStart, handFnEnd) : "";
  const guardStart = mainSrc.indexOf("  // 手牌条件判定已整体拆到");
  const destructure = mainSrc.indexOf(
    "  const { blockedByHand } = window.BattleCardPlayabilityHand;");
  const destructureEnd = destructure >= 0 ? mainSrc.indexOf("\n", destructure) + 1 : -1;
  const inlined = guardStart >= 0 && destructureEnd > guardStart
    ? mainSrc.slice(0, guardStart) + handFn + mainSrc.slice(destructureEnd)
    : "";

  const mkCtx = () => {
    const c = { console, setTimeout, clearTimeout };
    c.window = c; c.globalThis = c; vm.createContext(c);
    c.BattleLog = { add: () => {} }; c.BattleLines = { skill: () => {} };
    c.BattlePlayabilityRegistries = () => ({
      oncePerTurnRegistry: () => c.SkillOncePerTurn,
      timeStopTable: () => ({ isSkillDisabled: () => false }),
      mieryulaSkillsRegistry: () => ({ blocksTactic: () => false }),
    });
    c.RelicSystem = { hasEquipped: (state, unit, n) =>
      (unit?.battleRelics || []).includes(n) };
    c.CardUtils = {
      battleView: (state, actor, card) => card,
      isKillCard: cc => cc?.type === "slash" || /杀$/.test(cc?.name || ""),
      isEntitySingleKill: cc => cc?.type === "slash" && !cc.sweep,
      magicBulletCards: () => [],
    };
    c.WithererSkills = {}; c.OrcDungeonSkills = {}; c.AbeKarunaBubbleSkills = {};
    c.NoaCharmSkills = {}; c.AngelicaLukaSkills = {}; c.LokarSkills = {};
    c.BakarSkills = { armyOrderIndexes: () => [] };
    c.BattleHealTargetRules = {}; c.BattleStatusCards = {};
    c.GameRandom = {}; c.CharacterSkillAccess = undefined;
    return c;
  };
  const onceSrc = src("src/original/skill-once-per-turn.js");
  const ctxSplit = mkCtx(), ctxInline = mkCtx();
  let asmErr = null;
  try {
    vm.runInContext(onceSrc, ctxSplit, { filename: "once.js" });
    vm.runInContext(handSrc, ctxSplit, { filename: "hand.js" });
    vm.runInContext(mainSrc, ctxSplit, { filename: "main.js" });
    vm.runInContext(onceSrc, ctxInline, { filename: "once.js" });
    if (inlined) vm.runInContext(inlined, ctxInline, { filename: "inlined.js" });
  } catch (e) { asmErr = String(e); }

  const deps = { isKillCard: cc => cc?.type === "slash" || /杀$/.test(cc?.name || "") };
  const CARDS = [
    { name: "bloodPact", bloodPact: true, type: "tactic" },
    { name: "elranaBag", elranaBag: true, type: "tactic" },
    { name: "ailengBet", ailengBet: true, type: "tactic" },
    { name: "elranaHeal", elranaHeal: true, type: "tactic" },
    { name: "aceContribution", aceContribution: true, type: "tactic" },
    { name: "demonPoker", demonPoker: true, type: "tactic" },
    { name: "succubusFork", succubusFork: true, type: "tactic" },
    { name: "assassinLatex", assassinLatex: true, type: "tactic" },
    { name: "crazyShooting", crazyShooting: true, type: "tactic" },
    { name: "pakikiGlove", pakikiGlove: true, type: "tactic", _skill: true },
    { name: "armyOrder", armyOrder: true, type: "tactic" },
    { name: "bestaEndSlash", bestaEndSlash: true, type: "tactic" },
    { name: "idolKiss", idolKiss: true, type: "tactic" },
    { name: "supportChoice", supportChoice: true, type: "tactic" },
    { name: "普通杀", type: "slash", suit: "♠" },
    { name: "普通战术", type: "tactic", suit: "♥" },
  ];
  const HANDS = [
    [],
    [{ name: "红杀", suit: "♥", type: "slash" }],
    [{ name: "黑杀", suit: "♠", type: "slash" }],
    [{ name: "红战术", suit: "♥", type: "tactic" }, { name: "黑战术", suit: "♠", type: "tactic" }],
    ["♥", "♠", "♦", "♣"].map((suit, i) => ({ name: "牌" + i, suit, type: i % 2 ? "tactic" : "slash" })),
  ];
  let compared = 0, mismatches = [], evalErr = null;
  try {
    const A = ctxSplit.BattleCardPlayability(deps);
    const B = ctxInline.BattleCardPlayability(deps);
    // 工厂多次调用：不应有状态泄漏或引用漂移
    const A2 = ctxSplit.BattleCardPlayability(deps);
    for (const card of CARDS) for (const hand of HANDS) {
      const actor = { uid: "u", side: "ally", ref: "u", hp: 100, intent: 2,
        hand: hand.map(c => ({ ...c })),
        battleRelics: ["鬼王扑克", "魅魔钢叉", "刺客胶衣", "武器库",
          "1124号长舌头", "淫技技师手套", "军令状"],
        stats: { handLimit: 5 } };
      const foe = { uid: "f", side: "enemy", ref: "f", hp: 100, hand: [], gender: "female" };
      const battle = { allies: [actor], enemies: [foe], turn: 1, phase: 4,
        locked: false, selectedCardIndex: 0, selectedBagIndexes: [] };
      ctxSplit.state = { battle }; ctxInline.state = { battle };
      const snap = api => ({
        canPlay: api.canPlay(actor, card, battle),
        needsSingleHand: api.needsSingleHand(card),
        needsHandChoice: api.needsHandChoice(card),
        hasNoIntentCost: api.hasNoIntentCost(actor, card),
        canSelectHandCost: api.canSelectHandCost(actor, card, hand[0] || null, battle, 0),
      });
      const a = JSON.stringify(snap(A)), b = JSON.stringify(snap(B));
      const a2 = JSON.stringify(snap(A2));
      compared += 1;
      if (a !== b || a !== a2) mismatches.push({ card: card.name,
        hand: hand.map(c => c.suit).join(""), a, b, a2 });
    }
  } catch (e) { evalErr = String(e); }
  check("H", `H7 等价对照：内联版 / 拆分版 / 工厂二次调用，${compared} 组输入逐条一致（零行为漂移）`,
    !asmErr && !evalErr && inlined !== "" && compared === CARDS.length * HANDS.length
    && mismatches.length === 0,
    { asmErr, evalErr, compared, mismatches: mismatches.slice(0, 3) });
}

const failed = results.filter(r => !r.ok);
console.log(`安全拆分 · 316/317 严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.group} ${r.name}${r.detail !== undefined && r.detail !== "" ? " — " + JSON.stringify(r.detail) : ""}`));
if (REVERT) {
  const own = failed.filter(r => (EXPECT[REVERT] || []).includes(r.group)).length;
  const other = failed.length - own;
  console.log(`REVERT=${REVERT} ${own >= 1 && !other ? "OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own >= 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
