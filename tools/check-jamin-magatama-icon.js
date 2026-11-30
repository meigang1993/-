// 【离子导弹】蓄力技图标 / 点击文案 · 321 独立严格检查
// 用户看图指出两处：①技能详情面板里离子导弹仍是 ⚔️ 主动技图标（应为勾玉）；
// ②技能描述末尾「玩家侧点击勾玉图标发动」文案应删除。
// 静态断言 S 组 + vm 真实装配 UICommonSkillModel / UICommonSkillView /
// TenriJaminChargeIcon 跑按钮 HTML（V 组）+ 5 组 REVERT 精准打红。
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const REPL = {
  iconBack: ["src/original/data-tenri-institute-enemies.js",
    'name: "离子导弹", type: "active", icon: "勾玉"',
    'name: "离子导弹", type: "active", icon: "⚔️"'],
  copyBack: ["src/original/data-tenri-institute-enemies.js",
    "发动后蓄力点清零。",
    "发动后蓄力点清零。敌方满点自动发动，玩家侧点击勾玉图标发动。"],
  viewBack: ["src/original/ui-common-skill-view.js",
    "const iconHtml = magatama || esc(skillIcon(skill));",
    "const iconHtml = esc(skillIcon(skill));"],
  moduleBack: ["src/original/ui-common-skill-view.js",
    "window.TenriJaminChargeIcon?.svg?.()",
    "null"],
  cssBack: ["publish/battle-cards.css",
    ".skill .jamin-magatama { width: 20px; height: 20px; display: block; }",
    ""],
};
const EXPECT = {
  // viewBack 把渲染改回 esc 文本：静态契约 S7 与 vm 输出 V1 都该红。
  iconBack: ["S", "V"], copyBack: ["S"], viewBack: ["S", "V"],
  moduleBack: ["S", "V"], cssBack: ["S"],
};

// REVERT：在内存里替换单个锚点，不落盘；其余文件保持原样。
function text(p) {
  let s = raw(p);
  if (REVERT && REPL[REVERT] && REPL[REVERT][0] === p) {
    const [, from, to] = REPL[REVERT];
    if (!s.includes(from)) throw new Error(`REVERT 锚点未命中 ${p}: ${from}`);
    s = s.replace(from, to);
  }
  return s;
}

const results = [];
const check = (g, n, ok, detail) => results.push({ g, n, ok: !!ok, d: detail });

const data = text("src/original/data-tenri-institute-enemies.js");
const view = text("src/original/ui-common-skill-view.js");
const model = text("src/original/ui-common-skill-model.js");
const css = text("publish/battle-cards.css");
const d05 = text("docs/05-怪物与怪物技能与饰品.txt");
const d12 = text("docs/12-新副本素材-废墟沙城.txt");
const en = text("docs/original/game-settings.md");
const notice = text("src/original/update-notice-recent.js");
const charge = raw("src/original/tenri-jamin-charge-icon.js");
const agents = raw(".ohmyagent/AGENTS.md");
const diary = raw("docs/开发日记.md");

// ---------- S 静态 ----------
check("S", "S1 数据表离子导弹 icon 为「勾玉」，该行不再有 ⚔️",
  /name: "离子导弹", type: "active", icon: "勾玉"/.test(data)
  && !/name: "离子导弹"[^\n]*icon: "⚔️"/.test(data));
check("S", "S2 技能描述删除点击勾玉指引（数据表）",
  !/点击勾玉|玩家侧点击/.test(data));
// 322：按「离子导弹」那一行断言，避免误伤同文件里其它技能的「自动发动」字样。
const missileLine = (p, key = "离子导弹") =>
  (p.split("\n").find(l => l.includes(key)) || "");
check("S", "S3 删文案未误删机制口径、且描述里不写触发方式",
  /蓄力技 0\/4/.test(missileLine(data, 'name: "离子导弹"'))
  && /发动后蓄力点清零。/.test(missileLine(data, 'name: "离子导弹"'))
  && !/自动发动|点击勾玉|玩家侧点击/.test(missileLine(data, 'name: "离子导弹"')));
check("S", "S4 docs/05 与 docs/12 离子导弹行同步（无触发方式字面）",
  /发动后蓄力点清零。/.test(missileLine(d05))
  && /发动后蓄力点清零。/.test(missileLine(d12))
  && !/自动发动|点击勾玉|玩家侧点击/.test(missileLine(d05))
  && !/自动发动|点击勾玉|玩家侧点击/.test(missileLine(d12))
  && /未满置灰、满 4 点亮/.test(d05) && /未满置灰、满 4 点亮/.test(d12));
check("S", "S5 英文副本删 clicks/clickable，保留徽章状态口径",
  !/clicks the magatama|clickable at 4|fires automatically/.test(en)
  && /The magatama \(勾玉\) skill icon shows N\/4, dimmed below 4 and lit at 4/.test(en));
check("S", "S6 公告仍 149 行、含 321 微调说明、不残留点击勾玉字面",
  notice.trimEnd().split("\n").length === 149
  && notice.includes("321 微调") && !/点击勾玉/.test(notice));
check("S", "S7 skillName 有勾玉 SVG 分支：可选链取 svg、不 esc、span 带类名",
  /icon === "勾玉"/.test(view)
  && /window\.TenriJaminChargeIcon\?\.svg\?\.\(\)/.test(view)
  && /const iconHtml = magatama \|\| esc\(skillIcon\(skill\)\);/.test(view)
  && /<span\$\{iconSpan\}>\$\{iconHtml\}<\/span>/.test(view)
  && !/<span>\$\{esc\(skillIcon\(skill\)\)\}<\/span>/.test(view));
check("S", "S8 技能按钮内勾玉 SVG 有尺寸/孔色/未满置灰样式（323 头像旁样式已删）",
  /\.skill-magatama \{ display: inline-flex/.test(css)
  && /\.skill \.jamin-magatama \{ width: 20px; height: 20px; display: block; \}/.test(css)
  && /\.jamin-magatama-hole \{ fill: #1a202c; \}/.test(css)
  && /\.skill\.active \.jamin-magatama-hole \{ fill: #2a1020; \}/.test(css)
  && /\.skill\.dim:not\(\.disabled\) \.jamin-magatama/.test(css));
check("S", "S9 skillIcon 仍是纯文本（title/摘要不被 SVG 破坏）",
  /const skillIcon = skill =>/.test(model)
  && /skill\?\.card\?\.icon \|\| skill\?\.icon \|\|/.test(model)
  && !/svg/.test(model.slice(model.indexOf("const skillIcon"), model.indexOf("function parseSkill"))));
check("S", "S10 勾玉 SVG 单一真相源 TenriJaminChargeIcon：只导出 svg/MAX/PATH，无 badge（323）",
  /window\.TenriJaminChargeIcon = \(\(\) =>/.test(charge)
  && /function svg\(\)/.test(charge) && /jamin-magatama/.test(charge)
  && /return \{ MAX, PATH, svg \};/.test(charge)
  && !/function badge|data-jamin-charge-fire/.test(charge));
check("S", "S11 AGENTS 写入 321 图标易错点、开发日记口径不含点击勾玉字面",
  agents.includes("321 技能图标易错点") && agents.includes("322 表现层易错点")
  && !/点击勾玉|玩家点击勾玉/.test(diary));

// ---------- V vm 真实装配 ----------
{
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(model, sandbox, { filename: "ui-common-skill-model.js" });
  vm.runInContext(charge, sandbox, { filename: "tenri-jamin-charge-icon.js" });
  vm.runInContext(view, sandbox, { filename: "ui-common-skill-view.js" });
  const M = sandbox.window.UICommonSkillModel();
  const esc = s => String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const V = sandbox.window.UICommonSkillView(
    { esc, classToken: t => t || "passive" }, M);

  // icon 从数据表解析，REVERT=iconBack 时 V 组也能跟着打红。
  const icon = (data.match(/name: "离子导弹", type: "active", icon: "([^"]+)"/) || [])[1];
  const missile = { name: "离子导弹", type: "active", icon,
    text: "蓄力技 0/4，发动后蓄力点清零。" };
  const ordinary = { name: "潜能爆发", type: "active", icon: "⚔️", text: "出牌阶段限一次。" };
  const st = { reason: "测试" };
  const btn = s => V.skillName(s, 0, false, false, true, false, st, null);

  const html = btn(missile);
  check("V", "V1 离子导弹技能按钮渲染勾玉 SVG，且不出现 ⚔️",
    html.includes('<svg class="jamin-magatama"')
    && html.includes('class="skill-magatama"')
    && !html.includes("⚔️"), `icon=${icon}`);
  check("V", "V2 普通主动技仍渲染 ⚔️，不受影响",
    btn(ordinary).includes("⚔️") && !btn(ordinary).includes("jamin-magatama"));
  check("V", "V3 skillIcon 对勾玉返回纯文本「勾玉」，供 title/摘要使用",
    M.skillIcon(missile) === "勾玉" && !String(M.skillIcon(missile)).includes("<svg"));
  check("V", "V4 勾玉模块缺失时退回文字「勾玉」，绝不退回 ⚔️",
    (() => {
      const saved = sandbox.window.TenriJaminChargeIcon;
      delete sandbox.window.TenriJaminChargeIcon;
      const out = btn(missile);
      sandbox.window.TenriJaminChargeIcon = saved;
      return out.includes("勾玉") && !out.includes("⚔️") && !out.includes("<svg");
    })());
  check("V", "V5 角色摘要/悬停文本里仍是「勾玉 离子导弹」可读文本",
    V.skillSummary({ skills: [missile] }).includes("勾玉 离子导弹"));
}

const failed = results.filter(r => !r.ok);
const flat = results.reduce((m, r) => (m[r.g] = (m[r.g] || 0) + 1, m), {});
console.log(`离子导弹勾玉图标 · 321 严格检查  通过 ${results.length - failed.length} / ${results.length}（${Object.keys(flat).length} 组）`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + r.d : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own > 0 && other === 0 ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own > 0 && other === 0 ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
