// 406 安全拆分：【百眼魅魔】的结束阶段驱动、交牌提示调度与挂起续算，
// 从 ruins-witherer-skills.js 整体搬出（函数体逐字不变，含 385/394/400 复查七注释）。
// 工厂形态：依赖由聚合层注入，VirtualKill 只实例化一次，加载期零副作用；
// 聚合层在解构前逐个校验入口，缺模块 / 漏导出一律显式抛错（405 纪律）。
window.RuinsWithererHundredEyes = ({ visible, alive, log, timeStopped, fireHundredEyes }) => {
  function endTurn(state, unit) {
    if (unit?.ai !== "ruins_witherer") return;
    if (timeStopped(unit)) return; // 时停：百眼魅魔不发动，红桃牌也不弃
    const hearts = visible(unit).filter(card => card.suit === "♥");
    if (!hearts.length) return;
    hearts.forEach(card => {
      const index = unit.hand.indexOf(card);
      if (index >= 0) unit.hand.splice(index, 1);
      window.BattleCards?.put?.(state.battle, unit, card, "discard", { showDiscard: true });
    });
    window.BattleLines?.skill?.(state, unit, "百眼魅魔");
    log(state, `${unit.name} 发动百眼魅魔，弃置${hearts.length}张红桃牌。`);
    const allies = alive(state.battle.allies);
    // 逐一驱动，中途被同伴打倒的角色不再行动（描述为「所有敌方角色」，阵亡者不算）。
    //
    // 驱动期间必须推迟交牌窗：半魅魔血（星野海一）受击即触发，会立刻置 locked，
    // 而 resolveCard 开头有 `if (battle.locked) return;`——一旦中途被锁，
    // 排在后面的角色就会被静默跳过，表现为「百眼魅魔只打了一半就断了」
    // （实测 3 人只结算 2 次伤害，第三人毫发无伤也无日志）。
    // 故整段驱动期间只把交牌请求入队，等循环跑完再统一激活。
    const battle = state.battle;
    const deps = {
      alive: item => !!item && item.hp > 0,
      allUnits: field => (field?.allies || []).concat(field?.enemies || []),
    };
    battle._deferSharePrompts = true;
    try {
      for (let i = 0; i < allies.length; i++) {
        const ally = allies[i];
        // 400 复查七【百眼魅魔 · 断续】：整段驱动中途若被任何弹窗挂起
        // （【闪】手动响应 / 护驾 / 其它交牌提示等，不只半魅魔血），
        // resolveCard 开头的 `if (battle.locked) return` 会静默吞掉后续虚拟杀，
        // 而 fireHundredEyes 已经写过「视为使用」战报 → 变成虚报 + 断续。
        // 与 385/394【群尸齐攻】同口径：记下剩余友方，解锁后由续算链补跑。
        if (battle.locked) {
          const left = allies.slice(i).filter(u => u.hp > 0).map(u => u.uid);
          if (left.length) battle.hundredEyesResume = {
            withererUid: unit.uid, allyUids: left };
          break;
        }
        if (ally.hp <= 0) continue;
        fireHundredEyes(state, unit, ally, allies);
      }
    } finally {
      delete battle._deferSharePrompts;
      // 394 纪律：HoshinoKaiichiShare / …ShareQueue 都是工厂（需传 deps 才返回实例）。
      // 绝不能在 finally 后同步 activateShare —— 那会当场置 locked，吞掉尚未
      // 结算的异步段与结束阶段剩余步骤；统一只调度 scheduleShare（setTimeout 0），
      // 等同步栈结束再逐个弹出交牌提示。
      scheduleDeferredShares(state, battle);
    }
  }

  // 400 复查七：驱动结束后统一排交牌提示，只调度不激活（394 同款口径）。
  function scheduleDeferredShares(state, battle) {
    if (!battle?.kaiichiShareQueue?.length) return;
    const deps = {
      alive: unit => !!unit && unit.hp > 0,
      allUnits: field => (field?.allies || []).concat(field?.enemies || []),
    };
    window.HoshinoKaiichiShareQueue?.(deps)?.scheduleShare?.(state);
  }

  // 400 复查七：解锁后补跑被挂起吞掉的剩余虚拟杀。续算链同样是批量驱动，
  // 必须再次设闸推迟交牌提示；再遇挂起时按剩余友方继续挂，不丢段。
  function resumeHundredEyes(state) {
    const b = state.battle, pending = b?.hundredEyesResume;
    if (!pending || b.locked) return;
    b.hundredEyesResume = null;
    const units = (b.allies || []).concat(b.enemies || []);
    const witherer = units.find(u => u.uid === pending.withererUid);
    if (!witherer || witherer.hp <= 0) return;
    const allies = (b.allies || []).filter(u => u.hp > 0);
    b._deferSharePrompts = true;
    try {
      for (let i = 0; i < pending.allyUids.length; i++) {
        if (b.locked) {
          const left = pending.allyUids.slice(i).filter(uid => {
            const u = units.find(x => x.uid === uid); return u && u.hp > 0; });
          if (left.length) b.hundredEyesResume = { ...pending, allyUids: left };
          break;
        }
        const ally = units.find(u => u.uid === pending.allyUids[i]);
        if (!ally || ally.hp <= 0) continue;
        fireHundredEyes(state, witherer, ally, allies);
      }
    } finally {
      delete b._deferSharePrompts;
      scheduleDeferredShares(state, b);
    }
  }

  return { endTurn, resumeHundredEyes, scheduleDeferredShares };
};
