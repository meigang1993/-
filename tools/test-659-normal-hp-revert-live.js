// 659 实机：真实 publish 浏览器链验证「撤销 649 给普通怪加的 50% 生命」。
// 六副本全部 54 只怪逐只核对：普通怪 hp 回到 648 基线（相对 649 加压版 ÷1.5），
// 精英/BOSS 仍 ×2；攻击/魔力/速度、特色权重、难度倍率、测试选怪均不回归。零产品 mock。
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
  await p.locator('#view').waitFor({ state: 'visible' }); await sleep(1500);
  await p.locator('[data-start-game]').click(); await HELP.dismissOpeningStory(p);
  await p.locator('.villa-hall').waitFor({ state: 'visible' });
  await p.evaluate(() => Promise.all(['battle', 'dungeon', 'hall'].map(n => window.GameBundles.load(n))));
  const R = await p.evaluate(() => {
    const W = window, G = W.GameData, GW = W.GameDataWorld, P = W.CharacterProgression;
    const keys = ['hp', 'attack', 'magic', 'speed'], charKey = { hp: 'maxHp', attack: 'attack', magic: 'magic', speed: 'speed' };
    const OLD = { normal: 0.7, elite: 1.6, boss: 2.4 };   // 648 基线
    const BOOST = { normal: 1.05, elite: 3.2, boss: 4.8 }; // 649 加压版
    const chars = W.GameDataCharacters;
    const ref = (id, k) => chars.reduce((s, t) => s + P.statsAt(t, GW.recommendedLevels[id][1])[charKey[k]], 0) / chars.length;
    const R = { coef: G.enemyBalance, total: 0, byMission: {}, scaling: {}, testEnemies: {} };
    Object.entries(GW.recommendedLevels).forEach(([id]) => {
      const raw = GW.enemies[id], got = G.enemies[id];
      const means = {};
      ['normal', 'elite', 'boss'].forEach(t => {
        const tierRaw = raw.filter(e => e?.type === t);
        means[t] = Object.fromEntries(keys.map(k => [k, tierRaw.length
          ? tierRaw.reduce((s, e) => s + (Number(e[k]) || 0), 0) / tierRaw.length : 0]));
      });
      const rows = got.map(e => {
        const orig = raw.find(x => x.id === e.id), t = e.type, tier = G.enemyBalance[t];
        const w = k => means[t][k] > 0 ? Math.min(1.25, Math.max(0.8, (Number(orig[k]) || 0) / means[t][k])) : 1;
        const expect = (k, hpCoef) => Math.max(k === 'hp' ? 10 : 1,
          Math.round(ref(id, k) * (k === 'hp' ? hpCoef : tier[k]) * w(k)));
        return { id: e.id, type: t, hp: e.hp,
          expectHp: expect('hp', tier.hp), baseHp: expect('hp', OLD[t]), boostHp: expect('hp', BOOST[t]),
          othersExact: ['attack', 'magic', 'speed'].every(k => e[k] === expect(k, tier.hp)) };
      });
      R.total += rows.length;
      R.byMission[id] = { n: rows.length,
        hpExact: rows.every(x => x.hp === x.expectHp),
        baseExact: rows.filter(x => x.type === 'normal').every(x => Math.abs(x.hp / x.baseHp - 0.8) <= 0.02),
        revertOK: rows.filter(x => x.type === 'normal').every(x => x.hp > 0 && Math.abs(x.boostHp / x.hp - 1.875) <= 0.03),
        eliteBossOK: rows.filter(x => x.type !== 'normal').every(x => Math.abs(x.hp / x.baseHp - 1.6) <= 0.02),
        othersExact: rows.every(x => x.othersExact),
        byType: Object.fromEntries(['normal', 'elite', 'boss'].map(t => {
          const l = rows.filter(x => x.type === t);
          return [t, { n: l.length, hp: Math.round(l.reduce((s, x) => s + x.hp, 0) / l.length),
            base: Math.round(l.reduce((s, x) => s + x.baseHp, 0) / l.length),
            boost: Math.round(l.reduce((s, x) => s + x.boostHp, 0) / l.length) }];
        })) };
    });
    const sample = G.enemies.demon_castle.find(e => e.id === 'demon_queen_ein');
    R.scaling = { normal: G.scaleEnemyStats(sample, G.difficulties.normal, 'boss').hp,
      hell: G.scaleEnemyStats(sample, G.difficulties.hell, 'boss').hp,
      normalAtk: G.scaleEnemyStats(sample, G.difficulties.normal, 'boss').attack,
      hellAtk: G.scaleEnemyStats(sample, G.difficulties.hell, 'boss').attack };
    R.testEnemies = { len: G.testEnemies.length, worldLen: GW.testEnemies.length,
      statsMatch: JSON.stringify(G.testEnemies.map(e => [e.hp, e.attack, e.magic, e.speed]))
        === JSON.stringify(Object.values(G.enemies).flat().map(e => [e.hp, e.attack, e.magic, e.speed])) };
    return R;
  });
  await br.close();
  const errs = HELP.relevantErrors(errors);
  ck('01 全部 54 只怪生命值精确等于「角色成长锚点 × 运行态系数 × 特色权重」，系数 0.56 / 2.56 / 3.84',
    R.total === 54 && R.coef.normal.hp === 0.56 && R.coef.elite.hp === 2.56 && R.coef.boss.hp === 3.84
    && Object.values(R.byMission).every(m => m.hpExact),
    { total: R.total, coef: R.coef, hpExact: Object.fromEntries(Object.entries(R.byMission).map(([k, m]) => [k, m.hpExact])) });
  ck('02 663 后普通怪为 648 基线 ×0.8、相对 649 加压版 1/1.875',
    Object.values(R.byMission).every(m => m.baseExact && m.revertOK),
    Object.fromEntries(Object.entries(R.byMission).map(([k, m]) => [k, m.byType.normal])));
  ck('03 精英/BOSS 生命为 648 基线 ×1.6（663 减20%），三档输出/速度系数不变',
    Object.values(R.byMission).every(m => m.eliteBossOK && m.othersExact)
    && R.coef.normal.attack === 0.9 && R.coef.normal.magic === 0.9 && R.coef.normal.speed === 0.95
    && R.coef.elite.attack === 1 && R.coef.elite.magic === 1 && R.coef.elite.speed === 1
    && R.coef.boss.attack === 1.1 && R.coef.boss.magic === 1.1 && R.coef.boss.speed === 1.05,
    Object.fromEntries(Object.entries(R.byMission).map(([k, m]) => [k, { eliteBossOK: m.eliteBossOK, othersExact: m.othersExact }])));
  ck('04 六副本三档生命均值逐副本递增；普通怪均值回落基线、精英/BOSS 仍高于基线',
    ['normal', 'elite', 'boss'].every(t => {
      const v = Object.values(R.byMission).map(m => m.byType[t].hp);
      return v.every((x, i) => i === 0 || x > v[i - 1]);
    }) && Object.values(R.byMission).every(m => m.byType.normal.hp < m.byType.normal.boost
      && m.byType.elite.hp > m.byType.elite.base && m.byType.boss.hp > m.byType.boss.base),
    Object.fromEntries(Object.entries(R.byMission).map(([k, m]) => [k, m.byType])));
  ck('05 难度倍率仍叠加（普通 100% / 英雄 300%），测试战斗选怪同步同一份数值',
    R.scaling.normal * 3 === R.scaling.hell && R.scaling.normalAtk * 3 === R.scaling.hellAtk
    && R.testEnemies.len === 54 && R.testEnemies.worldLen === 54 && R.testEnemies.statsMatch,
    { scaling: R.scaling, testEnemies: R.testEnemies });
  ck('06 零 JS 错误', errs.length === 0, errs);
  console.log(`659 撤销 / 663 全档减20% 实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
