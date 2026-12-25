// 666【文武决斗】四次重做稿静态护栏 + VM 判据矩阵 + REVERT 反向验证。
// 口径：手牌数为全场最多才发动 / 不弃置手牌 / 虚拟牌结算完毕后双方各摸一张 /
// 造成伤害（含拼杀获胜）重置次数。REVERT=<组名> 只改内存文本，对应断言必须精准打红。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const { INJECTS: INJECT, EXPECTED } = require("./check-666-injects");
const read = rel => {
  let s = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const inject = INJECT[REVERT]?.[rel];
  if (inject) for (const [from, to] of inject) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 锚点失效: ${rel} :: ${from.slice(0, 60)}`);
    s = s.replace(from, to);
  }
  return s;
};
const has = (rel, t) => read(rel).includes(t);
const D = "src/original/data-ivandi.js", C = "src/original/ivandi-common.js";
const U = "src/original/ivandi-duel.js", K = "src/original/ui-common-skill-model.js";
const P = "src/original/battle-card-playability.js", O = "src/original/app-render-overlays.js";
let pass = 0; const red = [];
function check(id, name, ok, extra) {
  if (ok) pass += 1;
  else { red.push(id); console.log(`❌ ${id} ${name}`, extra === undefined ? "" : JSON.stringify(extra)); }
}

// ── VM：真实执行 duelPreview（不读源码结论），覆盖门槛 / 红黑 / pending / 跨 battle ──
function duelVm() {
  const box = { window: {}, console };
  box.window.window = box.window;
  box.window.GameDataIvandi = { DUEL_RED: "与我一战", DUEL_BLACK: "魔法对决" };
  vm.createContext(box);
  vm.runInContext(read(C).replace("window.IvandiCommon =", "window.IvandiCommon ="), box);
  const I = box.window.IvandiCommon;
  const unit = (uid, side, suits, hp = 50) => ({ uid, side, ref: "ivandi", hp,
    hand: suits.map((suit, i) => ({ suit, name: "牌" + i, type: "slash" })), skills: [] });
  const battle = (me, others) => ({ allies: [me, ...others.filter(u => u.side === "ally")],
    enemies: others.filter(u => u.side === "enemy") });
  const p = (me, others, b) => I.duelPreview(me, b || battle(me, others));
  return {
    notTop: p(unit("a", "ally", ["♥", "♠"]), [unit("e", "enemy", ["♠", "♣", "♦", "♥"])]),
    tie: p(unit("a", "ally", ["♥", "♠"]), [unit("e", "enemy", ["♠", "♣"])]),
    red: p(unit("a", "ally", ["♥", "♦", "♠"]), [unit("e", "enemy", ["♠"])]),
    black: p(unit("a", "ally", ["♠", "♣", "♦"]), [unit("e", "enemy", ["♥"])]),
    equal: p(unit("a", "ally", ["♥", "♠"]), [unit("e", "enemy", [])]),
    empty: p(unit("a", "ally", []), [unit("e", "enemy", [])]),
    dead: p(unit("a", "ally", ["♥", "♦"]), [unit("e", "enemy", ["♠", "♣", "♦", "♥"], 0)]),
    alien: I.duelPreview({ uid: "alien", hand: [{ suit: "♥" }, { suit: "♦" }] },
      battle(unit("a", "ally", ["♠"]), [unit("e", "enemy", ["♠", "♣", "♦", "♥"])])),
  };
}
const V = duelVm();

check("A1", "数据表三处文案按 666 稿：最多手牌 / 不弃牌 / 结算完毕后摸牌",
  has(D, 'text: "出牌阶段限一次，若你手牌数是全场最多，你可以视为对一名敌方角色使用一张虚拟牌。')
  && has(D, "此虚拟牌结算完毕后，你与目标角色各摸一张牌。")
  && has(D, "不再弃置手牌")
  && has(D, "手牌数为全场最多时指定敌方一名角色")
  && !has(D, "弃置所有手牌") && !has(D, "弃尽手牌"), null);
check("A2", "全场最多手牌判据单一真相源：duelTopHand / 显式 battle / 跨 battle 不串判",
  has(C, "const duelTopHand = (unit, battle) =>")
  && has(C, "duelHand(unit).length >= Math.max(...others.map(item => duelHand(item).length))")
  && has(C, "if (!all.some(item => item && item.uid === unit.uid)) return true;")
  && has(C, "function duelPreview(unit, battle)")
  && has(C, "const top = duelTopHand(unit, battle);")
  && has(K, "duelPreview?.(actor, battle)")
  && has(P, "canDuel(actor, battle)")
  && has(U, "duelPreview(actor, b)"), null);
check("A3", "VM 判据矩阵：门槛 / 并列 / 红黑 / 相等 / 空手 / 死者 / 孤立载荷",
  !V.notTop.canActivate && V.notTop.reason === "手牌数不是全场最多，无法发动"
  && V.tie.top && !V.tie.canActivate && V.tie.reason.includes("相等")
  && V.red.canActivate && V.red.virtualName === "与我一战" && V.red.statKey === "attack"
  && V.black.canActivate && V.black.virtualName === "魔法对决" && V.black.statKey === "magic"
  && !V.equal.canActivate && !V.empty.canActivate
  && V.dead.canActivate && V.alien.canActivate, V);
check("A4", "结算链：不弃牌 / 摸牌回到 useCard 之后 / 失败回滚不摸牌",
  !has(U, "const discarded = p.cards.slice();")
  && !has(U, '"discard", { showDiscard: true }')
  && has(U, "const ok = useCard(state, actor, target, v);")
  && has(U, "文武决斗结算完毕，双方各摸一张")
  && has(U, "手牌不弃置、双方不摸牌")
  && (() => { const t = read(U);
    return t.indexOf("const drawnA") > t.indexOf("const ok = useCard"); })(), null);
check("A5", "造成伤害重置次数链与限一次登记表未动",
  has(U, "function resetOnDamage(")
  && has(U, "card?.ivandiDuelVirtual")
  && has(U, "if (!unit.usedIvandiDuel) return false;")
  && has("src/original/skill-once-per-turn.js", '["ivandiDuel", "usedIvandiDuel"]')
  && has("src/original/battle-turn-state.js", "unit.usedIvandiDuel = false"), null);
check("A6", "制作名单写入反馈QQ群：526582872",
  has(O, "反馈QQ群：") && has(O, "526582872")
  && has(O, '<h2 id="credits-title">制作名单</h2>'), null);
check("A7", "音效模块与采样挂载未动（本轮核验无全链路失效）",
  has("src/original/battle-audio.js", "armor: \"./assets/sounds/armor-hit.mp3\"")
  && has("src/original/battle-audio.js", "hpHit: \"./assets/sounds/hp-hit.mp3\"")
  && has("src/original/battle-fx.js", "function unlockAudio()")
  && has("src/original/battle-damage-fx.js", "window.BattleDamageAudio?.sound?.(type)"), null);

// ── A8：667 收口 458 实机 A31 历史偏差（【风杀】scale:speed 虚拟剥字段误判 attack）──
// 真实 VM 执行 card-utils.js 的 originalStatKey / virtualStatKey / damageStatKey，
// 喂最小依赖桩（index() 只映射风杀模板），验证实体 / 虚拟 / 剥字段 / 仅留牌名四形态同键。
function statKeyVm() {
  const box = { window: {}, console, JSON, Object, Array, String, Number, Math, Set, Map };
  box.window.window = box.window;
  box.window.GameDataCards = { cardCodex: [
    { name: "风杀", type: "slash", scale: "speed" },
    { name: "杀（普攻）", type: "slash", scale: "attack" },
    { name: "魔杀", type: "slash", scale: "magic" },
  ] };
  vm.createContext(box);
  vm.runInContext(read("src/original/card-utils.js"), box);
  const C = box.window.CardUtils;
  const actor = { stats: { attack: 9, magic: 4, speed: 7 } };
  const out = {};
  for (const name of ["风杀", "杀（普攻）", "魔杀"]) {
    const tpl = C.cloneEntity(name, {});
    const entityKey = C.damageStatKey(actor, tpl);
    const virtual = C.fromEntity(name, { _skipHandMove: true });
    const stripped = C.fromEntity(name, { _skipHandMove: true });
    if (stripped) { delete stripped.scale; delete stripped.attackType; }
    const nameOnly = { name, type: tpl.type, virtual: true };
    out[name] = { entityKey,
      virtual: C.damageStatKey(actor, virtual),
      stripped: C.damageStatKey(actor, stripped),
      nameOnly: C.damageStatKey(actor, nameOnly),
      origin: C.originalStatKey(stripped) };
  }
  return out;
}
const SK = statKeyVm();
check("A8", "667 全库原牌属性真相源：风杀 speed 四形态同键、attack/magic 不回归、下游 speed 分支在位",
  has("src/original/card-utils.js", 'return s === "magic" || s === "attack" || s === "speed" ? s : null;')
  && has("src/original/battle-combat-attack-values.js", 'statKey === "speed" ? statOf(actor, "speed")')
  && SK["风杀"].entityKey === "speed" && SK["风杀"].virtual === "speed"
  && SK["风杀"].stripped === "speed" && SK["风杀"].nameOnly === "speed"
  && SK["风杀"].origin === "speed"
  && SK["杀（普攻）"].entityKey === "attack" && SK["杀（普攻）"].stripped === "attack"
  && SK["魔杀"].entityKey === "magic" && SK["魔杀"].stripped === "magic", SK);

setImmediate(() => {
  console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
  console.log(`RESULT ${pass}/8`);
  if (!REVERT) { if (red.length) process.exit(1); return; }
  const E = EXPECTED[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(E);
  console.log(`EXPECTED=${JSON.stringify(E)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
});
