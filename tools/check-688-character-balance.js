// 688 全可玩角色属性按技能/定位重分配 + 怪锚守恒 + 神影手免淫气 + 术语零残留。
// 用户「把所有可玩角色属性调整一下，根据每名角色自身所有技能效果和定位调整，
// 别忘了前几天调整了怪物属性」「神影手追加效果：获得的杀牌不消耗淫气」
// 「检查有没有杀意2字错误的文案」。
// 653 口径：怪物属性由 GameDataCharacters 在推荐等级上限处的平均属性锚定
// （data-world.balanceEnemyStats），故四项 0 级总和必须守恒，648/649/659 的
// 怪物数值与难度倍率才不会被本轮角色调整连带改动。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const S = "src/original/";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const has = (s, x) => !!s && s.includes(x);
let pass = 0; const red = [];
const ck = (name, ok) => { if (ok) pass++; else red.push(name.slice(0, name.indexOf(" "))); };
const DATA = ["data-characters-core.js", "data-characters-extra.js",
  "data-future-characters.js", "data-new-characters.js", "data-dargalis.js",
  "data-virtual-dragon-sword.js", "data-chelsea.js", "data-emil.js",
  "data-roman.js", "data-muzan.js", "data-fused-girl.js", "data-ivandi.js",
  "data-characters.js"];
// 687 基线（42 名角色 0 级四项），REVERT 用内存替换模拟「未调整」形态。
const OLD = {
  lokar:[10,5,11,124], besta_doll:[7,10,11,96], manny:[10,10,13,124], miller:[10,10,11,138],
  nonoka:[5,10,11,118], loki:[10,5,11,144], flora:[10,5,16,96], wendy:[5,10,13,118],
  cadicis:[10,10,11,124], carlos:[10,5,13,110], bertis:[10,10,11,130], gerlot:[10,5,13,118],
  angelica:[10,5,11,154], luka:[10,5,13,130], elrana:[5,10,13,124], little_elrana:[10,10,11,110],
  ace:[10,5,11,130], nanali:[10,10,11,110], ophelia:[5,12,11,104], aileng:[10,10,13,124],
  besta:[7,12,9,96], catherine:[5,10,9,96], hitwell:[10,10,13,118], preshi:[10,10,11,112],
  mieryula:[8,4,10,104], sonia:[10,10,13,124], chiyo:[7,5,16,104], noa:[6,4,8,130],
  gerda:[10,10,13,138], hoshino_yi:[10,10,11,118], hoshino_kaiichi:[5,10,9,158],
  artina:[10,7,13,124], maria:[10,10,13,130], abe_karuna:[4,8,6,100],
  dargalis:[4,4,6,80], virtual_dragon_sword:[7,4,8,75], chelsea:[4,6,7,65],
  emil:[3,3,6,120], roman:[5,1,4,75], muzan:[3,4,3,72], fused_girl:[4,3,2,42], ivandi:[4,4,4,63],
};
const KEYS = ["attack", "magic", "speed", "maxHp"];
const inject = require("./check-688-injects.js");
const REVERT = process.env.REVERT;
const files = {};
DATA.forEach(f => files[f] = read(S + f));
files["character-progression.js"] = read(S + "character-progression.js");
files["data-world.js"] = read(S + "data-world.js");
files["chelsea-skills.js"] = read(S + "chelsea-skills.js");
files["battle-card-playability.js"] = read(S + "battle-card-playability.js");
files["battle-cards-system.js"] = read(S + "battle-cards-system.js");
files["battle-turn-state.js"] = read(S + "battle-turn-state.js");
files["battle-combat-attack-flow.js"] = read(S + "battle-combat-attack-flow.js");
files["data-chelsea.js"] = read(S + "data-chelsea.js");
if (REVERT && inject[REVERT]) inject[REVERT](files);

function load() {
  const ctx = { console, Math, Number, Object, Array, String, JSON, Set, Map };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of [...DATA, "character-progression.js"])
    vm.runInContext(files[f], ctx, { filename: f });
  // 只装配 data-world.js 里与怪物缩放有关的真实源码片段（对象字面量 + 方法体），
  // 避开大厅/副本装配对 GameEconomy 等十余个模块的依赖；不是重写实现。
  const w = files["data-world.js"];
  const rl = w.slice(w.indexOf("  recommendedLevels: Object.freeze({"), w.indexOf("  enemyBalance:"));
  const eb = w.slice(w.indexOf("  enemyBalance: Object.freeze({"), w.indexOf("  recommendedLevelText("));
  const fn = w.slice(w.indexOf("  balanceEnemyStats(groups) {"), w.indexOf("  lore:"));
  vm.runInContext(`window.GameDataWorld = { ${rl} ${eb} ${fn} };`, ctx, { filename: "data-world-balance.js" });
  return ctx;
}
const ctx = load();
const chars = ctx.window.GameDataCharacters;
const P = ctx.window.CharacterProgression;
const stat = (c, k) => Number(c.stats[k]) || 0;
const sum = k => chars.reduce((n, c) => n + stat(c, k), 0);

ck("A1 42 名可玩角色全部装配、四项为整数且每名至少一项与 687 基线不同",
  chars.length === 42 && KEYS.every(k => chars.every(c => Number.isInteger(stat(c, k))))
  && chars.every(c => KEYS.some(k => stat(c, k) !== OLD[c.id][KEYS.indexOf(k)])));
const BASE = { attack: 323, magic: 311, speed: 433, maxHp: 4670 };
ck("A2 四项 0 级总和守恒＝687 基线（怪锚 reference 不变）",
  KEYS.every(k => sum(k) === BASE[k]));
ck("A3 648/649/659 怪物压力系数与难度倍率一字未动",
  has(files["data-world.js"], "normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 }")
  && has(files["data-world.js"], "elite: { hp: 2.56, attack: 1.0, magic: 1.0, speed: 1.0 }")
  && has(files["data-world.js"], "boss: { hp: 3.84, attack: 1.1, magic: 1.1, speed: 1.05 }")
  && has(files["data-world.js"], "balanceEnemyStats(groups)"));
// 真实 balanceEnemyStats：同一组假怪物在「当前角色表」与「687 基线角色表」下必须逐只同值。
ck("A4 真实怪物缩放链在角色调整前后逐只同值（怪物属性未被连带改动）", (() => {
  const W = ctx.window.GameDataWorld, levels = W.recommendedLevels;
  const id = Object.keys(levels)[0], range = levels[id];
  if (!range) return false;
  const groups = { [id]: [
    { type: "normal", hp: 100, attack: 10, magic: 10, speed: 10 },
    { type: "elite", hp: 200, attack: 20, magic: 20, speed: 20 },
    { type: "boss", hp: 300, attack: 30, magic: 30, speed: 30 },
  ] };
  const now = W.balanceEnemyStats(groups)[id];
  const old = JSON.parse(JSON.stringify(chars));
  chars.forEach(c => KEYS.forEach(k => { c.stats[k] = OLD[c.id][KEYS.indexOf(k)]; }));
  const before = W.balanceEnemyStats(groups)[id];
  chars.forEach((c, i) => KEYS.forEach(k => { c.stats[k] = old[i].stats[k]; }));
  return JSON.stringify(now) === JSON.stringify(before);
})());
// 按技能/定位分层：物理核心高攻、辅助低攻；魔力核心高魔；承伤核心高血；先手型高速。
const by = id => chars.find(c => c.id === id);
ck("A5 攻击力按「实体杀/攻击力结算」定位分化（物理核心 ≥ 辅助 +3）",
  ["lokar", "loki", "angelica", "roman"].every(id => by(id).stats.attack >= by("nonoka").stats.attack + 3)
  && by("roman").stats.attack === 7 && by("mieryula").stats.attack === 8);
ck("A6 魔力按「治疗/魔法结算/魔力值伤害」定位分化（魔力核心 ≥ 纯物理 +6）",
  ["ophelia", "besta", "elrana", "wendy", "nonoka", "catherine", "hoshino_yi", "hitwell", "besta_doll"]
    .every(id => by(id).stats.magic >= by("muzan").stats.magic + 6)
  && by("ophelia").stats.magic === 12 && by("besta").stats.magic === 12
  && by("hoshino_yi").stats.magic === 11 && by("besta_doll").stats.magic === 11
  && by("hitwell").stats.magic === 11 && by("emil").stats.magic === 4);
ck("A7 生命按「承伤/护驾/换血」定位分化（坦克 ≥ 脆皮 +90）",
  by("angelica").stats.maxHp >= by("chelsea").stats.maxHp + 90
  && by("hoshino_kaiichi").stats.maxHp === 158
  && by("fused_girl").stats.maxHp === 42);
ck("A8 速度按「先手/追击/极速」定位分化（速度型 ≥ 站桩 +14）",
  by("flora").stats.speed >= by("fused_girl").stats.speed + 14
  && by("flora").stats.speed === 17 && by("chiyo").stats.speed === 17
  && by("aileng").stats.speed === 14);
ck("A9 631 满级极值锚不漂移（878 血 / 123 攻 / 122 速 / 双 127 魔）", (() => {
  const rows = chars.map(c => ({ id: c.id, ...P.statsAt(c, 30) }));
  const top = k => [...rows].sort((a, b) => b[k] - a[k])[0];
  return top("maxHp").id === "hoshino_kaiichi" && top("maxHp").maxHp === 878
    && top("attack").id === "mieryula" && top("attack").attack === 123
    && top("speed").speed === 122
    && rows.filter(x => x.magic === 127).map(x => x.id).includes("ophelia")
    && rows.filter(x => x.magic === 127).map(x => x.id).includes("besta");
})());
ck("A10 神影手获得的【杀】牌不消耗淫气：名单 / 聚合判据 / 离手即清 / 打出消费 / 回合清零",
  has(files["data-chelsea.js"], "你以此法获得的【杀】牌不消耗淫气")
  && has(files["chelsea-skills.js"], "(b.chelseaPhantomSlashUids ||= []).push(card.uid)")
  && has(files["chelsea-skills.js"], "function releasePhantomSlash(b, card)")
  && has(files["chelsea-skills.js"], "if (isChelsea(from)) list.forEach")
  && has(files["chelsea-skills.js"], "function noIntentCost(actor, card)")
  && has(files["battle-card-playability.js"], "window.ChelseaSkills?.noIntentCost?.(actor, card)")
  && has(files["battle-cards-system.js"], "releasePhantomSlash?.(b, card)")
  && has(files["battle-combat-attack-flow.js"], "releasePhantomSlash?.(state?.battle, card)")
  && has(files["battle-turn-state.js"], "b.chelseaPhantomSlashUids = []")
  && !has(files["battle-cards-system.js"], "delete landed._chelseaPhantomSlash")
  && !has(files["chelsea-skills.js"], "noIntentCost: true"));
ck("A11 玩家可见范围零「杀意」错误文案（产品源码 / publish / bundle / 公告）", (() => {
  const dirs = ["src/original", "publish"];
  const scan = dir => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })
    .flatMap(e => e.isDirectory() ? scan(path.join(dir, e.name))
      : e.name.endsWith(".js") || e.name.endsWith(".html") || e.name.endsWith(".css")
        || e.name.endsWith(".md") ? [read(path.join(dir, e.name))] : []);
  const hits = [...scan("src/original"), ...scan("publish"),
    ...Object.values(files).filter(x => typeof x === "string")]
    .filter(s => s.includes("杀意"));
  return hits.length === 0;
})());
const EXPECTED = inject.expected[REVERT];
if (REVERT) {
  const ok = EXPECTED && red.length === EXPECTED.length
    && EXPECTED.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${EXPECTED}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  red.forEach(x => console.log("❌ " + x));
  console.log(`688 全角色属性 / 怪锚守恒 / 神影手免淫气 / 术语护栏  ${pass} / 11`);
  if (red.length) process.exit(1);
}
