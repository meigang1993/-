// 327 浏览器实机：真实 publish bundle 装配 → 弃置手牌出牌区轨迹 + 锁魂实体杀传导。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const path = require("path");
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
  await page.waitForFunction(() => !!window.BattleCards && !!window.EdisSkills
    && !!window.TenriPakikiSkills && !!window.BattleCombatDefeat
    && !!window.CardUtils && !!window.BattleStatusCards, null, { timeout: 30000 });
  await page.waitForTimeout(150);

  const out = await page.evaluate(() => {
    const W = window, R = {};
    const mk = (uid, side, extra) => Object.assign({
      uid, side, name: uid, ref: uid, hp: 300, maxHp: 300, block: 0, intent: 2,
      gender: "female", stats: { attack: 40, magic: 52, speed: 30, maxHp: 300,
        bloodlust: 2, handLimit: 5 },
      hand: [], deck: [], discard: [], consumed: [], statuses: [], battleRelics: [],
      deathDiscarded: false, storedDiscarded: true,
    }, extra || {});
    const mkBattle = (allies, enemies, extra) => ({
      allies, enemies, turn: 7, phase: 4, activeUid: allies[0]?.uid,
      locked: false, animQueue: [], played: [], shownPlayed: [],
      pendingTargetUids: [], combo: 0, log: [], settings: {},
      ...(extra || {}),
    });
    const setState = (b, log) => {
      const cur = W.state || {};
      try { cur.battle = b; cur.log = log || []; cur.settings = {}; }
      catch (e) { /* 只读场景忽略 */ }
    };
    // 临时静音战报/台词，避免真实 UI 副作用；其它模块全部走真实 bundle。
    const origLog = W.BattleLog?.add, origLines = W.BattleLines?.skill,
      origEnqueue = W.BattleReactionQueue?.enqueue;
    if (W.BattleLog) W.BattleLog.add = () => {};
    if (W.BattleLines) W.BattleLines.skill = () => {};
    if (W.BattleReactionQueue) W.BattleReactionQueue.enqueue = () => false;

    // ---- 01 出牌区写入机制（真实 BattleCards）----
    {
      const b = mkBattle([mk("holder", "ally")], []);
      setState(b);
      const u = b.allies[0];
      const c = n => ({ name: n, type: "tactic", suit: "♠" });
      W.BattleCards.put(b, u, c("无标记"), "discard", {});
      R.trail = { plain: b.played.length };
      W.BattleCards.put(b, u, c("明弃"), "discard", { showDiscard: true });
      R.trail.shown = b.played.length === 1
        && b.played[0]._playedAction === "弃置了";
      W.BattleCards.putMany(b, u, [c("批1"), c("批2"), c("批3")], "discard",
        { showDiscard: true });
      R.trail.batch = b.played.length;
      W.BattleCards.put(b, u, c("被弃置"), "discard", { forcedDiscard: true });
      R.trail.forced = b.played.length === 5
        && b.played[0]._playedAction === "被弃置" && !!b.played[0].dismantled;
      R.trail.anim = b.animQueue.some(e => e.type === "discardBatch" && e.toPublic);
    }

    // ---- 02 快乐梦境弃 4 花色（真实 TenriPakikiSkills.useHappyDream）----
    {
      const p = mk("p", "enemy", { ref: "tenri_pakiki", name: "帕琦琦",
        hand: ["♠", "♥", "♣", "♦"].map((x, i) =>
          ({ name: "梦牌" + i, suit: x, type: "tactic" })) });
      const a = mk("a", "ally");
      const b = mkBattle([a], [p]); setState(b);
      W.TenriPakikiSkills.useHappyDream(
        { battle: b, log: [] }, p, null, {});
      R.dream = { played: b.played.length, actions: b.played.map(x => x._playedAction),
        hand: p.hand.length, dream: !!a.pakikiDream };
    }

    // ---- 03 阵亡弃全部手牌（真实 BattleCombatDefeat.discardDeadHands）----
    {
      const dead = mk("dead", "ally", { hp: 0, hand: [
        { name: "遗牌1", type: "tactic", suit: "♠" },
        { name: "遗牌2", type: "slash", suit: "♥" },
        { name: "遗牌3", type: "response", suit: "♣" },
      ] });
      const b = mkBattle([dead], []); setState(b);
      const defeat = W.BattleCombatDefeat({ deps: {},
        allUnits: bb => bb.allies.concat(bb.enemies),
        pendingFatalAnim: () => false, clearSelection: () => {} });
      defeat.discardDeadHands({ battle: b, log: [] }, b);
      R.dead = { played: b.played.length,
        forced: b.played.every(x => x._playedAction === "被弃置"),
        hand: dead.hand.length };
    }

    // ---- 04 锁魂传导（真实 EdisSkills.afterDamage）----
    {
      const run = card => {
        const actor = mk("a", "enemy", { name: "攻击者" });
        const t1 = mk("t1", "ally", { name: "锁魂A", soulChain: 2,
          statuses: ["锁魂"] });
        const t2 = mk("t2", "ally", { name: "锁魂B", soulChain: 2,
          statuses: ["锁魂"] });
        const b = mkBattle([t1, t2], [actor]); setState(b);
        const hits = [];
        W.EdisSkills.afterDamage({ battle: b, log: [] }, actor, t1, card, 10,
          (s, unit, amount, source) => hits.push({ uid: unit.uid, amount, source }));
        return hits;
      };
      const chained = h => h.length === 1 && h[0].uid === "t2" && h[0].amount === 10;
      R.soul = {
        entity: run({ name: "杀（普攻）", type: "slash" }),
        converted: run({ name: "淫杀", type: "slash", convertedFrom: "杀（普攻）" }),
        sweep: run({ name: "机枪扫杀", type: "slash", sweep: true, targetless: true }),
        virtual: run({ name: "杀（普攻）", type: "slash", virtual: true }),
        skill: run({ name: "锁魂镰刀", type: "skill" }),
        generated: run({ name: "杀（普攻）", type: "slash", generatedBySkill: "拷贝魔眼" }),
        tactic: run({ name: "拆解", type: "tactic" }),
        noHp: (() => {
          const actor = mk("a", "enemy", { name: "攻击者" });
          const t1 = mk("t1", "ally", { name: "锁魂A", soulChain: 2, statuses: ["锁魂"] });
          const t2 = mk("t2", "ally", { name: "锁魂B", soulChain: 2, statuses: ["锁魂"] });
          const b = mkBattle([t1, t2], [actor]); setState(b);
          const hits = [];
          W.EdisSkills.afterDamage({ battle: b, log: [] }, actor, t1,
            { name: "杀（普攻）", type: "slash" }, 0,
            (s, unit, amount) => hits.push({ uid: unit.uid, amount }));
          return hits;
        })(),
      };
      R.soul.ok = [R.soul.entity, R.soul.converted, R.soul.sweep].every(chained)
        && [R.soul.virtual, R.soul.skill, R.soul.generated,
          R.soul.tactic, R.soul.noHp].every(h => h.length === 0);
    }

    // ---- 05 描述副本 ----
    {
      const soul = (W.GameData.cards?.eliteCards || W.GameData.cards?.cards || [])
        .concat(W.GameDataCards?.starterCards || [])
        .find(c => c?.name === "灵魂锁链");
      R.desc = { text: soul?.text || "", entity: /实体【杀】牌/.test(soul?.text || "") };
      if (!soul) R.desc.entity = /受到实体【杀】牌造成的生命值伤害后/.test(
        W.GameDataCards ? JSON.stringify(W.GameDataCards) : "");
    }

    if (W.BattleLog) W.BattleLog.add = origLog;
    if (W.BattleLines) W.BattleLines.skill = origLines;
    if (W.BattleReactionQueue) W.BattleReactionQueue.enqueue = origEnqueue;
    return R;
  });

  check("真实 BattleCards：不带 opts 不写出牌区，showDiscard/forcedDiscard 逐张写轨迹并推明弃动画",
    out.trail.plain === 0 && out.trail.shown && out.trail.batch === 4
    && out.trail.forced && out.trail.anim, out.trail);
  check("真实【快乐梦境】弃 4 花色：4 张全部进出牌区、手牌清空、敌方挂梦",
    out.dream.played === 4 && out.dream.actions.every(x => x === "弃置了")
    && out.dream.hand === 0 && out.dream.dream, out.dream);
  check("真实阵亡清算：弃置的 3 张手牌全部按「被弃置」进出牌区",
    out.dead.played === 3 && out.dead.forced && out.dead.hand === 0, out.dead);
  check("真实锁魂：实体杀/转换杀/群体实体杀传导，虚拟杀/技能载荷/生成牌/战术牌/无伤害不传导",
    out.soul.ok, out.soul);
  check("【灵魂锁链】牌面写明「实体【杀】牌」", out.desc.entity, out.desc.text.slice(-70));
  check("零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));

  // ---- 实机矩阵渲染图（真实 bundle 数据）----
  const shot = await page.evaluate(r => {
    const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/"/g, "&quot;");
    const row = (name, value, ok) => `<div class="row ${ok ? "ok" : "bad"}"><span>${esc(name)}</span><b>${esc(value)}</b><i>${ok ? "✓" : "✗"}</i></div>`;
    const style = document.createElement("style");
    style.textContent = `
      #s327{position:fixed;inset:0;z-index:99999;box-sizing:border-box;padding:24px 30px;
        background:linear-gradient(150deg,#14243b 0%,#101a2e 60%,#0b1020 100%);
        font-family:"WenQuanYi Micro Hei","Microsoft YaHei",sans-serif;color:#eaf3ff}
      #s327 h2{margin:0 0 4px;font-size:23px;color:#8fd6ff;letter-spacing:1px}
      #s327 .sub{font-size:12px;color:#9db6d6;margin-bottom:15px}
      #s327 .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:13px}
      #s327 .card{background:rgba(255,255,255,.055);border:1px solid rgba(140,200,255,.24);
        border-radius:14px;padding:12px 14px}
      #s327 .cap{font-size:13px;font-weight:800;color:#b9e4ff;margin-bottom:9px;
        padding-bottom:7px;border-bottom:1px solid rgba(140,200,255,.18)}
      #s327 .row{display:flex;align-items:center;gap:8px;font-size:11.5px;
        padding:5px 0;border-bottom:1px dashed rgba(255,255,255,.07)}
      #s327 .row:last-child{border-bottom:none}
      #s327 .row span{flex:1;color:#d3e4f7;line-height:1.45}
      #s327 .row b{font-size:12px;color:#ffe4a3;white-space:nowrap}
      #s327 .row i{font-style:normal;font-size:13px;width:16px;text-align:center}
      #s327 .row.ok i{color:#7dffb2} #s327 .row.bad i{color:#ff7b9c}
      #s327 .foot{margin-top:13px;font-size:11.5px;color:#b9d8ff;line-height:1.8;
        background:rgba(120,170,255,.08);border-radius:10px;padding:9px 14px}
    `;
    document.head.appendChild(style);
    const root = document.createElement("div"); root.id = "s327";
    root.innerHTML = `<h2>327 · 弃置手牌出牌区 / 锁魂实体杀</h2>
      <div class="sub">真实 publish bundle 全链路实测 · ${new Date().toLocaleString("zh-CN", { hour12: false })}</div>
      <div class="grid">
        <div class="card"><div class="cap">① 弃置手牌 → 出牌区轨迹</div>
          ${row("put 不带 opts", "不写出牌区", r.trail.plain === 0)}
          ${row("put showDiscard: true", "「弃置了」×1", r.trail.shown)}
          ${row("putMany 3 张 showDiscard", `出牌区共 ${r.trail.batch} 张`, r.trail.batch === 4)}
          ${row("put forcedDiscard: true", "「被弃置」+ 明弃动画", r.trail.forced && r.trail.anim)}
          ${row("【快乐梦境】弃 4 花色", `出牌区 +${r.dream.played} 张`, r.dream.played === 4 && r.dream.dream)}
          ${row("阵亡弃全部手牌", `「被弃置」×${r.dead.played}`, r.dead.played === 3 && r.dead.forced)}
        </div>
        <div class="card"><div class="cap">② 锁魂：仅实体杀牌传导</div>
          ${row("实体【杀】", "传导 10 点", r.soul.entity.length === 1)}
          ${row("转换杀（convertAs）", "传导 10 点", r.soul.converted.length === 1)}
          ${row("群体实体杀（机枪扫杀）", "传导 10 点", r.soul.sweep.length === 1)}
          ${row("虚拟杀 / 追魂之刃重放", "不传导", r.soul.virtual.length === 0)}
          ${row("type:skill 名字带杀载荷", "不传导", r.soul.skill.length === 0)}
          ${row("技能生成杀 / 战术牌 / 无生命损失", "均不传导", r.soul.generated.length === 0 && r.soul.tactic.length === 0 && r.soul.noHp.length === 0)}
          ${row("牌面描述", "实体【杀】牌", r.desc.entity)}
        </div>
      </div>
      <div class="foot">修复前：14 个文件里的弃置手牌调用只播飞向弃牌堆的动画、不写 b.played；锁魂的 isSlash 判据让虚拟杀与技能载荷也能串连锁魂。327 起统一补 showDiscard/forcedDiscard（正常出牌 / 决斗 / 响应牌等已单独显示的路径豁免），锁魂复用 CardUtils.isEntityCard。</div>`;
    document.body.appendChild(root);
    return { rows: root.querySelectorAll(".row").length,
      bad: root.querySelectorAll(".row.bad").length };
  }, out);
  await page.screenshot({ path: "/data/workspace/327-弃置手牌与锁魂.png",
    clip: { x: 0, y: 0, width: 1200, height: 530 } });
  check(`实机矩阵渲染 ${shot.rows} 行全部通过`, shot.rows === 13 && shot.bad === 0, shot);

  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`327 弃牌出牌区 / 锁魂 · 实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name}${r.detail ? " — " + JSON.stringify(r.detail).slice(0, 400) : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
