// 656 实机：① 全部解锁/剧情事件点 X 真解锁 ② 神奇怀表对魔王城 10 只怪禁用技能
// ③ 盖伊技能/卡牌/饰品真实全链复查。真实 publish 浏览器 + 真实全局链，零产品 mock。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || '/data/workspace/.pw-browsers';
const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [__dirname, '/data/workspace/repo'] }));
const HELP = require(path.join(__dirname, '..', 'tests', 'helpers', 'preview-game.js'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) pass += 1; else red.push(n); console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? ` ← ${String(JSON.stringify(d)).slice(0, 900)}` : '')); };
// [modal, unlockEvents id, 真实前置, 期望解锁的角色或 flag]
const CASES = [
  ['firstDefeat', 'first_defeat', 's.flags.firstDefeatSeen=true;', 'loki'],
  ['secondDefeat', 'second_defeat', 's.flags.secondDefeatSeen=true;', 'carlos'],
  ['thirdDefeat', 'noa_nursery', 's.flags.thirdDefeatSeen=true;', 'noaNurseryUnlocked'],
  ['millerUnlock', 'miller', 'u("manny");', 'miller'],
  ['gerlotUnlock', 'gerlot', 'u("bertis");', 'gerlot'],
  ['cadicisUnlock', 'cadicis', 'u("wendy");', 'cadicis'],
  ['lukaUnlock', 'luka', 'u("angelica");', 'luka'],
  ['littleElranaUnlock', 'little_elrana', 's.flags.littleElranaUnlockPending=true;', 'little_elrana'],
  ['abeKarunaUnlock', 'abe_karuna', 's.flags.abeKarunaUnlockPending=true;', 'abe_karuna'],
  ['aceUnlock', 'ace', 'u("elrana");', 'ace'],
  ['underwaterTrainUnlock', 'underwater_train', 'u("nanali");', 'aileng'],
  ['opheliaUnlock', 'ophelia', 's.flags.underwaterTrainFirstClear=true;', 'ophelia'],
  ['bestaNurseryUnlock', 'besta_nursery', 's.flags.bestaNurseryUnlockPending=true;', 'bestaNurseryUnlocked'],
  ['orcDungeonUnlock', 'orc_dungeon', 's.flags.orcDungeonUnlockPending=true;', 'orcDungeonUnlocked'],
  ['soniaNurseryUnlock', 'sonia_nursery', 's.defeatedElites.push("xx_witherer_1124");', 'soniaNurseryUnlocked'],
  ['chiyoRecruitUnlock', 'chiyo_recruit', 's.defeatedElites.push("mechanical_bull_king");', 'chiyo'],
  ['gerdaNurseryUnlock', 'gerda_nursery', 's.defeatedElites.push("demon_king_bakaar");', 'gerdaNurseryUnlocked'],
  ['hoshinoFamilyUnlock', 'hoshino_family', 's.flags.hoshinoFamilyUnlockPending=true;', 'hoshino_yi'],
  ['ruinsSandCityUnlock', 'ruins_sand_city', 's.flags.ruinsSandCityUnlockPending=true;', 'ruinsSandCityUnlocked'],
  ['hitwellUnlock', 'hitwell', 's.defeatedElites.push("pursuer_edis");', 'hitwell'],
  ['preshiUnlock', 'preshi', 's.defeatedElites.push("mech_ai_dragon");', 'preshi'],
  ['mieryulaUnlock', 'mieryula', 's.defeatedElites.push("witherer_1312");', 'mieryula'],
  ['tenriInstituteUnlock', 'tenri_institute', 's.flags.tenriInstituteUnlockPending=true;u("preshi");u("mieryula");', 'tenriInstituteUnlocked'],
  ['romanNurseryUnlock', 'roman_nursery', 's.defeatedElites.push("tenri_eva");', 'romanNurseryUnlocked'],
  ['muzanGhoulUnlock', 'muzan_ghoul', 's.defeatedElites.push("tenri_merged_ghouls");', 'muzanGhoulUnlocked'],
  ['ivandiUnlock', 'ivandi', 's.flags.ivandiUnlockPending=true;s.flags.preshiUnlockSeen=true;', 'ivandi'],
  ['demonCastleUnlock', 'demon_castle', 's.flags.demonCastleUnlockPending=true;', 'demonCastleUnlocked'],
  ['newGameIntro', null, '', 'newGameIntroSeen'],
  ['firstVictory', null, '', 'firstVictorySeen'],
];
(async () => {
  const br = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  await HELP.startRegressionBattle(p);
  // ---------- 战斗阶段：怀表 × 魔王城全怪 + 盖伊全链 ----------
  const F = await p.evaluate(async () => {
    const W = window, st = W.state, G = W.GameData;
    const ids = G.enemies.demon_castle.map(e => e.id);
    const src = W.DungeonEnemyGroups.fromIds({ missionId: 'demon_castle', difficultyId: 'hell' }, 'elite', ids, st);
    await W.BattleSetup().create(st, 'demon_castle', () => {},
      { test: true, allyIds: ['lokar', 'besta_doll'], enemies: src });
    const b = st.battle, ally = b.allies[0];
    b.phase = 4; b.activeUid = b.allies[0].uid; b.animQueue = []; b.locked = false; b.reactionQueue = [];
    const mk = (name, suit, type, extra = {}) => ({ name, suit, type, uid: 'p' + Math.random().toString(36).slice(2), ...extra });
    const kit = u => {
      u.hand = [mk('杀（普攻）', '♠', 'slash'), mk('闪', '♦', 'dodge'),
        mk('战术牌', '♥', 'tactic', { power: 3 }), mk('绷带', '♣', 'consume')];
      u.hp = u.maxHp; u.block = 0; u.statuses = []; u.intent = 1;
      ['usedSwordHeart', 'usedInjection', 'usedQueenMilk', 'usedQueenRapier', 'usedMotherMilk',
        'usedAlwenQueenMilk', 'usedSeaGodFork', 'usedDragonEyeAxe', 'usedDragonQueenMilk']
        .forEach(k => { u[k] = false; });
      u.swordHeartColor = null; u.iceHaNoIntent = false; u.guyFuryMarks = 0; u.guyAncientMemory = 0;
    };
    const CARDS = {
      dragon_swordsman: [{ name: '剑心', type: 'skill', demonCastleSwordHeart: true, targetless: true, noIntentCost: true }],
      succubus_nurse: [{ name: '打针', type: 'skill', demonCastleInjection: true, allyTarget: true, noIntentCost: true }],
      four_general_preshi: [{ name: '魅魔女王母乳', type: 'tactic', queenMilk: true, targetless: true, noIntentCost: true }],
      four_general_mavica: [{ name: '阿娜温女王母乳', type: 'tactic', alwenQueenMilk: true, targetless: true, noIntentCost: true }],
      four_general_kasim: [{ name: '水牢术', type: 'tactic', waterPrison: true, targetless: true, noIntentCost: true }],
      four_general_guy: [{ name: '远古记忆', type: 'tactic', ancientMemory: true, targetless: true, noIntentCost: true },
        { name: '龙眼双刃斧', type: 'tactic', dragonEyeAxe: true, targetless: true, noIntentCost: true },
        { name: '霸龙女王母乳', type: 'tactic', dragonQueenMilk: true, targetless: true, noIntentCost: true }],
      demon_queen_ein: [{ name: '魔后刺剑', type: 'tactic', queenRapier: true, targetless: true, noIntentCost: true }],
      breaker_besta: [{ name: '暗影奇袭', type: 'tactic', shadowRaid: true, noIntentCost: true },
        { name: '妈妈母乳', type: 'tactic', motherMilk: true, targetless: true, noIntentCost: true },
        { name: '冰哈酒', type: 'tactic', iceHaLiquor: true, targetless: true, noIntentCost: true }],
    };
    const fired = (u, c, stopped) => {
      kit(u); if (stopped) u.statuses = ['时停'];
      st.log = [];
      const card = { ...c, _skill: true, uid: 'q' + Math.random().toString(36).slice(2) };
      W.BattleSystem.useCard(st, u, c.targetless || c.allyTarget ? u : ally, card);
      const text = st.log.map(x => String(x.text || x)).join(' ');
      return { fire: /发动|弃置|生成|展示|摸\d|恢复\d|上限\+/.test(text), text: text.slice(0, 120) };
    };
    const out = { ids, mark: null, cards: {}, guy: {}, err: null };
    // 时停标记对 10 只怪全覆盖
    b.enemies.forEach(u => { u.statuses = []; });
    out.mark = { count: W.MieryulaTimeStop.mark(st, ally), total: b.enemies.length,
      disabled: b.enemies.filter(u => W.MieryulaTimeStop.isSkillDisabled(u)).length };
    // 每张主动技能/饰品卡：live 能发动、stop 不能发动（对照组防恒真）
    for (const u of b.enemies) {
      for (const c of CARDS[u.id] || []) {
        const live = fired(u, c, false), stop = fired(u, c, true);
        out.cards[`${u.id}/${c.name}`] = { live: live.fire, stop: stop.fire,
          sample: live.text, stopText: stop.text };
      }
    }
    // 656 第四处：attack-flow 直调的【风杀】不可响应判据（玛薇卡）
    const mav = b.enemies.find(u => u.id === 'four_general_mavica');
    const wind = mk('风杀', '♠', 'slash', { speedGreaterNoResponse: true });
    mav.statuses = [];
    out.blocks = { live: W.DemonCastleMavicaSkills.blocksResponse(mav, ally, wind) };
    mav.statuses = ['时停'];
    out.blocks.stop = W.DemonCastleMavicaSkills.blocksResponse(mav, ally, wind);
    mav.statuses = [];
    // 盖伊技能/卡牌/饰品真实链
    const guy = b.enemies.find(u => u.id === 'four_general_guy');
    const reset = () => {
      st.log = []; b.animQueue = []; b.locked = false; b.phase = 4; b.activeUid = guy.uid;
      guy.statuses = []; guy.intent = 1; guy.playedSlashThisTurn = false; guy.guyFuryMarks = 0;
      delete guy.guyFuryBase; delete guy.guyFuryAttackBonus; delete guy.guyFuryLimitBonus;
      delete guy.guyFuryBloodlustBonus; guy.guyAncientMemory = 0;
      guy.usedDragonEyeAxe = false; guy.usedDragonQueenMilk = false;
      guy.hand = [mk('杀（普攻）', '♠', 'slash'), mk('闪', '♦', 'dodge'), mk('战术牌', '♥', 'tactic', { power: 3 })];
      guy.deck = [mk('杀（普攻）', '♠', 'slash'), mk('补给', '♥', 'tactic'), mk('狂野杀', '♣', 'slash', { wildSlash: true })];
      guy.discard = [];
    };
    reset();
    const axe = { name: '龙眼双刃斧', type: 'tactic', dragonEyeAxe: true, targetless: true,
      noIntentCost: true, _skill: true, uid: 'ax' };
    W.BattleSystem.useCard(st, guy, guy, axe);
    const copy = guy.hand.find(c => c.generatedBySkill === '龙眼双刃斧');
    out.guy.axe = { ok: !!copy && copy.temporary && copy.void && copy.noIntentCost,
      hand: guy.hand.length };
    reset(); guy.hand = [mk('补给', '♥', 'tactic')];
    W.BattleSystem.useCard(st, guy, guy, { name: '霸龙女王母乳', type: 'tactic', dragonQueenMilk: true,
      targetless: true, noIntentCost: true, _skill: true, uid: 'mk' });
    out.guy.milk = { hand: guy.hand.length, limit: W.DemonCastleGuyCommon.handLimit(guy) };
    reset(); guy.guyAncientMemory = 2;
    const tactic = mk('枪林弹雨', '♥', 'tactic', { power: 3, sweep: true });
    out.guy.memory = { doubled: W.DemonCastleGuySkills.modifyOutgoingDamage(st, guy, 10, tactic) };
    W.DemonCastleGuySkills.consumeAncientMemory(st, guy, tactic);
    W.DemonCastleGuySkills.afterCardPlayed(st, guy, ally, tactic);
    out.guy.memory.layers = guy.guyAncientMemory;
    reset(); guy.stats.attack = 100; guy.stats.handLimit = 6; guy.stats.bloodlust = 2; guy.stats.__ext = 50;
    for (let i = 0; i < 10; i++) { guy.playedSlashThisTurn = true; W.DemonCastleGuySkills.lionRush(st, guy); }
    out.guy.fury = { attack: guy.stats.attack, handLimit: guy.stats.handLimit,
      bloodlust: guy.stats.bloodlust, ext: guy.stats.__ext, marks: guy.guyFuryMarks };
    reset(); guy.intent = 0;
    const wild = mk('狂野杀', '♣', 'slash', { wildSlash: true, scale: 'attack' });
    W.DemonCastleGuySkills.wildSlashDraw(st, guy, wild);
    const drewKill = guy.hand.some(c => W.CardUtils?.isKillCard?.(c) && c !== wild);
    W.DemonCastleGuySkills.wildSlashIntent(st, guy, wild, 20, 0);
    out.guy.wild = { drewKill, intent: guy.intent };
    reset(); guy.hand = [mk('杀（普攻）', '♠', 'slash'), mk('红A', '♥', 'tactic'), mk('红B', '♦', 'tactic')];
    ally.hand = [mk('黑', '♠', 'tactic')];
    const slash = mk('杀（普攻）', '♠', 'slash');
    out.guy.dragon = { free: W.DemonCastleGuySkills.freeIntent(guy, ally, slash),
      suppress: W.DemonCastleGuySkills.suppressesResponse(st, guy, ally, slash),
      possible: W.DemonCastleGuySkills.freeIntentPossible(guy, slash, b) };
    reset(); guy.hand = [mk('a', '♠', 'tactic'), mk('b', '♥', 'tactic'), mk('c', '♦', 'tactic')];
    b.activeUid = ally.uid; ally.faceDown = false; ally.statuses = [];
    for (let i = 0; i < 3; i++) W.DemonCastleGuySkills.afterDamage(st, ally, guy,
      mk('杀（普攻）', '♠', 'slash'), 5, 0, {});
    out.guy.roar = { faceDown: !!ally.faceDown };
    return out;
  });
  // ---------- X 阶段 ----------
  const X = [];
  for (const [modal, id, setup, expect] of CASES) {
    await p.evaluate(({ modal, setup }) => {
      const s = window.state;
      s.chars.forEach(c => { c.locked = !(c.id === 'lokar' || c.id === 'besta_doll'); });
      s.flags = {}; s.defeatedElites = []; s.unlockEvents = { version: 2, completed: {} };
      s.adv = null; s.hallModal = null; s.battle = null; s.explore = null; s.view = 'hall';
      const u = x => { const c = s.chars.find(y => y.id === x); if (c) c.locked = false; };
      new Function('s', 'u', setup)(s, u);
      s.hallModal = modal;
      window.render?.();
    }, { modal, setup });
    const close = p.locator('.villa-modal .info-close[data-close-modal]');
    if (!await close.count()) { X.push({ modal, err: '无 X 按钮' }); continue; }
    await close.click(); await sleep(300);
    X.push(await p.evaluate(({ id, expect }) => {
      const s = window.state, c = s.chars.find(x => x.id === expect);
      return { modal: s.hallModal, completed: id ? !!s.unlockEvents?.completed?.[id] : null,
        flag: !!s.flags?.[expect], unlocked: c ? !c.locked : null };
    }, { id, expect }));
  }
  await br.close();
  const errs = HELP.relevantErrors(errors);
  const xBad = X.filter(r => r.modal !== null || r.completed === false || !(r.flag || r.unlocked === true));
  ck('01 29 个解锁/剧情事件点 X 全部真解锁（含 656 补的 thirdDefeat）',
    X.length === 29 && xBad.length === 0, xBad);
  ck('02 656 专项：thirdDefeat 的 X 写出 noa_nursery 完成与孕育殿堂标记',
    X[2]?.modal === null && X[2]?.completed === true && X[2]?.flag === true, X[2]);
  ck('03 时停对魔王城 10 只怪全覆盖（mark 10/10、isSkillDisabled 10/10）',
    F.ids.length === 10 && F.mark.count === 10 && F.mark.disabled === 10, F.mark);
  // 657 用户口径校正：时停只禁「技能」，主动饰品效果不属于技能，照常发动是设计内。
  const NO_BAN_RELICS = new Set(['four_general_preshi/魅魔女王母乳', 'demon_queen_ein/魔后刺剑']);
  const cardRows = Object.entries(F.cards);
  const liveFired = cardRows.filter(([, v]) => v.live).length;
  const skillRows = cardRows.filter(([k]) => !NO_BAN_RELICS.has(k));
  const relicRows = cardRows.filter(([k]) => NO_BAN_RELICS.has(k));
  const stopLeak = skillRows.filter(([, v]) => v.stop).map(([k, v]) => `${k}: ${v.sample}`);
  ck('04 对照组：魔王城主动卡 8+ 张未时停时确实可发动',
    liveFired >= 8 && skillRows.length >= 8, { liveFired, skillRows: skillRows.length });
  ck('04b 时停下魔王城全部技能类主动卡不发动（技能失效）',
    stopLeak.length === 0, { stopLeak });
  ck('04c 657 口径：两件主动饰品在时停下仍发动（饰品不禁）',
    relicRows.length === 2 && relicRows.every(([, v]) => v.live && v.stop)
    && relicRows.some(([, v]) => /生成2张虚无/.test(v.stopText || ''))
    && relicRows.some(([, v]) => /淫气上限\+1并重置/.test(v.stopText || '')), relicRows);
  const g = F.guy;
  ck('05 盖伊饰品：龙眼双刃斧复制临时牌、霸龙女王母乳补至手牌上限',
    g.axe.ok && g.axe.hand === 4 && g.milk.hand === g.milk.limit && g.milk.limit === 4, g);
  ck('06 盖伊卡牌：远古记忆 ×4 且收尾清零、狂野杀摸杀牌并回淫气',
    g.memory.doubled === 40 && g.memory.layers === 0 && g.wild.drewKill && g.wild.intent === 1, g);
  ck('07 盖伊技能：霸龙斩红压制免淫气、迅猛 10 层不抹外部加成、狂龙之吼翻面',
    g.dragon.free && g.dragon.possible && g.fury.attack === 300
    && g.fury.handLimit === 7 && g.fury.bloodlust === 3 && g.fury.ext === 50
    && g.fury.marks === 10 && g.roar.faceDown, g);
  ck('08 656 时停下【风杀】不可响应判据失效（对照 live 生效）',
    F.blocks.live === true && F.blocks.stop === false, F.blocks);
  ck('E1 零 JS 错误', errs.length === 0, errs);
  console.log(`656 解锁X / 时停×魔王城 / 盖伊复查实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
