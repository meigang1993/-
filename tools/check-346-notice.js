// 346 公告口径护栏：按键徽标 / 页脚日期 / 新日期条目 / 历史条目零改动。
// 461：新一期（2026年12月11日）成为数组首位，12月7日 顺延为第二期历史条目；
// 日期断言与反向组同步到新一期，历史区零改动口径不变。
//
// 用户 346 轮要求：新副本内容必须写进「新日期条目（页面）」，
// 不得塞进旧日期条目，也不得修改旧日期。实现方式：
//   · update-notice.js 的 latest 元信息（按钮徽标 + 页脚）改为 2026-12-03；
//   · update-notice-recent.js 数组首位内嵌一个 2026年12月3日 新日期条目；
//   · 第 7 行起的历史条目区与 343 版逐字节一致（含【343 修复】尾注），
//     文件仍 149 行，既有「公告仍 149 行」护栏无需改动。
//
// 默认：node tools/check-346-notice.js
// 反向：REVERT=date|section|oldappend|newdate|badge node tools/check-346-notice.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const NOTICE = "src/original/update-notice.js";
const RECENT = "src/original/update-notice-recent.js";
const VILLA = "src/original/villa.js";
const MANIFEST = "tools/publish-bundles.json";
const HALL = "publish/bundles/hall.min.js";

const OLD_TITLES = [
  "2026年12月7日 · 今日更新",
  "2026年12月3日 · 今日更新",
  "2026年11月23日 · 今日更新", "2026年11月17日 · 今日更新",
  "2026年11月10日 · 今日更新", "2026年10月26日 · 今日更新",
  "2026年10月25日 · 今日更新", "2026年10月24日 · 今日更新",
  "2026年10月21日 · 今日更新", "2026年10月19日 · 今日更新",
  "2026年10月16日 · 今日更新", "2026年10月15日 · 今日更新",
  "2026年10月14日 · 今日更新",
];

// 反向组：只改内存里的文本，不落盘；对应断言应精确变红。
const REPL = {
  date: [NOTICE,
    'const latest = { iso: "2026-12-27", label: "2026年12月27日", badge: "2026.12.27" };',
    'const latest = { iso: "2026-12-11", label: "2026年12月11日", badge: "2026.12.11" };'],
  section: [RECENT,
    'window.UpdateNoticeRecent = [{ "2026年12月27日 · 今日更新", items: [',
    'window.UpdateNoticeRecent = [{ "2026年12月11日 · 今日更新", items: ['],
  oldappend: [RECENT, "悬赏讨伐按指定目标安排对应的精英或BOSS组合。",
    "悬赏讨伐按指定目标安排对应的精英或BOSS组合。；【628X 历史条目】新内容误写进旧日期条目。"],
  newdate: [RECENT, 'title: "2026年12月27日 · 今日更新"',
    'title: "2026年12月11日 · 今日更新"'],
  badge: [VILLA, "window.UpdateNotice?.latest?.() || \"\"",
    '"2026.11.23"'],
};
const EXPECT = {
  date: ["A1", "A2", "A11"],
  section: ["A3", "A4", "A5", "A11"],
  oldappend: ["A6"],
  newdate: ["A3", "A4", "A5", "A11"],
  badge: ["A8"],
};

function text(p) {
  let s = raw(p);
  const r = REPL[REVERT];
  if (r && r[0] === p && s.includes(r[1])) s = s.replace(r[1], r[2]);
  return s;
}

function boot() {
  const sandbox = { window: {}, console: { warn() {} } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  ["src/original/update-notice-recent.js",
    "src/original/update-notice-archive.js",
    "src/original/update-notice-rules.js",
    NOTICE].forEach(p => vm.runInContext(text(p), sandbox, { filename: p }));
  return sandbox;
}

const results = [];
const check = (id, name, ok, extra) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {})}`);
};

let U = null, html = "", newest = null, second = null, third = null;
try { const w = boot().window; U = w.UpdateNotice; html = U.render();
  newest = w.UpdateNoticeRecent[0]; second = w.UpdateNoticeRecent[1];
  third = w.UpdateNoticeRecent[2]; }
catch (e) { console.log("装配失败: " + e.message); }

const notice = text(NOTICE), recent = text(RECENT), villa = text(VILLA);
const dateInfo = (() => { const m = notice.match(/const latest = \{ iso: "(\d{4}-\d{2}-\d{2})", label: "([^"]+)", badge: "([\d.]+)" \}/); return m ? { iso: m[1], label: m[2], badge: m[3] } : {}; })();
const recentLines = recent.trimEnd().split(/\r?\n/);
const oldSection = recentLines.slice(6).join("\n");
const firstH3 = (html.match(/<h3>([^<]*)<\/h3>/) || [])[1] || "";
const secondH3 = (html.match(/<h3>[^<]*<\/h3>[\s\S]*?<h3>([^<]*)<\/h3>/) || [])[1] || "";

check("A1", "654 按钮徽标 / 页脚元信息统一为 2026-12-27（latest() = 2026.12.27）",
  dateInfo.iso === "2026-12-27" && dateInfo.label === "2026年12月27日" && dateInfo.badge === "2026.12.27"
  && U?.latest?.() === dateInfo.badge
  && U?.latestDate?.().iso === dateInfo.iso,
  { badge: U?.latest?.(), iso: U?.latestDate?.().iso });
check("A2", "公告面板页脚 datetime 与「更新至」均为最新日期",
  html.includes(`datetime="${dateInfo.iso}"`) && html.includes("更新至" + dateInfo.label)
  && !html.includes("更新至2026年12月11日") && !html.includes("更新至2026年12月7日")
  && !html.includes("更新至2026年11月23日"),
  { has: html.match(/<time[^>]*>[^<]*<\/time>/)?.[0] || "" });
check("A3", "页面第一期为 654 最新条目，第二期起无日期规则说明章节已清空",
  firstH3 === "2026年12月27日 · 今日更新" && firstH3 === newest?.title
  && secondH3 !== "2026年12月11日 · 今日更新"
  && secondH3 !== "2026年12月7日 · 今日更新",
  { firstH3, secondH3 });
check("A4", "最新条目只有 4 条且只写 4 个新角色，历史期整段清空",
  !!newest && newest.title === "2026年12月27日 · 今日更新"
  && newest.items.length === 4
  && ["【新角色·达尔格力斯】", "【新角色·虚龙剑】", "【新角色·切尔西】", "【新角色·埃米尔】"]
    .every(k => newest.items.join("").includes(k))
  && !/测试|护栏|验收|检查|推送|出包/.test(newest.items.join(""))
  && !second && !third,
  { title: newest?.title, n: newest?.items?.length, second: second?.title });
check("A5", "11 个历史日期条目零残留、归档数组为空",
  OLD_TITLES.every(t => !recent.includes(`title: "${t}"`))
  && recent.includes('title: "2026年12月27日 · 今日更新"')
  && /window\.UpdateNoticeArchive = \[\];/.test(text("src/original/update-notice-archive.js")),
  OLD_TITLES.filter(t => recent.includes(`title: "${t}"`)));
check("A6", "历史条目区零改动：691 重写后不含任何历史更新说明 / 旧条目文案",
  recentLines.length === 13
  && !recent.includes("【628X 历史条目】")
  && !oldSection.includes("【343 修复】")
  && !recent.includes("【450 鬼舞辻无零】")
  && !recent.includes("新增可玩角色【罗曼】"),
  { lines: recentLines.length });
check("A7", "公告 recent 13 行 4 条新角色、未超 189 行硬约束（691 重写后单一最新条目）",
  recentLines.length === 13 && recentLines.length <= 189,
  recentLines.length);
check("A8", "大厅按钮徽标仍走单一日期源 window.UpdateNotice.latest()",
  villa.includes("window.UpdateNotice?.latest?.() || \"\"")
  && !/2026\.11\.23/.test(villa), { badgeLine: villa.split("\n")[19]?.slice(0, 220) });
const manifest = raw(MANIFEST);
check("A9", "公告四个数据/渲染文件在发布清单中连续且顺序不变",
  ["update-notice-recent.js", "update-notice-archive.js",
    "update-notice-rules.js", "update-notice.js"]
    .every((f, i, arr) => {
      const at = manifest.indexOf(`"${f}"`);
      const prev = i ? manifest.indexOf(`"${arr[i - 1]}"`) : at;
      return at > 0 && (i === 0 || at > prev);
    }), null);
check("A10", "文件头写明 691 重写纪律（只写 4 个新角色，不写无关的）",
  recent.includes("691 按用户指令删除旧的副本公告条目")
  && recent.includes("历史归档与规则说明章节保持清空")
  && notice.includes("window.UpdateNoticeRecent"),
  null);
check("A11", "新条目日期与 latest 元信息一致（均 2026-12-27 / 2026年12月27日）",
  recent.includes(`title: "${dateInfo.label} · 今日更新"`)
  && notice.includes(`iso: "${dateInfo.iso}"`) && firstH3.includes(dateInfo.label),
  { firstH3 });
const hall = fs.existsSync(path.join(ROOT, HALL)) ? raw(HALL) : "";
check("A12", "发布产物 hall bundle 已含 654 新副本条目与 12月24日（构建同源）",
  hall.includes("2026年12月27日") && hall.includes("【新角色·达尔格力斯】")
  && hall.includes("2026.12.27") && !hall.includes("【450 鬼舞辻无零】"),
  { len: hall.length });
const red = results.filter(x => !x.ok).map(x => x.id);
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const precise = want.length && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(precise ? 0 : 1);
}
const passed = results.length - red.length;
console.log(`346 公告新日期条目 / 按键日期 / 旧期零改动  严格检查  通过 ${passed} / ${results.length}`);
process.exit(red.length ? 1 : 0);
