// 462【三新角色解锁链】静态 + VM 护栏：450 剧情/殿堂、453 派生资格、458 真实 ServerCore 结算。
// REVERT=<组> 内存注入反证，不落盘；默认 node tools/check-462-unlock-chain.js。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const { INJECT, EXPECTED } = require("./check-462-unlock-injects");
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
function text(p) {
  let s = raw(p);
  const ins = INJECT[REVERT]?.[p];
  if (ins) for (const [from, to] of ins) {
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

const LC = "src/original/local-core-events.js";
const MU = "src/original/muzan-unlock-events.js";
const IV = "src/original/ivandi-unlock-events.js";
const FG = "src/original/fused-girl-unlock.js";
const BIND = "src/original/app-hall-bindings.js";
const MODAL = "src/original/app-modal-actions.js";
const VILLA = "src/original/villa.js";
const RENDER = "src/original/app-render-pages.js";
const EXTRA = "src/original/extra-unlock-events.js";
const HALL = "src/original/hall-unlock-events.js";
const NEW = "src/original/new-character-unlock-events.js";
const DATA = "src/original/data.js";

// ── A. 真实 VM 执行 local-core-events.js（不 mock ServerCore，锁死 462 修复） ──
function bootEvents() {
  const s = { window: {}, console: { error() {} } };
  s.window = s; vm.createContext(s);
  vm.runInContext(text("src/original/local-core-utils.js"), s, { filename: "local-core-utils.js" });
  vm.runInContext("window.UnlockEventProgress = { ids: ['ivandi','muzan_ghoul','roman_nursery','preshi'], "
    + "isCompleted: () => false, complete: () => false };", s);
  vm.runInContext(text(LC), s, { filename: LC });
  return s.window.LocalCoreEventOps;
}
function ivandiCore() {
  return { flags: { ivandiUnlockPending: true, preshiUnlockSeen: true },
    chars: [{ id: "ivandi", locked: true, hp: 0, stats: { maxHp: 63 } },
      { id: "preshi", locked: false, hp: 112 }], defeatedElites: [] };
}
let vmOut = null, vmErr = null;
try {
  const ops = bootEvents();
  const core = ivandiCore();
  const r = ops.unlockEvent(core, { id: "ivandi" });
  vmOut = { changed: r.changed, apply: r.apply, locked: core.chars[0].locked,
    hp: core.chars[0].hp, seen: core.flags.ivandiUnlockSeen,
    pending: Object.hasOwn(core.flags, "ivandiUnlockPending") };
  // preshi 仅解锁未入队时也应允许 ivandi 结算
  const c2 = ivandiCore(); c2.chars[1].locked = true;
  vmOut.preshiFlagOnly = ops.unlockEvent(c2, { id: "ivandi" }).changed;
} catch (e) { vmErr = e.message; }
// 450 同函数回归独立执行，避免被 458 分支的注入异常连带打红（REVERT 精准判据）。
let muzanOut = null, muzanErr = null;
try {
  const ops2 = bootEvents();
  const mz = { flags: {}, chars: [{ id: "muzan", locked: true, hp: 0, stats: { maxHp: 72 } }],
    defeatedElites: ["tenri_merged_ghouls"] };
  const rm = ops2.unlockEvent(mz, { id: "muzan_ghoul" });
  muzanOut = { changed: rm.changed, seen: mz.flags.muzanGhoulUnlockSeen,
    unlocked: mz.flags.muzanGhoulUnlocked };
} catch (e) { muzanErr = e.message; }

check("A1", "462 修复：unlockEvent 用 core.flags.preshiUnlockSeen，VM 真实结算不抛 ReferenceError",
  !vmErr && vmOut?.changed === true && vmOut.apply === true,
  { vmErr, vmOut });
check("A2", "458 结算结果：ivandi 解锁入队 / hp=maxHp / 写 seen / 清 pending / preshi 仅 flag 也能通过",
  !vmErr && vmOut?.locked === false && vmOut.hp === 63
  && vmOut.seen === true && vmOut.pending === false
  && vmOut.preshiFlagOnly === true, { vmOut, vmErr });
check("A3", "450 muzan_ghoul 分支同函数无回归（双 flag 写入）",
  muzanOut?.changed === true && muzanOut.seen === true && muzanOut.unlocked === true,
  { muzan: muzanOut, muzanErr });
check("A4", "源码零裸 flags 引用：unlockEvent 函数体内必须全部走 core.flags",
  (() => { const s = text(LC), b = s.slice(s.indexOf("function unlockEvent"),
    s.indexOf("  return { unlockEvent, isSatisfied };"));
    return !b.split("\n").some(l => /\bflags\./.test(l) && !l.includes("core.flags")); })(), null);

// ── B. 450 / 453 / 458 三角色接线 ──
check("B1", "450 剧情结尾按钮 / 弹窗路由 / 两处 pending / 完成函数 / 全局登记齐备",
  has(MU, 'buttonAttribute: "data-muzan-ghoul-unlock-complete"')
  && has(BIND, 'bind("[data-muzan-ghoul-unlock-complete]"')
  && has(VILLA, 'muzanGhoulUnlock: state => window.MuzanUnlockEvents?.muzanUnlock?.(state)')
  && has(VILLA, '"romanNurseryUnlock", "muzanGhoulUnlock", "ivandiUnlock"')
  && has(HALL, 'window.MuzanUnlockEvents?.triggerPending?.(state)')
  && has(NEW, 'window.MuzanUnlockEvents?.triggerPending?.(state)')
  && has(MU, 'window.completeMuzanGhoulUnlockEvent = complete'), null);
check("B2", "450 完成后自动开放 453 兑换资格，且资格纯派生不落 flag",
  has(MU, 'window.FusedGirlUnlock?.openShop?.(state)')
  && has(FG, 'function openShop(state) { return isEligible(state); }')
  && has(FG, 'unlocked(state, d?.PREREQ_CHAR || "muzan")')
  && !has(FG, 'state.flags.fusedGirlShopOpen = true'), null);
check("B3", "453 殿堂显示 / ServerCore 拒绝 / 解锁提示 / 老档兼容四条接线",
  has(RENDER, 'if (c.id === "fused_girl") return window.FusedGirlUnlock?.isEligible?.(state) === true;')
  && has("src/original/local-core-character.js", 'if (id === "fused_girl" && !window.FusedGirlUnlock?.gate?.(core)) return outcomes.rejected;')
  && has(DATA, 'fused_girl: "解锁鬼舞辻无零后自动开放兑换，消耗精华宝珠 ×110"')
  && has(FG, 'function gate(core) { return isEligible({ flags: core?.flags, chars: core?.chars }); }'), null);
check("B4", "458 通关回调 → pending → 两处补弹 → 弹窗 → 结尾按钮 → 完成函数全链",
  has(EXTRA, 'window.IvandiUnlockEvents?.triggerClear?.(state, run)')
  && has(IV, 'state.flags[D()?.PENDING_FLAG] = true;')
  && has(HALL, 'window.IvandiUnlockEvents?.triggerPending?.(state)')
  && has(NEW, 'window.IvandiUnlockEvents?.triggerPending?.(state)')
  && has(VILLA, 'ivandiUnlock: state => window.IvandiUnlockEvents?.ivandiUnlock?.(state)')
  && has(IV, 'buttonAttribute: "data-ivandi-unlock-complete"')
  && has(BIND, 'bind("[data-ivandi-unlock-complete]"')
  && has(MODAL, 'ivandiUnlock: window.completeIvandiUnlockEvent')
  && has(IV, 'window.completeIvandiUnlockEvent = complete'), null);
check("B5", "三角色 unlockHints 与进度登记齐备",
  [ 'muzan: "首次击败被合体的食尸鬼少女们后触发剧情，消耗精华宝珠 ×120"',
    'fused_girl: "解锁鬼舞辻无零后自动开放兑换，消耗精华宝珠 ×110"',
    'ivandi: "普雷希解锁后，第一次通关水下列车·勇士级触发剧情加入"' ].every(k => has(DATA, k))
  && has("src/original/unlock-event-progress.js", 'ivandi: state => !!state.flags?.ivandiUnlockSeen')
  && has("src/original/unlock-event-progress.js", 'muzan_ghoul: state => !!state.flags?.muzanGhoulUnlocked'), null);
check("B6", "458 数据表口径：水下列车 / 勇士级 / 普雷希前置 / pending+seen 双 flag",
  has("src/original/data-ivandi.js", 'MISSION: "underwater_train"')
  && has("src/original/data-ivandi.js", 'DIFFICULTY: "warrior"')
  && has("src/original/data-ivandi.js", 'PREREQ_CHAR: "preshi"')
  && has("src/original/data-ivandi.js", 'PENDING_FLAG: "ivandiUnlockPending", SEEN_FLAG: "ivandiUnlockSeen"'), null);
check("B7", "462 实机与护栏登记 QA catalog，公告仍 150 行",
  has("tools/qa-test-catalog.js", '"check-462-unlock-chain.js"')
  && has("tools/qa-test-catalog.js", '"test-462-unlock-chain-live.js"')
  && text("src/original/update-notice-recent.js").split("\n").length === 6, null);
check("B8", "462 修复写进公告首期与四处文档",
  has("src/original/update-notice-recent.js", "【628 四项复查 / 公告清理】")
  && has(".ohmyagent/AGENTS.md", "462 解锁链")
  && has("docs/开发日记.md", "【628 四项复查 / 公告清理】")
  && has("docs/original/game-settings.md", "462 unlock-chain"), null);

const red = results.filter(x => !x.ok).map(x => x.id);
if (REVERT) {
  const want = EXPECTED[REVERT] || [];
  const precise = want.length && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  process.exit(precise ? 0 : 1);
}
console.log(`462 三新角色解锁链 / 解锁事件按键  严格检查  通过 ${results.length - red.length} / ${results.length}`);
process.exit(red.length ? 1 : 0);
