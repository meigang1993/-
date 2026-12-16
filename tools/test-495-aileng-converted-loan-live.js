// 495/496 实机：【战斗演练】交出「转换手牌」饰品产物时移动原牌（496 口径）
// 真实浏览器跑两条产品链路：
//   刺客胶衣 →【刺杀】  BattleCardActiveRelicsAssassin.assassinLatex
//   淫技技师手套 →【淫杀】 TenriPakikiCards.useGlove
// 每条链路 × 普通手牌 / 从敌方夺来的牌，验证：
//   ① 挂起与交出的都是被转换的实体原牌，牌名变回原牌名（【刺杀】→【杀（普攻）】）
//   ② 归属随牌走：已有归属保留、无归属按「借」标艾伦格
//   ③ 原牌弃置/洗牌后落正确阵营堆，敌方牌不洗成我方资源
//   ④ 全场牌数恒为 1（移动而非复制）、零 JS 错误
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, total = 0;
const T = (name, cond, extra) => {
  total++;
  if (cond) pass++;
  console.log(`${cond ? "✅" : "❌"} ${name}`
    + (cond ? "" : `  ← ${JSON.stringify(extra || {})}`));
  return cond ? 1 : 0;
};

const DRIVE = `
(() => {
  const st = window.state, b = st.battle;
  const origHasEquipped = window.RelicSystem.hasEquipped;
  function run(drive, stolen) {
    b.animQueue = []; b.locked = false; b.pendingVictory = false;
    b.ailengDrillPicker = null; b.played = []; st.log = [];
    b.allies.concat(b.enemies).forEach(u => {
      u.hp = 80; u.maxHp = 100; u.block = 0; u.hand = [];
      u.pileStats = { deck: [], discard: [], consumed: [], draw: [] };
      u.deck = u.pileStats.deck; u.discard = u.pileStats.discard;
      u.consumed = u.pileStats.consumed;
      delete u.usedAssassinLatex; delete u.usedPakikiGloveTurn;
    });
    const a0 = b.allies[0], a1 = b.allies[1], e0 = b.enemies[0];
    a0.ref = "aileng"; a0.skills = [{ name: "战斗演练", type: "passive" }];
    a1.ref = "lokar"; e0.ref = "enemy";
    const src = window.CardUtils.cloneEntity(drive === "glove" ? "闪" : "杀（普攻）",
      { suit: drive === "glove" ? "♥" : "♠" });
    if (stolen) { src.stolenFromUid = e0.uid; src.originSide = "enemy"; }
    a0.hand.push(src);
    const onUseCard = (s, actor, target, card) => {
      window.__conv = card;
      window.GuestCharacterSkills.afterCardPlayed(s, actor, target, card, {});
      return true;
    };
    if (drive === "glove") {
      window.RelicSystem.hasEquipped = () => false;
      window.TenriPakikiCards.useGlove(st, a0, e0,
        { name: "淫技技师手套", pakikiGlove: true },
        { selectedHand: () => ({ ok: true, card: src }), useCard: onUseCard });
    } else {
      window.RelicSystem.hasEquipped = (s, u, r) => r === "刺客胶衣";
      const ctx = {
        selectedHand: (s, u) => ({ i: u.hand.indexOf(src), card: src, ok: true }),
        moveHand: (s, u, i, pile, opts) => {
          const c = u.hand.splice(i, 1)[0];
          window.BattleCards.put(s.battle, u, c, pile, opts || {}); return c;
        },
        putMany: (s, u, cards, pile, opts) =>
          window.BattleCards.putMany(s.battle, u, cards, pile, opts || {}),
        useCard: onUseCard,
      };
      window.BattleCardActiveRelicsAssassin({}, ctx,
        window.BattleCardActiveRelicsCore({}, ctx))
        .assassinLatex(st, a0, e0, { name: "刺客胶衣" });
    }
    const converted = window.__conv;
    const pickerCard = b.ailengDrillPicker?.card || null;
    const movedOriginAtTransfer = pickerCard?.originSide || null;
    const pickerName = pickerCard?.name || null;
    const resolved = window.GuestCharacterSkills.resolveBattleDrill(st, a1.uid);
    const moved = a1.hand[a1.hand.length - 1] || null;
    if (moved) delete moved._pendingDraw;
    const piles = b.allies.concat(b.enemies);
    const where = card => {
      const out = [];
      b.allies.forEach((u, i) => { if (u.pileStats.discard.includes(card)) out.push("ally" + i); });
      b.enemies.forEach((u, i) => { if (u.pileStats.discard.includes(card)) out.push("enemy" + i); });
      return out;
    };
    // 真实打出/弃置，再洗牌回牌库
    if (moved) {
      a1.hand.splice(a1.hand.indexOf(moved), 1);
      window.BattleCards.put(b, a1, moved, "discard", { skipAnim: true });
    }
    const landed = where(moved);
    piles.forEach(u => u.pileStats.deck.push(...u.pileStats.discard.splice(0)));
    const deck = card => {
      const out = [];
      b.allies.forEach((u, i) => { if (u.pileStats.deck.includes(card)) out.push("ally" + i); });
      b.enemies.forEach((u, i) => { if (u.pileStats.deck.includes(card)) out.push("enemy" + i); });
      return out;
    };
    const totalCards = piles.reduce((n, u) => n + u.pileStats.deck.length
      + u.pileStats.discard.length + u.pileStats.consumed.length + u.hand.length, 0);
    return {
      drive, stolen,
      convName: converted?.name || null, srcName: src.name,
      pickerIsSource: pickerCard === src, pickerName,
      resolved, movedIsSource: moved === src, movedIsConverted: moved === converted,
      movedName: moved?.name || null,
      movedStolen: moved?.stolenFromUid || null, movedOrigin: moved?.originSide || null,
      movedOriginAtTransfer,
      srcStolen: src.stolenFromUid || null, srcOrigin: src.originSide || null,
      a0Uid: a0.uid, a1Uid: a1.uid, e0Uid: e0.uid,
      landed, deckLanding: deck(moved), totalCards,
      allyCards: b.allies.reduce((n, u) => n + u.pileStats.deck.length + u.hand.length, 0),
      enemyCards: b.enemies.reduce((n, u) => n + u.pileStats.deck.length + u.hand.length, 0),
    };
  }
  const cases = [
    ["刺客胶衣", "assassin", false], ["刺客胶衣", "assassin", true],
    ["淫技技师手套", "glove", false], ["淫技技师手套", "glove", true],
  ];
  const out = cases.map(([label, drive, stolen]) => ({ label, ...run(drive, stolen) }));
  window.RelicSystem.hasEquipped = origHasEquipped;
  return out;
})()
`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(String(e.message || e)));
  await startRegressionBattle(page);
  const R = await page.evaluate(DRIVE);
  for (const A of R) {
    const tag = `${A.label}${A.stolen ? "·敌方偷来牌" : "·普通牌"}`;
    T(`${tag}：挂起与交出的都是被转换原牌、牌名变回原牌、牌堆不增`,
      A.resolved && A.pickerIsSource && A.pickerName === A.srcName
      && A.movedIsSource && !A.movedIsConverted && A.movedName === A.srcName
      && A.totalCards === 1, A);
    if (A.stolen) {
      T(`${tag}：归属随牌保留（stolenFromUid / originSide=enemy，不标我方）`,
        A.movedStolen === A.e0Uid && A.movedOrigin === "enemy"
        && A.srcStolen === A.e0Uid && A.srcOrigin === "enemy", A);
      T(`${tag}：弃置/洗牌后归还敌方堆，不洗成我方资源`,
        A.landed.join() === "enemy0" && A.deckLanding.join() === "enemy0", A);
      T(`${tag}：阵营牌数守恒（我方 0 / 敌方 1）`,
        A.allyCards === 0 && A.enemyCards === 1, A);
    } else {
      T(`${tag}：无归属原牌按「借」标记艾伦格为原主`,
        A.movedStolen === A.a0Uid && !A.movedOriginAtTransfer
        && A.movedOrigin === "ally", A);
      T(`${tag}：弃置/洗牌后回到艾伦格堆，不挂在队友名下`,
        A.landed.join() === "ally0" && A.deckLanding.join() === "ally0", A);
      T(`${tag}：阵营牌数守恒（我方 1 / 敌方 0）`,
        A.allyCards === 1 && A.enemyCards === 0, A);
    }
  }
  T("无页面 JS 错误", errors.length === 0, errors.slice(0, 3));
  await browser.close();
  console.log(`\n通过 ${pass}/${total}`);
  if (pass !== total) process.exit(1);
})().catch(e => {
  console.error("FATAL", e && e.stack);
  process.exit(1);
});
