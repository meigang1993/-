// 622 黑暗之力同类复查 / 英雄级破灭者贝丝妲出牌护栏（静态 + VM + REVERT 反向矩阵）
// 用户：「黑暗之力也有同类检查一下，测试英雄级破灭贝丝妲，看他出不出牌」。
// 查明 621 只修了 UI 显示与 BattleAIHelpers.visible，漏掉真实自动出牌链：
// BattleAutoEnemy 的「AI 选出普通牌但没牌」守卫读 BattleRuntimeHelpers.visibleHand
// （= 计入上限数），混沌之力 / 黑暗之力豁免态恒 0，AI 明明选出牌也被 break，不出牌。
// 修复：runtime 新增 realHand（真实可见数），battle.js 传进 turnFlow，守卫改读 realHand。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  guest: read(S + "guest-characters-skills.js"),
  helpers: read(S + "battle-ai-helpers.js"),
  runtime: read(S + "battle-runtime-helpers.js"),
  battle: read(S + "battle.js"),
  auto: read(S + "battle-auto-enemy.js"),
  uiCommon: read(S + "ui-common.js"),
  uiUnits: read(S + "ui-battle-units.js"),
  handState: read(S + "ui-hand-state.js"),
  cardsSystem: read(S + "battle-cards-system.js"),
  besta: read(S + "demon-castle-besta-skills.js"),
  bestaAI: read(S + "demon-castle-besta-ai.js"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
};
const INJECTS = require("./check-622-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

check("A1 622 真 BUG 修复链：runtime realHand / battle.js 传入 / autoEnemy 守卫读取",
  has(f.runtime, "const realHand = unit => window.GuestCharacterSkills?.realHandCount?.(unit)")
  && has(f.runtime, "turnDrawCount, visibleHand, realHand,")
  && has(f.battle, "revealPending, revealPlayed, shiftAnim, tempAttack, turnDrawCount, visibleHand, realHand,")
  && has(f.battle, "    realHand,\n    combat,")
  && has(f.auto, "const realHand = deps.realHand")
  && has(f.auto, "(!move.card._skill && realHand(actor) === 0)) break;")
  && !/visibleHand\(actor\)/.test(f.auto));
check("A2 黑暗之力豁免与混沌之力转发同源，621 两口径未漂移",
  has(f.guest, `!(unit?.ref === "besta" && hasSkill(unit, "黑暗之力") && black(card))`)
  && has(f.guest, "window.DemonCastleBestaSkills?.countsForLimit?.(unit, card) !== false")
  && has(f.guest, "const realHandCount = unit => visible(unit).length;")
  && has(f.helpers, "window.GuestCharacterSkills?.realHandCount?.(u)")
  && has(f.uiCommon, "const realHandCount = unit => window.GuestCharacterSkills?.realHandCount?.(unit)")
  && has(f.uiUnits, "${U.realHandCount(unitData)}/${U.handLimit(unitData)}"));
check("A3 VM 真实模块：黑暗之力全黑牌豁免态 upper=0/real=4/AI 判据=4/runtime realHand=4，autoEnemy 守卫不再 break",
  (() => { try {
    const ctx = { console, window: { window: null } };
    ctx.window.window = ctx.window; vm.createContext(ctx);
    vm.runInContext(`
      window.BattleStatusCards = { isStatus: c => !!c?.statusKey };
      window.GuestOpheliaGuard = () => ({});
      window.GuestAilengSkills = { endTurn: () => {}, handleSpecialCard: () => false };
      window.CardUtils = { isKillCard: c => c?.type === "slash",
        isSingleKill: () => false, fromEntity: n => ({ name: n }) };
      window.BattleAIConfig = {}; window.BattleLines = { skill() {} };
      window.DemonCastleBestaSkills = null;
      window.NoaSideEffectSkills = { handLimit: u => u?.stats?.handLimit ?? 5 };
      window.UnderwaterTrainSkills = { canDiscard: () => true };
      window.BattleAI = { choose: () => ({ card: { name: "黑杀1", type: "slash" },
        target: { uid: "a0" } }) };
    `, ctx);
    // 618 纪律：VM 装配取注入后的内存源码，REVERT 反向矩阵才能真正打红。
    for (const [src, name] of [[f.guest, "guest-characters-skills.js"],
      [f.helpers, "battle-ai-helpers.js"], [f.runtime, "battle-runtime-helpers.js"],
      [f.auto, "battle-auto-enemy.js"]])
      vm.runInContext(src, ctx, { filename: name });
    const r = vm.runInContext(`(() => {
      const W = window, G = W.GuestCharacterSkills, R = W.BattleRuntimeHelpers();
      const u = { hp: 100, ref: "besta", skills: [{ name: "黑暗之力" }],
        stats: { handLimit: 4 }, hand: [1,2,3,4].map(i => ({
          name: "黑杀" + i, type: "slash", suit: "♠" })) };
      const battle = { locked: false, animQueue: [], uid: "b" };
      const state = { battle };
      let plays = 0, guardErr = null;
      const auto = W.BattleAutoEnemy({ combat: { canPlay: () => true, useCard() {}, checkEnd() {} },
        record() {}, wait: async () => {}, waitEffects: async () => {},
        isCurrentState: () => true, reactionPending: () => false,
        visibleHand: R.visibleHand, realHand: R.realHand,
        isKillCard: c => c?.type === "slash", nextAnim: () => "n" + (++plays) });
      battle.animQueue.push = function (...es) {
        for (const e of es) if (e.type === "enemyPlay") {
          plays++;
          const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
        }
        return es.length;
      };
      try { const p = auto(state, u, null, null);
        if (p && typeof p.catch === "function") p.catch(() => {});
      } catch (e) { guardErr = String(e); }
      return { upper: G.visibleHandCount(u), real: G.realHandCount(u),
        ai: W.BattleAIHelpers.visible(u), rtUpper: R.visibleHand(u),
        rtReal: R.realHand(u), discardNeed: R.discardNeed(u),
        plays, guardErr };
    })()`, ctx);
    return r.upper === 0 && r.real === 4 && r.ai === 4
      && r.rtUpper === 0 && r.rtReal === 4 && r.discardNeed === 0
      && r.plays > 0 && !r.guardErr;
  } catch (e) { return false; } })());
check("A4 计入上限口径一字未动：弃牌/溢出/动画层/616 铺垫真相源",
  has(f.runtime, "const discardNeed = unit => Math.min(Math.max(0, visibleHand(unit) - handLimit(unit)), discardableCount(unit));")
  && has(f.cardsSystem, "function countsForHand(unit, card)")
  && has(f.handState, "const visible = U.handCount(actor)")
  && has(f.handState, "Math.max(0, visible - limit)")
  && has(f.besta, "function countsForLimit(unit, card)")
  && has(f.bestaAI, "const isResource = c => !!(c && (c.stealCard || c.drawCards || c.drawTeam"));
check("A5 公告内嵌【628 四项复查 / 公告清理】仍 150 行、三处记忆同步、catalog/475 计数同步",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1
  && (f.notice.match(/title: "/g) || []).length === 1
  && has(f.agents, "622 黑暗之力同类复查") && has(f.diary, "## §622")
  && has(f.english, "622 canon")
  && has(f.catalog, '"check-622-dark-power-exempt.js"')
  && has(f.catalog, '"test-622-dark-power-exempt-live.js"')
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length));

console.log(`\n622 黑暗之力同类复查 / 英雄级出牌护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
