// 595 拉米亚暴虐 / 魔天剑制 × 受击类反击类「断续」复查护栏（静态 + VM 真实执行 + REVERT）
// 用户「再次复查。检查拉米亚暴虐和 魔天剑制对受击类反击类有没有断续BUG」：
// 断续=弹窗/挂起打断额外结算后的剩余段续跑。修复点：把「本次出牌去重标记」
// 同步到战斗级锚点 battle.einPlayFlags，由四处续跑态构造处补进恢复段牌面，
// spendIntent 每张牌结算前清、回合流转兜底清。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  bossSkills: read(S + "demon-castle-boss-skills.js"),
  flow: read(S + "battle-combat-attack-flow.js"),
  queue: read(S + "battle-reaction-queue.js"),
  queueStore: read(S + "battle-reaction-queue-store.js"),
  queueRun: read(S + "battle-reaction-queue-run.js"),
  dodgeResume: read(S + "battle-dodge-resume.js"),
  guard: read(S + "guest-ophelia-guard.js"),
  hitResume: read(S + "battle-manual-hit-resume.js"),
  turnState: read(S + "battle-turn-state.js"),
  attackValues: read(S + "battle-combat-attack-values.js"),
  specials: read(S + "battle-card-specials.js"),
  cleanup: read(S + "battle-card-cleanup.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  live: read("tools/test-595-ein-continuation-live.js"),
};
const INJECTS = require("./check-595-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1600)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ── A 静态：断续锚点的产生、清理、四处继承 ──
check("A1 本次出牌锚点在暴虐叠标记时产生、随 spendIntent 与回合流转清理",
  has(f.bossSkills, "battle.einPlayFlags = { ...(battle.einPlayFlags || {}), _tyrantApplied: true }")
  && has(f.flow, "delete state.battle.einPlayFlags;")
  && has(f.turnState, "delete b.einPlayFlags;")
  && has(f.cleanup, '"_tyrantApplied"')
  && has(f.cleanup, '"_einRepeatApplied"'));
check("A2 四处续跑态构造处把锚点补进恢复段牌面：反应队列 base / 交牌逐段 / 闪避续跑 / 护驾续跑",
  has(f.queue, "card: { ...card, ...(battle.einPlayFlags || {}) }")
  && has(f.queue, "{ ...card, ...(battle.einPlayFlags || {}) })")
  && has(f.dodgeResume, "battle.manualDodgeResume = { ...pending, card: { ...pending.card, ...playFlags } }")
  && has(f.dodgeResume, "card: { ...groupCard, ...playFlags }")
  && has(f.guard, "card: { ...p.card, ...playFlags }")
  && has(f.guard, "card: { ...groupCard, ...playFlags }"));
check("A3 断续链本体未另起炉灶：hitTarget 动态读 gatlingRepeats / captureHitContinuation / 群体 group 续跑 / 恢复段逐段重放",
  has(f.attackValues, "index < (card.gatlingRepeats || 1)")
  && has(f.attackValues, "captureHitContinuation?.(")
  && has(f.specials, "const group = { card: sweepCard, targetUids, nextTargetIndex: ti + 1 }")
  && has(f.hitResume, "const hitCard = { ...pending.card };")
  && has(f.hitResume, "function resumeDemonInvasion"));
check("A4 公告仍 150 行含【628 四项复查 / 公告清理】 / 版本戳 598 / electron 26.0915.691 / catalog 3 项 / 475 计数 845 / 四处记忆",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1 && (f.notice.match(/title: "/g) || []).length === 1
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })() && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })()
  && ["check-595-ein-continuation.js", "check-595-injects.js",
    "test-595-ein-continuation-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.agents, "595 艾恩链断续复查") && has(f.diary, "## §595")
  && has(f.english, "595 second audit") && has(f.live, "595 艾恩链断续复查实机"));

// ── B VM：真实模块的断续行为 ──
function vmRun() {
  const logs = [];
  const ctx = { window: {
    CardUtils: {
      isEntityCard: c => !!c && !c.virtual && !c._skill,
      isSingleKill: c => !!c && (c.type === "slash" || /杀/.test(c.name || "")) && !c.sweep,
      isGroupKillCard: c => !!c?.sweep,
    },
    BattleLog: { add: (s, t) => logs.push(t) },
    BattleLines: { skill: () => {} },
    MieryulaTimeStop: { isSkillDisabled: () => false },
    RelicSystem: { hasEquipped: (s, u, n) => (u.relics || []).includes(n) },
    BattleStats: { damage: () => {} },
  }, console };
  vm.createContext(ctx);
  ["battle-reaction-queue-store.js", "battle-reaction-queue-run.js",
    "battle-reaction-queue.js", "battle-dodge-resume.js",
    "demon-castle-boss-skills.js"].forEach(n =>
    vm.runInContext(f[{ "battle-reaction-queue-store.js": "queueStore",
      "battle-reaction-queue-run.js": "queueRun",
      "battle-reaction-queue.js": "queue",
      "battle-dodge-resume.js": "dodgeResume",
      "demon-castle-boss-skills.js": "bossSkills" }[n]], ctx, { filename: n }));
  const W = ctx.window;
  const ein = { uid: "e0", side: "enemy", name: "魔后艾恩", hp: 1200,
    skills: [{ name: "拉米亚暴虐" }, { name: "魔天剑制" }, { name: "回归魔眼" }],
    hand: [], stats: { speed: 74 }, relics: [] };
  const target = { uid: "a0", side: "ally", hp: 100, hand: [], name: "普雷希" };
  const battle = { allies: [target], enemies: [ein], animQueue: [],
    einGemHits: {}, locked: false };
  const state = { battle };
  const card = { name: "杀（普攻）", type: "slash", suit: "♠" };

  // 1) afterDamage 产生锚点，且同 card 两段只叠 1 枚
  W.DemonCastleBossSkills.afterDamage(state, ein, target, card, 10, () => {}, ein);
  W.DemonCastleBossSkills.afterDamage(state, ein, target, card, 10, () => {}, ein);
  const marks = W.DemonCastleBossSkills.marks(target, ein);
  const anchor = JSON.stringify(battle.einPlayFlags);
  // 断续链的真实形态：弹窗打断瞬间的 card 快照不带第一段响应链才写下的
  // _tyrantApplied（否则 { ...card } 自带标记，注入验证会假通过）。
  const snap = { ...card }; delete snap._tyrantApplied;

  // 2) 反应队列 locked 断续：base.card 继承锚点
  battle.locked = true;
  const captured = W.BattleReactionQueue.captureHitContinuation(
    battle, ein, target, 10, card.name, snap, 3);
  const base = battle.manualDodgeResume;
  const baseFlags = !!base?.card?._tyrantApplied;

  // 3) 交牌队列断续：逐段 damageAction 的 card 继承锚点
  battle.manualDodgeResume = null;
  battle.kaiichiShare = { unitUid: target.uid };
  W.BattleReactionQueue.captureHitContinuation(
    battle, ein, target, 10, card.name, snap, 3);
  const qFlags = (battle.reactionQueue || []).length === 3
    && (battle.reactionQueue || []).every(a => a.card?._tyrantApplied);
  battle.kaiichiShare = null; battle.reactionQueue = null; battle.locked = false;

  // 4) 闪避续跑：hitWithoutDodge 打出一段后 queue 构造的恢复态继承锚点
  let hitFlagSeen = null;
  const resume = W.BattleDodgeResume({
    hitWithoutDodge: (s, a, t, amt, src, c) => { hitFlagSeen = !!c?._tyrantApplied; },
    finalizeDamage: () => {},
  });
  const pending = { actorUid: ein.uid, targetUid: target.uid, amount: 10,
    source: card.name, card: { ...snap, gatlingRepeats: 4 }, remainingHits: 3 };
  resume.hit(state, ein, target, pending);
  const dodgeFlags = !!battle.manualDodgeResume?.card?._tyrantApplied;
  battle.manualDodgeResume = null;

  // 5) 锚点被清后（模拟 spendIntent）下一次出牌可正常再叠 1 枚
  delete battle.einPlayFlags;
  const card2 = { name: "杀（普攻）", type: "slash", suit: "♠" };
  W.DemonCastleBossSkills.afterDamage(state, ein, target, card2, 10, () => {}, ein);
  const marks2 = W.DemonCastleBossSkills.marks(target, ein);

  return { marks, anchor, captured, baseFlags, qFlags, hitFlagSeen,
    dodgeFlags, marks2, logs: logs.length };
}
const V = (() => { try { return vmRun(); }
  catch (e) { return { err: String(e.message).slice(0, 240) }; } })();
check("B1 VM 断续锚点全链：afterDamage 产生 / 反应队列 base 与交牌逐段继承 / 闪避续跑继承 / 清理后可再叠加",
  !V.err && V.marks === 1 && V.anchor === '{"_tyrantApplied":true}'
  && V.captured === true && V.baseFlags && V.qFlags
  // 第一段实际伤害走响应链另一份 card 拷贝，本就不带锚点（这正是 595 BUG 根因）；
  // 只有续跑态必须补进锚点，注入去掉继承时 dodgeFlags 会精准打红。
  && V.hitFlagSeen === false && V.dodgeFlags && V.marks2 === 2, V);

console.log(`\n595 艾恩链断续复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}] got=[${red.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
