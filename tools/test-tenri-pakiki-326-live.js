// 326 浏览器实机：真实 publish bundle 装配 → 梦红判 / AI 响应决策 / 敏感标记三项全链路。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const URL = "file://" + path.join(ROOT, "publish/index.html");
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, "onLine", { get: () => false, configurable: true }); }
    catch (e) { /* ignore */ }
  });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData,
    null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
  ]));
  await page.waitForFunction(() => !!window.TenriPakikiSkills
    && !!window.TenriPakikiAIResponse && !!window.BattleCardCounterInteractions
    && !!window.BattleDamageResolution && !!window.CardUtils, null, { timeout: 30000 });
  await page.waitForTimeout(150);

  const out = await page.evaluate(() => {
    const W = window, S = W.TenriPakikiSkills, R = {};
    const mk = (uid, side, extra) => Object.assign({
      uid, side, name: uid, ref: uid, hp: 300, maxHp: 300, block: 0, intent: 2,
      gender: "female", stats: { attack: 40, magic: 52, speed: 30, maxHp: 300,
        bloodlust: 2, handLimit: 5 },
      hand: [], deck: [], discard: [], consumed: [], statuses: [], battleRelics: [],
    }, extra || {});
    const pakiki = (extra) => mk("p", "enemy",
      Object.assign({ ref: "tenri_pakiki", name: "帕琦琦" }, extra || {}));
    const mkState = (allies, enemies, extra) => ({ log: [], settings: {},
      battle: Object.assign({ allies, enemies, turn: 7, phase: 4,
        activeUid: allies[0]?.uid, locked: false, animQueue: [], played: [],
        combo: 0 }, extra || {}) });
    // window.state 是只读 getter：不能整体替换（会破坏模块闭包造成假红），
    // 必须就地改字段，让 window.state.battle 与传入各模块的 st.battle 同引用。
    const set = st => {
      const cur = W.state || {};
      try {
        cur.battle = st.battle; cur.log = st.log;
        cur.settings = st.settings || {};
      } catch (e) { /* 极端只读场景忽略 */ }
      return st;
    };

    // ---- 00 装配 / 描述 ----
    const jamin = (W.GameData.enemies.tenri_institute || [])
      .find(e => e.id === "tenri_pakiki");
    const dream = (jamin?.skills || []).find(x => x.name === "快乐梦境");
    R.boot = {
      aiResponse: typeof W.TenriPakikiAIResponse.allowResponse,
      allow: typeof S.allowResponse, voids: typeof S.dreamVoidsCard,
      pleasureAmount: typeof S.pleasureAmount,
      dreamText: dream?.text || "",
      noSkipText: !/跳过其出牌阶段|并跳过出牌阶段/.test(dream?.text || ""),
    };
    const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
    R.tip = { noSkip: !/跳过出牌阶段/.test(
      W.GameUIBattleUnitStatus?.statusIcons?.(
        { statuses: ["梦"], pakikiSensitive: 0 }, { esc }) || "") };

    // ---- 01 梦红判：只伤害不跳过（真实 prepare + 真实 drawJudge 桩）----
    {
      const p = pakiki();
      const a = mk("a", "ally", { statuses: ["梦"],
        pakikiDream: { sourceUid: "p", sourceSide: "enemy", sourceName: "帕琦琦" } });
      const st = mkState([a], [p]); set(st);
      const logs = [], hits = [];
      const origLog = W.BattleLog?.add, origJudge = W.BattleStatusCardTriggers?.drawJudge;
      if (W.BattleLog) W.BattleLog.add = (s, t) => logs.push(t);
      if (W.BattleStatusCardTriggers)
        W.BattleStatusCardTriggers.drawJudge = () =>
          ({ card: { suit: "♥", name: "红判" }, success: true });
      S.prepare(st, a, { directDamage: (ss, t, amt) => hits.push({ uid: t.uid, amt }) });
      if (W.BattleLog) W.BattleLog.add = origLog;
      if (W.BattleStatusCardTriggers) W.BattleStatusCardTriggers.drawJudge = origJudge;
      R.red = { hits, skip: !!a.skipPlayPhase, reason: a.skipPlayReason || "",
        stamp: a.pakikiDreamSkipTurn, dreamKept: !!a.pakikiDream,
        statusKept: a.statuses.includes("梦"),
        logNoSkip: !logs.some(t => /跳过其出牌阶段/.test(t)) };
    }

    // ---- 02 敏感标记：淫杀 / 红判 / 黑判 / 阵亡 / 计时 ----
    {
      const p = pakiki();
      const a = mk("a", "ally");
      const st = mkState([a], [p]); set(st);
      const hits = [];
      // 335：实体【淫杀】走统一伤害链，夹具补 damage stub（返回 hpLoss 驱动敏感门控）。
      const api = {
        damage: (ss, t, amt) => { hits.push(amt); return { hpLoss: amt }; },
        directDamage: (ss, t, amt) => { hits.push(amt); return { hpLoss: amt }; },
      };
      S.usePleasureKill(st, p, a, { name: "淫杀", pleasureKill: true }, api);
      S.usePleasureKill(st, p, a, { name: "淫杀", pleasureKill: true }, api);
      R.sensitive = { hits, mark: a.pakikiSensitive,
        status: a.statuses.includes("敏感") };
      // 红判/黑判翻倍
      const red = mk("red", "ally", { hp: 400, pakikiSensitive: 2,
        statuses: ["梦", "敏感"],
        pakikiDream: { sourceUid: "p", sourceName: "帕琦琦" },
        deck: [{ name: "红判", suit: "♥" }] });
      const st2 = mkState([red], [p]); set(st2);
      const rh = [];
      const origJudge = W.BattleStatusCardTriggers?.drawJudge;
      if (W.BattleStatusCardTriggers)
        W.BattleStatusCardTriggers.drawJudge = () =>
          ({ card: { suit: "♥", name: "红判" }, success: true });
      S.prepare(st2, red, { directDamage: (ss, t, amt) => rh.push(amt) });
      const p2 = pakiki({ pakikiSensitive: 2, statuses: ["敏感"] });
      const black = mk("black", "ally", { statuses: ["梦"],
        pakikiDream: { sourceUid: "p", sourceName: "帕琦琦" },
        deck: [{ name: "黑判", suit: "♠" }] });
      const st3 = mkState([black], [p2]); set(st3);
      const bh = [];
      if (W.BattleStatusCardTriggers)
        W.BattleStatusCardTriggers.drawJudge = () =>
          ({ card: { suit: "♠", name: "黑判" }, success: true });
      S.prepare(st3, black, { directDamage: (ss, t, amt) => bh.push(amt) });
      if (W.BattleStatusCardTriggers) W.BattleStatusCardTriggers.drawJudge = origJudge;
      R.sensitive.redHit = rh; R.sensitive.blackHit = bh;
      // 计时归零
      const t = mk("t", "ally", { pakikiSensitive: 2, statuses: ["敏感"] });
      const st4 = mkState([t], [p]); set(st4);
      S.prepare(st4, t, { directDamage: () => {} });
      S.prepare(st4, t, { directDamage: () => {} });
      R.sensitive.timer = { left: t.pakikiSensitive,
        status: t.statuses.includes("敏感") };
      // 打死不挂
      const victim = mk("v", "ally", { hp: 10 });
      const st5 = mkState([victim], [p]); set(st5);
      S.usePleasureKill(st5, p, victim, { name: "淫杀", pleasureKill: true },
        { damage: (ss, target, amt) => { target.hp -= amt; return { hpLoss: amt }; } });
      R.sensitive.dead = { hp: victim.hp, mark: victim.pakikiSensitive || 0,
        status: victim.statuses.includes("敏感") };
    }

    // ---- 03 AI 决策矩阵（真实模块）----
    {
      const p = pakiki(), mate = mk("mate", "enemy"), a = mk("a", "ally");
      const st = mkState([a], [p]); set(st);
      const single = { name: "杀（普攻）", type: "slash" };
      const aoe = { name: "机枪扫杀", type: "slash", sweep: true, targetless: true };
      a.pakikiDream = { sourceUid: "p" };
      const dreamVoid = S.allowResponse(st, a, p, single, "counter");
      const dreamOther = S.allowResponse(st, a, mate, single, "counter");
      delete a.pakikiDream;
      const noDream = S.allowResponse(st, a, p, single, "counter");
      st.battle.enemies = [p, mate];
      const aoeWithAlly = S.allowResponse(st, a, p, aoe, "counter");
      st.battle.enemies = [p];
      const aoeAlone = S.allowResponse(st, a, p, aoe, "counter");
      st.battle.enemies = [mk("other", "enemy")];
      const noPakiki = S.allowResponse(st, a, st.battle.enemies[0], aoe, "counter");
      R.ai = { dreamVoid, dreamOther, noDream, aoeWithAlly, aoeAlone, noPakiki };
    }

    // ---- 04 真实 counterTactic：看破确实被省下 ----
    {
      const logs = [];
      const M = W.BattleCardCounterInteractions(
        { nextAnim: () => 1 }, { useCard: () => {} },
        { log: (s, t) => logs.push(t) });
      const tactic = { name: "迷雾", type: "tactic" };
      const a = mk("a", "ally");
      const run = (dream, alone) => {
        const p = pakiki({ hand: [{ name: "看破", type: "response", counterTactic: true }] });
        const enemies = alone ? [p] : [p, mk("mate", "enemy")];
        const st = mkState([a], enemies); set(st);
        if (dream) a.pakikiDream = { sourceUid: "p" }; else delete a.pakikiDream;
        logs.length = 0;
        const ok = M.counterTactic(st, a, p, tactic);
        return { ok, used: logs.some(t => /使用看破/.test(t)), hand: p.hand.length };
      };
      R.counter = { dream: run(true, false), plain: run(false, false) };
    }

    // ---- 05 真实自动闪链：梦无效化的牌不打【闪】 ----
    {
      const origLolita = W.BattleWhiteLolita, origMods = W.BattleDamageResolutionModifiers,
        origRuins = W.RuinsRelicEffects;
      W.BattleWhiteLolita = () => ({ triggerWhiteLolita: () => {} });
      W.BattleDamageResolutionModifiers = () => ({
        compute: (state, target, amount, source, actor) => ({ amount, source, actor,
          effectiveActor: actor, tsBlocked: false, tsInStopped: false }),
      });
      W.RuinsRelicEffects = { missileLauncherBlock: () => true,
        beforeResponseCheck: () => {} };
      let dodges = 0, hits = 0;
      const D = W.BattleDamageResolution({
        deps: { isKillCard: c => W.CardUtils.isKillCard(c) },
        utils: { queueAttackAnim: () => {} },
        needsResponse: c => c?.type === "slash",
        canDodge: (c, resp) => resp?.name === "闪",
        getResponseApi: () => ({
          shouldManualDodge: () => false, queueManualDodge: () => {},
          autoDodge: () => { dodges += 1; return true; },
        }),
        getHitWithoutDodge: () => () => { hits += 1; return { dodged: false, hpLoss: 10 }; },
      });
      const a = mk("a", "ally");
      const flash = dream => {
        dodges = 0; hits = 0;
        const p = pakiki({ hand: [{ name: "闪", type: "response" }] });
        const st = mkState([a], [p]); set(st);
        if (dream) a.pakikiDream = { sourceUid: "p" }; else delete a.pakikiDream;
        D.resolveDamage(st, p, 30, "杀", a, { name: "杀（普攻）", type: "slash" });
        return { dodges, hits };
      };
      R.dodge = { dream: flash(true), plain: flash(false) };
      W.BattleWhiteLolita = origLolita;
      W.BattleDamageResolutionModifiers = origMods;
      W.RuinsRelicEffects = origRuins;
    }
    return R;
  });

  // ---- 断言 ----
  check("326 模块装配：allowResponse / dreamVoidsCard / pleasureAmount 全部导出",
    out.boot.aiResponse === "function" && out.boot.allow === "function"
    && out.boot.voids === "function" && out.boot.pleasureAmount === "function",
    out.boot);
  check("【快乐梦境】描述与徽章 tip 均不再写「跳过出牌阶段」",
    out.boot.noSkipText && out.tip.noSkip,
    { text: out.boot.dreamText.slice(-60), tip: out.tip });
  check("梦红判只造成 52 点快乐伤害：不写 skip / reason / 回合戳，梦标记保留",
    out.red.hits.length === 1 && out.red.hits[0].amt === 52
    && !out.red.skip && !out.red.reason && out.red.stamp === undefined
    && out.red.dreamKept && out.red.statusKept && out.red.logNoSkip,
    out.red);
  check("敏感实际效果①【淫杀】52 → 104 并挂 2 回合徽章",
    JSON.stringify(out.sensitive.hits) === "[52,104]"
    && out.sensitive.mark === 2 && out.sensitive.status, out.sensitive);
  check("敏感实际效果②快乐梦境红判 104 / 黑判 80（326 修复前不翻倍）",
    JSON.stringify(out.sensitive.redHit) === "[104]"
    && JSON.stringify(out.sensitive.blackHit) === "[80]",
    { red: out.sensitive.redHit, black: out.sensitive.blackHit });
  check("敏感实际效果③ 2 回合递减归零清徽章；被打死的目标不挂敏感",
    out.sensitive.timer.left === 0 && !out.sensitive.timer.status
    && out.sensitive.dead.hp <= 0 && out.sensitive.dead.mark === 0
    && !out.sensitive.dead.status, out.sensitive);
  check("AI 决策① 梦无效化的牌不响应，打队友 / 不带梦 / 帕琦琦不在场均放行",
    out.ai.dreamVoid === false && out.ai.dreamOther === true
    && out.ai.noDream === true && out.ai.noPakiki === true, out.ai);
  check("AI 决策② AOE 有其它存活友方才用响应牌，孤身留牌",
    out.ai.aoeWithAlly === true && out.ai.aoeAlone === false, out.ai);
  check("真实看破链：带梦无效化不用看破、不带梦正常用掉看破",
    out.counter.dream.ok === false && !out.counter.dream.used
    && out.counter.dream.hand === 1 && out.counter.plain.ok === true
    && out.counter.plain.used && out.counter.plain.hand === 0, out.counter);
  check("真实自动闪链：梦无效化的牌不打【闪】，普通杀正常打",
    out.dodge.dream.dodges === 0 && out.dodge.dream.hits === 1
    && out.dodge.plain.dodges === 1 && out.dodge.plain.hits === 0, out.dodge);

  // ---- 实机矩阵渲染图（真实 bundle 数据）----
  const shot = await page.evaluate(r => {
    const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/"/g, "&quot;");
    const row = (name, value, ok) => `<div class="row ${ok ? "ok" : "bad"}"><span>${esc(name)}</span><b>${esc(value)}</b><i>${ok ? "✓" : "✗"}</i></div>`;
    const style = document.createElement("style");
    style.textContent = `
      #s326{position:fixed;inset:0;z-index:99999;box-sizing:border-box;padding:26px 32px;
        background:linear-gradient(150deg,#2b0b33 0%,#170a24 60%,#0f0719 100%);
        font-family:"WenQuanYi Micro Hei","Microsoft YaHei",sans-serif;color:#f6e8fa}
      #s326 h2{margin:0 0 4px;font-size:23px;color:#ffb3e6;letter-spacing:1px}
      #s326 .sub{font-size:12px;color:#d4a9d8;margin-bottom:16px}
      #s326 .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
      #s326 .card{background:rgba(255,255,255,.055);border:1px solid rgba(255,170,225,.24);
        border-radius:14px;padding:13px 15px}
      #s326 .cap{font-size:13px;font-weight:800;color:#ffd2f0;margin-bottom:10px;
        padding-bottom:7px;border-bottom:1px solid rgba(255,170,225,.18)}
      #s326 .row{display:flex;align-items:center;gap:8px;font-size:11.5px;
        padding:5px 0;border-bottom:1px dashed rgba(255,255,255,.07)}
      #s326 .row:last-child{border-bottom:none}
      #s326 .row span{flex:1;color:#e9cbe9;line-height:1.45}
      #s326 .row b{font-size:12px;color:#ffe9a8;white-space:nowrap}
      #s326 .row i{font-style:normal;font-size:13px;width:16px;text-align:center}
      #s326 .row.ok i{color:#7dffb2} #s326 .row.bad i{color:#ff7b9c}
      #s326 .foot{margin-top:14px;font-size:11.5px;color:#b9d8ff;line-height:1.8;
        background:rgba(120,170,255,.08);border-radius:10px;padding:10px 14px}
    `;
    document.head.appendChild(style);
    const root = document.createElement("div"); root.id = "s326";
    root.innerHTML = `<h2>326 · 梦 / 帕琦琦 AI / 敏感</h2>
      <div class="sub">真实 publish bundle 全链路实测 · ${new Date().toLocaleString("zh-CN", { hour12: false })}</div>
      <div class="grid">
        <div class="card"><div class="cap">① 梦红判：取消跳过出牌阶段</div>
          ${row("红判快乐伤害", r.red.hits.map(h => h.amt).join(" / ") + " 点", r.red.hits[0]?.amt === 52)}
          ${row("skipPlayPhase / reason / 回合戳", "全部未写入", !r.red.skip && !r.red.reason && r.red.stamp === undefined)}
          ${row("「梦」标记与徽章", "判定后保留", r.red.dreamKept && r.red.statusKept)}
          ${row("战报不再写跳过", "已同步", r.red.logNoSkip)}
          ${row("技能描述 / 徽章 tip", "已删跳过文案", r.noSkipText && r.tip.noSkip)}
        </div>
        <div class="card"><div class="cap">② 帕琦琦 AI 响应牌决策</div>
          ${row("带梦 · 牌本会被无效化", "不使用响应牌", r.ai.dreamVoid === false)}
          ${row("带梦 · 打帕琦琦队友", "正常响应", r.ai.dreamOther === true)}
          ${row("不带梦 / 帕琦琦不在场", "一律放行", r.ai.noDream === true && r.ai.noPakiki === true)}
          ${row("AOE · 有其它存活友方", "使用看破", r.ai.aoeWithAlly === true)}
          ${row("AOE · 帕琦琦孤身", "留牌不响应", r.ai.aoeAlone === false)}
          ${row("真实看破链 / 自动闪链", "省牌生效", r.counter.dream.hand === 1 && r.dodge.dream.dodges === 0)}
        </div>
        <div class="card"><div class="cap">③ 敏感标记实际效果</div>
          ${row("【淫杀】首次 → 二次", r.sensitive.hits.join(" → ") + " 点", JSON.stringify(r.sensitive.hits) === "[52,104]")}
          ${row("快乐梦境红判（敏感）", r.sensitive.redHit.join("") + " 点", r.sensitive.redHit[0] === 104)}
          ${row("快乐梦境黑判（敏感）", r.sensitive.blackHit.join("") + " 点", r.sensitive.blackHit[0] === 80)}
          ${row("2 回合计时", "归零并清徽章", r.sensitive.timer.left === 0 && !r.sensitive.timer.status)}
          ${row("被【淫杀】打死", "不再挂敏感", r.sensitive.dead.mark === 0 && !r.sensitive.dead.status)}
        </div>
      </div>
      <div class="foot">修复前：快乐梦境红/黑判走 pleasureCard 直接结算，敏感者不翻倍；【淫杀】打死目标仍给尸体挂 2 回合敏感。326 起统一 TenriPakikiCore.pleasureAmount 判据，阵亡不挂标记。</div>`;
    document.body.appendChild(root);
    return { rows: root.querySelectorAll(".row").length,
      bad: root.querySelectorAll(".row.bad").length };
  }, { ...out, noSkipText: out.boot.noSkipText });
  await page.screenshot({ path: "/data/workspace/帕琦琦326-梦与AI与敏感.png",
    clip: { x: 0, y: 0, width: 1200, height: 620 } });
  check("实机矩阵渲染 16 行全部通过", shot.rows === 16 && shot.bad === 0, shot);
  check("零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));

  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`326 梦/AI/敏感 · 实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name}${r.detail ? " — " + JSON.stringify(r.detail).slice(0, 400) : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
