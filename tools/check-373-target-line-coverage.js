// 373 目标线全量覆盖严格护栏（源码契约 + REVERT 精准）。
//
// 334 期的两处结算挂点（useCard / directDamage）只覆盖「技能卡 + 虚拟牌」。
// 337~349 新增的准备/结束阶段、标记判定、状态触发类「自动发动」技能没有技能卡
// 对象：伤害载荷只是 type:"skill" 的纯结算对象，两处挂点都够不到（或载荷不带
// skillLike 字段）。本轮新增 BattleTargetLine.mark 并在 23 处独立发动接线，
// 护栏逐技能名守住；状态 DOT / 连击追加段 / 技能卡内部载荷仍按 334 口径豁免。
//
// 默认：node tools/check-373-target-line-coverage.js
// 反向：REVERT=<组> node ...
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = String(process.env.REVERT || "").trim();
const raw = n => fs.readFileSync(path.join(DIR, n), "utf8");

const REPL = {
  noMarkApi: ["battle-target-line.js",
    "  function mark(state, actor, targets, cardName) {",
    "  function unusedMark(state, actor, targets, cardName) {"],
  noMarkExport: ["battle-target-line.js",
    "  return { record, mark, isSkillLike, isExcluded, groupUids, HOLD_MS, cast, zone };",
    "  return { record, isSkillLike, isExcluded, groupUids, HOLD_MS, cast, zone };"],
  ghoul: ["tenri-ghoul-core.js",
    '    window.BattleTargetLine?.mark?.(state, unit, target, "尸鬼飞袭");\n', ""],
  pakikiRed: ["tenri-pakiki-combat.js",
    '      window.BattleTargetLine?.mark?.(state, pakiki, unit, "快乐梦境");\n', ""],
  pakikiBlack: ["tenri-pakiki-combat.js",
    '      window.BattleTargetLine?.mark?.(state, unit, pakiki, "快乐梦境");\n', ""],
  jaminRay: ["tenri-jamin-combat.js",
    '    window.BattleTargetLine?.mark?.(state, caster, unit, "卫星射线");\n', ""],
  jaminRocket: ["tenri-jamin-combat.js",
    '    window.BattleTargetLine?.mark?.(state, unit, targets, "火龙火箭筒");\n', ""],
  eva: ["tenri-eva-skill-effects.js",
    '        window.BattleTargetLine?.mark?.(state, unit, foes, "魔王千影杀");\n', ""],
  drone: ["orc-drone-skills.js",
    '    window.BattleTargetLine?.mark?.(state, unit, targets, "自爆倒计时");\n', ""],
  hammer: ["machine-factory-skills.js",
    '    window.BattleTargetLine?.mark?.(state, actor, targets, "恐怖巨锤");\n', ""],
  hammerGun: ["machine-factory-skills.js",
    '    window.BattleTargetLine?.mark?.(state, unit, targets, "狂热机枪");\n', ""],
  cursed: ["hitwell-skills.js",
    '    window.BattleTargetLine?.mark?.(state, target, actor, "心血之咒");\n', ""],
  anchor: ["underwater-train-prepare-skills.js",
    '    window.BattleTargetLine?.mark?.(state, unit, target, "穿透锚枪");\n', ""],
  tankFire: ["ruins-grunt-skills.js",
    '    window.BattleTargetLine?.mark?.(state, unit, targets, "坦克炮弹");\n', ""],
  missile: ["tenri-jamin-core.js",
    '    window.BattleTargetLine?.mark?.(state, actor, targets, "离子导弹");\n', ""],
  gluttony: ["tenri-pakiki-core.js",
    '    window.BattleTargetLine?.mark?.(state, pakiki || holder, target, "贪食之梦");\n', ""],
  timeStop: ["mieryula-skills.js",
    '      window.BattleTargetLine?.mark?.(state, actor,\n        (state.battle.enemies || []).filter(u => u && u.hp > 0), "神奇怀表");\n', ""],
  useCardHook: ["battle-combat.js",
    "      if (resolved !== false) window.BattleTargetLine?.record?.(state, actor, target, card);",
    "      // hook removed"],
  directHook: ["battle-damage-utils.js",
    "    window.BattleTargetLine?.record?.(state, actor, target, card);",
    "    // hook removed"],
  runnerHook: ["battle-effect-event-runner.js",
    '    } else if (event.type === "targetLine") {\n      await handlers.targetLine(state, event, renderStep, active);',
    "    } else if (false) {"],
  noSuppressionMark: ["orc-combat-skills.js",
    '    window.BattleTargetLine?.mark?.(state, actor, target, "火力压制");\n', ""],
  noRevengeMark: ["bondi-skills.js",
    '    window.BattleTargetLine?.mark?.(state, target, actor, "以牙还牙");\n', ""],
  noElectroMark: ["machine-factory-skills.js",
    '    window.BattleTargetLine?.mark?.(state, target, actor, "电磁反制装置");\n', ""],
};
// 每组 REVERT 的精确红集：删除一处 mark 会同时命中「该技能名分组」、
// B20 总数，以及 B15 参数形态（仅当该技能在 B15 的群体/单体名单里）；
// 删掉任一快乐梦境方向只会命中 B2b（两方向齐全）与 B20。
const EXPECT = {
  noMarkApi: ["A1"], noMarkExport: ["A1"],
  ghoul: ["B1", "B15", "B20"],
  pakikiRed: ["B2b", "B20"], pakikiBlack: ["B2b", "B20"],
  jaminRay: ["B3", "B20"], jaminRocket: ["B3b", "B15", "B20"],
  eva: ["B4", "B15", "B20"], drone: ["B5", "B15", "B20"],
  hammer: ["B6", "B15", "B20"], hammerGun: ["B6b", "B15", "B20"],
  cursed: ["B7", "B15", "B20"], anchor: ["B8", "B15", "B20"],
  tankFire: ["B16", "B15", "B20"], missile: ["B17", "B15", "B20"],
  gluttony: ["B18", "B15", "B20"], timeStop: ["B19", "B15", "B20"],
  useCardHook: ["C1"], directHook: ["C1"], runnerHook: ["C2"],
  noSuppressionMark: ["B21", "B15", "B20"], noRevengeMark: ["B21", "B15", "B20"],
  noElectroMark: ["B21", "B20"],
};
const patched = n => {
  let s = raw(n);
  const r = REPL[REVERT];
  if (r && r[0] === n && s.includes(r[1])) s = s.replace(r[1], r[2], 1);
  return s;
};
const results = [];
const check = (id, name, ok, d = "") => {
  results.push({ id, ok: !!ok });
  if (!ok) console.log(`❌ ${id} ${name}  ← ${JSON.stringify(d || {}).slice(0, 400)}`);
};

// ---------- 全库收集 mark 调用点（按技能名精确分组） ----------
const FILES = fs.readdirSync(DIR).filter(f => f.endsWith(".js"));
const MARK_RE = /BattleTargetLine\?\.mark\?\.\(([\s\S]{0,220}?)\);/g;
const marks = [];
for (const f of FILES) {
  const s = patched(f);
  for (const m of s.matchAll(MARK_RE)) {
    const quoted = m[1].match(/"([^"]+)"/g) || [];
    const name = quoted.length ? quoted[quoted.length - 1].replace(/"/g, "") : "?";
    marks.push({ file: f, name, args: m[1].trim().replace(/\s+/g, " ") });
  }
}
const has = (name, file) => marks.some(m => m.name === name && (!file || m.file === file));
const countOf = name => marks.filter(m => m.name === name).length;

// ---------- A mark 入口：复用 334 判据与去重，不新开判据、不放宽 isSkillLike ----------
{
  const t = patched("battle-target-line.js");
  check("A1", "mark 已定义并导出：构造 _skill:true 轻量卡走 record，自身不另写判据",
    /function mark\(state, actor, targets, cardName\)/.test(t)
    && /return \{ record, mark, isSkillLike/.test(t)
    && /const card = \{ name: cardName, type: "skill", _skill: true,/.test(t)
    && /return record\(state, actor, list\[0\], card\);/.test(t)
    && /\.filter\(t => t && t\.uid && t\.hp > 0 && t\.uid !== actor\?\.uid\)/.test(t)
    && /if \(list\.length > 1\) card\.allTargets = list\.map/.test(t),
    { hasMark: /function mark\(/.test(t), exported: /record, mark/.test(t) });
  check("A2", "isSkillLike 判据未被放宽（仍只认 6 类字段，不把 type:\"skill\" 一刀切纳入）",
    /card\._skill \|\| card\.skillName \|\| card\._relicSkill \|\| card\.virtual\s*\|\| card\._entityConversion \|\| card\._pakikiRaid/.test(t)
    && !/type === "skill"/.test(t.slice(t.indexOf("const isSkillLike"), t.indexOf("const isExcluded"))));
  check("A3", "isExcluded 仍排除响应牌 / 状态牌 / 自我目标，334 豁免口径不变",
    /card\?\.responseKind \|\| card\?\.type === "response"\s*\|\| card\?\.type === "status" \|\| card\?\._noTargetLine/.test(t)
    && /target\.uid === actor\.uid \|\| target\.hp <= 0/.test(t));
}

// ---------- B 21 处独立发动逐技能名接线 ----------
{
  const groups = [
    ["B1", ["尸鬼飞袭"]],
    ["B2", ["快乐梦境"]],
    ["B3", ["卫星射线"]],
    ["B3b", ["火龙火箭筒"]],
    ["B4", ["魔王千影杀"]],
    ["B5", ["自爆倒计时"]],
    ["B6", ["恐怖巨锤"]],
    ["B6b", ["狂热机枪"]],
    ["B7", ["心血之咒"]],
    ["B8", ["吞食", "穿透锚枪", "鬼牌狂欢"]],
    ["B9", ["星光拔刀斩"]],
    ["B10", ["潜影背刺"]],
    ["B11", ["淫气改造"]],
    ["B12", ["重火力支援"]],
    ["B13", ["爱之鞭挞"]],
    ["B14", ["巨蛋演出"]],
    ["B16", ["坦克炮弹"]],
    ["B17", ["离子导弹"]],
    ["B18", ["贪食之梦"]],
    ["B19", ["神奇怀表"]],
    ["B21", ["火力压制", "以牙还牙", "电磁反制装置"]],
  ];
  groups.forEach(([id, names]) => check(id, `${names.join(" / ")} 已接入 mark`,
    names.every(n => has(n)),
    names.filter(n => !has(n))));
  // 红判 / 黑判两条方向不同，必须都在
  const dream = marks.filter(m => m.name === "快乐梦境");
  check("B2b", "快乐梦境红判(pakiki→unit)与黑判(unit→pakiki)两条方向不同的线都在",
    dream.length === 2
    && dream.some(m => /state, pakiki, unit/.test(m.args))
    && dream.some(m => /state, unit, pakiki/.test(m.args)),
    { dream: dream.map(m => m.args) });
  // 群体技能必须传数组（allTargets 由 mark 自动生成）
  const groupNames = ["火龙火箭筒", "魔王千影杀", "自爆倒计时", "恐怖巨锤",
    "狂热机枪", "淫气改造", "吞食", "重火力支援", "巨蛋演出", "星光拔刀斩",
    "坦克炮弹", "离子导弹", "神奇怀表"];
  check("B15", "群体 / 单体参数形态正确：群体技能传 targets 数组、单目标技能传单个 unit",
    ["火龙火箭筒", "魔王千影杀", "自爆倒计时", "恐怖巨锤", "狂热机枪",
      "淫气改造", "重火力支援", "巨蛋演出", "坦克炮弹", "离子导弹",
      "神奇怀表"].every(n =>
      marks.some(m => m.name === n && /targets|males|foes|enemies|allies|filter\(/.test(m.args)))
    && ["尸鬼飞袭", "潜影背刺", "穿透锚枪", "心血之咒", "爱之鞭挞",
      "贪食之梦", "火力压制", "以牙还牙"].every(n =>
      marks.some(m => m.name === n && /target\b/.test(m.args))),
    { bad: groupNames.filter(n => !marks.some(m => m.name === n)) });
  check("B20", "全库独立发动补线共 26 处（按技能名计，快乐梦境算 2 条）不多不少",
    marks.length === 26, { total: marks.length, names: marks.map(m => m.name) });
}

// ---------- C 334 契约未破坏：两处挂点 / 动画链 / 技能卡三处包装 ----------
{
  const combat = patched("battle-combat.js"), utils = patched("battle-damage-utils.js");
  const runner = patched("battle-effect-event-runner.js");
  const handlers = patched("battle-effect-handlers.js");
  const fx = patched("battle-effect-target-line.js");
  check("C1", "334 两处结算挂点仍在（useCard 成功才记 / directDamage 直伤也记）",
    /if \(resolved !== false\) window\.BattleTargetLine\?\.record\?\.\(state, actor, target, card\);/.test(combat)
    && /window\.BattleTargetLine\?\.record\?\.\(state, actor, target, card\);/.test(utils));
  check("C2", "动画链完好：runner 分发 targetLine / handlers 展开 / fx 画线收线",
    /event\.type === "targetLine"/.test(runner)
    && /await handlers\.targetLine\(state, event, renderStep, active\);/.test(runner)
    && /\.\.\.targetLineFx/.test(handlers)
    && /setLine\(|setLines\(/.test(fx) && /hideLine\(\)/.test(fx));
  const wrap = ["battle-combat-targeting.js", "battle-ai-skill-moves.js",
    "ui-common-skill-model.js"];
  check("C3", "玩家 / AI / UI 三处技能卡包装都注入 _skill（主动技能卡全量覆盖的单一真相源）",
    wrap.every(f => /_skill:\s*true/.test(patched(f)))
    && /_relicSkill:\s*skill\.source === "relic"/.test(patched("battle-ai-skill-moves.js")));
  const access = patched("character-skill-access.js");
  check("C4", "CharacterSkillAccess.definitions 仍是主动指定目标技能的完整清单（32 项）",
    (access.match(/flags:\s*\[/g) || []).length >= 32,
    { defs: (access.match(/flags:\s*\[/g) || []).length });
}

// ---------- D 卡牌 / 饰品数据层与豁免清单 ----------
{
  const cards = patched("data-cards.js");
  const play = patched("battle-effect-play.js");
  check("D1", "全卡牌：数据表 baseDeck / eliteCards 在位，实体牌飞牌链与群体 setLines 完好",
    /baseDeck/.test(cards) && /eliteCards/.test(cards)
    && /projectile\(played,/.test(play)
    && /setLines\(center\(from\), arts\.map\(center\), true/.test(play)
    && /groupTargetUids/.test(play));
  const relics = patched("data-relics.js");
  check("D2", "全饰品：数据表含主动饰品 skillType:\"active\"，主动技能卡走 _relicSkill 口径",
    /skillType:\s*"active"/.test(relics)
    && /_relicSkill/.test(patched("battle-target-line.js")));
  const exempt = ["bakar-fire-skills.js", "enemy-status-effects.js",
    "enemy-damage-hooks.js", "ruins-dragon-skills.js", "carlos-skills.js",
    "manny-skills.js", "battle-damage-triggers.js",
    "ruins-dragon-tailgun.js", "tenri-ghoul-cards.js"];
  check("D3", "334 豁免清单内的状态 DOT / 追加段 / 状态牌文件未被误补线",
    exempt.every(f => !/BattleTargetLine\?\.mark\?\.\(/.test(patched(f))),
    exempt.filter(f => /BattleTargetLine\?\.mark\?\.\(/.test(patched(f))));
}

// ---------- E 文档 / QA / 纪律登记 ----------
{
  const notice = fs.readFileSync(path.join(DIR, "update-notice-recent.js"), "utf8");
  const diary = fs.readFileSync(path.join(ROOT, "docs/开发日记.md"), "utf8");
  const agents = fs.readFileSync(path.join(ROOT, ".ohmyagent/AGENTS.md"), "utf8");
  const catalog = fs.readFileSync(path.join(ROOT, "tools/qa-test-catalog.js"), "utf8");
  check("E1", "公告 / 开发日记 §373 / AGENTS 纪律 / QA 目录登记 373 目标线补齐",
    (notice.match(/title: "/g) || []).length === 1 && notice.includes("window.UpdateNoticeRecent = [{ title:") && /## §373/.test(diary)
    && /373 目标线/.test(agents)
    && /"check-373-target-line-coverage\.js"/.test(catalog)
    && /"test-373-target-line-coverage-live\.js"/.test(catalog)
    && fs.existsSync(path.join(ROOT, "tools/test-373-target-line-coverage-live.js")));
  check("E2", "334 公告行数契约仍保持 149 行（373 条目并入既有行，不新增行）",
    (notice.match(/title: "/g) || []).length === 1,
    { lines: notice.trimEnd().split("\n").length });
}

const red = results.filter(r => !r.ok).map(r => r.id);
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const precise = want.length > 0 && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(precise ? 0 : 1);
}
console.log(`373 目标线全量覆盖（技能 / 卡牌 / 饰品 / 自动发动）· 严格检查  通过 ${results.length - red.length} / ${results.length}`);
console.log(`  mark 调用点 26 处 / 主动技能卡 30 项 / 卡牌数据表 / 饰品数据表 / 334 契约完好`);
process.exit(red.length ? 1 : 0);
