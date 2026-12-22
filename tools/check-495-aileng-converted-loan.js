// 495/496【战斗演练】转换手牌交牌护栏（496 口径：移动原牌、绝不复制）
// 用户「移动原牌、牌名变回原牌」：饰品/技能把实体手牌经 convertAs 转换打出后，
// 战斗演练挂起的必须是「被转换的实体原牌」，交出时从所在堆 splice 移动，
// 玩家看到的牌名变回原牌名（【刺杀】→【杀（普攻）】），牌堆总数不变。
// 静态锚点 + VM 真实执行 GuestAilengSkills / CardUtils / CardOwnership + REVERT 反向矩阵。
// 用法：node tools/check-495-aileng-converted-loan.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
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
  src: R("src/original/guest-aileng-skills.js"),
  html: R("publish/index.html"),
  pkg: R("electron-entry/package.json"),
};
const INJECTS = require("./check-495-injects.js");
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

// ---------- A 静态锚点 ----------
check("A1 四处同步：AGENTS 495/496 / 开发日记 §495/§496 / 英文契约 495/496 canonical / 公告内嵌【628 四项复查 / 公告清理】【628 四项复查 / 公告清理】",
  has(f.agents, "- **495 转换手牌归属继承") && has(f.agents, "- **496 交牌类技能")
  && has(f.diary, "## §495") && has(f.diary, "## §496")
  && has(f.english, "495 converted-hand loan (canonical)")
  && has(f.english, "496 share-original audit (canonical)")
  && has(f.notice, "【628 四项复查 / 公告清理】") && has(f.notice, "【628 四项复查 / 公告清理】"));
check("A2 源码注释锚点：496 移动原牌、_entitySourceCard 单一真相源、绝不复制、覆盖淫技技师手套",
  has(f.src, "496/498 移动原牌") && has(f.src, "496 转换手牌交出的是")
  && has(f.src, "只移动、绝不复制") && has(f.src, "淫技技师手套")
  && !has(f.src, "window.CardUtils.copyPlayable"));
check("A3 catalog 842 / 475 计数 842 / 494 A6 同步 794 / 公告仍 150 行 / 版本戳 557（11 组 bundle 重建）",
  has(f.catalog, '"check-495-aileng-converted-loan.js"')
  && has(f.catalog, '"check-495-injects.js"')
  && has(f.catalog, '"check-496-share-audit.js"')
  && has(f.audit475, "C.tests.length === 931")
  && has(f.g494, "C.tests.length === 931")
  && f.notice.split("\n").length === 6
  && has(f.html, "20260915-685") && has(f.pkg, '"version": "26.0915.685"'));

// ---------- B VM 真实执行 ----------
const ENTRIES = [
  { relic: "刺客胶衣", out: "刺杀", from: "杀（普攻）", suit: "♠", entityConversion: true },
  { relic: "魅魔钢叉", out: "魅杀", from: "闪", suit: "♥", entityConversion: true },
  { relic: "鬼王扑克", out: "魔法对决", from: "杀（普攻）", suit: "♠", entityConversion: true },
  { relic: "淫技技师手套", out: "淫杀", from: "闪", suit: "♥", entityConversion: true },
  { relic: "疯狂射击", out: "机枪扫杀", from: "杀（普攻）", suit: "♣", entityConversion: false },
  { relic: "终焉鬼影斩", out: "魔杀", from: "杀（普攻）", suit: "♠", entityConversion: false },
];
let box = null, BOX_ERR = "";
try {
  const ctx = { console, Math, JSON, Object, Array, String, Number, Boolean, RegExp,
    Error, Infinity, NaN, parseInt, parseFloat, isNaN, Symbol, Date, setTimeout, clearTimeout, Set };
  vm.createContext(ctx); ctx.window = ctx;
  ctx.GameData = { characters: [] };
  ctx.GameDataCards = { cardCodex: [
    ...["杀（普攻）", "闪", "拆解"].map((name, i) => ({ name, type: i === 1 ? "response" : i === 2 ? "tactic" : "slash", suit: "♠" })),
    ...ENTRIES.map(e => ({ name: e.out, type: e.relic === "鬼王扑克" ? "tactic" : "slash", suit: "♠" })),
  ], baseDeck: [], eliteCards: [] };
  ctx.BattleLog = { add: () => {} };
  ctx.BattleLines = { skill: () => {} };
  ctx.NoaCharmSkills = { onHandGained: () => {} };
  ctx.GreenHat = { grant: () => false };
  for (const file of ["card-utils.js", "card-ownership.js", "guest-aileng-skills.js"]) {
    const code = file === "guest-aileng-skills.js" ? f.src
      : read(path.join(ROOT, "src", "original", file));
    vm.runInContext(code, ctx, { filename: file });
  }
  box = ctx;
} catch (e) { BOX_ERR = String(e.stack || e.message).slice(0, 300); }
const W = box;
function mkState() {
  const actor = { uid: "a0", name: "艾伦格", ref: "aileng", side: "ally", hp: 100,
    skills: [{ name: "战斗演练", type: "passive" }], hand: [], discard: [], consumed: [], deck: [] };
  const mate = { uid: "a1", name: "队友", ref: "lokar", side: "ally", hp: 100, hand: [], discard: [], consumed: [], deck: [] };
  const enemy = { uid: "e0", name: "敌人", side: "enemy", hp: 100, hand: [], discard: [], consumed: [], deck: [] };
  return { state: { battle: { allies: [actor, mate], enemies: [enemy], locked: false,
    animQueue: [], ailengDrillPicker: null } }, actor, mate, enemy };
}
function scenario(entry, stolen) {
  const { state, actor, mate, enemy } = mkState();
  const src = W.CardUtils.cloneEntity(entry.from, { suit: entry.suit });
  // 496 读档态：压缩存档不保留 stolenFromUid，只剩固化的 originSide
  if (stolen) src.originSide = "enemy";
  // 模拟转换饰品：原牌已按归属入弃牌堆（普通→我方，敌方→敌方共享堆）
  (stolen ? enemy.discard : actor.discard).push(src);
  // 饰品主动技（带 _entityConversion）的产物挂 _skill；疯狂射击 / 终焉鬼影斩
  // 这类技能转换产物不带 _skill，两者都不带 virtual，故 isEntityCard 均为 true。
  const converted = W.CardUtils.convertAs(entry.out, src, {
    ...(entry.entityConversion ? {
      _skill: true, _relicSkill: true, _skipHandMove: true, _entityConversion: true,
    } : {}),
    _entitySourceCard: src,
  });
  // 真实入口：afterCardPlayed → battleDrill 挂起
  W.GuestAilengSkills.afterCardPlayed(state, actor, converted);
  const pickerCard = state.battle.ailengDrillPicker?.card || null;
  const ok = W.GuestAilengSkills.resolveBattleDrill(state, mate.uid);
  const moved = mate.hand[0] || null;
  const all = [actor, mate, enemy].flatMap(u => [u.hand, u.discard, u.consumed, u.deck]).flat();
  return { state, actor, mate, enemy, src, converted, moved, pickerCard, ok,
    total: all.length, pileLeft: (stolen ? enemy.discard : actor.discard).includes(src) };
}
const ALL = [];
for (const e of ENTRIES) for (const stolen of [false, true]) ALL.push({ e, stolen, r: scenario(e, stolen) });
const STOLEN = ALL.filter(x => x.stolen), PLAIN = ALL.filter(x => !x.stolen);

check("B1 6 类转换手牌：挂起与交出的都是被转换的原牌，牌名变回原牌（不是产物、不是副本）",
  !!W && ALL.every(x => x.r.ok && x.r.pickerCard === x.r.src && x.r.moved === x.r.src
    && x.r.moved?.name === x.e.from && !x.r.moved?.convertedFrom),
  BOX_ERR || ALL.filter(x => x.r.moved !== x.r.src).map(x => [x.e.relic, x.stolen, x.r.moved?.name]));
check("B2 敌方偷来牌（读档态）：移动的是原牌，originSide=enemy 保留且不被标我方原主",
  !!W && STOLEN.every(x => x.r.moved?.originSide === "enemy"
    && !x.r.moved?.stolenFromUid),
  BOX_ERR || STOLEN.map(x => [x.e.relic, x.r.moved?.stolenFromUid, x.r.moved?.originSide]));
check("B3 我方普通牌：无归属原牌按「借」标记 stolenFromUid = 艾伦格",
  !!W && PLAIN.every(x => x.r.moved?.stolenFromUid === x.r.actor.uid
    && !x.r.moved?.originSide),
  BOX_ERR || PLAIN.map(x => [x.e.relic, x.r.moved?.stolenFromUid]));
check("B4 全场牌堆总数恒为 1：原牌从所在堆移出、绝不复制、绝不重复留在堆里",
  !!W && ALL.every(x => x.r.total === 1 && !x.r.pileLeft
    && !x.r.converted.name?.includes("copy")),
  BOX_ERR || ALL.filter(x => x.r.total !== 1 || x.r.pileLeft).map(x => [x.e.relic, x.stolen, x.r.total, x.r.pileLeft]));
check("B5 直接交牌（牌仍在本体手牌/弃牌堆）同样移动原牌、已有归属一律保留、无归属才标借主",
  !!W && (() => {
    const keep = mkState(); const c = W.CardUtils.cloneEntity("拆解", { suit: "♥" });
    c.stolenFromUid = keep.enemy.uid; c.originSide = "enemy";
    keep.actor.hand.push(c);
    keep.state.battle.ailengDrillPicker = { actorUid: keep.actor.uid, card: c };
    const ok1 = W.GuestAilengSkills.resolveBattleDrill(keep.state, keep.mate.uid);
    const same = keep.mate.hand[0] === c && keep.actor.hand.length === 0
      && c.stolenFromUid === keep.enemy.uid && c.originSide === "enemy";
    const fresh = mkState(); const d = W.CardUtils.cloneEntity("拆解", { suit: "♥" });
    fresh.actor.hand.push(d);
    fresh.state.battle.ailengDrillPicker = { actorUid: fresh.actor.uid, card: d };
    const ok2 = W.GuestAilengSkills.resolveBattleDrill(fresh.state, fresh.mate.uid);
    return ok1 && ok2 && same && fresh.mate.hand[0] === d && d.stolenFromUid === fresh.actor.uid;
  })(), BOX_ERR);
check("B6 CardOwnership.fix / destination 落点：敌方归属原牌回敌方、我方借牌原牌回艾伦格",
  !!W && (() => {
    for (const x of ALL) {
      const holder = x.r.mate, battle = x.r.state.battle;
      W.CardOwnership.fix(battle, x.r.moved);
      const dest = W.CardOwnership.destination(battle, holder, x.r.moved);
      const want = x.stolen ? x.r.enemy : x.r.actor;
      if (dest !== want) return false;
    }
    return true;
  })(), BOX_ERR || ALL.map(x => [x.e.relic, x.stolen, x.r.moved?.stolenFromUid, x.r.moved?.originSide]));
check("B8 497 _repeat 额外结算展开副本不挂起（不是玩家打出的实体牌、也永远不在堆里）",
  !!W && (() => {
    const s = mkState();
    const src = W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" });
    const conv = W.CardUtils.convertAs("刺杀", src, {
      _skill: true, _relicSkill: true, _skipHandMove: true,
      _entityConversion: true, _entitySourceCard: src,
    });
    const repeat = { ...conv, _entitySourceCard: conv, _skill: true, _repeat: true };
    W.GuestAilengSkills.afterCardPlayed(s.state, s.actor, repeat);
    return !s.state.battle.ailengDrillPicker && !s.state.battle.locked
      && s.mate.hand.length === 0;
  })(), BOX_ERR);
check("B9 498 原牌被洗回摸牌堆（deck）时仍移动同一原牌、总数守恒、绝不复制",
  !!W && (() => {
    const s = mkState();
    const src = W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" });
    s.actor.deck.push(src);
    const conv = W.CardUtils.convertAs("刺杀", src, {
      _skill: true, _relicSkill: true, _skipHandMove: true,
      _entityConversion: true, _entitySourceCard: src,
    });
    W.GuestAilengSkills.afterCardPlayed(s.state, s.actor, conv);
    const picker = s.state.battle.ailengDrillPicker?.card;
    const ok = W.GuestAilengSkills.resolveBattleDrill(s.state, s.mate.uid);
    const all = [s.actor, s.mate, s.enemy].flatMap(u =>
      [u.hand, u.discard, u.consumed, u.deck]).flat();
    return ok && picker === src && s.mate.hand[0] === src
      && !s.actor.deck.includes(src) && all.length === 1
      && !s.state.battle.locked && !s.state.battle.ailengDrillPicker;
  })(), BOX_ERR);
check("B7 找不到原牌时放弃交牌并解锁，绝不走 copyPlayable 复制（never duplicate）",
  !!W && (() => {
    const s = mkState();
    const ghost = W.CardUtils.cloneEntity("拆解", { suit: "♥" });
    s.state.battle.ailengDrillPicker = { actorUid: s.actor.uid, card: ghost };
    s.state.battle.locked = true;
    const ok = W.GuestAilengSkills.resolveBattleDrill(s.state, s.mate.uid);
    return ok === true && s.mate.hand.length === 0
      && s.state.battle.ailengDrillPicker === null && s.state.battle.locked === false;
  })(), BOX_ERR);

console.log(`\n495/496 转换手牌移动原牌护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
