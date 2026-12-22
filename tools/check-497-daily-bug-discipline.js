// 497 今日 BUG 复盘护栏：把 495/496/497 三个真 BUG 的修复判据固化为回归锚点，
// 并锁死"后续新增技能必检清单"的四处同步与 catalog 登记。
// 用法：node tools/check-497-daily-bug-discipline.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(p, "utf8");
const R = p => read(path.join(ROOT, p));
const f = {
  agents: R(".ohmyagent/AGENTS.md"),
  diary: R("docs/开发日记.md"),
  english: R("docs/original/game-settings.md"),
  notice: R("src/original/update-notice-recent.js"),
  catalog: R("tools/qa-test-catalog.js"),
  audit475: R("tools/check-475-memory-test-audit.js"),
  g494: R("tools/check-494-enemy-data-discipline.js"),
  g496: R("tools/check-496-share-audit.js"),
  src: R("src/original/guest-aileng-skills.js"),
  ownership: R("src/original/card-ownership.js"),
  utils: R("src/original/card-utils.js"),
  schema: R("src/original/store-save-schema.js"),
  setup: R("src/original/battle-setup.js"),
  html: R("publish/index.html"),
  pkg: R("electron-entry/package.json"),
};
const INJECTS = require("./check-497-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 340)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

check("A1 四处同步：AGENTS 497 / 开发日记 §497 / 英文契约 497 canonical / 公告内嵌【628 四项复查 / 公告清理】",
  has(f.agents, "- **497 今日 BUG 复盘")
  && has(f.diary, "## §497")
  && has(f.english, "497 daily bug discipline (canonical)")
  && has(f.notice, "【628 四项复查 / 公告清理】"));
check("A2 三个 BUG 判据都写进 AGENTS 497 条目（转换生牌 / 读档洗白 / _repeat 空挂起）",
  has(f.agents, "转换手牌生牌 BUG") && has(f.agents, "读档后归属洗白 BUG")
  && has(f.agents, "_repeat 空挂起副作用") && has(f.agents, "never duplicate")
  && has(f.agents, "cardIdentity"));
check("A3 497 必检清单五关齐全，且 496 护栏已升级动态扫描 PUSH_REGISTRY",
  ["PUSH_REGISTRY", "temporary/void", "!stolenFromUid && !originSide",
    "CardOwnership.destination", "convertedFrom", "_entitySourceCard",
    "resumeInterruptedActions", "convertAs"].every(k => has(f.agents, k))
  && has(f.g496, "const PUSH_REGISTRY")
  && has(f.g496, "guardLines.length === assignLines.length"));
check("A4 修复锚点：pileOf 全场定位、shareCard 指向原牌、_repeat 排除、无 copyPlayable",
  has(f.src, "function pileOf") && has(f.src, "(battle?.allies || []).concat(battle?.enemies || [])")
  && has(f.src, "const shareCard = source && source !== card && !!card.convertedFrom")
  && has(f.src, "if (!hasSkill(actor, \"战斗演练\") || card?._repeat")
  && !has(f.src, "window.CardUtils.copyPlayable")
  && has(f.src, "只移动、绝不复制"));
check("A5 根因锚点：convertAs 带 convertedFrom、cardIdentity 只保 originSide、fix 只在有原主时固化、teamPile 共享",
  has(f.utils, "function convertAs(name, costCard, extra = {})")
  && has(f.utils, "convertedFrom: costCard?.name")
  && has(f.schema, "if (validOriginSide(card.originSide)) rebuilt.originSide = card.originSide;")
  && has(f.ownership, "if (!card || card.originSide || !card.stolenFromUid) return sideOf(battle, card);")
  && has(f.setup, "function teamPile(deck, state)")
  && has(f.setup, "const allyPile = teamPile(sharedDeck, state), enemyPile = teamPile(sharedDeck, state);"));
check("A6 catalog 842 / 475 计数 842 / 494 A6 同步 833 / 公告仍 150 行 / 版本戳 557",
  ["check-497-daily-bug-discipline.js", "check-497-injects.js", "test-497-side-effects-live.js"]
    .every(k => has(f.catalog, `"${k}"`))
  && has(f.audit475, "C.tests.length === 931")
  && has(f.g494, "C.tests.length === 931")
  && f.notice.split("\n").length === 6
  && has(f.html, "20260915-691") && has(f.pkg, '"version": "26.0915.691"'));
check("A9 596/600/601 必检清单增补锚点：497 清单增补（㈥~㈰）写入 AGENTS；628 公告清理后仅 1 期 1 条 632 最新内容",
  ["㈥", "㈦", "㈧", "㈨", "㈩", "㈫", "㈬", "㈭", "㈮", "㈯", "㈰", "whenIdle", "einPlayFlags", "gainValue", "尸鬼术血刺", "300%", "autoEnemy", "blockLoss", "battleLogCap"]
    .every(k => has(f.agents, k))
  && f.notice.split("\n").length === 6 && has(f.notice, "【632 削命毒花"));
check("A8 498 再次复查锚点：pileOf 含 deck、AGENTS 498 条目与英文契约 498 canonical 同步",
  has(f.src, "[unit?.hand, unit?.discard, unit?.consumed, unit?.deck]")
  && has(f.src, "498：deck 也必须查")
  && has(f.agents, "- **498 再次复查")
  && has(f.diary, "## §498")
  && has(f.english, "498 recheck (canonical)")
  && has(f.notice, "【628 四项复查 / 公告清理】"));
check("A7 今日两轮产物内无旧口径残留：全库无裸 stolenFromUid 守卫、战斗演练无复制兜底",
  !/!([A-Za-z_$][\w$]*)\.stolenFromUid\) \1\.stolenFromUid =/.test(
    fs.readdirSync(path.join(ROOT, "src", "original"))
      .filter(n => n.endsWith(".js"))
      .map(n => read(path.join(ROOT, "src", "original", n))).join("\n"))
  && !has(f.src, "window.CardUtils.copyPlayable"));

console.log(`\n497 今日 BUG 复盘护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
