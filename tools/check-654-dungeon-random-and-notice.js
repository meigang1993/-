// 654 全副本精英/BOSS 随机性 / 公告按键日期与条目清理 · 静态护栏 + REVERT 反向矩阵
// 用户「检查所有副本精英怪和BOSS是否随机。更新公告按键日期，删除公告所有条目更新内容。
// 新建条目新副本内容写进去，不要写无关的，比如测试说明」。
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const REVERT = process.env.REVERT || '';
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const S = 'src/original/';
const f = {
  enemies: read(S + 'dungeon-enemies.js'), world: read(S + 'data-world.js'),
  notice: read(S + 'update-notice.js'), recent: read(S + 'update-notice-recent.js'),
  rules: read(S + 'update-notice-rules.js'), archive: read(S + 'update-notice-archive.js'),
  villa: read(S + 'villa.js'), catalog: read('tools/qa-test-catalog.js'),
  live: read('tools/test-654-dungeon-elite-boss-random-live.js'),
  html: read('publish/index.html'), pkg: read('electron-entry/package.json'),
};
const INJECTS = {
  noRandomSource: x => { x.enemies = x.enemies.replace(
    'const sample = (list, state) => window.GameRandom.sample(list, state);',
    'const sample = (list, state) => list[0];'); },
  noBossGroupFix: x => { x.enemies = x.enemies.replace(
    'if (bosses.length === 1 && ["demon_queen_ein", "breaker_besta"].includes(bosses[0].id)) return fixedGroup',
    'if (false) return fixedGroup'); },
  noKasimEliteGroup: x => { x.enemies = x.enemies.replace(
    'four_general_kasim: window.GameDataDemonCastleKasimGroup,', ''); },
  noBadgeDate: x => { x.notice = x.notice.replace(
    'iso: "2026-12-27", label: "2026年12月27日", badge: "2026.12.27"',
    'iso: "2026-12-22", label: "2026年12月22日", badge: "2026.12.22"'); },
  noNewNoticeContent: x => { x.recent = x.recent.replace('【新角色·达尔格力斯】', '【654 检查与验收说明】'); },
  noRulesCleared: x => { x.rules = x.rules.replace('window.UpdateNoticeRules = [];',
    'window.UpdateNoticeRules = [{ title: "旧规则章节", items: ["旧条目更新内容"] }];'); },
  noCatalogRegistration: x => { x.catalog = x.catalog.replace(
    '"test-654-dungeon-elite-boss-random-live.js",', '"test-654-x.js",'); },
  noLiveAssert: x => { x.live = x.live.replace("ck('01 6 个副本", "ckX('01 6 个副本"); },
  noVersionSync: x => { x.html = x.html.replace(/20260915-\d+/, '20260915-1'); },
};
if (REVERT) { if (!INJECTS[REVERT]) throw new Error('未知 REVERT=' + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const ck = (n, ok, d) => { const id = n.slice(0, n.indexOf(' ')).trim(); if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? '✅' : '❌'} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 400)}` : '')); };
const has = (s, x) => !!s && s.includes(x);

// A 全副本随机性
ck('A1 6 个副本精英/BOSS 节点全部经 GameRandom.sample 抽组合，普通节点同走自有池',
  has(f.enemies, 'const sample = (list, state) => window.GameRandom.sample(list, state)')
  && ['machine_factory', 'underwater_train', 'ruins_sand_city', 'tenri_institute',
    'orc_dungeon', 'demon_castle'].every(x => has(f.world, x + ':') || has(f.world, '"' + x + '"'))
  && (f.enemies.match(/sample\(\[/g) || []).length >= 6);
ck('A2 654 修复：魔王城两领主赏金组与节点组合同源、凯西姆精英赏金组补配',
  has(f.enemies, '["demon_queen_ein", "breaker_besta"].includes(bosses[0].id)')
  && has(f.enemies, 'window.GameDataDemonCastleBestaGroup : window.GameDataDemonCastleBossGroup')
  && has(f.enemies, 'four_general_kasim: window.GameDataDemonCastleKasimGroup'));
// B 公告按键日期
ck('B1 654 按更新日期：iso / label / badge 三处同源为 12-24，按钮仍走 latest()',
  has(f.notice, 'iso: "2026-12-27", label: "2026年12月27日", badge: "2026.12.27"')
  && has(f.recent, 'title: "2026年12月27日 · 今日更新"')
  && has(f.villa, 'window.UpdateNotice?.latest?.() || ""'));
// C 公告条目清空 + 新副本内容
ck('C1 654 删除所有条目更新内容：归档空、规则章节空、历史期零残留',
  has(f.archive, 'window.UpdateNoticeArchive = [];')
  && has(f.rules, 'window.UpdateNoticeRules = [];')
  && !has(f.recent, '【653') && !has(f.recent, '【628 四项复查')
  && !has(f.rules, 'title:'));
ck('C2 654 新建单期单条条目且只写新副本内容（无检查/测试/验收/护栏说明）',
  (f.recent.match(/title: "/g) || []).length === 1
  && (f.recent.match(/items: \[/g) || []).length === 1
  && (f.recent.match(/【新角色·/g) || []).length === 4
  && has(f.recent, '【新角色·达尔格力斯】') && has(f.recent, '【新角色·埃米尔】')

  && !/检查|测试|护栏|验收|REVERT|实机|推送|出包|版本戳/.test(f.recent.split('items: [')[1] || ''));
// D 交付物与版本
ck('D1 654 两项登记进 catalog 且实机断言在位',
  ['check-654-dungeon-random-and-notice.js', 'test-654-dungeon-elite-boss-random-live.js']
    .every(x => has(f.catalog, `"${x}"`))
  && has(f.live, "ck('01 6 个副本") && has(f.live, "ck('06 691 公告删除旧副本条目"));
const htmlVer = (f.html.match(/20260915-(\d+)/) || [])[1] || '';
const pkgVer = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || '';
ck('D2 版本戳两处互校且不低于 654 轮基线 730',
  !!htmlVer && htmlVer === pkgVer && Number(htmlVer) >= 730, { htmlVer, pkgVer });

const EXPECT = { noRandomSource: ['A1'], noBossGroupFix: ['A2'], noKasimEliteGroup: ['A2'],
  noBadgeDate: ['B1'], noNewNoticeContent: ['C2'], noRulesCleared: ['C1'],
  noCatalogRegistration: ['D1'], noLiveAssert: ['D1'], noVersionSync: ['D2'] };
console.log(`654 副本随机 / 公告清理护栏  ${pass} / ${pass + red.length}`);
if (REVERT) {
  const want = EXPECT[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
