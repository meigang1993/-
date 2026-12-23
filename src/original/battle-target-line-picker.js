// 464【全量指向线 · 三国杀口径】选角色/目标挂起态的统一补线入口。
//
// 既有 379/380 体系只覆盖「标准选牌流程」：BattleEffects.choose → sync 从
// 行动者头像画向 pendingTargetUid（选目标时的持续线），334/373 的
// BattleTargetLine.record/mark 覆盖技能卡与虚拟牌的发动瞬间线。
// 但 14 类挂起态（支援分牌、解答迷惑、渴血杀戮、次元转移、贪食之梦、
// 为我护驾、分享类…）和准备阶段直点角色发动的技能不走 chooseTarget，
// 既没有 selectedCard 让 sync 画线，也没有技能卡对象让 record 画线 ——
// 点击角色那一刻完全没有指向线。本模块在统一点击入口补齐：
//   ① b.targetLineHold → sync 画「选目标时」的持续指向线（既有 heldLine 分支）；
//   ② BattleTargetLine.mark → 推 targetLine 动画事件，「发动时」再闪一条。
// 动画播完由 BattleEffectTargetLine 清 hold，回合清理再兜一次底。
window.BattleTargetLinePicker = (() => {
  // [battle 字段名, 发动者 uid 字段, 技能名]；null 的字段表示「不选角色」豁免。
  const PROMPTS = [
    ["gerdaComfort", "unitUid", "格尔达的安慰"],
    ["kaiichiShare", "unitUid", "分享"],
    ["newMoonShare", "unitUid", "新月之歌"],
    ["millerShare", "unitUid", "米勒分牌"],
    ["supportHandoff", "unitUid", "支援"],
    ["ailengDrillPicker", "actorUid", "战斗演练"],
    ["catherineStealPicker", "actorUid", "窃取"],
    ["mieryulaBloodthirstPicker", "uid", "渴血杀戮"],
    ["wendyTutorPicker", "uid", "解答迷惑"],
    ["pakikiGluttonyPicker", "unitUid", "贪食之梦"],
    ["dimensionTransfer", "actorUid", "次元转移"],
    ["opheliaGuard", "actorUid", "为我护驾"],
    ["mannyArmoryPicker", null, "次元军火库"],
    ["guyAxePicker", null, "龙眼双刃斧"],
    ["noaCharmDiscard", null, "淫气改造"],
  ];
  // 准备/结束阶段「点角色即发动」的挂起标记；值本身就是发动者 uid。
  const AWAITING = [
    ["awaitingQueenDecreeUid", "兽女王之命"],
    ["awaitingExtractUid", "榨取精华"],
    ["awaitingMimicUid", "模仿之音"],
    ["awaitingSpeedAssaultUid", "神速之袭"],
    ["awaitingFusedGirlSwoopUid", "尸鬼飞袭"],
    ["awaitingBloodWallUid", "尸鬼术血墙"],
  ];
  const units = b => (b?.allies || []).concat(b?.enemies || []);
  // 只识别「确实要点角色」的挂起态；标准选牌流程交给 sync / record，不重复画线。
  function detect(b, targetUid) {
    if (!b || !targetUid) return null;
    if (b.selectedSkillCard || b.selectedCardIndex != null) return null;
    const target = units(b).find(u => u?.uid === targetUid && u.hp > 0);
    if (!target) return null;
    for (const [key, field, name] of PROMPTS) {
      const p = b[key];
      if (!p || !field || !p[field] || p[field] === targetUid) continue;
      return { key, name, actorUid: p[field], target };
    }
    for (const [key, name] of AWAITING) {
      const uid = b[key];
      if (!uid || uid === targetUid) continue;
      return { key, name, actorUid: uid, target };
    }
    return null;
  }
  function aim(state, targetUid) {
    const b = state?.battle, T = window.BattleTargetLine;
    const hit = detect(b, targetUid);
    if (!hit || !T?.mark) return false;
    const actor = units(b).find(u => u?.uid === hit.actorUid && u.hp > 0);
    if (!actor || actor.uid === hit.target.uid || !b.animQueue) return false;
    // 选目标时：交给 sync 的 heldLine 分支（flash 线，从行动者头像起）。
    b.targetLineHold = {
      actorUid: actor.uid, targetUid: hit.target.uid,
      enemyLine: actor.side === "enemy", name: hit.name,
    };
    // 发动时：复用 334/373 的判据、去重与 targetLine 动画事件。
    T.mark(state, actor, hit.target, hit.name);
    return true;
  }
  return { aim, detect, PROMPTS, AWAITING };
})();
