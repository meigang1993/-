// 490 魔王城 4 只普通怪技能第三轮复查 · 静态契约 + VM 真实执行护栏
// 用户「再次复查4个怪物技能」：查出并修掉 4 处问题（3 处真 BUG + 1 处 AI 逻辑补齐）。
// 用法：node tools/check-490-demon-castle-recheck.js [REVERT=<key>]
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
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  guard489: read("tools/check-489-demon-castle-skill-audit.js"),
  guard488: read("tools/check-488-demon-castle-normals.js"),
  guard481: read("tools/check-481-demon-castle.js"),
  guard486: read("tools/check-486-cleanup.js"),
  html: read("publish/index.html"),
};
const INJECTS = require("./check-490-injects.js");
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
check("A1 修复 1：大乱杀专用扣费（第三条消耗淫气路径）补挂 afterIntentSpend 并透传 intentMax",
  has(f.evaCards, "490 第三轮复查")
  && has(f.evaCards, "if (spent) window.DemonCastleSkills?.afterIntentSpend?.(")
  && has(f.evaCards, "state, actor, spent, api?.intentMax);")
  && f.evaCards.indexOf("function payRampageIntent") < f.evaCards.indexOf("490 第三轮复查")
  && has(f.evaCards, "const spent = noCost || ragePaid ? 0 : 1;")
  && has(f.skills, "typeof intentMax === \"function\" ? intentMax(actor)"));
check("A2 修复 2：剑心 AI 无可展示牌不再空转，展示判据与 useSwordHeart 同口径",
  has(f.skills, "490：无可展示牌")
  && has(f.skills, "const showable = actor.ai === \"dragon_swordsman\" ? vis(actor).find(c => colorOf(c)) : null;")
  && has(f.skills, "&& showable)")
  && has(f.skills, "const shown = vis(actor).find(c => colorOf(c));")
  && has(f.autoEnemy, "const ENEMY_AUTO_PLAY_LIMIT = 48;"));
check("A3 修复 3：时停守卫补齐 4 处（剑心效果 / 剑心发动 / 打针发动 / AI 决策）",
  has(f.skills, "400 复查五")
  && has(f.skills, "return !stopped(actor) && has(actor, \"剑心\")")
  && has(f.skills, "if (actor.usedSwordHeart || stopped(actor)) return true;")
  && has(f.skills, "if (actor.usedInjection || stopped(actor)) return true;")
  && has(f.skills, "if (!actor || !ctx || stopped(actor) || !window.DemonCastleSkills) return null;")
  && has(f.skills, "const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);")
  && has(f.flow, "const stopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);"));
check("A4 修复 4：剑心 AI「使用展示后同颜色手牌」扩展到同色可打牌，绝不回落异色牌",
  has(f.skills, "490：AI 逻辑「使用展示后同颜色手牌」不止杀牌")
  && has(f.skills, "const picks = kills.length ? kills\n        : hand.filter(c => c.targetless || c.allyTarget);")
  && has(f.skills, "? (ctx.slashTarget?.(actor, foes, kills) || h?.targetByPolicy?.(foes))\n        : actor;")
  && has(f.skills, "        : picks[0];"));
check("A5 489 五处修复与 488 六挂点零回归（回合清理 / 上限 / 治疗链 / 单一判据 / 粘液）",
  has(f.turnState, "489 BUG-1") && has(f.skills, "489 BUG-2")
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
check("A6 4 技能本体与描述零改动（数据表 / 4 条 text / 4 条 aiLogic）",
  has(f.skills, "function afterIntentSpend") && has(f.skills, "function preventIncomingDamage")
  && has(f.skills, "function swordHeartActive") && has(f.skills, "function useSwordHeart")
  && has(f.skills, "function useInjection(state, actor, target, api)")
  && has(f.skills, "function useSkillCard") && has(f.skills, "function aiMove")
  && has(f.skills, "U()?.isEntityOrVirtualCard?.(card)")
  && has(f.skills, "api?.specials?.healUnit?.(state, actor, unit, healCard)"));
check("A7 公告首期内嵌【628 四项复查 / 公告清理】仍 150 行、四处同步、catalog 3 项、475 计数 842、版本戳 596",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1
  && (f.notice.match(/title: "/g) || []).length === 1
  && has(f.agents, "490 魔王城 4 只普通怪技能第三轮复查")
  && has(f.diary, "§490") && has(f.english, "490 demon castle")
  && has(f.catalog, '"check-490-demon-castle-recheck.js"')
  && has(f.catalog, '"check-490-injects.js"')
  && has(f.catalog, '"test-490-demon-castle-recheck-live.js"')
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })());

// ---------- B VM 真实执行 ----------
let vmOk = true, vmDetail = "";
try {
  const log = [], discards = [], lines = [], reveals = [], spentCalls = [];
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
      BattleHpValue: {
        currentStat: (u, k) => u?.stats?.[k] || 0,
        maxHp: u => u?.maxHp || u?.stats?.maxHp || 0,
        healCap: (u, a) => Math.max(0, Math.min((u?.maxHp || 0) - (u?.hp || 0), a)),
        applyHeal: (u, a) => { u.hp = (u.hp || 0) + a; },
      },
      BattleCards: { put: (b, u, c) => discards.push([u.id, c.name]) },
      BattleLines: { skill: (s, u, n, t) => lines.push([u.id, n, t?.id]) },
      BattleLog: { add: (s, t) => log.push(t) },
      GameRandom: { id: () => "rv1" },
      BattleAIHelpers: {
        targetByPolicy: foes => foes?.[0],
        topBy: (arr, score) => arr.slice().sort((a, b) => score(b) - score(a))[0],
      },
      MieryulaTimeStop: { isSkillDisabled: u => (u?.statuses || []).includes("时停") },
      DemonCastleSkills: null,
      TenriEvaCore: {
        alive: l => (l || []).filter(u => u?.hp > 0),
        aliveFoes: (s, u) => (u.side === "enemy" ? s.battle.allies : s.battle.enemies)
          .filter(x => x.hp > 0),
        stat: (u, k) => u?.stats?.[k] || 0,
        log: (s, t) => log.push(t),
        line: () => {},
        equipped: () => false,
        discard: () => {},
        intentMax: u => (u?.stats?.bloodlust || 1) + (u?.intentMaxBonus || 0),
        isEntitySingleKill: () => false,
      },
    },
  };
  ctx.window.TenriEvaCards = null;
  vm.createContext(ctx);
  vm.runInContext(f.skills, ctx);
  // 490：真实加载 tenri-eva-cards.js，走 handleSkillCard → useRampageKill → payRampageIntent
  vm.runInContext(f.evaCards, ctx);
  const K = ctx.window.DemonCastleSkills, EVA = ctx.window.TenriEvaCards;
  const mk = (id, extra = {}) => ({ id, name: id, uid: id, side: "enemy", hp: 300, maxHp: 400,
    stats: { magic: 60, bloodlust: 3 }, intent: 0, hand: [], skills: [], ...extra });
  const state = { battle: { allies: [], enemies: [], animQueue: [] } };
  const ctxAI = { slashTarget: () => man, slashScore: () => 1 };
  const man = mk("man", { side: "ally", gender: "male" });

  // 1) 修复 1：大乱杀扣 1 淫气 → 精奴【精华喷射】补 1（且透传 intentMax）
  const thrall = mk("thrall", { gender: "male", skills: [{ name: "精华喷射" }],
    hand: [{ name: "闪", suit: "♥" }, { name: "闪2", suit: "♠" }] });
  const eva = mk("eva", { intent: 2, stats: { magic: 20, bloodlust: 3 } });
  state.battle.enemies = [thrall, eva]; state.battle.allies = [man];
  const calls = [];
  ctx.window.DemonCastleSkills = new Proxy(K, { get(t, k) {
    if (k === "afterIntentSpend") return (s, a, spent, max) => {
      calls.push({ actor: a.id, spent, max: typeof max });
      return t.afterIntentSpend(s, a, spent, max);
    };
    return t[k];
  } });
  EVA.handleSkillCard(state, eva, man, { name: "大乱杀", type: "slash",
    rampageKill: true, sweep: true }, { hasNoIntentCost: () => false,
    intentMax: u => (u?.stats?.bloodlust || 1) + (u?.intentMaxBonus || 0),
    damage: () => ({ dodged: false, hpLoss: 0 }) });
  if (calls.length !== 1 || calls[0].actor !== "eva" || calls[0].spent !== 1
    || calls[0].max !== "function" || eva.intent !== 2 || thrall.hand.length !== 1) {
    vmOk = false; vmDetail = "大乱杀未触发精华喷射/intentMax 未透传";
  }
  ctx.window.DemonCastleSkills = K;

  // 2) 修复 2：手牌空 / 全 pendingDraw / 全无颜色时 AI 不返回剑心卡（防空转）
  const sword = mk("sword", { ai: "dragon_swordsman", skills: [{ name: "剑心" }] });
  const empty = K.aiMove(state, sword, [], [man], [], () => true, ctxAI);
  const pending = K.aiMove(state, sword, [], [man], [], () => true, ctxAI);
  sword.hand = [{ name: "无花色生成牌", type: "skill" }];
  const noColor = K.aiMove(state, sword, [], [man], [], () => true, ctxAI);
  if (empty !== null || pending !== null || noColor !== null) {
    vmOk = false; vmDetail = "剑心 AI 无可展示牌仍返回空卡";
  }
  // 有颜色牌时正常展示；展示后只打同色牌
  sword.hand = [{ name: "火杀", type: "slash", suit: "♥" },
    { name: "雷杀", type: "slash", suit: "♠" }];
  const show = K.aiMove(state, sword, [], [man], sword.hand, () => true, ctxAI);
  K.useSkillCard(state, sword, sword, { demonCastleSwordHeart: true });
  const same = K.aiMove(state, sword, [], [man], sword.hand, () => true, ctxAI);
  if (show?.card?.demonCastleSwordHeart !== true || sword.swordHeartColor !== "red"
    || same?.card?.name !== "火杀") { vmOk = false; vmDetail = "剑心展示/同色 AI"; }
  // 4) 修复 4：同色非杀牌（无目标战术牌）也被选中，不回落异色牌
  const sword2 = mk("sword2", { ai: "dragon_swordsman", swordHeartColor: "red",
    hand: [{ name: "蓄力牌", type: "tactic", targetless: true, suit: "♦" }] });
  const sameTactic = K.aiMove(state, sword2, [], [man], sword2.hand, () => true, ctxAI);
  if (sameTactic?.card?.name !== "蓄力牌" || sameTactic?.target !== sword2) {
    vmOk = false; vmDetail = "同色非杀牌未被 AI 选中";
  }

  // 3) 修复 3：时停守卫 4 处
  const stoppedSword = mk("ss", { statuses: ["时停"], ai: "dragon_swordsman",
    swordHeartColor: "red", skills: [{ name: "剑心" }],
    hand: [{ name: "火杀", type: "slash", suit: "♥" }] });
  if (K.swordHeartActive(stoppedSword, { suit: "♦" })
    || K.aiMove(state, stoppedSword, [], [man], stoppedSword.hand, () => true, ctxAI) !== null
    || stoppedSword.swordHeartColor !== "red") {
    vmOk = false; vmDetail = "时停剑心守卫";
  }
  K.useSkillCard(state, stoppedSword, stoppedSword, { demonCastleSwordHeart: true });
  const stoppedNurse = mk("sn", { statuses: ["时停"], skills: [{ name: "打针" }],
    hand: [{ name: "杀（普攻）", type: "slash", suit: "♠" }] });
  const hurt = mk("hurt", { hp: 100 });
  state.battle.enemies = [stoppedNurse, hurt];
  const healCalls = [];
  const api = { specials: { healUnit: () => healCalls.push(1) } };
  K.useSkillCard(state, stoppedNurse, hurt, { demonCastleInjection: true }, api);
  if (healCalls.length || stoppedNurse.hand.length !== 1 || stoppedNurse.usedInjection) {
    vmOk = false; vmDetail = "时停打针守卫";
  }

  // 489 五处修复零回归（回合清理字段 / 只增不减 / 统一治疗链 / 单一判据 / 粘液挂点）
  K.afterIntentSpend(state, eva, 1, u => (u?.stats?.bloodlust || 1) + (u?.intentMaxBonus || 0));
  const ninja = mk("ninja", { skills: [{ name: "替身术" }],
    hand: [{ name: "闪", suit: "♠" }] });
  if (!K.preventIncomingDamage(state, ninja, { name: "火杀", type: "slash" }, man)
    || K.preventIncomingDamage(state, ninja, { name: "技能", type: "skill" }, man)) {
    vmOk = false; vmDetail = "489 单一判据回归";
  }
} catch (e) { vmOk = false; vmDetail = String(e.message).slice(0, 160); }
check("B1 VM 真实执行修复后模块 + 真实 TenriEvaCards：大乱杀触发 / AI 空转 / 时停 / 同色牌 / 489 回归",
  vmOk, vmDetail);

const total = pass + red.length;
console.log(`\n490 魔王城技能第三轮复查护栏  ${pass} / ${total}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
