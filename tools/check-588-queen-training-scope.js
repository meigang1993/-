// 588 长期护栏：女王调教作用域（只对 trainedBy === source.uid 生效）与
// 击杀重置后 AI 再次发动分支。防止后续新增/改动技能漏补这两处判据。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  elite: read(S + "demon-castle-elite-skills.js"),
  hooks: read(S + "enemy-damage-hooks.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  live: read("tools/test-588-queen-training-scope-live.js"),
};
const injects = require("./check-588-injects");
const expected = injects.expected;
if (REVERT) {
  if (!injects[REVERT]) throw new Error(`未知 REVERT=${REVERT}`);
  injects[REVERT](f);
}
const has = (s, k) => s.includes(k);
const R = [];
const check = (name, ok, d) => { R.push([name, !!ok]); console.log(`${ok ? "✅" : "❌"} ${name}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 250) : ""}`); };
check("A1 追伤作用域：只认 trainedBy === source.uid，实体单体杀 + hpLoss + 额外段跳过",
  has(f.elite, "target.trainedBy !== source.uid")
  && has(f.elite, "!u?.isEntityCard?.(card) || !u?.isSingleKill?.(card) || !(hpLoss > 0)")
  && has(f.elite, "if (card?._extraSlashResolution) return;")
  && has(f.hooks, "afterTrainingDamage"));
check("A2 女王调教限定技守卫：已发动拒绝、同阵营/死亡目标拒绝",
  has(f.elite, "|| !has(actor, \"女王调教\") || actor.usedQueenTraining) return false")
  && has(f.elite, "target.side === actor.side || target.hp <= 0"));
check("A3 AI 重置后再次发动：无存活标记目标 + 次数可用 + 目标选存活敌方",
  has(f.elite, "const marked = units(state).find(x => x.trainedBy === actor.uid && x.hp > 0)")
  && has(f.elite, "if (!actor.usedQueenTraining && !marked && foes?.length)")
  && has(f.elite, "target: foes.find(x => x.hp > 0) || null"));
check("A4 有存活标记目标时不重复发动、改为单体杀追击被标记者",
  has(f.elite, "if (!marked) return null;")
  && has(f.elite, "return { card: kills[0], target: marked };"));
check("A5 同步链：catalog 842 / 588 实机登记 / 475 计数 842",
  has(f.catalog, '"test-588-queen-training-scope-live.js"')
  && require("./qa-test-catalog").tests.length === 842
  && has(f.audit475, "C.tests.length === 910"));
check("A6 588 实机覆盖无标记打/击杀不误触发与重置后 AI 两条路径",
  ["A1 真实出牌链", "A3 边界", "A4 真实击杀", "B1 重置后 AI", "B2 仍有存活标记目标"]
    .every(k => has(f.live, k)));
const red = R.filter(([, ok]) => !ok).map(([name]) => name);
if (REVERT) {
  const want = (expected[REVERT] || []).slice().sort().join(",");
  const got = red.map(name => name.slice(0, 2)).sort().join(",");
  console.log(want === got ? `PRECISE_OK revert=${REVERT} red=[${got}]` : `PRECISE_FAIL want=[${want}] got=[${got}]`);
  process.exit(want === got ? 0 : 1);
}
console.log(`\n588 女王调教作用域与 AI 护栏 ${R.filter(([, ok]) => ok).length} / ${R.length}`);
process.exit(red.length ? 1 : 0);
