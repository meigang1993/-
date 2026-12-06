// 【被合体的食尸鬼少女们】三技能核心（2026-12-03）。
// 六体女尸：战斗开始 5 枚「女体」标记，降为 0 时消耗 1 枚防死回满血。
// 群尸齐攻：使用实体单体【杀】指定目标时，我方其他存活角色各视为使用 1 张同名虚拟【杀】。
// 尸鬼飞袭：准备阶段自动指定敌方生命最低者，按狼袭口径三档 0 / 1 / 2 倍攻击力伤害。
// 用户稿正文写「1、2、3 倍」，补充说明明确「三分之一 0 点、三分之一 1 倍、
// 三分之一 2 倍（参考三国杀狼袭）」，本实现以补充说明为准并写入文档复核纪律。
// 独立成模块，避免 battle-combat.js / battle-turn-start.js 等已满文件继续膨胀。
window.TenriGhoulCore = (() => {
  const ID = "tenri_merged_ghouls";
  const isBoss = unit => unit?.ai === ID || unit?.id === ID || unit?.ref === ID;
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

  // 头像徽章：与「待复活」「敏感」等状态同走 unit.statuses，
  // UI 侧 statusText 把「女体N」渲染成「女N」，消耗后实时刷新数量。
  function badge(unit) {
    if (!unit) return;
    unit.statuses = (unit.statuses || []).filter(s => !/^女体\d*$/.test(s));
    if (bodies(unit) > 0) unit.statuses.push(`女体${bodies(unit)}`);
  }
  function battleStart(state) {
    const units = (state?.battle?.allies || []).concat(state?.battle?.enemies || []);
    units.filter(isBoss).forEach(unit => {
      unit.ghoulBodies = 5;
      badge(unit);
      log(state, `${unit.name} 的六体女尸发动，获得5枚“女体”标记。`);
    });
  }
  // 免死统一入口由 tenri-institute-skills.js 转发到这里；不走 pendingRevival，
  // 因为本技能是「立即防死并回满血」，不是「下回合复活」。
  function preventDeath(state, unit) {
    if (!isBoss(unit) || unit.hp > 0 || bodies(unit) <= 0 || stopped(unit)) return false;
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
    if (!isBoss(actor) || actor.hp <= 0 || !alive(target) || stopped(actor)) return;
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
    const virtualOf = () => C.copyPlayable(base, {
      virtual: true, temporary: true, void: true, noIntentCost: true,
      _skipHandMove: true, generatedBySkill: "群尸齐攻",
      _ghoulSwarmVirtual: true,
    });
    // 385：受击方弹窗置 locked 后剩余队友会被吞，挂 ghoulSwarmResume 解锁后续算。
    // 394：本钩子在 prepareSlash（主杀伤害之前）同步跑虚拟杀；第一段命中
    // 【半魅魔血】即置 locked，攻击流程 L33 会把施术者自己的实体杀整段吞掉，
    // 385 续算只补队友、不补主杀（2/3/4 人实测 12/18/24，应为 18/24/30）。
    // 按【百眼魅魔】范式在整段驱动期间推迟交牌提示：只入队不置锁，N 段虚拟杀
    // 与主杀都落地。不能 finally 后立即 activateShare（会当场置锁再吞主杀），
    // 改用 scheduleShare 的 setTimeout(0) 延后到同步结算栈结束再逐个弹出。
    const battle = state.battle;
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
    if (!battle?.kaiichiShareQueue?.length) return;
    const deps = {
      alive: unit => !!unit && unit.hp > 0,
      allUnits: field => (field?.allies || []).concat(field?.enemies || []),
    };
    window.HoshinoKaiichiShareQueue?.(deps)?.scheduleShare?.(state);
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
        const virtual = C?.copyPlayable?.(pending.card, {
          virtual: true, temporary: true, void: true, noIntentCost: true,
          _skipHandMove: true, generatedBySkill: "群尸齐攻",
          _ghoulSwarmVirtual: true,
        });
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
  function beginTurn(state, unit) {
    if (!isBoss(unit) || unit.hp <= 0 || stopped(unit)) return false;
    const foes = foesOf(state, unit).filter(alive);
    if (!foes.length) return false;
    const target = foes.slice().sort((a, b) => a.hp - b.hp)[0];
    const roll = window.GameRandom?.sample?.([0, 1, 2], state) ?? 0;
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
  return { ID, isBoss, battleStart, preventDeath, beforeKillTargeted,
    resumeGhoulSwarm, beginTurn, badge, bodies };
})();
