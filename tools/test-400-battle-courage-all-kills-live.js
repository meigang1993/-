// 400 复查四 · 【战斗之勇】全杀牌触发专项（publish 真实 file:// + 真实 useCard 链）
// 枚举全库实体杀牌，逐一验证「使用一张实体【杀】或【与我一战」→ 摸 1 张牌」，
// 并锁死多目标牌不重复摸牌、直伤技能牌不漏、虚拟杀不触发、时停不触发。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const { dismissOpeningStory, collectErrors, startRegressionBattle } = require(
  path.join(ROOT, "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

// 全库实体杀牌（GameData 卡牌池里 isKillCard=true 且非虚拟；含基础「杀」）
const KILL_NAMES = ["杀", "魔杀", "机枪扫杀", "毒杀", "雷杀", "刺杀",
  "双重打杀", "暴走杀", "咬杀", "圣杀", "怒杀", "勒杀", "追杀", "撞杀",
  "仇杀", "火杀", "拼杀", "魔之连杀", "魅杀", "流星杀", "吸魔杀", "淫杀",
  "拳斗杀", "大乱杀",
  // 748 历史夹具同步：魔王城四张实体杀牌（6xx 数据演进后 A1 的 pool 多出 4 项）。
  "暗杀", "狂野杀", "速杀", "风杀"];

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await startRegressionBattle(page);

    // ── A. 数据源核对：脚本枚举与 GameData 实际杀牌池一致 ──
    const pool = await page.evaluate(`(() => {
      const W = window, C = W.CardUtils, gd = W.GameData || {};
      const seen = new Set(), names = [];
      const walk = v => {
        if (!v || typeof v !== "object") return;
        if (Array.isArray(v)) { v.forEach(walk); return; }
        if (v.name && (v.type || v.suits || v.price || v.power || v.text)) {
          if (!seen.has(v.name + "|" + (v.type || ""))) {
            seen.add(v.name + "|" + (v.type || ""));
            if (C.isKillCard({ name: v.name, type: v.type })) names.push(v.name);
          }
        }
        for (const k of Object.keys(v)) {
          if (["card", "cards", "reward", "deck", "shopCards", "slot"].includes(k))
            walk(v[k]);
        }
      };
      for (const k of Object.keys(gd)) walk(gd[k]);
      return names.sort();
    })()`);
    const expected = KILL_NAMES.filter(n => n !== "杀").sort();
    const missing = expected.filter(n => !pool.includes(n));
    const extra = pool.filter(n => !expected.includes(n) && n !== "杀（普攻）");
    // 基础「杀」不在静态卡牌池对象里，由 CardUtils.cloneEntity 运行时生成。
    const base = await page.evaluate(`(() => {
      const W = window, c = W.CardUtils.cloneEntity("杀", { suit: "♠" });
      return { name: c?.name, isKill: W.CardUtils.isKillCard(c),
        entity: W.CardUtils.isEntityKillCard(c) };
    })()`);
    console.log("A.pool =", JSON.stringify({ count: pool.length, missing, extra, base }));
    check("A1 脚本枚举覆盖 GameData 全部实体杀牌，基础「杀」由 cloneEntity 生成且判为实体杀",
      missing.length === 0 && extra.length === 0
      && base.name === "杀" && base.isKill === true && base.entity === true,
      { missing, extra, base });

    // ── B. 逐种杀牌真实 useCard，检查 battleCourage 事件恰好 1 个 ──
    const results = await page.evaluate(`((names) => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0],
        e = b.enemies[0], C = W.CardUtils, D = W.GameDataRoman;
      const out = [];
      for (const name of names) {
        a.ref = "roman"; a.name = "罗曼"; a.hp = 75; a.maxHp = 75;
        a.skills = D.derivedSkills.map(s => ({ ...s }));
        a.intent = 9; a.intentMaxBonus = 0; delete a.romanRageRoundNo;
        a.stats = Object.assign({}, a.stats,
          { attack: 10, bloodlust: 1, handLimit: 9 });
        a.hand = []; a.deck = Array.from({ length: 20 },
          () => C.cloneEntity("闪", { suit: "♥" }));
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u === a ? 75 : 600; u.maxHp = Math.max(u.maxHp || 0, 600);
          u.hand = u === a ? [] : []; u.noResponse = false;
          delete u.pakikiSensitive;
        });
        b.activeUid = a.uid; b.phase = 4; b.locked = false;
        b.romanRagePicker = null; b.manualDodge = null;
        b.opheliaGuard = null; b.pendingVictory = null; b.pendingDefeat = null;
        b.animQueue = []; st.log = [];
        let card, err = "";
        try {
          card = C.cloneEntity(name, { suit: "♠" });
          if (name === "淫杀") { card.pleasureKill = true; card.magicDamage = true; }
          a.hand = [C.cloneEntity("闪", { suit: "♥" }), card];
          W.BattleSystem.useCard(st, a, e, card);
        } catch (ex) { err = String(ex); }
        const evs = (b.animQueue || []).filter(x => x.type === "battleCourage");
        out.push({ name, events: evs.length,
          sameCards: evs.map(x => x.card === card),
          origDone: !!card?.battleCourageDone,
          lineCount: ((st.log || []).join("|")
            .match(/发动技能【战斗之勇】/g) || []).length,
          hpLoss: 600 - e.hp, err: err.slice(0, 90) });
      }
      return out;
    })(${JSON.stringify(KILL_NAMES)})`);
    console.log("B.results =", JSON.stringify(results.map(r => ({
      name: r.name, events: r.events, lineCount: r.lineCount,
      origDone: r.origDone, hpLoss: r.hpLoss }))));
    const bad = results.filter(r => r.events !== 1 || r.lineCount !== 1
      || r.err || r.hpLoss <= 0);
    check("B1 24 种实体杀牌：每种恰好触发 1 次【战斗之勇】且确实造成伤害",
      bad.length === 0, bad);
    check("B2 多目标杀牌（大乱杀 / 魔之连杀 / 机枪扫杀 / 流星杀）不重复摸牌",
      ["大乱杀", "魔之连杀", "机枪扫杀", "流星杀"].every(n => {
        const r = results.find(x => x.name === n);
        return r && r.events === 1 && r.lineCount === 1;
      }), results.filter(r => ["大乱杀", "魔之连杀", "机枪扫杀", "流星杀"]
        .includes(r.name)));
    check("B3 【淫杀】直伤技能牌：事件挂回原 card，只有 1 个事件（收尾标记已清）",
      (() => { const r = results.find(x => x.name === "淫杀");
        return r && r.events === 1 && r.lineCount === 1
          && r.sameCards.every(Boolean) && r.origDone === false; })(),
      results.find(x => x.name === "淫杀"));

    // ── C. 【与我一战】特判（清敌方手牌避免【看破】抵消） ──
    const duel = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0],
        e = b.enemies[0], C = W.CardUtils, D = W.GameDataRoman;
      a.skills = D.derivedSkills.map(s => ({ ...s }));
      a.intent = 9; a.intentMaxBonus = 0;
      a.hand = []; a.deck = Array.from({ length: 20 },
        () => C.cloneEntity("闪", { suit: "♥" }));
      b.allies.concat(b.enemies).forEach(u => { u.hp = 600; u.maxHp = 600;
        u.hand = []; u.noResponse = false; });
      b.activeUid = a.uid; b.phase = 4; b.locked = false;
      b.animQueue = []; st.log = [];
      const card = C.cloneEntity("与我一战", { suit: "♠" });
      a.hand = [C.cloneEntity("闪", { suit: "♥" }), card];
      W.BattleSystem.useCard(st, a, e, card);
      const evs = (b.animQueue || []).filter(x => x.type === "battleCourage");
      return { events: evs.length, done: !!card.battleCourageDone,
        log: (st.log || []).slice(0, 8).join(" | ") };
    })()`);
    console.log("C.duel =", JSON.stringify(duel));
    check("C1 【与我一战】未被抵消时触发【战斗之勇】（特判牌）",
      duel.events === 1, duel);

    // ── D. 转换杀 / 虚拟杀 / 时停 / 另一张牌 ──
    const edges = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0],
        e = b.enemies[0], C = W.CardUtils, D = W.GameDataRoman;
      const reset = () => {
        a.ref = "roman"; a.name = "罗曼"; a.hp = 75; a.maxHp = 75;
        a.skills = D.derivedSkills.map(s => ({ ...s }));
        a.intent = 9; a.intentMaxBonus = 0; delete a.romanRageRoundNo;
        a.hand = []; a.deck = Array.from({ length: 20 },
          () => C.cloneEntity("闪", { suit: "♥" }));
        b.allies.concat(b.enemies).forEach(u => { u.hp = 600; u.maxHp = 600;
          u.hand = []; u.noResponse = false; });
        b.activeUid = a.uid; b.phase = 4; b.locked = false;
        b.animQueue = []; st.log = [];
        W.MieryulaTimeStop = { isSkillDisabled: () => false };
      };
      const run = (kind) => {
        reset();
        let card;
        if (kind === "converted") {
          card = C.convertAs("杀", { name: "闪", suit: "♥" }, { suit: "♥" });
        } else if (kind === "virtual") {
          card = C.fromEntity("杀（普攻）", { suit: "♠" });
          card.virtual = true;
        } else {
          card = C.cloneEntity("杀", { suit: "♠" });
          if (kind === "timestop")
            W.MieryulaTimeStop = { isSkillDisabled: () => true };
        }
        a.hand = [C.cloneEntity("闪", { suit: "♥" }), card];
        W.BattleSystem.useCard(st, a, e, card);
        const evs = (b.animQueue || []).filter(x => x.type === "battleCourage");
        return { events: evs.length, done: !!card.battleCourageDone };
      };
      const converted = run("converted"), virtual = run("virtual"),
        timestop = run("timestop"), normal = run("normal");
      // 同一张牌「另一次使用」：出牌收尾 clearPlayFlags 必须清掉去重标记，
      // 否则牌洗回牌堆重抽后对持有者永久不再摸牌（400 复查四真 BUG）。
      reset();
      const reused = C.cloneEntity("杀", { suit: "♠" });
      reused.battleCourageDone = true;
      W.BattleCardCleanup.clearPlayFlags(reused);
      const cleared = !reused.battleCourageDone;
      a.hand = [C.cloneEntity("闪", { suit: "♥" }), reused];
      W.BattleSystem.useCard(st, a, e, reused);
      const reuseEvents = (b.animQueue || []).filter(x => x.type === "battleCourage").length;
      return { converted, virtual, timestop, normal,
        reuse: { cleared, after: reuseEvents } };
    })()`);
    console.log("D.edges =", JSON.stringify(edges));
    check("D1 转换杀（实体牌转换而来）触发战斗之勇",
      edges.converted.events === 1, edges.converted);
    check("D2 虚拟杀（普攻）不触发（描述限定「实体【杀】」）",
      edges.virtual.events === 0, edges.virtual);
    check("D3 时停被禁用时战斗之勇不发动（归属 actor）",
      edges.timestop.events === 0, edges.timestop);
    check("D4 clearPlayFlags 清 battleCourageDone，同一张牌另一次使用可再触发",
      edges.reuse.cleared === true && edges.reuse.after === 1, edges.reuse);

    // ── E. 事件消费后真的摸 1 张牌（triggerBattleCourage 效果） ──
    const effect = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0],
        C = W.CardUtils, D = W.GameDataRoman;
      a.skills = D.derivedSkills.map(s => ({ ...s }));
      a.hand = []; a.deck = [C.cloneEntity("杀", { suit: "♠" })];
      a.intent = 0; a.intentMaxBonus = 0;
      st.log = [];
      W.MieryulaTimeStop = { isSkillDisabled: () => false };
      const card = C.cloneEntity("杀", { suit: "♠" });
      const before = { hand: a.hand.length, deck: a.deck.length, intent: a.intent };
      const r = W.BattleSystem.triggerBattleCourage(st, { uid: a.uid, card });
      return { before, after: { hand: a.hand.length, deck: a.deck.length,
        intent: a.intent }, restored: !!r?.restored,
        log: (st.log || []).slice(-3).join(" | ") };
    })()`);
    console.log("E.effect =", JSON.stringify(effect));
    check("E1 战斗之勇事件消费后确实摸 1 张牌，摸到杀时恢复 1 点淫气",
      effect.after.hand === effect.before.hand + 1
      && effect.after.deck === effect.before.deck - 1
      && effect.restored === true, effect);

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n400 复查四 · 战斗之勇全杀牌触发专项  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
