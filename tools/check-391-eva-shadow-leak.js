// 391 魔王千影杀跨回合残留 / 技能载荷误计 · 静态护栏 + REVERT
// 用法：node tools/check-391-eva-shadow-leak.js [REVERT=noBeginClear|skillPayload|noEndClear|keepRoundMark|catalog]
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  turn: read("battle-turn-state.js"),
  eva: read("tenri-eva-skill-effects.js"),
  endPhase: read("battle-end-phase.js"),
  cleanup: read("battle-card-cleanup.js"),
  catalog: fs.readFileSync(path.join(__dirname, "qa-test-catalog.js"), "utf8"),
  notice: read("update-notice-recent.js"),
  diary: fs.readFileSync(path.join(__dirname, "..", "docs", "开发日记.md"), "utf8"),
  agents: fs.readFileSync(path.join(__dirname, "..", ".ohmyagent", "AGENTS.md"), "utf8"),
};
const revert = {
  noBeginClear: () => {
    files.turn = files.turn.replace("    unit.evaSlashThisTurn = 0; if (unit.shockHandCannonReady)",
      "    if (unit.shockHandCannonReady)");
  },
  skillPayload: () => {
    files.eva = files.eva.replace(
      '    if (card.type === "skill" || card._evaShadowSlash) return;\n', "");
  },
  noEndClear: () => {
    files.eva = files.eva.replace("    unit.evaSlashThisTurn = 0;\n", "");
  },
  keepRoundMark: () => {
    files.eva = files.eva.replace(
      "    const count = unit.evaSlashThisTurn || 0;",
      "    const count = unit.evaSlashRoundNo === roundNo ? (unit.evaSlashThisTurn || 0) : 0;");
  },
  catalog: () => {
    files.catalog = files.catalog.replace(/"check-391-eva-shadow-leak.js",\n/, "")
      .replace(/"test-391-eva-shadow-leak-live.js",\n/, "");
  },
};
if (REVERT) {
  if (!revert[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  revert[REVERT]();
}
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

// ---------- A 回合开始清零（主防线） ----------
check("A1 resetBeginTurn 无条件清零 evaSlashThisTurn",
  /unit\.evaSlashThisTurn = 0;/.test(files.turn));
check("A2 清零与全库 ...ThisTurn 同处 resetBeginTurn（不是 cleanupTurn / endTurn 专属）",
  files.turn.indexOf("function resetBeginTurn") < files.turn.indexOf("unit.evaSlashThisTurn = 0;")
  && files.turn.indexOf("unit.evaSlashThisTurn = 0;") < files.turn.indexOf("function cleanupTurn"));
check("A3 清零无条件（不在任何 if 分支内）",
  /;\s*\n\s*unit\.evaSlashThisTurn = 0;/.test(files.turn)
  || /unit\.kellyCardsUsed = 0;\s*\/\/[^\n]*\n\s*unit\.evaSlashThisTurn = 0;/.test(files.turn));
check("A4 battle-end-phase.js 时停 steps 清空口径未改（解释为何必须回合开始清零）",
  /if \(timeStopped\) steps\.length = 0;/.test(files.endPhase)
  && /TenriEvaSkills\?\.endTurn/.test(files.endPhase));

// ---------- B 技能载荷不再误计 ----------
check("B1 afterCardPlayed 排除 type:\"skill\" 纯结算载荷",
  /if \(card\.type === "skill" \|\| card\._evaShadowSlash\) return;/.test(files.eva));
check("B2 排除写在 _evaCounted 赋值与 isKill 之前",
  files.eva.indexOf('if (card.type === "skill" || card._evaShadowSlash) return;')
  < files.eva.indexOf("card._evaCounted = true;")
  && files.eva.indexOf("card._evaCounted = true;")
  < files.eva.indexOf("if (!isKill(card)"));
check("B3 341 撕裂伤口同款排除仍在（口径单一）",
  /card\.type === "skill" \|\| card\._evaShadowSlash/.test(files.eva));
check("B4 没有另造轮次判据（与夹具直接赋值兼容，全库 ...ThisTurn 统一口径）",
  !/evaSlashRoundNo/.test(files.eva));

// ---------- C 结束阶段与 389/390 载体未改坏 ----------
check("C1 endTurn 仍读 evaSlashThisTurn 并清零",
  /const count = unit\.evaSlashThisTurn \|\| 0;/.test(files.eva)
  && /unit\.evaSlashThisTurn = 0;/.test(files.eva));
check("C2 390 每轮一次判据（isExtraTurn + evaShadowRoundNo）保留",
  /!isExtraTurn && unit\.evaShadowRoundNo !== roundNo/.test(files.eva)
  && /unit\.evaShadowRoundNo = roundNo;/.test(files.eva));
check("C3 389 跨轮残留守卫 / 标记绑定 roundNo 保留",
  /const sameRound = b\.tenriEvaExtraRoundNo === roundNo;/.test(files.eva)
  && /b\.tenriEvaExtraRoundNo = roundNo;/.test(files.eva));
check("C4 384 全体指定 / 385 反应队列保留",
  /一次性指定\$\{foes\.length\}名敌方角色/.test(files.eva)
  && /BattleReactionQueue\?\.enqueue\?\.\(state, actions\)/.test(files.eva));
check("C5 _evaCounted 仍随出牌收尾清除（同牌重洗可再计数）",
  /"_evaCounted"/.test(files.cleanup));

// ---------- D 收口登记 / 行数 ----------
check("D1 QA 目录登记 391 两个脚本",
  files.catalog.includes("check-391-eva-shadow-leak.js")
  && files.catalog.includes("test-391-eva-shadow-leak-live.js"));
check("D2 公告含【628 四项复查 / 公告清理】条目",
  (files.notice.match(/title: "/g) || []).length === 1);
check("D3 开发日记含 §391",
  files.diary.includes("§391 千影杀残留"));
check("D4 AGENTS 含 391 纪律",
  files.agents.includes("391："));
check("D5 两个改动源文件不超过 189 行硬约束",
  files.turn.split("\n").length <= 189 && files.eva.split("\n").length <= 189,
  [files.turn.split("\n").length, files.eva.split("\n").length]);

const fail = results.filter(r => !r.ok);
results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
console.log(`391 千影杀残留 · 严格检查  ${results.length - fail.length} / ${results.length}`);
if (fail.length) process.exit(1);
