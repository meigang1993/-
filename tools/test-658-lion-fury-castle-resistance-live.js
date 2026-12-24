// 658 实机：①【狮子奋迅】迅猛标记攻击加成 10% 真实链 ② 魔王城全部精英/BOSS 的【霸王色抗性】
// 真实 publish 浏览器 + 真实全局链（BattleSetup().create / BattleStatusCards.resolveResistance /
// DemonCastleGuySkills.lionRush / DungeonEnemyGroups），零产品 mock，零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || '/data/workspace/.pw-browsers';
const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [__dirname, '/data/workspace/repo'] }));
const HELP = require(path.join(__dirname, '..', 'tests', 'helpers', 'preview-game.js'));
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) pass += 1; else red.push(n); console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? ` ← ${String(JSON.stringify(d)).slice(0, 900)}` : '')); };
(async () => {
  const br = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  await HELP.startRegressionBattle(p);
  const F = await p.evaluate(async () => {
    const W = window, st = W.state, G = W.GameData, T = '霸王色抗性';
    const pool = G.enemies.demon_castle || [];
    const eb = pool.filter(e => ['elite', 'boss'].includes(e.type));
    const normals = pool.filter(e => e.type === 'normal');
    const out = { pool: pool.length, eb: eb.map(e => [e.id, e.type]), normals: normals.length,
      rows: [], groups: {}, trigger: {}, fury: {}, err: null };
    // ① 逐只真实 create（整批传入会被 create 抽样，故逐只调用）
    for (const e of pool) {
      await W.BattleSetup().create(st, 'demon_castle', () => {},
        { test: true, allyIds: ['lokar'], enemies: [e], deck: [] });
      const b = st.battle, u = (b.enemies || []).find(x => x.id === e.id) || b.enemies[0];
      const names = (u.skills || []).map(s => s.name);
      out.rows.push({ id: e.id, type: e.type, unitType: u.type,
        has: names.includes(T), cnt: names.filter(x => x === T).length, names });
    }
    // 赏金固定组（英雄级 + 普通级各抽样）装配后也逐只检查；再取一组真实开战验证注入
    const diffId = Object.keys(G.difficulties || {})[0], diff = G.difficulties[diffId];
    const run = { missionId: 'demon_castle', difficultyId: 'hell', layers: [] };
    const collect = (list, tag) => {
      for (const e of list) {
        const skills = (e.skills || []).map(s => s.name);
        (out.groups[tag] ||= []).push({ id: e.id, type: e.type,
          hasTemplate: skills.includes(T) });
      }
    };
    for (const type of ['elite', 'boss']) {
      for (let i = 0; i < 12; i++) collect(W.DungeonEnemyGroups.enemiesFor(run, type, st), 'node');
    }
    for (const e of eb) {
      const list = e.type === 'elite'
        ? W.DungeonEnemyGroups.eliteGroup(pool, diff, e.id, st)
        : W.DungeonEnemyGroups.bossGroup(pool, diff, [e], st);
      collect(list, 'bounty');
      out.bountyCreate ||= [];
      if (list.length >= 2) {
        await W.BattleSetup().create(st, 'demon_castle', () => {},
          { test: true, allyIds: ['lokar'], enemies: list, deck: [] });
        out.bountyCreate.push((st.battle.enemies || []).map(u => ({
          id: u.id, type: u.type,
          has: (u.skills || []).some(s => s.name === T) })));
      }
    }
    // ③ 执行层：6 只 elite/boss 真实单位挂状态牌 + 2 张其他手牌，看是否真触发
    for (const e of eb) {
      await W.BattleSetup().create(st, 'demon_castle', () => {},
        { test: true, allyIds: ['lokar'], enemies: [e], deck: [] });
      const b = st.battle, u = (b.enemies || []).find(x => x.id === e.id) || b.enemies[0];
      const mk = (name, type) => ({ name, suit: '♠', type, uid: 't' + Math.random().toString(36).slice(2) });
      const status = W.BattleStatusCards.create('stun');
      u.hand = [mk('杀（普攻）', 'slash'), mk('闪', 'dodge'), status];
      u.statuses = [];
      W.BattleStatusCards.sync?.(u, b);
      st.log = [];
      const ok = W.BattleStatusCards.resolveResistance(st, u);
      out.trigger[e.id] = { ok, type: u.type,
        hand: u.hand.length, statusGone: !u.hand.some(c => W.BattleStatusCards.isStatus(c)),
        logged: (st.log || []).some(x => String(x.text || x).includes(T)) };
    }
    // 对照组：普通怪不得触发
    await W.BattleSetup().create(st, 'demon_castle', () => {},
      { test: true, allyIds: ['lokar'], enemies: [normals[0]], deck: [] });
    {
      const b = st.battle, u = b.enemies[0];
      const mk = (name, type) => ({ name, suit: '♠', type, uid: 't' + Math.random().toString(36).slice(2) });
      const status = W.BattleStatusCards.create('stun');
      u.hand = [mk('杀（普攻）', 'slash'), mk('闪', 'dodge'), status];
      W.BattleStatusCards.sync?.(u, b);
      st.log = [];
      out.trigger.__normal = { ok: W.BattleStatusCards.resolveResistance(st, u), hand: u.hand.length };
    }
    // ④ 迅猛 10% 真实链：基数 100，逐层记录，日志 / 技能文本 / 徽章三处口径
    const guyTpl = pool.find(e => e.id === 'four_general_guy');
    await W.BattleSetup().create(st, 'demon_castle', () => {},
      { test: true, allyIds: ['lokar'], enemies: [guyTpl], deck: [] });
    {
      const b = st.battle, u = b.enemies.find(x => x.id === 'four_general_guy');
      ['guyFuryMarks', 'guyFuryBase', 'guyFuryAttackBonus', 'guyFuryLimitBonus', 'guyFuryBloodlustBonus']
        .forEach(k => { delete u[k]; });
      u.stats.attack = 100; u.stats.handLimit = 6; u.stats.bloodlust = 2; u.stats.__ext = 50;
      u.statuses = []; u.hp = u.maxHp;
      const steps = [];
      st.log = [];
      for (let i = 0; i < 10; i++) {
        u.playedSlashThisTurn = true;
        W.DemonCastleGuySkills.lionRush(st, u);
        steps.push({ n: u.guyFuryMarks, attack: u.stats.attack });
      }
      const skillText = (u.skills || []).find(s => s.name === '狮子奋迅')?.text || '';
      let badge = '';
      try {
        const U = { esc: x => String(x ?? '') };
        badge = W.GameUIBattleUnitStatus(U).statusIcons({ guyFuryMarks: 3, hp: 100, statuses: [] }) || '';
      } catch (x) { out.err = String(x); }
      out.fury = { steps, skillText, badge,
        log: (st.log || []).map(x => String(x.text || x)).join(' | '),
        ext: u.stats.__ext, handLimit: u.stats.handLimit, bloodlust: u.stats.bloodlust };
    }
    return out;
  });
  const T = '霸王色抗性';
  ck('01 魔王城自有池 10 只 = 6 精英/BOSS + 4 普通怪（数据口径）',
    F.pool === 10 && F.eb.length === 6 && F.normals === 4, { pool: F.pool, eb: F.eb, normals: F.normals });
  const bad = F.rows.filter(r => ['elite', 'boss'].includes(r.type)
    ? !(r.has && r.cnt === 1 && r.unitType === r.type) : r.has);
  ck('02 逐只真实 create：6 只精英/BOSS 全部带【霸王色抗性】且仅 1 次，4 只普通怪不带',
    F.rows.length === 10 && bad.length === 0, bad);
  const groupRows = [...(F.groups.node || []), ...(F.groups.bounty || [])];
  ck('03 节点随机组与赏金固定组产出同池；赏金组真实开战后精英/BOSS 也带抗性',
    groupRows.length > 0 && new Set(groupRows.filter(r => ['elite', 'boss'].includes(r.type)).map(r => r.id)).size === 6
    && !groupRows.some(r => r.hasTemplate)
    && (F.bountyCreate || []).length >= 1
    && (F.bountyCreate || []).every(list => list.every(u =>
      (['elite', 'boss'].includes(u.type) ? u.has : !u.has))),
    { ids: [...new Set(groupRows.map(r => r.id))], created: F.bountyCreate });
  const tb = Object.entries(F.trigger).filter(([k]) => k !== '__normal');
  const badT = tb.filter(([, v]) => !(v.ok && v.hand === 0 && v.statusGone && v.logged));
  ck('04 6 只精英/BOSS 执行层真实触发：弃 2 手牌移除 1 状态牌并写战报',
    tb.length === 6 && badT.length === 0, badT);
  ck('05 对照组：普通怪不触发【霸王色抗性】',
    F.trigger.__normal?.ok === false && F.trigger.__normal?.hand === 3, F.trigger.__normal);
  ck('06 迅猛 1~10 层攻击力按 10% 线性（100→110…200），不累乘',
    F.fury.steps?.length === 10
    && F.fury.steps.every((s, i) => s.n === i + 1 && s.attack === 100 + 10 * (i + 1)), F.fury.steps);
  ck('07 10 层手牌/淫气上限各 +1 且不抹外部加成',
    F.fury.handLimit === 7 && F.fury.bloodlust === 3 && F.fury.ext === 50, F.fury);
  ck('08 技能文本 / 战报 / 迅猛徽章三处均为 +10%，无 +20% 残留',
    /基础攻击力\+10%/.test(F.fury.skillText || '') && /基础攻击力\+10%/.test(F.fury.log || '')
    && /每枚令基础攻击力\+10%/.test(F.fury.badge || '')
    && !/\+20%/.test((F.fury.skillText || '') + (F.fury.log || '') + (F.fury.badge || '')),
    { skillText: F.fury.skillText, log: (F.fury.log || '').slice(0, 200), badge: (F.fury.badge || '').slice(0, 200) });
  const e = errors.filter(x => !/favicon|ERR_FILE_NOT_FOUND/.test(x));
  ck('E1 零 JS 错误', e.length === 0 && !F.err, { errors: e, err: F.err });
  await br.close();
  console.log(`\n658 迅猛10% / 魔王城霸王色抗性实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
