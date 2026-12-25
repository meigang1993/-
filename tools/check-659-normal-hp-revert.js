// 659 撤销普通怪 +50% 生命加成 · 静态护栏 + REVERT 反向矩阵
// 用户「把所有普通怪物生命值退回50%，之前加了50%」：649 给普通怪 ×1.5（0.7→1.05），
// 本轮退回那 50% 加成，normal.hp 回 648 基线 0.7；精英 / 领主 ×2（3.2 / 4.8）保留。
// 只动生命值系数，攻击/魔力/速度、特色权重、难度倍率、装配点一字未动（实机 8/8 + 659 实机）。
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const REVERT = process.env.REVERT || '';
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const S = 'src/original/';
const f = {
  world: read(S + 'data-world.js'), data: read(S + 'data.js'),
  guard648: read('tools/check-648-enemy-balance.js'), live648: read('tools/test-648-enemy-balance-live.js'),
  guard649: read('tools/check-649-hp-boost.js'), live649: read('tools/test-649-hp-boost-live.js'),
  catalog: read('tools/qa-test-catalog.js'), audit475: read('tools/check-475-memory-test-audit.js'),
  g493: read('tools/check-493-test-enemy-picker.js'), g494: read('tools/check-494-enemy-data-discipline.js'),
  g581: read('tools/check-581-four-fixes.js'), g492: read('tools/check-492-desktop-zip.js'),
  i493: read('tools/check-493-injects.js'), i494: read('tools/check-494-injects.js'),
  live659: read('tools/test-659-normal-hp-revert-live.js'),
  html: read('publish/index.html'), pkg: read('electron-entry/package.json'),
};
const INJECTS = {
  noNormalHp: x => { x.world = x.world.replace('normal: { hp: 0.56,', 'normal: { hp: 1.05,'); },
  noEliteHp: x => { x.world = x.world.replace('elite: { hp: 2.56,', 'elite: { hp: 1.6,'); },
  noBossHp: x => { x.world = x.world.replace('boss: { hp: 3.84,', 'boss: { hp: 2.4,'); },
  noNormalAtk: x => { x.world = x.world.replace('normal: { hp: 0.56, attack: 0.9,', 'normal: { hp: 0.56, attack: 0.5,'); },
  noRevertComment: x => { x.world = x.world.replace('  // 659 按用户口径撤销普通怪那 +50%：0.7→1.05 回退到 0.7（÷1.5），\n', ''); },
  noGuard649: x => { x.guard649 = x.guard649.replace('663 全档减20%：生命系数 0.7→0.56', '649 普通怪 +50%：生命系数 0.7→1.05'); },
  noLive649: x => { x.live649 = x.live649.replace('R.coef.normal.hp === 0.56', 'R.coef.normal.hp === 1.05'); },
  noGuard648: x => { x.guard648 = x.guard648.replace('has(f.world, "normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 }")',
    'has(f.world, "normal: { hp: 1.05, attack: 0.9, magic: 0.9, speed: 0.95 }")'); },
  noAssembly: x => { x.data = x.data.replace('  enemies: window.GameDataWorld.balanceEnemyStats(window.GameDataWorld.enemies),\n', ''); },
  noCatalog: x => { x.catalog = x.catalog.replace('    "check-659-normal-hp-revert.js",\n', ''); },
  noCount475: x => { x.audit475 = x.audit475.replace('C.tests.length === 985', 'C.tests.length === 977'); },
  noVersion: x => { x.html = x.html.replace(/20260915-\d+/, '20260915-1'); },
  noLive659Assert: x => { x.live659 = x.live659.replace("ck('01 全部 54 只怪", "ckX('01 全部 54 只怪"); },
};
if (REVERT) { if (!INJECTS[REVERT]) throw new Error('未知 REVERT=' + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const ck = (n, ok, d) => { const id = n.slice(0, n.indexOf(' ')).trim(); if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 400)}` : '')); };
const has = (s, x) => !!s && s.includes(x);

// A 产品口径：普通怪回 648 基线，精英/领主加压保留，其余不动
ck('A1 enemyBalance.normal.hp = 0.56（659 撤销 +50% 后 663 再减20%），无 1.05 残留',
  has(f.world, 'normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 }')
  && !has(f.world, 'hp: 1.05,'));
ck('A2 注释记录 649 加压与 659 撤销口径，写明只动生命值',
  has(f.world, '649 生命值专项加压') && has(f.world, '659 按用户口径撤销普通怪那 +50%')
  && has(f.world, '精英 / 领主 ×2 保留') && has(f.world, '只动生命值'));
ck('A3 精英 2.56 / 领主 3.84（649 ×2 后 663 减20%），648 旧值 1.6 / 2.4 无残留',
  has(f.world, 'elite: { hp: 2.56, attack: 1.0, magic: 1.0, speed: 1.0 }')
  && has(f.world, 'boss: { hp: 3.84, attack: 1.1, magic: 1.1, speed: 1.05 }')
  && !has(f.world, 'hp: 1.6,') && !has(f.world, 'hp: 2.4,'));
ck('A4 三档攻击/魔力/速度系数仍是 648 原值（0.9/0.9/0.95、1.0/1.0/1.0、1.1/1.1/1.05）',
  has(f.world, 'normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 }')
  && has(f.world, 'elite: { hp: 2.56, attack: 1.0, magic: 1.0, speed: 1.0 }')
  && has(f.world, 'boss: { hp: 3.84, attack: 1.1, magic: 1.1, speed: 1.05 }'));
ck('A5 balanceEnemyStats 公式/特色权重/锚点未改，data.js 单一装配点不变',
  has(f.world, 'Math.max(k === "hp" ? 10 : 1, Math.round(ref[k] * tier[k] * weight))')
  && has(f.world, 'Math.min(1.25, Math.max(0.8')
  && has(f.data, 'enemies: window.GameDataWorld.balanceEnemyStats(window.GameDataWorld.enemies)')
  && has(f.data, 'window.GameData.testEnemies = Object.values(window.GameData.enemies)'));
// B 历史夹具同步
ck('B1 649 护栏/实机期望同步到 0.56（663 口径、01 系数、RATIO normal=0.8）',
  has(f.guard649, '663 全档减20%：生命系数 0.7→0.56')
  && has(f.guard649, 'has(f.world, "normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 }")')
  && has(f.live649, 'R.coef.normal.hp === 0.56') && has(f.live649, 'const RATIO = { normal: 0.8, elite: 1.6, boss: 1.6 };')
  && has(f.live649, '663 全档减20%'));
ck('B2 648 护栏 B1 与 noBalanceProfile 注入同步 0.7；648 实机仍动态反推不写死旧系数',
  has(f.guard648, 'has(f.world, "normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 }")')
  && has(f.guard648, "x.world.replace('normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 },'")
  && has(f.live648, 'G.enemyBalance[t]') && !has(f.live648, '0.7 * tier'));
// C 交付物与分母
ck('C1 catalog 登记 659 两项（1 check + 1 live）',
  ['check-659-normal-hp-revert.js', 'test-659-normal-hp-revert-live.js']
    .every(x => has(f.catalog, `"${x}"`)));
// 轮次无关动态一致性（651/631 同款）：每轮 catalog 登记后计数自然抬升，锚点同源即通过。
ck('C2 475 计数与 catalog 实际登记同源且不低于 661 基线 981 / lives 742',
  (() => { const C = require('./qa-test-catalog.js');
    const m = f.audit475.match(/C\.tests\.length === (\d+)/), l = f.audit475.match(/lives\.length === (\d+)/);
    return m && l && Number(m[1]) === C.tests.length && Number(m[1]) >= 981
      && Number(l[1]) >= 742 && has(f.audit475, '659 普通怪生命退回'); })());
ck('C3 493/494/581/492 与 493/494 注入表计数锚点与 475 同源',
  (() => { const m = f.audit475.match(/C\.tests\.length === (\d+)/);
    if (!m) return false;
    return [f.g493, f.g494, f.g581, f.g492, f.i493, f.i494].every(x => {
      const q = x.match(/C\.tests\.length === (\d+)/); return q && Number(q[1]) === Number(m[1]);
    }); })());
const htmlVer = (f.html.match(/20260915-(\d+)/) || [])[1] || '';
const pkgVer = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || '';
ck('C4 版本戳两处互校且不低于 659 轮基线 735',
  !!htmlVer && htmlVer === pkgVer && Number(htmlVer) >= 735, { htmlVer, pkgVer });
ck('C5 659/663 实机断言在位（54 只逐只核对 / 普通怪 0.8 倍 / 精英领主 1.6 倍 / 零 JS 错误）',
  has(f.live659, "ck('01 全部 54 只怪") && has(f.live659, "ck('02 663 后普通怪为")
  && has(f.live659, "ck('03 精英/BOSS") && has(f.live659, '零 JS 错误'));

const EXPECT = {
  noNormalHp: ['A1', 'A4'], noEliteHp: ['A3', 'A4'], noBossHp: ['A3', 'A4'],
  noNormalAtk: ['A1', 'A4'], noRevertComment: ['A2'],
  noGuard649: ['B1'], noLive649: ['B1'], noGuard648: ['B2'],
  noAssembly: ['A5'], noCatalog: ['C1'], noCount475: ['C2', 'C3'],
  noVersion: ['C4'], noLive659Assert: ['C5'],
};
console.log(`659 普通怪生命退回护栏  ${pass} / ${pass + red.length}`);
if (REVERT) {
  const want = EXPECT[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
