// 654 全副本精英怪 / BOSS 随机性实机：真实 publish 浏览器 + 真实全局链。
// 检查 6 个副本的精英节点 / BOSS 节点是否等概率随机、池内所有精英与 BOSS
// 是否都在随机组合中出现，以及赏金战固定组是否与节点组合一致（654 修复点）。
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
    const diffId = Object.keys(G.difficulties || {})[0];
    const R = { missions: missionIds, diffId, rows: {}, pool: {}, bounty: {} };
    for (const id of missionIds) {
      const pool = G.enemies[id] || [], diff = G.difficulties[diffId];
      R.pool[id] = { total: pool.length,
        elites: pool.filter(e => e.type === 'elite').map(e => e.id),
        bosses: pool.filter(e => e.type === 'boss').map(e => e.id) };
      const row = { err: null }, run = { missionId: id, difficultyId: diffId, layers: [] };
      for (const type of ['elite', 'boss']) {
        const combos = {}, ids = new Set();
        for (let i = 0; i < 240; i++) {
          try {
            const list = W.DungeonEnemyGroups.enemiesFor(run, type, st);
            const key = list.map(e => e.id).join('+');
            combos[key] = (combos[key] || 0) + 1;
            list.forEach(e => ids.add(e.id));
          } catch (x) { row.err = String(x); break; }
        }
        row[type] = { combos, n: Object.keys(combos).length, ids: [...ids] };
      }
      // 654 修复点：赏金战固定组与节点随机组合同源
      const bounty = { elite: {}, boss: {} };
      pool.filter(e => e.type === 'elite').forEach(t => {
        bounty.elite[t.id] = W.DungeonEnemyGroups.eliteGroup(pool, diff, t.id, st).map(e => e.id).join('+');
      });
      pool.filter(e => e.type === 'boss').forEach(t => {
        bounty.boss[t.id] = W.DungeonEnemyGroups.bossGroup(pool, diff, [t], st).map(e => e.id).join('+');
      });
      R.bounty[id] = bounty;
      R.rows[id] = row;
    }
    // 654 公告：按键徽标 / 页脚 / 首期标题日期一致，条目只写新副本内容
    const html = W.UpdateNotice.render();
    R.notice = { badge: W.UpdateNotice.latest(), iso: W.UpdateNotice.latestDate().iso,
      label: W.UpdateNotice.latestDate().label,
      sections: (html.match(/class="update-notice-section"/g) || []).length,
      recent: W.UpdateNoticeRecent.length, archive: W.UpdateNoticeArchive.length,
      rules: W.UpdateNoticeRules.length, items: W.UpdateNoticeRecent[0].items.length,
      title: W.UpdateNoticeRecent[0].title, text: W.UpdateNoticeRecent[0].items.join(' '),
      hasIso: html.includes(`datetime="${W.UpdateNotice.latestDate().iso}"`),
      hasLabel: html.includes('更新至' + W.UpdateNotice.latestDate().label),
      hasTitle: html.includes(W.UpdateNoticeRecent[0].title),
      button: document.querySelector('.hall-update-button small')?.textContent || '' };
    return R;
  });
  await br.close();
  const errs = HELP.relevantErrors(errors);
  const ids = R.missions;
  // 1 节点随机：每个副本精英/BOSS 至少 2 套组合，且各组合都真的抽到（等概率口径）
  const notRandom = ids.filter(id => R.rows[id].elite.n < 2 || R.rows[id].boss.n < 2);
  ck('01 6 个副本的精英节点与 BOSS 节点全部随机出场（各 2~4 套组合且都抽到）',
    ids.length === 6 && notRandom.length === 0
    && ids.every(id => Object.values(R.rows[id].elite.combos).every(n => n > 0)
      && Object.values(R.rows[id].boss.combos).every(n => n > 0)),
    notRandom.map(id => [id, R.rows[id].elite.n, R.rows[id].boss.n]));
  // 2 池内所有精英/BOSS 单位都参与随机
  const uncovered = ids.flatMap(id => [
    ...R.pool[id].elites.filter(x => !R.rows[id].elite.ids.includes(x)).map(x => id + '/精英/' + x),
    ...R.pool[id].bosses.filter(x => !R.rows[id].boss.ids.includes(x)).map(x => id + '/BOSS/' + x)]);
  ck('02 池内全部 17 只精英怪与 12 位 BOSS 都在随机组合中出现', uncovered.length === 0, uncovered);
  // 3 每个副本的组合数与设计一致（精英 2~4 / BOSS 2）
  const expected = { machine_factory: [3, 2], underwater_train: [2, 2], ruins_sand_city: [3, 2],
    tenri_institute: [2, 2], orc_dungeon: [4, 2], demon_castle: [4, 2] };
  ck('03 6 副本组合数与设计一致（精英 3/2/3/2/4/4，BOSS 全 2）',
    ids.every(id => R.rows[id].elite.n === expected[id]?.[0] && R.rows[id].boss.n === expected[id]?.[1]),
    ids.map(id => [id, R.rows[id].elite.n, R.rows[id].boss.n]));
  // 4 654 修复：赏金战固定组必须落在节点随机组合集合里
  const mismatch = ids.flatMap(id => [
    ...Object.entries(R.bounty[id].elite).filter(([, sig]) => !R.rows[id].elite.combos[sig]).map(([k, sig]) => id + '/精英/' + k + '=' + sig),
    ...Object.entries(R.bounty[id].boss).filter(([, sig]) => !R.rows[id].boss.combos[sig]).map(([k, sig]) => id + '/BOSS/' + k + '=' + sig)]);
  ck('04 654 修复点：所有赏金战精英/BOSS 固定组与节点随机组合完全一致（无随机回退）',
    mismatch.length === 0, mismatch);
  // 5 公告：按键日期与页脚/首期一致，条目只写新副本内容
  const n = R.notice;
  ck('05 691 公告按键日期更新为 2026.12.27，页脚与首期标题同源',
    n.badge === '2026.12.27' && n.iso === '2026-12-27' && n.label === '2026年12月27日'
    && n.title === '2026年12月27日 · 今日更新' && n.button === n.badge
    && n.hasIso && n.hasLabel && n.hasTitle,
    { badge: n.badge, iso: n.iso, label: n.label, title: n.title, button: n.button });
  ck('06 691 公告删除旧副本条目后只剩单期四条新角色内容（无测试/验收说明）',
    n.sections === 1 && n.recent === 1 && n.archive === 0 && n.rules === 0 && n.items === 4
    && ["达尔格力斯", "虚龙剑", "切尔西", "埃米尔"].every(x => n.text.includes("【新角色·" + x + "】"))
    && !/新副本内容|精英怪与BOSS|随机出场|悬赏讨伐/.test(n.text)
    && !/测试|护栏|验收|REVERT|实机|推送|出包/.test(n.text),
    { sections: n.sections, recent: n.recent, rules: n.rules, items: n.items, text: n.text.slice(0, 120) });
  ck('E1 零 JS 错误', errs.length === 0, errs);
  console.log(`654 全副本精英/BOSS 随机性实机  ${pass} / ${pass + red.length}`);
  process.exit(red.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
