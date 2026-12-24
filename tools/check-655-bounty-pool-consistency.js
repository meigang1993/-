// 655 赏金组与原怪物池一致性 · 静态护栏 + REVERT 反向矩阵
// 用户「检查所有赏金组是否与原怪物池一致」。结论：654 两处修复后 6 副本
// 全部 29 个赏金组（17 精英 + 12 BOSS）、多 BOSS 组合、6 个组常量、节点随机组
// 与悬赏任务目标全部落在各自副本自有池内，本轮无产品代码改动（纯复查轮）。
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const REVERT = process.env.REVERT || '';
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const S = 'src/original/';
const f = {
  enemies: read(S + 'dungeon-enemies.js'), events: read(S + 'dungeon-events.js'),
  gen: read(S + 'bounty-task-generator.js'), tasks: read(S + 'bounty-tasks.js'),
  world: read(S + 'data-world.js'), catalog: read('tools/qa-test-catalog.js'),
  live: read('tools/test-655-bounty-groups-pool-consistency-live.js'),
  html: read('publish/index.html'), pkg: read('electron-entry/package.json'),
};
const GROUP_FILES = ['data-demon-castle-elite.js', 'data-demon-castle-mavica.js',
  'data-demon-castle-guy.js', 'data-demon-castle-kasim.js',
  'data-demon-castle-boss.js', 'data-demon-castle-besta.js'];
GROUP_FILES.forEach(x => { f['g:' + x] = read(S + x); });
const INJECTS = {
  noBossGroupFix: x => { x.enemies = x.enemies.replace(
    'if (bosses.length === 1 && ["demon_queen_ein", "breaker_besta"].includes(bosses[0].id)) return fixedGroup',
    'if (false) return fixedGroup'); },
  noKasimEliteGroup: x => { x.enemies = x.enemies.replace(
    'four_general_kasim: window.GameDataDemonCastleKasimGroup,', ''); },
  noPoolFor: x => { x.enemies = x.enemies.replace(
    'const own = GameData.enemies?.[run?.missionId];',
    'const own = Object.values(GameData.enemies || {}).flat();'); },
  noApplyPool: x => { x.events = x.events.replace(
    'const pool = GameData.enemies[run.missionId] || [], diff',
    'const pool = (window.GameDataWorld.testEnemies || []), diff'); },
  noFixedGroupPool: x => { x.enemies = x.enemies.replace(
    'return withLabels(ids.map(id => scaleEnemy(pool.find(e => e.id === id) || sample(pool, state), diff, type)));',
    'return withLabels(ids.map(id => scaleEnemy({ id }, diff, type)));'); },
  noHuntTarget: x => { x.gen = x.gen.replace(
    'const huntTarget = task => (GameData.enemies?.[task?.missionId] || [])',
    'const huntTarget = task => (window.GameDataWorld.testEnemies || [])'); },
  noHuntTypeGuard: x => { x.gen = x.gen.replace(
    '["elite", "boss"].includes(target.type)', 'true'); },
  noGroupConstants: x => { x['g:data-demon-castle-kasim.js'] = x['g:data-demon-castle-kasim.js']
    .replace('window.GameDataDemonCastleKasimGroup = Object.freeze([', 'window.GameDataDemonCastleKasimGroupX = Object.freeze(['); },
  noCatalogRegistration: x => { x.catalog = x.catalog.replace(
    '"test-655-bounty-groups-pool-consistency-live.js",', '"test-655-x.js",'); },
  noLiveAssert: x => { x.live = x.live.replace("ck('01 6 副本全部 29", "ckX('01 6 副本全部 29"); },
  noVersionSync: x => { x.html = x.html.replace(/20260915-\d+/, '20260915-1'); },
};
if (REVERT) { if (!INJECTS[REVERT]) throw new Error('未知 REVERT=' + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const ck = (n, ok, d) => { const id = n.slice(0, n.indexOf(' ')).trim(); if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 400)}` : '')); };
const has = (s, x) => !!s && s.includes(x);

// A 654 修复点稳固：所有赏金组从自有池解析
ck('A1 654 两处修复仍在：魔王城两领主 bossGroup 特判 + 凯西姆精英赏金组补配',
  has(f.enemies, '["demon_queen_ein", "breaker_besta"].includes(bosses[0].id)')
  && has(f.enemies, 'window.GameDataDemonCastleBestaGroup : window.GameDataDemonCastleBossGroup')
  && has(f.enemies, 'four_general_kasim: window.GameDataDemonCastleKasimGroup')
  && ['GameDataDemonCastleEliteGroup', 'GameDataDemonCastleMavicaGroup',
    'GameDataDemonCastleGuyGroup', 'GameDataDemonCastleBestaGroup',
    'GameDataDemonCastleBossGroup'].every(k => has(f.enemies, k)));
ck('A2 自有池单一真相源：poolFor / applyBountyTargets / fixedGroup 均按 missionId 池解析',
  has(f.enemies, 'const own = GameData.enemies?.[run?.missionId];')
  && has(f.events, 'const pool = GameData.enemies[run.missionId] || [], diff')
  && has(f.enemies, 'ids.map(id => scaleEnemy(pool.find(e => e.id === id) || sample(pool, state), diff, type))')
  && has(f.events, 'window.DungeonEnemyGroups.bossGroup(pool, diff, bosses.map(x => x.target), state)')
  && has(f.events, 'window.DungeonEnemyGroups.eliteGroup(pool, diff, target.id, state)'));
// B 悬赏目标生成
ck('B1 悬赏目标只从 GameData.enemies[missionId] 取且只认 elite/boss，BountyTasks 装配同源 generator',
  has(f.gen, 'const huntTarget = task => (GameData.enemies?.[task?.missionId] || [])')
  && has(f.gen, '["elite", "boss"].includes(target.type)')
  && has(f.gen, 'window.BountyRewards.hasHuntDrop(target.id)')
  && has(f.tasks, 'const generator = window.BountyTaskGenerator({ prepareTask });'));
// C 组常量文件
ck('C1 6 个魔王城精英/领主组常量均为 Object.freeze 且与 dungeon-enemies 接线同名',
  GROUP_FILES.every(x => /Object\.freeze/.test(f['g:' + x]))
  && ['GameDataDemonCastleEliteGroup', 'GameDataDemonCastleMavicaGroup',
    'GameDataDemonCastleGuyGroup', 'GameDataDemonCastleKasimGroup',
    'GameDataDemonCastleBossGroup', 'GameDataDemonCastleBestaGroup']
    .every(k => GROUP_FILES.some(x => has(f['g:' + x], `window.${k} = Object.freeze`))));
// D 交付物与版本
ck('D1 655 两项登记进 catalog 且实机 7 项断言在位',
  ['check-655-bounty-pool-consistency.js', 'test-655-bounty-groups-pool-consistency-live.js']
    .every(x => has(f.catalog, `"${x}"`))
  && has(f.live, "ck('01 6 副本全部 29") && has(f.live, "ck('06 悬赏任务"));
const htmlVer = (f.html.match(/20260915-(\d+)/) || [])[1] || '';
const pkgVer = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || '';
ck('D2 版本戳两处互校且不低于 654 轮基线 730',
  !!htmlVer && htmlVer === pkgVer && Number(htmlVer) >= 730, { htmlVer, pkgVer });

const EXPECT = { noBossGroupFix: ['A1'], noKasimEliteGroup: ['A1'],
  noPoolFor: ['A2'], noApplyPool: ['A2'], noFixedGroupPool: ['A2'],
  noHuntTarget: ['B1'], noHuntTypeGuard: ['B1'], noGroupConstants: ['C1'],
  noCatalogRegistration: ['D1'], noLiveAssert: ['D1'], noVersionSync: ['D2'] };
console.log(`655 赏金组 / 原怪物池一致性护栏  ${pass} / ${pass + red.length}`);
if (REVERT) {
  const want = EXPECT[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
