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
    'window.UpdateNoticeRecent = [{ title: "2026年12月22日 · 今日更新", items: [',
    'window.UpdateNoticeRecent = [{ title: "2026年12月11日 · 今日更新", items: ['],
  noRoles: [RECENT, "628 四项复查", "628X 四项复查"],
  noDateMeta: [NOTICE,
    'iso: "2026-12-22", label: "2026年12月22日", badge: "2026.12.22"',
    'iso: "2026-12-11", label: "2026年12月11日", badge: "2026.12.11"'],
  noOldSection: [RECENT, "按惯例本轮不推送、不出包。",
    '按惯例本轮不推送、不出包。", "【450 历史条目】'],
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

check("B1", "公告首期内嵌 2026年12月22日 最新条目、历史期清空且仍 6 行",
  /window\.UpdateNoticeRecent = \[\[?\{ title: "2026年12月22日 · 今日更新", items: \[/.test(recent)
  && recent.split("\n").length === 6, { lines });
check("B2", "628 四项复查关键词都写进最新条目，不塞进历史条目",
  ["628 四项复查", "手动响应牌", "削命毒花", "魔刀阿波罗", "只保留本条最新内容"]
    .every(k => firstText.includes(k)), { firstLen: firstText.length });
check("B3", "628 清理：全部历史日期条目与历史更新说明零残留",
  !recent.includes('title: "2026年12月7日 · 今日更新"')
  && !recent.includes("新增可玩角色【罗曼】")
  && !recent.includes('title: "2026年12月3日 · 今日更新"')
  && !recent.includes("新增副本【天日国鹰7研究所】")
  && !recent.includes("【343 修复】") && !recent.includes("【450 历史条目】"), null);
check("B4", "单一日期元信息 2026-12-22 / 2026.12.22，大厅徽标仍走 latest()",
  /iso: "2026-12-22", label: "2026年12月22日", badge: "2026\.12\.22"/.test(notice)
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
check("B8", "日期口径同步到 346 护栏与公告元信息（628 清理形态）",
  raw("tools/check-346-notice.js").includes("2026年12月22日")
  && raw(NOTICE).includes('iso: "2026-12-22"')
  && raw("tools/qa-test-catalog.js").includes("check-461-notice-date.js"), null);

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
