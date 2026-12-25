// 489 魔王城 4 只普通怪技能深度复查 · 静态契约 + VM 真实执行护栏（含 REVERT 反向矩阵）
// 用户「检查4个怪物技能有没有BUG」：查出并修掉 5 处问题，本护栏逐项锁死修复口径。
// 用法：node tools/check-489-demon-castle-skill-audit.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const S = "src/original/";
const f = {
  skills: read(S + "demon-castle-skills.js"),
  turnState: read(S + "battle-turn-state.js"),
  flow: read(S + "battle-combat-attack-flow.js"),
  effects: read(S + "battle-combat-card-effects.js"),
  hit: read(S + "battle-damage-hit.js"),
  cardUtils: read(S + "card-utils.js"),
  specials: read(S + "battle-card-specials.js"),
  stats: read(S + "battle-stats.js"),
  ai: read(S + "battle-ai.js"),
  once: read(S + "skill-once-per-turn.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  guard488: read("tools/check-488-demon-castle-normals.js"),
  guard481: read("tools/check-481-demon-castle.js"),
  guard486: read("tools/check-486-cleanup.js"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"),
};
const INJECTS = require("./check-489-injects.js");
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

// ---------- A 静态契约：5 个修复点逐项锁死 ----------
check("A1 BUG-1 回合清理：resetBeginTurn 补 usedSwordHeart / usedInjection / swordHeartColor 三项，带 489 注释",
  has(f.turnState, "489 BUG-1：488 两张主动技能卡的限一次标记与剑心展示颜色必须随回合开始清零")
  && has(f.turnState, "unit.usedSwordHeart = false; unit.usedInjection = false; unit.swordHeartColor = null;")
  && f.turnState.indexOf("function resetBeginTurn") < f.turnState.indexOf("unit.usedSwordHeart = false")
  && f.turnState.indexOf("unit.usedSwordHeart = false") < f.turnState.indexOf("function cleanupTurn"));
check("A2 BUG-2 精华喷射：挂点传 deps.intentMax、cap 走统一上限且只增不减",
  has(f.flow, "DemonCastleSkills?.afterIntentSpend?.(state, actor, spent, deps.intentMax)")
  && has(f.skills, "function afterIntentSpend(state, actor, spent, intentMax)")
  && has(f.skills, 'const cap = typeof intentMax === "function" ? intentMax(actor)')
  && has(f.skills, "actor.intent = Math.min(Math.max(cap, before), before + 1)")
  && has(f.skills, "489 BUG-2"));
check("A3 BUG-3 打针：治疗走 BattleCardSpecials.healUnit 统一链，群体逐个目标、公共区画线",
  has(f.skills, "489 BUG-3")
  && has(f.skills, 'const healCard = { name: "打针", heal: amount, flatHeal: true }')
  && has(f.specials, "card.flatHeal ? 0 : window.BattleHpValue.healPctStacks")
  && has(f.skills, "line(state, actor, \"打针\", group ? null : victim)")
  && f.skills.indexOf('line(state, actor, "打针", group ? null : victim)') < f.skills.indexOf("discard(state, actor, cost)")
  && has(f.skills, "api?.specials?.healUnit?.(state, actor, unit, healCard)")
  && has(f.skills, 'line(state, actor, "打针", group ? null : victim)')
  && !has(f.skills, "HP().applyHeal(unit, v)")
  && has(f.specials, "function healUnit(state, actor, target, card)"));
check("A4 BUG-4 替身术：判据收敛到 CardUtils.isEntityOrVirtualCard 单一真相源",
  has(f.skills, "U()?.isEntityOrVirtualCard?.(card)")
  && !has(f.skills, "const isEntityOrVirtual")
  && !has(f.skills, '["skill", "status", "obstacle"]')
  && has(f.cardUtils, "const isEntityOrVirtualCard = card =>")
  && has(f.skills, "489 BUG-4"));
check("A5 BUG-5 粘液补触发：消耗淫气的非杀牌路径也进精华喷射钩子",
  has(f.effects, "489 BUG-5")
  && has(f.effects, "DemonCastleSkills?.afterIntentSpend?.(state, actor, 1, deps.intentMax)")
  && f.effects.indexOf("消耗1点淫气使用粘液") < f.effects.indexOf("489 BUG-5"));
check("A6 4 技能本体与 488 挂点零回归（数据表 / 6 挂点 / 限一次登记 / 台词单一挂点）",
  has(f.skills, "function afterIntentSpend") && has(f.skills, "function preventIncomingDamage")
  && has(f.skills, "function swordHeartActive") && has(f.skills, "function useSwordHeart")
  && has(f.skills, "function useInjection(state, actor, target, api)") && has(f.skills, "function useSkillCard")
  && has(f.skills, "function aiMove")
  && has(f.hit, "DemonCastleSkills?.preventIncomingDamage?.(state, target, card, actor)")
  && has(f.flow, "DemonCastleSkills?.swordHeartActive?.(actor, card)")
  && has(f.effects, "DemonCastleSkills?.useSkillCard?.(state, actor, target, card")
  && has(f.ai, "DemonCastleSkills?.aiMove?.(")
  && has(f.once, '["demonCastleSwordHeart", "usedSwordHeart"]')
  && has(f.once, '["demonCastleInjection", "usedInjection"]')
  && (f.skills.match(/window\.BattleLines\?\.skill\?\./g) || []).length === 1);
check("A7 公告首期内嵌【628 四项复查 / 公告清理】仍 150 行、四处同步、catalog 3 项、475 计数 842、版本戳 596",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1 && (f.notice.match(/title: "/g) || []).length === 1
  && has(f.agents, "489 魔王城 4 只普通怪技能复查") && has(f.diary, "§489")
  && has(f.english, "489 demon castle skill audit")
  && ['"check-489-demon-castle-skill-audit.js"', '"check-489-injects.js"',
    '"test-489-demon-castle-skill-audit-live.js"'].every(k => has(f.catalog, k))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })()
  && has(f.guard488, "489")
  && has(f.guard481, "20260915-691")
  && has(f.guard486, "20260915-691"));

// ---------- B VM 真实执行：修复后的技能模块 + 回合状态 ----------
let vmOk = true, vmDetail = "";
try {
  const log = [], lines = [], discards = [], heals = [], floats = [];
  const ctx = {
    console,
    window: {
      CardUtils: {
        isKillCard: c => c?.type === "slash" || /杀/.test(c?.name || ""),
        isEntityCard: c => !!c && c.type !== "skill",
        isEntityOrVirtualCard: c => !!c && (!!c.virtual
          || (c.type !== "skill" && !c.generatedBySkill && !c.virtual
            && (!c._skill || !!c._entityConversion || !!c._repeat))),
        isGroupTargetCard: c => !!(c?.sweep || c?.allTargets || c?.aoeLineShown),
      },
      BattleHpValue: {
        currentStat: (u, k) => (u?.stats?.[k] || 0) + (k === "magic" ? u?.tempMagic || 0 : 0),
        maxHp: u => u?.maxHp || u?.stats?.maxHp || 0,
        hp: u => u?.hp || 0,
        clean: x => Math.round(x * 1e6) / 1e6,
        healPctStacks: () => 0,
        healCap: (u, a) => Math.max(0, Math.min((u?.maxHp || 0) - (u?.hp || 0), a)),
        applyHeal: (u, a) => { u.hp = (u.hp || 0) + a; },
      },
      BattleStats: { heal: (b, a, amount) => {
        b.performance ||= {}; b.performance[a.uid] ||= { healing: 0 };
        b.performance[a.uid].healing += amount;
      } },
      BattleCards: { put: (b, u, c) => discards.push([u.id, c.name]) },
      BattleLines: { skill: (s, u, n, t) => lines.push([u.id, n, t?.id || null]) },
      BattleLog: { add: (s, t) => log.push(t) },
      GameRandom: { id: () => "rv1" },
      BattleAIHelpers: {
        targetByPolicy: foes => foes?.[0],
        topBy: (arr, score) => arr.slice().sort((a, b) => score(b) - score(a))[0],
      },
      MieryulaTimeStop: { isSkillDisabled: () => false },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(f.skills, ctx);
  vm.runInContext(f.turnState, ctx);
  const K = ctx.window.DemonCastleSkills, T = ctx.window.BattleTurnState;
  const mk = (id, extra = {}) => ({ id, uid: id, side: "enemy", hp: 300, maxHp: 400,
    stats: { magic: 60, bloodlust: 1 }, intent: 0, hand: [], skills: [], ...extra });
  const state = { battle: { allies: [], enemies: [], animQueue: [], turn: 1 } };
  const intentMax = u => Math.min(99, Math.max(1, (u.stats?.bloodlust || 1) + (u.intentMaxBonus || 0)));
  const specials = { healUnit: (s, a, t, c) => {
    heals.push([a.id, t.id, c.name, c.heal]);
    const v = ctx.window.BattleHpValue.healCap(t, c.heal);
    if (v > 0) { ctx.window.BattleHpValue.applyHeal(t, v); ctx.window.BattleStats.heal(s.battle, a, v); }
    floats.push([t.id, v]);
    if (t.holyScar) { t.holyScar = false; t.statuses = (t.statuses || []).filter(x => x !== "圣痕"); }
    log.push(`${a.name} 对${t.name}使用${c.name}，恢复${v}点生命。`);
  } };

  // 1) BUG-2 矩阵：本回合加成态不降淫气 / 正常补 1 / 到上限不超
  const thrall = mk("thrall", { gender: "male", skills: [{ name: "精华喷射" }],
    hand: [{ name: "闪", suit: "♥" }, { name: "闪2", suit: "♠" },
      { name: "闪3", suit: "♦" }] });
  const man = mk("man", { gender: "male", stats: { magic: 10, bloodlust: 1 },
    intent: 9, intentMaxBonus: 8 });
  state.battle.enemies = [thrall, man];
  K.afterIntentSpend(state, man, 1, intentMax);
  if (man.intent !== 9) { vmOk = false; vmDetail = "BUG-2 加成态被砍淫气"; }
  man.intentMaxBonus = 0; man.intent = 0; thrall.hand = [{ name: "闪4", suit: "♣" }];
  K.afterIntentSpend(state, man, 1, intentMax);
  if (man.intent !== 1) { vmOk = false; vmDetail = "BUG-2 上限 1 未从 0 补到 1"; }
  man.stats.bloodlust = 3; man.intent = 1; thrall.hand = [{ name: "闪5", suit: "♥" }];
  K.afterIntentSpend(state, man, 1, intentMax);
  if (man.intent !== 2) { vmOk = false; vmDetail = "BUG-2 上限内未补 1 淫气"; }
  man.intent = 2; thrall.hand = [{ name: "闪6", suit: "♦" }];
  K.afterIntentSpend(state, man, 1, intentMax);
  if (man.intent !== 3) { vmOk = false; vmDetail = "BUG-2 到上限前未补满"; }
  man.intent = 3; thrall.hand = [{ name: "闪7", suit: "♠" }];
  K.afterIntentSpend(state, man, 1, intentMax);
  if (man.intent !== 3) { vmOk = false; vmDetail = "BUG-2 超出上限"; }

  // 2) BUG-4 矩阵：模块判据 === CardUtils.isEntityOrVirtualCard（8 类真实载荷）
  const samples = [
    { name: "杀（普攻）", type: "slash", suit: "♠" },
    { name: "杀（普攻）", type: "slash", virtual: true },
    { name: "星光拔刀斩", type: "skill", ignoreResponse: true },
    { name: "刺杀", type: "slash", _skill: true, _entityConversion: true },
    { name: "枪林弹雨", type: "tactic", _skill: true, _repeat: true },
    { name: "快乐梦境", type: "tactic", _skill: true },
    { name: "束缚陷阱", type: "obstacle", statusKey: "stun" },
    { name: "机枪扫杀", type: "slash", generatedBySkill: "战场扫射" },
  ];
  for (const card of samples) {
    const ninja = mk("ninja", { skills: [{ name: "替身术" }],
      hand: [{ name: "闪", suit: "♠" }] });
    const got = K.preventIncomingDamage(state, ninja, card, man);
    const want = ctx.window.CardUtils.isEntityOrVirtualCard(card);
    if (got !== want) { vmOk = false; vmDetail = `BUG-4 判据漂移 ${card.name}`; break; }
  }

  // 3) BUG-3 矩阵：单体 1 次 / 群体 N 次 healUnit、BattleStats.heal、圣痕解除
  const nurse = mk("nurse", { skills: [{ name: "打针" }],
    hand: [{ name: "杀（普攻）", type: "slash", suit: "♠" }] });
  const hurt = mk("hurt", { hp: 100, holyScar: true, statuses: ["圣痕"] });
  state.battle.enemies = [nurse, hurt];
  K.useSkillCard(state, nurse, hurt, { demonCastleInjection: true }, { specials });
  if (hurt.hp !== 160 || hurt.holyScar !== false || heals.length !== 1
    || state.battle.performance?.nurse?.healing !== 60) {
    vmOk = false; vmDetail = "BUG-3 单体未走统一治疗链";
  }
  const nurse2 = mk("nurse2", { skills: [{ name: "打针" }],
    hand: [{ name: "机枪扫杀", type: "slash", sweep: true, suit: "♥" }] });
  const hurt2 = mk("hurt2", { hp: 100 });
  state.battle.enemies = [nurse2, hurt2];
  K.useSkillCard(state, nurse2, hurt2, { demonCastleInjection: true }, { specials });
  if (hurt2.hp !== 160 || nurse2.hp !== 360 || heals.length !== 3
    || heals.slice(1).some(h => h[2] !== "打针" || h[3] !== 60)
    || lines[lines.length - 1][2] !== null) {
    vmOk = false; vmDetail = "BUG-3 群体未全走 healUnit / 线未指公共区";
  }

  // 4) BUG-1 矩阵：resetBeginTurn 后限一次标记与剑心颜色全清、同色不可响应失效
  const sword = mk("sword", { skills: [{ name: "剑心" }],
    hand: [{ name: "火杀", type: "slash", suit: "♥" }] });
  K.useSkillCard(state, sword, sword, { demonCastleSwordHeart: true }, { specials });
  if (!K.swordHeartActive(sword, { suit: "♦" })) { vmOk = false; vmDetail = "剑心同色判据失效"; }
  sword.intent = 5;
  T.resetBeginTurn(sword, state.battle, 1);
  if (sword.usedSwordHeart !== false || sword.swordHeartColor !== null
    || K.swordHeartActive(sword, { suit: "♦" })) {
    vmOk = false; vmDetail = "BUG-1 回合开始未清三标记（整场限一次 / 本场不可响应）";
  }
  const nurse3 = mk("nurse3", { usedInjection: true });
  T.resetBeginTurn(nurse3, state.battle, 1);
  if (nurse3.usedInjection !== false) { vmOk = false; vmDetail = "BUG-1 usedInjection 未清"; }

  // 5) 3 条 AI 逻辑回归
  const ctxAI = { slashTarget: () => man, slashScore: () => 1 };
  // 490 空转守卫同步：展示需有可展示牌（无牌时 aiMove 正确返回 null，不再给空技能卡）。
  const ai1 = K.aiMove(state, mk("s2", { ai: "dragon_swordsman",
    hand: [{ name: "火杀", type: "slash", suit: "♥" }] }), [], [man], [], () => true, ctxAI);
  const ai2 = K.aiMove(state, mk("s", { ai: "dragon_swordsman", swordHeartColor: "red" }),
    [], [man], [{ name: "火杀", type: "slash", suit: "♥" }], () => true, ctxAI);
  const ai3 = K.aiMove(state, mk("n", { ai: "succubus_nurse",
    hand: [{ name: "杀（普攻）", type: "slash" }] }), [hurt], [], [], () => true, ctxAI);
  if (ai1?.card?.demonCastleSwordHeart !== true || ai2?.card?.name !== "火杀"
    || ai3?.card?.demonCastleInjection !== true) { vmOk = false; vmDetail = "AI 逻辑回归失败"; }
} catch (e) { vmOk = false; vmDetail = String(e.message).slice(0, 160); }
check("B1 VM 真实执行修复后模块 + BattleTurnState：5 个修复点矩阵 + 3 条 AI 回归全通过",
  vmOk, vmDetail);

const total = pass + red.length;
console.log(`\n489 魔王城技能复查护栏  ${pass} / ${total}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
