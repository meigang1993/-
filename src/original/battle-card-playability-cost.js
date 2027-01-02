// 出牌阶段「费用卡选牌条件」判定：从 battle-card-playability.js 整体拆出。
// 378 安全拆分：needsSingleHand / needsHandChoice / standardSuits / canSelectHandCost
// 是同一职责、且零工厂闭包依赖的一组，按 316 纪律整体搬走，主文件只保留严格转发。
// 零加载期副作用：只依赖传入的 actor / skillCard / candidate / battle / cardIndex，
// 以及模块内 standardSuits 常量；不碰 deps、登记表、hasVisibleHand 等主工厂闭包。
window.BattleCardPlayabilityCost = (() => {
  const needsSingleHand = card => !!(card?.bloodPact || card?.idolKiss
    || card?.crazyShooting || card?.demonPoker
    || card?.succubusFork || card?.assassinLatex
    || card?.elranaHeal || card?.pakikiGlove || card?.ghoulBreast
    || card?.emilTentacleTrap);
  // 【支援】点击即使用并进入 supportHandoff 挂起分牌态，不占用费用卡选牌态，
  // 也不设 selectedCardIndex；因此不能进 needsHandChoice / needsSingleHand。
  // 680 异次元搬运「任意张手牌」与 elranaBag 同属多选牌类，点手牌不得清掉技能选择。
  const needsHandChoice = card => needsSingleHand(card) || !!card?.elranaBag || card?.armyOrder
    || card?.ailengBet || !!card?.mariaHonorBlessing || !!card?.dargalisCarry;
  const standardSuits = new Set(["♥", "♦", "♠", "♣"]);
  // 741【仅转换类技能/饰品】：状态牌带虚无属性，不能作为 convertAs 产物的
  // 代价牌（魅魔钢叉 / 刺客胶衣 / 鬼王扑克 / 疯狂射击 / 淫技技师手套 /
  // 触手陷阱）。740 曾把这句加在所有选牌态之前，误伤弃置 / 交牌 / 置入
  // 消耗堆类（热血契约、回春之手、计算下注、异次元搬运、尸女乳房等）——
  // 状态牌本就是合法手牌，723/729 的归属链也覆盖它们，不该被一并拒掉。
  const CONVERSION_COST_FLAGS = ["succubusFork", "assassinLatex", "demonPoker",
    "crazyShooting", "pakikiGlove", "emilTentacleTrap"];
  function canSelectHandCost(actor, skillCard, candidate, battle, cardIndex) {
    if (!candidate || candidate._pendingDraw) return false;
    if (CONVERSION_COST_FLAGS.some(flag => skillCard?.[flag])
      && window.BattleStatusCardRegistry?.isStatus?.(candidate)) return false;
    if (skillCard?.ghoulBreast) return !candidate._skill && !candidate._pakikiHappyToy;
    // 744 偶像之吻：任意一张牌作代价，仅排除状态牌（与结算层同一真相源）。
    if (skillCard?.idolKiss) return !window.BattleStatusCardRegistry?.isStatus?.(candidate);
    if (skillCard?.crazyShooting) return ["♥", "♦"].includes(candidate.suit);
    if (skillCard?.succubusFork) return candidate.suit === "♥";
    if (skillCard?.assassinLatex) return candidate.suit === "♠" || candidate.suit === "♣";
    if (skillCard?.demonPoker) return candidate.type !== "tactic";
    // 【淫技技师手套】与其它选牌饰品同口径：只允许把红色牌当 cost，
    // 避免玩家选了黑牌后 useGlove 又静默改用第一张红牌。
    if (skillCard?.pakikiGlove) return ["♥", "♦"].includes(candidate.suit);
    // 686 触手陷阱只允许红牌作代价，避免选黑牌后静默改用第一张红牌。
    if (skillCard?.emilTentacleTrap) return ["♥", "♦"].includes(candidate.suit);
    if (skillCard?.mariaHonorBlessing) {
      const picked = battle?.selectedBagIndexes || [];
      if (picked.includes(cardIndex)) return true;
      if (!standardSuits.has(candidate.suit) || picked.length >= 4) return false;
      return !picked.some(index => actor?.hand?.[index]?.suit === candidate.suit);
    }
    if (!skillCard?.armyOrder) return true;
    const picked = battle?.selectedBagIndexes || [];
    if (picked.includes(cardIndex)) return true;
    if (!standardSuits.has(candidate.suit) || picked.length >= 2) return false;
    const first = actor?.hand?.[picked[0]];
    return !first || standardSuits.has(first.suit) && first.suit === candidate.suit;
  }

  return { needsSingleHand, needsHandChoice, canSelectHandCost };
})();
