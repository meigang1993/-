// 693【命运邪眼】改判挂起态落盘/检查点/报错恢复三张清单护栏。
// 与 680 补 chelseaPhantomHand 同纪律：任一张清单漏登，挂起中落盘会留下
// status 牌副本，读档后 pick 的 unit.hand.includes(p.status) 失效并 cancel，
// 本次判定整段丢失；报错恢复也不会认作可恢复提示。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const INJ = R ? require("./check-693-injects.js") : null;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
Object.entries({
  compact: "src/original/store-compact.js",
  checkpoint: "src/original/battle-save-checkpoint-validation.js",
  recovery: "src/original/app-runtime-recovery.js",
  eye: "src/original/emil-fate-eye.js",
  turn: "src/original/battle-turn-state.js",
}).forEach(([k, v]) => F[k] = read(v));
if (R && INJ[R]) INJ[R](F);
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 三张挂起态清单都登记 fateEyePrompt（压缩 / 检查点 / 报错恢复）",
  has(F.compact, '"fateEyePrompt"') && has(F.checkpoint, '"fateEyePrompt"')
  && has(F.recovery, '"fateEyePrompt"'));
check("A2 命运邪眼挂起键与回合开始清理同源",
  has(F.eye, "b[d.EYE_PROMPT]") && has(F.eye, "b.locked = true")
  && has(F.turn, "b.fateEyePrompt = null")
  && has(F.recovery, "hasBlockingBattlePrompt"));
const EXPECTED = R && INJ.expected[R];
if (R) {
  const got = red.slice();
  const ok = EXPECTED && got.length === EXPECTED.length
    && EXPECTED.every((x, i) => got[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${EXPECTED}] got=[${got}]`);
  if (!ok) process.exit(1);
} else {
  console.log(`693 命运邪眼挂起态清单护栏  ${pass} / 2`);
  if (red.length) { console.log("RED=" + red.join()); process.exit(1); }
}
