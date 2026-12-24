// 658 迅猛 10% 口径 / 魔王城霸王色抗性 · 静态护栏 + REVERT 反向矩阵
// 用户「把狮子的标记增加攻击力修改成10%。检查魔王城所有精英和BOSS有没有霸王色抗性」。
// 结论：6 只精英/BOSS 全部带【霸王色抗性】且执行层真实触发，4 只普通怪不带（实机 9/9）。
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const REVERT = process.env.REVERT || '';
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const S = 'src/original/';
const f = {
  guyData: read(S + 'data-demon-castle-guy.js'),
  guySkills: read(S + 'demon-castle-guy-skills.js'),
  status: read(S + 'ui-battle-units-status.js'),
  setup: read(S + 'battle-setup.js'),
  triggers: read(S + 'battle-status-card-triggers.js'),
  prepare: read(S + 'battle-prepare-sequence.js'),
  world: read(S + 'data-world.js'),
  elite: read(S + 'data-demon-castle-elite.js'),
  boss: read(S + 'data-demon-castle-boss.js'),
  mavica: read(S + 'data-demon-castle-mavica.js'),
  kasim: read(S + 'data-demon-castle-kasim.js'),
  besta: read(S + 'data-demon-castle-besta.js'),
  guard642: read('tools/check-642-guy.js'),
  live656: read('tools/test-656-unlock-x-timestop-guy-live.js'),
  live658: read('tools/test-658-lion-fury-castle-resistance-live.js'),
  catalog: read('tools/qa-test-catalog.js'),
  html: read('publish/index.html'), pkg: read('electron-entry/package.json'),
};
const INJECTS = {
  noFuryRate: x => { x.guySkills = x.guySkills.replace('base.attack * 0.1 * n', 'base.attack * 0.2 * n'); },
  noFuryComment: x => { x.guySkills = x.guySkills.replace('按层数线性 +10%（不累乘，658 用户口径）', '按层数线性 +20%（不累乘）'); },
  noFuryText: x => { x.guyData = x.guyData.replace('你的基础攻击力+10%', '你的基础攻击力+20%'); },
  noFuryLog: x => { x.guySkills = x.guySkills.replace('基础攻击力+10%（当前', '基础攻击力+20%（当前'); },
  noFuryBadge: x => { x.status = x.status.replace('每枚令基础攻击力+10%', '每枚令基础攻击力+20%'); },
  noGuard642: x => { x.guard642 = x.guard642.replace('Math.round(atk0 * 1.1)', 'Math.round(atk0 * 1.2)'); },
  noLive656: x => { x.live656 = x.live656.replace('g.fury.attack === 200', 'g.fury.attack === 300'); },
  noResistInject: x => { x.setup = x.setup.replace(
    'if (["elite", "boss"].includes(type)\n      && !skills.some(skill => skill.name === resistanceSkill.name)) {',
    'if (false) {'); },
  noResistIdempotent: x => { x.setup = x.setup.replace(
    '&& !skills.some(skill => skill.name === resistanceSkill.name)', ''); },
  noResistName: x => { x.setup = x.setup.replace('name: "霸王色抗性"', 'name: "抗性X"'); },
  noResistTypeGuard: x => { x.triggers = x.triggers.replace(
    'if (!["elite", "boss"].includes(unit?.type)) return false;',
    'if (!unit?.type) return false;'); },
  noResistCostGuard: x => { x.triggers = x.triggers.replace(
    'if (cost.length < 2) return false;', 'if (cost.length < 0) return false;'); },
  noResistCall: x => { x.prepare = x.prepare.replace(
    'window.BattleStatusCards?.resolveResistance?.(state, unit);', ''); },
  noCastleElite: x => { x.mavica = x.mavica.replace('type: "elite"', 'type: "normal"'); },
  noCastleBoss: x => { x.besta = x.besta.replace('type: "boss"', 'type: "normal"'); },
  noCastlePool: x => { x.world = x.world.replace(
    '...(window.GameDataDemonCastleEnemies ? { demon_castle: window.GameDataDemonCastleEnemies.concat(window.GameDataDemonCastleElite || [], window.GameDataDemonCastleBoss || []) } : {}),', ''); },
  noLiveAssert: x => { x.live658 = x.live658.replace("ck('01 魔王城自有池", "ckX('01 魔王城自有池"); },
  noCatalogRegistration: x => { x.catalog = x.catalog.replace(
    '"check-658-lion-fury-castle-resistance.js",', '"check-658-x.js",'); },
  noVersionSync: x => { x.html = x.html.replace(/20260915-\d+/, '20260915-1'); },
};
if (REVERT) { if (!INJECTS[REVERT]) throw new Error('未知 REVERT=' + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const ck = (n, ok, d) => { const id = n.slice(0, n.indexOf(' ')).trim(); if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 400)}` : '')); };
const has = (s, x) => !!s && s.includes(x);

// A 迅猛标记 10% 四处同源
ck('A1 658 技能文本【狮子奋迅】每枚基础攻击力 +10%',
  has(f.guyData, '每有1枚“迅猛”标记，你的基础攻击力+10%')
  && !has(f.guyData, '你的基础攻击力+20%'));
ck('A2 实现按层数线性 ×0.1（不累乘），无 0.2 残留',
  has(f.guySkills, 'const bonus = Math.round(base.attack * 0.1 * n);')
  && has(f.guySkills, '按层数线性 +10%（不累乘，658 用户口径）')
  && !has(f.guySkills, 'base.attack * 0.2 * n'));
ck('A3 发动战报写「基础攻击力+10%」',
  has(f.guySkills, '基础攻击力+10%（当前') && !has(f.guySkills, '基础攻击力+20%（当前'));
ck('A4 迅猛徽章 title 写「每枚令基础攻击力+10%」',
  has(f.status, '每枚令基础攻击力+10%') && !has(f.status, '每枚令基础攻击力+20%'));
ck('A5 盖伊四处口径无 +20% 残留（伊万迪文武双全 +20% 不受影响）',
  !/(狮子奋迅|迅猛|guyFury)[^\n]*\+20%/.test(f.guyData + f.guySkills + f.status)
  && has(read(S + 'data-ivandi.js'), '本场战斗你的攻击力基础值+20%（可叠加）'));
ck('A6 642 护栏 D1 与 656 实机 07 期望同步到 10% 口径',
  has(f.guard642, '攻击力线性 +10%（658 口径）')
  && has(f.guard642, 'Math.round(atk0 * 1.1)') && has(f.guard642, 'Math.round(atk0 * 2)')
  && has(f.live656, 'g.fury.attack === 200') && !has(f.guard642, 'Math.round(atk0 * 1.2)'));
// B 霸王色抗性单一真相源与魔王城池
ck('B1 battle-setup 按 elite/boss 类型统一注入【霸王色抗性】且幂等不重复',
  has(f.setup, 'name: "霸王色抗性"')
  && has(f.setup, 'if (["elite", "boss"].includes(type)')
  && has(f.setup, '&& !skills.some(skill => skill.name === resistanceSkill.name)')
  && has(f.setup, 'skills.push({ ...resistanceSkill });')
  && has(f.setup, 'const skills = [...(tpl.skills || e.skills || [])];'));
ck('B2 resolveResistance 只认 elite/boss、需状态牌 + 至少 2 张其他手牌、准备阶段调用',
  has(f.triggers, 'if (!["elite", "boss"].includes(unit?.type)) return false;')
  && has(f.triggers, 'if (cost.length < 2) return false;')
  && has(f.triggers, 'window.BattleLines?.skill?.(state, unit, "霸王色抗性");')
  && has(f.prepare, 'window.BattleStatusCards?.resolveResistance?.(state, unit);'));
ck('B3 魔王城 4 精英 / 2 BOSS 数据定义 type 正确且 6 个 id 唯一',
  [['four_general_preshi', 'elite', f.elite], ['four_general_mavica', 'elite', f.mavica],
   ['four_general_kasim', 'elite', f.kasim], ['four_general_guy', 'elite', f.guyData],
   ['demon_queen_ein', 'boss', f.boss], ['breaker_besta', 'boss', f.besta]]
    .every(([id, type, s]) => new RegExp(`id: "${id}"[\\s\\S]{0,80}type: "${type}"`).test(s)));
ck('B4 data-world 把魔王城普通/精英/BOSS 三组合成自有池，选怪展平同源',
  has(f.world, 'demon_castle: window.GameDataDemonCastleEnemies.concat(window.GameDataDemonCastleElite || [], window.GameDataDemonCastleBoss || [])')
  && has(f.world, 'window.GameDataWorld.testEnemies = Object.values(window.GameDataWorld.enemies)'));
ck('B5 658 实机逐只 create + 执行层触发 + 对照组断言在位（补既有全副本审计未装配魔王城数据的缺口）',
  has(f.live658, 'BattleSetup().create') && has(f.live658, 'BattleStatusCards.resolveResistance')
  && has(f.live658, "ck('02 逐只真实 create") && has(f.live658, "ck('04 6 只精英/BOSS 执行层真实触发")
  && has(f.live658, "ck('05 对照组：普通怪不触发"));
// C 交付物与版本
ck('C1 658 两项登记进 catalog 且实机断言在位',
  ['check-658-lion-fury-castle-resistance.js', 'test-658-lion-fury-castle-resistance-live.js']
    .every(x => has(f.catalog, `"${x}"`))
  && has(f.live658, "ck('01 魔王城自有池"));
const htmlVer = (f.html.match(/20260915-(\d+)/) || [])[1] || '';
const pkgVer = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || '';
ck('C2 版本戳两处互校且不低于 658 轮基线 734',
  !!htmlVer && htmlVer === pkgVer && Number(htmlVer) >= 734, { htmlVer, pkgVer });

const EXPECT = {
  noFuryRate: ['A2'], noFuryComment: ['A2', 'A5'], noFuryText: ['A1', 'A5'],
  noFuryLog: ['A3', 'A5'], noFuryBadge: ['A4', 'A5'], noGuard642: ['A6'], noLive656: ['A6'],
  noResistInject: ['B1'], noResistIdempotent: ['B1'], noResistName: ['B1'],
  noResistTypeGuard: ['B2'], noResistCostGuard: ['B2'], noResistCall: ['B2'],
  noCastleElite: ['B3'], noCastleBoss: ['B3'], noCastlePool: ['B4'],
  noLiveAssert: ['C1'], noCatalogRegistration: ['C1'], noVersionSync: ['C2'],
};
console.log(`658 迅猛10% / 魔王城霸王色抗性护栏  ${pass} / ${pass + red.length}`);
if (REVERT) {
  const want = EXPECT[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
