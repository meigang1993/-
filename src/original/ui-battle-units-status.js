// 战斗单位状态徽章渲染：从 ui-battle-units.js 拆出，保持对外行为完全一致。
// 只依赖注入的 U（转义与工具），加载期零副作用；缺文件时主文件显式抛错。
window.GameUIBattleUnitStatus = (U) => {
  function statusIcons(unitData) {
    const timerCount = status => /^计时(\d+)$/.exec(status)?.[1] || "";
    const statusTip = status => status.startsWith("女体") ? `【六体女尸】女体标记：剩余${status.slice(2)}枚；生命值降为0时消耗1枚防止此死亡并恢复所有生命值，用完后再降为0则死亡`
      : status === "毒" ? `毒：${unitData.poison || 0}层；回合开始时每枚标记造成施加者攻击力30%的毒属性伤害（至少1点，按施加时快照叠加）`
      : status === "感电" ? `感电：${unitData.shock || 0}层，每层按施加者攻击力30%追加伤害`
        : status === "射线" ? `射线：每回合准备阶段受到施加者攻击力的雷属性伤害；若该角色死亡，标记自动转移至另一名存活的敌方角色（施加者攻击力变化会同步生效）`
          : status === "歼灭" ? "歼灭模式"
          // 时停是米尔尤拉限定技【神奇怀表】的状态，说明写全三个负面效果，
          // 避免玩家只看到一个字却不知道发生了什么。
          : status === "时停" ? "时停：跳过其回合、不可响应且技能失效，跳过一次回合后标记消失"
            : status === "锁魂" ? "锁魂：受到实体杀牌伤害时传导给其他锁魂目标"
            : status === "梦" ? "梦：对帕琦琦使用的实体牌或虚拟牌无效；判定阶段红色受其魔力值的快乐伤害，黑色以其攻击力反噬帕琦琦并清除标记"
              : status === "食能" ? "食能：使用【杀】不消耗淫气；该角色结束阶段，帕琦琦获得其所有手牌并把食能转移回自己（参考神甘宁【劫营】）"
                : status === "敏感" ? `敏感：${unitData.pakikiSensitive || 0}回合，受到快乐属性伤害翻倍`
              : timerCount(status) ? `自爆倒计时：${timerCount(status)}` : status;
    // 时停此前走 status[0] 兜底，只显示一个「时」字 —— 与「计时」的「计」
    // 同为单字且同样走默认粉色圆点样式，混在一起根本分不清，等于没有徽章。
    // 348：女体标记此前只渲染「女N」且走默认粉色圆点，与性别/其它状态难区分。
    // 改为专属胶囊徽章，显示完整标记名 + 实时剩余枚数（女体5 / 女体4 …）。
    const statusText = status => status.startsWith("女体") ? `女体${status.slice(2)}`
      : status === "毒" ? `毒${unitData.poison || 0}`
      : status === "感电" ? `电${unitData.shock || 0}`
        : status === "射线" ? "射线"
          : status === "锁魂" ? "锁"
            : status === "梦" ? "梦"
              : status === "食能" ? "食"
                : status === "敏感" ? `敏${unitData.pakikiSensitive || 0}`
          : status === "时停" ? "停"
            : timerCount(status) ? `计${timerCount(status)}` : status[0];
    const statusClass = status => `${status.startsWith("女体") ? "ghoul-bodies" : ""}`
      + ` ${status === "感电" ? "shock" : ""}`
      + ` ${status === "射线" ? "ray-mark" : ""}`
      + ` ${status === "时停" ? "time-stop" : ""}`
      + ` ${status === "梦" ? "dream-mark" : ""}`
      + ` ${status === "食能" ? "food-mark" : ""}`
      + ` ${status === "敏感" ? "sensitive-mark" : ""}`
      + ` ${timerCount(status) ? "timer" : ""}`;
    const burning = (unitData.hand || []).some(card => card.burning && !card._pendingDraw)
      ? `<span class="status-icon burning-hand" title="燃烧：每个准备阶段每张燃烧牌按施加者攻击力30%造成伤害，受到火属性伤害翻倍">火</span>`
      : "";
    const lock = unitData.lockSuit
      ? `<span class="status-icon lock-suit" title="锁定标记：${U.esc(unitData.lockSuit)}">${U.esc(unitData.lockSuit)}</span>`
      : "";
    // 574：【女王调教】的「调教」是 trainedBy 运行时字段、不进 statuses 数组，
    // 但必须像女体 / 射线 / 梦一样在头像旁公开可见（含完整悬停说明）。
    const training = unitData.trainedBy && unitData.hp > 0
      ? `<span class="status-icon training-mark" title="调教：被四大将普雷希【女王调教】标记；其使用实体单体【杀】牌对你造成伤害后摸1张牌并恢复1点淫气，若以此击杀则重置限定技且本场战斗手牌上限+1">调</span>`
      : "";
    // 591 魔后艾恩：【暴虐】标记层数显示在角色牌上；【回归魔眼】记录花色
    // 599 起改由 GameUIInfoMarks.magicEyeSuitMark 的头像中央大花色圆牌显示
    // （与拉芙【鬼牌狂欢】同款），此处不再重复挂 9px「魔眼♥」状态胶囊。
    const tyrant = unitData.tyrantBy && unitData.tyrantMarks && unitData.hp > 0
      ? `<span class="status-icon tyrant-mark" title="暴虐标记×${U.esc(unitData.tyrantMarks)}：被魔后艾恩【拉米亚暴虐】标记；其使用实体单体【杀】牌指定你为目标时额外结算等同标记数的次数">暴虐${U.esc(unitData.tyrantMarks)}</span>`
      : "";
    // 611：【暗杀】的「诅咒」是 _curseDebuff 运行时字段、不进 statuses 数组，
    // 与 574【调教】同族：没有徽章玩家根本看不到谁攻魔减半、何时到期。
    const curse = unitData._curseDebuff && unitData.hp > 0
      ? `<span class="status-icon curse-mark" title="诅咒：被破灭者贝丝妲【暗杀】施加，持续一轮回合；拥有此标记的角色攻击力和魔力减少50%">诅</span>`
      : "";
    // 642【狮子奋迅】：「迅猛」标记是运行时字段、不进 statuses，必须像【调教】
    // 【暴虐】【诅咒】一样在头像旁公开可见（含完整悬停说明与层数）。
    const fury = unitData.guyFuryMarks > 0 && unitData.hp > 0
      ? `<span class="status-icon guy-fury-mark" title="迅猛×${U.esc(unitData.guyFuryMarks)}：【狮子奋迅】每枚令基础攻击力+10%；每10枚令手牌上限与淫气上限各+1">迅猛${U.esc(unitData.guyFuryMarks)}</span>` : "";
    // 判定已生效的状态不再重复显示"持牌"图标（持牌图标与生效标记会并排出现两次）
    const lockedNames = [];
    if (unitData.skipPlayPhase && unitData.skipPlayReason === "麻痹") lockedNames.push("麻痹");
    if (unitData.skipPlayPhase && unitData.skipPlayReason === "眩晕") lockedNames.push("眩晕");
    if (unitData.skipDrawPhase || unitData.drawLockedThisTurn) lockedNames.push("封魔");
    if (unitData.frozenSlash) lockedNames.push("冰冻");
    const statuses = (unitData.statuses || []).filter(status => status !== "妒火"
      && !lockedNames.includes(status))
      .map(status => `<span class="status-icon ${statusClass(status)}" title="${U.esc(statusTip(status))}">${U.esc(statusText(status))}</span>`)
      .join("");
    const paralysis = unitData.skipPlayPhase && unitData.skipPlayReason === "麻痹"
      ? `<span class="status-icon paralysis-locked" title="麻痹：本回合跳过出牌阶段，且无法使用或打出响应牌">麻</span>` : "";
    const stun = unitData.skipPlayPhase && unitData.skipPlayReason === "眩晕"
      ? `<span class="status-icon stun-locked" title="眩晕：本回合跳过出牌阶段">晕</span>` : "";
    const seal = unitData.skipDrawPhase || unitData.drawLockedThisTurn
      ? `<span class="status-icon seal-locked" title="封魔：本回合跳过摸牌阶段，且无法摸牌">魔</span>` : "";
    const freeze = unitData.frozenSlash
      ? `<span class="status-icon freeze-locked" title="冰冻：本回合无法使用【杀】牌">冻</span>` : "";
    // 323：离子导弹不再在头像旁挂蓄力徽章，统一走技能栏点击发动。
    return `<div class="status-icons">${burning}${lock}${training}${tyrant}${curse}${fury}${statuses}${paralysis}${stun}${seal}${freeze}</div>`;
  }
  return { statusIcons };
};
