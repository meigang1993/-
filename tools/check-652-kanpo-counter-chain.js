// 652 看破响应链 / 全副本卡 AI 覆盖 · 静态 + REVERT 反向矩阵
// 用户「检查所有副本卡牌有没有漏AI使用。检查看破能不能响应抵消所有战术牌，
// 还有与虚拟战术牌相关技能能不能被看破响应抵消」。
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const REVERT = process.env.REVERT || '';
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const S = 'src/original/';
const f = {
  combat: read(S + 'battle-combat.js'), utils: read(S + 'card-utils.js'),
  interactions: read(S + 'battle-card-counter-interactions.js'),
  hooks: read(S + 'battle-combat-skill-hooks.js'),
  pakikiHooks: read(S + 'battle-combat-pakiki-hooks.js'),
  guyEffects: read(S + 'demon-castle-guy-card-effects.js'),
  cards: read(S + 'data-cards.js'),
  coverage: read('tools/check-ai-card-coverage.js'),
  catalog: read('tools/qa-test-catalog.js'),
  aiLive: read('tools/test-652-all-dungeon-cards-ai-live.js'),
  kanpoLive: read('tools/test-652-kanpo-counter-chain-live.js'),
  html: read('publish/index.html'), pkg: read('electron-entry/package.json'),
};
const INJECTS = {
  // 把 counterTactic 块搬回 handleSkillCard 之后 —— 精确复现 652 前的旧 BUG
  noCounterBeforeHooks: x => { const block = x.combat.match(/    \/\/ 战术牌被【看破】[\s\S]*?    }\n(?=    if \(window\.BattleCombatSkillHooks)/);
    if (!block) throw new Error('counter 块未命中');
    x.combat = x.combat.replace(block[0], '').replace('    resolver.continueAfterCounter(state, actor, target, card);', block[0] + '    resolver.continueAfterCounter(state, actor, target, card);'); },
  noVirtualException: x => { x.utils = x.utils.replace(
    '(!card._skill || card.virtual || card.convertedFrom || card._repeat)', '(!card._skill)'); },
  noIgnoreResponseGuard: x => { x.utils = x.utils.replace(
    'card?.type === "tactic" && !card.ignoreResponse &&', 'card?.type === "tactic" &&'); },
  noCounterCandidates: x => { x.interactions = x.interactions.replace(
    'if (!window.CardUtils.isCounterableTactic(tactic)) return [];', 'if (false) return [];'); },
  noTenriMount: x => { x.coverage = x.coverage.replace(
    '"data-tenri-pakiki-content.js", "data-tenri-eva-content.js", "data-tenri-ghoul-content.js",', ''); },
  noCatalogRegistration: x => { x.catalog = x.catalog.replace(
    '"test-652-kanpo-counter-chain-live.js",', '"test-652-x.js",'); },
  noAiLiveAssert: x => { x.aiLive = x.aiLive.replace("ck('02 35 张主动副本卡", "ckX('02 35 张主动副本卡"); },
  noKanpoLiveAssert: x => { x.kanpoLive = x.kanpoLive.replace("ck('02 652 修复点", "ckX('02 652 修复点"); },
  noVersionSync: x => { x.html = x.html.replace(/20260915-\d+/, '20260915-1'); },
};
if (REVERT) { if (!INJECTS[REVERT]) throw new Error('未知 REVERT=' + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const ck = (n, ok, d) => { const id = n.slice(0, n.indexOf(' ')).trim(); if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 400)}` : '')); };
const has = (s, x) => !!s && s.includes(x);
const first = (s, a, b) => s.indexOf(a) >= 0 && s.indexOf(b) > s.indexOf(a);

// A 看破响应链修复
ck('A1 652 修复：counterTactic 整块排在 BattleCombatSkillHooks.handleSkillCard 之前',
  has(f.combat, '// 652：必须排在所有专用结算之前')
  && first(f.combat, 'if (specials.counterTactic(state, actor, target, card))',
    'if (window.BattleCombatSkillHooks?.handleSkillCard?.(')
  && first(f.combat, 'if (specials.counterTactic(state, actor, target, card))',
    'resolver.continueAfterCounter(state, actor, target, card)')
  && (f.combat.match(/if \(specials\.counterTactic\(state, actor, target, card\)\)/g) || []).length === 1);
ck('A2 isCounterableTactic 三例外（virtual / convertedFrom / _repeat）+ ignoreResponse 守卫在位',
  has(f.utils, '(!card._skill || card.virtual || card.convertedFrom || card._repeat)')
  && has(f.utils, 'card?.type === "tactic" && !card.ignoreResponse')
  && has(f.utils, '技能生成的虚拟战术牌（军令状的虚拟【魔王军入侵】等）'));
ck('A3 counterCandidates 用单一真相源判据、看破/偷袭/后空翻三路候选',
  has(f.interactions, 'if (!window.CardUtils.isCounterableTactic(tactic)) return [];')
  && has(f.interactions, 'card.counterTactic || card.ambush')
  && has(f.interactions, 'responseKind: "backflip"'));
ck('A4 看破牌面文案明确虚拟/转换战术牌也可无效化',
  has(f.cards, '虚拟战术牌和转换战术牌也可以被此牌无效化'));
ck('A5 两条专用结算分支确为被修复的绕过点：零头小利 / 远古记忆',
  has(f.pakikiHooks, 'done && card?.smallProfit')
  && has(f.guyEffects, 'if (!card.ancientMemory || !ancientMemory(state, actor, api)) return false;')
  && has(f.hooks, 'window.BattleCombatPakikiHooks.handleSkillCard')
  && has(f.hooks, 'window.DemonCastleGuySkills?.handleSkillCard?.('));
const htmlVer = (f.html.match(/20260915-(\d+)/) || [])[1] || '';
const pkgVer = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || '';
ck('A6 版本戳两处互校且不低于 652 轮基线 723', !!htmlVer && htmlVer === pkgVer && Number(htmlVer) >= 723, { htmlVer, pkgVer });

// B 全副本卡 AI 覆盖
ck('B1 全库卡牌 AI 覆盖护栏装配含研究所三组 content 且 29 项基准同步 72/37/28',
  ['data-tenri-pakiki-content.js', 'data-tenri-eva-content.js', 'data-tenri-ghoul-content.js']
    .every(x => has(f.coverage, `"${x}"`))
  && has(f.coverage, 'audit.rows.length === 72 && active.length === 37')
  && has(f.coverage, 'slashes.length === 28'));
ck('B2 652 两套实机登记进 catalog',
  ['test-652-all-dungeon-cards-ai-live.js', 'test-652-kanpo-counter-chain-live.js']
    .every(x => has(f.catalog, `"${x}"`)));
ck('B3 652 全副本卡 AI 实机覆盖 67 张掉落牌 / 35 主动 / 26 杀 / 6 响应与专属收益场景',
  has(f.aiLive, "ck('02 35 张主动副本卡") && has(f.aiLive, 'SPECIAL')
  && has(f.aiLive, "ck('04 26 张杀牌统一走 slash 规划")
  && has(f.aiLive, 'R.drops.length === 67'));
ck('B4 652 看破实机覆盖 22 战术牌 / 虚拟与转换战术牌 / 豁免口径',
  has(f.kanpoLive, "ck('02 652 修复点") && has(f.kanpoLive, "ck('06 克罗研究记录")
  && has(f.kanpoLive, "ck('07 豁免口径") && has(f.kanpoLive, 'R.tactics.length === 22'));

const EXPECT = { noCounterBeforeHooks: ['A1'], noVirtualException: ['A2'], noIgnoreResponseGuard: ['A2'],
  noCounterCandidates: ['A3'], noTenriMount: ['B1'], noCatalogRegistration: ['B2'],
  noAiLiveAssert: ['B3'], noKanpoLiveAssert: ['B4'], noVersionSync: ['A6'] };
console.log(`652 看破响应链 / 全副本卡 AI 护栏  ${pass} / ${pass + red.length}`);
if (REVERT) {
  const want = EXPECT[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
