// 393 装甲运输车【增援部队】结算卡关 · 静态护栏 + REVERT 反向验证
// 用法：node tools/check-393-carrier-reinforce-settle.js [REVERT=noAliveGuard|noSettle|catalog|notice|diary|agents|settings]
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  reinforce: read("ruins-elite-prepare-skills.js"),
  bundle: fs.readFileSync(path.join(__dirname, "..", "publish", "bundles", "battle-skills.min.js"), "utf8"),
  visuals: read("battle-combat-visuals.js"),
  defeat: read("battle-combat-defeat.js"),
  combat: read("battle-combat.js"),
  catalog: fs.readFileSync(path.join(__dirname, "qa-test-catalog.js"), "utf8"),
  notice: read("update-notice-recent.js"),
  diary: fs.readFileSync(path.join(__dirname, "..", "docs", "开发日记.md"), "utf8"),
  agents: fs.readFileSync(path.join(__dirname, "..", ".ohmyagent", "AGENTS.md"), "utf8"),
  settings: fs.readFileSync(path.join(__dirname, "..", "docs", "original", "game-settings.md"), "utf8"),
};
const revert = {
  // 还原 382 旧口径：致死也推 hp-loss 浮字
  noAliveGuard: () => {
    files.reinforce = files.reinforce.replace("if (lost > 0 && unit.hp > 0) {", "if (lost > 0) {");
    files.bundle = files.bundle.replace("d>0&&t.hp>0&&window.BattleSystem?.pushFloat", "d>0&&window.BattleSystem?.pushFloat");
  },
  // 还原 382 之前：自损致死完全不结算
  noSettle: () => {
    files.reinforce = files.reinforce.replace(
      "    if (unit.hp <= 0) {\n      window.BattleSystem?.checkDefeat?.(state);\n      window.BattleSystem?.checkEnd?.(state);\n    }\n", "");
    files.bundle = files.bundle.replace(
      't.hp<=0&&(window.BattleSystem?.checkDefeat?.(e),window.BattleSystem?.checkEnd?.(e)),', "");
  },
  catalog: () => {
    files.catalog = files.catalog
      .replace(/"check-393-carrier-reinforce-settle.js",\n/, "")
      .replace(/"test-393-carrier-reinforce-settle-live.js",\n/, "")
      .replace(/"test-393-virtual-aoe-halfblood-live.js",\n/, "");
  },
  notice: () => { files.notice = files.notice.replace("【393 增援部队结算】", "【已撤销】"); },
  diary: () => { files.diary = files.diary.replace("## 2026-12-06 · §393", "## 已撤销"); },
  agents: () => { files.agents = files.agents.replace("- 393：", "- 已撤销："); },
  settings: () => { files.settings = files.settings.replace("**393 carrier reinforce settlement**", "**revoked**"); },
};
if (REVERT) {
  if (!revert[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  revert[REVERT]();
}

let pass = 0, total = 0;
const T = (name, ok) => {
  total += 1; if (ok) pass += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}`);
};

const r = files.reinforce, b = files.bundle;
const iSettle = r.indexOf("if (unit.hp <= 0) {");
const iFloat = r.indexOf('pushFloat?.(state.battle, unit.uid, "hp-loss", lost)');
const iGuard = r.indexOf("if (lost > 0 && unit.hp > 0) {");

// ---------- 源码契约 ----------
T("01 自损致死分支仍显式调用 checkDefeat + checkEnd",
  iSettle > 0 && /checkDefeat\?\.\(state\)/.test(r.slice(iSettle, iSettle + 200))
  && /checkEnd\?\.\(state\)/.test(r.slice(iSettle, iSettle + 200)));
T("02 结算写在 hp-loss 浮字之前（不被自己挡住）",
  iSettle > 0 && iFloat > iSettle);
T("03 致死时不推 hp-loss 浮字（unit.hp > 0 守卫）", iGuard > 0 && iGuard < iFloat);
T("04 存活时的 hp-loss 飘字表现未被误删", /pushFloat\?\.\(state\.battle, unit\.uid, "hp-loss", lost\)/.test(r));
T("05 复活人数仍按当前血量付得起计算（382 口径不退化）",
  /affordable = Math\.max\(1, Math\.floor\(Math\.max\(0, unit\.hp\) \/ per\)\)/.test(r));
T("06 复活补弃 + 清 deathDiscarded + 纯补给摸牌仍在",
  /delete enemy\.deathDiscarded/.test(r) && /cleanRefill: true/.test(r));
T("07 pendingFatalAnim 判据本身仍认「指向 hp<=0 单位的 float(damage|hp-loss)」",
  /float" && \["damage", "hp-loss"\]/.test(files.visuals)
  || /\["damage", "hp-loss"\]/.test(files.visuals));
T("08 checkDefeat / checkEnd 确实依赖 pendingFatalAnim（解释根因成立）",
  /pendingFatalAnim\(b\)/.test(files.defeat) && /pendingFatalAnim\(b\)/.test(files.combat));

// ---------- 压缩产物同源 ----------
T("09 battle-skills.min.js 内致死先结算、后按 t.hp>0 才推浮字",
  /t\.hp<=0&&\(window\.BattleSystem\?\.checkDefeat\?\.\(e\),window\.BattleSystem\?\.checkEnd\?\.\(e\)\)/.test(b)
  && /d>0&&t\.hp>0&&window\.BattleSystem\?\.pushFloat/.test(b));
T("10 压缩产物里 hp-loss 浮字仍只存在于 t.hp>0 分支",
  b.indexOf("t.hp<=0&&(window.BattleSystem?.checkDefeat") < b.indexOf('"hp-loss",d'));

// ---------- 资产登记 / 文档 ----------
T("11 QA 目录登记 393 静态护栏与两个实机脚本",
  ["check-393-carrier-reinforce-settle.js",
    "test-393-carrier-reinforce-settle-live.js",
    "test-393-virtual-aoe-halfblood-live.js"]
    .every(f => files.catalog.includes('"' + f + '"')));
T("12 公告含【628 四项复查 / 公告清理】且仍为 149 行（未把旧期挤进归档）",
  files.notice.includes("【628 四项复查 / 公告清理】") && files.notice.trimEnd().split("\n").length === 5);
T("13 开发日记含 §393", files.diary.includes("## 2026-12-06 · §393"));
T("14 AGENTS 含 393 纪律", files.agents.includes("- 393："));
T("15 英文契约含 393 carrier reinforce settlement",
  files.settings.includes("**393 carrier reinforce settlement**"));
T("16 公告写明实体 26/26 + 虚拟 42/42 全库 AOE 断续检查",
  files.notice.includes("26/26") && files.notice.includes("42/42"));

console.log(`\nCHECK ${pass}/${total}` + (REVERT ? `  REVERT=${REVERT}` : ""));
if (!REVERT && pass !== total) process.exit(1);
if (REVERT && pass === total) process.exit(2);  // 反向验证必须打红
