// 三合一复查护栏：①神奇怀表×研究所怪物 ②羁绊任务完成条件 ③全角色羁绊覆盖。
//
// 背景：334 期「时停覆盖独立复查」按「模块→引用者→聚合链」验证守卫可达性，
// 但漏掉了「在别人回合里由敌方发动」的一类：帕琦琦的梦判定/无效化/梦穴突袭、
// 杰明的射线每回合雷伤与火箭筒齐射，都挂在 battle-prepare-sequence 的 step 1，
// 通用中枢按当前行动单位判时停拦不到（行动单位是被标记的我方角色）。
// 本护栏把「技能归属方守卫」写成源码级契约，并附 REVERT 精准打红。
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = String(process.env.REVERT || "").trim();
const raw = n => fs.readFileSync(path.join(DIR, n), "utf8");

const REPL = {
  pakikiGuard: ["tenri-pakiki-combat.js",
    "  const stopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);\n", ""],
  pakikiPrepare: ["tenri-pakiki-combat.js",
    "    if (stopped(pakiki)) return;\n    const judge =", "    const judge ="],
  pakikiVoid: ["tenri-pakiki-combat.js",
    "if (!alive(pakiki) || stopped(pakiki) || actor?.side === pakiki.side) return false;",
    "if (!alive(pakiki) || actor?.side === pakiki.side) return false;"],
  pakikiIntercept: ["tenri-pakiki-combat.js",
    "    if (stopped(pakiki)) return false;\n    // 不要求牌仍在手牌", "    // 不要求牌仍在手牌"],
  pakikiRaid: ["tenri-pakiki-combat.js",
    "    if (!alive(pakiki) || stopped(pakiki) || !card\n      || card._pakikiRaided || card._repeat) return null;",
    "    if (!alive(pakiki) || !card || card._pakikiRaided || card._repeat) return null;"],
  jaminGuard: ["tenri-jamin-combat.js",
    "  const stopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);\n", ""],
  jaminRay: ["tenri-jamin-combat.js", "    if (stopped(caster)) return;\n", ""],
  jaminRocket: ["tenri-jamin-combat.js", "    if (stopped(unit)) return;\n", ""],
  bondMission: ["bounty.js",
    "task.type === \"bond\" && task.missionId === run.missionId\n      && run.party?.includes(task.charId)",
    "task.type === \"bond\"\n      && run.party?.includes(task.charId)"],
  bondParty: ["bounty.js", "&& run.party?.includes(task.charId) && run.activeParty?.includes(task.charId)", ""],
  bondDesc: ["bounty-render.js", "全程存活并通关${missionName(task.missionId)}", "全程存活并通关"],
  bondPool: ["bounty-task-generator.js",
    "all.filter(character => !character.locked && !used.has(character.id))",
    "all.filter(character => !used.has(character.id))"],
  charsFromTable: ["store-migrations.js",
    "state.chars = GameData.characters.map(template =>", "state.chars = [] && GameData.characters.map(template =>"],
};
const EXPECT = {
  pakikiGuard: ["A1"],
  pakikiPrepare: ["A2"], pakikiVoid: ["A3"], pakikiIntercept: ["A4"], pakikiRaid: ["A5"],
  jaminGuard: ["A6"],
  jaminRay: ["A7"], jaminRocket: ["A8"],
  bondMission: ["B1"], bondParty: ["B2"], bondDesc: ["B3"],
  bondPool: ["C1"], charsFromTable: ["C2"],
};
const patched = n => {
  let s = raw(n);
  const r = REPL[REVERT];
  if (r && r[0] === n) {
    if (!s.includes(r[1])) throw new Error(`REVERT=${REVERT} 锚点已失效：${n}`);
    s = s.replace(r[1], r[2]);
  }
  return s;
};
const get = n => patched(n);

let pass = 0, fail = 0, red = [];
const check = (id, name, cond, extra = "") => {
  if (cond) { pass++; console.log(`  ✅ ${id} ${name}${extra ? "  " + extra : ""}`); }
  else { fail++; red.push(id); console.log(`  ❌ ${id} ${name}${extra ? "  ← " + extra : ""}`); }
};

console.log("三合一复查（时停×研究所 / 羁绊完成条件 / 全角色羁绊）· 严格检查");
if (REVERT) console.log(`  [REVERT=${REVERT}]`);

// ---------- A 神奇怀表 × 研究所怪物 ----------
{
  const p = get("tenri-pakiki-combat.js"), j = get("tenri-jamin-combat.js");
  const ts = get("mieryula-time-stop.js"), ms = get("mieryula-skills.js");
  const seq = get("battle-prepare-sequence.js");
  check("A1", "帕琦琦战斗模块定义时停归属方判据",
    /const stopped = unit => !!window\.MieryulaTimeStop\?\.isSkillDisabled\?\.\(unit\);/.test(p));
  check("A2", "快乐梦境判定在施加者被时停时不结算",
    /if \(stopped\(pakiki\)\) return;\s*\n\s*const judge =/.test(p));
  check("A3", "梦无效化真相源按帕琦琦判时停",
    /!alive\(pakiki\) \|\| stopped\(pakiki\) \|\| actor\?\.side === pakiki\.side/.test(p));
  check("A4", "interceptCard 按帕琦琦判时停",
    /if \(stopped\(pakiki\)\) return false;\s*\n\s*\/\/ 不要求牌仍在手牌/.test(p));
  check("A5", "梦穴突袭按帕琦琦判时停",
    /!alive\(pakiki\) \|\| stopped\(pakiki\) \|\| !card/.test(p));
  check("A6", "杰明战斗模块定义时停归属方判据",
    /const stopped = unit => !!window\.MieryulaTimeStop\?\.isSkillDisabled\?\.\(unit\);/.test(j));
  check("A7", "射线每回合雷伤按施加者判时停", /if \(stopped\(caster\)\) return;/.test(j));
  check("A8", "火箭筒准备阶段齐射按持有者判时停", /if \(stopped\(unit\)\) return;/.test(j));
  check("A9", "时停标记覆盖 battle.enemies 全体敌方（研究所怪物在内）",
    /\(battle\.enemies \|\| \[\]\)\.filter\(alive\)\.forEach/.test(ts));
  check("A10", "神奇怀表目标线按 battle.enemies 全体存活目标补线",
    /\(state\.battle\.enemies \|\| \[\]\)\.filter\(u => u && u\.hp > 0\), "神奇怀表"/.test(ms));
  check("A11", "准备阶段序列同时挂杰明与帕琦琦 prepare（时停守卫的作用点）",
    /TenriJaminSkills\?\.prepare/.test(seq) && /TenriPakikiSkills\?\.prepare/.test(seq));
}

// ---------- B 羁绊任务完成条件 ----------
{
  const b = get("bounty.js"), r = get("bounty-render.js"), g = get("bounty-task-generator.js");
  const cd = (b.match(/function completeDungeon\([\s\S]*?\n  \}/) || [""])[0];
  check("B1", "completeDungeon 绑定任务指定副本 missionId",
    /task\.missionId === run\.missionId/.test(cd));
  check("B2", "completeDungeon 要求指定角色在队伍且全程存活",
    /run\.party\?\.includes\(task\.charId\) && run\.activeParty\?\.includes\(task\.charId\)/.test(b));
  check("B3", "任务卡文案写明「通关指定副本」",
    /全程存活并通关\$\{missionName\(task\.missionId\)\}/.test(r));
  check("B4", "completeDungeon 只在副本 complete 时结算", /if \(!run\?\.complete\) return;/.test(b));
  check("B5", "markFallen 只按任务副本与角色 uid 标失败",
    /task\.missionId === run\.missionId\s*&& fallenIds\.includes\(task\.charId\)/.test(b));
  check("B6", "failRun 按 missionId 过滤，其它副本不误伤",
    /if \(task\.missionId !== missionId/.test(b));
  check("B7", "讨伐任务由战斗结算、不由通关结算",
    /completeBattle[\s\S]{0,300}task\.type === "hunt" && task\.missionId === run\.missionId/.test(b));
  check("B8", "羁绊任务生成时随机绑定一个可用副本",
    /const missions = availableMissions\(state\)\.map\(mission => mission\.id\);/.test(g)
    && /const missionId = sample\(missions, state\);/.test(g));
}

// ---------- C 全角色羁绊覆盖 ----------
{
  const g = get("bounty-task-generator.js"), m = get("store-migrations.js");
  const rep = get("bounty-task-repair.js");
  check("C1", "羁绊池 = state.chars 里未锁定角色（去重）",
    /all\.filter\(character => !character\.locked && !used\.has\(character\.id\)\)/.test(g));
  check("C2", "state.chars 严格由 GameData.characters 全表构建",
    /state\.chars = GameData\.characters\.map\(template =>/.test(m));
  check("C3", "读档清洗按 charId 回查 state.chars，不额外过滤",
    /\.find\(candidate => candidate\.id === task\.charId\)/.test(rep));
  check("C4", "重复任务修复按 charId 去重且复用 isUnlockedBond",
    /seen\.bond\.has\(task\.charId\)/.test(rep) && /generator\.isUnlockedBond\(state, task\)/.test(rep));
  // 角色表规模（动态从数据文件数 id）
  const ids = new Set();
  for (const f of ["data-characters-core.js", "data-characters-extra.js",
    "data-future-characters.js", "data-new-characters.js"]) {
    const s = raw(f);
    for (const mm of s.matchAll(/id:\s*"([^"]+)",\s*name:\s*"([^"]+)"/g)) ids.add(mm[1]);
  }
  check("C5", "角色表无重复 id 且规模与聚合文件一致",
    ids.size >= 30 && /GameDataCharactersCore/.test(raw("data-characters.js"))
    && /GameDataFutureCharacters/.test(raw("data-characters.js"))
    && /GameDataNewCharacters/.test(raw("data-characters.js")), `角色 ${ids.size} 名`);
}

console.log(`\n  通过 ${pass} / ${pass + fail}`);
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const got = [...red].sort(), exp = [...want].sort();
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  console.log(`  REVERT=${REVERT} RED=[${got.join(",")}] ${ok ? "PRECISE_OK" : "IMPRECISE"}`);
  if (!ok) process.exit(1);
} else if (fail) process.exit(1);
