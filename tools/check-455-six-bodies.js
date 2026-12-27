// 455【六体女尸】静态护栏：所有致死路径都接免死统一入口；消耗 1 枚 / 回满 maxHp /
// 清死亡态 / 转发链 / 战斗开始 5 枚 / UI 死亡判据 / 实机登记。
// REVERT=<组名> 只改内存文本，对应断言必须精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const INJECT = {
  noHitGuard: { "src/original/battle-damage-hit.js": [
    ["    window.SakuraRisaSkills?.preventDeath?.(state, target);\n", ""]] },
  noLifecycleGuard: { "src/original/battle-damage-lifecycle.js": [
    ["        window.SakuraRisaSkills?.preventDeath?.(state, target);\n", ""]] },
  noSpecialsGuard: { "src/original/battle-card-specials.js": [
    ["window.SakuraRisaSkills?.preventDeath?.(state, target); ", ""]] },
  noCoreBodiesGuard: { "src/original/tenri-ghoul-core.js": [
    ["if (!isGhoulUser(unit) || unit.hp > 0 || bodies(unit) <= 0 || stopped(unit)) return false;",
      "if (!isGhoulUser(unit) || unit.hp > 0 || stopped(unit)) return false;"]] },
  noCoreConsume: { "src/original/tenri-ghoul-core.js": [
    ["    unit.ghoulBodies = bodies(unit) - 1;\n", "    unit.ghoulBodies = bodies(unit);\n"]] },
  noCoreMaxHp: { "src/original/tenri-ghoul-core.js": [
    ["    unit.hp = maxHp;\n", "    unit.hp = 1;\n"]] },
  noCoreVisual: { "src/original/tenri-ghoul-core.js": [
    ["    unit.visualHp = maxHp;\n", ""]] },
  noDeathClear: { "src/original/tenri-ghoul-core.js": [
    ['    ["deathShown", "deathAnimationPending", "deferredDeathVisual",\n'
      + '      "deathDiscarded", "storedDiscarded"].forEach(key => delete unit[key]);\n', ""]] },
  noForward: { "src/original/tenri-ghoul-skills.js": [
    ["    preventDeath: (state, unit) => !!C()?.preventDeath?.(state, unit),\n", ""]] },
  noBattleStart5: { "src/original/tenri-ghoul-core.js": [
    ["      unit.ghoulBodies = 5;\n", "      unit.ghoulBodies = 0;\n"]] },
  noLiveReg: { "tools/qa-test-catalog.js": [
    ['  "test-455-six-bodies-live.js",\n', ""]] },
  noCatalog: { "tools/qa-test-catalog.js": [
    ['  "check-455-six-bodies.js",\n', ""]] },
  noLiveCases: { "tools/test-455-six-bodies-live.js": [
    ['    check("C1 5 次防死后标记归 0', '    check("C1X 5 次防死后标记归 0']] },
};
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
function read(rel) {
  let s = raw(rel);
  const inject = INJECT[REVERT]?.[rel];
  if (inject) for (const [from, to] of inject) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 锚点失效: ${rel} :: ${from.slice(0, 70)}`);
    s = s.replace(from, to);
  }
  return s;
}
const has = (p, t) => read(p).includes(t);
let pass = 0, total = 0;
const red = [];
function check(id, name, ok) {
  total += 1;
  if (ok) pass += 1;
  else { red.push(id); console.log(`❌ ${id} ${name}`); }
}

const core = read("src/original/tenri-ghoul-core.js");
const srcFiles = fs.readdirSync(path.join(ROOT, "src/original"))
  .filter(f => f.endsWith(".js"));

// A. 全库「生命值降为 0」路径都接免死统一入口。
const sites = [];
for (const f of srcFiles) {
  if (f === "hp-value.js" || f === "battle-damage-utils.js") continue;
  const lines = read("src/original/" + f).split("\n");
  lines.forEach((l, i) => {
    if (!l.includes("BattleHpValue.applyDamage(")) return;
    sites.push({ f, guarded: l.includes("SakuraRisaSkills?.preventDeath")
      || lines.slice(i + 1, i + 4).join(" ").includes("SakuraRisaSkills?.preventDeath") });
  });
}
check("A1", "全库 applyDamage 致死点无漏网（含 7 条生命流失直写路径）",
  sites.length >= 9 && sites.every(s => s.guarded));
check("A2", "三条主伤害链（hit / lifecycle / card-specials）都挂免死入口",
  has("src/original/battle-damage-hit.js", "window.SakuraRisaSkills?.preventDeath?.(state, target);")
  && has("src/original/battle-damage-lifecycle.js", "window.SakuraRisaSkills?.preventDeath?.(state, target);")
  && has("src/original/battle-card-specials.js", "window.SakuraRisaSkills?.preventDeath?.(state, target);"));

// B. 免死结算本体：判据 / 消耗 1 枚 / 恢复所有生命值 / 清死亡态。
check("B1", "判据：归属 + hp<=0 + 标记>0 + 未被时停，四条齐全",
  core.includes("if (!isGhoulUser(unit) || unit.hp > 0 || bodies(unit) <= 0 || stopped(unit)) return false;"));
check("B2", "消耗恰好 1 枚「女体」并实时刷新头像徽章",
  core.includes("unit.ghoulBodies = bodies(unit) - 1;")
  && core.includes("    badge(unit);"));
check("B3", "恢复「所有生命值」= BattleHpValue.maxHp，且同步 visualHp（单位卡不灰化）",
  core.includes("const maxHp = H?.maxHp?.(unit) ?? unit.maxHp ?? unit.stats?.maxHp ?? 500;")
  && core.includes("unit.hp = maxHp;")
  && core.includes("unit.visualHp = maxHp;"));
check("B4", "清死亡态 5 标记 + heal 浮字 + 消耗/回满战报",
  core.includes('"deathShown", "deathAnimationPending", "deferredDeathVisual"')
  && core.includes('"deathDiscarded", "storedDiscarded"].forEach(key => delete unit[key]);')
  && core.includes('pushFloat?.(state.battle, unit.uid, "heal", maxHp)')
  && core.includes("消耗1枚“女体”标记，防止死亡并恢复所有生命值"));

// C. 转发链与开局给标记。
check("C1", "SakuraRisaSkills → TenriInstituteSkills → TenriGhoulSkills → Core 转发完整",
  has("src/original/sakura-risa-skills.js", "window.TenriInstituteSkills?.preventDeath?.(state, unit)")
  && has("src/original/tenri-institute-skills.js", "window.TenriGhoulSkills?.preventDeath?.(state, unit)")
  && has("src/original/tenri-ghoul-skills.js", "preventDeath: (state, unit) => !!C()?.preventDeath?.(state, unit)"));
check("C2", "战斗开始获得 5 枚并写入 status 徽章（含 ally 合成少女）",
  core.includes("unit.ghoulBodies = 5;")
  && core.includes("isGhoulUser = u => isBoss(u) || isFusedAlly(u)")
  && core.includes("获得5枚“女体”标记"));
check("C3", "标记用尽后 UI 真实灰化：shownHp<=0 且无待复活兜底",
  has("src/original/ui-battle-units.js",
    "const isDead = shownHp <= 0 && !window.SakuraRisaSkills?.pendingRevival?.(unitData);"));

// D. 专项实机与登记。
check("D1", "护栏与专项实机均登记 QA catalog",
  has("tools/qa-test-catalog.js", '"check-455-six-bodies.js"')
  && has("tools/qa-test-catalog.js", '"test-455-six-bodies-live.js"'));
check("D2", "专项实机覆盖 11 类伤害 / 标记 0 真死 / 全军覆没 / 精确回满 / 一次只消耗 1 枚",
  ["实体【杀】牌伤害", "虚拟【杀】牌伤害", "技能载荷伤害", "直伤（无视护甲）",
    "混乱自伤（状态牌）", "地雷自伤（状态牌）", "死亡音波（生命流失）",
    "外神之眼自伤", "百眼魅魔自伤", "增援部队自伤", "榨取精华 hp-loss",
    "C1 5 次防死后标记归 0", "C4 全军覆没判定", "恢复「所有生命值」精确等于 maxHp",
    "一次伤害只走 1 次免死入口"].every(t =>
    has("tools/test-455-six-bodies-live.js", t)));

setImmediate(() => {
  console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
  console.log(`RESULT ${pass}/${total}`);
  if (!REVERT) { if (red.length) process.exit(1); return; }
  const EXPECT = {
    noHitGuard: ["A1", "A2"], noLifecycleGuard: ["A2"], noSpecialsGuard: ["A1", "A2"],
    noCoreBodiesGuard: ["B1"], noCoreConsume: ["B2"],
    noCoreMaxHp: ["B3"], noCoreVisual: ["B3"], noDeathClear: ["B4"],
    noForward: ["C1"], noBattleStart5: ["C2"],
    noLiveReg: ["D1"], noCatalog: ["D1"], noLiveCases: ["D2"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
});
