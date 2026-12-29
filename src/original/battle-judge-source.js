// 710【判定来源】：判定弹窗与命运邪眼提示条的「状态牌 / 技能」分类单一真相源。
// 状态牌判定名从 BattleStatusCardRegistry.definitions 动态取，不硬编码中文名，
// 新增状态牌 / 判定类技能时两处显示自动同源，不会出现弹窗只写名字、
// 玩家分不清「这是状态牌判定还是技能判定」的情况。
window.BattleJudgeSource = (() => {
  // 只有这 5 张状态牌参与判定阶段揭牌；地雷（猜拳）/ 粘液 / 大便不是判定牌。
  const STATUS_JUDGE_KEYS = ["stun", "seal", "paralysis", "confusion", "freeze"];
  const definitionOf = key => window.BattleStatusCardRegistry?.create?.(key);
  const statusNames = () => STATUS_JUDGE_KEYS.map(definitionOf)
    .map(def => def?.name).filter(Boolean);
  function kindOf(skill) {
    return statusNames().includes(String(skill || "")) ? "状态牌" : "技能";
  }
  function nameOf(skill) { return String(skill || "判定"); }
  // 主标题：状态牌【眩晕】判定 / 技能【影舞步】判定。
  function labelOf(skill) { return `${kindOf(skill)}【${nameOf(skill)}】判定`; }
  // 来源行：判定来源：状态牌 · 眩晕 / 判定来源：技能 · 影舞步。
  // 状态牌另带注册表说明（tooltip），玩家能当场看清这张状态牌的效果。
  function detailOf(skill) {
    const name = nameOf(skill), kind = kindOf(name);
    const key = kind === "状态牌"
      ? STATUS_JUDGE_KEYS.find(k => definitionOf(k)?.name === name) : null;
    const text = key ? definitionOf(key)?.text || "" : "";
    return { name, kind, key, text, source: `判定来源：${kind} · ${name}` };
  }
  return { STATUS_JUDGE_KEYS, statusNames, kindOf, nameOf, labelOf, detailOf };
})();
