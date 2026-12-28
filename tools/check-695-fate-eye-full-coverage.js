// 695【命运邪眼】全量覆盖护栏：判定产生点 / resume 续跑 / 分类口径 / 落盘清理。
// 支持 REVERT 注入（内联），按 101+48 矩阵同口径精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const FILES = {
  intercept: "src/original/emil-fate-eye-intercept.js",
  eye: "src/original/emil-fate-eye.js",
  triggers: "src/original/battle-status-card-triggers.js",
  enemy: "src/original/enemy-skills.js",
  underwater: "src/original/underwater-train-skills.js",
  underwaterPrepare: "src/original/underwater-train-prepare-skills.js",
  ruins: "src/original/ruins-elite-prepare-skills.js",
  barrett: "src/original/manny-barrett-judge.js",
  gerlot: "src/original/gerlot-revenge-skills.js",
  muzan: "src/original/muzan-blood-thorn.js",
  kasim: "src/original/demon-castle-kasim-skills.js",
  kasimCommon: "src/original/demon-castle-kasim-common.js",
  boss: "src/original/demon-castle-boss-skills.js",
  pakiki: "src/original/tenri-pakiki-combat.js",
  machine: "src/original/machine-factory-skills.js",
  killHooks: "src/original/enemy-kill-hooks.js",
  compact: "src/original/store-compact.js",
  checkpoint: "src/original/battle-save-checkpoint-validation.js",
  recovery: "src/original/app-runtime-recovery.js",
  dataMachine: "src/original/data-machine-factory-enemies.js",
  relics: "src/original/data-relics.js",
};
Object.entries(FILES).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  noIntercept: f => { f.intercept = f.intercept.replace("function guardDraw(", "function guardDrawRemoved("); },
  noGuardSource: f => { f.barrett = f.barrett.replace("I.guardDraw", "I.guardDrawRemoved"); },
  noResume: f => { f.boss = f.boss.replace("() => useMagicEye(state, actor, card)", "null"); },
  noCompactRelease: f => { f.compact = f.compact.replace("if (eyePrompt || hadChelseaPrompt) battle.locked = false;", "void eyePrompt;"); },
};
const EXPECTED = { noIntercept: ["A1"], noGuardSource: ["A2"],
  noResume: ["A3"], noCompactRelease: ["A5"] };
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 拦截层四类挂点齐全（询问 / 揭牌包装 / 改判结算 / 改判牌消费）且 pick 有 chain 分支",
  ["function shouldAsk(", "function guardDraw(", "function settle(", "function forcedCard("]
    .every(x => has(F.intercept, x))
  && has(F.eye, 'p.kind === "chain"')
  && has(F.intercept, "_fateEyePassAll"));
// A2 全库判定产生点：直接 guardDraw 或复用统一源 drawJudge（其内含 guardDraw）
const DIRECT = ["triggers", "enemy", "underwater", "ruins", "barrett", "gerlot"];
const SHARED = ["muzan", "kasimCommon", "boss", "pakiki"];
check("A2 10 个判定产生点全覆盖：6 个直接 guardDraw + 4 个复用统一判定源",
  DIRECT.every(k => /\.guardDraw\(/.test(F[k]))
  && SHARED.every(k => has(F[k], "BattleStatusCardTriggers")
    && has(F[k], "drawJudge")));
// A3 各调用点带 resume 续跑闭包（挂起后能重跑整条链）
check("A3 判定链调用点都带续跑闭包（698：有前置副作用的链改为无前置 step 重入）",
  has(F.boss, "() => useMagicEye(state, actor, card)")
  && has(F.pakiki, "const step = () => {")
  && has(F.muzan, "() => afterDamage(state, actor, target, card, hpLoss, blockLoss, api)")
  && has(F.kasim, "const step = () => {")
  && has(F.machine, "const step = () => {")
  && has(F.killHooks, "const step = () => {")
  && has(F.underwaterPrepare, "() => jokerCarnival(state, unit)")
  && has(F.gerlot, "() => queueHeadshot("));
// A4 分类口径：判定类技能 / 觉醒技内含判定 / 饰品拼花 / 判定类状态牌
check("A4 分类口径：歼灭模式是觉醒技（内含判定）、剪刀刃是拼花饰品，均不与判定类技能混列",
  has(F.dataMachine, 'type: "awakening"') && has(F.dataMachine, "歼灭模式")
  && has(F.relics, "剪刀刃") && has(F.machine, "电磁反制装置")
  && has(F.triggers, "judgement"));
// A5 挂起态落盘/恢复/检查点清单齐全，且 locked 释放
check("A5 三张挂起清单 + 瞬态标记清理 + 落盘释放 locked",
  ["compact", "checkpoint", "recovery"].every(k => has(F[k], '"fateEyePrompt"'))
  && has(F.compact, '"_fateEyeForced"') && has(F.compact, '"_fateEyePassAll"')
  && has(F.compact, "if (eyePrompt || hadChelseaPrompt) battle.locked = false;"));
const want = R && EXPECTED[R];
if (R) {
  const ok = want && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`695 命运邪眼全量覆盖护栏  ${pass} / 5`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
