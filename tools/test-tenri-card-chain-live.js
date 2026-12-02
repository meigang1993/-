// 313 研究所 4 张牌 / 连锁机制 / 杀牌成本 / 肉欲之欢浏览器实机矩阵。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
const URL = "file://" + path.join(ROOT, "publish/index.html");
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.addInitScript(() => { try { Object.defineProperty(navigator, "onLine", { get: () => false, configurable: true }); } catch (e) {} });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData, null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([window.GameBundles.load("battle"), window.GameBundles.load("hall"), window.GameBundles.load("dungeon")]));
  await page.waitForFunction(() => !!window.BattleSystem && !!window.BattleCardResumeState && !!window.TenriJaminSkills
    && !!window.TenriPakikiSkills && !!window.BattleCombatPakikiHooks && !!window.CatherineSkills
    && !!window.GuestAilengSkills && !!window.EnemyKillHooks && !!window.GameDataCards, null, { timeout: 30000 });
  const r = await page.evaluate(() => {
    const W = window, OLD = "杀" + "意", log = [];
    const addLog = (s, t) => { (s.log ||= []).push(t); log.push(t); };
    W.BattleLog = { add: addLog };
    W.BattleLines = { skill: (s, u, name) => addLog(s, `${u?.name || ""} 台词:${name}`) };
    const mk = (uid, side, extra = {}) => Object.assign({ uid, side, name: uid, ref: uid, hp: 300, maxHp: 300,
      gender: "female", intent: 2, stats: { attack: 40, magic: 52, speed: 20, maxHp: 300, bloodlust: 2, handLimit: 5 },
      hand: [], deck: [], discard: [], consumed: [], statuses: [], skills: [], battleRelics: [] }, extra);
    const state = (allies, enemies, extra = {}) => ({ log: [], battle: Object.assign({ allies, enemies, turn: 1, phase: 4,
      activeUid: allies[0]?.uid, locked: false, animQueue: [], played: [], battleLog: [], combo: 0, performance: {} }, extra) });
    W.state = null;
    const out = {};
    // 数据：6 张研究所牌 + 24 张杀牌文案 + 旧资源名
    const codex = W.GameDataCards.cardCodex || [];
    const unique = [...new Map(codex.map(c => [c.name, c])).values()];
    const slash = unique.filter(c => c.type === "slash");
    out.data = { names: ["嘲讽", "支援", "淫杀", "零头小利", "拳斗杀", "大乱杀"].map(n => unique.some(c => c.name === n)),
      slash: slash.length, missingCost: slash.filter(c => !/淫气/.test(c.text || "")).map(c => c.name),
      oldTerm: codex.some(c => JSON.stringify(c).includes(OLD)) };
    // 提示锁：paused 判据与 BattleSystem 续跑入口
    const paused = W.BattleCardResumeState().paused;
    out.pause = { none: paused({}), support: paused({ supportHandoff: {} }),
      profit: paused({ pakikiProfitPicker: {} }), drill: paused({ ailengDrillPicker: {} }),
      resumeExport: typeof W.BattleSystem.resumeInterruptedActions === "function" };
    // 嘲讽：空手目标拒绝、无杀弃牌、有杀强制单体杀免淫气
    let actor = mk("a", "ally"), empty = mk("e0", "enemy", { hand: [] }), armed = mk("e1", "enemy",
      { hand: [{ name: "杀（普攻）", type: "slash", scale: "attack", suit: "♠" }] });
    let st = state([actor], [empty, armed]); W.state = st;
    let tauntUses = [];
    W.TenriJaminSkills.useTaunt(st, actor, empty, { useCard: (...x) => tauntUses.push(x) });
    out.tauntEmpty = { log: st.log.slice(), uses: tauntUses.length };
    let noKill = mk("e2", "enemy", { hand: [{ name: "蓄力", type: "tactic", suit: "♣" }] });
    st = state([actor], [noKill]); W.state = st;
    W.TenriJaminSkills.useTaunt(st, actor, noKill, { useCard: () => {} });
    out.tauntDiscard = { hand: noKill.hand.length, discard: noKill.discard.length, log: st.log.slice() };
    actor = mk("a", "ally"); armed = mk("e1", "enemy", { hand: [{ name: "杀（普攻）", type: "slash", scale: "attack", suit: "♠" }] });
    st = state([actor], [armed]); W.state = st; tauntUses = [];
    W.TenriJaminSkills.useTaunt(st, actor, armed, { useCard: (s, u, t, c) => tauntUses.push({ uid: u.uid, target: t.uid, name: c.name, free: !!c.noIntentCost }) });
    out.tauntSlash = tauntUses;
    // 支援：任意指定牌 + 标准 giveCards 字段
    actor = mk("a", "ally", { hand: [{ name: "闪", type: "response", suit: "♥" }, { name: "桃", type: "consume", suit: "♣" }] });
    const mate = mk("mate", "ally");
    st = state([actor, mate], []); W.state = st;
    const chosen = actor.hand[1];
    W.TenriJaminSkills.useSupport(st, actor, mate, { card: { _supportCard: chosen } });
    out.support = { actorHand: actor.hand.length, mateHas: mate.hand.includes(chosen),
      anim: st.battle.animQueue[0] || {}, log: st.log.slice() };
    // 淫杀：魔力快乐伤害 + 敏感翻倍
    actor = mk("p", "enemy", { side: "enemy" }); const target = mk("t", "ally");
    st = state([target], [actor]); W.state = st; const hits = [];
    // 336 起【淫杀】走统一 damage 链（不再是 directDamage）；夹具必须同时提供
    // damage/directDamage 且返回 hpLoss，否则 hits 为空、敏感标记也挂不上。
    const api = {
      damage: (s, t, amount) => { hits.push(amount); return { hpLoss: amount }; },
      directDamage: (s, t, amount) => { hits.push(amount); return { hpLoss: amount }; },
    };
    const pk = { name: "淫杀", type: "slash", pleasureKill: true, suit: "♥" };
    W.TenriPakikiSkills.useSkillCard(st, actor, target, pk, api);
    W.TenriPakikiSkills.useSkillCard(st, actor, target, pk, api);
    out.pleasure = { hits, sensitive: target.pakikiSensitive || 0 };
    // 零头小利：玩家 3 选 1 / AI 自结算 / repeatTactic 接入
    actor = mk("u", "ally", { deck: [{ name: "杀", type: "slash" }, { name: "闪", type: "response" }, { name: "桃", type: "consume" }] });
    st = state([actor], []); W.state = st;
    W.TenriPakikiSkills.useSkillCard(st, actor, actor, { name: "零头小利", type: "tactic", smallProfit: true });
    const picker = st.battle.pakikiProfitPicker;
    const resolved = W.TenriPakikiSkills.resolvePakikiProfit(st, 0);
    out.profitPlayer = { shown: picker?.cards?.length, resolved, hand: actor.hand.length,
      discard: actor.discard.length, locked: st.battle.locked };
    const ai = mk("ai", "enemy", { deck: [{ name: "杀", type: "slash" }, { name: "闪", type: "response" }, { name: "桃", type: "consume" }] });
    st = state([], [ai]); W.state = st; const before = ai.hand.length;
    W.TenriPakikiSkills.useSkillCard(st, ai, ai, { name: "零头小利", type: "tactic", smallProfit: true });
    out.profitAI = { gain: ai.hand.length - before, discard: ai.discard.length, picker: !!st.battle.pakikiProfitPicker };
    ai.deck = [{ name: "杀", type: "slash" }, { name: "闪", type: "response" }, { name: "桃", type: "consume" }];
    ai.hand = []; ai.discard = []; let repeats = 0;
    st = state([], [ai]); W.state = st;
    W.BattleCombatPakikiHooks.handleSkillCard(st, ai, ai, { name: "零头小利", type: "tactic", smallProfit: true },
      { repeatTactic: () => { repeats += 1; } });
    out.profitRepeat = repeats;
    // 知识吸收：友方已结算实体战术牌
    actor = mk("a", "ally"); const cath = mk("c", "ally", { ref: "catherine", skills: [{ name: "知识吸收" }] });
    const used = { name: "支援", type: "tactic", suit: "♥" }; actor.discard.push(used);
    st = state([actor, cath], []); W.state = st;
    W.CatherineSkills.afterCardPlayed(st, actor, used);
    out.absorb = { cathHas: cath.hand.includes(used), actorDiscard: actor.discard.length, log: st.log.slice() };
    // 战斗演练：实体战术牌弹提示、点队友交出、解锁
    actor = mk("aileng", "ally", { ref: "aileng", skills: [{ name: "战斗演练" }] });
    const receiver = mk("rec", "ally"); const drillCard = { name: "零头小利", type: "tactic", suit: "♣" };
    actor.discard.push(drillCard);
    st = state([actor, receiver], []); W.state = st;
    W.GuestAilengSkills.afterCardPlayed(st, actor, drillCard);
    const opened = !!st.battle.ailengDrillPicker && st.battle.locked === true;
    const ok = W.GuestAilengSkills.resolveBattleDrill(st, receiver.uid);
    out.drill = { opened, ok, receiverHas: receiver.hand.some(c => c.name === drillCard.name),
      picker: !!st.battle.ailengDrillPicker, locked: st.battle.locked };
    // 肉欲之欢：单体杀触发、群体杀不触发
    const lines = []; W.BattleLines = { skill: (s, u, name) => lines.push(name) };
    const hooks = W.EnemyKillHooks({ black: () => false, hasSkill: () => false, drawJudge: () => ({ card: { suit: "♠" }, success: false }) });
    const krow = mk("krow", "enemy", { ai: "krow_doctor" }); const female = mk("f", "ally", { gender: "female" });
    st = state([female], [krow]); W.state = st;
    const single = { name: "杀（普攻）", type: "slash", scale: "attack" };
    const sweep = { name: "机枪扫杀", type: "slash", sweep: true, targetless: true };
    hooks.beforeKillTargeted(st, krow, female, single, { targetOnly: true });
    hooks.beforeKillTargeted(st, krow, female, sweep, { targetOnly: true });
    out.krow = { single: !!single.krowFemaleTarget, sweep: !!sweep.krowFemaleTarget, lines };
    return out;
  });
  await browser.close();
  const results = []; const T = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });
  T("01 研究所 6 张牌全部注册，24 张杀牌文案写明淫气且旧资源名零残留",
    r.data.names.every(Boolean) && r.data.slash === 24 && !r.data.missingCost.length && !r.data.oldTerm, r.data);
  T("02 支援 / 零头小利 / 战斗演练提示锁串行化，BattleSystem 暴露续跑入口",
    !r.pause.none && r.pause.support && r.pause.profit && r.pause.drill && r.pause.resumeExport, r.pause);
  T("03 嘲讽：空手目标拒绝且不改挑别人", /目标没有手牌/.test(r.tauntEmpty.log.join("")) && !r.tauntEmpty.uses, r.tauntEmpty);
  T("04 嘲讽：目标无实体单体杀则弃其 1 张手牌", r.tauntDiscard.hand === 0 && r.tauntDiscard.discard === 1, r.tauntDiscard);
  T("05 嘲讽：目标有单体杀则强制使用且免淫气", r.tauntSlash.length === 1 && r.tauntSlash[0].free && r.tauntSlash[0].name === "杀（普攻）", r.tauntSlash);
  T("06 支援：指定第 2 张手牌给其他队友，giveCards 标准字段齐备",
    r.support.mateHas && r.support.actorHand === 1 && r.support.anim.fromUid === "a" && r.support.anim.toUid === "mate", r.support);
  T("07 淫杀：魔力值快乐伤害，敏感后再翻倍并施加 2 回合标记",
    JSON.stringify(r.pleasure.hits) === JSON.stringify([52, 104]) && r.pleasure.sensitive === 2, r.pleasure);
  T("08 零头小利：玩家 3 选 1，剩余 2 张入弃牌堆并解锁",
    r.profitPlayer.shown === 3 && r.profitPlayer.resolved && r.profitPlayer.hand === 1 && r.profitPlayer.discard === 2 && !r.profitPlayer.locked, r.profitPlayer);
  T("09 零头小利：AI 自结算不丢牌、不弹玩家选牌框",
    r.profitAI.gain === 1 && r.profitAI.discard === 2 && !r.profitAI.picker, r.profitAI);
  T("10 零头小利成功结算后调用 repeatTactic，接上克罗研究记录", r.profitRepeat === 1, r.profitRepeat);
  T("11 知识吸收：友方已结算实体战术牌回到凯瑟琳手牌",
    r.absorb.cathHas && r.absorb.actorDiscard === 0, r.absorb);
  T("12 战斗演练：实体战术牌先弹提示，点队友后交出并解锁",
    r.drill.opened && r.drill.ok && r.drill.receiverHas && !r.drill.picker && !r.drill.locked, r.drill);
  T("13 肉欲之欢：单体杀触发、群体杀不触发", r.krow.single && !r.krow.sweep && r.krow.lines.includes("肉欲之欢"), r.krow);
  T("14 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));
  const failed = results.filter(x => !x.ok);
  console.log(`研究所卡牌 / 连锁机制 · 实机矩阵  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name}${x.detail ? " — " + JSON.stringify(x.detail) : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
