window.BattleEndPhase = deps => {
  const { allUnits, combat, draw } = deps;
  function run(state, unit) {
    const b = state?.battle;
    if (!b || !unit) return true;
    if (b.endPhaseUnitUid && b.endPhaseUnitUid !== unit.uid) return false;
    b.phase = 6;
    b.endPhaseUnitUid = unit.uid;
    // 时停：结束阶段技（如【百眼魅魔】）归属该单位，被时停时不发动；
    // 但回合清理仍需照常执行，故只清空步骤列表而不提前 return。
    const timeStopped = !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);
    const steps = [
      () => window.NonokaLokiSkills?.endTurn?.(state, unit, { draw }),
      () => window.GuestCharacterSkills?.endTurn?.(state, unit, { draw }),
      () => window.HoshinoSkills?.endTurn?.(state, unit),
      () => window.GerdaSkills?.endTurn?.(state, unit),
      () => window.BertisGerlotSkills?.endTurn?.(state, unit),
      () => window.CharacterSkinFX?.endTurn?.(state, unit),
      () => window.EnemySkills?.endTurn?.(state, unit, draw, combat.damage),
      // 591【魔后宝石】：敌方回合结束阶段核对本回合实体牌命中记录。
      () => window.DemonCastleBossSkills?.endTurn?.(state, unit),
      // 642【狮子奋迅】：本回合出牌阶段用过【杀】则叠 1 枚「迅猛」标记。
      () => window.DemonCastleGuySkills?.endTurn?.(state, unit),
      // 【火龙火箭筒】玩家侧「发动/跳过」面板要挂起整个结束阶段：
      // 吞掉 false 会让 cleanupTurn 在玩家决策前跑完（310 三轮实查真 BUG）。
      () => window.TenriJaminSkills?.endTurn?.(state, unit),
      // 【贪食之梦】玩家侧指定目标面板 / 敌方 AI 自动转移 / 食能持有者手牌收集。
      // 同 310 火箭筒口径：返回 false 挂起整个结束阶段，面板解决后续跑。
      () => window.TenriPakikiSkills?.endTurn?.(state, unit),
      // 【夏娃重刃】斯安威斯坦额外回合 + 魔王千影杀（结束阶段自动结算）。
      () => window.TenriEvaSkills?.endTurn?.(state, unit,
        { damage: combat.damage, draw }),
      () => window.UnderwaterTrainSkills?.endTurn?.(state, unit),
      () => window.ArtinaMariaSkills?.endTurn?.(state, unit),
      () => window.AbeKarunaDivaSkills?.endTurn?.(state, unit),
      () => window.AbeKarunaBubbleSkills?.endTurn?.(state, unit),
      () => window.AngelicaLukaSkills?.endTurn?.(state, unit),
      // 【飘浮掩体】改在温蒂自己的结束阶段触发；必须吞掉返回值：steps 里
      // 任何一步返回 false 都会挂起后续步骤，而 floatingCover 在不满足条件时返回 false。
      () => { if (unit?.ref === "wendy") window.WendyCadicisSkills?.floatingCover?.(state, unit, { pushFloat: combat.pushFloat }); return true; },
      () => window.NoaSideEffectSkills?.endTurn?.(state, unit, { damage: combat.damage, pushFloat: combat.pushFloat }),
      // 683 注释口径修正：【四次元背包】在结束阶段补牌并递增手牌上限；
      // 真正「只在出牌阶段（phase 4）生效、结束阶段不补牌/不弃牌」的是【淫气改造】，
      // 其挂点在 battle-turn-input 的 balanceHand，不在本步骤列表里。
      () => window.DargalisSkills?.endTurn?.(state, unit, { draw }),
      () => window.VirtualDragonSwordSkills?.endTurn?.(state, unit,
        { damage: combat.damage, draw }),
      () => window.RuinsCardSkills?.clearVulnerable?.(state, unit),
      () => promptSpeedAssault(state, unit),
    ];
    if (timeStopped) steps.length = 0;
    let index = Number.isInteger(b.endPhaseStep) ? b.endPhaseStep : 0;
    while (index < steps.length) {
      b.endPhaseStep = index + 1;
      if (steps[index++]() === false) return false;
      if (state.battle !== b) return false;
      // 720【敌方弃牌/结束阶段同类断续】：步骤内判定触发命运邪眼时 locked 会被
      // 置起，但 steps 循环不检查 locked，会继续跑完 cleanupTurn（turn 提前 +1、
      // 回合清理早于玩家点牌），判定结果跨回合才结算，且没有续跑闭包恢复结束阶段。
      // 与 310【火龙火箭筒】同口径：保留 endPhaseStep 并挂起整个结束阶段，
      // 由 _fateEyeEndPhaseResume 在收口后从本步骤重入。
      if (b.fateEyePrompt) return false;
    }
    delete b.endPhaseStep;
    delete b.endPhaseUnitUid;
    // 400 复查：【血之狂暴】的淫气上限加成清理是「回合口径收口」，不是技能发动。
    // 时停会清空整个 steps（结束阶段技能全禁），若挂在 steps 里就会漏清，
    // 让上一回合 +8 的加成残留到下一回合（真实实机 9/1 超额淫气）。
    // 与存储牌返还同款位置：挂起（return false）时不到这里，回合仍在进行、加成该留；
    // 所有步骤跑完或时停清空步骤后都无条件执行。
    window.RomanSkills?.clearRageBonus?.(unit);
    // 591【魔后刺剑】：本回合淫气上限加成同样在回合收口清（时停后也执行）。
    window.DemonCastleBossSkills?.clearRapierBonus?.(unit);
    // 角色牌上的存储牌「回合结束回归」是牌临时移出游戏后的规则清算，不是
    // 技能发动：时停会清空上面整个 steps，若挂在 steps 里会漏返还，牌会滞留
    // 到下个非时停回合甚至战斗结束。故放在所有结束步骤成功跑完之后、
    // cleanupTurn 之前无条件执行（挂起返回 false 时不会走到这里）。
    // ElranaAceNanaliSkills.endTurn / NanaliSealed.returnSealed 转发层保留，
    // 供预览 spec 与既有调用方直接使用。
    // 【兽女王之命】：等所有结束阶段技能（含挂起选人）结算完、回合真正收口，
    // 才登记额外回合；时停清空 steps 时不授予，与结束阶段技同口径。
    if (!timeStopped) window.GerdaSkills?.resolveQueenDecreeEndTurn?.(state, unit);
    window.BattleCharacterCardStorage?.endTurn?.(state);
    // 576 虚无属性是「规则清算」而非技能发动：时停清空 steps 后仍要执行，
    // 挂起（return false）时回合没结束、牌该留；位置与存储牌返还同款。
    window.BattleVoidCards?.consumeAtTurnEnd?.(state, unit);
    window.BattleTurnState.cleanupTurn(b, unit, true, allUnits(b));
    return true;
  }
  function promptSpeedAssault(state, unit) {
    const b = state?.battle;
    const ready = unit.side === "ally" && unit.hp > 0 && !unit.usedSpeedAssaultEnd
      && (unit.skills || []).some(skill => skill.name === "神速之袭")
      && b.enemies.some(enemy => enemy.hp > 0);
    if (!ready) return true;
    b.awaitingSpeedAssaultUid = unit.uid;
    window.BattleLog?.add?.(state, `${unit.name} 可以在结束阶段发动神速之袭。`);
    return false;
  }
  return { run };
};
