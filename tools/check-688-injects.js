// 688 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const injects = {
  noRebalance: f => {
    Object.keys(f).forEach(k => {
      // 把全部角色数据文件的新值还原成 687 基线（OLD_ROWS 逐项反推）。
      if (/^data-.*\.js$/.test(k) && k !== "data-world.js")
        f[k] = require("./check-688-injects.js").restore(f[k]);
    });
  },
  noPhantomFree: f => { f["chelsea-skills.js"] = f["chelsea-skills.js"]
    .replace("if (isSlashCard(card)) (b.chelseaPhantomSlashUids ||= []).push(card.uid);", "void 0;"); },
  noPhantomHook: f => { f["battle-card-playability.js"] = f["battle-card-playability.js"]
    .replace("    || !!window.ChelseaSkills?.noIntentCost?.(actor, card));  // 687 神影手获得的杀牌免淫气",
      ");  // 688 REVERT"); },
  noTurnClear: f => { f["battle-turn-state.js"] = f["battle-turn-state.js"]
    .replace("b.chelseaPhantomSlashUids = [];", "void 0;"); },
  noReleaseOnPile: f => { f["battle-cards-system.js"] = f["battle-cards-system.js"]
    .replace("if (!card._cardResolutionId) window.ChelseaSkills?.releasePhantomSlash?.(b, card);",
      "void 0;"); },
  noConsumeInSpend: f => { f["battle-combat-attack-flow.js"] = f["battle-combat-attack-flow.js"]
    .replace("if (noIntent) window.ChelseaSkills?.releasePhantomSlash?.(state?.battle, card);",
      "void 0;"); },
  noReleaseOnTransfer: f => { f["chelsea-skills.js"] = f["chelsea-skills.js"]
    .replace("if (isChelsea(from)) list.forEach(c => releasePhantomSlash(state?.battle, c));",
      "void 0;"); },
  oldTerm: f => { f["data-chelsea.js"] = f["data-chelsea.js"]
    .replace("不消耗淫气", "不消耗杀意"); },
};
// OLD 基线值 → 当前值的反向替换由 check 直接构造：这里用 exports.restore 注入。
const OLD_ROWS = require("./check-688-injects-rows.js");
function restore(src) {
  let s = src;
  for (const [id, from, to] of OLD_ROWS) {
    const re = new RegExp(`(id:\\s*"${id}"[\\s\\S]{0,400}?stats:\\s*\\{)([^}]+)(\\})`);
    s = s.replace(re, (m, a, body, c) => a + body.replace(
      new RegExp(`(\\b${from}:\\s*)-?\\d+`), (x, p) => p + to) + c);
  }
  return s;
}
injects.restore = restore;
injects.expected = {
  noRebalance: ["A1", "A5", "A6", "A7", "A8"],
  noPhantomFree: ["A10"], noPhantomHook: ["A10"], noTurnClear: ["A10"],
  noReleaseOnPile: ["A10"], noConsumeInSpend: ["A10"], noReleaseOnTransfer: ["A10"],
  oldTerm: ["A11"],
};
module.exports = injects;
module.exports.expected = injects.expected;
