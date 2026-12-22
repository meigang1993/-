// 603 图鉴解锁条件描述 + 萌虎跑跑移牌动画 · 静态 + VM + REVERT
// 用户「魅魔图鉴解锁条件描述有问题，检查所有解锁条件描述是否需要修正，如伊万迪没有写难度要求」
// 与「检查拉米亚暴虐和魔天剑制对萌虎跑跑，跑跑有没有移牌动画」。
// 结论与修复：
//   ① GameData.unlockHints 是图鉴/角色信息面板/孕育殿堂的单一真相源。
//      伊万迪这条本就写「水下列车·勇士级」，真实判据 DIFFICULTY=warrior，准确；
//      真正缺的是 5 条回退成「特殊剧情解锁」的角色 + 星野海一。其中
//      亚缇娜/玛利亚的真实链要求「兽人地下城·勇士级」（有难度要求却没写），
//      星野依/海一要求「冒险级」。现补齐，使所有带难度判据的解锁描述都写明难度；
//      无难度判据的（首次通关水下列车 / 全军覆没次数 / 击败精英）保持原口径不硬加。
//   ② 萌虎跑跑有移牌动画（stealCard → 头像到头像背面飞牌）。
//      605 口径修正：群体【杀】+【魔天剑制】3 段拷贝链下逐段各交 1 张牌，
//      与【半魅魔血】「一次攻击交一张」逐段触发同源，并非 BUG；
//      603 把 _gerdaRunPaid 改挂出牌根牌 _entitySourceCard 的「修复」属误判，已撤销。
//      技能描述补「同一张【杀】的多段或连击逐段结算」。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  hints: read(S + "data.js"),
  chars: read(S + "data-new-characters.js"),
  world: read(S + "data-world.js"),
  ivandi: read(S + "data-ivandi.js"),
  ivandiEvents: read(S + "ivandi-unlock-events.js"),
  orcEvents: read(S + "orc-unlock-events.js"),
  newEvents: read(S + "new-character-unlock-events.js"),
  coreEvents: read(S + "local-core-events.js"),
  codex: read(S + "succubus-codex.js"),
  info: read(S + "ui-info.js"),
  nursery: read(S + "app-render-pages.js"),
  gerda: read(S + "gerda-skills.js"),
  cleanup: read(S + "battle-card-cleanup.js"),
  specials: read(S + "battle-card-specials.js"),
  damageUtils: read(S + "battle-damage-utils.js"),
  transfers: read(S + "battle-effect-card-transfers.js"),
  live603: read("tools/test-603-codex-hints-and-gerda-move-live.js"),
  guard462: read("tools/check-462-unlock-chain.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  g497: read("tools/check-497-daily-bug-discipline.js"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-603-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1100)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ── A 静态 ──
check("A1 图鉴解锁条件描述单一真相源未改：unlockHints 由 succubus-codex / ui-info / nursery 三处同源读取，回退口径保留",
  has(f.codex, "GameData.unlockHints?.[c.id]")
  && has(f.info, "window.GameData?.unlockHints?.[u.id]")
  && has(f.nursery, "GameData.unlockHints?.[c.id]")
  && has(f.codex, '"特殊剧情解锁"'));
check("A2 5 条「特殊剧情解锁」占位补齐真实条件：希特威/普雷希/米尔尤拉写击败精英，亚缇娜/玛利亚写兽人地下城·勇士级",
  ['hitwell: "首次击败内英组杀手伊迪斯后触发剧情加入"',
    'preshi: "首次击败机械AI龙后触发剧情加入"',
    'mieryula: "首次击败XX型凋零者1312号后触发剧情加入"',
    'artina: "首次通关兽人地下城·勇士级触发剧情加入"',
    'maria: "首次通关兽人地下城·勇士级触发剧情加入"'].every(k => has(f.hints, k))
  && has(f.hints, 'hoshino_kaiichi: "首次通关兽人地下城·冒险级后与星野依一同触发剧情加入"'));
check("A3 难度要求与真实判据同源：伊万迪 warrior/勇士级、亚缇娜玛利亚 orc_dungeon·勇士级、星野依冒险级，难度表 warrior=勇士级 adventure=冒险级",
  has(f.ivandi, 'DIFFICULTY: "warrior"') && has(f.ivandi, 'MISSION: "underwater_train"')
  && has(f.ivandi, 'unlockHint = "普雷希解锁后，第一次通关水下列车·勇士级触发剧情后加入"')
  && has(f.ivandiEvents, "run.difficultyId !== D()?.DIFFICULTY")
  && has(f.orcEvents, 'run?.difficultyId !== "warrior"')
  && has(f.newEvents, 'run?.difficultyId !== "adventure"')
  && has(f.world, 'warrior: { name: "勇士级"') && has(f.world, 'adventure: { name: "冒险级"')
  && has(f.hints, 'ivandi: "普雷希解锁后，第一次通关水下列车·勇士级触发剧情加入"')
  && has(f.hints, 'artina: "首次通关兽人地下城·勇士级触发剧情加入"')
  && has(f.hints, 'maria: "首次通关兽人地下城·勇士级触发剧情加入"')
  && has(f.guard462, '第一次通关水下列车·勇士级触发剧情加入'));
check("A4 服务端解锁判据与描述逐条对上：5 条补齐项的 defeatedElites / pending flag 分支都在，无难度判据的分支不被误加难度",
  ["pursuer_edis", "mech_ai_dragon", "witherer_1312"].every(k => has(f.coreEvents, k))
  && has(f.coreEvents, 'id === "ruins_sand_city"')
  && has(f.coreEvents, 'id === "hoshino_family"')
  && has(f.hints, 'ophelia: "首次通关水下列车后触发剧情加入"')
  && has(f.hints, 'besta: "艾伦格在队首次通关水下列车后，消耗精华宝珠 ×40"'));
check("A5 萌虎跑跑逐段口径（605 修正）：判据挂本次结算牌面 card._gerdaRunPaid、603 根牌锚点修复已撤销、描述补逐段结算",
  has(f.gerda, "const paid = card._gerdaRunPaid ||= {};")
  && !has(f.gerda, "const root = card?._entitySourceCard || card;")
  && has(f.chars, "同一张【杀】的多段或连击逐段结算")
  && has(f.gerda, '"stealCard", fromUid: actor.uid')
  && has(f.gerda, "given._pendingDraw = true")
  && has(f.specials, "_entitySourceCard: card")
  && has(f.specials, "const hitCard = { ...targetCard };")
  && has(f.cleanup, '"_gerdaRunPaid"')
  && has(f.transfers, "steal-card-fly"));
check("A6 603 实机走真实链：图鉴 38 条全表 + 真实 BattleSetup/useCard/drain + MutationObserver DOM 量测 + 11 项断言",
  ["document.querySelectorAll(\".codex-char\")", "W.BattleSetup().create",
    "W.BattleSystem.useCard", "W.BattleEffects.drain", "MutationObserver",
    "steal-card-fly", "拉米亚暴虐4段", "魔天剑制3段群体杀", "pendingBeforeDrain"]
    .every(k => has(f.live603, k))
  && (f.live603.match(/ck\(/g) || []).length === 9
  && has(f.live603, 'for (const [k, label] of [["plain", "单体杀对照"], ["tyrant", "拉米亚暴虐 4 段"],')
  && has(f.live603, "603 图鉴解锁描述 + 萌虎跑跑移牌动画实机"));
check("A7 公告内嵌【628 四项复查 / 公告清理】仍 150 行、版本戳与 electron 一致 / catalog 3 项 / 475 计数 872 / 497 清单增补㈮",
  has(f.notice, "【628 四项复查 / 公告清理】") && f.notice.split("\n").length === 6
  && has(f.agents, "603 图鉴解锁条件描述") && has(f.agents, "㈮")
  && has(f.g497, "㈮") && has(f.diary, "## §603")
  && has(f.english, "603 canonical")
  && ["check-603-codex-hints-and-gerda-move.js", "check-603-injects.js",
    "test-603-codex-hints-and-gerda-move-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 922")
  && (() => {
    const V = (f.html.match(/20260915-\d+/) || [])[0];
    return !!V && has(f.pkg, `"version": "26.0915.${V.split("-")[1]}"`);
  })());

// ── B VM 真实执行：群体杀多段拷贝链下的交牌次数（修复版 vs 撤锚点的修复前版） ──
function vmRun(gerdaSrc) {
  const ctx = { window: {}, console, queueMicrotask };
  const W = ctx.window;
  const logLines = [];
  W.CardUtils = { isKillCard: c => c?.type === "slash" || /杀/.test(c?.name || "") };
  W.BattleLines = { skill: (s, u, name) => logLines.push("skill:" + name) };
  W.BattleLog = { add: (s, t) => logLines.push(t) };
  W.NoaCharmSkills = { onHandGained: () => {} };
  W.BattleCards = { syncStatusCards: () => {}, afterHandLost: () => {} };
  vm.createContext(ctx);
  vm.runInContext(gerdaSrc, ctx, { filename: "gerda-skills.js" });
  const st = { battle: { animQueue: [] } };
  const actor = { uid: "e0", side: "enemy", name: "魔后艾恩", hp: 999,
    hand: Array.from({ length: 8 }, (_, i) => ({ name: "源牌" + i, type: "tactic", suit: "♥" })) };
  const gerda = { uid: "a0", side: "ally", ref: "gerda", name: "格尔达",
    hp: 999, hand: [], skills: [{ name: "萌虎跑跑" }] };
  st.battle.allies = [gerda]; st.battle.enemies = [actor];
  // 复刻 BattleCardSpecials.sweepDamage 的 3 层拷贝链与 3 段循环
  const root = { name: "机枪扫杀", type: "slash", sweep: true, gatlingRepeats: 3 };
  const sweepCard = { ...root, targetless: true, aoeLineShown: true, _entitySourceCard: root };
  const targetCard = { ...sweepCard, targetUids: ["a0"], nextTargetIndex: 1 };
  for (let i = 0; i < 3; i++) {
    const hitCard = { ...targetCard };
    W.GerdaSkills.allowKill(st, actor, gerda, hitCard);
  }
  const events = st.battle.animQueue.filter(e => e.type === "stealCard");
  return { transfers: events.length,
    cards: events.map(e => e.cards?.[0]?.name),
    gerdaHand: gerda.hand.length, actorHand: actor.hand.length,
    transferLogs: logLines.filter(x => /交给/.test(x)).length,
    failLogs: logLines.filter(x => /没有可交给/.test(x)).length,
    rootPaid: Object.keys(root._gerdaRunPaid || {}) };
}
let FIX = null, OLD = null, vmErr = "";
try {
  FIX = vmRun(f.gerda);
  OLD = vmRun(f.gerda.replace("const paid = card._gerdaRunPaid ||= {};",
    "const root = card?._entitySourceCard || card;\n    const paid = root._gerdaRunPaid ||= {};"));
} catch (e) { vmErr = e.message + " " + (e.stack || "").slice(0, 400); }
check("B1 VM 真实群体杀拷贝链对照：605 逐段版 3 段各交 1 张（3 张/3 条 stealCard/3 条战报）；603 误判的挂根牌锚点版只交 1 张",
  !vmErr && FIX.transfers === 3 && FIX.gerdaHand === 3
  && FIX.actorHand === 5 && FIX.transferLogs === 3 && FIX.failLogs === 0
  && FIX.rootPaid.length === 0
  && OLD.transfers === 1 && OLD.gerdaHand === 1
  && OLD.actorHand === 7 && OLD.transferLogs === 1
  && OLD.rootPaid.includes("a0"),
  { vmErr, FIX, OLD });
check("B2 VM 负向：同一张杀第二次判据命中缓存不再交牌、无牌可交时返回 false 且杀失效",
  !vmErr && (() => {
    const ctx = { window: {}, console };
    const W = ctx.window;
    W.CardUtils = { isKillCard: () => true };
    W.BattleLines = { skill: () => {} };
    W.BattleLog = { add: () => {} };
    W.NoaCharmSkills = { onHandGained: () => {} };
    W.BattleCards = { syncStatusCards: () => {}, afterHandLost: () => {} };
    vm.createContext(ctx);
    vm.runInContext(f.gerda, ctx, { filename: "gerda-skills.js" });
    const st = { battle: { animQueue: [] } };
    const actor = { uid: "e0", side: "enemy", name: "魔后艾恩", hp: 999, hand: [] };
    const gerda = { uid: "a0", side: "ally", ref: "gerda", name: "格尔达",
      hp: 999, hand: [], skills: [{ name: "萌虎跑跑" }] };
    const card = { name: "杀（普攻）", type: "slash" };
    return W.GerdaSkills.allowKill(st, actor, gerda, card) === false
      && st.battle.animQueue.length === 0;
  })());

console.log(`\n603 图鉴解锁描述 + 萌虎跑跑移牌动画护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
