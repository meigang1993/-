window.CharacterProgression = (() => {
  // 631 魔国首都布兰迪克：魔王城设计稿参数落地（479 待办清单第 3 项）：
  // 等级上限 25→30，属性成长 +30%→+40%（growthScale 1.3→1.4）。
  // 21~25 级沿「每级所需经验按 +40 等差递增」末段规律（…+860 / +900），
  // 26~30 级继续递推：+940 / +980 / +1020 / +1060 / +1100，
  // 即 11820 / 12800 / 13820 / 14880 / 15980。
  const maxLevel = 30;
  const growthScale = 1.4;
  const expToNext = Object.freeze([
    100, 160, 240, 340, 470, 620, 800, 1020,
    1280, 1580, 1920, 2300, 2720, 3180, 3680,
    4220, 4800, 5420, 6080, 6780,
    7520, 8300, 9120, 9980, 10880,
    11820, 12800, 13820, 14880, 15980,
  ]);
  const encounterExp = Object.freeze({ normal: 30, elite: 70, boss: 130 });
  const dungeonExpMultiplier = Object.freeze({
    machine_factory: 1, underwater_train: 2, orc_dungeon: 3, ruins_sand_city: 4,
    tenri_institute: 5,
    // 481 魔王城骨架期：胜利经验 6 倍，只作用于本副本 mission id。
    demon_castle: 6,
  });
  const growth = Object.freeze({
    lokar: { maxHp: 280, attack: 67, magic: 25, speed: 29 },
    besta_doll: { maxHp: 210, attack: 37, magic: 65, speed: 22 },
    manny: { maxHp: 280, attack: 60, magic: 41, speed: 36 },
    miller: { maxHp: 374, attack: 37, magic: 41, speed: 29 },
    nonoka: { maxHp: 304, attack: 22, magic: 73, speed: 29 },
    loki: { maxHp: 397, attack: 75, magic: 16, speed: 33 },
    flora: { maxHp: 210, attack: 67, magic: 25, speed: 55 },
    wendy: { maxHp: 280, attack: 15, magic: 65, speed: 36 },
    cadicis: { maxHp: 327, attack: 75, magic: 16, speed: 33 },
    carlos: { maxHp: 257, attack: 52, magic: 16, speed: 47 },
    bertis: { maxHp: 374, attack: 52, magic: 57, speed: 22 },
    gerlot: { maxHp: 304, attack: 60, magic: 16, speed: 40 },
    angelica: { maxHp: 409, attack: 75, magic: 16, speed: 22 },
    luka: { maxHp: 397, attack: 67, magic: 16, speed: 36 },
    elrana: { maxHp: 374, attack: 22, magic: 82, speed: 33 },
    little_elrana: { maxHp: 304, attack: 37, magic: 65, speed: 29 },
    abe_karuna: { maxHp: 234, attack: 15, magic: 73, speed: 44 },
    ace: { maxHp: 327, attack: 37, magic: 25, speed: 40 },
    nanali: { maxHp: 257, attack: 67, magic: 25, speed: 33 },
    ophelia: { maxHp: 280, attack: 15, magic: 82, speed: 36 },
    aileng: { maxHp: 327, attack: 52, magic: 49, speed: 44 },
    besta: { maxHp: 234, attack: 22, magic: 82, speed: 15 },
    catherine: { maxHp: 234, attack: 15, magic: 65, speed: 15 },
    hitwell: { maxHp: 280, attack: 37, magic: 65, speed: 36 },
    preshi: { maxHp: 257, attack: 37, magic: 65, speed: 29 },
    // 高阶成长表（20 级总量），取值贴近 每级 生命+10 / 攻击+2 / 魔力+1 / 速度+2，
    // 原档位网格（生命 11.684 / 攻击 7.491 / 魔力 8.163 / 速度 3.648）现已统一四舍五入为整数。
    mieryula: { maxHp: 397, attack: 82, magic: 41, speed: 80 },
    sonia: { maxHp: 351, attack: 52, magic: 33, speed: 40 },
    chiyo: { maxHp: 257, attack: 52, magic: 16, speed: 51 },
    gerda: { maxHp: 444, attack: 30, magic: 57, speed: 36 },
    hoshino_yi: { maxHp: 304, attack: 52, magic: 57, speed: 33 },
    hoshino_kaiichi: { maxHp: 514, attack: 22, magic: 57, speed: 22 },
    artina: { maxHp: 234, attack: 67, magic: 25, speed: 44 },
    maria: { maxHp: 327, attack: 45, magic: 49, speed: 36 },
    // 怪面诺亚（第 34 名）：输出倾向。攻击取 11 档（82.4，与米尔尤拉并列全表最高攻击成长），
    // 结束阶段伤害按攻击力结算，与【淫气改造】杀牌免淫气的输出定位一致；
    // 魔力压到 3 档，生命 28 档、速度 12 档居中。全部落在统一档位网格上。
    noa: { maxHp: 327, attack: 82, magic: 25, speed: 44 },
    // 罗曼（第 35 名，纯血王子）：血之狂暴自损换淫气上限、饮欲而战实体杀翻倍，
    // 属极端爆发型输出。攻击取全表最高 82 档（与诺亚 / 米尔尤拉并列），
    // 魔力压到最低 16 档（0 级仅 1 点，与纯血力量型一致），生命取中档 280，
    // 速度取高档 51 补偿 0 级速度 4 的偏低起手。30 级增量 ×1.4 后为
    // 生命 +392 / 攻击 +115 / 魔力 +22 / 速度 +71。
    roman: { maxHp: 280, attack: 82, magic: 16, speed: 51 },
    // 鬼舞辻无零（第 36 名，最初食尸鬼）：以血换甲、判定反击的辅助型，
    // 生命与魔力成长取高档、攻击中档、速度高档，全部落在统一档位网格。
    muzan: { maxHp: 327, attack: 52, magic: 65, speed: 44 },
    // 合成少女（第 37 名，鬼王之女）：血薄高攻的群尸齐攻输出型，
    // 四项均取既有档位网格（257 / 67 / 25 / 44）。
    fused_girl: { maxHp: 257, attack: 67, magic: 25, speed: 44 },
    // 伊万迪（第 38 名，巴比伦大魅魔）：攻魔双修的决斗型，四项均取既有档位网格。
    ivandi: { maxHp: 280, attack: 67, magic: 65, speed: 44 },
  });
  const fallbackGrowth = Object.freeze({
    maxHp: 234, attack: 38, magic: 39, speed: 20,
  });
  const statKeys = Object.freeze(["maxHp", "attack", "magic", "speed"]);

  function cleanLevel(value) {
    return Math.min(maxLevel, Math.max(0, Math.floor(Number(value) || 0)));
  }

  function need(level) {
    return expToNext[cleanLevel(level)] || 0;
  }

  function cleanExp(value, level) {
    const required = need(level);
    if (!required) return 0;
    return Math.min(required - 1, Math.max(0, Math.floor(Number(value) || 0)));
  }

  function profile(id) {
    return growth[id] || fallbackGrowth;
  }

  function statsAt(template, value) {
    const level = cleanLevel(value);
    const stats = { ...(template?.stats || {}) };
    const totals = profile(template?.id);
    statKeys.forEach(key => {
      const base = Number(template?.stats?.[key]) || 0;
      const raw = base + (Number(totals[key]) || 0) * growthScale * level / maxLevel;
      // 全部属性统一四舍五入为整数：角色基值、成长表与强化加成均为整数；
      // Math.round 同时收敛浮点长尾，避免 40.82000000000001 之类的展示噪声。
      stats[key] = Math.round(raw);
    });
    return stats;
  }

  function grant(character, amount, template) {
    const beforeLevel = cleanLevel(character?.level);
    let level = beforeLevel;
    let exp = cleanExp(character?.exp, level);
    let remaining = Math.max(0, Math.floor(Number(amount) || 0));
    while (remaining > 0 && level < maxLevel) {
      const required = need(level);
      const used = Math.min(remaining, required - exp);
      exp += used;
      remaining -= used;
      if (exp >= required) {
        level += 1;
        exp = 0;
      }
    }
    character.level = level;
    character.exp = level >= maxLevel ? 0 : exp;
    character.stats = window.CharacterEnhance?.withBonus?.(statsAt(template, level), character)
      || statsAt(template, level);
    return {
      id: character.id,
      beforeLevel,
      level,
      exp: character.exp,
      levelsGained: level - beforeLevel,
    };
  }

  function rewardFor(kind, difficulty, missionId) {
    const base = encounterExp[kind] || 0;
    const scaled = base * ((Number(difficulty?.xp) || 100) / 100)
      * (dungeonExpMultiplier[missionId] || 1);
    return Math.max(0, Math.round(scaled));
  }

  return {
    maxLevel, growthScale, expToNext, growth, statKeys, dungeonExpMultiplier,
    cleanLevel, cleanExp, need, profile, statsAt, grant, rewardFor,
  };
})();
