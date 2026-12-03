// 346 公告口径护栏：按键徽标 / 页脚日期 / 新日期条目 / 历史条目零改动。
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
    'const latest = { iso: "2026-12-03", label: "2026年12月3日", badge: "2026.12.03" };',
    'const latest = { iso: "2026-11-23", label: "2026年11月23日", badge: "2026.11.23" };'],
  section: [RECENT,
    'window.UpdateNoticeRecent = [{ title: "2026年12月3日 · 今日更新", items: [',
    'window.UpdateNoticeRecent = [{ title: "2026年11月23日 · 今日更新", items: ['],
  oldappend: [RECENT, "11 项英雄级真实战斗断言。\",",
    "11 项英雄级真实战斗断言。；【344 修复】新内容误写进旧日期条目。\","],
  newdate: [RECENT, 'title: "2026年12月3日 · 今日更新"',
    'title: "2026年11月23日 · 今日更新"'],
  badge: [VILLA, "window.UpdateNotice?.latest?.() || \"\"",
    '"2026.11.23"'],
};
const EXPECT = {
  date: ["A1", "A2", "A11"],
  section: ["A3", "A4", "A11"],
  oldappend: ["A6"],
  newdate: ["A3", "A4", "A11"],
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

let U = null, html = "", newest = null;
try { U = boot().window.UpdateNotice; html = U.render(); newest = boot().window.UpdateNoticeRecent[0]; }
catch (e) { console.log("装配失败: " + e.message); }

const notice = text(NOTICE), recent = text(RECENT), villa = text(VILLA);
const recentLines = recent.trimEnd().split(/\r?\n/);
const oldSection = recentLines.slice(6).join("\n");
const firstH3 = (html.match(/<h3>([^<]*)<\/h3>/) || [])[1] || "";
const secondH3 = (html.match(/<h3>[^<]*<\/h3>[\s\S]*?<h3>([^<]*)<\/h3>/) || [])[1] || "";

check("A1", "按钮徽标 / 页脚元信息统一为 2026-12-03（latest() = 2026.12.03）",
  /iso: "2026-12-03", label: "2026年12月3日", badge: "2026\.12\.03"/.test(notice)
  && U?.latest?.() === "2026.12.03"
  && U?.latestDate?.().iso === "2026-12-03",
  { badge: U?.latest?.(), iso: U?.latestDate?.().iso });
check("A2", "公告面板页脚 datetime 与「更新至」均为新日期",
  html.includes('datetime="2026-12-03"') && html.includes("更新至2026年12月3日")
  && !html.includes("更新至2026年11月23日"),
  { has: html.match(/<time[^>]*>[^<]*<\/time>/)?.[0] || "" });
check("A3", "页面第一期为新日期条目，第二期仍是旧日期（旧期未被顶替/改写）",
  firstH3 === "2026年12月3日 · 今日更新"
  && secondH3 === "2026年11月23日 · 今日更新",
  { firstH3, secondH3 });
check("A4", "新日期条目写进【天日国鹰7研究所】新副本与 344/345 修复摘要",
  !!newest && newest.title === "2026年12月3日 · 今日更新"
  && newest.items.length >= 6
  && newest.items[0].includes("新增副本【天日国鹰7研究所】")
  && newest.items.join("").includes("废墟沙城")
  && newest.items.join("").includes("夏娃重刃")
  && ["渴血杀戮", "女王之尾", "神速之翼", "机械牛头王"]
    .every(k => newest.items.join("").includes(k)),
  { title: newest?.title, n: newest?.items?.length });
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
check("A11", "新条目日期与 latest 元信息一致（均 2026-12-03 / 2026年12月3日）",
  recent.includes('title: "2026年12月3日 · 今日更新"')
  && notice.includes('iso: "2026-12-03"') && firstH3.includes("2026年12月3日"),
  { firstH3 });
const hall = fs.existsSync(path.join(ROOT, HALL)) ? raw(HALL) : "";
check("A12", "发布产物 hall bundle 已含新日期条目与新副本（构建同源）",
  hall.includes("2026年12月3日") && hall.includes("新增副本【天日国鹰7研究所】")
  && hall.includes("2026.12.03"),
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
