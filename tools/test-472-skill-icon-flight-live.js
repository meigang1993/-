// 472 技能图标飞行 + 指向线 · 真实浏览器实机
// A 图标真相源矩阵；B record 事件带图标；C 发动线 handler 真播图标飞行 + 指向线
// 且零牌面飞行；D 无目标技能牌飞到公共区；E 去重；F 零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle, collectErrors } =
  require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, fail = 0;
const T = (name, ok, extra) => {
  if (ok) pass += 1; else fail += 1;
  console.log(`${ok ? "✅" : "❌"} ${name}` + (ok ? "" : `  ← ${JSON.stringify(extra || {})}`));
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  try {
    await startRegressionBattle(page);
    const A = await page.evaluate(() => {
      const W = window, I = W.BattleSkillIcon;
      const actor = W.state.battle.allies[0];
      const skills = W.UICommonSkillModel().skillsOf(actor);
      const active = skills.find(x => x.type === "active") || null;
      const passive = skills.find(x => x.type !== "active") || null;
      const icon = n => I.of({ name: n, _skill: true, skillName: n }, actor);
      return {
        api: !!I, activeName: active?.name || "", passiveName: passive?.name || "",
        activeIcon: W.UICommonSkillModel().skillIcon(active || {}),
        passiveIcon: W.UICommonSkillModel().skillIcon(passive || {}),
        active: active ? icon(active.name).text : "",
        passive: passive ? icon(passive.name).text : "",
        virtual: I.of({ name: "杀", virtual: true }, actor).text,
        relic: I.of({ name: "离子导弹", _relicSkill: true }, null).text,
        magatama: W.TenriJaminChargeIcon?.svg?.() ? "svg-available" : "no-svg",
        escaped: I.esc("<b>"),
      };
    });
    T("A1 图标真相源与技能栏同源（主动/被动按真实技能表取值），虚拟/饰品各自正确",
      A.api && !!A.activeName && A.active === A.activeIcon
      && A.passive === A.passiveIcon && A.virtual === "✦"
      && A.relic === "⚔️" && A.magatama === "svg-available", A);
    T("A2 图标 html 经转义", A.escaped === "&lt;b&gt;", A);

    const BC = await page.evaluate(async (cfg) => {
      const W = window, st = W.state, b = st.battle;
      b.animQueue = [];
      const actor = b.allies[0], target = b.enemies[0];
      const card = { name: cfg.name, type: "tactic", _skill: true, skillName: cfg.name };
      const pushed = W.BattleTargetLine.record(st, actor, target, card);
      const e = b.animQueue.find(x => x.type === "targetLine");
      const record = { pushed, type: e?.type, icon: e?.icon, html: e?.iconHtml,
        kind: e?.iconKind, uid: e?.uid, targetUid: e?.targetUid,
        hasCard: !!e?.card, hasLine: !!document.querySelector(".target-line") };
      const seen = { icons: [], cards: 0, lines: 0 };
      const obs = new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => {
        if (n.nodeType !== 1) return;
        if (n.classList?.contains("skill-icon-flight")) seen.icons.push({
          icon: n.dataset.skillIcon, name: n.dataset.skillName,
          glyph: n.querySelector(".skill-icon-glyph")?.textContent || "",
        });
        if (n.classList?.contains("flying-card")) seen.cards += 1;
      })));
      obs.observe(document.body, { childList: true });
      const line = document.querySelector(".target-line");
      const lineObs = new MutationObserver(() => {
        if (line?.classList.contains("show")) seen.lines += 1;
      });
      if (line) lineObs.observe(line, { attributes: true, attributeFilter: ["class"] });
      W.__skillIconFlights = [];
      const H = W.BattleEffectTargetLine(W.BattleEffectUtils);
      await H.targetLine(st, e, () => {}, () => true);
      obs.disconnect(); lineObs.disconnect();
      return { record, seen, flights: W.__skillIconFlights,
        lineShownAfter: line?.classList.contains("show"),
        leftover: document.querySelectorAll(".skill-icon-flight").length };
    }, { name: A.activeName });
    T("B1 record 推出带 icon / iconHtml / iconKind / card 的 targetLine 事件",
      BC.record.pushed && BC.record.type === "targetLine"
      && BC.record.icon === A.activeIcon && /⚔️|⭐|🔵|✦/.test(BC.record.html || "")
      && BC.record.hasCard && BC.record.hasLine, BC.record);
    T("C1 发动线 handler 真播技能图标飞行（DOM 出现且记录进 __skillIconFlights）",
      BC.seen.icons.length === 1 && BC.seen.icons[0].icon === A.activeIcon
      && BC.flights.length === 1 && BC.flights[0].name === A.activeName, BC);
    T("C2 同时画出指向线，且 383 纪律：零 .flying-card 牌面飞行",
      BC.seen.lines > 0 && BC.seen.cards === 0, BC.seen);
    T("C3 飞行结束后图标 DOM 被清理、指向线收起",
      BC.leftover === 0 && BC.lineShownAfter === false, BC);

    const D = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      W.__skillIconFlights = [];
      const card = { name: "尸鬼术血刺", type: "tactic", _skill: true,
        skillName: "尸鬼术血刺" };
      const icon = W.BattleSkillIcon.of(card, b.allies[0]);
      const src = { uid: b.allies[0].uid, enemyLine: false, targetUid: null,
        targetUids: null, card, cardName: card.name,
        icon: icon.text, iconHtml: icon.html, iconKind: icon.kind };
      const F = W.BattleSkillIconFlight(W.BattleEffectUtils);
      const pts = F.points(src);
      const flow = await F.fly(st, src, () => true);
      return { flow, pts, flights: W.__skillIconFlights,
        zone: !!document.querySelector(".public-zone"),
        dedupe: !!card._skillIconFlightDone };
    });
    T("D1 无目标技能牌图标飞到公共区（points 有起终点、飞行成功）",
      D.flow === true && !!D.pts && D.zone
      && D.flights.length === 1 && D.flights[0].targetUid === null, D);
    T("D2 一次发动只飞一次（_skillIconFlightDone 去重）", D.dedupe, D);

    const E = await page.evaluate(async () => {
      const W = window, st = W.state;
      const src = { uid: st.battle.allies[0].uid, targetUid: "e0",
        icon: "⭐", iconHtml: "⭐", iconKind: "passive",
        card: { _skillIconFlightDone: true }, cardName: "已播" };
      W.__skillIconFlights = [];
      return { flow: await W.BattleSkillIconFlight(W.BattleEffectUtils)
        .fly(st, src, () => true), flights: W.__skillIconFlights.length };
    });
    T("E1 已播过的发动不会重复飞图标", E.flow === false && E.flights === 0, E);

    // G 真实点击链：selectSkill → chooseTarget → BattleEffects.play（不直接调 handler）
    const G = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, ally = b.allies[0];
      b.activeUid = ally.uid; b.phase = 4; b.locked = false;
      b.animQueue = []; ally.intent = 9; ally.hp = ally.maxHp = 300;
      const seen = { icons: [], cards: 0, skillCards: 0 };
      // 383 同口径：技能牌本身不得飞牌面；技能「生成」的杀/战术牌照常飞。
      const meta = card => ({
        skill: !!W.BattleEffectCardDOM.isSkillFlightCard(card),
        name: card?.name || "",
      });
      const origFront = W.BattleEffectCardDOM.front;
      W.BattleEffectCardDOM.front = function (card, ...rest) {
        if (meta(card).skill) seen.skillCards += 1;
        return origFront.call(this, card, ...rest);
      };
      const obs = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
        if (n.nodeType !== 1) return;
        if (n.classList?.contains("skill-icon-flight"))
          seen.icons.push(n.dataset.skillIcon || "");
        if (n.classList?.contains("flying-card")) seen.cards += 1;
      })));
      obs.observe(document.body, { childList: true });
      const list = W.UICommon.skillsOf(ally)
        .map((s, i) => ({ s, i })).filter(x => x.s.type === "active");
      W.__skillIconFlights = [];
      const fired = [];
      for (const { s, i } of list.slice(0, 3)) {
        b.selectedCardIndex = null; b.selectedSkillCard = null;
        b.pendingTargetUid = null; b.pendingTargetUids = null;
        b.locked = false; b.animQueue = [];
        ally.hand = [{ name: "杀（普攻）", type: "slash", suit: "♥", scale: "attack" }];
        const ok = W.BattleSystem.selectSkill(st, i);
        if (!ok) continue;
        const card = b.selectedSkillCard;
        if (!card?.targetless && !card?.allyTarget) {
          const foe = b.enemies.find(u => u.hp > 0);
          if (foe) W.BattleSystem.chooseTarget(st, foe.uid);
        }
        try {
          await W.BattleEffects.play(st, () => W.BattleSystem.playSelectedCard(st));
        } catch (e) { fired.push({ name: s.name, err: e.message }); continue; }
        await new Promise(r => setTimeout(r, 520));
        fired.push({ name: s.name, skill: !!W.BattleEffectCardDOM.isSkillFlightCard(card) });
        b.animQueue = []; W.BattleEffects?.cancel?.(st); W.render?.();
      }
      obs.disconnect();
      W.BattleEffectCardDOM.front = origFront;
      return { count: list.length, fired, seen, flights: W.__skillIconFlights };
    });
    T("G1 真实点技能按钮链里技能图标飞行出现、技能牌牌面飞行仍为零",
      G.count >= 1 && G.fired.length >= 1 && G.seen.icons.length >= 1
      && G.seen.skillCards === 0 && G.flights.length >= 1, G);
    T("G2 真实链无 JS 异常", G.fired.every(x => !x.err), G.fired);

    T("F1 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n472 技能图标飞行 + 指向线 · 实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
