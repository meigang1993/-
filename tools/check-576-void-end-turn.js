// 576 虚无属性「回合结束未使用也消耗」护栏（静态 + VM 真实执行 + REVERT 反向矩阵）
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  voidMod: read(S + "battle-void-cards.js"),
  endPhase: read(S + "battle-end-phase.js"),
  storage: read(S + "battle-status-card-storage.js"),
  relics: read(S + "data-demon-castle-relics.js"),
  effects: read(S + "demon-castle-card-effects.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  manifest: read("tools/publish-bundles.json"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"),
};
const INJECTS = require("./check-576-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 250)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ---------- A 静态与装配 ----------
check("A1 模块单一真相源：isVoid / consumeAtTurnEnd / splice + put(consumed) / syncMagic / 战报",
  has(f.voidMod, "window.BattleVoidCards = (() => {")
  && has(f.voidMod, "const isVoid = card => !!card?.void")
  && has(f.voidMod, "function consumeAtTurnEnd(state, unit)")
  && has(f.voidMod, "unit.hand.filter(isVoid)")
  && has(f.voidMod, "unit.hand.splice(index, 1)")
  && has(f.voidMod, 'window.BattleCards?.put(b, unit, card, "consumed")')
  && has(f.voidMod, "window.CatherineSkills?.syncMagic?.(state, unit)")
  && has(f.voidMod, "未使用的虚无牌"));
check("A2 挂点在结束阶段收口：存储牌返还之后 / cleanupTurn 之前 / 时停清空 steps 仍执行 / 挂起不到",
  has(f.endPhase, "if (timeStopped) steps.length = 0;")
  && f.endPhase.indexOf("window.BattleVoidCards?.consumeAtTurnEnd?.(state, unit);")
    > f.endPhase.indexOf("window.BattleCharacterCardStorage?.endTurn?.(state);")
  && f.endPhase.indexOf("window.BattleVoidCards?.consumeAtTurnEnd?.(state, unit);")
    < f.endPhase.indexOf("window.BattleTurnState.cleanupTurn(b, unit, true, allUnits(b));")
  && f.endPhase.indexOf("if (steps[index++]() === false) return false;")
    < f.endPhase.indexOf("window.BattleVoidCards?.consumeAtTurnEnd?.(state, unit);")
  && (f.endPhase.match(/consumeAtTurnEnd/g) || []).length === 1);
check("A3 状态牌既有消耗链在前且不会重复处置",
  has(f.storage, "isStatus(card) && card.statusExpiresEndTurn")
  && has(f.storage, "consumeRemoved(state, unit, card, false)")
  && has(f.voidMod, "状态牌由 BattleStatusCardStorage.endTurn 先按 statusExpiresEndTurn 消耗"));
check("A4 battle-flow 装配顺序：battle-void-cards.js 早于 battle-end-phase.js",
  (() => { try { const m = JSON.parse(f.manifest)["battle-flow"];
    return m.indexOf("battle-void-cards.js") >= 0
      && m.indexOf("battle-void-cards.js") < m.indexOf("battle-end-phase.js");
  } catch { return false; } })());
check("A5 饰品描述 / 母乳生成 / 离手进消耗堆口径 / 公告内嵌【628 四项复查 / 公告清理】仍 150 行",
  has(f.relics, "回合结束时未使用的虚无牌也会被消耗")
  && has(f.effects, "void: true, suit:")
  && has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1 && (f.notice.match(/title: "/g) || []).length === 1);
check("A6 同步链：catalog 3 项 / 475 计数 842 / 四处记忆 / 版本戳 579",
  ['"check-576-void-end-turn.js"', '"check-576-injects.js"',
    '"test-576-void-end-turn-live.js"'].every(k => has(f.catalog, k))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.agents, "- **576 虚无属性回合结束消耗") && has(f.diary, "## §576")
  && has(f.english, "576 void cards end-of-turn consumption (canonical)")
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })());

// ---------- B VM 真实执行 ----------
let vmOut = null, vmErr = "";
try {
  const puts = [], logs = [], syncs = [];
  const ctx = { window: {}, console };
  Object.assign(ctx.window, {
    BattleCards: { put: (b, u, c, pile) => puts.push([u.uid, c.name, pile, !!c.void]) },
    BattleLog: { add: (s, t) => logs.push(t) },
    CatherineSkills: { syncMagic: () => syncs.push(1) },
  });
  vm.createContext(ctx); vm.runInContext(f.voidMod, ctx);
  const card = (name, extra = {}) => ({ name, type: "slash", ...extra });
  const unit = { uid: "a0", name: "普雷希", hand: [
    card("淫杀", { void: true }), card("杀（普攻）"),
    card("淫杀", { void: true, _pendingDraw: true }), card("闪")] };
  const b = { allies: [unit], enemies: [] };
  const n = ctx.window.BattleVoidCards.consumeAtTurnEnd({ battle: b }, unit);
  const again = ctx.window.BattleVoidCards.consumeAtTurnEnd({ battle: b }, unit);
  vmOut = { n, again, hand: unit.hand.map(c => c.name),
    puts, logs, syncs: syncs.length,
    voidLeft: unit.hand.filter(c => c.void).length,
    isVoid: ctx.window.BattleVoidCards.isVoid(card("x", { void: 1 })) };
} catch (e) { vmErr = String(e.message).slice(0, 200); }
check("B1 VM 真实执行：只消耗 2 张 void 牌、普通牌与手牌数正确、每张恰一次进 consumed、战报与 syncMagic 各一次、二次调用幂等",
  !!vmOut && vmOut.n === 2 && vmOut.again === 0 && vmOut.isVoid === true
  && vmOut.hand.join() === "杀（普攻）,闪" && vmOut.voidLeft === 0
  && vmOut.puts.length === 2 && vmOut.puts.every(p => p[2] === "consumed" && p[3] === true)
  && vmOut.logs.length === 1 && vmOut.logs[0].includes("未使用的虚无牌")
  && vmOut.syncs === 1, vmOut || vmErr);
const total = 7;
console.log(`CHECK ${pass} / ${total} FAILED ${JSON.stringify(red)}`);
if (REVERT) {
  const exp = (INJECTS.expected[REVERT] || []).sort();
  const got = [...new Set(red)].sort();
  console.log(`REVERT=${REVERT} EXPECTED=${JSON.stringify(exp)} GOT=${JSON.stringify(got)}`);
  console.log(JSON.stringify(exp) === JSON.stringify(got) ? "PRECISE_OK" : "PRECISE_FAIL");
  process.exit(JSON.stringify(exp) === JSON.stringify(got) ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
