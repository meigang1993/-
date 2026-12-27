// 694【命运邪眼】判定覆盖面静态矩阵：登记全库「判定牌产生点」与改判挂点位置，
// 作为后续把改判扩展到判定类技能/饰品的唯一清单，防止新增判定链悄悄绕过改判。
// 支持 REVERT 注入（内联），按 101+48 矩阵同口径精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const FILES = {
  triggers: "src/original/battle-status-card-triggers.js",
  eye: "src/original/emil-fate-eye.js",
  intercept: "src/original/emil-fate-eye-intercept.js",
  eyeUi: "src/original/emil-fate-eye-ui.js",
  underwater: "src/original/underwater-train-skills.js",
  underwaterPrepare: "src/original/underwater-train-prepare-skills.js",
  ruins: "src/original/ruins-elite-prepare-skills.js",
  muzan: "src/original/muzan-blood-thorn.js",
  // 695 安全拆分：巴特雷判定事件已从 manny-skills.js 移入本文件。
  manny: "src/original/manny-barrett-judge.js",
  gerlot: "src/original/gerlot-revenge-skills.js",
  enemy: "src/original/enemy-skills.js",
  kasim: "src/original/demon-castle-kasim-common.js",
  kasimSkills: "src/original/demon-castle-kasim-skills.js",
  boss: "src/original/demon-castle-boss-skills.js",
  pakiki: "src/original/tenri-pakiki-combat.js",
  machine: "src/original/machine-factory-skills.js",
  killHooks: "src/original/enemy-kill-hooks.js",
  amulet: "src/original/gaianis-amulet-skills.js",
  utils: "src/original/card-utils.js",
  relics: "src/original/data-relics.js",
  overlays: "src/original/ui-battle-overlays.js",
};
Object.entries(FILES).forEach(([k, v]) => F[k] = read(v));
const INJECTS = {
  // 改判挂点被摘掉 → A1 打红
  noOffer: f => { f.triggers = f.triggers.replace("window.EmilFateEye?.offer?.(", "window.EmilFateEye?.none?.("); },
  // 695 新增注入：拦截层被摘掉 → A1 打红
  noIntercept: f => { f.intercept = f.intercept.replace("function shouldAsk", "function shouldAskRemoved"); },
  // 任一判定产生点被改名/摘掉 → A2 打红
  noJudgeSource: f => { f.manny = f.manny.replace('type: "judgement"', 'type: "removed"'); },
  // 复用链不再走统一 drawJudge → A3 打红
  noSharedSource: f => { f.pakiki = f.pakiki.replace("window.BattleStatusCardTriggers?.drawJudge?.(", "window.Missing?.drawJudge?.("); },
};
const EXPECTED = { noOffer: ["A1"], noIntercept: ["A1"], noJudgeSource: ["A2"], noSharedSource: ["A3"] };
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
// A1 改判挂点：唯一在状态牌判定循环（drawJudge 之前）询问
// 695：改判从状态牌扩到全库判定链，挂点变成两类（status offer / chain guardDraw）。
check("A1 命运邪眼两类挂点：状态牌 judgement 循环 offer + 统一判定源 guardDraw 拦截",
  has(F.triggers, "window.EmilFateEye?.offer?.(")
  && has(F.triggers, "EmilFateEyeIntercept")
  && has(F.intercept, "function shouldAsk(") && has(F.intercept, "function settle")
  && has(F.eye, "p.kind === \"chain\"")
  && ["underwater", "enemy", "ruins", "manny", "gerlot", "muzan"]
    .every(k => !has(F[k], "EmilFateEye?.offer?.(")));
// A2 全库 10 个 judgement 事件产生点（含改判后的 pushAnim）
const SOURCES = ["triggers", "eye", "underwater", "ruins", "muzan", "manny",
  "gerlot", "enemy", "kasim"];
check("A2 9 个判定事件产生文件都保留 type: judgement（清单防漂移）",
  SOURCES.every(k => has(F[k], 'type: "judgement"')));
// A3 4 条技能/饰品判定复用统一 drawJudge（未来扩展改判的单一真相源）
check("A3 4 条复用链（血刺/人鱼悲歌/梦/回归魔眼）走 BattleStatusCardTriggers.drawJudge",
  has(F.muzan, "BattleStatusCardTriggers.drawJudge")
  && has(F.kasim, "BattleStatusCardTriggers.drawJudge")
  && has(F.pakiki, "BattleStatusCardTriggers?.drawJudge?.(")
  && has(F.boss, "BattleStatusCardTriggers?.drawJudge?.("));
// A4 判定类技能/饰品清单完整（敌方判定链 / 拼花饰品 / 护符压制 / 中性判定）
check("A4 判定类技能与饰品清单登记完整（含拼花 clash 与护符压制）",
  ["drawJudge(state.battle, target, \"电磁反制装置\"", "铁甲红怒", "红缨连鬼斩"]
    .every(x => has(F.machine, x) || has(F.killHooks, x) || has(F.enemy, x))
  && has(F.underwaterPrepare, "鬼牌狂欢") && has(F.underwaterPrepare, "吞食")
  && has(F.relics, "剪刀刃") && has(F.amulet, "suppressJudgement")
  && has(F.utils, "NEUTRAL_JUDGEMENTS") && has(F.overlays, "EmilFateEyeUI?.prompt"));
const want = R && EXPECTED[R];
if (R) {
  const ok = want && red.length === want.length && want.every((x, i) => red[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`694 命运邪眼判定覆盖面矩阵护栏  ${pass} / 4`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
