window.DungeonEnemyGroups = (() => {
  const sample = (list, state) => window.GameRandom.sample(list, state);
  const rand = (min, max, state) => window.GameRandom.int(min, max, state);
  function bossGroup(pool, diff, bosses, state = window.state) {
    // 347 研究所两位领主：赏金战必须与正常 BOSS 节点同一固定组合。
    // 通用兜底 ["mecha_minotaur", boss.id, "skeleton_patrol"] 的两个 id 不在研究所池里，
    // fixedGroup 会静默 sample(pool) 回退成随机怪，曾出现三 BOSS 混编、群尸齐攻口径被破坏。
    if (bosses.length === 1 && bosses[0].id === "tenri_eva")
      return fixedGroup(pool, diff, "boss", ["tenri_eva"], state);
    if (bosses.length === 1 && bosses[0].id === "tenri_merged_ghouls")
      return fixedGroup(pool, diff, "boss", ["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"], state);
    if (bosses.length === 1 && bosses[0].id === "xx_witherer_1124") return fixedGroup(pool, diff, "boss", [bosses[0].id], state);
    if (bosses.length === 1 && bosses[0].id === "demon_king_bakaar") return fixedGroup(pool, diff, "boss", ["demon_mecha_cerberus", bosses[0].id], state);
    if (bosses.length === 1 && bosses[0].id === "shark_captain_mordio") return fixedGroup(pool, diff, "boss", ["shark_pirate_raider", bosses[0].id, "shark_pirate_crew", "shark_pirate_crew"], state);
    if (bosses.length === 1 && bosses[0].id === "mona_eagle_captain") return fixedGroup(pool, diff, "boss", [bosses[0].id], state);
    if (bosses.length === 1 && bosses[0].id === "mech_ai_dragon") return fixedGroup(pool, diff, "boss", ["mech_ai_dragon", "noble_soldier", "noble_sniper"], state);
    if (bosses.length === 1 && bosses[0].id === "witherer_1312") return fixedGroup(pool, diff, "boss", ["witherer_1312", "noble_soldier", "attack_drone"], state);
    if (bosses.length === 1 && ["demon_queen_ein", "breaker_besta"].includes(bosses[0].id)) return fixedGroup(pool, diff, "boss", bosses[0].id === "breaker_besta" ? window.GameDataDemonCastleBestaGroup : window.GameDataDemonCastleBossGroup, state); // 654 与节点组合同源
    if (bosses.length === 1 && bosses[0].id !== "pursuer_edis") return fixedGroup(pool, diff, "boss", ["mecha_minotaur", bosses[0].id, "skeleton_patrol"], state);
    return fixedGroup(pool, diff, "boss", bosses.map(b => b.id), state);
  }
  function eliteGroup(pool, diff, id, state = window.state) {
    const groups = {
      elrana_clone: ["skeleton_patrol", "elrana_clone", "skeleton_patrol"],
      krow_doctor: ["krow_doctor", "machine_succubus", "machine_succubus", "machine_succubus"],
      invader_chiyo: ["invader_chiyo"],
      guard_kelly: ["demon_beast_unit", "guard_kelly", "demon_witch"],
      // 兽人地下城 / 废墟沙城精英：赏金战与正常精英战保持同一固定组合
      witherer_1124_split: ["witherer_1124_split", "witherer_1124_split"],
      assassin_sakura_risa: ["demon_witch", "assassin_sakura_risa", "demon_witch"],
      // orc_king_bondi 若不写会落到 groups[id] || [id] 回退（结果同 [id]），此处显式声明以免歧义。
      orc_king_bondi: ["orc_king_bondi"],
      // 研究所精英（赏金战与正常精英战共用）：杰明单挑 / 防爆队+帕琦琦+突击队
      tenri_jamin: ["tenri_jamin"],
      tenri_pakiki: ["tenri_guard", "tenri_pakiki", "tenri_assault"],
      // 废墟沙城精英三组合（赏金战与正常精英战共用）：
      //   组合一 梅尔卡坦克 + 武装直升机
      //   组合二 梅尔卡坦克 + 装甲运输车 + 贵族军士兵 + 贵族军士兵
      //   组合三 内英组杀手希尔德单独出场
      // hilde 若不写会落到 groups[id] || [id] 回退（结果同 [id]），此处显式声明以免歧义。
      // 573 魔王城精英：赏金战与正常精英战保持同一固定组合。
      four_general_preshi: window.GameDataDemonCastleEliteGroup,
      // 620 第二精英：赏金战与正常精英战保持同一固定组合（注意怪物位置）。
      four_general_mavica: window.GameDataDemonCastleMavicaGroup,
      demon_queen_ein: window.GameDataDemonCastleBossGroup,
      breaker_besta: window.GameDataDemonCastleBestaGroup, four_general_guy: window.GameDataDemonCastleGuyGroup, four_general_kasim: window.GameDataDemonCastleKasimGroup,
      attack_helicopter: ["merca_tank", "attack_helicopter"],
      armored_carrier: ["merca_tank", "armored_carrier", "noble_soldier", "noble_soldier"],
      hilde: ["hilde"],
    };
    return fixedGroup(pool, diff, "elite", groups[id] || [id], state);
  }
  // 592：481 骨架期的机械工厂临时池已移除。魔王城与其余副本统一走
  // GameData.enemies[missionId] 自有分组（493 起登记：4 普通 + 精英 + 领主），
  // 选怪、模板、手册、副本节点、讨伐与 fromIds 全部同源，不再混入外副本怪物。
  function poolFor(run) {
    const own = GameData.enemies?.[run?.missionId];
    if (Array.isArray(own) && own.length) return own;
    return [];
  }
  function enemiesFor(run, type, state = window.state) {
    const diff = GameData.difficulties[run.difficultyId], pool = poolFor(run);
    if (run.missionId === "underwater_train") return underwaterEnemies(pool, diff, type, state);
    if (run.missionId === "orc_dungeon") return orcDungeonEnemies(pool, diff, type, state);
    if (run.missionId === "ruins_sand_city") return ruinsEnemies(pool, diff, type, state);
    if (run.missionId === "tenri_institute") return tenriEnemies(pool, diff, type, state);
    if (run.missionId === "demon_castle") return demonCastleEnemies(pool, diff, type, state);
    // 新手保护：首次远征第一场战斗固定为单个机械哥布林，避免随机到多名敌人或精英。
    // 注意：本函数在 DungeonSystem.start 生成 layers 的过程中被调用，此时 run.layers
    // 可能尚未建立，故只能做防御式读取，不能调用 DungeonMap.nodes()（它假定 layers 已存在，
    // 会抛 "reading 'flat'"，导致出征直接失败）。
    const started = Array.isArray(run?.layers)
      && run.layers.some(l => (Array.isArray(l) ? l : []).some(n => n?.done && n.type !== "start"));
    if (type === "normal" && run.missionId === "machine_factory" && window.Onboarding?.active?.(state)
      && !started) {
      return fixedGroup(pool, diff, type, ["mechanical_goblin"], state);
    }
    if (type === "boss") {
      const boss = sample(pool.filter(e => e.type === "boss"), state);
      return boss?.id === "pursuer_edis" ? fixedGroup(pool, diff, type, [boss.id], state) : fixedGroup(pool, diff, type, ["mecha_minotaur", boss?.id || "mechanical_bull_king", "skeleton_patrol"], state);
    }
    if (type === "elite") return fixedGroup(pool, diff, type, sample([
      ["skeleton_patrol", "elrana_clone", "skeleton_patrol"],
      ["krow_doctor", "machine_succubus", "machine_succubus", "machine_succubus"],
      ["invader_chiyo"],
    ], state), state);
    const count = rand(1, 4, state), picked = [], normalPool = pool.filter(e => e.type === "normal");
    for (let i = 0; i < count; i++) picked.push(pickRepeatable(normalPool, picked, state));
    return withLabels(picked.map(e => scaleEnemy(e, diff, type)));
  }
  function underwaterEnemies(pool, diff, type, state) {
    if (type === "boss") return fixedGroup(pool, diff, type, sample([["shark_pirate_raider", "shark_captain_mordio", "shark_pirate_crew", "shark_pirate_crew"], ["mona_eagle_captain"]], state), state);
    if (type === "elite") return fixedGroup(pool, diff, type, sample([["raff_assassin"], ["abe_mike"]], state), state);
    const count = rand(1, 4, state), picked = [], normalPool = pool.filter(e => e.type === "normal");
    for (let i = 0; i < count; i++) picked.push(pickRepeatable(normalPool, picked, state));
    return withLabels(picked.map(e => scaleEnemy(e, diff, type)));
  }
  function orcDungeonEnemies(pool, diff, type, state) {
    if (type === "boss") return fixedGroup(pool, diff, type, sample([["xx_witherer_1124"], ["demon_mecha_cerberus", "demon_king_bakaar"]], state), state);
    if (type === "elite") return fixedGroup(pool, diff, type, sample([["witherer_1124_split", "witherer_1124_split"], ["orc_king_bondi"], ["demon_beast_unit", "guard_kelly", "demon_witch"], ["demon_witch", "assassin_sakura_risa", "demon_witch"]], state), state);
    const count = rand(1, 4, state), picked = [], normalPool = pool.filter(e => e.type === "normal");
    for (let i = 0; i < count; i++) picked.push(pickRepeatable(normalPool, picked, state));
    return withLabels(picked.map(e => scaleEnemy(e, diff, type)));
  }
  // 研究所目前只有 4 只普通怪：三型节点都从普通池随机，完全复用其它副本的
  // rand(1,4) + pickRepeatable（同 id 最多 4 只）+ withLabels（ABCD 编号区分）。
  // 精英/首领节点按对应难度倍率缩放，但不会混入其它副本的怪物 id。
  function tenriEnemies(pool, diff, type, state) {
    // 研究所精英节点：杰明单独出场，帕琦琦按用户稿固定组合
    // 「机械警卫防爆队 + 影眼组幻梦师帕琦琦 + 机械警卫突击队」出场，
    // 精英两者等概率随机。
    // BOSS 节点（347 起）：【夏娃重刃】单人战与
    // 「无垢食尸鬼 + 被合体的食尸鬼少女们 + 无垢食尸鬼」三人组
    // 两个固定组合等概率随机，两个池 key 仍各自独立；不再是 337 期的单人固定。
    if (type === "boss") {
      const choices = [];
      if (pool.some(e => e.id === "tenri_eva")) choices.push(["tenri_eva"]);
      if (pool.some(e => e.id === "tenri_merged_ghouls"))
        choices.push(["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"]);
      if (choices.length) return fixedGroup(pool, diff, type, sample(choices, state), state);
    }
    if (type === "elite") {
      const choices = [];
      if (pool.some(e => e.id === "tenri_jamin")) choices.push(["tenri_jamin"]);
      if (pool.some(e => e.id === "tenri_pakiki"))
        choices.push(["tenri_guard", "tenri_pakiki", "tenri_assault"]);
      if (choices.length) return fixedGroup(pool, diff, type, sample(choices, state), state);
    }
    const count = rand(1, 4, state), picked = [], normalPool = pool.filter(e => e.type === "normal");
    for (let i = 0; i < count; i++) picked.push(pickRepeatable(normalPool, picked, state));
    return withLabels(picked.map(e => scaleEnemy(e, diff, type)));
  }
  // 481 骨架期普通节点复用 rand/pickRepeatable/withLabels；592 起三型节点全用自有池。
  function demonCastleEnemies(pool, diff, type, state) {
    // 488 普通节点使用 4 只正式普通怪（按 ABCD 编号、1~4 只、可重复）。
    if (type === "normal") {
      const count = rand(1, 4, state), picked = [],
        normalPool = (window.GameDataDemonCastleEnemies || []).filter(e => e.type === "normal");
      for (let i = 0; i < count; i++) picked.push(pickRepeatable(normalPool, picked, state));
      return withLabels(picked.map(e => scaleEnemy(e, diff, type)));
    }
    // 591 正式领主：魔后艾恩单独登场；606 追加破灭者贝丝妲第二固定组合，
    // 与 347 研究所两领主同款等概率随机；592 起 fixedGroup 只在自有池内解析。
    if (type === "boss") return fixedGroup(pool, diff, type, sample([
      window.GameDataDemonCastleBossGroup, window.GameDataDemonCastleBestaGroup], state), state);
    // 571 普雷希 / 620 玛薇卡 / 633 凯西姆 / 642 盖伊四组正式精英等概率随机，组合内 id 均在自有池。
    if (type === "elite") return fixedGroup(pool, diff, type, sample([
      window.GameDataDemonCastleEliteGroup, window.GameDataDemonCastleMavicaGroup,
      window.GameDataDemonCastleGuyGroup, window.GameDataDemonCastleKasimGroup], state), state);
    return [];
  }
  function ruinsEnemies(pool, diff, type, state) {
    if (type === "boss") return fixedGroup(pool, diff, type, sample([
      ["mech_ai_dragon", "noble_soldier", "noble_sniper"],
      ["witherer_1312", "noble_soldier", "attack_drone"],
    ], state), state);
    if (type === "elite") return fixedGroup(pool, diff, type, sample([
      ["merca_tank", "attack_helicopter"],
      ["merca_tank", "armored_carrier", "noble_soldier", "noble_soldier"],
      ["hilde"],
    ], state), state);
    const count = rand(1, 4, state), picked = [], normalPool = pool.filter(e => e.type === "normal");
    for (let i = 0; i < count; i++) picked.push(pickRepeatable(normalPool, picked, state));
    return withLabels(picked.map(e => scaleEnemy(e, diff, type)));
  }
  function fixedGroup(pool, diff, type, ids, state) {
    return withLabels(ids.map(id => scaleEnemy(pool.find(e => e.id === id) || sample(pool, state), diff, type)));
  }
  function fromIds(run, type, ids, state = window.state) {
    const diff = GameData.difficulties[run.difficultyId], pool = poolFor(run);
    return fixedGroup(pool, diff, type, ids || [], state);
  }
  function pickRepeatable(pool, picked, state) {
    const available = pool.filter(e => picked.filter(x => x.id === e.id).length < 4);
    return sample(available.length ? available : pool, state);
  }
  function withLabels(list) {
    const counts = list.reduce((m, e) => (m[e.id] = (m[e.id] || 0) + 1, m), {}), seen = {};
    return list.map(e => ({ ...e, label: counts[e.id] > 1 ? String.fromCharCode(65 + ((seen[e.id] = (seen[e.id] || 0) + 1) - 1)) : "" }));
  }
  function scaleEnemy(base, diff, type) {
    const enemy = GameData.scaleEnemyStats(base, diff, type);
    if (diff.enemyRelics && ["elite", "boss"].includes(base?.type)) enemy.battleRelics = window.RelicSystem?.enemyRelics?.(base.id) || [];
    return enemy;
  }
  return { enemiesFor, bossGroup, eliteGroup, fromIds };
})();
