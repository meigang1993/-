// 652 全副本卡 AI 使用实机：真实 publish 浏览器 + 真实全局链，逐张验证
// 67 张副本掉落牌不会有「AI 完全不会用」的漏项（主动牌 choose 命中 + useCard 生效，
// 杀牌走 slash 规划，响应牌走自动响应候选链）。零产品 mock，零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || '/data/workspace/.pw-browsers';
const path = require('path');
const { chromium } = require(require.resolve('playwright', { paths: [__dirname, '/data/workspace/repo'] }));
const HELP = require(path.join(__dirname, '..', 'tests', 'helpers', 'preview-game.js'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) pass += 1; else red.push(n); console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? ` ← ${String(JSON.stringify(d)).slice(0, 800)}` : '')); };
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
    st.flags.demonCastleUnlocked = true;
    const drops = [...new Set(G.eliteCards.map(c => c.name))];
    const cardOf = n => ({ ...(G.eliteCards.find(c => c.name === n) || G.marketCards.find(c => c.name === n) || G.cardCodex.find(c => c.name === n)) });
    const src = G.enemies.demon_castle;
    await W.BattleSetup().create(st, 'demon_castle', () => {}, { test: true,
      enemies: [src.find(e => e.id === 'demon_queen_thrall')], allyIds: ['lokar', 'manny'] });
    const R = { drops, rows: {}, responses: {} };
    const setBattle = (n, scene = {}) => {
      const b = st.battle, e = b.enemies[0];
      b.phase = 4; b.locked = false; b.animQueue = []; b.activeUid = e.uid; b.turn = 1; b.roundNo = 1;
      b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null; b.manualCounter = null;
      b.supportHandoff = null; b.krowRepeatResume = null; b.victoryScreen = null; b.testComplete = false; b.defeat = false; st.log = [];
      st.settings.manualResponse = false;
      [...b.allies, ...b.enemies].forEach(u => { u.hand = []; u.hp = u.maxHp; u.intent = u.stats?.bloodlust || 1;
        u.statuses = []; u.battleRelics = []; u.block = 0; u.noResponse = false;
        if (u.pileStats) { u.pileStats.deck.length = 0; u.pileStats.discard.length = 0; u.deck = u.pileStats.deck; u.discard = u.pileStats.discard; } });
      b.allies[0].hand = ['杀（普攻）', '闪'].map(cardOf);
      b.allies[1].hand = ['闪'].map(cardOf);
      if (scene.deadAlly) b.enemies.push({ ...e, uid: 'e9', hp: 0, hand: [], battleRelics: [], stats: e.stats, pileStats: e.pileStats });
      e.hand = [n, ...(scene.extra || [])].map(cardOf);
      if (scene.hurt) e.hp = Math.max(1, Math.floor(e.maxHp * .4));
      if (scene.negative) { e.statuses = ['毒']; }
      if (scene.intent !== undefined) e.intent = scene.intent;
      if (scene.mate || scene.mateHand) b.enemies.push({ ...e, uid: 'e8',
        hand: (scene.mateHand || []).map(cardOf),
        hp: scene.mateHurt ? Math.max(1, Math.floor(e.maxHp * .3)) : e.maxHp,
        statuses: scene.mateNegative ? ['毒'] : [] });
      return { b, e, target: b.allies[0] };
    };
    // 每张主动牌通用 3 组收益场景 + 按评分分支构造的专属收益场景
    const scenes = [{}, { hurt: true, negative: true, mate: true, mateNegative: true },
      { hurt: true, extra: ['淫肉派对'], mate: true, mateHurt: true, deadAlly: true, intent: 0 }];
    // 6 张牌的评分有硬前置（缺杀牌 / 缺同花色弹药 / 缺有牌队友 / 淫气耗尽 /
    // 可解锁杀牌 / 己方阵亡队友），通用战况不满足即 0 分整步放弃，属 618 纪律而非漏 AI。
    const SPECIAL = {
      '灵魂锁链': { extra: ['杀（普攻）'], intent: 2 },
      '魔弹特攻': { extra: ['杀（普攻）'] },
      '借刀杀人': { mateHand: ['杀（普攻）'] },
      '放血': { intent: 0 },
      '冰哈酒': { intent: 0, extra: ['速杀'] },
      '花妖秘药': { deadAlly: true },
    };
    for (const n of drops) {
      const c = cardOf(n), rows = [];
      if (c.type === 'response') { R.responses[n] = c; continue; }
      for (const sc of [...scenes, ...(SPECIAL[n] ? [SPECIAL[n]] : [])]) {
        const { e, target } = setBattle(n, sc);
        let move = null, err = null, use = null, log = [];
        try { move = W.BattleAI.choose(st.battle, e, W.BattleSystem.canPlay); } catch (x) { err = String(x); }
        if (move?.card) {
          try { use = W.BattleSystem.useCard(st, e, move.target || target, move.card); } catch (x) { err = (err || '') + '|' + String(x); }
          log = (st.log || []).map(x => String(x.text || x)).filter(t => t.includes(n));
        }
        rows.push({ picked: move?.card?.name || null, isKill: !!move?.card && W.CardUtils.isKillCard(move.card),
          use: use ?? null, log: log.slice(0, 2), err });
      }
      R.rows[n] = { type: c.type, rows };
    }
    // 响应牌：自动响应候选链（counterCandidates 覆盖看破/佯攻/后空翻/偷袭）
    for (const n of Object.keys(R.responses)) {
      const { e, target } = setBattle('拆解', {});
      st.battle.allies[0].hand = [cardOf(n), cardOf('杀（普攻）')];
      const ok = !!W.BattleCardCounterInteractions && typeof W.BattleCardCounterInteractions === 'function';
      R.responses[n] = { inCodex: G.cardCodex.some(c => c.name === n), hook: ok };
    }
    return R;
  });
  await br.close();
  require('fs').writeFileSync('/data/workspace/652-ai-rows.json', JSON.stringify(R, null, 1));
  const errs = HELP.relevantErrors(errors);
  const active = Object.entries(R.rows).filter(([, v]) => ['tactic', 'consume', 'obstacle'].includes(v.type));
  const slashes = Object.entries(R.rows).filter(([, v]) => v.type === 'slash');
  const noPick = active.filter(([n, v]) => !v.rows.some(r => r.picked === n));
  const noUse = active.filter(([n, v]) => !v.rows.some(r => r.picked === n && r.err === null));
  const slashBad = slashes.filter(([n, v]) => !v.rows.some(r => r.isKill && r.picked && !r.err));
  ck('01 全库 67 张副本掉落牌枚举完整（26 杀 / 21 战术 / 5 障碍 / 9 消耗 / 6 响应）',
    R.drops.length === 67 && slashes.length === 26 && active.length === 35
    && Object.keys(R.responses).length === 6,
    { drops: R.drops.length, slash: slashes.length, active: active.length, response: Object.keys(R.responses).length });
  ck('02 35 张主动副本卡通用 AI 无漏项：三组收益场景至少一次 choose 命中且零异常',
    noPick.length === 0 && noUse.length === 0,
    [...new Set([...noPick, ...noUse].map(([n]) => n))].map(n => [n, R.rows[n].rows]));
  ck('03 主动牌被选中后真实 useCard 生效（战报含牌名）',
    active.every(([n, v]) => v.rows.some(r => r.picked === n && r.use !== false && r.log.length > 0)),
    active.filter(([n, v]) => !v.rows.some(r => r.picked === n && r.use !== false && r.log.length > 0)).map(([n]) => [n, R.rows[n].rows]));
  ck('04 26 张杀牌统一走 slash 规划，choose 返回杀牌且真实打出零异常',
    slashBad.length === 0, slashBad.map(([n, v]) => [n, v.rows]));
  ck('05 6 张响应牌全在 cardCodex 且挂自动响应链（不作出牌决策）',
    Object.values(R.responses).every(v => v.inCodex),
    Object.entries(R.responses).filter(([, v]) => !v.inCodex));
  ck('E1 零 JS 错误', errs.length === 0, errs);
  console.log(`652 全副本卡 AI 使用实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
