// 711 安全拆分（189 行硬约束）：emil-fate-eye-intercept.js 的「判定链全部收口后」
// 统一驱动段。709 的两个回合开始续跑闭包 + 710 的最外层回合推进闭包 +
// 711 挂起期伤害动作补跑，都收在这里；装配顺序登记在 publish-bundles.json。
window.EmilFateEyeResume = ({ C }) => {
  function flushPhaseResume(state) {
    const b = state?.battle, d = C().D();
    if (!b || b[d.EYE_PROMPT] || b.locked) return false;
    // 711：先按序补跑挂起期被 locked 吞掉的连击/全体/连续全体伤害动作。
    // 每段补跑都会再走 afterDamage 钩子 → 可能再次挂起命运邪眼，此时
    // 保留回合续跑闭包，等玩家下一次改判/不发动收口再继续，形成逐段闭环。
    const Q = window.BattleReactionQueue;
    if (b.reactionQueue?.length && Q?.flush) {
      Q.flush(state, window.BattleSystem?.damage);
      if (b[d.EYE_PROMPT] || b.locked) return true;
    }
    // 714：判定挂起发生在【杀】前置钩子（prepareSlash）时，攻击流程剩余段
    // 与卡牌收尾钩子都登记为闭包，判定全部收口后按序补跑——否则改判/不发动
    // 后本次杀牌的伤害、封闪、连击整段丢失。补跑若再次挂起（受击后判定），
    // 保留队列交下一次收口，形成逐段闭环。
    const attacks = b._fateEyeAttackResumes;
    if (attacks?.length) {
      while (attacks.length && !b[d.EYE_PROMPT] && !b.locked) {
        const fn = attacks.shift();
        try { fn(); } catch (_) {}
      }
      b._fateEyeAttackResumes = attacks.length ? attacks : null;
      if (b[d.EYE_PROMPT] || b.locked) return true;
    }
    const finals = b._fateEyeCardFinalizes;
    if (finals?.length) {
      while (finals.length && !b[d.EYE_PROMPT] && !b.locked) {
        const fn = finals.shift();
        try { fn(); } catch (_) {}
      }
      b._fateEyeCardFinalizes = finals.length ? finals : null;
      if (b[d.EYE_PROMPT] || b.locked) return true;
    }
    const r = b._fateEyePhaseResume;
    if (r) { delete b._fateEyePhaseResume; r(state); }
    // 709：回合开始链恢复后，把被挂起推迟的「准备阶段收口」继续跑完。
    // phaseResume 若弹出神影手询问（locked），旧收口闭包不再挂在
    // idleResolvers 上等待（否则永不 resolve、残留到跨局）；交给按钮的
    // finishDrawPhase 重入 finishPrepare 重新收口。
    const prep = b._fateEyePrepareResume;
    let drovePrep = false;
    if (prep) {
      delete b._fateEyePrepareResume;
      if (!b[d.EYE_PROMPT] && !b.locked) { drovePrep = true; prep(); }
    }
    // 710：准备阶段技能判定挂起没有上面两个专用闭包时，兜底驱动最外层
    // 回合推进循环（advanceToInput 从当前 unit 重入，不重复 beginTurn）。
    // 若内层刚弹出神影手询问等新挂起，保留闭包等下一次收口。
    const turn = b._fateEyeTurnResume;
    if (turn && !r && !prep && !b[d.EYE_PROMPT] && !b.locked) {
      delete b._fateEyeTurnResume;
      turn();
    }
    // 720：敌方弃牌/结束阶段挂起时，battle-end-phase 保留 endPhaseStep 并挂起，
    // 由 enterEndPhase 登记的专用闭包从该步骤重入结束阶段并推进回合。
    // 与最外层 turnResume 互斥：同一次挂起若两者都在，只走专用闭包，避免重复推进。
    const endPhase = b._fateEyeEndPhaseResume;
    if (endPhase && !r && !prep && !turn && !b[d.EYE_PROMPT] && !b.locked) {
      delete b._fateEyeEndPhaseResume;
      delete b._fateEyeTurnResume;
      endPhase();
    }
    // 717：敌方出牌阶段（借刀杀人 / AOE / 连击等动画 commit 内判定）挂起时，
    // 由 advanceToInput 登记的专用闭包恢复「敌方出牌阶段 → 收尾 → 回合推进」。
    // 与上面四个闭包互斥登记，绝不重跑准备阶段与摸牌。
    const enemyPlay = b._fateEyeEnemyPlayResume;
    if (enemyPlay && !r && !prep && !turn && !b[d.EYE_PROMPT] && !b.locked) {
      delete b._fateEyeEnemyPlayResume;
      delete b._fateEyeEnemyPlayCapture;
      enemyPlay();
    }
    // 726：状态牌判定挂起时 _fateEyePhaseResume 只把 phase 推到 3（摸牌阶段），
    // 我方单位没有后续推进者 —— 改判/不发动后停在 phase 3，点「结束出牌」
    // 被 endPlay 的 phase!==4 守卫吞掉，回合永久卡住。这里在专用闭包都跑完
    // 且未锁未挂起后，从本 unit 重入最外层回合推进循环（跳过 beginTurn）。
    let droveAdvance = false;
    const adv = b._fateEyeAdvanceResume;
    const dedicated = drovePrep || !!turn || !!endPhase || !!enemyPlay;
    if (adv && !dedicated && b.phase < 4 && !b[d.EYE_PROMPT] && !b.locked) {
      delete b._fateEyeAdvanceResume;
      droveAdvance = true;
      adv();
    } else if (adv && (dedicated || b.phase >= 4) && !b[d.EYE_PROMPT]) delete b._fateEyeAdvanceResume;
    // 732：专用闭包驱动期间又挂起新的判定（影舞步/鬼斩 → 多状态牌连续判定），
    // 上面这条 adv 必须留到「最后一次收口」再驱动：phaseResume 只把 phase
    // 推到 3，敌方 AI / 出牌阶段否则无人接续，回合停在摸牌阶段。
    // 727【齐攻 × 鬼斩】：群尸齐攻的虚拟杀在判定挂起期整批登记为
    // ghoulSwarmResume（385 口径），而出牌阶段挂起的命运收口不走
    // resumeInterruptedActions，该链无人驱动 → 扩散虚拟杀全丢且残留。
    // 在所有闭包与补跑队列之后驱动一次；补跑若再次挂起，剩余队友由
    // resumeGhoulSwarm 重新登记，交下一次收口形成逐段闭环。
    const swarm = b.ghoulSwarmResume;
    if (swarm && !b[d.EYE_PROMPT] && !b.locked) {
      window.TenriGhoulSkills?.resumeGhoulSwarm?.(state);
      if (b[d.EYE_PROMPT] || b.locked) return true;
    }
    // 717：判定弹窗若还停在「命运邪眼已确认」软清理态且动画链已无判定事件，
    // 这里兜底撤掉，避免异常路径留下常驻弹窗（正常路径由判定动画接管并清掉）。
    if (b.judgement?.fateEyeSettled && !b[d.EYE_PROMPT]
      && !(b.animQueue || []).some(e => e?.type === "judgement"))
      b.judgement = null;
    return !!(r || prep || turn || enemyPlay || droveAdvance);
  }
  return { flushPhaseResume };
};
