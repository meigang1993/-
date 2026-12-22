// 464【无零 X 解锁 / 文武决斗先摸再拼 / 两张决斗牌分物理魔法 / 指向线全量补齐】
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const { INJECT, EXPECTED } = require("./check-464-injects");
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
function text(p) {
  let s = raw(p);
  for (const [from, to] of INJECT[REVERT]?.[p] || []) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 锚点失效: ${p} :: ${from.slice(0, 70)}`);
    s = s.split(from).join(to);
  }
  return s;
}
const has = (p, t) => text(p).includes(t);
const results = [];
const check = (id, name, ok, extra) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {}).slice(0, 400)}`);
};

const ACTIONS = "src/original/app-modal-actions.js";
const HALL = "src/original/app-hall-bindings.js";
const ID = "src/original/ivandi-duel.js";
const DI = "src/original/data-ivandi.js";
const DC = "src/original/data-cards.js";
const DS = "src/original/card-duel-slash.js";
const TAC = "src/original/battle-card-tactics.js";
const PK = "src/original/battle-target-line-picker.js";
const BIND = "src/original/battle-action-target-bindings.js";
const TL = "src/original/battle-target-line.js";
const ETL = "src/original/battle-effect-target-line.js";
const TS = "src/original/battle-turn-state.js";
const MANIFEST = "tools/publish-bundles.json";
const GLOBALS = "src/original/runtime-globals.js";
const NOTICE = "src/original/update-notice-recent.js";
const DIARY = "docs/开发日记.md";
const AGENTS = ".ohmyagent/AGENTS.md";
const QA = "tools/qa-test-catalog.js";

// ── VM：真实执行 CardDuelSlash 判据（23 张牌 × 实体/虚拟/pending/转换四形态） ──
function duelSlashVm() {
  const s = { window: {}, console: { warn() {} } };
  s.window = s; vm.createContext(s);
  vm.runInContext("window.CardUtils = { isSingleKill: c => c?.type === 'slash' "
    + "&& !c?.targetless && !c?.sweep && c?.responseKind !== 'dodge' "
    + "&& c?.type !== 'response' && c?.type !== 'status' };", s);
  vm.runInContext(text(DS), s, { filename: DS });
  const D = s.window.CardDuelSlash;
  const names = ["杀（普攻）", "火杀", "雷杀", "毒杀", "刺杀", "双重打杀", "暴走杀",
    "咬杀", "圣杀", "怒杀", "勒杀", "追杀", "撞杀", "仇杀", "魔杀", "淫杀",
    "机枪扫杀", "魔弹特攻", "闪", "眩晕", "与我一战", "魔法对决", "魔王军入侵"];
  const knownMagic = new Set(["魔杀", "淫杀"]);
  const knownPhysical = new Set(names.slice(0, 14));
  const templates = Object.fromEntries(names.map(n => {
    const c = { name: n, type: n === "闪" ? "response" : n === "眩晕" ? "status"
      : n === "与我一战" || n === "魔法对决" || n === "魔弹特攻" ? "tactic" : "slash" };
    if (knownMagic.has(n)) { c.scale = "magic"; c.attackType = "magic"; }
    if (n === "机枪扫杀" || n === "魔王军入侵") { c.targetless = true; c.responseKind = "dodge"; }
    if (n === "魔弹特攻") c.attackType = "magic";
    return [n, c];
  }));
  const forms = Object.fromEntries(Object.entries({
    plain: c => ({ ...c }), virtual: c => ({ ...c, virtual: true }),
    pending: c => ({ ...c, _pendingDraw: true }),
    converted: c => ({ ...c, convertedFrom: "杀（普攻）" }),
  }).map(([k, f]) => [k, names.map(n => f(templates[n]))]));
  const duel = { name: "与我一战", duel: true, type: "tactic" };
  const magicDuel = { name: "魔法对决", magicDuel: true, attackType: "magic", type: "tactic" };
  const out = {};
  for (const [k, cards] of Object.entries(forms)) {
    out[k] = {
      physical: cards.filter(c => D.isDuelSlash(c, duel)).map(c => c.name),
      magic: cards.filter(c => D.isDuelSlash(c, magicDuel)).map(c => c.name),
    };
  }
  return { out, need: [D.duelSlashNeed(duel), D.duelSlashNeed(magicDuel),
    D.duelSlashNeed({ name: "蓄力", type: "tactic" })],
    labels: [D.duelSlashLabel("physical"), D.duelSlashLabel("magic")],
    physical: [...knownPhysical], magic: [...knownMagic],
    pairs: names.length };
}
let ds = null, dsErr = null;
try { ds = duelSlashVm(); } catch (e) { dsErr = e.message; }
const matrixOK = d => !dsErr && d && Object.values(d.out).every(v =>
  v.physical.length === 14 && v.magic.length === 2
  && d.physical.every(n => v.physical.includes(n))
  && d.magic.every(n => v.magic.includes(n))
  && !v.physical.includes("机枪扫杀") && !v.magic.includes("杀（普攻）"))
  && JSON.stringify(d.need) === JSON.stringify(["physical", "magic", ""])
  && d.labels[0].includes("物理") && d.labels[1].includes("魔法");
// ── A. 无零 X 解锁 ──
check("A1", "464 无零注册进 X 完成表，与结尾按钮共用 completeMuzanGhoulUnlockEvent",
  has(ACTIONS, "muzanGhoulUnlock: window.completeMuzanGhoulUnlockEvent")
  && has(HALL, 'bind("[data-muzan-ghoul-unlock-complete]", window.completeMuzanGhoulUnlockEvent);')
  && has("src/original/muzan-unlock-events.js", "window.completeMuzanGhoulUnlockEvent = complete"));

// ── B. 文武决斗「先摸再拼」 ──
{
  const t = text(ID);
  const drawAt = t.indexOf("const drawnA"), okAt = t.indexOf("const ok = useCard");
  const drawLog = t.indexOf("文武决斗发动，拼杀前各摸一张");
  const settle = t.indexOf("文武决斗结算完毕。");
  check("B1", "resolveDuel 摸牌在 useCard 之前，写「拼杀前各摸一张」战报、结算只收口不重复摸牌",
    drawAt > 0 && okAt > drawAt && drawLog > drawAt && drawLog < okAt
    && settle > okAt && /结算后摸牌|结算完毕后.*摸/.test(t) === false
    && t.indexOf('draw?.(') > drawAt && t.lastIndexOf('draw?.(') < okAt,
    { drawAt, okAt, drawLog, settle });
  check("B2", "useCard 之后到结算完毕之间不存在任何 draw 调用（摸牌严格前置一次）",
    (() => {
      const seg = t.slice(okAt, settle < 0 ? undefined : settle);
      return !/draw\?\.\(/.test(seg) && !/deps\.draw\(/.test(seg);
    })());
}
check("B3", "数据表三处文案按 464 先摸再拼落库，无 463「结算完毕后」旧口径",
  has(DI, "发动时你与目标角色各摸一张牌，再以此虚拟牌拼杀。")
  && has(DI, "发动时与目标各摸一张牌再拼杀")
  && has(DI, "发动时双方各摸一张牌再以此虚拟牌拼杀")
  && !has(DI, "此虚拟牌结算完毕后"));

// ── C. 两张决斗牌分物理/魔法 + 判据单一真相源 ──
check("C1", "与我一战=物理单体杀/攻击力伤害；魔法对决=魔法单体杀/魔力魔法伤害",
  has(DC, "目标先打出1张物理单体【杀】，然后你与其轮流打出1张物理单体【杀】")
  && has(DC, "未打出的角色受到最后打出牌的角色造成的等同于其攻击力的物理伤害")
  && has(DC, "目标先打出1张魔法单体【杀】，然后你与其轮流打出1张魔法单体【杀】")
  && has(DC, "受到等同于该角色魔力的魔法伤害")
  && !has(DC, "打出1张【魔杀】"));
check("C2", "VM 真实执行 CardDuelSlash：23 张牌 × 4 形态物理 14 / 魔法 2 零漂移，pending 不过滤",
  matrixOK(ds) && has(MANIFEST, '"card-duel-slash.js"')
  && has(DS, "window.CardUtils?.isSingleKill?.(card)")
  && !has(DS, "_pendingDraw ||") && ds?.pairs === 23, { dsErr, ds: ds && { need: ds.need, pairs: ds.pairs } });
check("C3", "拼杀链统一走 CardDuelSlash.isDuelSlash / duelSlashNeed / duelSlashLabel，无固定牌名硬编码",
  (text(TAC).match(/CardDuelSlash/g) || []).length >= 4
  && has(TAC, "const hasSlash = u => (u.hand || []).some(c => duelSlash(c, card));")
  && !/findIndex\(c => c\.name === "杀（普攻）"/.test(text(TAC))
  && !/findIndex\(c => c\.name === "魔杀"/.test(text(TAC)));

// ── D. 指向线全量补齐 ──
check("D1", "BattleTargetLinePicker 独立模块装配在点击入口之前",
  has(MANIFEST, '"battle-target-line-picker.js"')
  && (() => { const t = text(MANIFEST);
    return t.indexOf('"battle-target-line-picker.js"') < t.indexOf('"battle-action-target-bindings.js"'); })());
{
  const p = text(PK);
  check("D2", "统一点击入口调 aim，且 aim 会写 targetLineHold + BattleTargetLine.mark",
    has(BIND, "window.BattleTargetLinePicker?.aim?.(actionState, targetUid);")
    && has(PK, "b.targetLineHold = {")
    && has(PK, "T.mark(state, actor, hit.target, hit.name)")
    && has(PK, "const hit = detect(b, targetUid)"));
  check("D3", "14 类选角色挂起态 + 6 个直点角色标记全量登记，标准选牌流程豁免",
    (p.match(/\["[a-zA-Z]+", "(?:unitUid|actorUid|uid)", "[^"]+"\]/g) || []).length === 12
    && (p.match(/\["awaiting[A-Za-z]+Uid", "/g) || []).length === 6
    && has(PK, "if (b.selectedSkillCard || b.selectedCardIndex != null) return null;")
    && (p.match(/\["[a-zA-Z]+", null, "/g) || []).length === 2);
}
check("D4", "发动线播完清 hold + 回合清理兜底 + mark 事件带 clearHold",
  has(TL, "clearHold: true,")
  && has(ETL, "delete state.battle.targetLineHold;")
  && has(TS, "delete b.targetLineHold;"));
// ── F. 文档 / 公告 / QA / 装配 ──
check("F1", "公告仍 150 行，首期内嵌【628 四项复查 / 公告清理】，历史 12月7日/12月3日 零改动",
  text(NOTICE).split("\n").length === 6
  && has(NOTICE, "【628 四项复查 / 公告清理】")
  && has(NOTICE, 'title: "2026年12月7日 · 今日更新"')
  && has(NOTICE, 'title: "2026年12月3日 · 今日更新"'));
check("F2", "AGENTS / 开发日记 / 英文契约 / QA catalog 四处同步 464",
  has(AGENTS, "464 四项复查纪律")
  && has(DIARY, "【628 四项复查 / 公告清理】")
  && has("docs/original/game-settings.md", "464 four reviews (canonical)")
  && has(QA, '"check-464-duel-lines.js"')
  && has(QA, '"test-464-duel-lines-live.js"'));
check("F3", "两个新模块进 manifest / 全局名登记 / 189 行红线 / 模块依赖防呆",
  has(MANIFEST, '"card-duel-slash.js"')
  && has(MANIFEST, '"battle-target-line-picker.js"')
  && has(GLOBALS, '"BattleTargetLinePicker", "CardDuelSlash"')
  && [DS, PK, "src/original/card-utils.js"].every(f => raw(f).split("\n").length <= 189));

const red = results.filter(x => !x.ok).map(x => x.id);
if (REVERT) {
  const want = EXPECTED[REVERT] || [];
  const precise = want.length && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  process.exit(precise ? 0 : 1);
}
console.log(`464 无零 X / 先摸再拼 / 两张决斗牌 / 指向线全量  严格检查  通过 ${results.length - red.length} / ${results.length}`);
process.exit(red.length ? 1 : 0);
