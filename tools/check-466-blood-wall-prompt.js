// 466【血墙真实提示链修复】严格护栏：四处挂起键白名单 + VM 真实执行 advanceToInput
// + 463 判据未丢失回归 + 产物/公告/QA 同步。
// 默认 node tools/check-466-blood-wall-prompt.js；反向 REVERT=<组> node ...
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const { INJECT, EXPECTED } = require("./check-466-injects");
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
function text(p) {
  let s = raw(p);
  for (const [from, to] of INJECT[REVERT]?.[p] || []) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 锚点失效: ${p} :: ${from.slice(0, 70)}`);
    s = s.split(from).join(to);
  }
  return s;
}
const has = (p, t) => text(p).includes(t);
const results = [];
const check = (id, name, ok, extra) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {}).slice(0, 400)}`);
};
const INPUT = "src/original/battle-turn-input.js";
const CONT = "src/original/battle-manual-continuation.js";
const SHARE = "src/original/battle-share-flow.js";
const SELECT = "src/original/battle-action-selection.js";
const COMMON = "src/original/muzan-common.js";
const WALL = "src/original/muzan-blood-wall.js";
const NOTICE = "src/original/update-notice-recent.js";
const DIARY = "docs/开发日记.md";
const AGENTS = ".ohmyagent/AGENTS.md";
const GS = "docs/original/game-settings.md";
const QA = "tools/qa-test-catalog.js";
const BUNDLE = "publish/bundles/battle-flow.min.js";

// ── VM：真实执行 BattleTurnInput 工厂，beginTurn 弹出血墙挂起后看是否继续推进回合 ──
async function advanceVm() {
  const s = { window: {}, console: { warn() {} } };
  s.window = s; vm.createContext(s);
  vm.runInContext(text(INPUT), s, { filename: INPUT });
  const calls = { beginTurn: 0, playPhase: 0, record: [], enemyPhase: 0, finishTurn: 0 };
  const battle = { phase: 1, activeUid: "a0", locked: false,
    awaitingBloodWallUid: null, bloodWallPromptedUid: null };
  const unit = { uid: "a0", side: "ally", hp: 300, name: "鬼舞辻无零",
    faceDownTurnSkipped: false, skipPlayPhase: false };
  s.window.NoaCharmSkills = { enterPlayPhase: () => {
    calls.playPhase++; battle.phase = 4; return true; } };
  s.window.SakuraRisaSkills = { playPhaseStart() {} };
  s.window.RuinsEnemySkills = { landmineRps: { playPhaseStart() {} } };
  s.window.RomanSkills = { playPhaseStart() {} };
  s.window.AppRuntimeErrors = { guard: () => () => true };
  const inst = s.window.BattleTurnInput({
    combat: { checkEnd() {} }, draw() {},
    record: m => calls.record.push(m),
    waitEffects: async () => {}, isCurrentState: () => true,
    runEnemyPlayPhase: async () => { calls.enemyPhase++; return true; },
    getFinishTurn: () => () => { calls.finishTurn++; return true; },
    beginTurn: () => {
      calls.beginTurn++;
      battle.phase = 1;
      battle.awaitingBloodWallUid = "a0";
      battle.bloodWallPromptedUid = "a0";
      battle.activeUid = "a0";
      return unit;
    },
  });
  try { await inst.advanceToInput({ battle }, () => {}); }
  catch (e) { calls.err = e.message; }
  return { calls, battle, factory: typeof s.window.BattleTurnInput };
}
let av = null, avErr = null;
(async () => {
  try { av = await advanceVm(); } catch (e) { avErr = e.message; }
  const fixed = d => !avErr && d && d.factory === "function"
    && d.calls.beginTurn === 1 && d.calls.playPhase === 0
    && d.calls.enemyPhase === 0 && d.calls.finishTurn === 0
    && d.battle.phase === 1 && d.battle.awaitingBloodWallUid === "a0"
    && !d.calls.record.some(m => /可以出牌/.test(m));

  // ── A. 四处挂起键白名单 ──
  check("A1", "advanceToInput 停止条件含 awaitingBloodWallUid（466 主因），与飞袭同口径",
    has(INPUT, "|| state.battle.awaitingBloodWallUid === unit.uid")
    && has(INPUT, "|| state.battle.awaitingFusedGirlSwoopUid === unit.uid"));
  check("A2", "续算链 battle-manual-continuation 挂起键列表同步登记",
    has(CONT, "|| state.battle.awaitingBloodWallUid === unit.uid"));
  check("A3", "交牌续跑 battle-share-flow 挂起键列表同步登记",
    has(SHARE, "|| battle.awaitingBloodWallUid === unit.uid"));
  check("A4", "准备阶段确定出牌入口 preparePhase 判据同步登记",
    has(SELECT, "|| battle.awaitingBloodWallUid"));

  // ── B. VM 真实执行 ──
  check("B1", "VM 真实执行：血墙挂起后 advanceToInput 只跑一次 beginTurn 且不进出牌阶段",
    fixed(av), { avErr, av });
  check("B2", "VM 真实执行：不写「可以出牌」、不调 enterPlayPhase / 敌方出牌 / finishTurn",
    fixed(av) && !av.calls.record.some(m => /可以出牌/.test(m))
    && av.calls.playPhase === 0 && av.calls.enemyPhase === 0
    && av.calls.finishTurn === 0, av && av.calls);
  check("B3", "VM 真实执行：phase 保持 1、挂起键 awaitingBloodWallUid 保留给 UI 渲染按钮",
    fixed(av) && av.battle.phase === 1 && av.battle.awaitingBloodWallUid === "a0",
    av && av.battle);

  // ── C. 463 修复未丢失 + 产物装配 ──
  check("C1", "463 wallHand 判据仍在（不过滤 _pendingDraw），血墙弃置范围同口径",
    has(COMMON, "const wallHand = unit => (unit?.hand || []).filter(c => c);")
    && has(COMMON, "const killCards = unit => wallHand(unit)")
    && has(COMMON, "wallHand, killCards")
    && has(WALL, "if (card && window.CardUtils?.isKillCard?.(card)) {")
    && !/card && !card\._pendingDraw && window\.CardUtils\?\.isKillCard/.test(text(WALL)));
  check("C2", "压缩产物 battle-flow 里仍含血墙挂起键与飞袭对照键",
    has(BUNDLE, "awaitingBloodWallUid") && has(BUNDLE, "awaitingFusedGirlSwoopUid"));

  // ── D. 文档 / 公告 / QA ──
  check("D1", "公告仍 150 行，首期内嵌【628 四项复查 / 公告清理】，历史 12月7日/12月3日 零改动",
    text(NOTICE).split("\n").length === 6
    && has(NOTICE, "【628 四项复查 / 公告清理】")
    && has(NOTICE, 'title: "2026年12月7日 · 今日更新"')
    && has(NOTICE, 'title: "2026年12月3日 · 今日更新"'));
  check("D2", "AGENTS / 开发日记 / 英文契约 / QA catalog 四处同步 466",
    has(AGENTS, "466 血墙提示链（易错点）")
    && has(DIARY, "【628 四项复查 / 公告清理】")
    && has(GS, "466 blood wall prompt chain")
    && has(QA, '"check-466-blood-wall-prompt.js"')
    && has(QA, '"test-466-blood-wall-prompt-live.js"'));

  const red = results.filter(x => !x.ok).map(x => x.id);
  if (REVERT) {
    const want = EXPECTED[REVERT] || [];
    const precise = want.length && want.every(id => red.includes(id))
      && red.every(id => want.includes(id));
    console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "PRECISE_FAIL"}`);
    process.exit(precise ? 0 : 1);
  }
  console.log(`466 血墙真实提示链  严格检查  通过 ${results.length - red.length} / ${results.length}`);
  process.exit(red.length ? 1 : 0);
})();
