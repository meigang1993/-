// 396 浏览器实机：【萌虎跑跑】改为「交给格尔达任意 1 张手牌」
// 真实 publish bundle + Chromium + 真实 GerdaSkills.allowKill / BattleCards /
// BattleStatusCards 装配，覆盖任意牌型、无手牌、待摸牌、重复指定、非格尔达目标等边界。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { dismissOpeningStory } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.join(__dirname, "..");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
const T = (name, ok, detail) => {
  R.push(!!ok);
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail !== undefined ? " — " + JSON.stringify(detail) : ""}`);
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
  await page.locator("#view").waitFor({ state: "visible" });
  await sleep(1600);
  await page.locator("[data-start-game]").click();
  await dismissOpeningStory(page);
  await page.locator(".villa-hall").waitFor({ state: "visible" });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
  ]));
  await page.waitForFunction(() => !!window.GerdaSkills?.allowKill
    && !!window.BattleCards?.put && !!window.BattleLog?.add,
  null, { timeout: 30000 });

  const out = await page.evaluate(() => {
    const W = window;
    const logs = [];
    const origLog = W.BattleLog.add;
    W.BattleLog.add = (_s, t) => { logs.push(String(t)); };
    const origNoa = W.NoaCharmSkills;
    let gained = 0;
    W.NoaCharmSkills = { onHandGained: () => { gained += 1; } };
    const origSync = W.BattleCards.syncStatusCards;
    const origLost = W.BattleCards.afterHandLost;
    let synced = 0, lost = 0;
    W.BattleCards.syncStatusCards = unit => { synced += 1; return origSync?.(unit); };
    W.BattleCards.afterHandLost = (b, unit) => { lost += 1; return origLost?.(b, unit); };

    const gerda = (uid = "gerda-live", hp = 10) => ({
      uid, ref: "gerda", side: "ally", name: "格尔达", hp,
      hand: [], skills: [{ name: "萌虎跑跑" }], discard: [], consumed: [],
    });
    const actor = (hand, uid = "src-live") => ({
      uid, side: "enemy", name: "攻击者", hp: 10,
      hand: hand.slice(), discard: [], consumed: [],
    });
    const kill = () => ({ name: "杀（普攻）", type: "slash", suit: "♠" });
    const scene = (hand, opts = {}) => {
      const g = gerda(opts.gerdaUid, opts.gerdaHp);
      const a = actor(hand, opts.actorUid);
      const battle = { allies: [g], enemies: [a], animQueue: [], played: [] };
      const state = { battle };
      const card = opts.card || kill();
      const beforeLogs = logs.length, beforeGained = gained, beforeSynced = synced, beforeLost = lost;
      const allowed = W.GerdaSkills.allowKill(state, opts.selfDamage ? g : a,
        opts.notGerda ? { ...g, ref: "other" } : g, card);
      const transfer = battle.animQueue.find(e => e.type === "stealCard");
      return {
        allowed,
        actorHand: a.hand.map(c => c.name),
        gerdaHand: g.hand.map(c => c.name),
        ownerMarks: g.hand.map(c => c.stolenFromUid || null),
        pendingMarks: g.hand.map(c => !!c._pendingDraw),
        played: battle.played.map(c => c.name),
        transfer: transfer ? {
          fromUid: transfer.fromUid, toUid: transfer.toUid,
          count: transfer.count, cardName: transfer.cards?.[0]?.name,
        } : null,
        logs: logs.slice(beforeLogs),
        hooks: {
          gained: gained - beforeGained, synced: synced - beforeSynced,
          lost: lost - beforeLost,
        },
        // 供「同一杀牌实例重复调用」场景复用
        again: () => W.GerdaSkills.allowKill(state, a, g, card),
        againGerdaHand: () => g.hand.map(c => c.name),
      };
    };

    const res = {};
    res.hasRealModule = typeof W.GerdaSkills.allowKill === "function"
      && typeof W.BattleDamageResolution === "function";
    res.tactic = scene([{ name: "战术牌", type: "tactic", suit: "♠" }]);
    res.response = scene([{ name: "闪", type: "response", suit: "♥" }]);
    res.slash = scene([{ name: "杀（牌）", type: "slash", suit: "♣" }]);
    res.status = scene([{ name: "麻痹", type: "status", suit: "♦" }]);
    res.empty = scene([]);
    res.pendingOnly = scene([{ name: "待摸牌", type: "tactic", _pendingDraw: true }]);
    res.notGerda = scene([{ name: "战术牌", type: "tactic" }], { notGerda: true });
    res.notKill = scene([{ name: "战术牌", type: "tactic" }], { card: { name: "看破", type: "response" } });
    res.selfDamage = scene([{ name: "战术牌", type: "tactic" }], { selfDamage: true });
    res.deadGerda = scene([{ name: "战术牌", type: "tactic" }], { gerdaHp: 0 });
    // 同一张【杀】实例重复指定：第二次不应再交牌
    const paidScene = (() => {
      const g = gerda("gerda-paid"), a = actor([{ name: "牌A", type: "tactic" }, { name: "牌B", type: "tactic" }]);
      const battle = { allies: [g], enemies: [a], animQueue: [], played: [] };
      const state = { battle }, card = kill();
      const first = W.GerdaSkills.allowKill(state, a, g, card);
      const second = W.GerdaSkills.allowKill(state, a, g, card);
      const other = W.GerdaSkills.allowKill(state, a, g, kill()); // 另一张杀牌实例
      return { first, second, other, gerdaHand: g.hand.map(c => c.name) };
    })();
    res.paid = paidScene;
    // 不同格尔达目标：另一张杀牌实例仍要交牌
    res.otherGerda = scene([{ name: "牌C", type: "tactic" }], { gerdaUid: "gerda-other" });

    W.BattleLog.add = origLog;
    W.NoaCharmSkills = origNoa;
    W.BattleCards.syncStatusCards = origSync;
    W.BattleCards.afterHandLost = origLost;
    return res;
  });

  T("A01 真实 publish bundle 已装配 GerdaSkills / BattleDamageResolution", out.hasRealModule);
  const common = (label, s, cardName) => {
    T(`A02 ${label}：任意类型手牌可交，【杀】生效`, s.allowed === true, s.allowed);
    T(`A03 ${label}：牌进格尔达手牌、离开来源`, s.gerdaHand.includes(cardName)
      && !s.actorHand.includes(cardName), { gerda: s.gerdaHand, actor: s.actorHand });
    T(`A04 ${label}：标明原主 + 待摸标记`, s.ownerMarks[0] === "src-live" && s.pendingMarks[0] === true,
      { owner: s.ownerMarks, pending: s.pendingMarks });
    T(`A05 ${label}：一条 stealCard 动画，不进弃置区`, !!s.transfer
      && s.transfer.cardName === cardName && s.transfer.fromUid === "src-live"
      && s.transfer.toUid.startsWith("gerda") && s.transfer.count === 1
      && s.played.length === 0, { transfer: s.transfer, played: s.played });
    T(`A06 ${label}：交牌日志与新口径一致`, s.logs.some(x => x.includes("交给格尔达了一张"))
      && !s.logs.some(x => x.includes("额外弃置")), s.logs);
    T(`A07 ${label}：获得/状态牌/失去手牌三个钩子各触发一次`,
      s.hooks.gained === 1 && s.hooks.synced === 1 && s.hooks.lost === 1, s.hooks);
  };
  common("战术牌", out.tactic, "战术牌");
  T("A08 响应牌仍可交（不再限定只有响应牌）", out.response.allowed === true
    && out.response.gerdaHand.includes("闪"));
  T("A09 杀牌可交", out.slash.allowed === true && out.slash.gerdaHand.includes("杀（牌）"));
  T("A10 状态牌可交（任意一张牌）", out.status.allowed === true
    && out.status.gerdaHand.includes("麻痹") && out.status.hooks.synced === 1);
  T("A11 来源无手牌 → 【杀】无效且不交牌", out.empty.allowed === false
    && out.empty.gerdaHand.length === 0
    && out.empty.logs.some(x => x.includes("没有可交给格尔达的手牌")), out.empty.logs);
  T("A12 待摸牌不可交 → 【杀】无效", out.pendingOnly.allowed === false
    && out.pendingOnly.gerdaHand.length === 0);
  T("A13 非格尔达目标 / 非杀牌 / 自伤 / 已阵亡格尔达均放行且不交牌",
    [out.notGerda, out.notKill, out.selfDamage, out.deadGerda].every(s => s.allowed === true
      && s.gerdaHand.length === 0 && !s.transfer),
    [out.notGerda, out.notKill, out.selfDamage, out.deadGerda].map(s => s.allowed));
  T("A14 同一张【杀】实例对同一格尔达最多交一次", out.paid.first === true
    && out.paid.second === true && out.paid.gerdaHand.filter(n => n === "牌A").length === 1,
    out.paid);
  T("A15 另一张【杀】实例仍会再交一张", out.paid.other === true
    && out.paid.gerdaHand.includes("牌B"), out.paid.gerdaHand);
  T("A16 不同格尔达目标独立计费", out.otherGerda.allowed === true
    && out.otherGerda.transfer?.toUid === "gerda-other");
  // 真实伤害链仍调用 allowKill（压缩产物同源）
  const rules = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-rules.min.js"), "utf8");
  T("A17 battle-rules 压缩产物伤害链仍接 GerdaSkills.allowKill",
    rules.includes("GerdaSkills?.allowKill") && rules.includes("killInvalidated:!0"));
  T("A18 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));

  await browser.close();
  console.log(`396 萌虎跑跑任意一张手牌 · 实机  通过 ${R.filter(Boolean).length} / ${R.length}`);
  if (R.some(x => !x)) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
