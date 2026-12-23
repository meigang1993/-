// 648 实机：真实 publish 浏览器链验证「远古记忆→伤害战术牌」、六副本推荐等级显示、
// 怪物四项属性按角色成长 × 推荐等级重平衡、难度倍率与测试战斗选怪同步。零产品 mock。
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
  await p.locator('#view').waitFor({ state: 'visible' }); await sleep(1500);
  await p.locator('[data-start-game]').click(); await HELP.dismissOpeningStory(p);
  await p.locator('.villa-hall').waitFor({ state: 'visible' });
  await p.evaluate(() => Promise.all(['battle', 'dungeon', 'hall'].map(n => window.GameBundles.load(n))));
  const R = await p.evaluate(async () => {
    const W = window, st = W.state, G = W.GameData, GW = W.GameDataWorld;
    const keys = ['hp', 'attack', 'magic', 'speed'], charKey = { hp: 'maxHp', attack: 'attack', magic: 'magic', speed: 'speed' };
    const R = {};
    const ranges = { machine_factory: [1, 5], underwater_train: [6, 10], orc_dungeon: [11, 15],
      ruins_sand_city: [16, 20], tenri_institute: [21, 25], demon_castle: [26, 30] };
    const order = Object.keys(ranges);
    // ---- 1 推荐等级 ----
    R.missions = G.missions.map(m => ({ id: m.id, range: m.recommendedLevel, text: G.recommendedLevelText(m) }));
    R.teamTags = (W.VillaTeamUI.team(st).match(/recommend-level/g) || []).length;
    R.teamTexts = [...W.VillaTeamUI.team(st).matchAll(/推荐等级 (\d+)-(\d+)级/g)].map(x => `${x[1]}-${x[2]}`);
    st.flags.demonCastleUnlocked = true;
    W.DungeonEvents.start(st, 'demon_castle', 'normal');
    const dh = W.DungeonRender.render(st);
    R.dungeonHead = dh.includes('推荐等级 26-30级') && dh.includes('recommend-level');
    st.explore = null;
    // ---- 2 平衡数值 ----
    const chars = W.GameDataCharacters, P = W.CharacterProgression;
    R.chars = chars.length;
    R.refs = Object.fromEntries(order.map(id => [id, Object.fromEntries(keys.map(k =>
      [k, chars.reduce((s, t) => s + P.statsAt(t, ranges[id][1])[charKey[k]], 0) / chars.length]))]));
    R.groups = {};
    order.forEach(id => {
      const raw = GW.enemies[id], got = G.enemies[id];
      const byT = (list, t) => list.filter(e => e?.type === t);
      const mean = (list, k) => list.length ? list.reduce((s, e) => s + (Number(e[k]) || 0), 0) / list.length : 0;
      const row = { n: got.length, rawSame: JSON.stringify(raw.map(e => [e.hp, e.attack, e.magic, e.speed]))
        === JSON.stringify(got.map(e => [e.hp, e.attack, e.magic, e.speed])), tiers: {} };
      ['normal', 'elite', 'boss'].forEach(t => {
        const rawT = byT(raw, t), gotT = byT(got, t), tier = G.enemyBalance[t];
        const means = Object.fromEntries(keys.map(k => [k, mean(rawT, k)]));
        const exact = gotT.every(e => keys.every(k => {
          const weight = means[k] > 0 ? Math.min(1.25, Math.max(0.8, (Number(e[k]) || 0) / means[k])) : 1;
          // 反推：用原始值算权重，验证运行值等于公式
          const orig = rawT.find(x => x.id === e.id);
          const w = means[k] > 0 ? Math.min(1.25, Math.max(0.8, (Number(orig[k]) || 0) / means[k])) : 1;
          return e[k] === Math.max(k === 'hp' ? 10 : 1,
            Math.round(R.refs[id][k] * tier[k] * w));
        }));
        row.tiers[t] = { n: gotT.length, exact,
          means: Object.fromEntries(keys.map(k => [k, mean(gotT, k)])) };
      });
      R.groups[id] = row;
    });
    R.testEnemies = { len: G.testEnemies.length, worldLen: GW.testEnemies.length,
      idsMatch: JSON.stringify(G.testEnemies.map(e => e.id)) === JSON.stringify(GW.testEnemies.map(e => e.id)),
      statsMatch: JSON.stringify(G.testEnemies.map(e => [e.hp, e.attack, e.magic, e.speed]))
        === JSON.stringify(Object.values(G.enemies).flat().map(e => [e.hp, e.attack, e.magic, e.speed])) };
    // 普通级不变 / 英雄级 3 倍仍然叠在平衡基线上
    const sample = G.enemies.demon_castle.find(e => e.id === 'demon_queen_ein');
    R.scaling = { normal: G.scaleEnemyStats(sample, G.difficulties.normal, 'boss').hp,
      hell: G.scaleEnemyStats(sample, G.difficulties.hell, 'boss').hp,
      normalAtk: G.scaleEnemyStats(sample, G.difficulties.normal, 'boss').attack,
      hellAtk: G.scaleEnemyStats(sample, G.difficulties.hell, 'boss').attack };
    // ---- 3 远古记忆 → 伤害战术牌 ----
    const cardOf = n => ({ ...G.eliteCards.find(c => c.name === n) });
    const src = G.enemies.demon_castle;
    await W.BattleSetup().create(st, 'demon_castle', () => {},
      { test: true, enemies: [src.find(e => e.id === 'demon_queen_thrall')], allyIds: ['lokar', 'manny'] });
    st.view = 'battle'; st.startOpen = false;
    R.ai = {};
    for (const [label, tactic] of [['淫肉派对', '淫肉派对'], ['魔王军入侵', '魔王军入侵'], ['与我一战', '与我一战']]) {
      const b = st.battle, e = b.enemies[0];
      b.phase = 4; b.locked = false; b.animQueue = []; b.activeUid = e.uid; b.turn = 1; b.roundNo = 1;
      b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
      b.victoryScreen = null; b.testComplete = false; b.defeat = false; b.noaCharmDiscard = null; st.log = [];
      [...b.allies, ...b.enemies].forEach(u => { u.hand = []; u.hp = u.maxHp; u.intent = u.stats?.bloodlust || 1;
        u.statuses = []; u.battleRelics = []; u.block = 0; delete u.guyAncientMemory; delete u.frozenSlash;
        if (u.pileStats) { u.pileStats.deck.length = 0; u.pileStats.discard.length = 0; u.deck = u.pileStats.deck; u.discard = u.pileStats.discard; } });
      const tc = G.eliteCards.find(c => c.name === tactic) || G.baseDeck.find(c => c.name === tactic);
      e.hand = [cardOf('远古记忆'), { ...tc }];
      const steps = [];
      for (let i = 0; i < 2; i++) {
        let mv = null; try { mv = W.BattleAI.choose(b, e, W.BattleSystem.canPlay); } catch (x) {}
        const rec = { picked: mv?.card?.name || null };
        if (mv?.card) {
          try { W.BattleSystem.useCard(st, e, mv.target || e, mv.card); } catch (x) {}
          try { W.BattleCardResumeHooks?.runHooks?.(st, e, mv.target || e, mv.card); } catch (x) {}
          rec.log = (st.log || []).filter(x => String(x.text || x).match(/远古记忆|伤害×|受到/)).map(x => String(x.text || x));
        }
        rec.memory = e.guyAncientMemory || 0;
        steps.push(rec); st.log = [];
      }
      R.ai[label] = steps;
    }
    return R;
  });
  await br.close();
  const errs = HELP.relevantErrors(errors);
  ck('01 六副本推荐等级区间与文案（1-5 / 6-10 / 11-15 / 16-20 / 21-25 / 26-30）',
    R.missions.length === 6 && R.missions.every(m => m.range && m.text === `推荐等级 ${m.range[0]}-${m.range[1]}级`)
    && ['1-5', '6-10', '11-15', '16-20', '21-25', '26-30'].every((x, i) => `${R.missions[i].range[0]}-${R.missions[i].range[1]}` === x), R.missions);
  ck('02 出征列表 6 个副本 × 6 处推荐等级标签、副本内页头部显示',
    R.teamTags === 36 && R.teamTexts.length === 36 && R.dungeonHead,
    { teamTags: R.teamTags, texts: R.teamTexts.length, dungeonHead: R.dungeonHead });
  ck('03 运行态怪物四项属性按「角色成长均值 × 档位系数 × 特色权重」精确落地，原始数据表仅作权重',
    Object.values(R.groups).every(g => g.rawSame === false
      && ['normal', 'elite', 'boss'].every(t => g.tiers[t].n > 0 && g.tiers[t].exact)),
    Object.fromEntries(Object.entries(R.groups).map(([k, g]) => [k, { rawSame: g.rawSame,
      ok: Object.fromEntries(Object.entries(g.tiers).map(([t, v]) => [t, v.exact])) }])));
  ck('04 角色成长锚点随推荐上限严格递增（全 38 名角色平均属性）',
    R.chars === 38 && ['hp', 'attack', 'magic', 'speed'].every(k => {
      const v = Object.values(R.refs).map(r => r[k]); return v.every((x, i) => i === 0 || x > v[i - 1]);
    }), R.refs);
  ck('05 六副本 normal/elite/boss 三档四属性均值逐副本递增（副本间强度递进）',
    ['normal', 'elite', 'boss'].every(t => ['hp', 'attack', 'magic', 'speed'].every(k => {
      const v = Object.values(R.groups).map(g => g.tiers[t].means[k]);
      return v.every((x, i) => i === 0 || x > v[i - 1]);
    })), Object.fromEntries(Object.entries(R.groups).map(([k, g]) => [k, g.tiers])));
  ck('06 测试战斗选怪同步平衡数值，普通级不变 / 英雄级仍 3 倍叠加',
    R.testEnemies.len === 54 && R.testEnemies.worldLen === 54 && R.testEnemies.idsMatch && R.testEnemies.statsMatch
    && R.scaling.normal === R.scaling.hell / 3 && R.scaling.normalAtk === R.scaling.hellAtk / 3,
    { testEnemies: R.testEnemies, scaling: R.scaling });
  const ai = ['淫肉派对', '魔王军入侵', '与我一战'];
  ck('07 AI 用远古记忆后必接伤害战术牌（含分数更高的魔王军入侵），翻倍生效且层数清零',
    ai.every(n => R.ai[n][0].picked === '远古记忆' && R.ai[n][0].memory === 1
      && R.ai[n][1].picked === n
      && R.ai[n][1].log.some(x => x.includes('远古记忆生效') && x.includes('伤害×2'))
      && R.ai[n][1].memory === 0), R.ai);
  ck('08 零 JS 错误', errs.length === 0, errs);
  console.log(`648 副本平衡与远古记忆实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
