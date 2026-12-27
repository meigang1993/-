// 313 研究所卡牌 / 连锁机制 / 杀牌成本 / 肉欲之欢严格检查。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const OLD = "杀" + "意";
const results = [];
const check = (group, name, ok, detail = "") => results.push({ group, name, ok: !!ok, detail });
const raw = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");
const REPL = {
  costText: ["src/original/data-cards.js", "使用此牌需消耗1点淫气。", ""],
  oldTerm: ["src/original/data-tenri-pakiki-content.js", "不消耗淫气。", "不消耗" + OLD + "。"],
  krowSingle: ["src/original/enemy-kill-hooks.js", "&& window.CardUtils?.isSingleKill?.(card)) {", ")) {"],
  krowDocs: ["docs/05-怪物与怪物技能与饰品.txt", "你使用单体【杀】对女性角色", "你使用【杀】对女性角色"],
  repeatHook: ["src/original/battle-combat-pakiki-hooks.js", "api.repeatTactic?.(state, actor, target, card);", "void 0;"],
  repeatApi: ["src/original/battle-combat.js", "repeatTactic: (st, a, t, c) => specials.repeatTactic(st, a, t, c)", "repeatTactic: null"],
  paused: ["src/original/battle-card-resume-state.js", "|| battle?.supportHandoff || battle?.pakikiProfitPicker\n    || battle?.ailengDrillPicker", ""],
  profitResume: ["src/original/battle-resolution-actions.js", "      // 再按敌方回合口径恢复 AI；否则零头小利的额外结算会被整段吞掉。\n      await manualFlow.resumeInterruptedActions(state, onStep, current);", "      // removed 313 profit resume"],
  exportResume: ["src/original/battle.js", "resumeInterruptedActions: turnFlow.manualFlow.resumeInterruptedActions,", ""],
  cardFields: ["src/original/data-tenri-pakiki-content.js", "pleasureKill: true,", "pleasureKill: false,"],
  docSync: ["docs/original/game-settings.md", "313 institute-card chain contract", ""],
};
const EXPECT = {
  costText: ["A"], oldTerm: ["A"], krowSingle: ["B"], krowDocs: ["B"],
  repeatHook: ["C"], repeatApi: ["C"], paused: ["D"], profitResume: ["D"],
  exportResume: ["D"], cardFields: ["E"], docSync: ["F"],
};
function patched(rel) {
  let s = raw(rel);
  const r = REPL[REVERT];
  if (r && r[0] === rel) {
    if (!s.includes(r[1])) throw new Error(`REVERT=${REVERT} 目标未命中：${r[1].slice(0, 70)}`);
    s = s.replace(r[1], r[2], 1);
  }
  return s;
}
// A. 全库杀牌文案 + 实体杀默认消耗淫气 + 旧资源名零残留。
const ctx = { console, GameEconomy: { shop: { defaultCardPrice: 1000 } } };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ["src/original/data-cards.js", "src/original/tenri-content-registry.js",
  "src/original/data-ruins-content.js",
  "src/original/data-tenri-jamin-content.js", "src/original/data-tenri-pakiki-content.js"]) {
  vm.runInContext(patched(f), ctx, { filename: f });
}
const cards = [...new Map((ctx.GameDataCards?.cardCodex || []).map(c => [c.name, c])).values()];
const slash = cards.filter(c => c.type === "slash");
const missing = slash.filter(c => !/淫气/.test(c.text || "")).map(c => c.name);
check("A", "A1 22 张杀牌描述全部写明淫气消耗 / 条件免耗", slash.length === 22 && !missing.length, missing.join(","));
check("A", "A2 淫杀由帕琦琦掉落且写明 1 点淫气", !!cards.find(c => c.name === "淫杀" && /使用此牌需消耗1点淫气/.test(c.text || "")));
const playability = patched("src/original/battle-card-playability.js");
const attackFlow = patched("src/original/battle-combat-attack-flow.js");
check("A", "A3 实体杀默认消耗 1 点淫气，只认 noIntentCost / 专属免耗判据",
  /deps\.isKillCard\(card\) && !card\.virtual && !intentFree/.test(playability)
  && /const spent = noCost \? 0 : 1;/.test(attackFlow)
  && /actor\.intent = Math\.max\(0, \(actor\.intent \|\| 0\) - spent\)/.test(attackFlow));
const scanRoots = ["src/original", "docs", "tools", ".ohmyagent"];
// 568/691 后仅历史回执与判据字面保留旧称（非玩家可见文案），不参与零残留扫描。
const OLD_TERM_WHITELIST = new Set([
  "docs/original/game-settings.md", "docs/开发日记.md", ".ohmyagent/AGENTS.md",
  "tools/check-347-merged-ghouls.js",
  // 399/400/453 描述契约护栏与注入表含旧称字面（仅判据，不是玩家可见文案）。
  "tools/check-399-skill-description-style.js", "tools/check-400-roman.js",
  "tools/check-453-fused-girl.js", "tools/check-568-injects.js",
  "tools/check-568-term-unification.js", "tools/check-571-demon-castle-elite.js",
]);
const badOld = [];
for (const root of scanRoots) {
  const walk = dir => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name), stat = fs.statSync(full);
      if (stat.isDirectory()) { if (![".git", "node_modules", "bundles"].includes(name)) walk(full); continue; }
      if (!/\.(js|txt|md)$/.test(name) || /\.min\.js$/.test(name)) continue;
      const rel = path.relative(ROOT, full).split(path.sep).join("/");
      // tools/check-* 与注入表只含旧称的判据字面，不是玩家可见文案。
      if (rel.startsWith("tools/check-") || rel.startsWith("tools/test-")
        || rel.includes("-injects")) continue;
      if (!OLD_TERM_WHITELIST.has(rel) && patched(rel).includes(OLD)) badOld.push(rel);
    }
  };
  walk(path.join(ROOT, root));
}
check("A", "A4 用户可见源码 / 文档 / 脚本零旧资源名残留", !badOld.length, badOld.slice(0, 3).join(","));
// B. 肉欲之欢只认单体杀。
const killHooks = patched("src/original/enemy-kill-hooks.js");
const d05 = patched("docs/05-怪物与怪物技能与饰品.txt");
check("B", "B1 克罗博士女性双闪仅在 CardUtils.isSingleKill 为真时打标记",
  /actor\.ai === "krow_doctor" && target\.gender === "female"\s*&& window\.CardUtils\?\.isSingleKill\?\.\(card\)/.test(killHooks));
check("B", "B2 数据表与 docs/05 同步为单体【杀】口径",
  /你使用单体【杀】对女性角色造成的伤害翻倍/.test(patched("src/original/data-machine-factory-enemies.js"))
  && /肉欲之欢（被动）：锁定技，你使用单体【杀】/.test(d05));
// C. 零头小利接入克罗研究记录额外结算。
const hooks = patched("src/original/battle-combat-pakiki-hooks.js");
const combat = patched("src/original/battle-combat.js");
check("C", "C1 零头小利成功结算后调用 repeatTactic，且不重复结算 _repeat",
  /done && card\?\.smallProfit && !card\?\._repeat/.test(hooks)
  && /api\.repeatTactic\?\.\(state, actor, target, card\);/.test(hooks));
check("C", "C2 battle-combat 把 specials.repeatTactic 传入帕琦琦 hooks",
  /repeatTactic: \(st, a, t, c\) => specials\.repeatTactic\(st, a, t, c\)/.test(combat));
check("C", "C3 克罗研究记录挂起快照与补跑入口在位",
  /krowRepeatResume = \{ actorUid/.test(patched("src/original/battle-card-specials.js"))
  && /function resumeKrowRepeat\(state\)/.test(patched("src/original/battle-krow-repeat-resume.js")));
// D. 提示锁串行化：知识吸收 / 战斗演练 / 研究记录不会同时弹窗。
const resumeState = patched("src/original/battle-card-resume-state.js");
const resolution = patched("src/original/battle-resolution-actions.js");
const battleFacade = patched("src/original/battle.js");
const share = patched("src/original/battle-action-share-selection.js");
check("D", "D1 支援 / 零头小利 / 战斗演练提示锁会暂存卡牌收尾钩子",
  /battle\?\.supportHandoff \|\| battle\?\.pakikiProfitPicker\s*\|\| battle\?\.ailengDrillPicker/.test(resumeState));
const profitBody = (resolution.split("async function resolvePakikiProfit")[1] || "").split("async function")[0];
check("D", "D2 零头小利解锁后先 resumeInterruptedActions 再恢复敌方回合",
  /先补跑被挂起暂存的卡牌收尾钩子/.test(profitBody)
  && /await manualFlow\.resumeInterruptedActions\(state, onStep, current\);/.test(profitBody)
  && /resumeAfterManualResponse\(state, onStep, current\)/.test(profitBody));
check("D", "D3 支援 / 战斗演练解锁后统一续跑且 BattleSystem 暴露入口",
  /resumeInterruptedActions: turnFlow\.manualFlow\.resumeInterruptedActions/.test(battleFacade)
  && (share.match(/window\.BattleSystem\?\.resumeInterruptedActions\?\.\(actionState\)/g) || []).length >= 2
  && !/finish\(true[\s\S]{0,500}resumeKrowRepeat/.test(share));
const resumeHooks = patched("src/original/battle-card-resume-hooks.js");
check("D", "D4 afterCardPlayed 钩子链包含知识吸收与战斗演练",
  /window\.CatherineSkills\?\.afterCardPlayed\?\./.test(resumeHooks)
  && /window\.GuestCharacterSkills\?\.afterCardPlayed\?\./.test(resumeHooks));
// E. 研究所 4 张牌实际结算入口齐备。
const jaminCards = patched("src/original/data-tenri-jamin-content.js");
const pakikiCards = patched("src/original/data-tenri-pakiki-content.js");
const jaminCombat = patched("src/original/tenri-jamin-combat.js");
const pakikiImpl = patched("src/original/tenri-pakiki-cards.js");
check("E", "E1 研究所 4 张掉落牌均注册且字段齐备",
  ["嘲讽", "支援"].every(n => jaminCards.includes(`name: "${n}"`))
  && ["淫杀", "零头小利"].every(n => pakikiCards.includes(`name: "${n}"`))
  && /taunt: true/.test(jaminCards) && /support: true/.test(jaminCards)
  && /pleasureKill: true/.test(pakikiCards) && /smallProfit: true/.test(pakikiCards));
check("E", "E2 嘲讽强制杀免淫气、空手目标拒绝、支援 giveCards 标准字段",
  /slash\.noIntentCost = true/.test(jaminCombat)
  && /空手敌人不可指定/.test(jaminCombat)
  && /fromUid: actor\.uid, fromSide: actor\.side/.test(jaminCombat)
  && /toUid: receiver\.uid, toSide: receiver\.side/.test(jaminCombat));
check("E", "E3 零头小利玩家弹窗 / AI 自结算 / 326 淫杀敏感翻倍统一判据均在位",
  /pakikiProfitPicker = picker/.test(pakikiImpl)
  && /actor\.side !== "ally"/.test(pakikiImpl)
  && /C\.pleasureAmount\(state, target, stat\(actor, "magic"\)\)/.test(pakikiImpl)
  && /target\.pakikiSensitive = 2/.test(pakikiImpl));
// F. 文档 / 公告 / 记忆同步。
const settings = patched("docs/original/game-settings.md");
const notice = patched("src/original/update-notice-recent.js");
const diary = patched("docs/开发日记.md");
const agents = patched(".ohmyagent/AGENTS.md");
check("F", "F1 313 契约、公告、AGENTS 与开发日记同步",
  /313 institute-card chain contract/.test(settings)
  && (notice.match(/title: "/g) || []).length === 1
  && (notice.match(/items:\s*\[/g) || []).length === 1
  && /313 研究所卡牌/.test(diary)
  && /313 新增易错点/.test(agents));
const failed = results.filter(r => !r.ok);
console.log(`研究所卡牌 / 连锁机制 · 313 严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.group} ${r.name}${r.detail ? " — " + r.detail : ""}`));
if (REVERT) {
  const own = failed.filter(r => (EXPECT[REVERT] || []).includes(r.group)).length;
  const other = failed.length - own;
  console.log(`REVERT=${REVERT} ${own === 1 && !other ? "OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own === 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
