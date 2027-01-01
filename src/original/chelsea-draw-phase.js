// 687【怪盗神影手】摸牌阶段「发动 / 跳过」选择链（三国杀张辽【突袭】口径）。
// 摸牌阶段先询问：发动 → 少摸一半牌（向下取整）并进入选敌多选态；
// 跳过（不发动）→ 摸正常牌数、不进入选敌态。询问期间锁战斗，手牌不可使用。
// 挂点：battle-turn-start.continueStartPhase（phase 3 摸牌前排队）、
// battle-prepare-prompts.finishPrepare（决策后统一收口）、按钮绑定在
// battle-action-target-bindings。独立成文件避免 chelsea-skills.js 超行数。
window.ChelseaDrawPhase = (() => {
  const D = () => window.GameDataChelsea;
  const C = () => window.NewCharacter677Core;
  const KEY = "chelseaPhantomChoice";
  const TOKEN = "_chelseaDrawPhaseToken";
  function victims(state, unit) {
    const core = C(), b = state?.battle;
    if (!core || !b) return [];
    return core.opposing(b, unit).filter(u => core.alive(u) && core.visibleHand(u).length);
  }
  function queue(state, unit) {
    const b = state?.battle, core = C();
    if (!b || b.locked || !core || !unit || b[KEY] || b.chelseaPhantomHand) return false;
    // 740【封魔 × 神影手】：封魔判定成功后本回合跳过摸牌阶段（且无法摸牌），
    // 摸牌阶段根本不存在，自然没有「少摸一半牌换偷牌」的发动/跳过询问。
    // 此前 queue 不看 skipDrawPhase，照旧 b[KEY] 挂起 + b.locked=true，
    // 玩家被迫在封魔回合做一次与封魔无关的选择，不点就卡在 phase 3
    // （表现为「切尔西被封魔无法行动」）；而 proceed 的封魔日志与 draw
    // 都被这次提前 return 吞掉，settle 又强行 draw 触发「因封魔无法摸牌」。
    if (unit.skipDrawPhase) return false;
    if (unit.side !== "ally" || state.settings?.autoEnemy) return false;
    if (!core.hasSkill(unit, "怪盗神影手")) return false;
    const token = `${b.turn}:${unit.uid}`;
    if (b[TOKEN] === token) return false;   // 同回合收口重入不再询问
    b[TOKEN] = token;
    if (!victims(state, unit).length) return false;
    b[KEY] = { unitUid: unit.uid, activate: null };
    b.locked = true;
    core.record(state, `${unit.name} 摸牌阶段可以选择发动怪盗神影手（少摸一半牌），或跳过正常摸牌。`);
    return true;
  }
  function decide(state, activate) {
    const b = state?.battle, p = b?.[KEY];
    if (!p) return false;
    p.activate = !!activate;
    return true;
  }
  // finishPrepare 收口：决策落地后才执行摸牌，continueStartPhase 重入为 repeated
  // 不会再摸一次，也不会再弹一次询问。
  function settle(state, unit) {
    const b = state?.battle, p = b?.[KEY], core = C();
    if (!p || p.unitUid !== unit?.uid) return false;
    b[KEY] = null;
    // 740 纵深防御：旧档 / 异常残留的挂起态若落在封魔回合，
    // 不强行 draw（必被 drawLockedThisTurn 挡下）也不进偷牌多选态。
    if (unit.skipDrawPhase) { b.locked = false; return true; }
    const activate = !!p.activate;
    unit.chelseaPhantomActive = activate;
    const count = window.BattleSystem?.turnDrawCount?.(unit) ?? 0;
    window.BattleSystem?.draw?.(unit, count, b);
    if (!activate) {
      b.locked = false;
      core?.record(state, `${unit.name} 跳过怪盗神影手，正常摸${count}张牌。`);
      return true;
    }
    // 张辽突袭式「先选目标再各获得一张」：挂起态直到点完成 / 取满 4 张。
    b.chelseaPhantomHand = { unitUid: unit.uid, picks: 0, victims: [], targetUid: null,
      stage: "select", queue: [], index: -1 };
    b.locked = true;   // 多选 / 选手牌期间不得使用手牌
    core?.line(state, unit, "怪盗神影手");
    core?.record(state, `${unit.name}发动怪盗神影手，少摸一半牌（本回合摸${count}张），请选择1至4名敌方角色，各获得其一张手牌，所得【杀】牌不消耗淫气。`);
    return true;
  }
  return { KEY, TOKEN, queue, decide, settle, victims };
})();
