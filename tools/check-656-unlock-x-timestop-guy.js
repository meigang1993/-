// 656 解锁事件 X / 时停 × 魔王城全怪 / 盖伊复查 · 静态护栏 + REVERT 反向矩阵
// 用户「检查所有解锁事件点击X是不是能解锁。再次检查盖伊技能，卡牌，饰品有没有其他BUG。
// 检查神奇怀表对魔王城所有怪物是否禁用技能」。
// 查出并修 1 处真 BUG：thirdDefeat X 漏完成（另 3 处时停守卫按 657 用户口径回滚/保留）。
// 657 校正：时停只禁「技能」，主动饰品效果不属于技能，【魅魔女王母乳】/【魔后刺剑】
// 在时停下经直调路径照常发动是设计内，误加的 isSkillDisabled 守卫已撤销。
// 657 长期纪律：解锁事件点击 X 必须等价完成按钮，新增角色/事件须四处同步登记（A3 把关）。
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const REVERT = process.env.REVERT || '';
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const S = 'src/original/';
const f = {
  modal: read(S + 'app-modal-actions.js'), villa: read(S + 'villa.js'),
  hallEvents: read(S + 'hall-unlock-events.js'), localEvents: read(S + 'local-core-events.js'),
  effects: read(S + 'demon-castle-card-effects.js'), bossEffects: read(S + 'demon-castle-boss-card-effects.js'),
  mavicaSkills: read(S + 'demon-castle-mavica-skills.js'), attackFlow: read(S + 'battle-combat-attack-flow.js'),
  guySkills: read(S + 'demon-castle-guy-skills.js'), guyCards: read(S + 'demon-castle-guy-card-effects.js'),
  guyRelics: read(S + 'demon-castle-guy-relic-effects.js'), guyData: read(S + 'data-demon-castle-guy.js'),
  guyCardData: read(S + 'data-demon-castle-guy-cards.js'), guyRelicData: read(S + 'data-demon-castle-guy-relics.js'),
  bindings: read(S + 'app-hall-bindings.js'),
  catalog: read('tools/qa-test-catalog.js'),
  live: read('tools/test-656-unlock-x-timestop-guy-live.js'),
  html: read('publish/index.html'), pkg: read('electron-entry/package.json'),
};
const INJECTS = {
  noThirdDefeatX: x => { x.modal = x.modal.replace('"secondDefeat", "thirdDefeat",', '"secondDefeat",'); },
  withQueenMilkGuard: x => { x.effects = x.effects.replace(
    '    if (actor.usedQueenMilk) return false;',
    '    if (window.MieryulaTimeStop?.isSkillDisabled?.(actor)) return false;\n    if (actor.usedQueenMilk) return false;'); },
  withQueenRapierGuard: x => { x.bossEffects = x.bossEffects.replace(
    '    if (!card?.queenRapier || actor.usedQueenRapier) return false;',
    '    if (window.MieryulaTimeStop?.isSkillDisabled?.(actor)) return false;\n    if (!card?.queenRapier || actor.usedQueenRapier) return false;'); },
  newUnlockMissingX: x => { x.villa = x.villa
    .replace('      newGameIntro: state =>', '      newHeroUnlock: state => "",\n      newGameIntro: state =>')
    .replace('      "demonCastleUnlock",', '      "demonCastleUnlock", "newHeroUnlock",'); },
  noBlocksResponseGuard: x => { x.mavicaSkills = x.mavicaSkills.replace(
    '|| stopped(actor)) return false;', ') return false;'); },
  noGuyStopped: x => { x.guyCards = x.guyCards.replace(
    'function ancientMemory(state, actor, api = {}) {\n    if (stopped(actor)) return false;',
    'function ancientMemory(state, actor, api = {}) {'); },
  noCatalogRegistration: x => { x.catalog = x.catalog.replace(
    '"test-656-unlock-x-timestop-guy-live.js",', '"test-656-x.js",'); },
  noLiveAssert: x => { x.live = x.live.replace("ck('01 29 个", "ckX('01 29 个"); },
  noVersionSync: x => { x.html = x.html.replace(/20260915-\d+/, '20260915-1'); },
};
if (REVERT) { if (!INJECTS[REVERT]) throw new Error('未知 REVERT=' + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const ck = (n, ok, d) => { const id = n.slice(0, n.indexOf(' ')).trim(); if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 400)}` : '')); };
const has = (s, x) => !!s && s.includes(x);

// A 所有解锁事件点 X 都能完成
const eventModals = [...f.villa.matchAll(/"([A-Za-z]+(?:Unlock|Defeat|Intro|Victory))"/g)].map(m => m[1]);
const modalSet = [...new Set(eventModals)];
const actionKeys = [...f.modal.matchAll(/^\s+(\w+):\s+window\./gm)].map(m => m[1]);
const hallLine = (f.modal.match(/const hallEvents = new Set\(\[([^\]]+)\]/) || [])[1] || '';
const hallKeys = [...hallLine.matchAll(/"(\w+)"/g)].map(m => m[1]);
const closable = [...new Set([...actionKeys, ...hallKeys])];
ck('A1 656 thirdDefeat 已登记进 X 关闭完成集合，且 HallUnlockEvents.complete 支持它',
  hallKeys.includes('thirdDefeat')
  && has(f.hallEvents, 'thirdDefeat: { noUnlock: true, flag: "noaNurseryUnlocked"')
  && has(f.localEvents, 'else if (id === "noa_nursery"'));
ck('A2 villa 全部解锁/剧情弹窗都在 X 完成映射内（无漏网）',
  modalSet.length >= 27 && modalSet.every(k => closable.includes(k)),
  { modalSet, missing: modalSet.filter(k => !closable.includes(k)) });
// A3 657 长期纪律：新增角色/解锁事件必须四处同步登记，漏登记即打红
const mapBody = (f.villa.match(/const map = \{([\s\S]*?)\n    \};/) || [])[1] || '';
const villaMapKeys = [...mapBody.matchAll(/(\w+):/g)].map(m => m[1]);
const eventModalBody = (f.villa.match(/const eventModals = new Set\(\[([\s\S]*?)\]\)/) || [])[1] || '';
const eventModalKeys = [...new Set([...eventModalBody.matchAll(/"(\w+)"/g)].map(m => m[1]))];
const kebab = k => k.replace(/([A-Z])/g, '-$1').toLowerCase();
ck('A3 657 解锁事件 X 四处登记同源（villa map / eventModals / X 完成映射 / 完成按钮绑定）',
  eventModalKeys.length >= 27
  && eventModalKeys.every(k => villaMapKeys.includes(k) && closable.includes(k)
    && has(f.bindings, `data-${kebab(k)}-complete`))
  && actionKeys.every(k => villaMapKeys.includes(k))
  && hallKeys.every(k => villaMapKeys.includes(k) && has(f.hallEvents, `${k}:`))
  && has(f.modal, '【解锁事件点击 X 规则】'),
  { missingVilla: eventModalKeys.filter(k => !villaMapKeys.includes(k)),
    missingX: eventModalKeys.filter(k => !closable.includes(k)),
    missingBtn: eventModalKeys.filter(k => !has(f.bindings, `data-${kebab(k)}-complete`)) });
// B 时停对魔王城全部怪物的技能禁用
ck('B1 657 用户口径校正：两件主动饰品专用结算不带时停守卫（饰品不禁）',
  !/function queenMilk[\s\S]{0,220}MieryulaTimeStop/.test(f.effects)
  && !/function queenRapier[\s\S]{0,220}MieryulaTimeStop/.test(f.bossEffects)
  && has(f.live, "ck('04c"));
ck('B2 魔王城其余专用结算守卫仍在（妈妈母乳/冰哈酒/阿娜温/花妖秘药/盖伊/凯西姆）',
  ['demon-castle-besta-card-effects.js', 'demon-castle-mavica-card-effects.js',
    'demon-castle-kasim-card-effects.js', 'demon-castle-guy-card-effects.js',
    'demon-castle-guy-relic-effects.js'].every(x => /isSkillDisabled|stopped\(/.test(read(S + x))));
// C 盖伊技能/卡牌/饰品四处同源与守卫
ck('B3 656 attack-flow 直调的【风杀】不可响应判据按归属方补时停守卫',
  /function blocksResponse[\s\S]{0,180}stopped\(actor\)/.test(f.mavicaSkills)
  && has(f.attackFlow, 'DemonCastleMavicaSkills?.blocksResponse'));
ck('C1 盖伊三技能 / 两卡 / 两饰品四处装配与挂点齐备',
  ['霸龙斩', '狂龙之吼', '狮子奋迅'].every(x => has(f.guyData, x))
  && ['远古记忆', '狂野杀'].every(x => has(f.guyCardData, x))
  && ['龙眼双刃斧', '霸龙女王母乳'].every(x => has(f.guyRelicData, x))
  && ['suppressesResponse', 'freeIntent', 'dragonRoar', 'lionRush', 'modifyOutgoingDamage']
    .every(x => has(f.guySkills, x))
  && ['ancientMemory', 'wildSlashDraw', 'wildSlashIntent', 'afterCardPlayed']
    .every(x => has(f.guyCards, x))
  && ['canDragonEyeAxe', 'canDragonQueenMilk', 'copySlash', 'dragonQueenMilk']
    .every(x => has(f.guyRelics, x)));
ck('C2 盖伊全部专用结算与判据带时停守卫（归属方口径）',
  has(f.guyCards, 'if (stopped(actor)) return false;')
  && has(f.guyRelics, 'const { log, line, stopped,')
  && has(f.guySkills, 'const { log, line, has, stopped,'));
// D 交付物与版本
ck('D1 656 两项登记进 catalog 且实机断言在位',
  ['check-656-unlock-x-timestop-guy.js', 'test-656-unlock-x-timestop-guy-live.js']
    .every(x => has(f.catalog, `"${x}"`))
  && has(f.live, "ck('01 29 个") && has(f.live, "ck('03 时停")
  && has(f.live, "ck('04c"));
const htmlVer = (f.html.match(/20260915-(\d+)/) || [])[1] || '';
const pkgVer = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || '';
ck('D2 版本戳两处互校且不低于 656 轮基线 731',
  !!htmlVer && htmlVer === pkgVer && Number(htmlVer) >= 731, { htmlVer, pkgVer });

const EXPECT = { noThirdDefeatX: ['A1', 'A2', 'A3'], withQueenMilkGuard: ['B1'],
  withQueenRapierGuard: ['B1'], newUnlockMissingX: ['A2', 'A3'],
  noBlocksResponseGuard: ['B3'], noGuyStopped: ['C2'],
  noCatalogRegistration: ['D1'], noLiveAssert: ['D1'], noVersionSync: ['D2'] };
console.log(`657 校正后 656 解锁X / 时停 / 盖伊复查护栏  ${pass} / ${pass + red.length}`);
if (REVERT) {
  const want = EXPECT[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
