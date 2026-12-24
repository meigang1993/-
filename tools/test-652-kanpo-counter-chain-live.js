// 652 看破响应链实机：真实 publish 浏览器 + 真实全局链，验证【看破】能否
// 响应抵消全库 22 张战术牌，以及虚拟/转换战术牌相关技能能否被抵消。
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
    const tactics = G.cardCodex.filter(c => c.type === 'tactic');
    const cardOf = n => ({ ...(G.eliteCards.find(c => c.name === n) || G.marketCards.find(c => c.name === n) || G.cardCodex.find(c => c.name === n)) });
    const src = G.enemies.demon_castle;
    await W.BattleSetup().create(st, 'demon_castle', () => {}, { test: true,
      enemies: [src.find(e => e.id === 'demon_queen_thrall')], allyIds: ['lokar', 'manny'] });
    const R = { tactics: tactics.map(c => c.name), rows: {}, virtual: {}, static: {} };
    const setup = (defN = 1, relic = null) => {
      const b = st.battle, e = b.enemies[0];
      b.phase = 4; b.locked = false; b.animQueue = []; b.activeUid = e.uid; b.turn = 1; b.roundNo = 1;
      b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null; b.manualCounter = null;
      b.supportHandoff = null; b.krowRepeatResume = null; b.victoryScreen = null; b.testComplete = false; b.defeat = false; st.log = [];
      st.settings.manualResponse = false;
      [...b.allies, ...b.enemies].forEach(u => { u.hand = []; u.hp = u.maxHp; u.intent = u.stats?.bloodlust || 1;
        u.statuses = []; u.battleRelics = []; u.block = 0; u.noResponse = false; u.usedKrowRecord = false;
        delete u.usedArmyOrder; delete u.usedDemonPoker; delete u.usedMagicMissile;
        if (u.pileStats) { u.pileStats.deck.length = 0; u.pileStats.discard.length = 0; u.deck = u.pileStats.deck; u.discard = u.pileStats.discard; } });
      if (relic) e.battleRelics.push(relic);
      for (let i = 0; i < defN; i++) b.allies[0].hand.push(cardOf('看破'));
      b.allies[0].hand.push(cardOf('杀（普攻）'));
      return { b, e, target: b.allies[0] };
    };
    const logText = () => (st.log || []).map(x => String(x.text || x)).join(' | ');
    const rec = (name, fn, defN = 1, relic = null) => {
      const s = setup(defN, relic); let err = null;
      try { fn(s); } catch (x) { err = String(x); }
      R.virtual[name] = { counters: (logText().match(/使用看破，使/g) || []).length,
        log: logText().slice(0, 360), err };
    };
    // ---- 1 全库 22 张战术牌逐张 ----
    for (const c of tactics) {
      const s = setup(), e = s.e;
      e.hand = [cardOf(c.name)];
      if (c.name === '伤口处理') e.hp = Math.max(1, Math.floor(e.maxHp * .4));
      let err = null, target = s.target;
      if (c.name === '伤口处理') target = e;
      try { W.BattleSystem.useCard(st, e, target, e.hand[0]); } catch (x) { err = String(x); }
      R.rows[c.name] = { counterable: W.CardUtils.isCounterableTactic(cardOf(c.name)),
        counters: (logText().match(/使用看破，使/g) || []).length,
        log: logText().slice(0, 260), err };
    }
    // ---- 2 虚拟 / 转换战术牌技能 ----
    rec('军令状 → 虚拟魔王军入侵', s => {
      s.e.hand.push({ ...cardOf('杀（普攻）'), suit: '♠' }, { ...cardOf('闪'), suit: '♠' });
      W.BakarSkills.useArmyOrder(st, s.e, { ...cardOf('军令状'), _bagIndexes: [0, 1] }, W.BattleSystem.useCard);
    }, 1, '军令状');
    rec('魔法巡飞弹 → 虚拟魔弹特攻', s => W.OrcDungeonSkills.useMagicMissile(st, s.e, s.target, W.BattleSystem.useCard));
    rec('鬼王扑克 → 转换魔弹特攻', s => {
      const cost = { ...cardOf('杀（普攻）'), suit: '♠' };
      W.BattleSystem.useCard(st, s.e, s.target, W.CardUtils.convertAs('魔弹特攻', cost,
        { type: 'tactic', convertedTactic: true, _skill: true, _relicSkill: true,
          _skipHandMove: true, _entitySourceCard: cost, _entityConversion: true }));
    });
    rec('克罗研究记录 → _repeat 额外结算', s => {
      s.e.hand.push(cardOf('拆解'));
      W.BattleSystem.useCard(st, s.e, s.target, s.e.hand[0]);
    }, 2, '克罗研究记录');
    rec('虚拟战术牌 _skill + virtual', s => W.BattleSystem.useCard(st, s.e, s.target,
      W.CardUtils.cloneEntity('魔王军入侵', { virtual: true, _skill: true, _skipHandMove: true })));
    rec('纯技能牌 _skill 无 virtual（不该抵消）', s => W.BattleSystem.useCard(st, s.e, s.target,
      { name: '技能牌夹具', type: 'tactic', _skill: true, _skipHandMove: true, text: '占位文案' }));
    rec('ignoreResponse 战术牌（不该抵消）', s => W.BattleSystem.useCard(st, s.e, s.target,
      { ...cardOf('拆解'), ignoreResponse: true }));
    rec('血色刺伞 → 虚拟机枪扫杀（杀牌，不该被看破抵消）', s =>
      W.SakuraRisaCombatSkills?.bloodUmbrella?.(st, s.e, s.target, { useCard: W.BattleSystem.useCard }));
    // ---- 3 静态单一真相源 ----
    ['零头小利', '远古记忆', '魔王军入侵', '魔弹特攻', '拆解'].forEach(n => {
      R.static[n] = W.CardUtils.isCounterableTactic(cardOf(n));
    });
    return R;
  });
  await br.close();
  const errs = HELP.relevantErrors(errors);
  const bad = Object.entries(R.rows).filter(([n, v]) => !v.counterable || v.counters !== 1 || v.err);
  ck('01 全库 22 张战术牌全部可被【看破】响应抵消且零异常', R.tactics.length === 22 && bad.length === 0,
    bad.map(([n, v]) => [n, v]));
  ck('02 652 修复点：【零头小利】被抵消后专用结算不执行（无 3 选 1 战报）',
    R.rows['零头小利'].counters === 1 && !/选择.*加入手牌/.test(R.rows['零头小利'].log), R.rows['零头小利']);
  ck('03 652 修复点：【远古记忆】被抵消后不叠层（无「下一张战术牌伤害」战报）',
    R.rows['远古记忆'].counters === 1 && !/下一张战术牌伤害/.test(R.rows['远古记忆'].log), R.rows['远古记忆']);
  ck('04 虚拟战术牌（军令状 / 魔法巡飞弹 / _skill+virtual）均被看破抵消',
    ['军令状 → 虚拟魔王军入侵', '魔法巡飞弹 → 虚拟魔弹特攻', '虚拟战术牌 _skill + virtual']
      .every(n => R.virtual[n].counters === 1 && !R.virtual[n].err),
    Object.fromEntries(['军令状 → 虚拟魔王军入侵', '魔法巡飞弹 → 虚拟魔弹特攻', '虚拟战术牌 _skill + virtual'].map(n => [n, R.virtual[n]])));
  ck('05 转换战术牌（鬼王扑克 convertAs 产物）被看破抵消',
    R.virtual['鬼王扑克 → 转换魔弹特攻'].counters === 1, R.virtual['鬼王扑克 → 转换魔弹特攻']);
  ck('06 克罗研究记录 _repeat 额外结算同样走看破响应（两次结算各可抵消）',
    R.virtual['克罗研究记录 → _repeat 额外结算'].counters === 2,
    R.virtual['克罗研究记录 → _repeat 额外结算']);
  ck('07 豁免口径：纯技能牌 / ignoreResponse / 虚拟杀牌不被看破抵消',
    ['纯技能牌 _skill 无 virtual（不该抵消）', 'ignoreResponse 战术牌（不该抵消）',
      '血色刺伞 → 虚拟机枪扫杀（杀牌，不该被看破抵消）']
      .every(n => R.virtual[n].counters === 0 && !R.virtual[n].err),
    Object.fromEntries(['纯技能牌 _skill 无 virtual（不该抵消）', 'ignoreResponse 战术牌（不该抵消）', '血色刺伞 → 虚拟机枪扫杀（杀牌，不该被看破抵消）'].map(n => [n, R.virtual[n]])));
  ck('08 isCounterableTactic 单一真相源：零头小利/远古记忆/魔王军入侵/魔弹特攻/拆解 全部 true',
    Object.values(R.static).every(Boolean), R.static);
  ck('E1 零 JS 错误', errs.length === 0, errs);
  console.log(`652 看破响应链实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
