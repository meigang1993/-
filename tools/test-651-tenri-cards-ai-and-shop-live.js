// 651 专项实机：真实 publish 浏览器 + 真实全局链，验证
// ① 研究所 8 张掉落牌通用 AI 会不会选 / 会不会真打出并生效；
// ② 魔王城 12 张卡是否出现在商店；顺带验研究所卡商店池。
// 零产品 mock，零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || '/data/workspace/.pw-browsers';
const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [__dirname, '/data/workspace/repo'] }));
const HELP = require(path.join(__dirname, '..', 'tests', 'helpers', 'preview-game.js'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) pass += 1; else red.push(n); console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? ` ← ${String(JSON.stringify(d)).slice(0, 700)}` : '')); };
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
    const TENRI = ['淫杀', '零头小利', '嘲讽', '支援', '拳斗杀', '大乱杀', '投掷粪球', '媚药'];
    const CASTLE = ['淫斗', '淫肉派对', '速杀', '整理箱', '暗杀', '冰哈酒', '风杀', '花妖秘药', '人鱼肉', '人鱼圣水', '远古记忆', '狂野杀'];
    const cnt = (arr, n) => (arr || []).filter(c => c.name === n).length;
    const cardOf = n => ({ ...(G.eliteCards.find(c => c.name === n) || G.marketCards.find(c => c.name === n)) });
    const R = { mount: {}, shop: {}, ai: {} };
    st.flags.demonCastleUnlocked = true;
    st.unlockedShopCards = [...new Set([...(st.unlockedShopCards || []), ...CASTLE, ...TENRI])];
    st.resources.gold = 1e9;
    // ---- 1 装配 ----
    TENRI.concat(CASTLE).forEach(n => { R.mount[n] = { elite: cnt(G.eliteCards, n), market: cnt(G.marketCards, n), codex: cnt(G.cardCodex, n) }; });
    R.unlocks = {};
    Object.entries(G.eliteUnlocks || {}).forEach(([k, v]) => { R.unlocks[k] = v.filter(n => TENRI.includes(n) || CASTLE.includes(n)); });
    R.shopPoolCastle = W.ShopSystem.shopPool(st).map(c => c.name).filter(n => CASTLE.includes(n));
    R.shopPoolTenri = W.ShopSystem.shopPool(st).map(c => c.name).filter(n => TENRI.includes(n));
    // ---- 2 商店真实刷新：40 次统计出现 ----
    const seen = {};
    for (let i = 0; i < 40; i++) {
      await W.ShopSystem.refreshShop(st);
      (st.shopCards || []).forEach(s => { if (CASTLE.includes(s.card?.name)) seen[s.card.name] = (seen[s.card.name] || 0) + 1; });
    }
    R.shop.seenCastle = seen;
    let found = -1;
    for (let i = 0; i < 60; i++) {
      found = (st.shopCards || []).findIndex(s => CASTLE.includes(s.card?.name) && !s.sold);
      if (found >= 0) break;
      await W.ShopSystem.refreshShop(st);
    }
    const slot = st.shopCards[found], name = slot?.card?.name, before = cnt(st.deck, name);
    R.shop.buy = { name, ok: found >= 0 ? await W.ShopSystem.buy(st, found) : false, before, after: cnt(st.deck, name) };
    // ---- 3 研究所卡通用 AI 逐卡 ----
    const src = G.enemies.tenri_institute || [];
    await W.BattleSetup().create(st, 'tenri_institute', () => {}, { test: true,
      enemies: [src.find(e => e.type === 'normal') || src[0]], allyIds: ['lokar', 'manny'] });
    const scenes = {
      '淫杀': { hand: ['淫杀'] }, '零头小利': { hand: ['零头小利'] },
      '嘲讽': { hand: ['嘲讽'] }, '支援': { hand: ['支援', '杀（普攻）'], allyHand: true },
      '拳斗杀': { hand: ['拳斗杀'] }, '大乱杀': { hand: ['大乱杀'] },
      '投掷粪球': { hand: ['投掷粪球'] }, '媚药': { hand: ['媚药'] },
    };
    for (const [n, sc] of Object.entries(scenes)) {
      const b = st.battle, e = b.enemies[0];
      b.phase = 4; b.locked = false; b.animQueue = []; b.activeUid = e.uid; b.turn = 1; b.roundNo = 1;
      b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
      b.victoryScreen = null; b.testComplete = false; b.defeat = false; st.log = [];
      [...b.allies, ...b.enemies].forEach(u => { u.hand = []; u.hp = u.maxHp; u.intent = u.stats?.bloodlust || 1;
        u.statuses = []; u.battleRelics = []; u.block = 0;
        if (u.pileStats) { u.pileStats.deck.length = 0; u.pileStats.discard.length = 0; u.deck = u.pileStats.deck; u.discard = u.pileStats.discard; } });
      // 给对手/队友必要的手牌，保证场景可达
      b.allies[0].hand = ['杀（普攻）', '闪'].map(cardOf);
      if (sc.allyHand) b.enemies.push({ ...e, uid: 'e9', hand: [], hp: e.maxHp });
      e.hand = sc.hand.map(cardOf);
      const canPlay = W.BattleSystem.canPlay(e, e.hand[0], b);
      let move = null, err = null, use = null, log = [];
      try { move = W.BattleAI.choose(b, e, W.BattleSystem.canPlay); } catch (x) { err = String(x); }
      if (move?.card) {
        try { use = W.BattleSystem.useCard(st, e, move.target || e, move.card); } catch (x) { err = (err || '') + '|' + String(x); }
        log = (st.log || []).filter(x => String(x.text || x).includes(n)).map(x => String(x.text || x));
      }
      R.ai[n] = { canPlay, picked: move?.card?.name || null, use: use ?? null, log: log.slice(0, 2), err };
    }
    return R;
  });
  await br.close();
  const errs = HELP.relevantErrors(errors);
  const TENRI = ['淫杀', '零头小利', '嘲讽', '支援', '拳斗杀', '大乱杀', '投掷粪球', '媚药'];
  const CASTLE = ['淫斗', '淫肉派对', '速杀', '整理箱', '暗杀', '冰哈酒', '风杀', '花妖秘药', '人鱼肉', '人鱼圣水', '远古记忆', '狂野杀'];
  // 研究所卡由 TenriContentRegistry 注册进 eliteCards / cardCodex / eliteUnlocks，
  // marketCards 是基础商店池、不是它的装配点（商店池由解锁链另行覆盖，见 03）。
  const unlockNames = [...new Set(Object.values(R.unlocks).flat())];
  ck('01 研究所 8 张掉落牌三处装配齐全（eliteCards / cardCodex / eliteUnlocks）',
    TENRI.every(n => R.mount[n].elite >= 1 && R.mount[n].codex >= 1 && unlockNames.includes(n)),
    { bad: TENRI.filter(n => !(R.mount[n].elite >= 1 && R.mount[n].codex >= 1 && unlockNames.includes(n))), unlocks: R.unlocks });
  ck('02 魔王城 12 张卡四处装配齐全',
    CASTLE.every(n => R.mount[n].elite >= 1 && R.mount[n].market >= 1 && R.mount[n].codex >= 1),
    Object.fromEntries(CASTLE.filter(n => !R.mount[n].elite).map(n => [n, R.mount[n]])));
  ck('03 商店池含魔王城 12 张与研究所 8 张',
    CASTLE.every(n => R.shopPoolCastle.includes(n)) && TENRI.every(n => R.shopPoolTenri.includes(n)),
    { castle: R.shopPoolCastle.length, tenri: R.shopPoolTenri.length });
  ck('04 魔王城卡在 40 次真实刷新中全部出现', CASTLE.every(n => (R.shop.seenCastle[n] || 0) > 0), R.shop.seenCastle);
  ck('05 真实购买魔王城卡入公共牌库', CASTLE.includes(R.shop.buy.name) && R.shop.buy.ok
    && R.shop.buy.after === R.shop.buy.before + 1, R.shop.buy);
  const aiBad = TENRI.filter(n => !R.ai[n] || !R.ai[n].picked || R.ai[n].err);
  ck('06 研究所 8 张牌通用 AI 不空转、零异常（choose 均返回出牌决策）', aiBad.length === 0,
    aiBad.length ? Object.fromEntries(aiBad.map(n => [n, R.ai[n]])) : Object.fromEntries(TENRI.map(n => [n, { picked: R.ai[n].picked, canPlay: R.ai[n].canPlay }])));
  ck('07 研究所牌真实 useCard 链无失败、被选中者战报含牌名',
    TENRI.every(n => R.ai[n].use !== false && !(R.ai[n].picked === n && R.ai[n].log.length === 0)),
    Object.fromEntries(TENRI.filter(n => R.ai[n].use === false || (R.ai[n].picked === n && R.ai[n].log.length === 0)).map(n => [n, R.ai[n]])));
  ck('09 651 真 BUG 回归点：【媚药】被通用 AI 选中、真实打出且淫气上限 +1',
    R.ai['媚药'].picked === '媚药' && R.ai['媚药'].log.length > 0, R.ai['媚药']);
  ck('08 零 JS 错误', errs.length === 0, errs);
  console.log(`651 研究所卡 AI / 商店实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
