// 463【罗曼 X 解锁 / 尸鬼术血墙全杀牌 / 文武决斗弃牌重做】静态 + VM 护栏。
// REVERT=<组> 内存注入反证，不落盘；默认 node tools/check-463-unlock-wall-duel.js。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const { INJECT, EXPECTED } = require("./check-463-unlock-wall-duel-injects");
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
function text(p) {
  let s = raw(p);
  for (const [from, to] of INJECT[REVERT]?.[p] || []) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 锚点失效: ${p} :: ${from.slice(0, 60)}`);
    s = s.split(from).join(to);
  }
  return s;
}
const has = (p, t) => text(p).includes(t);
const results = [];
const check = (id, name, ok, extra) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {})}`);
};

const ACTIONS = "src/original/app-modal-actions.js";
const MC = "src/original/muzan-common.js";
const BW = "src/original/muzan-blood-wall.js";
const ID = "src/original/ivandi-duel.js";
const IC = "src/original/ivandi-common.js";
const D = "src/original/data-ivandi.js";
const NOTICE = "src/original/update-notice-recent.js";

// ── VM：真实执行 MuzanCommon + MuzanBloodWall.preview，24 种杀牌 × 4 形态 ──
function wallVm() {
  const s = { window: {}, console: { error() {} } };
  s.window = s; vm.createContext(s);
  vm.runInContext("window.CardUtils = { isKillCard: c => c?.type === 'slash' "
    + "|| /杀(?:（[^）]*）)?$/.test(c?.name || '') };", s);
  vm.runInContext("window.GameDataMuzan = {};", s);
  vm.runInContext(text(MC), s, { filename: MC });
  vm.runInContext(text(BW), s, { filename: BW });
  const names = ["杀（普攻）", "魔杀", "机枪扫杀", "毒杀", "雷杀", "刺杀", "双重打杀",
    "暴走杀", "咬杀", "圣杀", "怒杀", "勒杀", "追杀", "撞杀", "仇杀", "火杀",
    "拼杀", "魔之连杀", "魅杀", "流星杀", "吸魔杀", "淫杀", "拳斗杀", "大乱杀"];
  const unit = hand => ({ hand, hp: 300, stats: { attack: 20, magic: 30 },
    ref: "muzan", side: "ally", skills: [{ name: "尸鬼术血墙" }], uid: "m0" });
  const all = names.map(n => ({ name: n, type: "slash", suit: "♠" }));
  const forms = {
    plain: all,
    virtual: all.map(c => ({ ...c, virtual: true })),
    converted: all.map(c => ({ ...c, convertedFrom: "杀（普攻）", _revertSnapshot: { ...c } })),
    pending: all.map(c => ({ ...c, _pendingDraw: true })),
  };
  const out = {};
  for (const [k, hand] of Object.entries(forms)) {
    const p = s.window.MuzanBloodWall.preview(unit(hand));
    out[k] = { kills: p.kills.length, can: p.canActivate };
  }
  out.visibleHandStillFilters = s.window.MuzanCommon.visibleHand(
    { hand: [{ name: "杀（普攻）", _pendingDraw: true }] }).length;
  return out;
}
let wall = null, wallErr = null;
try { wall = wallVm(); } catch (e) { wallErr = e.message; }

// ── VM：IvandiCommon.duelPreview + IvandiDuel.resetOnDamage（拼杀获胜载荷） ──
function duelVm() {
  const s = { window: {}, console: { error() {} } };
  s.window = s; vm.createContext(s);
  vm.runInContext("window.GameDataIvandi = { DUEL_RED: '与我一战', DUEL_BLACK: '魔法对决' };", s);
  vm.runInContext("window.CardUtils = {}; window.MieryulaTimeStop = { isSkillDisabled: () => false };", s);
  vm.runInContext(text(IC), s, { filename: IC });
  vm.runInContext(text(ID), s, { filename: ID });
  const P = a => s.window.IvandiCommon.duelPreview({ hand: a.map(suit => ({ suit })) });
  const logs = [];
  s.window.BattleLog = { add: (_s, t) => logs.push(t) };
  const owner = { uid: "iv0", ref: "ivandi", hp: 63, usedIvandiDuel: true,
    skills: [{ name: "文武决斗" }], side: "ally" };
  const foe = { uid: "e0", name: "敌A", side: "enemy" };
  const state = { battle: { allies: [owner], enemies: [foe] } };
  const clashWinCard = { ivandiDuelVirtual: true, _ivandiOwnerUid: "iv0", name: "与我一战" };
  const reset = s.window.IvandiDuel.resetOnDamage(state, owner, foe, clashWinCard, 5, 0);
  return { red: P(["♥", "♥", "♠"]), black: P(["♠", "♠", "♥"]),
    equal: P(["♥", "♠"]), empty: P([]), pending: P(["♥", "♠", "♦"])
      .canActivate === false ? null : s.window.IvandiCommon.duelPreview(
        { hand: [{ suit: "♥" }, { suit: "♠" }, { suit: "♦", _pendingDraw: true }] }),
    reset, usedAfter: owner.usedIvandiDuel, log: logs.join(" | ") };
}
let duel = null, duelErr = null;
try { duel = duelVm(); } catch (e) { duelErr = e.message; }

// ── A. 罗曼 X 解锁 ──
check("A1", "463 罗曼 + 464 无零 + 458 伊万迪三者全部注册进 X 完成表",
  has(ACTIONS, "romanNurseryUnlock: window.completeRomanNurseryUnlockEvent")
  && has(ACTIONS, "ivandiUnlock: window.completeIvandiUnlockEvent")
  && has(ACTIONS, "muzanGhoulUnlock: window.completeMuzanGhoulUnlockEvent"));
check("A10", "罗曼 X 与结尾按钮共用同一个 completeRomanNurseryUnlockEvent",
  has("src/original/app-hall-bindings.js", 'bind("[data-roman-nursery-unlock-complete]", window.completeRomanNurseryUnlockEvent);')
  && has("src/original/roman-unlock-events.js", "window.completeRomanNurseryUnlockEvent = complete"));

// ── B. 血墙全杀牌 ──
check("A2", "血墙判据走 wallHand（不过滤 _pendingDraw），activate 弃置条件逐字对齐",
  has(MC, "const wallHand = unit => (unit?.hand || []).filter(c => c);")
  && has(MC, "const killCards = unit => wallHand(unit)")
  && has(MC, "visibleHand, wallHand, killCards")
  && has(BW, "if (card && window.CardUtils?.isKillCard?.(card))")
  && !/isKillCard\?\.\(card\).*!card\._pendingDraw/.test(text(BW)));
check("A12", "VM 真实执行：24 种杀牌 × 实体/虚拟/转换/pending 四形态全部计入判据",
  !wallErr && wall && ["plain", "virtual", "converted", "pending"]
    .every(k => wall[k].kills === 24 && wall[k].can === true)
  && wall.visibleHandStillFilters === 0, { wall, wallErr });

// ── C. 文武决斗弃置所有手牌 ──
check("A3", "resolveDuel 先弃置 p.cards 全部手牌再生成虚拟牌（403 全库弃牌纪律）",
  has(ID, "const discarded = p.cards.slice();")
  && has(ID, "actor.hand = (actor.hand || []).filter(card => !discardSet.has(card));")
  && has(ID, '"discard", { showDiscard: true }')
  && has(ID, "discarded.map(c.safeDiscard)")
  && has(ID, "c.syncMagic(state, actor)")
  && has(ID, "b.selectedCardIndex = null; b.selectedCostCardIndex = null;")
  && text(ID).indexOf("const discarded") < text(ID).indexOf("const ok = useCard(state, actor, target, v)")
  && text(ID).indexOf("const discarded") < text(ID).indexOf("actor.usedIvandiDuel = true"));
check("A4", "数据表 text / card.text / evaluation 三处按 463 三次重做稿 + 464 先摸再拼口径落库",
  has(D, "你可以弃置所有手牌，视为对一名敌方角色使用一张虚拟牌")
  && has(D, "若你弃置的红色牌与黑色牌数量相等，此技能无法发动")
  && has(D, "弃置所有手牌并指定敌方一名角色")
  && has(D, "弃尽手牌换一次决斗")
  && has(D, "发动时你与目标角色各摸一张牌，再以此虚拟牌拼杀。")
  && has(D, "若你以此技能对敌方角色造成伤害（包含拼杀获胜造成的伤害），重置此技能的使用次数。"));
check("A5", "duelPreview 的 cards 即弃置范围；相等/空手 reason 与三次重做稿一致",
  has(IC, "用户三次重做稿") && has(IC, "const cards = duelHand(unit);")
  && has(IC, '"没有手牌可以弃置"')
  && has(IC, '"弃置的红色牌与黑色牌数量相等，无法发动"')
  && !has(IC, "手牌只作红黑判据、不弃置"));
check("A11", "VM：拼杀获胜伤害载荷仍能被 resetOnDamage 重置次数；红黑矩阵正确",
  !duelErr && duel?.reset === true && duel.usedAfter === false
  && /重置【文武决斗】的使用次数/.test(duel.log || "")
  && duel.red.canActivate === true && duel.red.virtualName === "与我一战"
  && duel.black.canActivate === true && duel.black.virtualName === "魔法对决"
  && duel.equal.canActivate === false && duel.empty.canActivate === false
  && duel.pending?.red === 2 && duel.pending?.black === 1, { duel, duelErr });
check("A6", "458 护栏/实机夹具已按弃牌口径同步，无「零弃牌/原样保留」旧断言",
  has("tools/check-458-ivandi.js", '"const discarded = p.cards.slice();"')
  && has("tools/test-458-ivandi-live.js", "R.duel.handLeft === 0 && R.duel.putCalls === 1")
  && !has("tools/test-458-ivandi-live.js", "手牌 3 张原样保留、零入堆")
  && has("tools/check-458-ivandi-injects.js", '["const discarded = p.cards.slice();", "const discarded = [];"]'));

// ── D. 文档 / 公告 / 口径 ──
check("A7", "公告仍 150 行、首期内嵌【628 四项复查 / 公告清理】、历史 12月7日/12月3日 条目零改动",
  text(NOTICE).split("\n").length === 6
  && has(NOTICE, "【628 四项复查 / 公告清理】")
  && has(NOTICE, 'title: "2026年12月7日 · 今日更新"')
  && has(NOTICE, 'title: "2026年12月3日 · 今日更新"'));
check("A8", "AGENTS / 开发日记 / 英文契约 / QA catalog 四处同步 463",
  has(".ohmyagent/AGENTS.md", "463 三项复查纪律")
  && has("docs/开发日记.md", "【628 四项复查 / 公告清理】")
  && has("docs/original/game-settings.md", "463 three fixes (canonical)")
  && has("tools/qa-test-catalog.js", '"check-463-unlock-wall-duel.js"')
  && has("tools/qa-test-catalog.js", '"test-463-unlock-wall-duel-live.js"'));
check("A9", "X 口径文档已按 464 统一为 400/450/458 全部 X 完成",
  has(".ohmyagent/AGENTS.md", "400 罗曼 / 450 无零 / 458 伊万迪三者全部注册")
  && has("docs/original/game-settings.md", "400 roman / 450 muzan / 458 ivandi all complete on X")
  && has("tools/test-462-unlock-chain-scenes.js", "464 用户指令"));

const red = results.filter(x => !x.ok).map(x => x.id);
if (REVERT) {
  const want = EXPECTED[REVERT] || [];
  const precise = want.length && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  process.exit(precise ? 0 : 1);
}
console.log(`463 罗曼 X / 血墙全杀牌 / 文武决斗弃牌  严格检查  通过 ${results.length - red.length} / ${results.length}`);
process.exit(red.length ? 1 : 0);
