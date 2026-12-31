// 【被合体的食尸鬼少女们】三技能核心；453 起合成少女（ally）复用结算链。
// 六体女尸 / 群尸齐攻 / 尸鬼飞袭（0/1/2 倍各 1/3）；拆出以避主文件超 189 行。
window.TenriGhoulCore = (() => {
  const ID = "tenri_merged_ghouls";
  const isBoss = unit => unit?.ai === ID || unit?.id === ID || unit?.ref === ID;
  // 453：合成少女（ally）复用三技能结算链，只认带【六体女尸】的我方单位。
  const isFusedAlly = u => u?.side === "ally" && (u?.ref === "fused_girl" || u?.id === "fused_girl"
    || (u?.skills || []).some(s => s?.name === "六体女尸"));
  const isGhoulUser = u => isBoss(u) || isFusedAlly(u);
  const alive = unit => !!unit && unit.hp > 0;
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  const line = (state, unit, name, target) =>
    window.BattleLines?.skill?.(state, unit, name, target);
  const attackOf = unit => (unit?.stats?.attack || 0) + (unit?.tempAttack || 0);
  const stopped = unit => !!window.MieryulaTimeStop?.isSkillDisabled?.(unit);
  const teamOf = (state, unit) => (unit?.side === "ally"
    ? state?.battle?.allies : state?.battle?.enemies) || [];
  const foesOf = (state, unit) => (unit?.side === "ally"
    ? state?.battle?.enemies : state?.battle?.allies) || [];
  const bodies = unit => Math.max(0, unit?.ghoulBodies || 0);
  // 453 复查：三档随机单一真相源，走 state 级确定性随机流（0/1/2 各 1/3）。
  const SWOOP_ROLLS = [0, 1, 2];
  const rollSwoop = state => window.GameRandom?.sample?.(SWOOP_ROLLS, state) ?? 0;
  // 454：技能批量扩散的虚拟杀与【红缨连鬼斩】派生杀同口径——不是玩家真实出牌，
  // 关闭出牌后钩子链 / 不计 MVP / 不污染「本回合未出杀」判据，避免神心自愈回血、
  // 橘千樱每条扩散杀再开一轮判定、母亲怀表与震感手炮失效等副作用。
  const SWARM_EXTRA = { virtual: true, temporary: true, void: true,
    noIntentCost: true, _skipHandMove: true, skipAfterCardPlayed: true,
    skipMvpCardCount: true, _skipPlayedSlashFlag: true,
    generatedBySkill: "群尸齐攻", _ghoulSwarmVirtual: true };

  // 头像徽章：与「待复活」「敏感」等状态同走 unit.statuses，
  // UI 侧 statusText 把「女体N」渲染成「女N」，消耗后实时刷新数量。
  function badge(unit) {
    if (!unit) return;
    unit.statuses = (unit.statuses || []).filter(s => !/^女体\d*$/.test(s));
    if (bodies(unit) > 0) unit.statuses.push(`女体${bodies(unit)}`);
  }
  function battleStart(state) {
    const units = (state?.battle?.allies || []).concat(state?.battle?.enemies || []);
    units.filter(isGhoulUser).forEach(unit => {
      unit.ghoulBodies = 5;
      badge(unit);
      log(state, `${unit.name} 的六体女尸发动，获得5枚“女体”标记。`);
    });
  }
  // 免死统一入口由 tenri-institute-skills.js 转发到这里；不走 pendingRevival，
  // 因为本技能是「立即防死并回满血」，不是「下回合复活」。
  function preventDeath(state, unit) {
    if (!isGhoulUser(unit) || unit.hp > 0 || bodies(unit) <= 0 || stopped(unit)) return false;
    unit.ghoulBodies = bodies(unit) - 1;
    badge(unit);
    const H = window.BattleHpValue;
    const maxHp = H?.maxHp?.(unit) ?? unit.maxHp ?? unit.stats?.maxHp ?? 500;
    unit.hp = maxHp;
    // 与【快速复生】同口径：死亡浮字会把 visualHp 写回 0，必须同步动画层，
    // 并清掉死亡态标记，否则单位卡仍是灰化、后续「阵亡弃置」守卫也会残留。
    unit.visualHp = maxHp;
    unit.visualBlock = unit.block || 0;
    unit.visualDefense = unit.defenseSystem || 0;
    ["deathShown", "deathAnimationPending", "deferredDeathVisual",
      "deathDiscarded", "storedDiscarded"].forEach(key => delete unit[key]);
    line(state, unit, "六体女尸");
    log(state, `${unit.name} 消耗1枚“女体”标记，防止死亡并恢复所有生命值（${maxHp}），剩余${bodies(unit)}枚。`);
    window.BattleSystem?.pushFloat?.(state.battle, unit.uid, "heal", maxHp);
    return true;
  }
  // 指定目标时触发（enemy-kill-hooks.beforeKillTargeted）：
  // 只认实体单体【杀】，虚拟杀 / 群体杀 / 同名重放不再递归触发。
  function beforeKillTargeted(state, actor, target, card) {
    if (!isGhoulUser(actor) || actor.hp <= 0 || !alive(target) || stopped(actor)) return;
    const C = window.CardUtils;
    // 392：isEntitySingleKill 只排除 virtual，不排除 type:"skill"。技能伤害载荷
    // （如【魔王千影杀】，牌名以「杀」结尾）若经「使用牌」链走到这里会被误判成
    // 单体实体杀，生成两张「虚拟魔王千影杀」。341（撕裂伤口）/ 391（千影杀计数）
    // 已在各自调用点补同款排除，这里补齐第三处，保持单一口径。必须写在
    // _ghoulSwarmDone 赋值之前，否则会先污染原牌对象的标记。
    if (card.type === "skill" || card._evaShadowSlash) return;
    if (!C?.isEntitySingleKill?.(card) || card._ghoulSwarmDone
      || card._ghoulSwarmVirtual) return;
    card._ghoulSwarmDone = true;
    const mates = teamOf(state, actor).filter(u => u !== actor && alive(u));
    if (!mates.length) return;
    line(state, actor, "群尸齐攻", target);
    const base = { ...C.clean(card), name: card.name, type: "slash" };
    const virtualOf = () => C.copyPlayable(base, { ...SWARM_EXTRA });
    // 385：受击方弹窗置 locked 后剩余队友会被吞，挂 ghoulSwarmResume 解锁后续算。
    // 394：本钩子在 prepareSlash（主杀伤害之前）同步跑虚拟杀；第一段命中
    // 【半魅魔血】即置 locked，攻击流程 L33 会把施术者自己的实体杀整段吞掉，
    // 385 续算只补队友、不补主杀（2/3/4 人实测 12/18/24，应为 18/24/30）。
    // 按【百眼魅魔】范式在整段驱动期间推迟交牌提示：只入队不置锁，N 段虚拟杀
    // 与主杀都落地。不能 finally 后立即 activateShare（会当场置锁再吞主杀），
    // 改用 scheduleShare 的 setTimeout(0) 延后到同步结算栈结束再逐个弹出。
    const battle = state.battle;
    // 727【命运邪眼 × 齐攻】：鬼斩判定先挂起时 locked 会让 resolveCard 吞掉整段
    // 虚拟杀且不登记续算；改整批登记 ghoulSwarmResume，由 flushPhaseResume 补跑。
    if (battle.fateEyePrompt) {
      battle.ghoulSwarmResume = { actorUid: actor.uid, targetUid: target.uid,
        mateUids: mates.map(u => u.uid), card: base };
      return;
    }
    battle._deferSharePrompts = true;
    try {
      for (let i = 0; i < mates.length; i++) {
        const mate = mates[i], virtual = virtualOf();
        if (!virtual) continue;
        // 392：上一只队友的虚拟杀可能已把目标打死，useVirtualKill 会因
        // target.hp <= 0 直接返回 false。此前仍无条件写「视为使用」战报，
        // 等于虚报一段根本没结算的攻击。日志与实际结算同生共死。
        if (!alive(target)) break;
        log(state, `${actor.name} 的群尸齐攻触发，${mate.name}对${target.name}视为使用一张虚拟${card.name}。`);
        window.BattleSystem?.useVirtualKill?.(state, mate, target, virtual);
        if (battle.locked) {
          const left = mates.slice(i + 1).map(u => u.uid);
          if (left.length) battle.ghoulSwarmResume = {
            actorUid: actor.uid, targetUid: target.uid, mateUids: left, card: base };
          break;
        }
      }
    } finally {
      delete battle._deferSharePrompts;
      scheduleDeferredShares(state, battle);
    }
  }
  // 394：驱动结束后统一排交牌提示。工厂需传 deps；只调度不激活，
  // 避免同步栈内重新置锁吞掉尚未结算的主杀。
  function scheduleDeferredShares(state, battle) {
    return window.BattleCommonHelpers.scheduleDeferredShares(state, battle);
  }
  // 解锁后补跑剩余虚拟杀；再次挂起时按剩余队友继续挂，不丢段。
  function resumeGhoulSwarm(state, ctx = window.BattleSystem) {
    const b = state.battle, pending = b?.ghoulSwarmResume;
    if (!pending || b.locked) return;
    b.ghoulSwarmResume = null;
    const units = (b.allies || []).concat(b.enemies || []);
    const target = units.find(u => u.uid === pending.targetUid && u.hp > 0);
    if (!target) return;
    const C = window.CardUtils;
    // 394：续算链同样是批量驱动，同口径推迟交牌提示。
    b._deferSharePrompts = true;
    try {
      for (let i = 0; i < pending.mateUids.length; i++) {
        const mate = units.find(u => u.uid === pending.mateUids[i] && u.hp > 0);
        if (!mate) continue;
        // 392：入口的 target.hp > 0 只挡住「续算开始前目标已死」；385 挂起补跑时
        // 上一只队友同样可能打死目标，循环里必须再判一次，否则续算链也会虚报。
        // 待续算标记已在函数开头清空，这里直接 return 不会留残留。
        if (!alive(target)) return;
        const virtual = C?.copyPlayable?.(pending.card, { ...SWARM_EXTRA });
        if (!virtual) continue;
        log(state, `${mate.name} 的群尸齐攻续算，对${target.name}视为使用一张虚拟${virtual.name}。`);
        ctx?.useVirtualKill?.(state, mate, target, virtual);
        if (b.locked) {
          const left = pending.mateUids.slice(i + 1);
          if (left.length) b.ghoulSwarmResume = { ...pending, mateUids: left };
          return;
        }
      }
    } finally {
      delete b._deferSharePrompts;
      scheduleDeferredShares(state, b);
    }
  }
  // 准备阶段自动（battle-turn-start.js → tenri-institute-skills.beginTurn）。
  function beginTurn(state, unit, chosenTarget) {
    if (!isGhoulUser(unit) || unit.hp <= 0 || stopped(unit)) return false;
    const foes = foesOf(state, unit).filter(alive);
    if (!foes.length) return false;
    const target = chosenTarget && foes.includes(chosenTarget) ? chosenTarget
      : isFusedAlly(unit) ? null : foes.slice().sort((a, b) => a.hp - b.hp)[0];
    if (!target) return false;
    const roll = rollSwoop(state);
    line(state, unit, "尸鬼飞袭", target);
    window.BattleTargetLine?.mark?.(state, unit, target, "尸鬼飞袭");
    if (!roll) {
      log(state, `${unit.name} 的尸鬼飞袭指向${target.name}：无事发生（0倍）。`);
      return true;
    }
    const amount = attackOf(unit) * roll;
    const payload = { name: "尸鬼飞袭", type: "skill", ignoreResponse: true,
      skipDamageModify: true, skipCriticalFx: true, noIntentCost: true };
    window.BattleSystem?.damage?.(state, target, amount, "尸鬼飞袭", unit, payload);
    log(state, `${unit.name} 的尸鬼飞袭对${target.name}造成${amount}点伤害（${roll}倍攻击力）。`);
    return true;
  }
  return { ID, isBoss, isGhoulUser, isFusedAlly, battleStart, preventDeath,
    beforeKillTargeted, resumeGhoulSwarm, beginTurn, badge, bodies, SWOOP_ROLLS, rollSwoop };
})();
