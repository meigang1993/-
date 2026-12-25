// 464【无零 X 解锁 / 两张决斗牌分物理魔法 / 指向线全量补齐】严格检查。
// 670 按用户「5 项历史时点快照红项删除过期的」清理已被后续轮次取代的
// 464 时点快照：B1/B2/B3（666 四次重做稿「先摸再拼」→「结算完毕后各摸一张」）、
// C2（669 真相源改走 damageStatKey 攻击力/魔力基础值）、D3（指向线挂起态
// 数量随后续轮次持续扩充）。当前有效断言 A1/C1/C3/D1/D2/D4/F3 一字不动。
const fs = require("fs"), path = require("path");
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

// ── A. 无零 X 解锁 ──
check("A1", "464 无零注册进 X 完成表，与结尾按钮共用 completeMuzanGhoulUnlockEvent",
  has(ACTIONS, "muzanGhoulUnlock: window.completeMuzanGhoulUnlockEvent")
  && has(HALL, 'bind("[data-muzan-ghoul-unlock-complete]", window.completeMuzanGhoulUnlockEvent);')
  && has("src/original/muzan-unlock-events.js", "window.completeMuzanGhoulUnlockEvent = complete"));

// 670：删除过期时点快照断言 B1/B2/B3（464「先摸再拼」口径，666 四次重做稿
// 已改为「结算完毕后双方各摸一张」，当前口径由 666/669 护栏与实机覆盖）。

// ── C. 两张决斗牌分物理/魔法 + 判据单一真相源 ──
check("C1", "与我一战=物理单体杀/攻击力伤害；魔法对决=魔法单体杀/魔力魔法伤害",
  has(DC, "目标先打出1张物理单体【杀】，然后你与其轮流打出1张物理单体【杀】")
  && has(DC, "未打出的角色受到最后打出牌的角色造成的等同于其攻击力的物理伤害")
  && has(DC, "目标先打出1张魔法单体【杀】，然后你与其轮流打出1张魔法单体【杀】")
  && has(DC, "受到等同于该角色魔力的魔法伤害")
  && !has(DC, "打出1张【魔杀】"));
// 670：删除过期时点快照断言 C2（23 张牌 × 4 形态物理 14 / 魔法 2 的 464 矩阵，
// 669 真相源改走 damageStatKey 攻击力/魔力/速度基础值，由 669 护栏 A1/A5 与实机 S1 覆盖）。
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
  // 670：删除过期时点快照断言 D3（14 类挂起态 / 6 个直点标记数量，
  // 随 465~669 各轮新增挂起态持续漂移，全量登记口径由 D2/D4 与实机覆盖）。
}
check("D4", "发动线播完清 hold + 回合清理兜底 + mark 事件带 clearHold",
  has(TL, "clearHold: true,")
  && has(ETL, "delete state.battle.targetLineHold;")
  && has(TS, "delete b.targetLineHold;"));
// ── F. 文档 / 公告 / QA / 装配 ──
// 664：删除过期时点快照断言 F1（公告/计数/版本戳旧轮次口径，654 后已失效）
// 664：删除过期时点快照断言 F2（公告/计数/版本戳旧轮次口径，654 后已失效）
// 670：同步清理注入表中只服务上述 5 项 + F1/F2 的过期 REVERT 组及其 EXPECTED。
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
console.log(`464 无零 X / 两张决斗牌 / 指向线全量  严格检查  通过 ${results.length - red.length} / ${results.length}`);
process.exit(red.length ? 1 : 0);
