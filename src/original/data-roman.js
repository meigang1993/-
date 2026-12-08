// 400【罗曼 · 纯血王子】角色数据、专属特殊立绘与解锁提示。
// 立绘为 2026-12-06 用户上传到仓库根目录、本轮收进 publish/assets/new-portraits。
// 术语口径：用户稿里的旧称，项目 312 起统一为「淫气」（stats.bloodlust 为上限），
// 面向玩家的技能描述一律用「淫气」，不写回旧名，避免 codeload 旧资源名断言打红。
// 摸牌字段按项目纪律存「加成值 N」：基础 2+1 / 4+1 → drawPerTurn 1 / initialDraw 1（401 调整）。
window.GameDataRoman = (() => {
  const ARTS = {
    base: "./assets/new-portraits/roman.30d1548a.webp",
    special: "./assets/new-portraits/roman-special.41cbc31d.webp",
    awakened: "./assets/new-portraits/roman-slaughter.dbb6e90f.webp",
    awakenedSpecial: "./assets/new-portraits/roman-slaughter-special.18d4a21d.webp",
  };
  const characters = [{
    id: "roman", name: "罗曼", gender: "male", face: "罗",
    art: ARTS.base, avatar: ARTS.base,
    role: "纯血王子", mother: "普雷希", combatRoles: ["输出"],
    locked: true, unlockCost: 120, unlockFlag: "romanNurseryUnlocked",
    entrance: "",
    stats: { attack: 5, magic: 1, speed: 4, maxHp: 75, bloodlust: 1,
      handLimit: 4, drawPerTurn: 1, initialDraw: 1 },
    evaluation: "以满血状态换取爆发空间的极端输出。血之狂暴在出牌阶段开始时若生命值为满，可损失当前 50% 生命值并弃置所有非【杀】牌手牌，令本回合淫气上限 +X 并重置淫气（X 为保留的【杀】牌数）；饮欲而战在手牌数不足手牌上限时令实体【杀】伤害翻倍且不可响应；准备杀戮在击杀敌方角色后获得【战斗之勇】与【嗜血杀戮】，队伍里有普雷希时开局直接觉醒并更换觉醒立绘。",
    skills: [
      // 402 重做：⚔️ 主动技带「非锁定技，」前缀，是 399 契约的第二个显式白名单
      // （用户稿明确 ⚔️ + 非锁定技，语义为「可放弃发动」）。全库术语按 312 口径写「淫气」。
      { name: "血之狂暴", type: "active", icon: "⚔️",
        text: "非锁定技，出牌阶段开始时，若你的生命值为满，你可以损失当前50%的生命值，弃置所有非【杀】牌手牌，使你本回合淫气上限+X并重置你的淫气（X为你以此法保留的【杀】牌数）。" },
      { name: "饮欲而战", type: "passive", icon: "⭐",
        text: "锁定技，当你使用实体【杀】牌指定目标时，若你的手牌数小于手牌上限，此【杀】造成的伤害翻倍且不可响应。" },
      { name: "准备杀戮", type: "awakening", icon: "💰",
        text: "觉醒技，当你击杀敌方一名角色后，你获得“战斗之勇”和“嗜血杀戮”两个技能效果。若普雷希在队伍中，游戏开始时直接发动。" },
    ],
  }];
  // 特殊立绘沿用全库 `<ref>_level_10_special` 惯例；觉醒时按是否装备
  // specialIllustration 皮肤选「准备杀戮」/「准备杀戮特殊」两张觉醒图。
  const skins = [{
    id: "roman_level_10_special", charId: "roman", name: "特殊立绘",
    quality: "special", price: 0, unlockLevel: 10,
    specialIllustration: true, art: ARTS.special,
  }];
  const unlockHint = "首次击败夏娃重刃后回到大厅触发剧情，完成后消耗精华宝珠 ×120 兑换";
  const derivedSkills = [
    { name: "战斗之勇", type: "passive", icon: "⭐",
      text: "锁定技，当你使用一张实体【杀】或【与我一战】时，你从摸牌堆摸1张牌。若摸到【杀】或【与我一战】，你恢复1点淫气。" },
    { name: "嗜血杀戮", type: "passive", icon: "⭐",
      text: "锁定技，当你使用【杀】造成生命值伤害后，你恢复等同于此次生命值伤害的生命值；若你的生命值已满，改为摸1张牌。" },
  ];
  // 402：四档自损改为单档 50%，加成量不再是固定系数，而是「保留的【杀】牌数」。
  const rageRule = { lossPct: 50 };
  return { characters, skins, ARTS, unlockHint, derivedSkills, rageRule,
    EVASION_BOSS_ID: "tenri_eva", PRESH_ID: "preshi" };
})();
