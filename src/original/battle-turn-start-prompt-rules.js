// 709 安全拆分（189 行硬约束）：battle-turn-start.js 的 5 个准备阶段提示判据。
// 只搬执行块、逐字保留语义；无局部依赖，装配顺序登记在 publish-bundles.json。
window.BattleTurnStartPromptRules = () => {
  // 无谋冲拳属响应牌；麻痹（noResponse）禁止打出，准备阶段一并封堵。
  const shouldPromptReckless = (unit, battle) =>
    !unit.noResponse
    && !unit.recklessPromptDone
    && unit.hand.some(card => card.reckless && !card._pendingDraw)
    && (unit.side === "enemy" ? battle.allies : battle.enemies)
      .some(enemy => enemy.hp > 0);
  const shouldPromptSpeedAssault = (unit, battle) =>
    unit.side === "ally"
    && !unit.usedSpeedAssaultPrepare
    && UICommon.skillsOf(unit).some(skill => skill.name === "神速之袭")
    && battle.enemies.some(enemy => enemy.hp > 0);
  const shouldPromptMimic = unit =>
    unit.side === "ally"
    && UICommon.skillsOf(unit).some(skill => skill.name === "模仿之音");
  const shouldPromptExtract = (unit, battle) =>
    unit.side === "ally"
    && UICommon.skillsOf(unit).some(skill => skill.name === "榨取精华")
    && battle.allies.some(ally => ally.gender === "male" && ally.hp > 0);
  // 【兽女王之命】🔵：格尔达 / 另有存活队友 / 未时停 / 本回合未提示过。
  const shouldPromptQueenDecree = (unit, battle) => unit.side === "ally"
    && unit.ref === "gerda" && UICommon.skillsOf(unit).some(s => s.name === "兽女王之命")
    && !window.MieryulaTimeStop?.isSkillDisabled?.(unit) && !battle.queenDecreePrompted
    && battle.allies.some(ally => ally.uid !== unit.uid && ally.hp > 0);
  return { shouldPromptReckless, shouldPromptSpeedAssault, shouldPromptMimic,
    shouldPromptExtract, shouldPromptQueenDecree };
};
