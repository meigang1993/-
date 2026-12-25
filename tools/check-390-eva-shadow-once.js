// 390 魔王千影杀每轮一次 + 调度夹具修复 + 群尸齐攻属性口径 · 静态护栏 + REVERT
// 用法：node tools/check-390-eva-shadow-once.js [REVERT=shadowEveryTurn|noExtraFlag|noRoundMark|countLeak|fixtures|catalog]
const fs = require("fs");
const path = require("path");
const cp = require("child_process");
const ROOT = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  eva: read("tenri-eva-skill-effects.js"),
  input: read("battle-turn-input.js"),
  ghoul: read("tenri-ghoul-core.js"),
  cleanup: read("battle-card-cleanup.js"),
  fixtures: fs.readFileSync(path.join(__dirname, "battle-resume-save-fixtures.js"), "utf8"),
  catalog: fs.readFileSync(path.join(__dirname, "qa-test-catalog.js"), "utf8"),
  notice: read("update-notice-recent.js"),
  diary: fs.readFileSync(path.join(__dirname, "..", "docs", "开发日记.md"), "utf8"),
};
const revert = {
  shadowEveryTurn: () => {
    files.eva = files.eva.replace(
      "if (count > 0 && !isExtraTurn && unit.evaShadowRoundNo !== roundNo) {",
      "if (count > 0) {");
  },
  noExtraFlag: () => {
    files.eva = files.eva.replace(
      /    const isExtraTurn = b\.tenriEvaExtraTurnUid === unit\.uid\n      && b\.tenriEvaExtraRoundNo === roundNo;\n/, "");
  },
  noRoundMark: () => {
    files.eva = files.eva.replace("      unit.evaShadowRoundNo = roundNo;\n", "");
  },
  countLeak: () => {
    files.eva = files.eva.replace("    unit.evaSlashThisTurn = 0;\n", "");
  },
  fixtures: () => {
    files.fixtures = files.fixtures.replace('    "noa-charm-discard.js",\n', "")
      .replace('    "noa-charm-skills.js",\n', "");
  },
  catalog: () => {
    files.catalog = files.catalog.replace(/"check-390-eva-shadow-once.js",\n/, "")
      .replace(/"test-390-eva-shadow-once-live.js",\n/, "");
  },
};
if (REVERT) {
  if (!revert[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  revert[REVERT]();
}
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

// ---------- A 千影杀：每轮只在主回合结束阶段发动一次 ----------
check("A1 发动条件显式排除额外回合（!isExtraTurn）",
  /if \(count > 0 && !isExtraTurn &&/.test(files.eva));
check("A2 isExtraTurn = 同轮的 tenriEvaExtraTurnUid + tenriEvaExtraRoundNo",
  /const isExtraTurn = b\.tenriEvaExtraTurnUid === unit\.uid\s*\n\s*&& b\.tenriEvaExtraRoundNo === roundNo;/.test(files.eva));
check("A3 发动条件带 evaShadowRoundNo !== roundNo 每轮防重复",
  /unit\.evaShadowRoundNo !== roundNo/.test(files.eva));
check("A4 发动时把本轮标记为已发动",
  /if \(count > 0[\s\S]{0,160}?\{\s*\n\s*unit\.evaShadowRoundNo = roundNo;/.test(files.eva));
const clearIdx = files.eva.indexOf("unit.evaSlashThisTurn = 0;");
const condIdx = files.eva.indexOf("if (count > 0 && !isExtraTurn");
check("A5 evaSlashThisTurn 在条件之前无条件清零（额外回合用杀不泄漏到下一轮）",
  clearIdx >= 0 && condIdx >= 0 && clearIdx < condIdx,
  { clearIdx, condIdx });
check("A6 roundNo 只在函数开头声明一次（390 与 389 守卫共用同一轮次）",
  (files.eva.match(/const roundNo = b\.roundNo \|\| 1;/g) || []).length === 1);
const extraIdx = files.eva.indexOf("const isExtraTurn");
const guardIdx = files.eva.indexOf("if (b.tenriEvaExtraTurnUid === unit.uid)");
check("A7 isExtraTurn 在 389 守卫清理标记之前计算",
  extraIdx >= 0 && guardIdx >= 0 && extraIdx < guardIdx,
  { extraIdx, guardIdx });
check("A8 389 额外回合守卫未退化（sameRound / 跨轮残留 / 标记绑定）",
  /const sameRound = b\.tenriEvaExtraRoundNo === roundNo;/.test(files.eva)
  && files.eva.includes("跨轮残留：只清理，继续本轮的额外回合判定，不吞掉本轮")
  && /b\.tenriEvaExtraRoundNo = roundNo;/.test(files.eva));
check("A9 千影杀载体（384 全体指定 / 385 反应队列）未改坏",
  /一次性指定\$\{foes\.length\}名敌方角色/.test(files.eva)
  && /BattleReactionQueue\?\.enqueue\?\.\(state, actions\)/.test(files.eva));
check("A10 额外回合仍每轮限一次、splice 插入未改",
  /if \(unit\.evaExtraRoundNo === roundNo \|\| !Array\.isArray\(b\.roundOrder\)\) return true;/.test(files.eva)
  && /b\.roundOrder\.splice\(index, 0, unit\.uid\);/.test(files.eva));

// ---------- B 调度夹具补齐 NoaCharmSkills ----------
check("B1 夹具 loadTurnRuntime 装载 noa-charm-discard.js 与 noa-charm-skills.js",
  files.fixtures.includes('"noa-charm-discard.js"')
  && files.fixtures.includes('"noa-charm-skills.js"'));
check("B2 discard 工厂先于 skills 装配（skills 装配时强校验）",
  files.fixtures.indexOf('"noa-charm-discard.js"')
  < files.fixtures.indexOf('"noa-charm-skills.js"'));
check("B3 battle-turn-input.js 的 enterPlayPhase 挂点保持原样",
  /if \(!window\.NoaCharmSkills\?\.enterPlayPhase\?\.\(state, unit, draw, onStep\)\) return;/.test(files.input));
let schedRc;
try {
  cp.execFileSync(process.execPath,
    [path.join(__dirname, "test-battle-checkpoint-scheduling.js")],
    { cwd: path.join(__dirname, ".."), stdio: "ignore", timeout: 120000 });
  schedRc = 0;
} catch (e) { schedRc = e.status == null ? -1 : e.status; }
check("B4 test-battle-checkpoint-scheduling.js 实跑 rc=0（恢复后敌方回合继续）",
  schedRc === 0, { rc: schedRc });

// ---------- C 群尸齐攻属性口径（未改坏） ----------
check("C1 群尸齐攻仍用 C.clean(card) + copyPlayable 生成同名虚拟杀",
  /const base = \{ \.\.\.C\.clean\(card\), name: card\.name, type: "slash" \};/.test(files.ghoul)
  && /C\.copyPlayable\(base, \{/.test(files.ghoul)
  && /C\?\.copyPlayable\?\.\(pending\.card, \{/.test(files.ghoul));
check("C2 虚拟杀带 virtual / generatedBySkill / _ghoulSwarmVirtual 防递归",
  /generatedBySkill: "群尸齐攻"/.test(files.ghoul)
  && /_ghoulSwarmVirtual: true/.test(files.ghoul));
check("C3 348 鬼淫手快照恢复仍在（实体牌恢复、不污染共享牌堆）",
  /_ghoulRelicSnapshot/.test(files.cleanup)
  && /delete card\._ghoulRelicSnapshot;/.test(files.cleanup));

// ---------- D 收口登记 ----------
check("D1 QA 目录登记 390 两个脚本",
  files.catalog.includes("check-390-eva-shadow-once.js")
  && files.catalog.includes("test-390-eva-shadow-once-live.js"));
check("D2 公告含【628 四项复查 / 公告清理】条目",
  (files.notice.match(/title: "/g) || []).length === 1);
check("D3 开发日记含 §390",
  files.diary.includes("§390 千影杀每轮一次"));
check("D4 tenri-eva-skill-effects.js 不超过 189 行硬约束",
  files.eva.split("\n").length <= 189, files.eva.split("\n").length);

const fail = results.filter(r => !r.ok);
results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
console.log(`390 千影杀每轮一次 + 调度夹具 · 严格检查  ${results.length - fail.length} / ${results.length}`);
if (fail.length) process.exit(1);
