// 606 魔王城第二领主：破灭者贝丝妲（用户稿，2026-12-20）
// 与 591 同口径：领主按全库 type:"boss" 落地，管家手册讨伐目标 / 悬赏 hunt /
// 副本 boss 节点同源；用户稿旧称按 312/568 长期口径统一写作「淫气」。
// drawPerTurn / initialDraw 存加成值 N（引擎按 2+N / 4+N 结算），与 488/571/591 同口径。
// 立绘与专属曲从 482/487 素材合集逐字节接入（按内容 SHA256 前 8 位命名）。
// 614/676：两段实现口径（免淫气成本、闪抵消响应链）与限次/花色门槛的
// 机制说明均不写进公开描述；描述只保留时机「出牌阶段」+ 原有完整效果文字。
// noIntentCost 与 dodged 响应链保持不变（同 605/612 的「描述与机制分口径」）。
window.GameDataDemonCastleBesta = (() => {
  const boss = {
    id: "breaker_besta", name: "破灭者贝丝妲", type: "boss",
    role: "混沌手牌与暗属性追伤", gender: "female", face: "灭", ai: "breaker_besta",
    art: "./assets/demon-castle-enemies/breaker-besta.52e6f816.webp",
    bgm: "./assets/new-bgm/breaker-besta.b5babe64.ogg",
    hp: 1300, attack: 60, magic: 77, speed: 70, bloodlust: 1, handLimit: 4,
    drawPerTurn: 2, initialDraw: 2,
    entrance: "我的儿子呀，宝宝，妈妈来找你了♥",
    evaluation: "魔王城领主：混沌之力让手牌不占上限但超过13张反噬弃尽；暗影奇袭靠黑牌拆敌方手牌；深渊之手在敌方失去最后手牌后补暗属性追伤。",
    skills: [
      { name: "混沌之力", type: "passive", icon: "⭐", text: "锁定技，你获得的手牌不计入手牌上限。当你的手牌数超过13张时，弃置所有手牌。" },
      { name: "暗影奇袭", type: "active", icon: "⚔️", text: "出牌阶段，你可以指定一名有手牌的敌方角色，弃置一张黑色牌，然后弃置该目标角色两张牌。",
        card: { name: "暗影奇袭", type: "skill", shadowRaid: true, targetless: false,
          noIntentCost: true, icon: "⚔️" } },
      { name: "深渊之手", type: "passive", icon: "⭐", text: "锁定技，当你于回合内令敌方一名角色失去最后的手牌后，可以对其造成等同于你魔力值的暗属性伤害。" },
    ],
    aiLogic: "优先发动暗影奇袭，有黑牌就发动；无黑牌或无合法目标时用【杀】牌输出，装备妈妈母乳时先生成虚无【暗杀】。",
    // 罗卡尔在队伍里的战前特殊对话（逐气泡交换，4 句，与用户稿逐字一致）。
    lokarDialogue: [
      ["破灭者贝丝妲", "你在这里啊，宝宝，回到妈妈怀里吧♥"],
      ["罗卡尔", "妈妈！好像哪里不对劲？这个人怎么跟妈妈一模一样！"],
      ["破灭者贝丝妲", "来吧，宝宝，妈妈想你呀。妈妈已经饿坏了，用你来喂饱妈妈吧♥"],
      ["罗卡尔", "…………！！！！"],
    ],
  };
  (window.GameDataDemonCastleBoss ||= []).push(boss);
  // 606 领主节点第二固定组合：贝丝妲单独登场（用户稿未指定随从，不编造小兵）。
  window.GameDataDemonCastleBestaGroup = Object.freeze(["breaker_besta"]);
  return { boss, group: window.GameDataDemonCastleBestaGroup };
})();
