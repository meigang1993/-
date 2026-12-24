// 655 赏金组与原怪物池一致性实机：真实 publish 浏览器 + 真实全局链。
// 遍历 6 副本自有池内全部 17 只精英怪与 12 位 BOSS，逐一调用赏金战
// eliteGroup / bossGroup，验证产出的每个 id 都属于该副本原怪物池、
// 组合稳定不触发 fixedGroup 的 sample(pool) 随机回退；并核对多 BOSS
// 赏金组合、6 个组常量、悬赏目标生成、节点随机组、applyBountyTargets 同源。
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
    const missionIds = Object.keys(G.enemies || {});
    const diffId = Object.keys(G.difficulties || {})[0], diff = G.difficulties[diffId];
    const R = { missions: missionIds, rows: {}, nodeGroups: {}, constants: {},
      multiBoss: {}, targetGen: {}, err: null };
    for (const id of missionIds) {
      const pool = G.enemies[id] || [], poolIds = new Set(pool.map(e => e.id));
      const row = { poolIds: [...poolIds], elite: {}, boss: {} };
      const call = (type, target) => type === 'elite'
        ? W.DungeonEnemyGroups.eliteGroup(pool, diff, target.id, st)
        : W.DungeonEnemyGroups.bossGroup(pool, diff, [target], st);
      for (const type of ['elite', 'boss']) {
        for (const t of pool.filter(e => e.type === type)) {
          const sig = new Set(), outs = new Set();
          for (let i = 0; i < 60; i++) {
            const list = call(type, t);
            sig.add(list.map(e => e.id).join('+')); list.forEach(e => outs.add(e.id));
          }
          row[type][t.id] = { sig: [...sig], outs: [...outs],
            outOfPool: [...outs].filter(x => !poolIds.has(x)), stable: sig.size === 1,
            // 赏金目标本身必须出现在它自己的赏金组里
            hasTarget: [...sig].every(s => s.split('+').includes(t.id)) };
        }
      }
      // 多个 BOSS 赏金目标同时指定
      const bosses = pool.filter(e => e.type === 'boss');
      if (bosses.length > 1) {
        const list = W.DungeonEnemyGroups.bossGroup(pool, diff, bosses, st);
        R.multiBoss[id] = { sig: list.map(e => e.id).join('+'),
          outOfPool: list.map(e => e.id).filter(x => !poolIds.has(x)),
          allTargets: bosses.every(b => list.some(e => e.id === b.id)) };
      }
      // 节点随机组也必须在原怪物池内
      const run = { missionId: id, difficultyId: diffId, layers: [] }, ng = {};
      for (const type of ['elite', 'boss']) {
        const outs = new Set(), sig = new Set();
        for (let i = 0; i < 240; i++) {
          const list = W.DungeonEnemyGroups.enemiesFor(run, type, st);
          sig.add(list.map(e => e.id).join('+')); list.forEach(e => outs.add(e.id));
        }
        ng[type] = { n: sig.size, outs: [...outs], outOfPool: [...outs].filter(x => !poolIds.has(x)) };
      }
      R.nodeGroups[id] = ng;
      R.rows[id] = row;
    }
    // 6 个组常量必须全在魔王城自有池内
    const dcIds = new Set((G.enemies.demon_castle || []).map(e => e.id));
    for (const k of ['GameDataDemonCastleEliteGroup', 'GameDataDemonCastleMavicaGroup',
      'GameDataDemonCastleGuyGroup', 'GameDataDemonCastleKasimGroup',
      'GameDataDemonCastleBossGroup', 'GameDataDemonCastleBestaGroup']) {
      const arr = W[k];
      R.constants[k] = { arr: Array.isArray(arr) ? [...arr] : null,
        outOfPool: Array.isArray(arr) ? arr.filter(x => !dcIds.has(x)) : ['<missing>'] };
    }
    // 悬赏任务目标经 BountyTasks.ensure 生成/修复后必须落在对应副本自有池的 elite/boss
    (G.missions || []).forEach(m => { if (m.requiresFlag) st.flags[m.requiresFlag] = true; });
    W.BountyTasks?.ensure?.(st);
    const tasks = (st.bounties || []).filter(t => t?.type === 'hunt');
    const bad = tasks.filter(t => {
      const e = (G.enemies[t.missionId] || []).find(x => x.id === t.targetId);
      return !e || !['elite', 'boss'].includes(e.type);
    });
    R.targetGen = { n: tasks.length, bad: bad.map(t => `${t.missionId}/${t.targetId}`),
      missions: [...new Set(tasks.map(t => t.missionId))] };
    return R;
  });
  await br.close();
  const errs = HELP.relevantErrors(errors);
  const ids = R.missions;
  // 1 全量赏金组产出 ⊆ 原怪物池
  const badGroups = ids.flatMap(id => ['elite', 'boss'].flatMap(type =>
    Object.entries(R.rows[id][type]).filter(([, v]) => v.outOfPool.length)
      .map(([k, v]) => `${id}/${type}/${k} 池外=${v.outOfPool}`)));
  ck('01 6 副本全部 29 个赏金组（17 精英 + 12 BOSS）产出 id 全在原怪物池内',
    ids.length === 6 && badGroups.length === 0
    && ids.every(id => Object.keys(R.rows[id].elite).length + Object.keys(R.rows[id].boss).length >= 3),
    badGroups);
  // 2 无 fixedGroup 随机回退（签名稳定）+ 目标在组内
  const unstable = ids.flatMap(id => ['elite', 'boss'].flatMap(type =>
    Object.entries(R.rows[id][type]).filter(([, v]) => !v.stable || !v.hasTarget)
      .map(([k, v]) => `${id}/${type}/${k} sig=${v.sig}`)));
  ck('02 全部赏金组签名稳定（无 sample(pool) 随机回退）且赏金目标必在组内',
    unstable.length === 0, unstable);
  // 3 多 BOSS 赏金组合
  const badMulti = Object.entries(R.multiBoss).filter(([, v]) => v.outOfPool.length || !v.allTargets)
    .map(([k, v]) => `${k}=${v.sig}`);
  ck('03 6 组多 BOSS 赏金组合全在池内且包含每个赏金目标',
    Object.keys(R.multiBoss).length === 6 && badMulti.length === 0, badMulti);
  // 4 节点随机组同样不跨池
  const badNodes = ids.flatMap(id => ['elite', 'boss'].filter(t => R.nodeGroups[id][t].outOfPool.length)
    .map(t => `${id}/${t} 池外=${R.nodeGroups[id][t].outOfPool}`));
  ck('04 节点随机组与赏金组同池：6 副本精英/BOSS 节点均无池外 id', badNodes.length === 0, badNodes);
  // 5 组常量
  const badConst = Object.entries(R.constants).filter(([, v]) => !v.arr || v.outOfPool.length)
    .map(([k, v]) => `${k}=${JSON.stringify(v)}`);
  ck('05 6 个魔王城精英/领主组常量全部 id 落在魔王城自有池',
    Object.keys(R.constants).length === 6 && badConst.length === 0, badConst);
  // 6 悬赏目标生成同源
  ck('06 悬赏任务经 ensure 生成/修复后目标全部落在对应副本自有池的 elite/boss',
    R.targetGen.n > 0 && R.targetGen.bad.length === 0
    && R.targetGen.missions.every(m => ids.includes(m)),
    R.targetGen);
  ck('E1 零 JS 错误', errs.length === 0, errs);
  console.log(`655 赏金组与原怪物池一致性实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
