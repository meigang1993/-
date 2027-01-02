// 746 护栏：全怪物 role 核对口径、伤害来源类技能归属单一真相源、新月之歌交出的杀牌
// 免淫气（描述只写效果 / 机制说明不写进描述）。静态契约 + REVERT 反向矩阵。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-746-source-owner-and-new-moon-live.js",
  "check-746-source-owner-and-new-moon.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F.diary = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F.agents = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F.settings = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F.chars = fs.readFileSync(path.join(ROOT, "docs", "03-角色与角色技能.txt"), "utf8");
F.rebuild = fs.readFileSync(path.join(ROOT, "docs", "deepseek-rebuild", "02-characters.md"), "utf8");
F.rules = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-rules.min.js"), "utf8");
F.startup = fs.readFileSync(path.join(ROOT, "publish", "bundles", "startup.min.js"), "utf8");
F.flow = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-flow.min.js"), "utf8");
F.diagList = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^_diag_746/.test(x)).join(",");
const rep = (f, name, a, b) => {
  if (!f[name].includes(a)) throw new Error("注入锚点缺失 " + name + " :: " + a.slice(0, 90));
  f[name] = f[name].replace(a, b);
};
const INJECTS = {
  noEffectOwner: f => rep(f, "nonoka-loki-skills.js",
    "    return sourceActor(battle, cardUser || actor, card) || cardUser || actor;",
    "    return cardUser || actor;"),
  noEffectOwnerExport: f => rep(f, "nonoka-loki-skills.js",
    "modifySlashDamage, sourceLabel, sourceActor, effectOwner,", "modifySlashDamage, sourceLabel, sourceActor,"),
  noOwnerLine: f => rep(f, "enemy-damage-hooks.js",
    "    const owner = window.NonokaLokiSkills?.effectOwner?.(state.battle, actor, cardUser, card) || cardUser || actor;",
    "    const owner = cardUser || actor;"),
  noTrainingOwner: f => rep(f, "enemy-damage-hooks.js",
    "afterTrainingDamage?.(state, actor, target, card, hpLoss, damage, owner);",
    "afterTrainingDamage?.(state, actor, target, card, hpLoss, damage, cardUser);"),
  noWhipOwner: f => rep(f, "enemy-damage-hooks.js",
    "whipAfterDamage?.(state, owner, target, card, hpLoss, damage)",
    "whipAfterDamage?.(state, cardUser || actor, target, card, hpLoss, damage)"),
  noBossOwner: f => rep(f, "enemy-damage-hooks.js",
    "window.DemonCastleBossSkills?.afterDamage?.(state, actor, target, card, hpLoss, damage, owner);",
    "window.DemonCastleBossSkills?.afterDamage?.(state, actor, target, card, hpLoss, damage, cardUser);"),
  noBestaOwner: f => rep(f, "enemy-damage-hooks.js",
    "state, actor, target, card, hpLoss, damage, owner, null, blockLoss);",
    "state, actor, target, card, hpLoss, damage, cardUser, null, blockLoss);"),
  noRecordHitOwner: f => rep(f, "enemy-damage-hooks.js",
    "recordHit?.(state, owner, target, card);", "recordHit?.(state, cardUser || actor, target, card);"),
  noSwordException: f => rep(f, "enemy-damage-hooks.js",
    "window.GuardKellySkills?.afterDamage?.(state, actor, target, card, hpLoss, cardUser);",
    "window.GuardKellySkills?.afterDamage?.(state, actor, target, card, hpLoss, owner);"),
  noIvandiCaster: f => rep(f, "battle-damage-triggers.js",
    "window.IvandiSkills?.afterDamage?.(state, cardUser || actor, target, card, hpLoss, blockLoss);",
    "window.IvandiSkills?.afterDamage?.(state, actor, target, card, hpLoss, blockLoss);"),
  noFreeList: f => rep(f, "nonoka-new-moon-skills.js",
    "        if (isSlashCard(card)) (battle.newMoonFreeSlash ||= []).push({ uid: card.uid, card, holderUid: target.uid }); });",
    "        });"),
  noMatchSlash: f => rep(f, "nonoka-new-moon-skills.js",
    "    && (card.uid ? entry.uid === card.uid : entry.card === card);",
    "    && entry.uid === card.uid;"),
  noNoIntentCost: f => rep(f, "nonoka-new-moon-skills.js",
    "      && freeSlash(battle).some(e => e.holderUid === actor?.uid && matchSlash(e, card))",
    "      && false"),
  noNoIntentCostExport: f => rep(f, "nonoka-new-moon-skills.js",
    "    noIntentCost, releaseFreeSlash, onHandGained };", "    releaseFreeSlash, onHandGained };"),
  noPlayabilityHook: f => rep(f, "battle-card-playability.js",
    "    || !!window.NonokaNewMoonSkills?.noIntentCost?.(actor, card));  // 746 新月之歌交出的杀牌", "    || false);"),
  noPutRelease: f => rep(f, "battle-cards-system.js",
    "      window.NonokaNewMoonSkills?.releaseFreeSlash?.(b, card);\n", ""),
  noSpendRelease: f => rep(f, "battle-combat-attack-flow.js",
    " window.NonokaNewMoonSkills?.releaseFreeSlash?.(state?.battle, card);", ""),
  noTurnReset: f => rep(f, "battle-turn-state.js",
    "    b.newMoonFreeSlash = [];  // 746 新月之歌交出的杀牌免淫气名单随回合开始清零\n", ""),
  noTransferRelease: f => rep(f, "noa-charm-skills.js",
    "    window.NonokaNewMoonSkills?.onHandGained?.(state, unit, from, cards);\n", ""),
  noOnHandGained: f => rep(f, "nonoka-new-moon-skills.js",
    "      if (entry) releaseFreeSlash(battle, entry.card || { uid: entry.uid });", "      void entry;"),
  noLostHookLeft: f => rep(f, "battle-cards-system.js",
    "    window.DemonCastleBestaSkills?.afterHandLost?.(_battle, unit);",
    "    window.DemonCastleBestaSkills?.afterHandLost?.(_battle, unit);\n    window.NonokaNewMoonSkills?.afterHandLost?.(_battle, unit);"),
  noDesc: f => rep(f, "data-characters-core.js",
    "以此法交出去的【杀】牌不消耗淫气。\"", "\" "),
  noDescNoteBan: f => rep(f, "data-characters-core.js",
    "以此法交出去的【杀】牌不消耗淫气。", "以此法交出去的【杀】牌不消耗淫气，离开手牌即清除。"),
  noChars: f => rep(f, "chars", "   以此法交出去的【杀】牌不消耗淫气。\n", ""),
  noRebuild: f => rep(f, "rebuild", "；以此法交出去的【杀】牌不消耗淫气。", "。"),
  noSettings: f => rep(f, "settings", "## 746 monster role audit", "## 745 addendum"),
  noDiary: f => rep(f, "diary", "## §746 全怪物角色行核对", "## §745 补记"),
  noAgents: f => rep(f, "agents", "746 全怪物 role / 伤害来源归属", "745 实体牌伤害来源"),
  noA1: f => rep(f, "test-746-source-owner-and-new-moon-live.js", 'ck("A 全怪物 role', 'void 0; ck("XA1'),
  noA2: f => rep(f, "test-746-source-owner-and-new-moon-live.js", 'ck("B1 受击类', 'void 0; ck("XA2'),
  noA3: f => rep(f, "test-746-source-owner-and-new-moon-live.js", 'ck("B2 746 归属修正', 'void 0; ck("XA3'),
  noA4: f => rep(f, "test-746-source-owner-and-new-moon-live.js", 'ck("B3 负例', 'void 0; ck("XA4'),
  noA5: f => rep(f, "test-746-source-owner-and-new-moon-live.js", 'ck("B4 744 饰品例外', 'void 0; ck("XA5'),
  noA6: f => rep(f, "test-746-source-owner-and-new-moon-live.js", 'ck("C1 新月之歌追加效果', 'void 0; ck("XA6'),
  noA7: f => rep(f, "test-746-source-owner-and-new-moon-live.js", 'ck("C2 离手清除', 'void 0; ck("XA7'),
  noA8: f => rep(f, "test-746-source-owner-and-new-moon-live.js", 'ck("C3 描述只写效果', 'void 0; ck("XA8'),
  noA9: f => rep(f, "test-746-source-owner-and-new-moon-live.js", 'ck("D 零 JS 错误', 'void 0; ck("XA9'),
  noRoleAudit: f => rep(f, "test-746-source-owner-and-new-moon-live.js",
    "      const roleBad = roleRows.filter(r => r.nameRow);", "      const roleBad = [];"),
  noOwnerMatrix: f => rep(f, "test-746-source-owner-and-new-moon-live.js",
    "        g.P.skills = [{ name: \"女王调教\", type: \"active\" }];\n        g.E[0].trainedBy = g.P.uid;\n        g.P.intent = 0;",
    "        g.P.intent = 0;"),
  noNewMoonShare: f => rep(f, "test-746-source-owner-and-new-moon-live.js",
    "        W.NonokaNewMoonSkills.resolveShare(st, g.P.uid);", "        void 0;"),
  noCatalog: f => rep(f, "qa-test-catalog.js",
    '"test-746-source-owner-and-new-moon-live.js": 1200,', '"test-746-x-live.js": 1200,'),
  noCheckCatalog: f => rep(f, "qa-test-catalog.js",
    '"check-746-source-owner-and-new-moon.js",', '"check-746-x.js",'),
  diagLeft: f => { f.diagList = "_diag_746_probe.js"; },
  noBundle: f => { f.rules = f.rules.replace("releaseFreeSlash", "releasePhantomSlashOnly"); },
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => !!s && s.includes(x);
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass++; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const S = f => F[f] || "";
const L = S("test-746-source-owner-and-new-moon-live.js");
const ASSERTIONS = ['ck("A 全怪物 role', 'ck("B1 受击类', 'ck("B2 746 归属修正', 'ck("B3 负例',
  'ck("B4 744 饰品例外', 'ck("C1 新月之歌追加效果', 'ck("C2 离手清除',
  'ck("C3 描述只写效果', 'ck("D 零 JS 错误'];
check("A1 746 实机为真实 publish 浏览器：54 只怪 role 全量核对、来源技能矩阵、新月之歌免淫气与离手清除、9 条断言",
  ASSERTIONS.every(x => has(L, x))
  && has(L, "W.GameData.testEnemies")
  && has(L, "const roleBad = roleRows.filter(r => r.nameRow);")
  && has(L, "W.BattleSystem.useCard(st, g.A, g.E[0], card)")
  && has(L, "W.NonokaNewMoonSkills.resolveShare(st, g.P.uid)")
  && has(L, "W.BattleCards.put(g.b, g.P, slash")
  && has(L, "W.NoaCharmSkills.onHandGained(st, g.E[0], g.P, [slash])")
  && has(L, "W.BattleSystem.useCard(st, g.P, g.E[1], slash)")
  && has(L, "e.onSettled = null; fn();")
  && (L.split('g.P.skills = [{ name: "女王调教", type: "active" }];').length - 1) >= 2
  && (L.split("g.E[0].trainedBy = g.P.uid;").length - 1) >= 2,
  { assertions: ASSERTIONS.filter(x => !has(L, x)) });
check("A2 产品源码：effectOwner 单一真相源、enemy-damage-hooks 五处 owner 统一、458/744 例外与受击类链不动",
  has(S("nonoka-loki-skills.js"), "function effectOwner(battle, actor, cardUser, card)")
  && has(S("nonoka-loki-skills.js"), "    return sourceActor(battle, cardUser || actor, card) || cardUser || actor;")
  && has(S("nonoka-loki-skills.js"), "modifySlashDamage, sourceLabel, sourceActor, effectOwner,")
  && has(S("enemy-damage-hooks.js"), "    const owner = window.NonokaLokiSkills?.effectOwner?.(state.battle, actor, cardUser, card) || cardUser || actor;")
  && (S("enemy-damage-hooks.js").match(/, owner\)|owner, target|owner, null|owner\);/g) || []).length >= 5
  && has(S("enemy-damage-hooks.js"), "window.GuardKellySkills?.afterDamage?.(state, actor, target, card, hpLoss, cardUser);")
  && has(S("battle-damage-triggers.js"), "window.IvandiSkills?.afterDamage?.(state, cardUser || actor, target, card, hpLoss, blockLoss);")
  && has(S("battle-damage-hit.js"), "    if (isEntityCard(card)) return null;") === false
  && has(S("battle-damage-hit.js"), "sourceActor?.(state.battle, actor, card) || actor"),
  { owner: has(S("enemy-damage-hooks.js"), "    const owner = window.NonokaLokiSkills?.effectOwner?.") });
check("A3 新月之歌源码：名单 + 聚合判据 + 四处清除点、无抢跑的 afterHandLost 挂点、描述只写效果",
  has(S("nonoka-new-moon-skills.js"), "const freeSlash = battle => battle?.newMoonFreeSlash || [];")
  && has(S("nonoka-new-moon-skills.js"), "&& (card.uid ? entry.uid === card.uid : entry.card === card);")
  && has(S("nonoka-new-moon-skills.js"), "push({ uid: card.uid, card, holderUid: target.uid })")
  && has(S("nonoka-new-moon-skills.js"), "function noIntentCost(actor, card)")
  && has(S("nonoka-new-moon-skills.js"), "&& freeSlash(battle).some(e => e.holderUid === actor?.uid && matchSlash(e, card))")
  && has(S("nonoka-new-moon-skills.js"), "function onHandGained(state, unit, from, cards)")
  && has(S("nonoka-new-moon-skills.js"), "    noIntentCost, releaseFreeSlash, onHandGained };")
  && has(S("nonoka-new-moon-skills.js"), "if (entry) releaseFreeSlash(battle, entry.card || { uid: entry.uid });")
  && has(S("battle-card-playability.js"), "!!window.NonokaNewMoonSkills?.noIntentCost?.(actor, card)")
  && has(S("battle-cards-system.js"), "window.NonokaNewMoonSkills?.releaseFreeSlash?.(b, card);")
  && has(S("battle-combat-attack-flow.js"), "window.NonokaNewMoonSkills?.releaseFreeSlash?.(state?.battle, card)")
  && has(S("battle-turn-state.js"), "b.newMoonFreeSlash = [];")
  && has(S("noa-charm-skills.js"), "window.NonokaNewMoonSkills?.onHandGained?.(state, unit, from, cards);")
  && !has(S("battle-cards-system.js"), "NonokaNewMoonSkills?.afterHandLost")
  && has(S("data-characters-core.js"), "以此法交出去的【杀】牌不消耗淫气。")
  && !/离开|清除|离手|名单|入堆|持有者/.test((S("data-characters-core.js").match(/name: "新月之歌"[^}]*text: "([^"]*)"/) || [])[1] || "")
  && has(F.chars, "以此法交出去的【杀】牌不消耗淫气。")
  && has(F.rebuild, "以此法交出去的【杀】牌不消耗淫气")
  && has(S("nonoka-new-moon-skills.js"), "不写进描述") === false,
  { desc: (S("data-characters-core.js").match(/name: "新月之歌"[^}]*text: "([^"]*)"/) || [])[1]?.slice(-40) });
check("A4 交付物：catalog 两项与 timeout、日记 §746、AGENTS 回执、英文契约 746 段、无诊断残留",
  has(S("qa-test-catalog.js"), '"test-746-source-owner-and-new-moon-live.js": 1200')
  && has(S("qa-test-catalog.js"), '"check-746-source-owner-and-new-moon.js",')
  && has(F.diary, "## §746 全怪物角色行核对")
  && has(F.agents, "746 全怪物 role / 伤害来源归属")
  && has(F.settings, "## 746 monster role audit")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-746-source-owner-and-new-moon.js",'), diag: F.diagList });
check("D1 重建 bundle 含 746 新文案（角色描述 / 归属源 / 免淫气名单 / 回合清零）",
  has(F.startup, "以此法交出去的【杀】牌不消耗淫气")
  && (F.rules.match(/releaseFreeSlash/g) || []).length >= 5
  && has(F.rules, "effectOwner")
  && has(F.rules, "newMoonFreeSlash")
  && has(F.flow, "newMoonFreeSlash"),
  { startup: has(F.startup, "以此法交出去的【杀】牌不消耗淫气"), rules: has(F.rules, "releaseFreeSlash") });
console.log(`\n746 全怪物 role / 来源归属 / 新月之歌 护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = { A1: ["noA1", "noA2", "noA3", "noA4", "noA5", "noA6", "noA7", "noA8", "noA9",
      "noRoleAudit", "noOwnerMatrix", "noNewMoonShare"],
    A2: ["noEffectOwner", "noEffectOwnerExport", "noOwnerLine", "noTrainingOwner", "noWhipOwner",
      "noBossOwner", "noBestaOwner", "noRecordHitOwner", "noSwordException", "noIvandiCaster"],
    A3: ["noFreeList", "noMatchSlash", "noNoIntentCost", "noNoIntentCostExport", "noPlayabilityHook",
      "noPutRelease", "noSpendRelease", "noTurnReset", "noTransferRelease", "noOnHandGained",
      "noLostHookLeft", "noDesc", "noDescNoteBan", "noChars", "noRebuild"],
    A4: ["noCatalog", "noCheckCatalog", "noDiary", "noAgents", "noSettings", "diagLeft"],
    D1: ["noBundle"] };
  const expect = Object.entries(want).find(([, ks]) => ks.includes(R))?.[0];
  const ok = red.length === 1 && red[0] === expect;
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=${expect}`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
