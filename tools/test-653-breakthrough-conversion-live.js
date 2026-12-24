// 653 突破重围转换牌实机：真实 publish 浏览器 + 真实全局链，验证
// 【突破重围】把黑色牌当【看破】/ 红色牌当【佯攻】得到的转换牌，
// 与原版【看破】/【佯攻】/【闪】的牌面字段与实际效果一致。
// 零产品 mock，零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || '/data/workspace/.pw-browsers';
const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [__dirname, '/data/workspace/repo'] }));
const HELP = require(path.join(__dirname, '..', 'tests', 'helpers', 'preview-game.js'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) pass += 1; else red.push(n); console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? ` ← ${String(JSON.stringify(d)).slice(0, 900)}` : '')); };
(async () => {
  const br = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  await p.addInitScript(() => { let v = 2971485; Math.random = () => { v = (v * 1664525 + 1013904223) >>> 0; return v / 4294967296; }; try { Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }); } catch (e) {} });
  await p.context().setOffline(true);
  await p.goto('file:///data/workspace/repo/publish/index.html');
  await p.locator('#view').waitFor({ state: 'visible' }); await sleep(1600);
  await p.locator('[data-start-game]').click(); await HELP.dismissOpeningStory(p);
  await p.locator('.villa-hall').waitFor({ state: 'visible' });
  await p.evaluate(() => Promise.all(['battle', 'dungeon', 'hall'].map(n => window.GameBundles.load(n))));
  const R = await p.evaluate(async () => {
    const W = window, st = W.state, G = W.GameData;
    st.flags.demonCastleUnlocked = true;
    const cardOf = n => ({ ...(G.eliteCards.find(c => c.name === n) || G.marketCards.find(c => c.name === n) || G.cardCodex.find(c => c.name === n)) });
    const src = G.enemies.demon_castle;
    await W.BattleSetup().create(st, 'demon_castle', () => {}, { test: true,
      enemies: [src.find(e => e.id === 'demon_queen_thrall')], allyIds: ['lokar', 'manny'] });
    const R = { fields: {}, scenes: {} };
    const kelly = { ai: 'guard_kelly', hand: [] };
    // ---- 1 转换牌字段 / 文案 / 价格 与原牌一致 ----
    const cases = [['拆解', '♠', '看破'], ['拆解', '♥', '佯攻'],
      ['杀（普攻）', '♠', '看破'], ['杀（普攻）', '♥', '佯攻'],
      ['偷袭', '♠', '看破'], ['看破', '♥', '佯攻'], ['佯攻', '♠', '看破'],
      ['杀（普攻）', '♠', '闪']];
    const keys = ['name', 'type', 'counterTactic', 'feint', 'ambush', 'deflect', 'text', 'price'];
    for (const [srcName, suit, name] of cases) {
      const c = { ...cardOf(srcName), suit };
      const conv = W.GuardKellySkills.responseCard(kelly, c, name);
      const orig = cardOf(name);
      R.fields[`${suit}${srcName}→${name}`] = {
        same: keys.every(k => conv[k] === orig[k]),
        suitKept: conv.suit === suit, convertedFrom: conv.convertedFrom,
        entitySource: conv._entitySourceCard === c,
        conv: Object.fromEntries(keys.map(k => [k, conv[k]])),
        orig: Object.fromEntries(keys.map(k => [k, orig[k]])),
      };
    }
    // ---- 2 场景：转换牌与原牌实际效果一致 ----
    const setup = (defCards, opts = {}) => {
      const b = st.battle, e = b.enemies[0];
      b.phase = 4; b.locked = false; b.animQueue = []; b.activeUid = e.uid; b.turn = 1; b.roundNo = 1;
      b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
      b.manualCounter = null; b.manualDodge = null; b.victoryScreen = null; b.testComplete = false; b.defeat = false; st.log = [];
      st.settings.manualResponse = false;
      [...b.allies, ...b.enemies].forEach(u => { u.hand = []; u.hp = u.maxHp; u.intent = u.stats?.bloodlust || 2;
        u.statuses = []; u.battleRelics = []; u.block = 0; u.noResponse = false;
        if (u.pileStats) { u.pileStats.deck.length = 0; u.pileStats.discard.length = 0; u.deck = u.pileStats.deck; u.discard = u.pileStats.discard; } });
      b.allies[0].hand = defCards.cards.map(c => typeof c === 'string' ? cardOf(c) : { ...cardOf(c.n), suit: c.suit });
      b.allies[0].ai = defCards.kelly ? 'guard_kelly' : undefined;
      b.allies[1].hand = ['闪'].map(cardOf);
      e.hand = [cardOf(opts.tactic || '拆解')];
      const holder = { ...e, uid: 'e8', name: '友军持有者',
        hand: (opts.holderCards || []).map(c => typeof c === 'string' ? cardOf(c) : { ...cardOf(c.n), suit: c.suit }),
        skills: [], ai: opts.holderKelly ? 'guard_kelly' : undefined };
      b.enemies.push(holder);
      return { b, e, holder, target: b.allies[0] };
    };
    const logText = () => (st.log || []).map(x => String(x.text || x)).join(' | ');
    const rec = (name, defCards, opts, fn) => {
      const s = setup(defCards, opts); let err = null;
      try { fn(s); } catch (x) { err = String(x); }
      R.scenes[name] = { countered: /使用看破，使.*失效/.test(logText()),
        feint: (logText().match(/打出佯攻/g) || []).length,
        breakthrough: /突破重围/.test(logText()),
        targetHand: s.target.hand.length, holderHand: s.holder.hand.length,
        log: logText().slice(0, 420), err };
    };
    // 看破：原牌 vs 黑牌转换（防守方在 allies）
    rec('原牌看破抵战术牌', { cards: ['看破', '闪'] }, {}, s =>
      W.BattleSystem.useCard(st, s.e, s.target, s.e.hand[0]));
    rec('黑牌当看破抵战术牌', { cards: [{ n: '杀（普攻）', suit: '♠' }, '闪'], kelly: true }, {}, s =>
      W.BattleSystem.useCard(st, s.e, s.target, s.e.hand[0]));
    rec('黑牌偷袭当看破抵战术牌', { cards: [{ n: '偷袭', suit: '♠' }, '闪'], kelly: true }, {}, s =>
      W.BattleSystem.useCard(st, s.e, s.target, s.e.hand[0]));
    // 佯攻：原牌 vs 红牌转换（持有者在出牌者同阵营 enemies）
    rec('原牌佯攻', { cards: ['杀（普攻）', '闪', '杀（普攻）'] },
      { holderCards: ['佯攻'], tactic: '杀（普攻）' }, s =>
        W.BattleSystem.useCard(st, s.e, s.target, s.e.hand[0]));
    rec('红牌当佯攻（突破重围）', { cards: ['杀（普攻）', '闪', '杀（普攻）'] },
      { holderCards: [{ n: '拆解', suit: '♥' }], holderKelly: true, tactic: '杀（普攻）' }, s =>
        W.BattleSystem.useCard(st, s.e, s.target, s.e.hand[0]));
    return R;
  });
  await br.close();
  const errs = HELP.relevantErrors(errors);
  const badFields = Object.entries(R.fields).filter(([, v]) => !v.same || !v.suitKept || !v.entitySource);
  ck('01 8 组转换牌与原牌牌面字段/文案/价格完全一致，花色与溯源保留',
    Object.keys(R.fields).length === 8 && badFields.length === 0, badFields);
  ck('02 看破效果一致：原牌 / 黑牌（杀牌、偷袭）当看破都抵消战术牌',
    ['原牌看破抵战术牌', '黑牌当看破抵战术牌', '黑牌偷袭当看破抵战术牌']
      .every(n => R.scenes[n].countered && !R.scenes[n].err),
    Object.fromEntries(['原牌看破抵战术牌', '黑牌当看破抵战术牌', '黑牌偷袭当看破抵战术牌'].map(n => [n, R.scenes[n]])));
  ck('03 看破转换牌不残留原牌效果（黑牌偷袭当看破不触发偷袭伤害）',
    !/使用偷袭|对.*造成\d+点物理伤害/.test(R.scenes['黑牌偷袭当看破抵战术牌'].log),
    R.scenes['黑牌偷袭当看破抵战术牌'].log);
  ck('04 佯攻效果一致：原牌 / 红牌当佯攻都只弃目标 1 张牌且持有者牌离手',
    ['原牌佯攻', '红牌当佯攻（突破重围）'].every(n =>
      R.scenes[n].feint === 1 && R.scenes[n].holderHand === 0 && !R.scenes[n].err),
    Object.fromEntries(['原牌佯攻', '红牌当佯攻（突破重围）'].map(n => [n, R.scenes[n]])));
  ck('05 突破重围技能台词只由凯丽转换牌触发，原牌不误报',
    R.scenes['红牌当佯攻（突破重围）'].breakthrough && R.scenes['黑牌当看破抵战术牌'].breakthrough
    && !R.scenes['原牌佯攻'].breakthrough && !R.scenes['原牌看破抵战术牌'].breakthrough);
  ck('E1 零 JS 错误', errs.length === 0, errs);
  console.log(`653 突破重围转换牌实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
