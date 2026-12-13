// 473 漏项复查 · 真实浏览器实机：火力压制 / 以牙还牙 残留接线
// 走产品真实链 OrcDungeonSkills.prepareSlash / BondiSkills.afterDamage，
// 验 373 发动线 + 472 技能图标飞行，并审计无旧逻辑残留。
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
      const W = window, all = Object.values(W.GameData?.enemies || {}).flat();
      const def = n => all.find(e => (e.skills || []).some(s => s.name === n));
      const bs = def("火力压制")?.skills.find(s => s.name === "火力压制");
      const bd = def("以牙还牙")?.skills.find(s => s.name === "以牙还牙");
      const iconOf = (id, name) => W.BattleSkillIcon.of(
        { name, type: "skill", _skill: true, skillName: name },
        { ...all.find(e => e.id === id), side: "enemy" });
      return { bs, bd, fire: iconOf("demon_beast_unit", "火力压制"),
        revenge: iconOf("orc_king_bondi", "以牙还牙"),
        mark: typeof W.BattleTargetLine?.mark };
    });
    T("A1 两技能数据表均为 ⭐ passive 锁定技",
      A.bs?.icon === "⭐" && A.bs?.type === "passive" && /^锁定技/.test(A.bs.text)
      && A.bd?.icon === "⭐" && A.bd?.type === "passive" && /^锁定技/.test(A.bd.text), A);
    T("A2 472 图标真相源对两技能解析为 ⭐ / passive",
      A.fire.text === "⭐" && A.fire.kind === "passive"
      && A.revenge.text === "⭐" && A.revenge.kind === "passive", A);

    const B = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const out = {};
      // 火力压制：真实 prepareSlash（攻击流程会调 OrcDungeonSkills.prepareSlash）
      b.animQueue = []; W.__skillIconFlights = [];
      const foe = b.enemies[0], target = b.allies[0];
      foe.ai = "demon_beast_unit"; foe.id = "demon_beast_unit"; foe.hp = 100;
      const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
      W.OrcDungeonSkills.prepareSlash(st, foe, target, card);
      const e1 = b.animQueue.find(x => x.type === "targetLine");
      out.fire = { pushed: !!e1, e: e1 && { uid: e1.uid, targetUid: e1.targetUid,
        cardName: e1.cardName, icon: e1.icon, iconHtml: e1.iconHtml,
        iconKind: e1.iconKind, hasCard: !!e1.card },
        converted: card.name, applied: !!card._beastSuppressionApplied,
        sweep: !!card.sweep, log: (st.log || []).slice(0, 2) };
      // 以牙还牙：真实 afterDamage（伤害链会调 BondiSkills.afterDamage）
      b.animQueue = [];
      let bondi = b.enemies[1];
      if (!bondi) { bondi = b.enemies[0]; }
      bondi.ai = "orc_king_bondi"; bondi.id = "orc_king_bondi"; bondi.hp = 100;
      bondi.hand = bondi.hand || [];
      const src = b.allies[0]; src.hp = 100;
      const entity = { name: "火杀", type: "slash", suit: "♥", scale: "attack",
        _playedByName: src.name };
      const pile = bondi.pileStats || b.enemies[0].pileStats
        || { discard: [], deck: [], consumed: [] };
      bondi.pileStats = pile; pile.discard = pile.discard || [];
      pile.discard.push(entity);
      const handBefore = bondi.hand.length;
      W.BondiSkills.afterDamage(st, src, bondi, entity, 10);
      const e2 = b.animQueue.find(x => x.type === "targetLine");
      const gain = b.animQueue.find(x => x.type === "gainCards");
      out.revenge = { pushed: !!e2, e: e2 && { uid: e2.uid, targetUid: e2.targetUid,
        cardName: e2.cardName, icon: e2.icon, iconHtml: e2.iconHtml,
        iconKind: e2.iconKind, hasCard: !!e2.card },
        gain: !!gain, handDelta: bondi.hand.length - handBefore,
        doubled: !!entity.bondiRevenge, claimed: !!entity._bondiClaimed,
        counterRules: /BattleCounterattackRules/.test(W.BondiSkills.toString()) };
      return out;
    });
    T("B1 火力压制真实链推出带 472 图标字段的 targetLine（e0 → a0）",
      B.fire.pushed && B.fire.e.uid === "e0" && B.fire.e.targetUid === "a0"
      && B.fire.e.cardName === "火力压制" && B.fire.e.icon === "⭐"
      && B.fire.e.iconKind === "passive" && B.fire.e.hasCard, B.fire);
    T("B2 火力压制判据已收窄：仅【杀（普攻）】转成【机枪扫杀】并打标",
      B.fire.converted === "机枪扫杀" && B.fire.applied && B.fire.sweep, B.fire);
    T("B3 以牙还牙真实链推出带图标的 targetLine（受伤者 → 伤害来源）",
      B.revenge.pushed && B.revenge.e.uid === "e1"
      && B.revenge.e.targetUid === "a0" && B.revenge.e.cardName === "以牙还牙"
      && B.revenge.e.icon === "⭐" && B.revenge.e.hasCard, B.revenge);
    T("B4 以牙还牙仍按 306 原版口径获得牌、翻倍且不接统一反击判据",
      B.revenge.gain && B.revenge.handDelta === 1 && B.revenge.doubled
      && B.revenge.claimed && !B.revenge.counterRules, B.revenge);

    // C：真实 handler 播放（图标飞行 + 指向线并行）
    const C = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const seen = { icons: [], cards: 0, lines: 0 };
      const obs = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
        if (n.nodeType !== 1) return;
        if (n.classList?.contains("skill-icon-flight"))
          seen.icons.push({ icon: n.dataset.skillIcon, name: n.dataset.skillName });
        if (n.classList?.contains("flying-card")) seen.cards += 1;
      })));
      obs.observe(document.body, { childList: true });
      const line = document.querySelector(".target-line");
      const lo = new MutationObserver(() => {
        if (line?.classList.contains("show")) seen.lines += 1;
      });
      if (line) lo.observe(line, { attributes: true, attributeFilter: ["class"] });
      const e = { type: "targetLine", id: "tl473", uid: "e0", side: "enemy",
        targetUid: "a0", targetUids: null, enemyLine: true,
        cardName: "火力压制", icon: "⭐", iconHtml: "⭐", iconKind: "passive",
        card: { name: "火力压制", type: "skill", _skill: true, skillName: "火力压制" },
        clearHold: false, holdMs: 260 };
      W.__skillIconFlights = [];
      const H = W.BattleEffectTargetLine(W.BattleEffectUtils);
      await H.targetLine(st, e, () => {}, () => true);
      obs.disconnect(); lo.disconnect();
      return { seen, flights: W.__skillIconFlights,
        lineShownAfter: line?.classList.contains("show"),
        leftover: document.querySelectorAll(".skill-icon-flight").length };
    });
    T("C1 发动线 handler 真播技能图标飞行（⭐ / 火力压制）",
      C.seen.icons.length === 1 && C.seen.icons[0].icon === "⭐"
      && C.seen.icons[0].name === "火力压制" && C.flights.length === 1, C);
    T("C2 同时画指向线且 383 纪律不变：零技能牌牌面飞行",
      C.seen.lines > 0 && C.seen.cards === 0, C.seen);
    T("C3 飞行结束图标 DOM 清理、指向线收起",
      C.leftover === 0 && C.lineShownAfter === false, C);

    T("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n473 漏项复查 · 实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
