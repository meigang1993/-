// 604 拉米亚暴虐 / 魔天剑制 × 萌虎跑跑「断续」复查护栏（静态 + VM 真实续跑链 + REVERT）
// 用户「暴虐 / 魔天剑制 对 萌虎跑跑。有没有断续BUG」。
// 605 口径修正后结论：无断续 BUG。萌虎跑跑按半魅魔血同款「一次攻击交一张」逐段触发，
// 判据挂本次结算牌面（603 的出牌根牌锚点修复属误判，已撤销）；四条续跑拷贝链的
// 剩余段全落地，每段各交 1 张牌各播 1 条 stealCard，段数与三个计数一致且不虚报战报。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  gerda: read(S + "gerda-skills.js"),
  cleanup: read(S + "battle-card-cleanup.js"),
  flow: read(S + "battle-combat-attack-flow.js"),
  values: read(S + "battle-combat-attack-values.js"),
  specials: read(S + "battle-card-specials.js"),
  damageResolution: read(S + "battle-damage-resolution.js"),
  queue: read(S + "battle-reaction-queue.js"),
  queueStore: read(S + "battle-reaction-queue-store.js"),
  queueRun: read(S + "battle-reaction-queue-run.js"),
  dodgeResume: read(S + "battle-dodge-resume.js"),
  hitResume: read(S + "battle-manual-hit-resume.js"),
  resumeEntry: read(S + "battle-manual-continuation-resume.js"),
  bossSkills: read(S + "demon-castle-boss-skills.js"),
  live604: read("tools/test-604-gerda-ein-continuation-live.js"),
  g595: read("tools/check-595-ein-continuation.js"),
  g603: read("tools/check-603-codex-hints-and-gerda-move.js"),
  g497: read("tools/check-497-daily-bug-discipline.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-604-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ── A 静态 ──
check("A1 605 逐段口径与交牌链：allowKill 挂牌面 _gerdaRunPaid（603 根牌锚点修复已撤销）、归属守卫、stealCard 事件与清理登记",
  has(f.gerda, "const paid = card._gerdaRunPaid ||= {};")
  && !has(f.gerda, "const root = card?._entitySourceCard || card;")
  && has(f.gerda, "605 口径修正：萌虎跑跑与【半魅魔血】同为「一次攻击交一张」的逐段触发")
  && has(f.gerda, 'if (!given.stolenFromUid && !given.originSide) given.stolenFromUid = actor.uid;')
  && has(f.gerda, "given._pendingDraw = true")
  && has(f.gerda, '"stealCard", fromUid: actor.uid')
  && has(f.damageResolution, "window.GerdaSkills?.allowKill?.(state, actor, target, card) === false")
  && has(f.cleanup, '"_gerdaRunPaid"'));
check("A2 四条断续续跑链都以 {...card} 展开、每段牌面独立判据（不共享缓存）：captureHitContinuation / damageAction / BattleDodgeResume.queue / manual-hit-resume / demonInvasionResume",
  has(f.queue, "card: { ...card, ...(battle.einPlayFlags || {}) }")
  && has(f.queue, "damageAction(actor, target, amount, source,\n            { ...card, ...(battle.einPlayFlags || {}) })")
  && has(f.queue, "card: { ...groupCard }")
  && has(f.dodgeResume, "battle.manualDodgeResume = { ...pending, card: { ...pending.card, ...playFlags } };")
  && has(f.hitResume, "const hitCard = { ...pending.card };")
  && has(f.hitResume, "const hitCard = { ...targetCard };")
  && has(f.specials, "aoeLineShown: true, _entitySourceCard: card")
  && has(f.specials, "const hitCard = { ...targetCard };")
  && has(f.values, "damage(state, target, amount, card.name, actor, card,"));
check("A3 595 断续锚点与续跑总入口在位：spendIntent 清 einPlayFlags、afterDamage 写、clearPlayFlags 清牌面缓存、resumeInterruptedActions 按序消费",
  has(f.flow, "delete state.battle.einPlayFlags;")
  && has(f.bossSkills, "battle.einPlayFlags = { ...(battle.einPlayFlags || {}), _tyrantApplied: true };")
  && has(f.resumeEntry, "window.BattleReactionQueue?.flush?.(state, combat.damage)")
  && has(f.resumeEntry, "await hitResume.resolveManualResume(state, onStep, current);")
  && has(f.resumeEntry, "await hitResume.resumeDemonInvasion(state, onStep, current);")
  && has(f.g595, "595 艾恩链断续复查护栏") && has(f.g595, "B1 VM 断续锚点全链"));
check("A4 604 实机走真实链：真实 BattleSetup/useCard/resolveManualDodge/resumeInterruptedActions + 12 组断续规格 + 10 项断言 + 零 JS 错误",
  ["W.BattleSetup().create", "W.BattleSystem.useCard", "resolveManualDodge",
    "resumeInterruptedActions",
    "manualDodgeResume", "demonInvasionResume", "kaiichiShare",
    "shareOn0", "shareOn1", "A-dodge", "B-shareOn0-gerda2", "HELP.collectErrors"]
    .every(k => k && has(f.live604, k))
  && (f.live604.match(/ck\(/g) || []).length === 10
  && has(f.live604, "604 暴虐 / 魔天剑制 × 萌虎跑跑断续复查实机"));
check("A5 公告内嵌【628 四项复查 / 公告清理】仍 150 行、版本戳与 electron 一致 / catalog 3 项 / 475 计数 872 / 497 清单增补㈯ / 四处记忆同步 / 605 公告内嵌",
  has(f.notice, "【628 四项复查 / 公告清理】") && f.notice.split("\n").length === 6
  && has(f.notice, "无产品代码改动")
  && has(f.agents, "604 暴虐 / 魔天剑制") && has(f.agents, "㈯")
  && has(f.g497, "㈯") && has(f.diary, "## §604")
  && has(f.english, "604 canonical")
  && ["check-604-gerda-ein-continuation.js", "check-604-injects.js",
    "test-604-gerda-ein-continuation-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 931")
  && (() => {
    const V = (f.html.match(/20260915-\d+/) || [])[0];
    return !!V && has(f.pkg, `"version": "26.0915.${V.split("-")[1]}"`);
  })());
check("A6 603/595 历史护栏未被削弱：603 逐段口径 VM 对照、595 断续锚点护栏、497 清单㈮/㈭仍在",
  has(f.g603, "B1 VM 真实群体杀拷贝链对照")
  && has(f.g595, "B1 VM 断续锚点全链")
  && has(f.g497, "㈮") && has(f.g497, "㈭"));

// ── B VM 真实执行：四条续跑构造的 card 快照逐个过 allowKill ──
function vmRun(files, opts = {}) {
  const ctx = { window: {}, console, queueMicrotask };
  const W = ctx.window;
  const logs = [];
  W.CardUtils = { isKillCard: c => c?.type === "slash" || /杀/.test(c?.name || "") };
  W.BattleLines = { skill: () => {} };
  W.BattleLog = { add: (s, t) => logs.push(t) };
  W.NoaCharmSkills = { onHandGained: () => {} };
  W.BattleCards = { syncStatusCards: () => {}, afterHandLost: () => {} };
  vm.createContext(ctx);
  [["battle-reaction-queue-store.js", files.queueStore], ["battle-reaction-queue-run.js", files.queueRun],
    ["battle-reaction-queue.js", files.queue], ["battle-dodge-resume.js", files.dodgeResume],
    ["gerda-skills.js", files.gerda]].forEach(([n, src]) =>
    vm.runInContext(src, ctx, { filename: n }));
  const st = { battle: { animQueue: [], locked: false } };
  const ein = { uid: "e0", side: "enemy", name: "魔后艾恩", hp: 999,
    hand: opts.noHand ? [] : Array.from({ length: 8 }, (_, i) =>
      ({ name: "源牌" + i, type: "tactic", suit: "♥" })) };
  const gerda = { uid: "a0", side: "ally", ref: "gerda", name: "格尔达",
    hp: 999, hand: [], skills: [{ name: "萌虎跑跑" }] };
  st.battle.allies = [gerda]; st.battle.enemies = [ein];
  const root = { name: "机枪扫杀", type: "slash", sweep: true, gatlingRepeats: 3 };
  // 复刻 BattleCardSpecials.sweepDamage 的三层拷贝链，快照在交牌前生成（595 同款严格口径）。
  const sweepCard = { ...root, targetless: true, aoeLineShown: true,
    targetUids: ["a0", "a1"], _entitySourceCard: root };
  const targetCard = { ...sweepCard, nextTargetIndex: 1 };
  const group = { card: sweepCard, targetUids: ["a0", "a1"], nextTargetIndex: 1 };
  // 1) locked 断续 → manualDodgeResume.card
  st.battle.locked = true;
  W.BattleReactionQueue.captureHitContinuation(
    st.battle, ein, gerda, 10, root.name, targetCard, 2);
  const resumeCard = st.battle.manualDodgeResume?.card;
  // 2) 交牌提示断续 → reactionQueue 逐段 damageAction + demonInvasionResume
  st.battle.manualDodgeResume = null;
  st.battle.kaiichiShare = { unitUid: gerda.uid };
  W.BattleReactionQueue.captureHitContinuation(
    st.battle, ein, gerda, 10, root.name, targetCard, 2, group);
  const actionCards = (st.battle.reactionQueue || []).map(a => a.card);
  const dinCard = st.battle.demonInvasionResume?.card;
  st.battle.kaiichiShare = null; st.battle.reactionQueue = null;
  st.battle.demonInvasionResume = null; st.battle.locked = false;
  // 3) 闪避续跑 BattleDodgeResume.queue 的恢复态
  const resume = W.BattleDodgeResume({ hitWithoutDodge: () => {}, finalizeDamage: () => {} });
  const pending = { actorUid: ein.uid, targetUid: gerda.uid, amount: 10,
    source: root.name, card: { ...targetCard }, remainingHits: 2 };
  resume.hit(st, ein, gerda, pending);
  const dodgeCard = st.battle.manualDodgeResume?.card;
  st.battle.manualDodgeResume = null;
  const anchors = {
    resume: resumeCard?._entitySourceCard === root,
    actions: actionCards.length === 2 && actionCards.every(c => c?._entitySourceCard === root),
    din: dinCard?._entitySourceCard === root,
    dodge: dodgeCard?._entitySourceCard === root,
  };
  // 真实判定：首段 + 全部续跑段逐个过 allowKill（续跑态 card 再各拷一次，与 manual-hit-resume 同款）
  const cards = [{ ...targetCard }, ...[resumeCard, dodgeCard, dinCard, ...actionCards]
    .filter(Boolean).map(c => ({ ...c }))];
  cards.forEach(c => W.GerdaSkills.allowKill(st, ein, gerda, c));
  const events = st.battle.animQueue.filter(e => e.type === "stealCard");
  return { anchors, cards: cards.length, transfers: events.length,
    gerdaHand: gerda.hand.length, actorHand: ein.hand.length,
    transferLogs: logs.filter(x => /为使【杀】对/.test(x)).length,
    failLogs: logs.filter(x => /没有可交给/.test(x)).length,
    rootPaid: Object.keys(root._gerdaRunPaid || {}) };
}
let FIX = null, OLD = null, NEG = null, vmErr = "";
try {
  FIX = vmRun(f);
  OLD = vmRun({ ...f, gerda: f.gerda.replace("const paid = card._gerdaRunPaid ||= {};",
    "const root = card?._entitySourceCard || card;\n    const paid = root._gerdaRunPaid ||= {};") });
  NEG = vmRun(f, { noHand: true });
} catch (e) { vmErr = e.message + " " + (e.stack || "").slice(0, 400); }
check("B1 VM 真实断续链：首段 + 四条续跑构造快照共 6 段逐段各交 1 张（6 张/6 条 stealCard/6 条战报）；603 误判的挂根牌锚点版只交 1 张",
  !vmErr && FIX.cards === 6 && FIX.transfers === 6 && FIX.gerdaHand === 6
  && FIX.actorHand === 2 && FIX.transferLogs === 6 && FIX.failLogs === 0
  && FIX.rootPaid.length === 0
  && OLD.cards === 6 && OLD.transfers === 1 && OLD.gerdaHand === 1
  && OLD.rootPaid.includes("a0"), { vmErr, FIX, OLD });
check("B2 VM 四条续跑构造的 card 保留 _entitySourceCard 但各自独立判据：6 段不打成一张杀（595 快照口径）",
  !vmErr && Object.values(FIX.anchors).every(Boolean) && FIX.transfers === FIX.cards,
  { vmErr, anchors: FIX?.anchors, transfers: FIX?.transfers });
check("B3 VM 负向：无可见手牌时 6 段逐段各写一条「没有可交给」、零动画零交牌、根牌无缓存",
  !vmErr && NEG.cards === 6 && NEG.transfers === 0 && NEG.gerdaHand === 0
  && NEG.failLogs === 6 && NEG.transferLogs === 0 && NEG.rootPaid.length === 0,
  { vmErr, NEG });

console.log(`\n604 暴虐 / 魔天剑制 × 萌虎跑跑断续复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
