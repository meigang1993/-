// 496 交牌类技能同类 BUG 全库审计 / 497 后续新增技能必检
// 用户「检查所有交牌类技能有没有同类BUG」「今天修复的BUG记下来，避免后续更新技能没有补上」：
// 动态扫描（非硬编码计数）——任何新增 hand.push 写入点必须登记 PUSH_REGISTRY 并说明
// 是移动原牌还是设计内 temporary/void 焚毁副本；任何 .stolenFromUid = 赋值必须带
// !originSide 守卫；设计内生成副本必须带 temporary / void 焚毁口径。
// 这样后续新增技能/饰品漏补归属守卫时护栏会立即打红，随 catalog battle 组进 prebrowser 门禁。
// 用法：node tools/check-496-share-audit.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(p, "utf8");
const R = p => read(path.join(ROOT, p));
const SRC = path.join(ROOT, "src", "original");
const sourceNames = fs.readdirSync(SRC).filter(f => f.endsWith(".js"));
const sources = Object.fromEntries(sourceNames.map(n => [n, read(path.join(SRC, n))]));
const f = {
  agents: R(".ohmyagent/AGENTS.md"),
  diary: R("docs/开发日记.md"),
  english: R("docs/original/game-settings.md"),
  notice: R("src/original/update-notice-recent.js"),
  catalog: R("tools/qa-test-catalog.js"),
  audit475: R("tools/check-475-memory-test-audit.js"),
  g494: R("tools/check-494-enemy-data-discipline.js"),
  html: R("publish/index.html"),
  pkg: R("electron-entry/package.json"),
  sources,
};
const INJECTS = require("./check-496-injects.js");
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

// 同阵营交牌 / 借牌类入口（公告"7 个交牌类" + 支援 + 捕获入侵 + 战斗演练 + 其它借牌点）
const SHARE = [
  "ace-skills.js", "cadicis-responsibility.js", "gerda-skills.js",
  "hoshino-kaiichi-share-resolution.js", "miller-skills.js", "nonoka-new-moon-skills.js",
  "catherine-skills.js", "bakar-core-skills.js", "tenri-jamin-combat.js",
  "guest-aileng-skills.js", "hitwell-skills.js", "bondi-skills.js",
  "catherine-absorb-skills.js", "battle-card-tactics.js", "witherer-relic-skills.js",
  "battle-session.js", "battle-card-hand-interactions.js", "battle-combat-responses.js",
  "orc-drone-skills.js", "ruins-witherer-skills.js", "underwater-train-target-actions.js",
];
// 设计内"生成副本"：带 temporary / void，打出即焚，不参与牌库循环。
const TEMP_GENERATORS = ["wendy-skills.js", "witherer-skills.js", "ruins-elite-prepare-skills.js", "edis-skills.js"];
// 406 拆分依赖：审计清单含 ruins-witherer-skills.js 时须同时核对它的装配前置模块。
const SPLIT_DEPS = ["ruins-witherer-hundred-eyes.js"];
// 497 必检登记清单：全库 33 个 hand.push 写入点所在文件。
// 后续新增技能/饰品若产生新的写入点，必须把文件名补进这里并说明归类，否则护栏打红。
const PUSH_REGISTRY = Object.freeze([
  "abe-mike-skills.js", "ace-skills.js", "angelica-luka-skills.js", "bakar-core-skills.js",
  "battle-card-active-relics-arsenal.js", "battle-card-hand-interactions.js",
  "battle-card-tactics.js", "battle-character-card-storage.js", "battle-combat-responses.js",
  "battle-session.js", "battle-status-card-storage.js", "bondi-skills.js",
  "cadicis-responsibility.js", "catherine-absorb-skills.js", "catherine-skills.js",
  // 686【怪盗神影手】取牌写入点（移动原牌 + stolenFromUid 归属守卫）。
  "chelsea-skills.js",
  // 591 魔王城领主【回归魔眼】夺牌（移动原牌、带 !stolenFromUid && !originSide 守卫与 stealCard 事件）
  // 与【魅魔女王母乳】生成 2 张 void 虚无【淫杀】（设计内焚毁副本，不进牌库循环）两处写入点。
  "demon-castle-boss-skills.js", "demon-castle-card-effects.js",
  "edis-skills.js", "gerda-skills.js", "guest-aileng-skills.js", "hitwell-skills.js",
  "hoshino-kaiichi-share-resolution.js", "miller-skills.js", "nonoka-new-moon-skills.js",
  "orc-drone-skills.js", "ruins-elite-prepare-skills.js", "ruins-helicopter-skills.js",
  "ruins-witherer-skills.js", "tenri-jamin-combat.js", "tenri-pakiki-cards.js",
  "tenri-pakiki-core.js", "underwater-train-target-actions.js", "wendy-skills.js",
  "witherer-relic-skills.js", "witherer-skills.js",
  // 606/633/642/677 后续新增写入点（移动原牌 / 设计内副本，均带归属守卫）。
  "demon-castle-besta-card-effects.js", "demon-castle-besta-skills.js",
  "demon-castle-guy-card-effects.js", "demon-castle-guy-relic-effects.js",
  "dargalis-skills.js", "new-character-677-core.js",
]);

const nakedGuard = /!([A-Za-z_$][\w$]*)\.stolenFromUid\) \1\.stolenFromUid =/;
const guarded = /!([A-Za-z_$][\w$]*)\.stolenFromUid && !\1\.originSide\)/;
const allLines = Object.entries(f.sources).flatMap(([name, s]) =>
  s.split("\n").map((line, i) => ({ name, i: i + 1, line })));
const pushLines = allLines.filter(x => /\.hand\.push\(/.test(x.line)
  || /\.hand \|\|= \[\]\)\.push\(/.test(x.line));
const pushFiles = [...new Set(pushLines.map(x => x.name))].sort();
const unregistered = pushFiles.filter(n => !PUSH_REGISTRY.includes(n));
const assignLines = allLines.filter(x => /\.stolenFromUid\s*=/.test(x.line));
const naked = assignLines.filter(x => nakedGuard.test(x.line));
const guardLines = assignLines.filter(x => guarded.test(x.line) && x.line.includes(".stolenFromUid ="));
// 667 后新增的「归属原值保留」不是新归属赋值：已有固化阵营一律保留（与 496 原口径一致），
// 显式登记豁免，避免把合法复制误判成漏守卫（过期夹具收口）。
const ASSIGN_EXEMPT_LINES = assignLines.filter(x =>
  x.name === "card-ownership.js" && /if \(origin\?\.stolenFromUid\) out\.stolenFromUid = origin\.stolenFromUid;/.test(x.line));
const copyPush = pushLines.filter(x =>
  /copyPlayable|cloneEntity|fromEntity/.test(x.line) && !TEMP_GENERATORS.includes(x.name));
// 498 全库 convertAs 锚点扫描：打出时转换的产物必须带 _entitySourceCard，
// 否则【战斗演练】挂起后会指向从未入堆的产物、点队友只能放弃发动（与 497 _repeat 同族）。
// 两类已登记例外：就地改写（冰心双刺剑，card 本身就在堆里）、敌方 AI 产物（无脑冲撞，
// actor.ref !== aileng，不进 battleDrill）。未来新增 convertAs 必须补锚点或登记例外。
const CONVERT_IN_PLACE = ["ruins-relic-ice-dagger.js"];
const CONVERT_ENEMY_AI = ["ruins-carrier-ram.js"];
const convertLines = Object.entries(f.sources).flatMap(([name, s]) => {
  const lines = s.split("\n");
  return lines.map((line, i) => ({ name, i: i + 1, line,
    block: lines.slice(i, i + 8).join("\n") }))
    .filter(x => /convertAs\(/.test(x.line) && x.name !== "card-utils.js"
      && !x.line.trim().startsWith("//"));
});
// extra 对象常跨行，锚点按调用点后 8 行窗口判读。
const convertAnchorMissing = convertLines.filter(x =>
  !/_entitySourceCard/.test(x.block) && !CONVERT_IN_PLACE.includes(x.name)
  && !CONVERT_ENEMY_AI.includes(x.name));

// ---------- A 静态锚点 ----------
check("A1 四处同步：AGENTS 496/497 / 开发日记 §496/§497 / 英文契约 496/497 canonical / 公告内嵌【新角色·埃米尔】【新角色·埃米尔】",
  has(f.agents, "- **496 交牌类技能") && has(f.agents, "- **497 今日 BUG 复盘")
  && has(f.diary, "## §496") && has(f.diary, "## §497")
  && has(f.english, "496 share-original audit (canonical)")
  && has(f.english, "497 daily bug discipline (canonical)")
  && has(f.notice, "window.UpdateNoticeRecent = [{") && (f.notice.match(/title: "/g) || []).length === 1 && has(f.notice, "window.UpdateNoticeRecent = [{") && (f.notice.match(/title: "/g) || []).length === 1);
check("A2 交牌/借牌入口存在、全库写入点全部登记 PUSH_REGISTRY、无复制式交牌",
  SHARE.length >= 21 && SHARE.every(n => /\.hand\.push\(|\.hand \|\|= \[\]\)\.push\(/.test(f.sources[n] || ""))
  && SPLIT_DEPS.every(n => !!f.sources[n])
  && pushLines.filter(x => /\.hand\.push\(/.test(x.line)).length >= 38
  && unregistered.length === 0 && copyPush.length === 0
  && PUSH_REGISTRY.every(n => pushFiles.includes(n)),
  { unregistered, copyPush: copyPush.map(x => `${x.name}:${x.i}`), pushes: pushLines.length });
check("A3 全库 .stolenFromUid 赋值（>=23 处）均带 !originSide 守卫或属归属原值保留豁免",
  naked.length === 0 && guardLines.length + ASSIGN_EXEMPT_LINES.length === assignLines.length
  && assignLines.length >= 23,
  { naked: naked.map(x => `${x.name}:${x.i}`), guarded: guardLines.length,
    exempt: ASSIGN_EXEMPT_LINES.length, total: assignLines.length });
check("A4 4 个设计内生成副本模块均带 temporary / void（弃置即焚、不进牌库循环）",
  TEMP_GENERATORS.every(n => /temporary:\s*true/.test(f.sources[n])
    && /void:\s*true/.test(f.sources[n])),
  TEMP_GENERATORS.filter(n => !/void:\s*true/.test(f.sources[n])));
// 664：删除过期时点快照断言 A5（公告/计数/版本戳旧轮次口径，654 后已失效）
// ---------- B 497 后续新增技能必检清单 ----------
check("B1 AGENTS 497 条目写明五关必检清单与三个 BUG 判据，护栏按动态扫描登记在 catalog battle 组",
  has(f.agents, "497 必检清单") && has(f.agents, "PUSH_REGISTRY")
  && has(f.agents, "!stolenFromUid && !originSide") && has(f.agents, "_entitySourceCard")
  && has(f.agents, "resumeInterruptedActions") && has(f.agents, "convertAs")
  && has(f.catalog, '"check-497-daily-bug-discipline.js"'));
check("B3 498 全库 convertAs 入口锚点：9 处调用要么带 _entitySourceCard，要么是已登记就地改写 / 敌方 AI 例外",
  convertLines.length >= 8 && convertAnchorMissing.length === 0
  && convertLines.every(x => CONVERT_IN_PLACE.includes(x.name)
    || CONVERT_ENEMY_AI.includes(x.name) || /_entitySourceCard/.test(x.block))
  && has(f.sources["ruins-relic-ice-dagger.js"], "Object.assign(card, converted);")
  && has(f.sources["guest-aileng-skills.js"], "unit?.deck]") ,
  { convertLines: convertLines.length,
    missing: convertAnchorMissing.map(x => `${x.name}:${x.i}`) });
check("B2 今日修复锚点仍在：战斗演练只移动原牌、无 copyPlayable、_repeat 入口排除",
  has(f.sources["guest-aileng-skills.js"], "function pileOf")
  && has(f.sources["guest-aileng-skills.js"], "只移动、绝不复制")
  && has(f.sources["guest-aileng-skills.js"], "card?._repeat")
  && !has(f.sources["guest-aileng-skills.js"], "window.CardUtils.copyPlayable"));

console.log(`\n496/497 交牌类技能审计与必检护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
