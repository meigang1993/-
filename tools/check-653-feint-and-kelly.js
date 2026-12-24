// 653 佯攻单体杀响应 / 突破重围转换牌 · 静态护栏 + REVERT 反向矩阵
// 用户「佯攻修改成单体杀才能响应，检查佯攻是否响应所有单体杀牌和虚拟单体杀相关技能
// 之后检查突破重围转换牌是否与原牌效果一致。对了你没有本地提交」。
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const REVERT = process.env.REVERT || '';
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const S = 'src/original/';
const f = {
  bondi: read(S + 'bondi-skills.js'), damageRes: read(S + 'battle-damage-resolution.js'),
  kelly: read(S + 'guard-kelly-skills.js'), inter: read(S + 'battle-card-counter-interactions.js'),
  respUI: read(S + 'battle-response-ui.js'), respManual: read(S + 'battle-combat-responses.js'),
  cards: read(S + 'data-cards.js'), utils: read(S + 'card-utils.js'),
  catalog: read('tools/qa-test-catalog.js'),
  feintLive: read('tools/test-653-feint-single-kill-live.js'),
  kellyLive: read('tools/test-653-breakthrough-conversion-live.js'),
  html: read('publish/index.html'), pkg: read('electron-entry/package.json'),
};
// 虚拟单体杀技能汇流清单：所有生成虚拟【杀】的技能都走 useVirtualKill 单一入口。
const VIRTUAL_SKILLS = ['ruins-witherer-virtual-kill.js', 'ruins-relic-propeller.js',
  'tenri-ghoul-core.js', 'tenri-pakiki-combat.js', 'battle-status-card-triggers.js',
  'chiyo-chain-skills.js', 'noa-side-effect-skills.js', 'battle-card-counter-interactions.js'];
VIRTUAL_SKILLS.forEach(x => { f['v:' + x] = read(S + x); });
const INJECTS = {
  noSingleKillCardSource: x => { x.bondi = x.bondi.replace(
    'window.CardUtils?.isSingleKillCard?.(card)', 'window.CardUtils?.isSingleKill?.(card)'); },
  noDamageHook: x => { x.damageRes = x.damageRes.replace(
    '    window.BondiSkills?.beforeKillTargeted?.(state, actor, target, effectiveCard);', ''); },
  noFeintGuard: x => { x.bondi = x.bondi.replace(' || card?._feintTriggered) return;', ') return;'); },
  noTemplateConversion: x => { x.kelly = x.kelly.replace(
    'window.CardUtils.cloneEntity(name, {', '{ ...card, name, type: "response", convertedFrom: card.name, _entitySourceCard: card, //'); },
  noResponseKindGuard: x => { x.inter = x.inter.replace(
    'card.ambush && !window.GuardKellySkills?.canCounterTacticCard?.(unit, card)', 'card.ambush'); },
  noPlayCounterKind: x => { x.inter = x.inter.replace(
    'if (picked.responseKind === "ambush") {', 'if (responseCard.ambush) {'); },
  noVirtualKillConvergence: x => { x['v:ruins-witherer-virtual-kill.js'] = x['v:ruins-witherer-virtual-kill.js']
    .replace('window.BattleSystem?.useVirtualKill?.(state, attacker, target, virtual);', '// no virtual kill')
    .replace('window.BattleSystem?.useVirtualKill?.(state, ally, target, virtual);', '// no virtual kill'); },
  noFeintLiveAssert: x => { x.feintLive = x.feintLive.replace("ck('01 全库 25 张单体杀牌", "ckX('01 全库 25 张单体杀牌"); },
  noKellyLiveAssert: x => { x.kellyLive = x.kellyLive.replace("ck('01 8 组转换牌", "ckX('01 8 组转换牌"); },
  noCatalogRegistration: x => { x.catalog = x.catalog.replace(
    '"test-653-feint-single-kill-live.js",', '"test-653-x.js",'); },
  noVersionSync: x => { x.html = x.html.replace(/20260915-\d+/, '20260915-1'); },
};
if (REVERT) { if (!INJECTS[REVERT]) throw new Error('未知 REVERT=' + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const ck = (n, ok, d) => { const id = n.slice(0, n.indexOf(' ')).trim(); if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 400)}` : '')); };
const has = (s, x) => !!s && s.includes(x);

// A 佯攻：单体杀才能响应
ck('A1 653 判据收敛：isSingleKillCard 单一真相源 + _feintTriggered 幂等 + 敌方目标守卫',
  has(f.bondi, 'window.CardUtils?.isSingleKillCard?.(card)')
  && has(f.bondi, 'card?._feintTriggered) return;')
  && has(f.bondi, 'singleSlash(card) && target.side !== actor.side)')
  && has(f.utils, 'const isSingleKillCard = card => isSingleKill(card) && !card._pendingDraw'));
ck('A2 653 伤害链补挂点：专用结算单体杀（淫杀）与虚拟杀不漏佯攻',
  has(f.damageRes, 'window.BondiSkills?.beforeKillTargeted?.(state, actor, target, effectiveCard)')
  && has(f.damageRes, 'window.ElranaAceNanaliSkills?.beforeKillTargeted?.('));
ck('A3 牌面口径与实现一致：单体杀 + 有手牌敌方目标 + 打出',
  has(f.cards, '当一名其他友方角色使用单体【杀】指定有手牌的敌方角色为目标时，你打出此牌，先弃置目标1张手牌'));
// B 虚拟单体杀技能汇流
const callLines = s => s.split('\n').filter(l => !l.trim().startsWith('//') && !l.trim().startsWith('*'));
ck('B1 8 个虚拟单体杀技能模块全都汇流 useVirtualKill 单一入口',
  VIRTUAL_SKILLS.every(x => callLines(f['v:' + x]).some(l => l.includes('useVirtualKill'))),
  VIRTUAL_SKILLS.filter(x => !callLines(f['v:' + x]).some(l => l.includes('useVirtualKill'))));
// C 突破重围转换牌
ck('C1 653 转换牌按目标牌模板克隆（cloneEntity），继承花色与转换溯源',
  has(f.kelly, 'window.CardUtils.cloneEntity(name, {')
  && has(f.kelly, 'suit: card.suit, convertedFrom: card.name, _entitySourceCard: card'));
ck('C2 counterCandidates / 手动响应 / UI 三处均按 canCounterTacticCard 定 responseKind',
  has(f.inter, 'card.ambush && !window.GuardKellySkills?.canCounterTacticCard?.(unit, card)')
  && has(f.respUI, 'card.ambush && !window.GuardKellySkills?.canCounterTacticCard?.(unit, card)')
  && has(f.respManual, 'c.ambush && !window.GuardKellySkills?.canCounterTacticCard?.(u, c)')
  && has(f.respUI, 'choice.responseKind === "ambush"'));
ck('C3 playCounter 按响应种类分流，凯丽黑牌【偷袭】当看破不误触发偷袭',
  has(f.inter, 'if (picked.responseKind === "ambush") {') && !has(f.inter, 'if (responseCard.ambush) {'));
// D 交付物与版本
ck('D1 653 三项登记进 catalog 且两套实机断言在位',
  ['check-653-feint-and-kelly.js', 'test-653-feint-single-kill-live.js',
    'test-653-breakthrough-conversion-live.js'].every(x => has(f.catalog, `"${x}"`))
  && has(f.feintLive, "ck('01 全库 25 张单体杀牌")
  && has(f.kellyLive, "ck('01 8 组转换牌"));
const htmlVer = (f.html.match(/20260915-(\d+)/) || [])[1] || '';
const pkgVer = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || '';
ck('D2 版本戳两处互校且不低于 653 轮基线 726',
  !!htmlVer && htmlVer === pkgVer && Number(htmlVer) >= 726, { htmlVer, pkgVer });

const EXPECT = { noSingleKillCardSource: ['A1'], noDamageHook: ['A2'], noFeintGuard: ['A1'],
  noTemplateConversion: ['C1'], noResponseKindGuard: ['C2'], noPlayCounterKind: ['C3'],
  noVirtualKillConvergence: ['B1'], noFeintLiveAssert: ['D1'], noKellyLiveAssert: ['D1'],
  noCatalogRegistration: ['D1'], noVersionSync: ['D2'] };
console.log(`653 佯攻 / 突破重围护栏  ${pass} / ${pass + red.length}`);
if (REVERT) {
  const want = EXPECT[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
