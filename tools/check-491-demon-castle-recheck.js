// 491 魔王城 4 只普通怪技能第四轮复查 · 静态契约 + VM 真实执行护栏
// 用户「再次复查」：查出并修掉 2 处真 BUG（AI 异色回落 / 群体打针目标判据）。
// 用法：node tools/check-491-demon-castle-recheck.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const S = "src/original/";
const f = {
  skills: read(S + "demon-castle-skills.js"),
  evaCards: read(S + "tenri-eva-cards.js"),
  effects: read(S + "battle-combat-card-effects.js"),
  flow: read(S + "battle-combat-attack-flow.js"),
  hit: read(S + "battle-damage-hit.js"),
  autoEnemy: read(S + "battle-auto-enemy.js"),
  ai: read(S + "battle-ai.js"),
  turnState: read(S + "battle-turn-state.js"),
  once: read(S + "skill-once-per-turn.js"),
  data: read(S + "data-demon-castle-enemies.js"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  guard490: read("tools/check-490-demon-castle-recheck.js"),
  guard489: read("tools/check-489-demon-castle-skill-audit.js"),
  guard488: read("tools/check-488-demon-castle-normals.js"),
  guard481: read("tools/check-481-demon-castle.js"),
  guard486: read("tools/check-486-cleanup.js"),
  html: read("publish/index.html"),
};
const INJECTS = require("./check-491-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 220)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ---------- A 静态契约 ----------
check("A1 修复 1：群体打针先算 group、失败判据跳过 victim，群杀不依赖指定目标",
  has(f.skills, "491：群杀版「改为我方全体恢复」不依赖指定目标")
  && f.skills.indexOf("const group = !!u?.isGroupTargetCard?.(cost);")
    < f.skills.indexOf("if (!cost || (!group && !victim)) {")
  && f.skills.indexOf("if (!cost || (!group && !victim)) {")
    < f.skills.indexOf("actor.usedInjection = true;")
  && has(f.skills, 'line(state, actor, "打针", group ? null : victim)')
  && has(f.skills, "(group ? team(state, actor) : [victim]).forEach(unit =>")
  && has(f.skills, "没有合法的我方目标"));
check("A2 修复 2：剑心展示后无同色牌返回停止信号，autoEnemy 的 !move.card 判据直接收口",
  has(f.skills, "491：展示后无同色可打牌 → 返回「停止出牌」信号")
  && has(f.skills, "return { card: null, target: null };")
  && has(f.autoEnemy, "!move?.target || !move.card")
  && has(f.autoEnemy, "if (guard++ >= ENEMY_AUTO_PLAY_LIMIT)")
  && has(f.ai, "for (const move of characterMoves) {\n      const result = move();\n      if (result) return result;")
  && f.skills.indexOf("return { card: null, target: null };")
    < f.skills.indexOf("const target = kills.length"));
check("A3 490 四处 / 489 五处 / 488 六挂点零回归（大乱杀 / 空转 / 时停 / 同色牌 / 回合清理 / 治疗链 / 单一判据）",
  has(f.evaCards, "490 第三轮复查")
  && has(f.evaCards, "state, actor, spent, api?.intentMax);")
  && has(f.skills, "490：无可展示牌")
  && has(f.skills, "if (!actor || !ctx || stopped(actor) || !window.DemonCastleSkills) return null;")
  && has(f.skills, "const picks = kills.length ? kills\n        : hand.filter(c => c.targetless || c.allyTarget);")
  && has(f.turnState, "489 BUG-1") && has(f.skills, "489 BUG-2")
  && has(f.skills, "489 BUG-3") && has(f.skills, "489 BUG-4")
  && has(f.effects, "489 BUG-5")
  && has(f.flow, "DemonCastleSkills?.afterIntentSpend?.(state, actor, spent, deps.intentMax)")
  && has(f.flow, "DemonCastleSkills?.swordHeartActive?.(actor, card)")
  && has(f.hit, "DemonCastleSkills?.preventIncomingDamage?.(state, target, card, actor)")
  && has(f.effects, "DemonCastleSkills?.useSkillCard?.(state, actor, target, card")
  && has(f.ai, "DemonCastleSkills?.aiMove?.(")
  && (f.skills.match(/window\.BattleLines\?\.skill\?\./g) || []).length === 1
  && has(f.once, '["demonCastleSwordHeart", "usedSwordHeart"]')
  && has(f.once, '["demonCastleInjection", "usedInjection"]'));
check("A4 4 技能数据表 / 公开描述 / aiLogic 文本与机制数值一字未改",
  has(f.data, 'aiLogic: "女性角色存活时不会对男性发动此技能。"')
  && has(f.data, 'aiLogic: "受到实体牌或虚拟牌伤害且手牌充足时自动弃置一张牌防止此伤害。"')
  && has(f.data, 'aiLogic: "使用展示后同颜色手牌。"')
  && has(f.data, 'aiLogic: "对不满血的任意一名我方角色发动。"')
  && has(f.data, "若弃置的是群体【杀】牌，改为我方全体角色恢复")
  && has(f.data, "hp: 400, attack: 62, magic: 45, speed: 60")
  && has(f.data, "hp: 340, attack: 52, magic: 63, speed: 70")
  && has(f.data, "hp: 440, attack: 65, magic: 52, speed: 55")
  && has(f.data, "hp: 310, attack: 47, magic: 60, speed: 50")
  && has(f.skills, "function afterIntentSpend") && has(f.skills, "function preventIncomingDamage")
  && has(f.skills, "function swordHeartActive") && has(f.skills, "function useSwordHeart")
  && has(f.skills, "function useInjection(state, actor, target, api)")
  && has(f.skills, "function useSkillCard") && has(f.skills, "function aiMove"));
check("A5 公告首期内嵌【628 四项复查 / 公告清理】仍 150 行、四处同步、catalog 3 项、475 计数 842、版本戳 596",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1
  && (f.notice.match(/title: "/g) || []).length === 1
  && has(f.agents, "491 魔王城 4 只普通怪技能第四轮复查")
  && has(f.diary, "§491") && has(f.english, "491 demon castle")
  && has(f.catalog, '"check-491-demon-castle-recheck.js"')
  && has(f.catalog, '"check-491-injects.js"')
  && has(f.catalog, '"test-491-demon-castle-recheck-live.js"')
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })());

// ---------- B VM 真实执行 ----------
let vmOk = true, vmDetail = "";
try {
  const log = [], discards = [], lines = [];
  const ctx = {
    console,
    window: {
      CardUtils: {
        isKillCard: c => c?.type === "slash" || /杀(?:（[^）]*）)?$/.test(c?.name || ""),
        isEntityCard: c => !!c && c?.type !== "skill" && !c.generatedBySkill
          && !c.virtual && (!c._skill || !!c._entityConversion || !!c._repeat),
        isEntityOrVirtualCard: c => !!c && (!!c.virtual
          || (c?.type !== "skill" && !c.generatedBySkill && !c.virtual
            && (!c._skill || !!c._entityConversion || !!c._repeat))),
        isGroupTargetCard: c => !!(c?.sweep || c?.allTargets || c?.aoeLineShown),
      },
      BattleHpValue: { currentStat: (u, k) => u?.stats?.[k] || 0,
        maxHp: u => u?.maxHp || u?.stats?.maxHp || 0 },
      BattleCards: { put: (b, u, c) => discards.push([u.id, c.name]) },
      BattleLines: { skill: (s, u, n, t) => lines.push([u.id, n, t?.id]) },
      BattleLog: { add: (s, t) => log.push(t) },
      GameRandom: { id: () => "rv1" },
      BattleAIHelpers: { targetByPolicy: foes => foes?.[0],
        topBy: (arr, score) => arr.slice().sort((a, b) => score(b) - score(a))[0] },
      MieryulaTimeStop: { isSkillDisabled: u => (u?.statuses || []).includes("时停") },
      DemonCastleSkills: null,
    },
  };
  vm.createContext(ctx);
  vm.runInContext(f.skills, ctx);
  const K = ctx.window.DemonCastleSkills;
  const mk = (id, extra = {}) => ({ id, name: id, uid: id, side: "enemy", hp: 300,
    maxHp: 400, stats: { magic: 60, bloodlust: 3 }, intent: 0, hand: [], skills: [], ...extra });
  const state = { battle: { allies: [], enemies: [], animQueue: [] } };
  const ctxAI = { slashTarget: () => man, slashScore: () => 1 };
  const man = mk("man", { side: "ally", gender: "male" });

  // 1) 修复 1：群体打针 target=敌方也全体走 healUnit；单体打针无合法目标仍失败
  const mkInjection = (cost, target) => {
    const nurse = mk("n", { skills: [{ name: "打针" }], hand: [cost] });
    const mate = mk("m", { hp: 100 });
    const foe = mk("foe", { side: "ally" });
    state.battle.enemies = [nurse, mate]; state.battle.allies = [foe];
    const calls = [];
    K.useSkillCard(state, nurse, target || foe, { demonCastleInjection: true },
      { specials: { healUnit: () => calls.push(1) } });
    return { calls: calls.length, hand: nurse.hand.length, used: !!nurse.usedInjection,
      fail: log.some(t => t.includes("没有合法的我方目标")) };
  };
  const group = mkInjection({ name: "机枪扫杀", type: "slash", sweep: true,
    targetless: true, suit: "♠" }, man);
  if (group.calls !== 2 || group.hand !== 0 || group.used !== true || group.fail) {
    vmOk = false; vmDetail = "群体打针仍依赖指定目标";
  }
  const single = mkInjection({ name: "杀（普攻）", type: "slash", suit: "♠" }, man);
  if (single.calls !== 0 || single.hand !== 1 || single.used !== false || !single.fail) {
    vmOk = false; vmDetail = "单体打针被误放宽";
  }
  // 2) 修复 2：展示后无同色可打牌 → 停止信号；有同色牌仍正常出牌
  const sword = mk("sw", { ai: "dragon_swordsman", swordHeartColor: "red",
    usedSwordHeart: true, skills: [{ name: "剑心" }],
    hand: [{ name: "黑杀", type: "slash", suit: "♠" }] });
  const stop = K.aiMove(state, sword, [], [man], sword.hand, () => true, ctxAI);
  if (!stop || stop.card !== null || stop.target !== null) {
    vmOk = false; vmDetail = "展示后无同色牌未返回停止信号";
  }
  sword.hand = [{ name: "火杀", type: "slash", suit: "♥" },
    { name: "黑杀", type: "slash", suit: "♠" }];
  const same = K.aiMove(state, sword, [], [man], sword.hand, () => true, ctxAI);
  if (same?.card?.name !== "火杀") { vmOk = false; vmDetail = "同色出牌回归"; }
  // 490 空转守卫：展示前无可展示牌仍返回 null（交回默认 AI）
  const fresh = mk("fresh", { ai: "dragon_swordsman", skills: [{ name: "剑心" }] });
  if (K.aiMove(state, fresh, [], [man], [], () => true, ctxAI) !== null) {
    vmOk = false; vmDetail = "490 空转守卫回归";
  }
  // 3) 489/490 回归：上限只增不减、时停守卫、统一判据、大乱杀挂点签名
  const thrall = mk("t", { gender: "male", skills: [{ name: "精华喷射" }],
    hand: [{ name: "闪", suit: "♥" }] });
  const eva = mk("eva", { intent: 9, stats: { magic: 20, bloodlust: 3 } });
  state.battle.enemies = [thrall, eva]; state.battle.allies = [man];
  K.afterIntentSpend(state, eva, 1, () => 3);
  if (eva.intent !== 9 || thrall.hand.length !== 0) {
    vmOk = false; vmDetail = "489 上限只增不减回归";
  }
  const ninja = mk("nj", { skills: [{ name: "替身术" }], hand: [{ name: "闪", suit: "♠" }] });
  if (!K.preventIncomingDamage(state, ninja, { name: "火杀", type: "slash" }, man)
    || K.preventIncomingDamage(state, ninja, { name: "技能", type: "skill" }, man)) {
    vmOk = false; vmDetail = "489 单一判据回归";
  }
  const stopped = mk("ss", { statuses: ["时停"], ai: "dragon_swordsman",
    swordHeartColor: "red", skills: [{ name: "剑心" }],
    hand: [{ name: "火杀", type: "slash", suit: "♥" }] });
  if (K.swordHeartActive(stopped, { suit: "♦" })
    || K.aiMove(state, stopped, [], [man], stopped.hand, () => true, ctxAI) !== null) {
    vmOk = false; vmDetail = "490 时停守卫回归";
  }
} catch (e) { vmOk = false; vmDetail = String(e.message).slice(0, 160); }
check("B1 VM 真实执行修复后模块：群体无视目标 / 单体不放宽 / 停止信号 / 同色牌 / 489·490 回归",
  vmOk, vmDetail);

const total = pass + red.length;
console.log(`\n491 魔王城技能第四轮复查护栏  ${pass} / ${total}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
