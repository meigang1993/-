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
    'const latest = { iso: "2026-12-11", label: "2026年12月11日", badge: "2026.12.11" };',
    'const latest = { iso: "2026-11-23", label: "2026年11月23日", badge: "2026.11.23" };'],
  section: [RECENT,
    'window.UpdateNoticeRecent = [{ title: "2026年12月11日 · 今日更新", items: [',
    'window.UpdateNoticeRecent = [{ title: "2026年11月23日 · 今日更新", items: ['],
  oldappend: [RECENT, "11 项英雄级真实战斗断言。",
    "11 项英雄级真实战斗断言。；【344 修复】新内容误写进旧日期条目。"],
  newdate: [RECENT, 'title: "2026年12月11日 · 今日更新"',
    'title: "2026年11月23日 · 今日更新"'],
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
const recentLines = recent.trimEnd().split(/\r?\n/);
const oldSection = recentLines.slice(6).join("\n");
const firstH3 = (html.match(/<h3>([^<]*)<\/h3>/) || [])[1] || "";
const secondH3 = (html.match(/<h3>[^<]*<\/h3>[\s\S]*?<h3>([^<]*)<\/h3>/) || [])[1] || "";

check("A1", "按钮徽标 / 页脚元信息统一为 2026-12-11（latest() = 2026.12.11）",
  /iso: "2026-12-11", label: "2026年12月11日", badge: "2026\.12\.11"/.test(notice)
  && U?.latest?.() === "2026.12.11"
  && U?.latestDate?.().iso === "2026-12-11",
  { badge: U?.latest?.(), iso: U?.latestDate?.().iso });
check("A2", "公告面板页脚 datetime 与「更新至」均为新日期",
  html.includes('datetime="2026-12-11"') && html.includes("更新至2026年12月11日")
  && !html.includes("更新至2026年12月7日") && !html.includes("更新至2026年12月3日")
  && !html.includes("更新至2026年11月23日"),
  { has: html.match(/<time[^>]*>[^<]*<\/time>/)?.[0] || "" });
check("A3", "页面第一期为 12月11日 新条目，第二期仍是 12月7日 原条目（旧期未被顶替/改写）",
  firstH3 === "2026年12月11日 · 今日更新"
  && secondH3 === "2026年12月7日 · 今日更新",
  { firstH3, secondH3 });
check("A4", "12月11日 新条目写进三个新角色，12月7日 罗曼条目与 12月3日 原条目均零改动",
  !!newest && newest.title === "2026年12月11日 · 今日更新"
  && newest.items.length >= 6
  && ["鬼舞辻无零", "合成少女", "伊万迪", "尸鬼术血刺", "六体女尸", "文武决斗", "文武双全"]
    .every(k => newest.items.join("").includes(k))
  && !!second && second.title === "2026年12月7日 · 今日更新"
  && second.items.join("").includes("新增可玩角色【罗曼】")
  && ["血之狂暴", "饮欲而战", "准备杀戮", "夏娃重刃", "120", "战斗之勇", "时停"]
    .every(k => second.items.join("").includes(k))
  && !!third && third.title === "2026年12月3日 · 今日更新"
  && third.items[0].includes("新增副本【天日国鹰7研究所】")
  && third.items.join("").includes("废墟沙城")
  && ["渴血杀戮", "女王之尾", "神速之翼", "机械牛头王"]
    .every(k => third.items.join("").includes(k)),
  { title: newest?.title, n: newest?.items?.length, second: second?.title, third: third?.title });
check("A5", "11 个历史日期条目全部保留、顺序不变",
  OLD_TITLES.every(t => recent.includes(`title: "${t}"`))
  && OLD_TITLES.every((t, i) =>
    recent.indexOf(`title: "${t}"`) < recent.indexOf(
      `title: "${OLD_TITLES[i + 1] || t}"`) + (i === OLD_TITLES.length - 1 ? 1 : 0)),
  OLD_TITLES.filter(t => !recent.includes(`title: "${t}"`)));
check("A6", "历史条目区零改动：仍含【343 修复】、不含 344/345 尾注与新副本文案",
  recentLines.length === 149
  && recentLines[8].includes("【343 修复】")
  && !oldSection.includes("【344 修复】")
  && !oldSection.includes("【345 复查】")
  && !oldSection.includes("新增副本【天日国鹰7研究所】")
  && recent.includes("343 修复在英雄级真实战斗里同样正确"),
  { lines: recentLines.length, line9_343: recentLines[8]?.includes("【343 修复】") });
check("A7", "公告 recent 仍 149 行、未超 189 行硬约束（既有护栏无需改动）",
  recentLines.length === 149 && recentLines.length <= 189,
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
check("A10", "文件头旧日期范围注释与全部旧日期字样保持原样",
  recent.includes("当前为 2026年10月14日 ~ 11月23日十一期")
  && recent.includes("历史条目与日期只增不改")
  && notice.includes("新内容另起新日期条目、旧期不改"),
  null);
check("A11", "新条目日期与 latest 元信息一致（均 2026-12-11 / 2026年12月11日）",
  recent.includes('title: "2026年12月11日 · 今日更新"')
  && notice.includes('iso: "2026-12-11"') && firstH3.includes("2026年12月11日"),
  { firstH3 });
const hall = fs.existsSync(path.join(ROOT, HALL)) ? raw(HALL) : "";
check("A12", "发布产物 hall bundle 已含 12月11日 新条目与三个新角色（构建同源）",
  hall.includes("2026年12月11日") && hall.includes("鬼舞辻无零")
  && hall.includes("合成少女") && hall.includes("伊万迪")
  && hall.includes("2026.12.11") && hall.includes("新增可玩角色【罗曼】"),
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
