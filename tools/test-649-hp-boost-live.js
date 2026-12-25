// 649 实机（659 撤销普通怪 +50%）：真实 publish 浏览器链验证六副本三档生命值 普通回基线 / 精英领主 +100%，
// 且攻击/魔力/速度、特色权重、难度倍率、测试选怪、推荐等级链均不回归。零产品 mock。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || '/data/workspace/.pw-browsers';
const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [__dirname, '/data/workspace/repo'] }));
const HELP = require(path.join(__dirname, '..', 'tests', 'helpers', 'preview-game.js'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) pass += 1; else red.push(n); console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? ` ← ${String(JSON.stringify(d)).slice(0, 600)}` : '')); };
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
    const OLD = { normal: 0.7, elite: 1.6, boss: 2.4 };
    const RATIO = { normal: 0.8, elite: 1.6, boss: 1.6 }; // 663 全档减 20% 后相对 648 基线
    const chars = W.GameDataCharacters;
    const ref = (id, k) => chars.reduce((s, t) => s + P.statsAt(t, GW.recommendedLevels[id][1])[charKey[k]], 0) / chars.length;
    const R = { coef: G.enemyBalance, total: 0, byMission: {}, scaling: {}, testEnemies: {}, notices: {} };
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
          expectHp: expect('hp', tier.hp), oldHp: expect('hp', OLD[t]),
          othersExact: ['attack', 'magic', 'speed'].every(k => e[k] === expect(k, tier.hp)) };
      });
      R.total += rows.length;
      R.byMission[id] = { n: rows.length,
        hpExact: rows.every(x => x.hp === x.expectHp),
        othersExact: rows.every(x => x.othersExact),
        ratioOK: rows.every(x => Math.abs(x.hp / x.oldHp - RATIO[x.type]) <= 0.02),
        minRatio: Math.min(...rows.map(x => x.hp / x.oldHp)),
        maxRatio: Math.max(...rows.map(x => x.hp / x.oldHp)),
        byType: Object.fromEntries(['normal', 'elite', 'boss'].map(t => {
          const l = rows.filter(x => x.type === t);
          return [t, { n: l.length, hp: Math.round(l.reduce((s, x) => s + x.hp, 0) / l.length),
            oldHp: Math.round(l.reduce((s, x) => s + x.oldHp, 0) / l.length) }];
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
    // 648 推荐等级与远古记忆链不回归
    R.notices.levels = G.missions.map(m => `${m.id}:${(m.recommendedLevel || []).join('-')}`);
    R.notices.teamTags = (W.VillaTeamUI.team(W.state).match(/recommend-level/g) || []).length;
    return R;
  });
  await br.close();
  const errs = HELP.relevantErrors(errors);
  ck('01 三档生命系数恰为 0.56 / 2.56 / 3.84（659 撤销普通怪 +50%），输出与速度系数保持 648 原值',
    R.coef.normal.hp === 0.56 && R.coef.elite.hp === 2.56 && R.coef.boss.hp === 3.84
    && R.coef.normal.attack === 0.9 && R.coef.normal.magic === 0.9 && R.coef.normal.speed === 0.95
    && R.coef.elite.attack === 1 && R.coef.elite.magic === 1 && R.coef.elite.speed === 1
    && R.coef.boss.attack === 1.1 && R.coef.boss.magic === 1.1 && R.coef.boss.speed === 1.05, R.coef);
  ck('02 全部 54 只怪生命值精确等于「角色成长锚点 × 新系数 × 特色权重」',
    R.total === 54 && Object.values(R.byMission).every(m => m.hpExact),
    Object.fromEntries(Object.entries(R.byMission).map(([k, m]) => [k, m.hpExact])));
  ck('03 663 全档减20%：相对 648 基线 0.8 / 1.6 / 1.6（四舍五入容差 ≤2%）',
    Object.values(R.byMission).every(m => m.ratioOK),
    Object.fromEntries(Object.entries(R.byMission).map(([k, m]) => [k, { ratioOK: m.ratioOK, min: m.minRatio, max: m.maxRatio }])));
  ck('04 攻击力/魔力/速度逐只与 648 公式完全一致（本轮只动生命值）',
    Object.values(R.byMission).every(m => m.othersExact),
    Object.fromEntries(Object.entries(R.byMission).map(([k, m]) => [k, m.othersExact])));
  ck('05 六副本三档生命均值仍逐副本递增；精英/BOSS 加压、普通怪为 648 基线的 0.8',
    ['normal', 'elite', 'boss'].every(t => {
      const v = Object.values(R.byMission).map(m => m.byType[t].hp),
        old = Object.values(R.byMission).map(m => m.byType[t].oldHp);
      return v.every((x, i) => i === 0 || x > v[i - 1])
        && (t === 'normal' ? v.every((x, i) => Math.abs(x / old[i] - 0.8) <= 0.02)
          : v.every((x, i) => x > old[i]));
    }), Object.fromEntries(Object.entries(R.byMission).map(([k, m]) => [k, m.byType])));
  ck('06 难度倍率仍叠加（普通 100% / 英雄 300%），测试战斗选怪同步同一份数值',
    R.scaling.normal * 3 === R.scaling.hell && R.scaling.normalAtk * 3 === R.scaling.hellAtk
    && R.testEnemies.len === 54 && R.testEnemies.worldLen === 54 && R.testEnemies.statsMatch,
    { scaling: R.scaling, testEnemies: R.testEnemies });
  ck('07 648 六副本推荐等级与 36 处显示标签不回归',
    R.notices.levels.join() === 'machine_factory:1-5,underwater_train:6-10,orc_dungeon:11-15,ruins_sand_city:16-20,tenri_institute:21-25,demon_castle:26-30'
    && R.notices.teamTags === 36, R.notices);
  ck('08 零 JS 错误', errs.length === 0, errs);
  console.log(`649 生命加压 / 659 撤销 / 663 全档减20% 实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
