// 「出牌阶段限一次」统一登记表——全项目唯一来源。
// 置灰（canPlay / blockedByUsage）、二次使用守卫（battle-combat.js 出牌前调用）、
// 以及回归测试三处共用这一份登记；新增技能只需在这里补一行，或沿用
// card.xxx → actor.usedXxx 命名约定走自动推导，无需改第二处。
// 不区分我方 / 敌方：敌方技能平时由 AI 自动出牌不走 canPlay，但技能卡一旦
// 落到我方角色手上（复制技能类角色）必须同样置灰。
//
// 独立成文件的原因：原挂在 battle-card-playability.js 顶部，随该文件逼近
// 200 行硬约束。此模块零依赖，先于 battle-card-playability.js 装配即可。
window.SkillOncePerTurn = (() => {
  const FLAGS = [
    ["extract", "usedExtract"], ["preshiDrain", "usedPreshiDrain"], ["bloodPact", "usedBloodPact"],
    ["fusedGirlSwoop", "usedFusedGirlSwoop"],  // 453：准备阶段非锁定技，发动后本回合置灰
    ["ivandiDuel", "usedIvandiDuel"],  // 458：限一次；造成伤害后由 ivandi-duel 清回 false
    ["crazyShooting", "usedCrazyShooting"], ["ailengBet", "usedAilengBet"], ["elranaHeal", "usedElranaHeal"],
    ["bestaEndSlash", "usedBestaEndSlash"], ["mannyArmory", "usedMannyArmory"], ["mannyBarrett", "usedBarrett"],
    ["millerSlot", "usedMillerSlot"], ["mimicVoice", "usedMimic"], ["idolKiss", "usedIdolKiss"],
    ["bertisWhip", "usedBertisWhip"], ["bertisTakeFood", "usedTakeFood"], ["crazySlaughter", "usedCrazySlaughter"],
    ["wendyTutor", "usedWendyTutor"], ["demonPoker", "usedDemonPoker"], ["succubusFork", "usedSuccubusFork"],
    ["assassinLatex", "usedAssassinLatex"], ["arsenal", "usedArsenal"], ["withererTongueActive", "usedWithererTongue"],
    ["withererPeek", "usedWithererPeek"], ["catherineSteal", "usedCatherineSteal"], ["aceContribution", "usedAceContribution"],
    ["ailengCharge", "usedAilengCharge"], ["kaiichiMilk", "usedKaiichiMilk"], ["artinaSniper", "usedArtinaSniper"],
    ["dragonSlash", "usedDragonSlash"], ["flashbang", "usedFlashbang"], ["controlEye", "usedControlEye"],
    ["magicMissile", "usedMagicMissile"], ["droneExtract", "usedDroneExtract"], ["ruinsSnipe", "usedRuinsSnipe"],
    ["ruinsTankShell", "usedRuinsTankShell"], ["ruinsPlaceLandmine", "usedRuinsLandmine"],
    ["ruinsLandmineRps", "usedRuinsLandmineRps"],
    ["radar", "radarUsed"], ["poisonGrenade", "grenadeUsed"], ["bullHammer", "hammerUsed"],
    ["ultimateBlade", "usedUltimateBlade"],
    // 571【魅魔女王母乳】：出牌阶段限一次，随 battle-turn-state 回合开始清零。
    ["queenMilk", "usedQueenMilk"],
    // 488 魔王城两张主动技能卡：限一次标记与置灰共用本登记表。
    ["demonCastleSwordHeart", "usedSwordHeart"],
    ["demonCastleInjection", "usedInjection"],
    // 591 魔后艾恩：回归魔眼与魔后刺剑（出牌阶段限一次）。
    ["magicEye", "usedMagicEye"], ["queenRapier", "usedQueenRapier"],
    // 606 破灭者贝丝妲【妈妈母乳】出牌阶段限一次。
    ["motherMilk", "usedMotherMilk"],
    // 620/623【阿娜温女王母乳】：出牌阶段限一次，随 resetBeginTurn 清零。
    ["alwenQueenMilk", "usedAlwenQueenMilk"],
    // 633 四大将凯西姆【水牢术】/【海神之叉】：出牌阶段限一次，随 resetBeginTurn 清零。
    ["waterPrison", "usedWaterPrison"], ["seaGodFork", "usedSeaGodFork"],
    // 642 四大将盖伊【龙眼双刃斧】/【霸龙女王母乳】：出牌阶段限一次。
    ["dragonEyeAxe", "usedDragonEyeAxe"], ["dragonQueenMilk", "usedDragonQueenMilk"],
    // 685 口径更正：【异次元搬运】技能文本是「出牌阶段，你可以将任意张手牌
    // 交给我方其他一名角色」，没有「出牌阶段限一次」字样 —— 按三国杀口径
    // 「出牌阶段」只限定发动时机，不限制次数；写明「限一次」的才是有限制。
    // 故不登记本表、不写 usedDargalisCarry 标记、不做纵深拒绝，同回合可反复发动。
  ];
  const SPECIAL = [
    // 【快乐梦境】/【淫技技师手套】的限一次标记存的是「发动时的 battle.turn」
    // （cleanupTurn 递增），不是布尔。此前走 autoFlags 推导出 usedPakikiGlove /
    // usedPakikiHappyDream，与代码实际写的 usedPakikiGloveTurn /
    // usedHappyDreamTurn 对不上 → canPlay 永不置灰、AI 二次守卫永不命中，
    // 英雄级帕琦琦每次决策都重复点手套空转。SPECIAL 按当前 turn 精确比较。
    ["pakikiGlove", (actor, battle) => actor.usedPakikiGloveTurn === battle?.turn],
    ["pakikiHappyDream", (actor, battle) => actor.usedHappyDreamTurn === battle?.turn],
    // 【潜能爆发】实现里用 usedPotentialTurn（回合号），此前没进登记表：
    // canPlay 不置灰、AI 二次守卫不命中。318 全库 QA 复跑时补齐，与帕琦琦同口径。
    ["jaminPotential", (actor, battle) => actor.usedPotentialTurn === battle?.turn],
    // 【夏娃重刃】魔王名器：出牌阶段限一次，同样按 battle.turn 号比较。
    ["evaMasterwork", (actor, battle) => actor.usedEvaMasterworkTurn === battle?.turn],
    // 581【尸女乳房】：出牌阶段限一次按 battle.turn 号记（ghoulBreastTurn），
    // 与 384 AI / 结算守卫同源。此前漏登，autoFlags 推导出 usedTargetless /
    // usedGhoulBreast 都对不上实际字段 → 用完次数仍可点、图标也不置灰。
    ["ghoulBreast", (actor, battle) => actor.ghoulBreastTurn === battle?.turn],
    // 606【暗影奇袭】676 起出牌阶段无限发动、无黑牌发动不了。严格复查后与
    // DemonCastleBestaSkills.raidReady 单一真相源同源：黑牌耗尽时整张卡置灰，
    // 通用技能位不再抢回空卡（597 刺剑同族坑）。609：本技能不消耗淫气，
    // 淫气耗尽不再是置灰理由；676 不再有「次数用尽」置灰口径。
    // 模块未装配的 VM 夹具沿用旧次数判据，避免误拦历史护栏。
    ["shadowRaid", actor => window.DemonCastleBestaSkills?.raidReady
      ? !window.DemonCastleBestaSkills.raidReady(actor)
      : (actor.shadowRaidUses || 0) >= (actor.shadowRaidLimit ?? 0)],
    ["speedAssault", (actor, battle) => (battle?.phase === 6
      ? actor.usedSpeedAssaultEnd : actor.usedSpeedAssaultPrepare)],
    ["berserkWill", actor => !window.AngelicaLukaSkills?.canUseBerserkWill?.(actor)],
    ["mariaHonorBlessing", actor => actor.usedMariaHonorBlessing
      || actor.mariaBlessingSuits?.length > 0],
  ];
  const DERIVE_SKIP = new Set([
    ...FLAGS.map(entry => entry[0]), ...SPECIAL.map(entry => entry[0]),
    "lokarWindSlash", "withererShift", "slime",
    // 581：这些是牌面布尔而非技能 flag，不能被 autoFlags 推导成 usedXxx
    // （曾把 targetless 推成 usedTargetless，让 fieldFor 返回错误字段）。
    "targetless", "noIntentCost", "virtual",
    // 【军令状】描述是「出牌阶段，你可以…」无限次，不能被 autoFlags 误推导成
    // usedArmyOrder 限一次；否则本该能连发却因标记被整张置灰。
    "armyOrder",
    // 685【异次元搬运】同为「出牌阶段，你可以…」无限次：不推导 usedDargalisCarry，
    // 否则旧存档残留该字段（或 VM 夹具）会把整张技能卡误置灰。
    "dargalisCarry",
  ]);
  const deriveField = flag => `used${flag[0].toUpperCase()}${flag.slice(1)}`;
  const autoFlags = card => card?._skill
    ? Object.keys(card).filter(flag => !DERIVE_SKIP.has(flag) && card[flag] === true) : [];
  function fieldFor(card) {
    for (const [flag, field] of FLAGS) if (card?.[flag]) return field;
    for (const [flag] of SPECIAL) if (card?.[flag]) return flag;
    const [flag] = autoFlags(card);
    return flag ? deriveField(flag) : null;
  }
  function blocked(actor, card, battle) {
    if (!actor || !card) return false;
    for (const [flag, field] of FLAGS) if (card[flag] && actor[field]) return true;
    for (const [flag, test] of SPECIAL) if (card[flag] && test(actor, battle)) return true;
    return autoFlags(card).some(flag => actor[deriveField(flag)] === true);
  }
  return { FLAGS, SPECIAL, DERIVE_SKIP, fieldFor, blocked };
})();
