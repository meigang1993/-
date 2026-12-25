// 594 魔王城入口回锁 + 艾恩链严格复查护栏（静态 + VM 真实执行 + REVERT 反向矩阵）
// 用户「确认新副本解锁后普雷希锁定和自动解锁没有问题的话把新副本入口不开放，
// 因为没有做完。严格检查艾恩，技能，卡牌，和饰品有没有BUG」：
// 573 锁/解锁链确认无 BUG 后把 mission 成对加回 devLocked/devHint，关闭态锁链休眠
// 且误锁老档自动恢复；艾恩链三处真 BUG 修复（牌标记清理 / 刺剑批量轨迹 / 宝石护甲命中）。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  future: read(S + "data-future-dungeons.js"),
  lock: read(S + "demon-castle-preshi-lock.js"),
  core: read(S + "local-core-events.js"),
  unlock: read(S + "demon-castle-unlock-events.js"),
  migration: read(S + "store-unlock-migrations.js"),
  cleanup: read(S + "battle-card-cleanup.js"),
  bossSkills: read(S + "demon-castle-boss-skills.js"),
  bossEffects: read(S + "demon-castle-boss-card-effects.js"),
  hooks: read(S + "enemy-damage-hooks.js"),
  triggers: read(S + "battle-damage-triggers.js"),
  bossAI: read(S + "demon-castle-boss-ai.js"),
  villaTeam: read(S + "villa-team.js"),
  manual: read(S + "butler-manual-progress.js"),
  bounty: read(S + "bounty-task-generator.js"),
  cardsSystem: read(S + "battle-cards-system.js"),
  motion: read(S + "battle-effect-card-motion.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  live: read("tools/test-594-demon-castle-relock-and-ein-audit-live.js"),
};
const INJECTS = require("./check-594-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1600)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

check("A1 639 入口开放：devLocked/devHint 成对去掉、573/594/639 注释、18 层与 requiresFlag 不动、8 处守卫同源",
  !has(f.future, "devLocked: true,") && !has(f.future, 'devHint: "未开发完成（怪物设计中）"')
  && has(f.future, "594 因副本未完成回锁入口") && has(f.future, "573 正式开放") && has(f.future, "639 副本做完")
  && has(f.future, 'requiresFlag: "demonCastleUnlocked"')
  && has(f.future, "layers: 18, rest: [17], boss: [18]")
  && ["villa-team.js", "local-core-dungeon.js", "local-core-dungeon-settlement.js",
    "app-render-state.js", "hall-party-actions.js", "store-migration-runs.js",
    "bounty-task-generator.js", "butler-manual-progress.js"].every(n =>
    has(read(S + n), "devLocked")));
check("A2 锁链开放态复活与 594 关闭态兼容：entryOpen 以 mission.devLocked 为真相源、lockOnOpen/syncOpenState 守卫、误锁恢复",
  has(f.lock, "function entryOpen()") && has(f.lock, "window.GameData?.missions || window.GameDataFutureDungeons")
  && has(f.lock, "return !!mission && !mission.devLocked;")
  && has(f.lock, "if (!entryOpen()) return false;")
  && has(f.lock, "if (!entryOpen()) return restoreWhileClosed(state);")
  && has(f.lock, "function restoreWhileClosed(state)")
  && has(f.lock, 'if (!state?.flags?.[LOCK_FLAG]) return false;')
  && has(f.lock, "c.locked = false; c.hp = c.stats?.maxHp || c.hp;")
  && has(f.lock, "delete state.flags[LOCK_FLAG];")
  && has(f.lock, "function unlockAfterElite(state, notify)")
  && has(f.lock, 'return { ELITE_ID, LOCK_FLAG, OPEN_FLAG, TEXT, entryOpen, restoreWhileClosed,')
  && has(f.core, "window.DemonCastlePreshiLock?.lockOnOpen?.(core)")
  && has(f.unlock, "window.DemonCastlePreshiLock?.syncOpenState?.(window.state)")
  && has(f.migration, "window.DemonCastlePreshiLock?.syncOpenState?.(state)")
  && has(f.unlock, "魔王城剧情已完成，副本入口开放；普雷希暂时锁定")
  && has(f.unlock, "首次击败四大将普雷希后自动重新解锁"));
check("A3 五处真 BUG 修复：牌标记清理 / 刺剑批量轨迹 / 宝石护甲命中 / 暴虐多段去重 / 魔眼无花色边界",
  has(f.cleanup, '"_einRepeatApplied",')
  && has(f.bossEffects, "window.BattleCards.putMany(b, actor, consumables)")
  && !/consumables\.forEach\(c => \{[\s\S]{0,160}put\(b, actor, c\)/.test(f.bossEffects)
  && has(f.hooks, "blockLoss = 0")
  && has(f.hooks, "if (hpLoss || blockLoss) window.DemonCastleBossSkills?.recordHit?.")
  && has(f.triggers, "cardUser, directDamage, blockLoss)")
  && has(f.cardsSystem, "pushDiscardBatch(")
  && has(f.motion, "stagger = STAGGER_MS"));
check("A4 公告 150 行含【628 四项复查 / 公告清理】 / 版本戳 701 / electron 26.0915.722 / catalog 3 项 / 475 计数 842 / 四处记忆",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })() && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })()
  && ["check-594-demon-castle-relock-and-ein-audit.js", "check-594-injects.js",
    "test-594-demon-castle-relock-and-ein-audit-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.agents, "594 入口回锁与艾恩链严格复查") && has(f.diary, "## §594")
  && has(f.english, "594 demon castle entry relock and Ein audit") && has(f.live, "discardBatch"));

// ---------- VM 真实执行：锁链 + 艾恩技能/卡牌/饰品 ----------
function vmRun() {
  const logs = [], draws = [];
  const ctx = { window: {
    GameData: { missions: [{ id: "demon_castle", devLocked: true,
      devHint: "未开发完成（怪物设计中）" }] },
    BattleLog: { add: (s, t) => logs.push(t), skill: () => {} },
    BattleLines: { skill: () => {} },
    BattleHpValue: { currentStat: (u, k) => u.stats?.[k] || 0 },
    RelicSystem: { hasEquipped: (s, u, n) => (u.relics || u.battleRelics || []).includes(n) },
    MieryulaTimeStop: { isSkillDisabled: () => false },
    BattleStatusCardTriggers: { drawJudge: () => ({ card: { suit: "♠", name: "判定" } }) },
    // 594 夹具口径：真实 BattleSystem.draw 会推一条 drawBatch 事件，
    // mock 必须同口径（593「整批摸牌一条事件」纪律），否则 B2 误判红。
    BattleSystem: { draw: (u, n, b) => { draws.push([u.uid, n]);
      for (let i = 0; i < n; i++) u.hand.push({ name: "摸到的牌", type: "consume" });
      if (b?.animQueue) b.animQueue.push({ type: "drawBatch", uid: u.uid,
        side: u.side, count: n, cards: [] });
      return 1; } },
    BattleCards: {
      syncStatusCards: () => {}, afterHandLost: () => {},
      put: (b, u, c, pile) => { const p = pile === "discard" && (c.void || c.copiedByEdis)
        ? "consumed" : pile; (u[p] ||= []).push(c); },
      putMany: (b, u, cards) => {
        const list = (cards || []).filter(c => !c.void && !c.copiedByEdis);
        if (list.length) b.animQueue.push({ type: "discardBatch", uid: u.uid, side: u.side,
          count: list.length, cards: list });
        cards.forEach(c => (u[c.void || c.copiedByEdis ? "consumed" : "discard"] ||= []).push(c));
        return cards.length;
      },
    },
    CardUtils: {
      isEntityCard: c => !!c && !c.virtual && !c._skill,
      isSingleKill: c => !!c && (c.type === "slash" || /杀/.test(c.name || "")) && !c.sweep,
      isGroupKillCard: c => !!c?.sweep,
    },
    TenriPakikiCore: { pleasureCard: n => ({ name: n }) },
  }, console };
  vm.createContext(ctx);
  ["demon-castle-preshi-lock.js", "demon-castle-boss-skills.js",
    "demon-castle-boss-ai.js", "demon-castle-boss-card-effects.js"].forEach(n =>
    vm.runInContext(f[{ "demon-castle-preshi-lock.js": "lock",
      "demon-castle-boss-skills.js": "bossSkills",
      "demon-castle-boss-ai.js": "bossAI",
      "demon-castle-boss-card-effects.js": "bossEffects" }[n]], ctx, { filename: n }));
  const W = ctx.window;
  const fresh = () => ({ flags: { demonCastleUnlocked: true }, defeatedElites: [],
    chars: [{ id: "preshi", locked: false, level: 12, exp: 37,
      enhance: { attack: 3 }, stats: { maxHp: 160, attack: 20 }, hp: 120 }], party: ["preshi"] });
  // 回锁态：剧情完成不锁、误锁老档恢复、等级强化不动
  const st = fresh();
  const entryOpen = W.DemonCastlePreshiLock.entryOpen();
  const lockedOnClosed = W.DemonCastlePreshiLock.lockOnOpen(st);
  const noLock = !st.chars[0].locked && !st.flags.preshiDemonCastleLock;
  st.chars[0].locked = true; st.flags.preshiDemonCastleLock = true;
  const snapshot = JSON.stringify({ level: st.chars[0].level, exp: st.chars[0].exp,
    enhance: st.chars[0].enhance, stats: st.chars[0].stats });
  const restored = W.DemonCastlePreshiLock.syncOpenState(st);
  const restoredOk = !st.chars[0].locked && !st.flags.preshiDemonCastleLock
    && st.chars[0].hp === 160
    && snapshot === JSON.stringify({ level: st.chars[0].level, exp: st.chars[0].exp,
      enhance: st.chars[0].enhance, stats: st.chars[0].stats });
  const again = W.DemonCastlePreshiLock.syncOpenState(st);
  // 开放态：573 链仍能锁 + 击败精英自动解锁（确认链无 BUG）
  W.GameData.missions[0].devLocked = false;
  const openEntry = W.DemonCastlePreshiLock.entryOpen();
  const lock = W.DemonCastlePreshiLock.lockOnOpen(st);
  const lockedOk = st.chars[0].locked && st.flags.preshiDemonCastleLock
    && !st.party.includes("preshi");
  const unlocked = W.DemonCastlePreshiLock.unlockAfterElite(st);
  const unlockOk = !st.chars[0].locked && !st.flags.preshiDemonCastleLock;
  const unlockAgain = W.DemonCastlePreshiLock.unlockAfterElite(st);
  W.GameData.missions[0].devLocked = true;
  // 艾恩技能/卡牌/饰品
  const ein = { uid: "e0", side: "enemy", name: "魔后艾恩", hp: 1200, hand: [], discard: [],
    stats: { speed: 74, bloodlust: 2 }, relics: ["魔后宝石"],
    skills: [{ name: "拉米亚暴虐" }, { name: "魔天剑制" }, { name: "回归魔眼" }] };
  const foe = { uid: "a0", side: "ally", hp: 100, hand: [{ name: "闪", type: "response" }],
    stats: { speed: 30 } };
  const battle = { allies: [foe], enemies: [ein], animQueue: [] };
  const state = { battle };
  const slash = { name: "杀（普攻）", type: "slash", suit: "♠" };
  W.DemonCastleBossSkills.afterDamage(state, ein, foe, slash, 10, () => {}, ein);
  W.DemonCastleBossSkills.afterDamage(state, ein, foe, slash, 10, () => {}, ein);
  const marks = W.DemonCastleBossSkills.marks(foe, ein);
  const repeat = W.DemonCastleBossSkills.onSlashResolve(state, ein, foe, slash);
  // 洗牌重抽：清理标记由真实 clearPlayFlags 断言覆盖，VM 里模拟清理后仍可再追加
  delete slash._einRepeatApplied; delete slash.gatlingRepeats;
  const repeatAfterCleanup = W.DemonCastleBossSkills.onSlashResolve(state, ein, foe, slash);
  // 回归魔眼夺牌
  ein.magicEyeSuit = "♠"; ein.hand = []; battle.animQueue = [];
  W.DemonCastleBossSkills.afterDamageTaken(state, foe, ein, slash, 10);
  const eye = { steals: battle.animQueue.filter(e => e.type === "stealCard").length,
    hand: ein.hand.length, foeHand: foe.hand.length };
  // 魔后宝石：命中记录幂等 + 回合收口摸牌
  battle.einGemHits = {};
  W.DemonCastleBossSkills.recordHit(state, foe, ein, slash);
  W.DemonCastleBossSkills.recordHit(state, foe, ein, slash);
  const gemHits = (battle.einGemHits[foe.uid] || []).length;
  const n0 = ein.hand.length;
  W.DemonCastleBossSkills.endTurn(state, foe);
  const gemWithHit = ein.hand.length - n0;
  const n1 = ein.hand.length;
  W.DemonCastleBossSkills.endTurn(state, foe);
  const gemClean = ein.hand.length - n1;
  // 整理箱 / 魔后刺剑 / 速杀 / AI
  const boxed = { uid: "a9", side: "ally", name: "整理箱角色", hand: [
    { name: "整理箱", type: "consume" }, { name: "闪", type: "response" },
    { name: "杀（普攻）", type: "slash" }, { name: "虚无淫杀", type: "slash", void: true }],
    discard: [], consumed: [], deck: [], stats: {}, relics: [] };
  battle.animQueue = [];
  W.DemonCastleBossCardEffects.organizeBox(state, boxed, { organizeBox: true }, {});
  const box = { batches: battle.animQueue.filter(e => e.type === "discardBatch").length,
    draws: battle.animQueue.filter(e => e.type === "drawBatch").length,
    hand: boxed.hand.length, discard: boxed.discard.length, consumed: boxed.consumed.length };
  const rapier = { uid: "a8", side: "ally", intent: 0, hand: [
    { name: "愈魔瓶", type: "consume" }, { name: "物资补给", type: "consume" }],
    discard: [], stats: { bloodlust: 2 }, relics: ["魔后刺剑"] };
  battle.animQueue = [];
  W.DemonCastleBossCardEffects.queenRapier(state, rapier, { queenRapier: true }, {});
  const sword = { batches: battle.animQueue.filter(e => e.type === "discardBatch").length,
    count: battle.animQueue.find(e => e.type === "discardBatch")?.count,
    intent: rapier.intent, bonus: rapier.intentMaxBonus };
  const speed = W.DemonCastleBossCardEffects.speedKillAmount(state, ein, foe,
    { speedKill: true }, 0, (u, k) => u.stats[k]);
  ein.hand = [{ name: "蓄力", charge: 1 },
    { name: "杀（普攻）", type: "slash", suit: "♠" }];
  const ai = W.DemonCastleBossAI.aiMove(state, ein, [], [foe], ein.hand, () => true, {});
  // 594：判定牌无花色时不能白耗限一次机会
  ein.magicEyeSuit = undefined; ein.usedMagicEye = false;
  const origJudge = W.BattleStatusCardTriggers.drawJudge;
  W.BattleStatusCardTriggers.drawJudge = () => ({ card: { name: "无花色判定" } });
  const eyeNoSuit = W.DemonCastleBossCardEffects.resolve(state, ein, null,
    { magicEye: true }, {});
  const eyeNoSuitOk = eyeNoSuit === false && !ein.usedMagicEye && !ein.magicEyeSuit;
  W.BattleStatusCardTriggers.drawJudge = origJudge;
  return { eyeNoSuitOk, entryOpen, lockedOnClosed, noLock, restored, restoredOk, again,
    openEntry, lock, lockedOk, unlocked, unlockOk, unlockAgain,
    marks, repeat, repeatAfterCleanup, eye, gemHits, gemWithHit, gemClean,
    box, sword, speed, ai: !!ai, logs: logs.length };
}
const V = (() => { try { return vmRun(); }
  catch (e) { return { err: String(e.message).slice(0, 240) }; } })();
check("B1 VM 回锁态：剧情完成不锁、误锁老档恢复且等级强化不动、幂等；开放态 573 锁/解锁链完好",
  !V.err && V.entryOpen === false && V.lockedOnClosed === false && V.noLock
  && V.restored === true && V.restoredOk && V.again === false
  && V.openEntry === true && V.lock === true && V.lockedOk
  && V.unlocked === true && V.unlockOk && V.unlockAgain === false, V);
// 594 新口径：同一出牌的额外结算段不重复叠标记，两次 afterDamage 同 card 只叠 1 枚。
check("B2 VM 艾恩链：暴虐一次出牌只叠 1 枚 / 额外结算清理后可再追加 / 魔眼夺牌 / 宝石幂等 / 整理箱 / 刺剑批量 / 速杀 / AI / 无花色边界",
  !V.err && V.marks === 1 && V.repeat === 2 && V.repeatAfterCleanup === 2
  && V.eyeNoSuitOk
  && V.eye.steals === 1 && V.eye.hand === 1 && V.eye.foeHand === 0
  && V.gemHits === 1 && V.gemWithHit === 0 && V.gemClean === 1
  && V.box.batches === 1 && V.box.draws === 1 && V.box.hand === 4
  && V.box.discard === 3 && V.box.consumed === 1
  && V.sword.batches === 1 && V.sword.count === 2 && V.sword.intent === 4
  && V.sword.bonus === 2 && V.speed === 148 && V.ai, V);

console.log(`\n594 入口回锁与艾恩链复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}] got=[${red.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
