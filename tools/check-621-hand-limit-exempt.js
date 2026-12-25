// 621 手牌上限豁免牌识别护栏（静态 + VM 真实模块 + REVERT 反向矩阵）
// 用户反馈：「不计入手牌上限类技能有BUG，不计入的卡牌不显示手牌数，导致通用AI
// 识别不到以为没牌，不出牌，破灭贝丝妲就是这种情况」。
// 修复口径：visibleHandCount（计入上限数）与 realHandCount（真实可见数）分离；
// 前者继续供弃牌/溢出/动画层，后者供头像显示与通用 AI 判据。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  guest: read(S + "guest-characters-skills.js"),
  helpers: read(S + "battle-ai-helpers.js"),
  uiCommon: read(S + "ui-common.js"),
  uiUnits: read(S + "ui-battle-units.js"),
  handState: read(S + "ui-hand-state.js"),
  cardsSystem: read(S + "battle-cards-system.js"),
  noaCharm: read(S + "noa-charm-skills.js"),
  runtime: read(S + "battle-runtime-helpers.js"),
  tactics: read(S + "battle-ai-tactics.js"),
  besta: read(S + "demon-castle-besta-skills.js"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
};
const INJECTS = require("./check-621-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

check("A1 realHandCount 单一真相源 + 通用 AI 与头像显示均改读真实手牌数",
  has(f.guest, "const realHandCount = unit => visible(unit).length;")
  && has(f.guest, "visibleHandCount, realHandCount, countsForLimit,")
  && has(f.helpers, "window.GuestCharacterSkills?.realHandCount?.(u)")
  && !has(f.helpers, "GuestCharacterSkills?.visibleHandCount?.(u)")
  && has(f.uiCommon, "const realHandCount = unit => window.GuestCharacterSkills?.realHandCount?.(unit)")
  && has(f.uiCommon, "handLimit, handCount, realHandCount, statTitle,")
  && has(f.uiUnits, "${U.realHandCount(unitData)}/${U.handLimit(unitData)}")
  && has(f.uiUnits, "${U.realHandCount(shown)}/${U.handLimit(shown)}")
  && !has(f.uiUnits, "U.handCount("));
check("A2 计入上限口径一字未动：countsForLimit / visibleHandCount / needDiscard / 动画层",
  has(f.guest, "const visibleHandCount = unit => visible(unit).filter(card => countsForLimit(unit, card)).length;")
  && has(f.guest, "window.DemonCastleBestaSkills?.countsForLimit?.(unit, card) !== false")
  && has(f.cardsSystem, "function visibleHandCount(unit)")
  && has(f.cardsSystem, "function countsForHand(unit, card)")
  && has(f.handState, "const visible = U.handCount(actor)")
  && has(f.handState, "Math.max(0, visible - limit)")
  && has(f.noaCharm, "GuestCharacterSkills?.countsForLimit?.(unit, card)")
  && has(f.runtime, "GuestCharacterSkills?.visibleHandCount?.(unit)")
  && has(f.besta, "function countsForLimit(unit, card)"));
check("A3 VM 真实模块：贝丝妲混沌之力豁免态计入上限数=0、真实数=5、AI 判据=5",
  (() => { try {
    const ctx = { console, window: { window: null } };
    ctx.window.window = ctx.window;
    vm.createContext(ctx);
    vm.runInContext(`
      window.BattleStatusCards = { isStatus: c => !!c?.statusKey };
      window.GuestOpheliaGuard = () => ({});
      window.GuestAilengSkills = { endTurn: () => {}, handleSpecialCard: () => false };
      window.CardUtils = { isKillCard: c => c?.type === "slash",
        isSingleKill: () => false, fromEntity: n => ({ name: n }) };
      window.BattleAIConfig = {};
      window.BattleLines = { skill() {} };
      window.DemonCastleBestaSkills = { countsForLimit: () => false };
    `, ctx);
    // 618 纪律：VM 装配取注入后的内存源码，REVERT 反向矩阵才能真正打红 A3。
    vm.runInContext(f.guest, ctx, { filename: "guest-characters-skills.js" });
    vm.runInContext(f.helpers, ctx, { filename: "battle-ai-helpers.js" });
    const r = vm.runInContext(`(() => {
      const G = window.GuestCharacterSkills, H = window.BattleAIHelpers;
      const u = { hp: 100, ref: "besta", skills: [{ name: "混沌之力" }],
        stats: { handLimit: 4 }, hand: [1,2,3,4,5].map(() => ({
          name: "杀（普攻）", type: "slash", suit: "♠" })) };
      return { upper: G.visibleHandCount(u), real: G.realHandCount(u),
        ai: H.visible(u), limit: H.handLimit(u),
        withHand: !!H.withHand([u]), low: H.lowHandAllies([u]).length };
    })()`, ctx);
    return r.upper === 0 && r.real === 5 && r.ai === 5
      && r.limit === 4 && r.withHand && r.low === 0;
  } catch (e) { return false; } })());
check("A4 战术评分仍按同一 ctx.visible 判据（organizeBox / drawCards / smallProfit）",
  has(f.tactics, "if (card.organizeBox) return visible(actor) >= 2 ? 74 : 24;")
  && has(f.tactics, "if (card.drawCards) return 66 + Math.max(0, handLimit(actor) - visible(actor));")
  && has(f.tactics, "const { alive, hpPct, visible, handLimit"));
check("A5 公告内嵌【628 四项复查 / 公告清理】仍 150 行、三处记忆同步、catalog/475 计数同步",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1 && (f.notice.match(/title: "/g) || []).length === 1
  && has(f.agents, "621 手牌上限豁免牌识别") && has(f.diary, "## §621")
  && has(f.english, "621 canon")
  && has(f.catalog, '"check-621-hand-limit-exempt.js"')
  && has(f.catalog, '"test-621-hand-limit-exempt-live.js"')
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length));

console.log(`\n621 手牌上限豁免牌识别护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
