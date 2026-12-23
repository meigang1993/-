// 647 魔王城卡牌全链实机：真实 publish 浏览器 + 真实全局链，验证
// 四处装配 / 商店 / 玩家获得卡→怪物牌库 / 通用 AI 与专属 AI 使用 /
// 讨伐 · 羁绊 · 管家手册。零产品 mock，零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || '/data/workspace/.pw-browsers';
const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [__dirname, '/data/workspace/repo'] }));
const HELP = require(path.join(__dirname, '..', 'tests', 'helpers', 'preview-game.js'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) pass += 1; else red.push(n); console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? ` ← ${String(JSON.stringify(d)).slice(0, 500)}` : '')); };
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
    const names = ['淫斗', '淫肉派对', '速杀', '整理箱', '暗杀', '冰哈酒', '风杀', '花妖秘药', '人鱼肉', '人鱼圣水', '远古记忆', '狂野杀'];
    const cnt = (arr, n) => (arr || []).filter(c => c.name === n).length;
    const cardOf = n => ({ ...G.eliteCards.find(c => c.name === n) });
    const R = {};
    st.flags.demonCastleUnlocked = true; // 639 开放态剧情标记
    // ---- 1 四处装配 + 商店池 ----
    R.mount = { elite: {}, market: {}, codex: {}, unlocks: {} };
    names.forEach(n => { R.mount.elite[n] = cnt(G.eliteCards, n); R.mount.market[n] = cnt(G.marketCards, n); R.mount.codex[n] = cnt(G.cardCodex, n); });
    Object.entries(G.eliteUnlocks || {}).forEach(([k, v]) => { if (v.some(n => names.includes(n))) R.mount.unlocks[k] = v; });
    st.unlockedShopCards = [...new Set([...(st.unlockedShopCards || []), ...names])];
    st.resources.gold = 1e9;
    R.shopPool = W.ShopSystem.shopPool(st).map(c => c.name);
    const seen = {}; let found = -1;
    for (let i = 0; i < 40; i++) {
      await W.ShopSystem.refreshShop(st);
      (st.shopCards || []).forEach(s => { if (names.includes(s.card?.name)) seen[s.card.name] = (seen[s.card.name] || 0) + 1; });
    }
    for (let i = 0; i < 60; i++) {
      const idx = (st.shopCards || []).findIndex(s => names.includes(s.card?.name) && !s.sold);
      if (idx >= 0) { found = idx; break; }
      await W.ShopSystem.refreshShop(st);
    }
    R.shopSeen = seen;
    const slot = st.shopCards[found], cardName = slot?.card?.name, before = cnt(st.deck, cardName);
    R.buy = { name: cardName, ok: await W.ShopSystem.buy(st, found), before, after: cnt(st.deck, cardName) };
    // ---- 2 玩家获得卡 → 怪物牌库 ----
    await W.BattleSetup().create(st, 'demon_castle', () => {});
    {
      const b = st.battle, a = b.allies[0], e = b.enemies[0];
      R.pile = { enemyHas: cnt(e.pileStats?.deck, cardName), allyHas: cnt(a.pileStats?.deck, cardName),
        shared: cnt(st.deck, cardName),
        same: JSON.stringify(e.pileStats?.deck?.map(c => c.name).sort()) === JSON.stringify(a.pileStats?.deck?.map(c => c.name).sort()) };
    }
    const earn = cardOf('远古记忆');
    st.explore = { missionId: 'demon_castle', difficultyId: 'normal', party: [...st.party], activeParty: [...st.party],
      earned: { gold: 0, essence: 0, relics: [], cards: [earn] }, pending: null, complete: false };
    await W.BattleSetup().create(st, 'demon_castle', () => {}, { exploration: true });
    {
      const b = st.battle, a = b.allies[0], e = b.enemies[0];
      R.earned = { enemyHas: cnt(e.pileStats?.deck, '远古记忆'), allyHas: cnt(a.pileStats?.deck, '远古记忆') };
    }
    st.explore = null;
    // ---- 3 通用 AI 逐卡（普通怪） ----
    const src = G.enemies.demon_castle;
    await W.BattleSetup().create(st, 'demon_castle', () => {}, { test: true, enemies: [src.find(e => e.id === 'demon_queen_thrall')], allyIds: ['lokar', 'manny'] });
    const scenes = {
      '人鱼肉': { hand: ['人鱼肉'], hurt: true }, '人鱼圣水': { hand: ['人鱼圣水'], negative: true },
      '远古记忆': { hand: ['远古记忆', '淫肉派对'] }, '狂野杀': { hand: ['狂野杀'] },
      '冰哈酒': { hand: ['冰哈酒', '速杀'], intent: 0 }, '整理箱': { hand: ['整理箱'] },
      '淫斗': { hand: ['淫斗'] }, '淫肉派对': { hand: ['淫肉派对'] }, '速杀': { hand: ['速杀'] },
      '暗杀': { hand: ['暗杀'] }, '风杀': { hand: ['风杀'] }, '花妖秘药': { hand: ['花妖秘药'], deadAlly: true },
    };
    R.ai = {};
    for (const [n, sc] of Object.entries(scenes)) {
      const b = st.battle, e = b.enemies[0];
      b.phase = 4; b.locked = false; b.animQueue = []; b.activeUid = e.uid; b.turn = 1; b.roundNo = 1;
      b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null; b.guyAxePicker = null;
      b.victoryScreen = null; b.testComplete = false; b.defeat = false; b.noaCharmDiscard = null; st.log = [];
      [...b.allies, ...b.enemies].forEach(u => { u.hand = []; u.hp = u.maxHp; u.intent = u.stats?.bloodlust || 1;
        u.statuses = []; u.battleRelics = []; u.block = 0; delete u.iceHaNoIntent; delete u.frozenSlash; delete u.guyAncientMemory;
        if (u.pileStats) { u.pileStats.deck.length = 0; u.pileStats.discard.length = 0; u.deck = u.pileStats.deck; u.discard = u.pileStats.discard; } });
      e.hand = sc.hand.map(cardOf);
      if (sc.hurt) e.hp = Math.max(1, Math.floor(e.maxHp * .4));
      if (sc.negative) e.statuses = ['毒'];
      if (sc.intent !== undefined) e.intent = sc.intent;
      if (sc.deadAlly) b.enemies.push({ ...e, uid: 'e9', hp: 0, maxHp: e.maxHp, hand: [], battleRelics: [], stats: e.stats, pileStats: e.pileStats });
      const canPlay = W.BattleSystem.canPlay(e, e.hand[0], b);
      let move = null, err = null, use = null, log = [];
      try { move = W.BattleAI.choose(b, e, W.BattleSystem.canPlay); } catch (x) { err = String(x); }
      if (move?.card) {
        try { use = W.BattleSystem.useCard(st, e, move.target || e, move.card); } catch (x) { err = (err || '') + '|' + String(x); }
        log = (st.log || []).filter(x => String(x.text || x).includes(n)).map(x => String(x.text || x));
      }
      R.ai[n] = { canPlay, picked: move?.card?.name || null, use: use ?? null, log: log.slice(0, 2), err };
    }
    // ---- 4 专属 AI（凯西姆 / 盖伊） ----
    R.special = [];
    for (const id of ['four_general_kasim', 'four_general_guy']) {
      const grp = W.DungeonEnemyGroups.fromIds({ missionId: 'demon_castle', difficultyId: 'normal' }, 'elite', [id], st);
      await W.BattleSetup().create(st, 'demon_castle', () => {}, { test: true, enemies: grp, allyIds: ['lokar', 'manny'] });
      for (const n of (id === 'four_general_kasim' ? ['人鱼肉', '人鱼圣水'] : ['远古记忆', '狂野杀'])) {
        const b = st.battle, e = b.enemies.find(u => u.id === id);
        b.phase = 4; b.locked = false; b.animQueue = []; b.activeUid = e.uid; b.turn = 1; b.roundNo = 1;
        b.selectedSkillCard = null; b.pendingTargetUid = null; b.guyAxePicker = null; b.victoryScreen = null; b.testComplete = false; st.log = [];
        [...b.allies, ...b.enemies].forEach(u => { u.hand = []; u.hp = u.maxHp; u.intent = u.stats?.bloodlust || 1; u.statuses = []; u.block = 0;
          if (u.pileStats) { u.pileStats.deck.length = 0; u.pileStats.discard.length = 0; u.deck = u.pileStats.deck; u.discard = u.pileStats.discard; } });
        e.hand = [cardOf(n)];
        if (n === '人鱼肉') e.hp = Math.max(1, Math.floor(e.maxHp * .4));
        if (n === '人鱼圣水') e.statuses = ['毒'];
        if (n === '远古记忆') e.hand.push(cardOf('淫肉派对'));
        let move = null; try { move = W.BattleAI.choose(b, e, W.BattleSystem.canPlay); } catch (x) {}
        let use = null, log = [];
        if (move?.card) { try { use = W.BattleSystem.useCard(st, e, move.target || e, move.card); } catch (x) {}
          log = (st.log || []).filter(x => String(x.text || x).includes(n)).map(x => String(x.text || x)); }
        R.special.push({ id, n, picked: move?.card?.name || null, use: use ?? null, log: log.slice(0, 2) });
      }
    }
    // ---- 5 讨伐 / 羁绊 / 管家手册 ----
    const ids = ['four_general_preshi', 'four_general_mavica', 'four_general_kasim', 'four_general_guy', 'demon_queen_ein', 'breaker_besta'];
    R.huntDrop = Object.fromEntries(ids.map(id => [id, W.BountyRewards.hasHuntDrop(id)]));
    st.defeatedElites = [...new Set([...(st.defeatedElites || []), 'shark_captain_mordio'])];
    st.bounties = [];
    const gen = {};
    for (let i = 0; i < 400; i++) { const t = W.BountyTasks.generate(st); if (t?.type === 'hunt') gen[t.targetId] = (gen[t.targetId] || 0) + 1; }
    R.generated = gen;
    const task = { type: 'hunt', targetId: 'four_general_guy', missionId: 'demon_castle' };
    const rewards = [...new Set(Array.from({ length: 40 }, () => W.BountyRewards.rollReward(task, st)).filter(r => r?.type === 'card').map(r => r.card.name))];
    R.rewards = rewards; R.rewardMatches = rewards.every(n => W.BountyRewards.matchesTask(task, { type: 'card', card: { name: n } }));
    st.bounties = [{ id: 'hunt-test', type: 'hunt', accepted: true, missionId: 'demon_castle', targetId: 'four_general_guy', targetName: '四大将盖伊', targetType: 'elite', bonusGold: 500 }];
    st.explore = null; W.DungeonEvents.start(st, 'demon_castle', 'normal');
    R.bountyNode = W.DungeonEvents.nodes(st.explore).filter(n => n.bounty?.title === '讨伐 四大将盖伊')
      .map(n => ({ id: n.id, type: n.type, foes: n.enemies.map(e => e.id) }));
    const char = st.chars.find(c => !c.locked);
    st.bounties = [{ id: 'bond-test', type: 'bond', accepted: true, missionId: 'demon_castle', charId: char.id, charName: char.name, bonusGold: 500 }];
    const bondBefore = (st.pendingBountyRewards || []).length;
    W.BountySystem.completeDungeon(st, { complete: true, missionId: 'demon_castle', difficultyId: 'normal', party: [char.id], activeParty: [char.id], focusId: 'dc-bond-test' });
    const added = (st.pendingBountyRewards || []).slice(bondBefore);
    R.bond = { added: added.length, essence: added.every(x => x.reward?.type === 'essence'), titles: added.map(x => x.taskTitle) };
    R.bondPool = [...new Set(Array.from({ length: 60 }, () => W.BountyTasks.generate(st)).filter(t => t?.type === 'bond').map(t => t.missionId))];
    const P = W.ButlerManualProgress;
    st.butlerFeats = []; st.butlerTab = 'elite';
    P.recordBattle(st, ['four_general_guy', 'demon_queen_ein'], 'warrior');
    R.butler = { elite: P.enemiesOf('demon_castle', 'elite').map(e => e.id), boss: P.enemiesOf('demon_castle', 'boss').map(e => e.id),
      hasElite: P.has(st, 'elite', 'four_general_guy', 'warrior'), hasBoss: P.has(st, 'boss', 'demon_queen_ein', 'warrior'),
      renderGuy: W.ButlerManual.render(st).includes('四大将盖伊'), missions: P.missions().map(m => m.id) };
    return R;
  });
  await br.close();
  const errs = HELP.relevantErrors(errors);
  // 断言
  ck('01 12 张魔王城卡牌四处装配齐全（eliteCards/marketCards/cardCodex/eliteUnlocks）',
    Object.values(R.mount.elite).every(n => n === 4) && Object.values(R.mount.market).every(n => n === 4)
    && Object.values(R.mount.codex).every(n => n === 1) && Object.keys(R.mount.unlocks).length === 6, R.mount);
  ck('02 商店池含全部 12 张，40 次真实刷新 12 张全出现',
    ['淫斗','淫肉派对','速杀','整理箱','暗杀','冰哈酒','风杀','花妖秘药','人鱼肉','人鱼圣水','远古记忆','狂野杀'].every(n => R.shopPool.includes(n) && R.shopSeen[n] > 0), R.shopSeen);
  ck('03 真实商店购买把魔王城卡加入公共牌库',
    R.buy.ok && R.buy.after === R.buy.before + 1, R.buy);
  ck('04 玩家获得的卡同步怪物牌库（敌我 pile 同数量同名字集合）',
    R.pile.enemyHas === R.pile.shared && R.pile.allyHas === R.pile.shared && R.pile.same, R.pile);
  ck('05 副本内获得的卡也同步怪物牌库（explore.earned.cards）',
    R.earned.enemyHas === 1 && R.earned.allyHas === 1, R.earned);
  const mustUse = ['淫斗', '淫肉派对', '速杀', '整理箱', '暗杀', '冰哈酒', '风杀', '花妖秘药', '狂野杀'];
  ck('06 通用 AI 会用原有 9 张魔王城卡且真实结算有发动战报',
    mustUse.every(n => R.ai[n].canPlay && R.ai[n].picked === n && R.ai[n].log.length > 0 && !R.ai[n].err),
    mustUse.filter(n => R.ai[n].picked !== n || !R.ai[n].log.length));
  ck('07 647 修复：通用 AI 会用人鱼肉 / 人鱼圣水 / 远古记忆且结算生效',
    ['人鱼肉', '人鱼圣水', '远古记忆'].every(n => R.ai[n].picked === n && R.ai[n].log.length > 0 && !R.ai[n].err),
    ['人鱼肉', '人鱼圣水', '远古记忆'].map(n => [n, R.ai[n]]));
  ck('08 专属 AI（凯西姆 / 盖伊）四张卡不回归',
    R.special.length === 4 && R.special.every(x => x.picked === x.n && x.log.length > 0), R.special);
  ck('09 魔王城 6 个精英/领主都有讨伐掉落、任务池能生成 4 精英与 2 领主',
    Object.values(R.huntDrop).every(Boolean)
    && ['four_general_preshi', 'four_general_mavica', 'four_general_kasim', 'four_general_guy', 'demon_queen_ein', 'breaker_besta'].every(id => R.generated[id] > 0), R.generated);
  ck('10 讨伐奖励只给对应魔王城卡且节点强制注入目标并标记',
    R.rewards.length > 0 && R.rewards.every(n => ['远古记忆', '狂野杀'].includes(n)) && R.rewardMatches
    && R.bountyNode.length > 0 && R.bountyNode.every(n => n.type === 'elite' && n.foes.includes('four_general_guy')), { rewards: R.rewards, node: R.bountyNode });
  ck('11 羁绊任务池含魔王城，通关完成给精华奖励',
    R.bondPool.includes('demon_castle') && R.bond.added === 1 && R.bond.essence, { bondPool: R.bondPool, bond: R.bond });
  ck('12 管家手册按数据表自动派生魔王城 4 精英 2 领主并记录/渲染',
    R.butler.elite.length === 4 && R.butler.boss.length === 2 && R.butler.hasElite && R.butler.hasBoss
    && R.butler.renderGuy && R.butler.missions.includes('demon_castle'), R.butler);
  ck('13 零 JS 错误', errs.length === 0, errs);
  console.log(`647 魔王城卡牌全链实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
