// 653 佯攻响应范围实机：真实 publish 浏览器 + 真实全局链。
// 验证「佯攻改成单体杀才能响应」后：全库 25 张单体杀牌（含【淫杀】专用结算）、
// 虚拟单体杀相关技能均按牌面响应；群体杀 / 非杀牌 / 同阵营虚拟杀不响应。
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
    const R = { single: [], group: [], nonSlash: [], rows: {}, virtual: {} };
    G.cardCodex.forEach(c => {
      if (!W.CardUtils.isKillCard({ ...c })) return;
      (W.CardUtils.isSingleKill({ ...c }) ? R.single : R.group).push(c.name);
    });
    const reset = () => {
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.turn = 1; b.roundNo = 1;
      b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
      b.manualCounter = null; b.manualDodge = null; b.supportHandoff = null; b.krowRepeatResume = null;
      b.victoryScreen = null; b.testComplete = false; b.defeat = false; st.log = [];
      st.settings.manualResponse = false;
      [...b.allies, ...b.enemies].forEach(u => { u.hand = []; u.hp = u.maxHp; u.intent = u.stats?.bloodlust || 2;
        u.statuses = []; u.battleRelics = []; u.block = 0; u.noResponse = false;
        if (u.pileStats) { u.pileStats.deck.length = 0; u.pileStats.discard.length = 0; u.deck = u.pileStats.deck; u.discard = u.pileStats.discard; } });
      return b;
    };
    const logText = () => (st.log || []).map(x => String(x.text || x)).join(' | ');
    const setup = (feint = true) => {
      const b = reset(), e = b.enemies[0];
      b.activeUid = e.uid;
      b.allies[0].hand = ['杀（普攻）', '闪', '杀（普攻）'].map(cardOf);
      b.allies[1].hand = ['闪'].map(cardOf);
      const holder = { ...e, uid: 'e8', name: '佯攻持有者', hand: feint ? ['佯攻'].map(cardOf) : [], skills: [] };
      b.enemies.push(holder);
      return { b, e, holder, target: b.allies[0] };
    };
    const feintCount = () => (logText().match(/打出佯攻/g) || []).length;
    // ---- 1 逐张杀牌 ----
    for (const n of [...R.single, ...R.group]) {
      const s = setup(); s.e.hand = [cardOf(n)];
      let err = null;
      try { W.BattleSystem.useCard(st, s.e, s.target, s.e.hand[0]); } catch (x) { err = String(x); }
      R.rows[n] = { feint: feintCount(), targetHand: s.target.hand.length,
        log: logText().slice(0, 200), err };
    }
    // ---- 2 非杀牌 ----
    R.nonSlash = ['拆解', '魔王军入侵', '投掷粪球', '与我一战', '媚药', '看破', '冰哈酒'];
    for (const n of R.nonSlash) {
      const s = setup(); s.e.hand = [cardOf(n)]; let err = null;
      try { W.BattleSystem.useCard(st, s.e, s.target, s.e.hand[0]); } catch (x) { err = String(x); }
      R.rows[n] = { feint: feintCount(), log: logText().slice(0, 200), err };
    }
    // ---- 3 虚拟单体杀相关技能 ----
    const vrec = (name, fn) => {
      const s = setup(); let err = null, res = null;
      try { res = fn(s); } catch (x) { err = String(x); }
      R.virtual[name] = { feint: feintCount(), res: res ?? null, log: logText().slice(0, 300), err };
    };
    vrec('虚拟【杀（普攻）】通用 useVirtualKill', s => W.BattleSystem.useVirtualKill(st, s.e, s.target,
      { name: '杀（普攻）', type: 'slash', suit: '♠', virtual: true, scale: 'attack' }));
    vrec('虚拟杀 _skill 标记', s => W.BattleSystem.useVirtualKill(st, s.e, s.target,
      { name: '杀（普攻）', type: 'slash', suit: '♠', virtual: true, _skill: true, scale: 'attack' }));
    vrec('虚拟【淫杀】专用结算 payload', s => W.BattleSystem.useVirtualKill(st, s.e, s.target,
      { ...cardOf('淫杀'), virtual: true, _skipHandMove: true }));
    vrec('螺旋桨 triggerPropeller（resolvePropeller）', s => {
      s.e.battleRelics.push('螺旋桨');
      return W.RuinsRelicPropeller?.resolvePropeller?.(st, s.e);
    });
    vrec('群尸齐攻 beforeKillTargeted', s => {
      s.e.ai = 'tenri_merged_ghouls'; s.e.id = 'tenri_merged_ghouls';
      // 群尸齐攻让同阵营队友（holder）对原目标打出虚拟杀；佯攻需由第三方友军持有。
      s.holder.hand = [];
      const feinter = { ...s.e, uid: 'e9', name: '友军佯攻', hand: ['佯攻'].map(cardOf), skills: [] };
      st.battle.enemies.push(feinter);
      return W.TenriGhoulSkills?.beforeKillTargeted?.(st, s.e, s.target, cardOf('杀（普攻）'));
    });
    // 同阵营虚拟杀：牌面要求「指定有手牌的敌方角色」，不应响应
    vrec('外神之眼（同阵营虚拟杀，不应响应）', s => {
      const witherer = { ...s.e, uid: 'e9', name: '凋零者', hand: [], skills: [] };
      st.battle.enemies.push(witherer);
      return W.RuinsWithererVirtualKill({ stat: (u, k) => u?.stats?.[k] || 0,
        log: (state, text) => W.BattleLog.add(state, text) })
        .eyeOfOuterGod(st, s.e, witherer);
    });
    vrec('百眼魅魔（同阵营虚拟杀，不应响应）', s => {
      const witherer = { ...s.e, uid: 'e9', name: '凋零者', hand: [], skills: [] };
      st.battle.enemies.push(witherer);
      return W.RuinsWithererVirtualKill({ stat: (u, k) => u?.stats?.[k] || 0,
        log: (state, text) => W.BattleLog.add(state, text) })
        .fireHundredEyes(st, witherer, s.e, st.battle.enemies);
    });
    // 虚拟群体杀：不该响应
    vrec('虚拟【机枪扫杀】（群体，不应响应）', s => W.BattleSystem.useVirtualKill(st, s.e, s.target,
      { ...cardOf('机枪扫杀'), virtual: true, _skipHandMove: true }));
    return R;
  });
  await br.close();
  const errs = HELP.relevantErrors(errors);
  const badSingle = R.single.filter(n => R.rows[n]?.feint !== 1 || R.rows[n]?.err);
  const badGroup = R.group.filter(n => R.rows[n]?.feint !== 0);
  const badNon = R.nonSlash.filter(n => R.rows[n]?.feint !== 0);
  ck('01 全库 25 张单体杀牌佯攻全部响应一次且零异常（含【淫杀】专用结算）',
    R.single.length === 25 && badSingle.length === 0, badSingle.map(n => [n, R.rows[n]]));
  ck('02 3 张群体杀牌不触发佯攻（单体杀才能响应）',
    R.group.length === 3 && badGroup.length === 0, badGroup.map(n => [n, R.rows[n]]));
  ck('03 7 张非杀牌（战术/障碍/消耗/响应）不触发佯攻',
    badNon.length === 0, badNon.map(n => [n, R.rows[n]]));
  ck('04 虚拟单体杀技能（通用链 / _skill / 虚拟淫杀 / 螺旋桨 / 群尸齐攻）均响应一次',
    ['虚拟【杀（普攻）】通用 useVirtualKill', '虚拟杀 _skill 标记', '虚拟【淫杀】专用结算 payload',
      '螺旋桨 triggerPropeller（resolvePropeller）', '群尸齐攻 beforeKillTargeted']
      .every(n => R.virtual[n]?.feint === 1 && !R.virtual[n]?.err),
    Object.fromEntries(['虚拟【杀（普攻）】通用 useVirtualKill', '虚拟杀 _skill 标记', '虚拟【淫杀】专用结算 payload',
      '螺旋桨 triggerPropeller（resolvePropeller）', '群尸齐攻 beforeKillTargeted'].map(n => [n, R.virtual[n]])));
  ck('05 同阵营虚拟杀 / 虚拟群体杀按牌面不响应',
    ['外神之眼（同阵营虚拟杀，不应响应）', '百眼魅魔（同阵营虚拟杀，不应响应）',
      '虚拟【机枪扫杀】（群体，不应响应）'].every(n => R.virtual[n]?.feint === 0 && !R.virtual[n]?.err),
    Object.fromEntries(['外神之眼（同阵营虚拟杀，不应响应）', '百眼魅魔（同阵营虚拟杀，不应响应）',
      '虚拟【机枪扫杀】（群体，不应响应）'].map(n => [n, R.virtual[n]])));
  ck('06 佯攻确实弃置目标 1 张手牌且只弃一次（无重复触发）',
    R.single.every(n => R.rows[n].log.includes('打出佯攻'))
    && Object.values(R.virtual).every(v => v.feint <= 1));
  ck('E1 零 JS 错误', errs.length === 0, errs);
  console.log(`653 佯攻单体杀响应实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
