// 673 三决斗牌拼杀收敛（用户「AI 被 3 个决斗牌或决斗他人，只要双方杀多 AI 会不会一直打出」）
// 与「支援」偶发界面卡顿无响应真 BUG 修复护栏。旧护栏按 412 起纪律不复用、不改写。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const S = path.join(ROOT, "src", "original");
const read = f => fs.readFileSync(f, "utf8");
const has = (s, x) => s.includes(x);
const REVERT = process.env.REVERT || "";
const INJECTS = require("./check-673-injects.js");
const f = {
  cardTactics: read(path.join(S, "battle-card-tactics.js")),
  demonEffects: read(path.join(S, "demon-castle-card-effects.js")),
  duelSlash: read(path.join(S, "card-duel-slash.js")),
  autoEnemy: read(path.join(S, "battle-auto-enemy.js")),
  tactics: read(path.join(S, "battle-ai-tactics.js")),
  specials: read(path.join(S, "battle-card-specials.js")),
  effects: read(path.join(S, "battle-combat-card-effects.js")),
  share: read(path.join(S, "battle-action-share-selection.js")),
  jamin: read(path.join(S, "tenri-jamin-combat.js")),
  krowResume: read(path.join(S, "battle-krow-repeat-resume.js")),
  catalog: read(path.join(ROOT, "tools", "qa-test-catalog.js")),
  audit475: read(path.join(ROOT, "tools", "check-475-memory-test-audit.js")),
  html: read(path.join(ROOT, "publish", "index.html")),
  pkg: read(path.join(ROOT, "electron-entry", "package.json")),
  notice: read(path.join(S, "update-notice-recent.js")),
};
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, note) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { red.push(name.slice(0, 2)); console.log(`❌ ${name}${note !== undefined ? "  ← " + JSON.stringify(note).slice(0, 320) : ""}`); }
};

// ---------- A1 三决斗牌拼杀链单调收敛 ----------
check("A1 与我一战/魔法对决 while 每轮 splice 一张合格杀、判据同源、淫斗 99 轮硬上限、动画只补出牌区",
  (f.cardTactics.match(/findIndex\(c => duelSlash\(c, card\)\)/g) || []).length === 2
  && (f.cardTactics.match(/const slash = holder\.hand\.splice\(i, 1\)\[0\];/g) || []).length === 2
  && (f.cardTactics.match(/if \(i < 0\) break;/g) || []).length === 2
  && has(f.cardTactics, 'const duelSlash = (card, duelCard) => !!window.CardDuelSlash?.isDuelSlash?.(card, duelCard);')
  && has(f.cardTactics, '(battle.played ||= []).unshift({ ...slash });')
  && has(f.duelSlash, 'return !!need && duelSlashKind(card) === need;')
  && has(f.demonEffects, "while (rounds++ < 99)")
  && has(f.demonEffects, "holder.hand.splice(holder.hand.indexOf(slash), 1)"));
// ---------- A2 AI 自动出牌上限与决斗判据同源 ----------
check("A2 autoEnemy 48 步硬上限与 AI 决斗目标 canClash 走 CardDuelSlash 单一真相源",
  has(f.autoEnemy, "const ENEMY_AUTO_PLAY_LIMIT = 48;")
  && has(f.autoEnemy, "if (guard++ >= ENEMY_AUTO_PLAY_LIMIT)")
  && has(f.autoEnemy, "record(state, `${actor.name} 的自动行动达到上限，已结束出牌阶段。`);")
  && has(f.tactics, "const canClash = (ctx, u, card, old) => window.CardDuelSlash?.duelSlashNeed?.(card)")
  && has(f.tactics, "window.CardDuelSlash.isDuelSlash(c, card)) : old(u)"));
// ---------- A3 支援补跑不再二次挂起 ----------
check("A3 673 真 BUG 修复：挂起快照去掉 _supportHandoff，补跑走即时交牌、目标改成队友并统一续跑",
  has(f.specials, "const snapshot = Object.assign({}, card, { _playedFromHand: true });")
  && has(f.specials, "delete snapshot._supportHandoff;")
  && has(f.specials, "state.battle.krowRepeatResume = { actorUid: actor.uid, targetUid: target?.uid || null, card: snapshot };")
  && has(f.specials, "if (state.battle?.locked || state.battle?.supportHandoff) return pendRepeatTactic(state, actor, target, card);")
  && has(f.effects, "if (card.support) return run(() => window.TenriJaminSkills?.useSupport")
  && has(f.jamin, "api?.card?._repeat || api?.card?._aiSupport")
  && has(f.krowResume, "const ok = specials.repeatTactic(state, actor, target, pending.card);")
  && has(f.share, "pending.targetUid = mate.uid")
  && /await window\.BattleSystem\?\.resumeInterruptedActions\?\.\(actionState\);\n    BattleSystem\.checkEnd\(actionState\);/.test(f.share));
// ---------- A4 VM 真实执行 pendRepeatTactic 快照与补跑牌载荷 ----------
const krowVm = (() => {
  try {
    const used = [];
    const box = { console, Object, Array, Math, Set, Map, JSON,
      window: { BattleLog: { add: (s, t) => s.log.push(t) },
        RelicSystem: { hasEquipped: () => true },
        BattleCardActiveRelics: () => ({}), BattleCardInteractions: () => ({}),
        BattleCardTactics: () => ({}) } };
    box.window.window = box.window;
    vm.createContext(box);
    vm.runInContext(f.specials, box, { filename: "battle-card-specials.js" });
    const ctx = { useCard: (s, a, t, c) => used.push(c) };
    const specials = box.window.BattleCardSpecials({}, ctx);
    const st = { battle: { supportHandoff: { unitUid: "a0" }, locked: false,
      krowRepeatResume: null, animQueue: [] }, log: [] };
    const actor = { uid: "a0", name: "玩家", usedKrowRecord: false };
    const target = { uid: "a1", name: "队友", hp: 100 };
    const card = { name: "支援", type: "tactic", support: true,
      _playedFromHand: true, _supportHandoff: true };
    const hung = specials.repeatTactic(st, actor, target, card);
    const snap = st.battle.krowRepeatResume?.card;
    // 模拟 resolveSupportHandoff.finish：挂起解除、补跑目标改成队友
    st.battle.supportHandoff = null;
    if (st.battle.krowRepeatResume) st.battle.krowRepeatResume.targetUid = "a1";
    const pending = st.battle.krowRepeatResume;
    st.battle.krowRepeatResume = null;
    const resumed = pending ? specials.repeatTactic(st, actor, target, pending.card) : false;
    const payload = used[0];
    return { hung, resumed, snapKeys: snap ? Object.keys(snap) : [],
      snapClean: !!snap && !Object.prototype.hasOwnProperty.call(snap, "_supportHandoff"),
      snapFlag: !!snap?._playedFromHand,
      payloadClean: !!payload && !Object.prototype.hasOwnProperty.call(payload, "_supportHandoff"),
      payloadRepeat: !!payload?._repeat, payloadSkill: !!payload?._skill,
      usedCount: used.length, usedKrowRecord: actor.usedKrowRecord };
  } catch (e) { return { err: String(e.message || e) }; }
})();
check("A4 VM 真实执行：挂起期只暂存、快照与补跑载荷都不带 _supportHandoff、补跑一次且即时结算",
  krowVm.hung === false && krowVm.resumed === true && krowVm.snapClean && krowVm.snapFlag
  && krowVm.payloadClean && krowVm.payloadRepeat && krowVm.payloadSkill
  && krowVm.usedCount === 1 && krowVm.usedKrowRecord === true, krowVm);
// ---------- A5 版本戳 / 公告 / 登记 ----------
check("A5 版本戳两处互校且 ≥751（轮次无关）/ 公告 1 期 1 条 / catalog 673 三项 / 475 计数同源",
  (() => { const a = (f.html.match(/20260915-(\d+)/) || [])[1] || "", b = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!a && a === b && Number(a) >= 751; })()
  && (f.notice.match(/title: "/g) || []).length === 1 && has(f.notice, "【新副本内容】")
  && has(f.catalog, '"check-673-duel-clash-and-support-resume.js",')
  && has(f.catalog, '"check-673-injects.js",')
  && has(f.catalog, '"test-673-duel-clash-and-support-resume-live.js",')
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && require("./qa-test-catalog.js").tests.length >= 1000);
// ---------- A6 源码红线与既有口径 ----------
check("A6 六处改动/续跑模块守 189 行硬约束、669/671 既有护栏在位、C7 即时结算口径不动",
  [f.cardTactics, f.demonEffects, f.autoEnemy, f.specials, f.share, f.jamin]
    .every(x => x.split(/\r?\n/).length <= 189)
  && has(f.effects, 'if (card.support && card._supportHandoff && actor.side === "ally")')
  && fs.existsSync(path.join(ROOT, "tools", "check-669-duel-danger.js"))
  && fs.existsSync(path.join(ROOT, "tools", "check-671-demon-castle-card-art.js")));

console.log(`\n673 三决斗牌收敛与支援补跑挂起修复护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
