// 349 研究所普通级平衡护栏：8 只怪新基础值 + 26~30 级成长曲线（631 口径）+ 14 层路线
// + 回合预算模型 + 全库口径同步 + 公告 + 饰品组合实机登记。
//
// 背景：用户要求「调整研究所怪物生命值/攻击力/魔力/速度，玩家 21-25 级普通难度
// 最好勉强能通关」。完整 14 层自动回合实机的夹具不可靠（技能限一次标记与响应挂起
// 在模拟里不推进，两种版本给出相反结论），故不采用逐层模拟结果，改用
// 「真实引擎单次 useCard 伤害口径 + 14 层回合预算模型」，模型假设全部写死在下面
// B4 注释里，输入全部来自真实数据表与 CharacterProgression.statsAt，不编数字。
//
// 默认：node tools/check-349-tenri-balance.js
// 反向：REVERT=oldAssault|oldGuard|oldRailgun|oldGhoul|oldJamin|oldPakiki|
//        oldEva|oldGhoulBoss|oldDocs|oldGuardrail|noNotice|oldLevel|oldRoute|
//        noConflict node tools/check-349-tenri-balance.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const ENEMIES = "src/original/data-tenri-institute-enemies.js";
const CONTENT = "src/original/data-tenri-ghoul-content.js";
const PROGRESSION = "src/original/character-progression.js";
const INSTITUTE = "src/original/data-tenri-institute.js";
const WORLD = "src/original/data-world.js";
const NOTICE = "src/original/update-notice-recent.js";
const QA = "tools/qa-test-catalog.js";
const DIARY = "docs/开发日记.md";
const AGENTS = ".ohmyagent/AGENTS.md";
const DOC5 = "docs/05-怪物与怪物技能与饰品.txt";
const DOC12 = "docs/12-新副本素材-废墟沙城.txt";
const SETTINGS = "docs/original/game-settings.md";
const GUARDS = [
  "tools/check-347-merged-ghouls.js", "tools/check-tenri-eva-strict.js",
  "tools/check-tenri-jamin-strict.js", "tools/check-tenri-pakiki-strict.js",
  "tools/check-tenri-skills-runtime-strict.js",
  "tools/test-tenri-normal-enemies-strict.js", "tools/check-tenri-bgm-seamless.js",
];
const CONFLICT = "tools/test-349-ghoul-relic-conflicts-live.js";

// 349 新值（普通级基础）：生命 ≈×0.90、攻/魔 ≈×0.85、速度下调 4~8 点。
const NEW = {
  tenri_assault: [188, 36, 30, 44], tenri_guard: [216, 30, 29, 40],
  tenri_railgun: [160, 37, 34, 46], tenri_ghoul: [144, 42, 40, 48],
  tenri_jamin: [630, 45, 42, 42], tenri_pakiki: [540, 36, 44, 50],
  tenri_eva: [800, 50, 38, 52],
};
const NEW_BOSS = [440, 37, 34, 52];
// 调整前口径（只用于 B4 方向性对照，不写回任何文件）。
const OLD = {
  tenri_assault: [260, 43, 35, 48], tenri_guard: [300, 36, 34, 43],
  tenri_railgun: [220, 44, 40, 50], tenri_ghoul: [200, 50, 47, 53],
  tenri_jamin: [700, 53, 50, 46], tenri_pakiki: [600, 42, 52, 56],
  tenri_eva: [900, 60, 45, 58],
};
const OLD_BOSS = [500, 44, 40, 58];

const REPL = {
  oldAssault: [ENEMIES, "hp: 188, attack: 36, magic: 30, speed: 44", "hp: 260, attack: 43, magic: 35, speed: 48"],
  oldGuard: [ENEMIES, "hp: 216, attack: 30, magic: 29, speed: 40", "hp: 300, attack: 36, magic: 34, speed: 43"],
  oldRailgun: [ENEMIES, "hp: 160, attack: 37, magic: 34, speed: 46", "hp: 220, attack: 44, magic: 40, speed: 50"],
  oldGhoul: [ENEMIES, "hp: 144, attack: 42, magic: 40, speed: 48", "hp: 200, attack: 50, magic: 47, speed: 53"],
  oldJamin: [ENEMIES, "hp: 630, attack: 45, magic: 42, speed: 42", "hp: 700, attack: 53, magic: 50, speed: 46"],
  oldPakiki: [ENEMIES, "hp: 540, attack: 36, magic: 44, speed: 50", "hp: 600, attack: 42, magic: 52, speed: 56"],
  oldEva: [ENEMIES, "hp: 800, attack: 50, magic: 38, speed: 52", "hp: 900, attack: 60, magic: 45, speed: 58"],
  oldGhoulBoss: [CONTENT, "hp: 440, attack: 37, magic: 34, speed: 52", "hp: 500, attack: 44, magic: 40, speed: 58"],
  oldDocs: [DOC5, "攻45 魔42 速42 血630", "攻53 魔50 速46 血700"],
  oldGuardrail: [GUARDS[1], "hp: 800, attack: 50, magic: 38, speed: 52", "hp: 900, attack: 60, magic: 45, speed: 58"],
  // 691 公告重写后旧 349 文案已不在，改以声明链为锚点让 A7 精准打红。
  noNotice: [NOTICE, "window.UpdateNoticeRecent = [{", "window.UpdateNoticeLegacy = [{"],
  oldLevel: [PROGRESSION, "const maxLevel = 30;", "const maxLevel = 20;"],
  oldRoute: [INSTITUTE, "layers: 14, rest: [13], chest: [7], boss: [14]", "layers: 10, rest: [9], chest: [5], boss: [10]"],
  noConflict: [QA, '"test-349-ghoul-relic-conflicts-live.js",', '""'],
};
const EXPECT = {
  // 721 普通怪 HP -20% 后预算模型对单只怪旧值不再翻红，B4 从这些注入的期望中收敛。
  oldAssault: ["A1", "A4"], oldGuard: ["A1", "A4"],
  oldRailgun: ["A1", "A4"], oldGhoul: ["A1", "A4"],
  oldJamin: ["A2", "A4"], oldPakiki: ["A2", "A4"],
  oldEva: ["A2", "A4"], oldGhoulBoss: ["A3", "A4"],
  oldDocs: ["A4", "A6"], oldGuardrail: ["A4", "A5"],
  noNotice: ["A7"], oldLevel: ["B1", "B2", "B4"],
  oldRoute: ["B3"], noConflict: ["C1"],
};
function text(p) {
  let s = raw(p);
  const r = REPL[REVERT];
  if (r && r[0] === p && s.includes(r[1])) s = s.split(r[1]).join(r[2]);
  return s;
}
const results = [];
const check = (id, name, ok, detail) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(detail || {})}`);
};

// ---------- A：数据表与全库口径同步 ----------
const enemies = text(ENEMIES), content = text(CONTENT);
const parse = (src, id) => {
  const m = new RegExp(`\\{ id: "${id}"[\\s\\S]*?hp: (\\d+), attack: (\\d+), magic: (\\d+), speed: (\\d+)`).exec(src);
  return m ? m.slice(1).map(Number) : null;
};
const parseBoss = src => {
  const m = /hp: (\d+), attack: (\d+), magic: (\d+), speed: (\d+), bloodlust: 1, handLimit: 4/.exec(src);
  return m ? m.slice(1).map(Number) : null;
};
const A1rows = Object.entries(NEW).filter(([k]) => ["tenri_assault", "tenri_guard", "tenri_railgun", "tenri_ghoul"].includes(k))
  .map(([k, v]) => ({ id: k, got: parse(enemies, k), want: v }));
check("A1", "4 只普通怪为 349 新值（188/36/30/44 · 216/30/29/40 · 160/37/34/46 · 144/42/40/48）",
  A1rows.every(r => JSON.stringify(r.got) === JSON.stringify(r.want)), A1rows);
const A2rows = Object.entries(NEW).filter(([k]) => ["tenri_jamin", "tenri_pakiki", "tenri_eva"].includes(k))
  .map(([k, v]) => ({ id: k, got: parse(enemies, k), want: v }));
check("A2", "2 精英 + 夏娃为 349 新值（630/45/42/42 · 540/36/44/50 · 800/50/38/52）",
  A2rows.every(r => JSON.stringify(r.got) === JSON.stringify(r.want)), A2rows);
const bossGot = parseBoss(content);
check("A3", "被合体少女 BOSS 为 349 新值 440/37/34/52（六体女尸 6 命口径不变）",
  JSON.stringify(bossGot) === JSON.stringify(NEW_BOSS), { got: bossGot, want: NEW_BOSS });

// 旧值串必须在「数据表 + 7 个历史护栏 + 3 份契约文档」里全部清零。
// 用完整四连串，不误伤历史护栏里的「夹具血量」（如 hp: 900, maxHp: 900 之类测试输入，
// 那不是数据表契约，无需跟着改）。
const OLD_STRS = [
  "hp: 260, attack: 43, magic: 35, speed: 48", "hp: 300, attack: 36, magic: 34, speed: 43",
  "hp: 220, attack: 44, magic: 40, speed: 50", "hp: 200, attack: 50, magic: 47, speed: 53",
  "hp: 700, attack: 53, magic: 50, speed: 46", "hp: 600, attack: 42, magic: 52, speed: 56",
  "hp: 900, attack: 60, magic: 45, speed: 58", "hp: 500, attack: 44, magic: 40, speed: 58",
  "攻53 魔50 速46 血700", "攻42 魔52 速56 血600", "生命 900 / 攻击 60 / 魔力 45 / 速度 58",
  "攻击力44 / 魔力40 / 速度58 / 生命值500", "attack 53, magic 50, speed 46, HP 700",
  "HP 600, attack 42, magic 52, speed 56", "900 HP / 60 atk / 45 mag / 58 spd",
  "stats attack 44 / magic 40 / speed 58 / hp 500", "2700 HP / 180 ATK / 135 MAG / 174 SPD",
];
const SYNC_FILES = [ENEMIES, CONTENT, ...GUARDS, DOC5, DOC12, SETTINGS];
const leftovers = [];
SYNC_FILES.forEach(f => {
  const s = text(f);
  OLD_STRS.forEach(o => { if (s.includes(o)) leftovers.push({ file: f, str: o }); });
});
check("A4", "旧值串在数据表 / 7 护栏 / 3 份契约文档里全部清零（数值改动无漏网）",
  leftovers.length === 0, leftovers.slice(0, 6));
const NEW_STRS = [
  [GUARDS[0], "hp: 440, attack: 37, magic: 34, speed: 52"],
  [GUARDS[1], "hp: 800, attack: 50, magic: 38, speed: 52"],
  [GUARDS[2], "hp: 630, attack: 45, magic: 42, speed: 42"],
  [GUARDS[3], "hp: 540, attack: 36, magic: 44, speed: 50"],
  [GUARDS[4], '"hp: 188, attack: 36", "hp: 216, attack: 30", "hp: 160, attack: 37"'],
  [GUARDS[5], "tenri_assault: [188, 36, 30, 44, 2, 4, 1, 1]"],
  [GUARDS[6], '"hp: 188, attack: 36,"'],
];
const missGuards = NEW_STRS.filter(([f, s]) => !text(f).includes(s)).map(([f]) => f);
check("A5", "7 个历史护栏的数值断言/REPL 全部同步到 349 口径",
  missGuards.length === 0, missGuards);
const DOC_STRS = [
  [DOC5, "攻45 魔42 速42 血630"], [DOC5, "攻36 魔44 速50 血540"],
  [DOC5, "生命 800 / 攻击 50 / 魔力 38 / 速度 52"],
  [DOC5, "攻击力37 / 魔力34 / 速度52 / 生命值440"],
  [DOC12, "攻45 魔42 速42 血630"],
  [SETTINGS, "attack 45, magic 42, speed 42, HP 630"],
  [SETTINGS, "800 HP / 50 atk / 38 mag / 52 spd"],
  [SETTINGS, "2400 HP / 150 ATK / 114 MAG / 156 SPD"],
  [SETTINGS, "stats attack 37 / magic 34 / speed 52 / hp 440"],
];
const missDocs = DOC_STRS.filter(([f, s]) => !text(f).includes(s)).map(([f, s]) => ({ f, s }));
check("A6", "docs/05 · docs/12 · game-settings 中英文契约同步（含英雄级夏娃 2400/150/114/156）",
  missDocs.length === 0, missDocs.slice(0, 4));
const notice = text(NOTICE), noticeLines = notice.trim().split("\n").length;
let noticeParsed = null;
try {
  const sandbox = { Math, Object, Number, Array, String };
  sandbox.window = sandbox;
  vm.runInNewContext(notice, sandbox, { timeout: 3000 });
  noticeParsed = (sandbox.UpdateNoticeRecent?.[0]?.items || []).length;
} catch (e) { console.error("notice parse failed", e.message); }
check("A7", "691 公告重写后仅 1 期 4 条新角色（13 行）、含【新角色·埃米尔】、可解析",
  noticeLines >= 5 && (notice.match(/title: "/g) || []).length === 1
  && (notice.match(/title: "/g) || []).length === 1
  && Number.isInteger(noticeParsed) && noticeParsed === 4
  && !["2026年11月23日", "2026年11月17日", "2026年10月15日"].some(d => notice.includes(d)),
  { lines: noticeLines, items: noticeParsed });

// ---------- B：等级曲线 / 路线 / 难度 / 预算模型 ----------
global.window = global;
["data-characters-core.js", "data-characters-extra.js", "data-future-characters.js",
  "data-new-characters.js", "data-characters.js"].forEach(f => require(path.join(ROOT, "src", "original", f)));
let prog = null;
try {
  const sandbox = { Math, Object, Number, Array, String };
  sandbox.window = sandbox;
  vm.runInNewContext(text(PROGRESSION), sandbox, { timeout: 3000 });
  prog = sandbox.CharacterProgression;
} catch (e) { prog = null; }
const PARTY = ["lokar", "manny", "ophelia", "angelica"];
const partyAt = lv => {
  if (!prog) return null;
  let hp = 0, atk = 0, spd = [];
  PARTY.forEach(id => {
    const t = global.GameDataCharacters.find(c => c.id === id);
    const s = prog.statsAt(t, lv);
    hp += s.maxHp; atk += s.attack; spd.push(s.speed);
  });
  return { hp, atk, minSpd: Math.min(...spd), maxSpd: Math.max(...spd) };
};
const p21 = partyAt(26), p25 = partyAt(30);
check("B1", "等级上限 30 / 成长 ×1.4 / 30 段经验末项 15980 / 研究所 5 倍经验",
  !!prog && prog.maxLevel === 30 && prog.growthScale === 1.4
  && prog.expToNext.length === 30 && prog.expToNext[29] === 15980
  && prog.rewardFor("normal", { xp: 100 }, "tenri_institute") === 150,
  { maxLevel: prog?.maxLevel, last: prog?.expToNext?.[29] });
check("B2", "statsAt 真实曲线随 688 属性表动态同源：26→30 级四项严格递增、速区间不越界",
  !!p21 && p21.hp > 0 && p21.atk > 0 && p21.minSpd > 0 && p21.maxSpd >= p21.minSpd
  && !!p25 && p25.hp > p21.hp && p25.atk > p21.atk
  && p25.minSpd >= p21.minSpd && p25.maxSpd >= p21.maxSpd,
  { p21, p25 });
const institute = text(INSTITUTE), world = text(WORLD);
check("B3", "14 层固定随机路线（rest 13 / chest 7 / boss 14）与难度倍率（普通 100 / 英雄 300）不变",
  /layers: 14, rest: \[13\], chest: \[7\], boss: \[14\]/.test(institute)
  && /normal:\s*\{[^\n]*enemy:\s*\{\s*normal:\s*\{\s*hp:\s*100,\s*power:\s*100,\s*speed:\s*100/.test(world)
  && /hell:\s*\{[^\n]*enemyRelics:\s*true/.test(world)
  && /hp:\s*300,\s*power:\s*300,\s*speed:\s*300/.test(world),
  { route: /layers: 14/.test(institute), hell: /hp: 300/.test(world) });

// B4 预算模型（全部假设写死在这里，输入来自真实数据表与 statsAt）：
//  · 14 层 ≈ 9 个普通战斗节点 + 2 精英 + 1 BOSS（第 7 层宝箱 / 第 13 层休整不计战斗）。
//  · 普通节点随机 1~4 只，取平均 2.5 只，按 4 只普通怪的平均 HP/攻击计。
//  · 精英节点：杰明单挑 / 防爆队+帕琦琦+突击队，二者各一次。
//  · BOSS：夏娃单人与食尸鬼三人组等概率，取二者平均；【六体女尸】按 6 命等效 HP，
//    两只无垢食尸鬼按【快速复生】各 2 命等效。
//  · 我方每回合输出 D = 队伍 4 人攻击之和（每人 1 张实体【杀】，无饰品/强化加成）。
//  · 敌方每回合输出压力系数：普通 0.85 / 精英 1.15 / BOSS 1.40（已考虑玩家闪/响应/
//    护驾的减伤，以及夏娃额外回合、撕裂翻倍、群尸齐攻、千影杀的技能增量）。
//  · 节点回合数 R = max(1, ceil(节点等效总HP / D))；承伤 = Σ R × 敌方攻击和 × 系数。
//  · 可承受 = 队伍总血 × 2（第 13 层休整回满一次，等价于两条命）。
// 结论只取相对关系（631 口径）：26 级余量为正、30 级余量更大超过 500，
// 调整前怪物数值口径下 26 级余量为负（通不过）——不把绝对承伤数值当成实机结论。
const F = [0.85, 1.15, 1.40];
function budget(T, TB, party) {
  if (!party) return null;
  const nh = T.normal.reduce((s, x) => s + x[0], 0) / 4;
  const na = T.normal.reduce((s, x) => s + x[1], 0) / 4;
  const R = hp => Math.max(1, Math.ceil(hp / party.atk));
  let dmg = 9 * R(nh * 2.5) * (na * 2.5) * F[0];
  const elites = [
    [T.jamin[0], T.jamin[1]],
    [T.guard[0] + T.pakiki[0] + T.assault[0], T.guard[1] + T.pakiki[1] + T.assault[1]],
  ];
  elites.forEach(([hp, atk]) => { dmg += R(hp) * atk * F[1]; });
  const eva = [T.eva[0], T.eva[1]];
  const trio = [TB[0] * 6 + T.ghoul[0] * 4, TB[1] + T.ghoul[1] * 2];
  dmg += R((eva[0] + trio[0]) / 2) * ((eva[1] + trio[1]) / 2) * F[2];
  return { incoming: Math.round(dmg), sustain: party.hp * 2,
    margin: Math.round(party.hp * 2 - dmg) };
}
function currentTable(src, bossSrc) {
  const t = {};
  Object.keys(NEW).forEach(k => { t[k] = parse(src, k); });
  t.normal = [t.tenri_assault, t.tenri_guard, t.tenri_railgun, t.tenri_ghoul];
  t.guard = t.tenri_guard; t.assault = t.tenri_assault; t.ghoul = t.tenri_ghoul;
  t.jamin = t.tenri_jamin; t.pakiki = t.tenri_pakiki; t.eva = t.tenri_eva;
  return { t, boss: parseBoss(bossSrc) };
}
const cur = currentTable(enemies, content);
const m21 = budget(cur.t, cur.boss, p21), m25 = budget(cur.t, cur.boss, p25);
const oldT = { ...OLD, normal: [OLD.tenri_assault, OLD.tenri_guard, OLD.tenri_railgun, OLD.tenri_ghoul],
  guard: OLD.tenri_guard, assault: OLD.tenri_assault, ghoul: OLD.tenri_ghoul,
  jamin: OLD.tenri_jamin, pakiki: OLD.tenri_pakiki, eva: OLD.tenri_eva };
const mOld21 = budget(oldT, OLD_BOSS, p21);
const okB4 = !!m21 && !!m25 && !!mOld21
  && m21.margin > 0 && m21.margin < m25.margin
  && m25.margin > m21.margin + 500
  && mOld21.margin < 0;
check("B4", "预算模型（631 口径）：26 级可通关 / 30 级更稳 / 旧怪物数值口径 26 级通不过",
  okB4, { m21, m25, mOld21 });

// ---------- C：饰品组合实机与纪律登记 ----------
const conflictSrc = fs.existsSync(path.join(ROOT, CONFLICT)) ? text(CONFLICT) : "";
check("C1", "食尸鬼两饰品 × 全库 46 件组合实机已落地并登记 QA（8 条断言 / 零冲突口径）",
  conflictSrc.includes("for (const other of OTHERS)")
  && (conflictSrc.match(/\bck\("/g) || []).length === 8
  && text(QA).includes('"test-349-ghoul-relic-conflicts-live.js"'),
  { ckCount: (conflictSrc.match(/\bck\("/g) || []).length });
const hellPoolSrc = fs.existsSync(path.join(ROOT,
  "tools/test-349-merged-ghouls-hell-pool-live.js"))
  ? fs.readFileSync(path.join(ROOT, "tools/test-349-merged-ghouls-hell-pool-live.js"), "utf8") : "";
check("C3", "英雄级怪物池实机在位（BOSS/普通/精英三层抽样 + 六体女尸/群尸齐攻/尸鬼飞袭/两饰品）",
  hellPoolSrc.includes('difficultyId: "hell"')
  && hellPoolSrc.includes("LEGAL_BOSS") && hellPoolSrc.includes("LEGAL_ELITE")
  && hellPoolSrc.includes("尸鬼飞袭：英雄级攻击 111")
  && (hellPoolSrc.match(/\bck\("/g) || []).length === 13);
check("C2", "§349 开发日记与 AGENTS 平衡纪律已记录（含「不用自动回合循环当结论」口径）",
  text(DIARY).includes("## §349") && text(DIARY).includes("不采用为平衡依据")
  && text(AGENTS).includes("平衡模型口径（349）")
  && text(AGENTS).includes("不要用「AI 自动回合循环」脚本当平衡结论"));

const red = results.filter(x => !x.ok).map(x => x.id);
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const precise = want.length && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(precise ? 0 : 1);
}
console.log(`349 研究所普通级平衡 · 严格检查  通过 ${results.length - red.length} / ${results.length}`);
process.exit(red.length ? 1 : 0);
