// 阵亡弃牌与败北判定：从 battle-combat.js 拆出，保持对外行为完全一致。
// 依赖全部注入，加载期零副作用；缺文件时主文件显式抛错。
window.BattleCombatDefeat = ({ deps, allUnits, pendingFatalAnim, clearSelection }) => {
  function discardDeadHands(state, b) {
    const units = allUnits(b);
    units.filter(u => u.hp <= 0 && !window.SakuraRisaSkills?.pendingRevival?.(u)).forEach(u => {
      // 【贪食之梦】食能持有者 / 施术者阵亡时立即清算标记归属；否则死者不会再有
      // 结束阶段，collectFood 永不触发，标记留在尸体上导致本场战斗技能彻底失效。
      // 316：不挂持久的一次性守卫——复活（快速复生 / 丽莎）后单位可能再次获得
      // 「食能」并再次阵亡，守卫会残留导致第二次清算被整段跳过。幂等改由
      // TenriPakikiSkills.onUnitDead 自身保证（持有者分支清完即无标记可直接返回，
      // 施术者分支只在真有标记时才写日志）。
      window.TenriPakikiSkills?.onUnitDead?.(state, u);
      if (!u.deathDiscarded && u.hand?.length) {
        const cards = u.hand.splice(0); u.deathDiscarded = true;
        // 快乐玩具转换牌随阵亡弃置前还原，避免原战术牌永久变成【淫杀】。
        cards.forEach(card => window.TenriPakikiSkills?.revertHappyToy?.(card));
        // 327：阵亡弃置的是手牌，按「被弃置」写出牌区轨迹。
        window.BattleCards?.putMany?.(b, u, cards, "discard",
          { skipAfterHandLost: true, forcedDiscard: true });
        window.BattleLog.add(state, `${u.name} 被击倒，弃置所有手牌。`);
      }
      // 角色牌上的存储牌即使手牌为空也要清：按三国杀破军 FAQ，被击倒时
      // 扣置于武将牌旁的牌直接置入弃牌堆，不回到手牌、不触发获得牌类效果。
      if (!u.storedDiscarded) {
        window.BattleCharacterCardStorage?.discardForDead?.(state, u);
        u.storedDiscarded = true;
      }
    });
  }
  function checkDefeat(state) {
    const b = state.battle;
    // 450【尸鬼进化】：伤害链之外还有直接 applyDamage 的生命流失 / 自损 / DOT
    // 致死路径（399 已列出 7 处），不会跑 afterDamage，成长会整段漏掉。
    // 统一死亡结算入口在此兜底；伤害链里还有一次调用，_muzanDeathCounted 去重。
    window.MuzanSkills?.afterAnyDeath?.(state); window.TenriGhoulLeaderDeath?.settle?.(state); // 470 领主真死连带小兵退场（胜负链入口）
    if (!b || b.failedTriggered || b.pendingDefeat) return !!(b?.failedTriggered || b?.pendingDefeat);
    if (pendingFatalAnim(b)) return false;
    if (!b.test) discardDeadHands(state, b);
    if (b.test) { const fallen = b.allies.filter(a => a.hp <= 0 && !window.SakuraRisaSkills?.pendingRevival?.(a)); if (fallen.length) { fallen.forEach(a => { a.hp = a.maxHp; a.block = 0; }); b.testRecovery = true; clearTimeout(b.testRecoveryTimer); b.testRecoveryTimer = setTimeout(() => { if ((window.state && window.state !== state) || state.battle !== b) return; b.testRecovery = false; window.render?.(); }, 1200); window.BattleLog.add(state,"测试模式·生命恢复。"); } return false; }
    if (b.allies.some(a => a.hp > 0 || window.SakuraRisaSkills?.pendingRevival?.(a))) return false; b.failedTriggered = true; b.pendingDefeat = true; b.locked = true; clearSelection(b); return true;
  }
  return { discardDeadHands, checkDefeat };
};
