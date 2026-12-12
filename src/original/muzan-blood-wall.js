// 450 🔵【尸鬼术血墙】非锁定技：准备阶段弃尽【杀】牌、自损 攻+魔 生命值、
// 我方全体存活角色获得等量护甲。玩家必须有明确的「不发动」入口（400 纪律），
// 由 ui-hand-controls 的「跳过尸鬼术血墙」按钮走 skipPrepareSkill 收口。
// 463：判据与弃置都按 MuzanCommon.wallHand（含 _pendingDraw 杀牌），
// 否则「预览 N 张、实际只弃 M 张」会写虚报战报，且这类杀牌不弹选择。
// 自损按 382 纪律「扣完必须存活」：代价 ≥ 当前生命值时直接拒绝发动，
// 不制造 hp<=0 的半成品状态，也不写虚报战报。
window.MuzanBloodWall = (() => {
  const C = () => window.MuzanCommon;
  function preview(unit) {
    const c = C(); if (!c || !unit) return { loss: 0, kills: [], canActivate: false };
    const kills = c.killCards(unit);
    const loss = c.stat(unit, "attack") + c.stat(unit, "magic");
    return { loss, kills, canActivate: kills.length > 0 && loss > 0 && loss < unit.hp };
  }
  function shouldPrompt(unit, battle) {
    const c = C(); if (!c || !battle || battle.phase !== 1) return false;
    if (!c.isMuzan(unit) || unit.side !== "ally") return false;
    if (!c.hasSkill(unit, "尸鬼术血墙") || c.stopped(unit)) return false;
    // 同一次准备阶段被其它提示链重入时不重复弹（响应续跑 / 无谋冲拳）。
    if (battle.bloodWallPromptedUid === unit.uid) return false;
    return preview(unit).canActivate;
  }
  function open(state, unit, battle) {
    if (!shouldPrompt(unit, battle)) return false;
    battle.awaitingBloodWallUid = unit.uid;
    battle.bloodWallPromptedUid = unit.uid;
    const p = preview(unit);
    C().log(state, `${unit.name} 可以发动尸鬼术血墙：弃置${p.kills.length}张【杀】，损失${p.loss}点生命值，我方全体获得${p.loss}点护甲。`);
    return true;
  }
  function clear(battle) {
    if (!battle) return;
    battle.awaitingBloodWallUid = null;
    battle.bloodWallPromptedUid = null;
  }
  function activate(state) {
    const c = C(), b = state?.battle;
    const unit = window.BattleSystem?.active?.(b);
    if (!c || !b || !unit || b.awaitingBloodWallUid !== unit.uid
      || b.locked || !c.hasSkill(unit, "尸鬼术血墙")) return false;
    const p = preview(unit);
    // 挂起期间血量掉到代价以下时会走到这里。绝不能 clear(b)：那样
    // awaitingBloodWallUid 提前消失，玩家点「跳过（不发动）」时 skipExtract
    // 的守卫整段 return，准备阶段永远停在 phase 1（卡关）。保留挂起，
    // 由 MuzanPrepareHooks.settle 统一收口并记「放弃发动」。
    if (!p.canActivate) { c.log(state, `${unit.name} 无法发动尸鬼术血墙。`); return false; }
    // 403 起所有弃牌统一由动画层飞入出牌区；这里只走数据层 putMany。
    // 与 402 血之狂暴同口径：先重建手牌数组、清掉失效的选牌索引，再入堆。
    const removed = [];
    unit.hand = (unit.hand || []).filter(card => {
      if (card && window.CardUtils?.isKillCard?.(card)) {
        removed.push(card); return false;
      }
      return true;
    });
    b.selectedCardIndex = null; b.selectedCostCardIndex = null;
    b.selectedSkillCard = null; b.discardPick = null;
    if (removed.length)
      window.BattleCards?.putMany?.(b, unit, removed.map(c.safeDiscard),
        "discard", { showDiscard: true });
    c.syncMagic(state, unit);
    unit.hp = window.BattleHpValue?.applyDamage?.(unit, p.loss) ?? (unit.hp - p.loss);
    c.float(b, unit.uid, "hp-loss", p.loss);
    (b.allies || []).filter(a => a && a.hp > 0).forEach(a => {
      a.block = (a.block || 0) + p.loss;
      c.float(b, a.uid, "armor-gain", p.loss);
    });
    c.line(state, unit, "尸鬼术血墙");
    c.log(state, `${unit.name} 发动尸鬼术血墙，弃置${removed.length}张【杀】，损失${p.loss}点生命值，我方全体获得${p.loss}点护甲。`);
    // 挂起态不清：按钮随后走 skipPrepareSkill → BattlePreparePrompts.skipExtract
    // 的血墙分支统一清状态并收口准备阶段，避免阶段停在 phase 1 无法出牌。
    window.BattleSystem?.checkDefeat?.(state);
    window.BattleSystem?.checkEnd?.(state);
    return true;
  }
  function skip(state) {
    const b = state?.battle, unit = window.BattleSystem?.active?.(b);
    if (!b || b.awaitingBloodWallUid !== unit?.uid) return false;
    C()?.log(state, `${unit.name} 放弃发动尸鬼术血墙。`);
    clear(b);
    return true;
  }
  return { preview, shouldPrompt, open, clear, activate, skip };
})();
