// 453【合成少女】技能复用核心：三技能结算链全部复用 tenri-ghoul-core.js。
// 本文件只负责「尸鬼飞袭」作为非锁定技的手动指定目标挂起，以及公共判据。
// 六体女尸 / 群尸齐攻由 TenriGhoulCore.isGhoulUser 自动覆盖，无需重写。
window.FusedGirlCore = (() => {
  const D = () => window.GameDataFusedGirl;
  const G = () => window.TenriGhoulCore;
  const AWAIT = "awaitingFusedGirlSwoopUid";
  const PROMPTED = "fusedGirlSwoopPromptedUid";
  const DONE = "fusedGirlSwoopActivatedUid";
  const KEYS = [AWAIT, PROMPTED, DONE];
  const has = (unit, name) => (unit?.skills || []).some(s => s?.name === name);
  const isFused = unit => !!unit && unit.side === "ally"
    && (unit.ref === D()?.ID || unit.id === D()?.ID || has(unit, "六体女尸"));
  const alive = u => !!u && u.hp > 0;
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  const foes = state => (state?.battle?.enemies || []).filter(alive);
  const findFoe = (state, uid) => foes(state).find(u => u.uid === uid) || null;

  // 非锁定技：准备阶段只弹一次（uid + 幂等键），时停 / 无敌人不弹。
  function shouldPrompt(unit, battle) {
    if (!isFused(unit) || !alive(unit) || stopped(unit)) return false;
    if (battle?.phase !== 1 || battle?.[PROMPTED] === unit.uid) return false;
    if (battle?.[AWAIT] === unit.uid) return false;
    return foes({ battle }).length > 0 && has(unit, "尸鬼飞袭");
  }
  function open(state, unit, battle) {
    if (!shouldPrompt(unit, battle)) return false;
    battle[AWAIT] = unit.uid;
    battle[PROMPTED] = unit.uid;
    log(state, `${unit.name} 可以发动尸鬼飞袭：指定敌方一名角色，或跳过（不发动）。`);
    return true;
  }
  // 453 复查：按【榨取精华】发动方式，玩家从技能栏点技能卡并指定敌方目标，
  // 由 battle-combat-card-effects 的 fusedGirlSwoop 分支走到这里。
  // 二次复核挂起 / 目标存活 / 归属方未被时停，再复用 BOSS 的 beginTurn
  // 结算链完成三档随机、台词与伤害，不重写任何伤害逻辑。
  function resolve(state, unit, battle, target) {
    if (!battle || battle[AWAIT] !== unit?.uid || !isFused(unit) || stopped(unit)) return false;
    if (!alive(target) || target.side === "ally" || !foes(state).includes(target)) return false;
    const ok = !!G()?.beginTurn?.(state, unit, target);
    if (ok) { battle[DONE] = unit.uid; unit.usedFusedGirlSwoop = true; }
    return ok;
  }
  function skip(state, battle) {
    const unit = (battle?.allies || []).find(u => u.uid === battle?.[AWAIT]);
    if (unit) log(state, `${unit.name} 放弃发动尸鬼飞袭，直接进入出牌阶段。`);
  }
  function clear(battle) {
    if (!battle) return;
    KEYS.forEach(k => { delete battle[k]; });
  }
  // 挂起期间可指定的敌方目标（供 QA / 判据复用，UI 已改为技能栏点目标）。
  function targets(state, battle) {
    return battle?.[AWAIT] ? foes(state).map(u => ({ uid: u.uid, name: u.name })) : [];
  }
  return { ID: D()?.ID || "fused_girl", KEYS, AWAIT, PROMPTED, DONE,
    has, isFused, alive, stopped, foes, findFoe,
    shouldPrompt, open, resolve, skip, clear, targets };
})();
