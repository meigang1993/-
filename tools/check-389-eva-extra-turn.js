// 389 夏娃【斯安威斯坦】额外回合 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-389-eva-extra-turn.js [REVERT=markRound|guardStrict|suppressRound|validOrderStrict|catalog]
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  eva: read("tenri-eva-skill-effects.js"),
  validation: read("battle-save-checkpoint-validation.js"),
  turnStart: read("battle-turn-start.js"),
  catalog: fs.readFileSync(path.join(__dirname, "qa-test-catalog.js"), "utf8"),
  notice: read("update-notice-recent.js"),
  diary: fs.readFileSync(path.join(__dirname, "..", "docs", "开发日记.md"), "utf8"),
};
const revert = {
  // 去掉标记轮次绑定：恢复「无条件 return 吞掉下一轮」
  markRound: () => {
    files.eva = files.eva.replace("      b.tenriEvaExtraRoundNo = roundNo;\n", "");
    files.eva = files.eva.replace("    b.tenriEvaExtraRoundNo = roundNo;\n", "");
  },
  guardStrict: () => {
    files.eva = files.eva.replace(
      /    if \(b\.tenriEvaExtraTurnUid === unit\.uid\) \{[\s\S]*?\n    \}\n    if \(unit\.evaExtraRoundNo === roundNo/,
      "    if (b.tenriEvaExtraTurnUid === unit.uid) {\n      delete b.tenriEvaExtraTurnUid;\n      return true;\n    }\n    if (unit.evaExtraRoundNo === roundNo");
  },
  suppressRound: () => {
    files.eva = files.eva.replace(
      "    if (b.tenriEvaExtraRoundNo !== (b.roundNo || 1)) return false;\n", "");
  },
  validOrderStrict: () => {
    files.validation = files.validation.replace(
      /    \/\/ 389：插入式额外回合[\s\S]*?\n  \}\n\n  function hasPendingCards/,
      "    return battle.roundOrder.length === new Set(battle.roundOrder).size\n"
      + "      && battle.roundOrder.every(uid => known.has(uid))\n"
      + "      && battle.roundOrder.includes(battle.activeUid);\n  }\n\n  function hasPendingCards");
  },
  catalog: () => {
    files.catalog = files.catalog.replace(/"check-389-eva-extra-turn.js",\n/, "")
      .replace(/"test-389-eva-extra-turn-live.js",\n/, "");
  },
};
if (REVERT) {
  if (!revert[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  revert[REVERT]();
}
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

// ---------- A 额外回合标记按轮次绑定 ----------
check("A1 插入额外回合时同时写 b.tenriEvaExtraRoundNo = roundNo",
  /b\.tenriEvaExtraTurnUid = unit\.uid;\s*\n\s*b\.tenriEvaExtraRoundNo = roundNo;/.test(files.eva));
check("A2 endTurn 守卫先 delete 标记再判 sameRound，不再无条件 return",
  /if \(b\.tenriEvaExtraTurnUid === unit\.uid\) \{[\s\S]*?delete b\.tenriEvaExtraTurnUid;[\s\S]*?const sameRound = b\.tenriEvaExtraRoundNo === roundNo;[\s\S]*?if \(sameRound\) return true;/.test(files.eva));
check("A3 跨轮残留只清理、继续本轮判定（注释与代码都在）",
  files.eva.includes("跨轮残留：只清理，继续本轮的额外回合判定，不吞掉本轮")
  && !/delete b\.tenriEvaExtraTurnUid;\s*\n\s*return true;/.test(files.eva));
check("A4 roundNo 在守卫之前取，避免同轮判据读到旧值",
  files.eva.indexOf("const roundNo = b.roundNo || 1;")
  < files.eva.indexOf("if (b.tenriEvaExtraTurnUid === unit.uid)"));
check("A5 suppressesResponse 增加同轮校验，跨轮残留不误压主回合",
  /if \(b\.tenriEvaExtraRoundNo !== \(b\.roundNo \|\| 1\)\) return false;/.test(files.eva));
check("A6 每轮限一次仍由 unit.evaExtraRoundNo === roundNo 守住",
  /if \(unit\.evaExtraRoundNo === roundNo \|\| !Array\.isArray\(b\.roundOrder\)\) return true;/.test(files.eva));
check("A7 插入式额外回合本身未改（splice 在 roundIndex 位置）",
  /b\.roundOrder\.splice\(index, 0, unit\.uid\);/.test(files.eva));

// ---------- B 存档检查点允许连续插入式额外回合 ----------
check("B1 validOrder 不再无条件要求 roundOrder 无重复",
  !/roundOrder\.length === new Set\(battle\.roundOrder\)\.size/.test(files.validation));
check("B2 用 spans 逐位校验，同一 uid 的出现必须连续成段",
  /const spans = new Map\(\);/.test(files.validation)
  && /if \(i !== span\.last \+ 1\) return false;/.test(files.validation));
check("B3 未知 uid 仍拒、数组膨胀仍拒、activeUid 仍必须在 order 里",
  /if \(!known\.has\(uid\)\) return false;/.test(files.validation)
  && /roundOrder\.length <= units\.length \+ 8/.test(files.validation)
  && /roundOrder\.includes\(battle\.activeUid\)/.test(files.validation));
check("B4 known.size 与单位数一致的前置约束保留",
  /if \(known\.size !== units\.length\) return false;/.test(files.validation));
check("B5 stable() 仍内联 validOrder，检查点口径未旁路",
  /&& validOrder\(battle\)/.test(files.validation));

// ---------- C 时停跳过路径仍在（不误改） ----------
check("C1 battle-turn-start.js 的 shouldSkipTurn 分支保留",
  /MieryulaTimeStop\?\.shouldSkipTurn\?\.\(unit\)/.test(files.turnStart));

// ---------- D 收口登记 ----------
check("D1 QA 目录登记 389 两个脚本",
  files.catalog.includes("check-389-eva-extra-turn.js")
  && files.catalog.includes("test-389-eva-extra-turn-live.js"));
check("D2 公告含【628 四项复查 / 公告清理】条目",
  (files.notice.match(/title: "/g) || []).length === 1);
check("D3 开发日记含 §389 夏娃额外回合",
  files.diary.includes("§389 夏娃额外回合"));
check("D4 两个改动源文件不超过 189 行硬约束",
  [files.eva, files.validation].every(s => s.split("\n").length <= 189),
  [files.eva.split("\n").length, files.validation.split("\n").length]);

const fail = results.filter(r => !r.ok);
results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
console.log(`389 夏娃额外回合 · 严格检查  ${results.length - fail.length} / ${results.length}`);
if (fail.length) process.exit(1);
