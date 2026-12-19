// 568 玩家可见术语统一护栏（静态扫描 + VM 真实执行 + REVERT 反向矩阵）
// 用户「出现杀意2个字了，没有修改成淫气怎么回事」：488 用户稿逐字落地时把
// 「消耗杀意」「恢复1点杀意」留在了数据表技能描述、精华喷射战报、公告条目里，
// 491/500 轮又给仓库外 codeload 脚本加了精确短语豁免，玩家实际能看到旧称。
// 568 按 312 长期口径统一为「淫气」，并取消一切豁免、用动态扫描防止后续技能再补漏。
// 用法：node tools/check-568-term-unification.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(p, "utf8");
const R = p => read(path.join(ROOT, p));
const bundleDir = path.join(ROOT, "publish", "bundles");
const bundles = fs.readdirSync(bundleDir).filter(n => /\.(js|map)$/.test(n))
  .map(n => read(path.join(bundleDir, n)));
const f = {
  data: R("src/original/data-demon-castle-enemies.js"),
  skills: R("src/original/demon-castle-skills.js"),
  notice: R("src/original/update-notice-recent.js"),
  combat: R("src/original/battle-combat-card-effects.js"),
  tenri: R("src/original/tenri-eva-cards.js"),
  html: R("publish/index.html"),
  villa: R("publish/villa.css"),
  pkg: R("electron-entry/package.json"),
  bundles,
  codeload: read("/data/workspace/ops/push/verify_codeload.py"),
  agents: R(".ohmyagent/AGENTS.md"),
  diary: R("docs/开发日记.md"),
  english: R("docs/original/game-settings.md"),
  catalog: R("tools/qa-test-catalog.js"),
  audit475: R("tools/check-475-memory-test-audit.js"),
  kelly: R("src/original/data-guard-kelly.js"),
  storage: R("src/original/battle-character-card-storage.js"),
  defeat: R("src/original/battle-combat-defeat.js"),
  nanali: R("src/original/nanali-skills.js"),
  units: R("src/original/ui-battle-units.js"),
  storageLive: R("tools/test-character-card-storage-live.js"),
  docs05: R("docs/05-怪物与怪物技能与饰品.txt"),
};
const INJECTS = require("./check-568-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 340)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const OLD = "杀意";
// 570 补充：用户「还发现了武将2个字，修改成角色」。与 568 同口径纳入长期判据，
// 统一为「角色（牌）」；不新开轮次、不改 catalog 登记，只扩本护栏与注入表。
const OLD_TERMS = ["杀意", "武将"];
// 玩家可见范围：产品源码模块、公告、入口与样式、electron 入口、全部 bundle 产物。
const visible = () => [f.data, f.skills, f.notice, f.combat, f.tenri,
  f.kelly, f.storage, f.defeat, f.nanali, f.units, f.storageLive, f.docs05,
  f.html, f.villa, f.pkg, ...f.bundles].join("\n");
// 判据字面与历史回执例外：tools 里的「扫描目标」必须含旧称字面才能验收，
// AGENTS / 开发日记 / 英文契约记录的是用户稿与历史口径，按 474 只增不改。
const WHITELIST = new Set([
  ".ohmyagent/AGENTS.md", "docs/开发日记.md", "docs/original/game-settings.md",
  "tools/check-347-merged-ghouls.js", "tools/check-399-skill-description-style.js",
  "tools/check-400-roman.js", "tools/check-453-fused-girl.js",
  "tools/check-568-term-unification.js", "tools/check-568-injects.js",
  "tools/test-568-term-unification-live.js",
  // 571 欲=淫长期判据与注入表同样含旧称字面（仅判据，不是玩家可见文案）。
  "tools/check-571-demon-castle-elite.js", "tools/check-571-injects.js",
  // 591 领主双术语判据字面与注入表同样含旧称（仅判据，不是玩家可见文案）。
  "tools/check-591-demon-castle-boss.js", "tools/check-591-injects.js",
]);
function scanRepo() {
  const out = [];
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === ".git" || e.name === "node_modules") continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!e.isFile()) continue;
      try { if (OLD_TERMS.some(x => read(p).includes(x))) out.push(path.relative(ROOT, p)); } catch (_) { /* binary */ }
    }
  };
  walk(ROOT);
  return out;
}

// ---------- A 静态与动态扫描 ----------
check("A1 玩家可见范围（产品模块 / 公告 / 入口 / 全部 bundle）零「杀意」与零「武将」",
  !OLD_TERMS.some(x => visible().includes(x)),
  OLD_TERMS.map(x => [x, (visible().match(new RegExp(x, "g")) || []).length]));
check("A2 精华喷射技能描述逐字为淫气版，且 488 护栏 TEXTS 同步",
  has(f.data, 'text: "非锁定技，当我方其他角色消耗淫气后，你可以弃置一张牌，使该角色恢复1点淫气。"')
  && !f.data.includes(OLD)
  && has(f.catalog, '"check-488-demon-castle-normals.js"')
  && has(R("tools/check-488-demon-castle-normals.js"), '消耗淫气后，你可以弃置一张牌，使该角色恢复1点淫气。'));
check("A3 精华喷射战报 log 为「恢复1点淫气」，源码注释与挂点注释同步",
  has(f.skills, "`${u.name} 弃置${cardName(cost)}发动精华喷射，${actor.name}恢复1点淫气（${before}→${actor.intent}）。`")
  && has(f.skills, "弃一张牌使其恢复 1 点淫气。")
  && !f.skills.includes(OLD)
  && has(f.combat, "「消耗淫气」的真实路径")
  && has(f.tenri, "第三条「消耗淫气」真实路径"));
check("A4 公告 5 条相关 items 均不含旧称，且统一为淫气措辞",
  !f.notice.includes(OLD)
  && has(f.notice, "消耗淫气后弃一张牌使其恢复1点淫气")
  && has(f.notice, "三条消耗淫气路径至此闭合")
  && has(f.notice, "检查通用AI有淫气情况下知不知道继续使用杀牌")
  && has(f.notice, "上限旧称统一按「淫气上限」落地")
  && f.notice.split("\n").length === 150);
check("A5 codeload 验证脚本已删除精确短语豁免，恢复严格 0 残留断言",
  !has(f.codeload, "ALLOWED_OLD_TERM") && !has(f.codeload, "no_stale_resource_name")
  && has(f.codeload, "568 术语统一 + 570 补充")
  && has(f.codeload, "旧资源名「杀意」/「武将」0 残留（无豁免）")
  && has(f.codeload, "if k.endswith(('.js', '.map', '.html', '.css', '.json', '.txt'))"));
check("A6 全库动态扫描：含旧称的文件仅限判据字面与历史回执白名单",
  (() => { const hit = scanRepo(); return hit.every(p => WHITELIST.has(p)); })(),
  scanRepo().filter(p => !WHITELIST.has(p)));
check("A7 四处同步与 catalog 登记：AGENTS 568 / 开发日记 §568 / 英文契约 canonical / 3 项登记",
  has(f.agents, "568 玩家可见术语统一") && has(f.diary, "## §568")
  && has(f.english, "568 player-visible terminology (canonical)")
  && has(f.catalog, '"check-568-term-unification.js"')
  && has(f.catalog, '"check-568-injects.js"')
  && has(f.catalog, '"test-568-term-unification-live.js"')
  && has(f.audit475, "805→808"));
check("A8 版本戳 20260915-618 / electron 26.0915.618 / 11 组 bundle current",
  has(f.html, "20260915-618") && has(f.pkg, '"version": "26.0915.618"')
  && f.bundles.length === 22);

check("A9 570 武将→角色：凯莉技能/存储牌注释/设定文档/公告/bundle 全用「角色牌」且零旧称",
  has(f.kelly, "你将角色牌翻面") && !f.kelly.includes("武将")
  && has(f.storage, "置于角色牌上 / 旁") && !f.storage.includes("武将")
  && !f.defeat.includes("武将") && !f.nanali.includes("武将")
  && !f.units.includes("武将") && !f.storageLive.includes("武将")
  && has(f.docs05, "你将角色牌翻面") && !f.docs05.includes("武将")
  && has(f.english, "你将角色牌翻面") && !f.english.includes("武将")
  && has(f.notice, "从自己角色牌起线一致") && has(f.notice, "扣置于角色牌旁")
  && !f.notice.includes("武将") && !f.bundles.join("\n").includes("武将")
  && has(f.catalog, '"test-character-card-storage-live.js"'));

// ---------- B VM 真实执行 ----------
let box = null, boxErr = "";
try {
  const ctx = { window: {}, console };
  ctx.window.CardUtils = { isEntityOrVirtualCard: () => false };
  ctx.window.BattleHpValue = { currentStat: () => 0 };
  ctx.window.BattleLines = { skill: () => null };
  ctx.window.MieryulaTimeStop = { isSkillDisabled: () => false };
  ctx.window.BattleCards = { put: () => null };
  ctx.window.BattleLog = { add: (s, t) => { (s.__logs || (s.__logs = [])).push(String(t)); } };
  ctx.window.BattleAIHelpers = {};
  vm.createContext(ctx);
  vm.runInContext(f.data, ctx, { filename: "data-demon-castle-enemies.js" });
  vm.runInContext(f.skills, ctx, { filename: "demon-castle-skills.js" });
  box = ctx;
} catch (e) { boxErr = String(e.stack || e.message).slice(0, 300); }
const W = box?.window;
check("B1 VM 数据表：精华喷射 text 含淫气、全表技能文本零旧称",
  !!W && (() => {
    const list = W.GameDataDemonCastleEnemies || [];
    const texts = list.flatMap(u => (u.skills || []).map(k => k.text || ""));
    return list.length === 4 && texts.some(t => t.includes("消耗淫气") && t.includes("恢复1点淫气"))
      && !texts.join("").includes(OLD);
  })(), boxErr || (W?.GameDataDemonCastleEnemies || []).length);
check("B2 VM 真实发动精华喷射：战报文本为「恢复1点淫气」且零旧称",
  !!W && (() => {
    const actor = { uid: "a0", name: "消耗者", side: "enemy", gender: "female",
      intent: 1, stats: { bloodlust: 2 }, hand: [], skills: [] };
    const thrall = { uid: "e1", name: "魔后的精奴", side: "enemy", gender: "male",
      hp: 400, hand: [{ name: "杀（普攻）", suit: "♠" }],
      skills: [{ name: "精华喷射" }] };
    const state = { battle: { allies: [], enemies: [actor, thrall] } };
    W.DemonCastleSkills.afterIntentSpend(state, actor, 1, undefined);
    const logs = state.__logs || [];
    return logs.length === 1 && logs[0].includes("恢复1点淫气")
      && !logs[0].includes(OLD) && actor.intent === 2;
  })(), boxErr || "no box");

const total = 11;
console.log(`CHECK ${pass} / ${total} FAILED ${JSON.stringify(red)}`);
if (REVERT) {
  const exp = (INJECTS.expected[REVERT] || []).sort();
  const got = [...new Set(red)].sort();
  console.log(`REVERT=${REVERT} EXPECTED=${JSON.stringify(exp)} GOT=${JSON.stringify(got)}`);
  console.log(JSON.stringify(exp) === JSON.stringify(got) ? "PRECISE_OK" : "PRECISE_FAIL");
  process.exit(JSON.stringify(exp) === JSON.stringify(got) ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
