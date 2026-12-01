// 322 三项修复严格检查：
//  A 离子导弹描述/悬停/文档不再写「敌方满点自动发动」等触发方式
//  B 贪食之梦收敌方手牌改标准 giveCards（敌人头像 → 帕琦琦头像的飞牌）
//  C 快乐属性伤害真的出现粉色爱心飘字 + 爱心粒子（此前 CSS 从未命中）
// 静态契约 + vm 真实装配 TenriPakikiSkills / BattleDamageFX 跑关键链路 + 7 组 REVERT。
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const REPL = {
  copyBack: ["src/original/data-tenri-institute-enemies.js",
    '发动后蓄力点清零。",',
    '发动后蓄力点清零。敌方满点自动发动。",'],
  // 324：头像旁徽章已整体取消，反向验证改为「注回 badge」。
  tooltipBack: ["src/original/tenri-jamin-charge-icon.js",
    "return { MAX, PATH, svg };",
    'return { MAX, PATH, svg, badge: () => "<span>" };'],
  flyBack: ["src/original/tenri-pakiki-core.js",
    'type: "giveCards", fromUid: unit.uid',
    'type: "gainCards", uid: pakiki.uid'],
  flyFieldsBack: ["src/original/tenri-pakiki-core.js",
    "      toUid: pakiki.uid, toSide: pakiki.side,\n      count: cards.length",
    "      count: cards.length"],
  floatClassBack: ["src/original/battle-float-numbers.js",
    '+ (pleasureHit ? " damage-type-pleasure" : "")',
    '+ ""'],
  heartParticleBack: ["src/original/battle-damage-fx.js",
    '    else if (type === "pleasure") particles(root, "damage-heart", critical ? 7 : 5);\n',
    ""],
  cssBack: ["publish/battle-damage-fx.css",
    ".float-num.damage-magic.damage-type-pleasure { color: #ff87c8;",
    ""],
};
const EXPECT = {
  copyBack: ["A"], tooltipBack: ["A"],
  flyBack: ["B"], flyFieldsBack: ["B"],
  floatClassBack: ["C"], heartParticleBack: ["C"], cssBack: ["C"],
};

function text(p) {
  let s = raw(p);
  if (REVERT && REPL[REVERT] && REPL[REVERT][0] === p) {
    const [, from, to] = REPL[REVERT];
    if (!s.includes(from)) throw new Error(`REVERT 锚点未命中 ${p}: ${from.slice(0, 40)}`);
    s = s.replace(from, to);
  }
  return s;
}

const results = [];
const check = (g, n, ok, detail) => results.push({ g, n, ok: !!ok, d: detail });

const data = text("src/original/data-tenri-institute-enemies.js");
const icon = text("src/original/tenri-jamin-charge-icon.js");
const core = text("src/original/tenri-pakiki-core.js");
const floats = text("src/original/battle-float-numbers.js");
const fx = text("src/original/battle-damage-fx.js");
const css = text("publish/battle-damage-fx.css");
const d05 = text("docs/05-怪物与怪物技能与饰品.txt");
const d12 = text("docs/12-新副本素材-废墟沙城.txt");
const en = text("docs/original/game-settings.md");
const notice = text("src/original/update-notice-recent.js");
const agents = raw(".ohmyagent/AGENTS.md");
const line = (p, key) => (p.split("\n").find(l => l.includes(key)) || "");

// ---------- A 文案 ----------
const missile = line(data, 'name: "离子导弹"');
check("A", "A1 离子导弹技能描述不写任何触发方式（自动/点击都不写）",
  /蓄力技 0\/4/.test(missile) && /发动后蓄力点清零。/.test(missile)
  && !/自动发动|点击勾玉|玩家侧点击|点击发动/.test(missile));
check("A", "A2 docs/05 / docs/12 技能行同步删除触发方式",
  !/自动发动|点击勾玉/.test(line(d05, "【离子导弹】"))
  && !/自动发动|点击勾玉/.test(line(d12, "【离子导弹】"))
  && /发动后蓄力点清零。/.test(line(d05, "【离子导弹】")));
check("A", "A3 英文副本无 fires automatically / clicks / clickable",
  !/fires automatically|clicks the magatama|clickable at 4/.test(line(en, "离子导弹"))
  && /The magatama \(勾玉\) skill icon shows N\/4/.test(en));
check("A", "A4 324 头像旁蓄力徽章整体取消：模块只剩 SVG，无 badge/title/触发式悬停",
  !/自动发动|点击发动|data-jamin-charge|jamin-charge-skill/.test(icon)
  && !/function badge/.test(icon)
  && /return \{ MAX, PATH, svg \};/.test(icon));
check("A", "A5 公告仍 149 行、含 322 修正说明且不残留旧触发短语",
  notice.trimEnd().split("\n").length === 149
  && notice.includes("322 修正")
  && !/敌方满点自动发动|AI 将自动发动/.test(notice));
check("A", "A6 AGENTS 写入 322 表现层易错点（描述/移牌/飘字三条）",
  agents.includes("322 表现层易错点")
  && /giveCards/.test(agents) && /damage-magic/.test(agents));

// ---------- B 飞牌 ----------
check("B", "B1 collectFood 推 giveCards 而非 gainCards，且只推一条",
  /type: "giveCards", fromUid: unit\.uid/.test(core)
  && !/type: "gainCards"/.test(core)
  && (core.match(/animQueue\?\.push\(\{/g) || []).length === 1);
check("B", "B2 标准字段齐备 fromUid/fromSide/toUid/toSide + count/cards/stagger",
  /fromUid: unit\.uid, fromSide: unit\.side,/.test(core)
  && /toUid: pakiki\.uid, toSide: pakiki\.side,/.test(core)
  && /count: cards\.length, cards, stagger: 0/.test(core));
check("B", "B3 0 张牌不推空动画；仍同步状态牌/获得牌被动/失去手牌钩子",
  /if \(cards\.length\) state\?\.battle\?\.animQueue\?\.push/.test(core)
  && /NoaCharmSkills\?\.onHandGained\?\./.test(core)
  && /BattleCards\?\.syncStatusCards\?\.\(pakiki\)/.test(core)
  && /BattleCards\?\.afterHandLost\?\.\(state\?\.battle, unit\)/.test(core));
check("B", "B4 动画处理器对 giveCards 走 avatarEnd → avatarEnd（角色间移牌）",
  /avatarEnd\(event\.fromUid, event\.fromSide\)/.test(raw("src/original/battle-effect-card-transfers.js"))
  && /avatarEnd\(event\.toUid, event\.toSide\)/.test(raw("src/original/battle-effect-card-transfers.js"))
  && /event\.type === "giveCards"/.test(raw("src/original/battle-effect-event-runner.js")));
// vm：真实装配帕琦琦模块跑 collectFood，逐字段核对动画事件。
{
  const Ctx = { console, setTimeout, clearTimeout };
  Ctx.window = Ctx; Ctx.globalThis = Ctx; vm.createContext(Ctx);
  Ctx.BattleLog = { add: () => {} };
  Ctx.BattleLines = { skill: () => {} };
  Ctx.RelicSystem = { hasEquipped: () => false };
  Ctx.BattleCards = { putMany: () => {}, put: () => {},
    syncStatusCards: () => {}, afterHandLost: () => {} };
  for (const f of ["tenri-pakiki-core-helpers.js", "tenri-pakiki-core.js", "tenri-pakiki-cards.js",
    "tenri-pakiki-combat.js", "tenri-pakiki-skills.js"]) {
    vm.runInContext(text("src/original/" + f), Ctx, { filename: f });
  }
  const mk = (uid, side, extra) => Object.assign({ uid, side, name: uid, ref: uid,
    hp: 300, maxHp: 300, statuses: [], hand: [], battleRelics: [],
    stats: { attack: 40, magic: 52, speed: 30 } }, extra);
  const p = mk("p", "enemy", { ref: "tenri_pakiki", name: "帕琦琦", pakikiFood: true });
  const a = mk("a", "ally", { pakikiFood: true, statuses: ["食能"],
    hand: [{ name: "敌牌1", type: "slash" }, { name: "敌牌2", type: "tactic" }] });
  const st = { battle: { allies: [a], enemies: [p], animQueue: [],
    turn: 1, phase: 4, locked: false, played: [], combo: 0 }, log: [] };
  Ctx.state = st;
  Ctx.TenriPakikiSkills.collectFood(st, a);
  const ev = st.battle.animQueue[0] || {};
  check("B", "B5 vm 实跑：一条 giveCards，来源是敌人、去向是帕琦琦",
    st.battle.animQueue.length === 1 && ev.type === "giveCards"
    && ev.fromUid === "a" && ev.fromSide === "ally"
    && ev.toUid === "p" && ev.toSide === "enemy", JSON.stringify(ev).slice(0, 160));
  check("B", "B6 vm 实跑：count/cards 与真实转移的手牌一致，且 0 张不推空动画",
    ev.count === 2 && ev.cards?.length === 2
    && p.hand.length === 2 && a.hand.length === 0
    && (() => {
      const st2 = { battle: { allies: [a], enemies: [p], animQueue: [] }, log: [] };
      a.pakikiFood = true; p.pakikiFood = false;
      Ctx.state = st2;
      Ctx.TenriPakikiSkills.collectFood(st2, a);
      return st2.battle.animQueue.length === 0;
    })());
}

// ---------- C 粉色爱心 ----------
check("C", "C1 飘字类名：快乐属性即使 magicDamage 也叠加 damage-type-pleasure",
  /const pleasureHit = \(float\.damageTypes \|\| \[\]\)\.includes\("pleasure"\)/.test(floats)
  && /\+ \(pleasureHit \? " damage-type-pleasure" : ""\)/.test(floats)
  && /magicAttack \? " damage-magic"/.test(floats));
check("C", "C2 粒子装饰 pleasure 分支生成 damage-heart，且 magic 分支未被改动",
  /else if \(type === "pleasure"\) particles\(root, "damage-heart", critical \? 7 : 5\);/.test(fx)
  && /else if \(type === "magic"\) \{/.test(fx));
check("C", "C3 CSS 联合选择器让粉色压过紫色魔法飘字，爱心粒子与关键帧在位",
  /\.float-num\.damage-magic\.damage-type-pleasure \{ color: #ff87c8/.test(css)
  && /\.float-num\.damage-type-pleasure::before \{ content: "♥ "/.test(css)
  && /\.damage-heart \{/.test(css) && /\.damage-heart::before \{ content: "♥"; \}/.test(css)
  && /@keyframes damageHeart/.test(css));
check("C", "C4 快乐载荷带 damageTypes:[\"pleasure\"] 且属性解析含 pleasure",
  /pleasure: "快乐"/.test(raw("src/original/battle-damage-attributes.js"))
  && /order = \[[^\]]*"pleasure"/.test(raw("src/original/battle-damage-attributes.js"))
  && (raw("src/original/tenri-pakiki-core.js").match(/damageTypes: \["pleasure"\]/g) || []).length >= 1);
// vm：BattleDamageFX 的属性序列必须同时含 pleasure + magic（才会真的 show("pleasure")）。
{
  const Ctx = { console, setTimeout, clearTimeout,
    document: { addEventListener: () => {}, querySelectorAll: () => [] } };
  Ctx.window = Ctx; Ctx.globalThis = Ctx; vm.createContext(Ctx);
  vm.runInContext(raw("src/original/battle-damage-attributes.js"), Ctx,
    { filename: "battle-damage-attributes.js" });
  vm.runInContext(fx, Ctx, { filename: "battle-damage-fx.js" });
  const F = Ctx.BattleDamageFX;
  const evt = { uid: "u", damageTypes: ["pleasure"], magicDamage: true };
  const plain = { uid: "u", damageTypes: ["physical"] };
  check("C", "C5 vm 实跑：快乐伤害属性序列 = pleasure + magic（300ms 两段）",
    F.sequenceDuration(evt) === 300 && F.leadTime(evt) === 220,
    `seq=${F.sequenceDuration(evt)} lead=${F.leadTime(evt)}`);
  check("C", "C6 vm 对照：普通物理伤害仍只有一段（150ms），未受影响",
    F.sequenceDuration(plain) === 150 && F.leadTime(plain) === 70);
}

const failed = results.filter(r => !r.ok);
const flat = results.reduce((m, r) => (m[r.g] = (m[r.g] || 0) + 1, m), {});
console.log(`322 文案/飞牌/爱心 严格检查  通过 ${results.length - failed.length} / ${results.length}（${Object.keys(flat).length} 组）`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + r.d : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own > 0 && other === 0 ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own > 0 && other === 0 ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
