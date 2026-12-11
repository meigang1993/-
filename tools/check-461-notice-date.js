// 461 护栏：公告新日期条目 + 三个新角色 + 删除昨天上传立绘（删除资源算断言）。
// 默认 node tools/check-461-notice-date.js；REVERT=<组> 内存注入反证，不落盘。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const RECENT = "src/original/update-notice-recent.js";
const NOTICE = "src/original/update-notice.js";
const VILLA = "src/original/villa.js";
const LIST = "tools/deleted-arts-461.json";
const M457 = "tools/replaced-arts-457.json";
const UP = "伊万迪.png";
const OLD_WEBP = "publish/assets/images/succubus-minister-portrait.5f2ba968.webp";

// 反向组：只改内存文本，不落盘；对应断言应精确变红。
const REPL = {
  noNewSection: [RECENT,
    'window.UpdateNoticeRecent = [{ title: "2026年12月11日 · 今日更新", items: [',
    'window.UpdateNoticeRecent = [{ title: "2026年12月7日 · 今日更新", items: ['],
  noRoles: [RECENT, "鬼舞辻无零", "某角色名"],
  noDateMeta: [NOTICE,
    'iso: "2026-12-11", label: "2026年12月11日", badge: "2026.12.11"',
    'iso: "2026-12-07", label: "2026年12月7日", badge: "2026.12.07"'],
  noOldSection: [RECENT, 'title: "2026年12月7日 · 今日更新"',
    'title: "2026年12月6日 · 今日更新"'],
  noDeleteWhite: [LIST, ' "delete": [\n  "伊万迪.png",', ' "delete": [\n  "伊万迪X.png",'],
  noDeleteLocal: [M457, '"伊万迪.png",', '"伊万迪X.png",'],
};
const EXPECT = {
  noNewSection: ["B1"], noRoles: ["B2"], noDateMeta: ["B4"],
  noOldSection: ["B3"], noDeleteWhite: ["B6"], noDeleteLocal: ["B5", "B7"],
};
function text(p) {
  let s = raw(p); const r = REPL[REVERT];
  if (r && r[0] === p && s.includes(r[1])) s = s.split(r[1]).join(r[2]);
  return s;
}
const results = [];
const check = (id, name, ok, extra) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {})}`);
};
const recent = text(RECENT), notice = text(NOTICE), villa = text(VILLA);
const L = JSON.parse(text(LIST)), M = JSON.parse(text(M457));
// 以「12月7日 条目起点」截首期；noOldSection 注入找不到时退化为全文（仍含角色名）。
const sep = recent.indexOf('] }, { title: "2026年12月7日');
const firstText = sep < 0 ? recent : recent.slice(0, sep);
const lines = recent.split("\n").length;

check("B1", "公告首期内嵌 2026年12月11日 新日期条目，12月3日 旧期顺延且仍 150 行",
  /window\.UpdateNoticeRecent = \[\{ title: "2026年12月11日 · 今日更新", items: \[/.test(recent)
  && recent.indexOf('title: "2026年12月11日') < recent.indexOf('title: "2026年12月3日')
  && recent.split("\n").length === 150, { lines });
check("B2", "三个新角色与各自技能都写进新条目，不塞进旧条目",
  ["鬼舞辻无零", "合成少女", "伊万迪", "尸鬼术血刺", "尸鬼术血墙", "尸鬼进化",
    "六体女尸", "群尸齐攻", "尸鬼飞袭", "文武决斗", "文武双全"]
    .every(k => firstText.includes(k)), { firstLen: firstText.length });
check("B3", "12月7日 罗曼条目与 12月3日 原条目逐字保留、历史区零改动",
  recent.includes('title: "2026年12月7日 · 今日更新"')
  && recent.includes("新增可玩角色【罗曼】")
  && recent.includes('title: "2026年12月3日 · 今日更新"')
  && recent.includes("新增副本【天日国鹰7研究所】")
  && recent.includes("【343 修复】"), null);
check("B4", "单一日期元信息 2026-12-11 / 2026.12.11，大厅徽标仍走 latest()",
  /iso: "2026-12-11", label: "2026年12月11日", badge: "2026\.12\.11"/.test(notice)
  && villa.includes("window.UpdateNotice?.latest?.() || \"\""), null);
check("B5", "昨天上传的原图本地已删除、457 清单登记、游戏内零引用",
  !fs.existsSync(path.join(ROOT, UP))
  && (M.deleted || []).includes(UP)
  && !raw("publish/index.html").includes(UP)
  && !raw(RECENT).includes(UP), null);
check("B6", "461 删除清单：DELETE 2 白名单精确、新日期与三角色登记、原图不在本地",
  L.version === "461"
  && JSON.stringify(L.delete) === JSON.stringify([UP, OLD_WEBP])
  && L.notice.new_date === "2026年12月11日 · 今日更新"
  && JSON.stringify(L.notice.roles) === JSON.stringify(["鬼舞辻无零", "合成少女", "伊万迪"])
  && !fs.existsSync(path.join(ROOT, L.delete[0])), { del: L.delete });
check("B7", "457 替换链保留：DELETE 2 精确、新 lossless WebP 在位且两处剧情源码引用",
  JSON.stringify(M.deleted) === JSON.stringify([UP, OLD_WEBP])
  && fs.existsSync(path.join(ROOT, M.newWebp.path))
  && ["extra-unlock-event-views.js", "villa-family-events.js"]
    .every(f => raw("src/original/" + f).includes(path.basename(M.newWebp.path))), null);
check("B8", "日期口径同步到 346 / 400 护栏与 400 时停实机",
  raw("tools/check-346-notice.js").includes("2026年12月11日")
  && raw("tools/check-400-roman.js").includes('iso: "2026-12-11"')
  && raw("tools/test-400-roman-timestop-guard-live.js").includes("2026.12.11"), null);

const red = results.filter(x => !x.ok).map(x => x.id);
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const precise = want.length && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  process.exit(precise ? 0 : 1);
}
console.log(`461 公告新日期 / 三新角色 / 上传原图删除  严格检查  通过 ${results.length - red.length} / ${results.length}`);
process.exit(red.length ? 1 : 0);
