// 633 四大将凯西姆技能 / 卡牌 / 饰品实际效果复查 · 静态护栏 + REVERT 反向矩阵
// 结论：查出并修掉 2 处真 BUG（人鱼肉「对自己使用」目标口径、恢复量战报虚报），
// 二轮再修 2 处（人鱼悲歌♥统一治疗链 / 人鱼肉战报去重），三轮再修 1 处
// （人鱼悲歌时停归属方误挡），四轮再修 2 处
// （人鱼圣水字段型负面标记 / AI 净化被水牢术抢先），英雄级怪物池真实链再修
// 1 处（残血人鱼肉被水牢术当弃牌消耗）；其余真实链均符合用户稿；实机 24/24 + 英雄级池 14/14 全绿。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.isAbsolute(p) ? p : path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  elite: read(S + "data-demon-castle-kasim.js"),
  cards: read(S + "data-demon-castle-kasim-cards.js"),
  relics: read(S + "data-demon-castle-kasim-relics.js"),
  helpers: read(S + "battle-common-helpers.js"),
  common: read(S + "demon-castle-kasim-common.js"),
  skills: read(S + "demon-castle-kasim-skills.js"),
  cardFx: read(S + "demon-castle-kasim-card-effects.js"),
  relicFx: read(S + "demon-castle-kasim-relic-effects.js"),
  ai: read(S + "demon-castle-kasim-ai.js"),
  playKasim: read(S + "battle-card-playability-kasim.js"),
  play: read(S + "battle-card-playability.js"),
  skillHooks: read(S + "battle-combat-skill-hooks.js"),
  resume: read(S + "battle-card-resume-hooks.js"),
  triggers: read(S + "battle-damage-triggers.js"),
  battleAI: read(S + "battle-ai.js"),
  once: read(S + "skill-once-per-turn.js"),
  turnState: read(S + "battle-turn-state.js"),
  dungeon: read(S + "dungeon-enemies.js"),
  lines: read(S + "battle-line-data.js"),
  bundles: read("tools/publish-bundles.json"),
  recent: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  codeload: read("/data/workspace/ops/push/verify_codeload.py"),
  live: read("tools/test-633-kasim-live.js"),
  heroicLive: read("tools/test-633-heroic-kasim-pool-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  lineCount: read("tools/line-count.js"),
};
const INJECTS = require("./check-633-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

check("A1 633 数据装配：精英属性 / 三技能 / 台词 / 第三组精英 / 两卡两饰品四处同源",
  has(f.elite, 'id: "four_general_kasim"')
  && has(f.elite, "hp: 1000, attack: 70, magic: 62, speed: 64, bloodlust: 2")
  && has(f.elite, "drawPerTurn: 3, initialDraw: 1")
  && has(f.elite, "对不起，虽然恩将仇报，但我不得不听从艾恩大人命令。")
  && ["水牢术", "海神波动", "人鱼悲歌"].every(x => has(f.elite, `name: "${x}"`))
  && has(f.elite, '"dragon_swordsman", "four_general_kasim", "succubus_nurse"')
  && has(f.cards, "C.eliteUnlocks.four_general_kasim")
  && ["人鱼肉", "人鱼圣水", "海神之叉", "人鱼女王母乳"]
    .every(x => has(f.cards + f.relics, x))
  && has(f.lines, '"水牢术": "在里面待着吧。"')
  && has(f.lines, '"海神波动": "不要试图挑战始祖大人！"')
  && has(f.lines, '"人鱼悲歌": "愿始祖大人与你们同在。"')
  && has(f.dungeon, "window.GameDataDemonCastleKasimGroup")
  && has(f.bundles, '"demon-castle-kasim-common.js"'));

check("A2 两处真 BUG 修复：人鱼肉 targetless 对自己使用 / 恢复战报按实际量写",
  has(f.cards, "targetless: true, suits,")
  && has(f.cards, "「对自己使用」必须走全库 targetless 口径")
  && has(f.cardFx, "const healed = unifiedHeal(state, actor, actor, h.healCap(actor, amount), api);")
  && has(f.cardFx, "C.unifiedHeal(state, actor, unit, amount, api, \"人鱼肉\")")
  && has(f.cardFx, "if (!api?.specials?.healUnit)")
  && !has(f.cards, "selfTarget: true")
  && !has(f.cardFx, "恢复${amount}点生命值（提升后上限的20%，受可恢复量限制）"));

check("A3 真实链挂点：专用结算 / 续跑钩子 / 伤害链 / 专属 AI / 置灰 / 限次登记 / 回合清零",
  has(f.skillHooks, "window.DemonCastleKasimSkills?.handleSkillCard?.(")
  && has(f.resume, "window.DemonCastleKasimSkills?.afterCardPlayed?.(")
  && has(f.triggers, "window.DemonCastleKasimSkills?.afterDamage?.(")
  && has(f.battleAI, "window.DemonCastleKasimAI?.aiMove?.(")
  && has(f.battleAI, "window.DemonCastleKasimCommon?.activeSkill?.(actor, relicSkill?.card)")
  && has(f.battleAI, "window.DemonCastleKasimCommon?.activeSkill?.(actor, normalSkill?.card)")
  && has(f.play, "window.BattleCardPlayabilityKasim?.blocked?.(actor, card, battle)")
  && has(f.play, 'card?.seaGodFork ? "海神之叉"')
  && has(f.once, '["waterPrison", "usedWaterPrison"], ["seaGodFork", "usedSeaGodFork"]')
  && has(f.turnState, "unit.usedWaterPrison = false; unit.usedSeaGodFork = false;")
  && has(f.bundles, '"battle-card-playability-kasim.js"'));

check("A4 三技能 / 两卡 / 两饰品实现口径：单一真相源、四花色判定、翻面与复合伤害",
  has(f.common, "const activeSkill = (actor, card)")
  && has(f.common, "const NEGATIVE_MARKS = Object.freeze(")
  && has(f.common, "function clearNegativeMarks(state, unit)")
  && has(f.skills, "function canWaterPrison(state, actor)")
  && has(f.skills, "function canSeaGodFork(state, actor)")
  && has(f.skills, "function leastHandAlly(state, owner)")
  && has(f.common, "const WAVE_STEP = 5;")
  && has(f.skills, "count % WAVE_STEP !== 0")
  && has(f.skills, 'suit === "♥"') && has(f.skills, 'suit === "♦"')
  && has(f.skills, 'suit === "♣"') && has(f.skills, 'suit === "♠"')
  && has(f.cardFx, "window.GuardKellySkills?.markFaceDown")
  && has(f.cardFx, "const canMatch = need.every(suit =>")
  && has(f.relicFx, "hybridAttack: true") && has(f.relicFx, "magicDamage: true")
  && has(f.playKasim, "function blocked(actor, card, battle)")
  && has(f.ai, "return { aiMove, canPlay };"));

check("A5 同步与验收：公告 1 期 1 条 / catalog 931 / 475 计数 / 版本戳 701 / 三处记忆 / 实机 24 项",
  has(f.recent, "window.UpdateNoticeRecent = [{ title:")
    && has(f.recent, "新内容一律替换本条最新内容")
  && ["check-633-kasim.js", "check-633-injects.js", "test-633-kasim-live.js",
    "test-633-heroic-kasim-pool-live.js"]
    .every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 955")
  && has(f.audit475, "lives.length === 728")
  && has(f.audit475, "lives.filter(f => !standaloneNames.includes(f)).length === 718")
  && has(f.html, "20260915-719") && has(f.pkg, '"version": "26.0915.719"')
  && has(f.codeload, "公告 1 期 1 条最新内容（hall bundle）")
  && has(f.agents, "633 凯西姆") && has(f.diary, "## §633")
  && has(f.english, "633 canon")
  && ["A1", "A2", "B1", "B2", "C1", "D1", "E1", "E2", "E3", "E4",
    "F1", "F2", "G1", "G2", "G3", "H1", "H2", "H3",
    "I1", "I2", "I3", "I4", "I5", "E5"].every(x => has(f.live, `ck("${x}`))
  && has(f.live, "633 凯西姆技能/卡牌/饰品复查真实浏览器实机"));

check("A6 既有口径无回归：189 行安全拆分 / 632 护栏 / 628 清理纪律",
  has(f.lineCount, "const HARD = 189;")
  && has(f.skills, "守住 189 行硬约束")
  && has(f.playKasim, "316 安全拆分")
  && has(f.audit475, "633 四大将凯西姆"));

check("A7 二轮复查两处真 BUG：人鱼悲歌♥统一治疗链 / 人鱼肉战报去重且不虚报上限",
  has(f.common, "function unifiedHeal(state, actor, unit, amount, api = {}, cardName = \"人鱼肉\")")
  && has(f.common, "api.specials.healUnit(state, actor, unit, card)")
  && has(f.common, "window.EnemySkills?.beforeHeal?.(")
  && has(f.common, "window.BattleCommonHelpers.applyHealAmount(state, actor, unit, healed, api, h)")
  && has(f.helpers, "window.EnemySkills?.clearHolyScar?.(state, unit)")
  && has(f.common, "drawJudge, unifiedHeal, NEGATIVE_MARKS")
  && has(f.skills, "C.unifiedHeal(state, kasim, kasim, amount, api, \"人鱼悲歌\")")
  && !has(f.skills, "h.healCap(kasim, amount)")
  && has(f.cardFx, "healed < amount ? \"，受可恢复量限制\" : \"\"")
  && has(f.live, "ck(\"G1") && has(f.live, "ck(\"G2") && has(f.live, "ck(\"G3"));

check("A8 三轮复查真 BUG：人鱼悲歌时停按归属方判，外层不按受击方误挡",
  has(f.triggers, "效果归属方是凯西姆（模块内逐条 !stopped(u) 判），外层不按受击方判时停")
  && has(f.triggers, "458 文武双全同款纪律")
  && has(f.triggers, "window.DemonCastleKasimSkills?.afterDamage?.(state, actor, target, card,")
  && !has(f.triggers, "if (!tsStopped(target))\n    window.DemonCastleKasimSkills")
  && has(f.skills, "!stopped(u) && has(u, \"人鱼悲歌\")")
  && has(f.live, "ck(\"H1") && has(f.live, "ck(\"H2") && has(f.live, "ck(\"H3")
  && has(f.live, "W.MieryulaTimeStop.consume(st, k)"));

check("A9 四轮复查两处真 BUG：人鱼圣水清字段型负面标记 / AI 净化不被水牢术抢先",
  has(f.common, "const FIELD_MARKS = Object.freeze([")
  && has(f.common, '["holyScar", "圣痕"], ["vulnerable", "脆弱"]')
  && has(f.common, "function hasNegativeMark(unit)")
  && has(f.common, "window.RuinsCardSkills.clearVulnerable(state, unit)")
  && has(f.common, "if (!removed.includes(label)) removed.push(label);")
  && has(f.common, "hasNegativeMark, clearNegativeMarks")
  && has(f.playKasim, "DemonCastleKasimCommon?.hasNegativeMark?.(u)")
  && has(f.ai, "C().hasNegativeMark?.(u)")
  && has(f.ai, "const water = hand.find(c => c.mermaidHolyWater);")
  && has(f.elite, "同阵营有人带负面标记或状态牌时优先使用人鱼圣水净化")
  && has(f.live, "ck(\"I1") && has(f.live, "ck(\"I2") && has(f.live, "ck(\"I3"));

check("A10 英雄级怪物池真实链：残血人鱼肉前置到水牢术之前 / 专项实机与计数登记",
  has(f.ai, "633 英雄级怪物池实机：原排 ④ 会被 ③ 水牢术抢先")
  && has(f.ai, "与 ① 人鱼圣水同族，消耗牌一律前置到水牢术之前")
  && f.ai.indexOf("const flesh = hand.find(c => c.mermaidFlesh);")
    < f.ai.indexOf("if (S()?.canWaterPrison?.(s, actor) && alive.length)")
  && has(f.elite, "两张消耗牌都不发动后才优先发动水牢术")
  && has(f.catalog, '"test-633-heroic-kasim-pool-live.js"')
  && has(f.audit475, "633 凯西姆英雄级怪物池实机：登记 1 项")
  && has(f.agents, "633 凯西姆英雄级怪物池")
  && has(f.diary, "## §633 凯西姆英雄级怪物池真实决策链")
  && has(f.heroicLive, "633 凯西姆英雄级怪物池真实浏览器实机")
  && has(f.heroicLive, 'ck("B3')
  && has(f.heroicLive, 'ck("C2'));

console.log(`\n633 凯西姆实际效果复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
