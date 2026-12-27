// 693 护栏 REVERT 注入：模拟三张清单各漏登 fateEyePrompt，精准打红 A1。
const expected = {
  noCompact: ["A1"], noCheckpoint: ["A1"], noRecovery: ["A1"],
};
const strip = (F, key) => { F[key] = F[key].replace('"fateEyePrompt", ', "").replace(', "fateEyePrompt"', ""); };
module.exports = {
  expected,
  noCompact: F => strip(F, "compact"),
  noCheckpoint: F => strip(F, "checkpoint"),
  noRecovery: F => strip(F, "recovery"),
};
