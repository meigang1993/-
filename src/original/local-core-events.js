window.LocalCoreEventOps = (() => {
  const { outcomes } = window.LocalCoreUtils;
  const knownEvents = new Set(window.UnlockEventProgress.ids);
  const character = (core, id) => core.chars.find(item => item.id === id);
  const unlocked = (core, id) => {
    const c = character(core, id);
    return !!c && !c.locked;
  };
  const canUnlock = (core, sourceId, targetId) => unlocked(core, sourceId) && !!character(core, targetId);
  function isSatisfied(core, args) {
    const id = String(args?.id || ""), flags = core.flags || {};
    const checks = {
      first_defeat: () => flags.firstDefeatSeen && unlocked(core, "loki"),
      second_defeat: () => flags.secondDefeatSeen && unlocked(core, "carlos"),
      miller: () => flags.millerUnlockSeen && unlocked(core, "miller"),
      gerlot: () => flags.gerlotUnlockSeen && unlocked(core, "gerlot"),
      cadicis: () => flags.cadicisUnlockSeen && unlocked(core, "cadicis"),
      luka: () => flags.lukaUnlockSeen && unlocked(core, "luka"),
      little_elrana: () => flags.littleElranaUnlockSeen && unlocked(core, "little_elrana"),
      ace: () => flags.aceUnlockSeen && unlocked(core, "ace"),
      underwater_train: () => flags.underwaterTrainUnlocked && unlocked(core, "aileng"),
      ophelia: () => flags.opheliaUnlockSeen && unlocked(core, "ophelia"),
      besta_nursery: () => flags.bestaNurseryUnlocked,
      orc_dungeon: () => flags.orcDungeonUnlocked,
      sonia_nursery: () => flags.soniaNurseryUnlocked,
      chiyo_recruit: () => flags.chiyoRecruitUnlockSeen && unlocked(core, "chiyo"),
      gerda_nursery: () => flags.gerdaNurseryUnlocked,
      noa_nursery: () => flags.noaNurseryUnlocked,
      hoshino_family: () => flags.hoshinoFamilyUnlockSeen && unlocked(core, "hoshino_yi") && unlocked(core, "hoshino_kaiichi"),
      ruins_sand_city: () => flags.ruinsSandCityUnlocked,
      hitwell: () => flags.hitwellUnlockSeen && unlocked(core, "hitwell"),
      preshi: () => flags.preshiUnlockSeen && unlocked(core, "preshi"),
      mieryula: () => flags.mieryulaUnlockSeen && unlocked(core, "mieryula"),
      abe_karuna: () => flags.abeKarunaUnlockSeen && unlocked(core, "abe_karuna"),
      tenri_institute: () => !!flags.tenriInstituteUnlocked,
      roman_nursery: () => !!flags.romanNurseryUnlocked,
      muzan_ghoul: () => !!flags.muzanGhoulUnlocked,
      ivandi: () => !!flags.ivandiUnlockSeen || unlocked(core, "ivandi"),
      demon_castle: () => !!flags.demonCastleUnlocked,
      dargalis_caravan: () => !!flags.dargalisCaravanUnlockSeen,
      chelsea_arrival: () => !!flags.chelseaUnlockSeen,
      emil_awakening: () => !!flags.emilUnlockSeen,
    };
    return window.UnlockEventProgress.isCompleted(core, id) || !!checks[id]?.();
  }
  function unlockEvent(core, args) {
    const id = String(args?.id || "");
    const alreadySatisfied = isSatisfied(core, args);
    let changed = false;
    const setFlag = (key, value = true) => {
      if (core.flags[key] === value) return;
      core.flags[key] = value;
      changed = true;
    };
    const clearFlag = key => {
      if (!Object.hasOwn(core.flags, key)) return;
      delete core.flags[key];
      changed = true;
    };
    const unlock = charId => {
      const c = core.chars.find(item => item.id === charId);
      if (c) {
        const hp = c.stats?.maxHp || c.hp;
        if (c.locked || c.hp !== hp) changed = true;
        c.locked = false;
        c.hp = hp;
      }
    };
    if (id === "first_defeat" && core.flags.firstDefeatSeen) unlock("loki");
    else if (id === "second_defeat" && core.flags.secondDefeatSeen) unlock("carlos");
    else if (id === "miller" && canUnlock(core, "manny", "miller")) { setFlag("millerUnlockSeen"); unlock("miller"); }
    else if (id === "gerlot" && canUnlock(core, "bertis", "gerlot")) { setFlag("gerlotUnlockSeen"); unlock("gerlot"); }
    else if (id === "cadicis" && canUnlock(core, "wendy", "cadicis")) { setFlag("cadicisUnlockSeen"); unlock("cadicis"); }
    else if (id === "luka" && canUnlock(core, "angelica", "luka")) { setFlag("lukaUnlockSeen"); unlock("luka"); }
    else if (id === "little_elrana" && core.flags.littleElranaUnlockPending && character(core, "little_elrana")) { setFlag("littleElranaUnlockSeen"); clearFlag("littleElranaUnlockPending"); unlock("little_elrana"); }
    else if (id === "ace" && canUnlock(core, "elrana", "ace")) { setFlag("aceUnlockSeen"); unlock("ace"); }
    else if (id === "underwater_train" && canUnlock(core, "nanali", "aileng")) { setFlag("underwaterTrainUnlockSeen"); setFlag("underwaterTrainUnlocked"); unlock("aileng"); }
    else if (id === "ophelia" && core.flags.underwaterTrainFirstClear && character(core, "ophelia")) { setFlag("opheliaUnlockSeen"); unlock("ophelia"); }
    else if (id === "besta_nursery" && core.flags.bestaNurseryUnlockPending) { setFlag("bestaNurseryUnlockSeen"); setFlag("bestaNurseryUnlocked"); clearFlag("bestaNurseryUnlockPending"); }
    else if (id === "orc_dungeon" && core.flags.orcDungeonUnlockPending) { setFlag("orcDungeonUnlockSeen"); setFlag("orcDungeonUnlocked"); clearFlag("orcDungeonUnlockPending"); }
    else if (id === "sonia_nursery" && core.defeatedElites?.includes("xx_witherer_1124") && character(core, "sonia")) { setFlag("soniaNurseryUnlockSeen"); setFlag("soniaNurseryUnlocked"); }
    else if (id === "chiyo_recruit" && core.defeatedElites?.includes("mechanical_bull_king") && character(core, "chiyo")) { setFlag("chiyoRecruitUnlockSeen"); unlock("chiyo"); }
    else if (id === "gerda_nursery" && core.defeatedElites?.includes("demon_king_bakaar") && character(core, "gerda")) { setFlag("gerdaNurseryUnlockSeen"); setFlag("gerdaNurseryUnlocked"); }
    else if (id === "noa_nursery" && core.flags.thirdDefeatSeen && character(core, "noa")) { setFlag("noaNurseryUnlockSeen"); setFlag("noaNurseryUnlocked"); }
    else if (id === "hoshino_family" && core.flags.hoshinoFamilyUnlockPending && character(core, "hoshino_yi") && character(core, "hoshino_kaiichi")) { setFlag("hoshinoFamilyUnlockSeen"); clearFlag("hoshinoFamilyUnlockPending"); unlock("hoshino_yi"); unlock("hoshino_kaiichi"); }
    else if (id === "ruins_sand_city" && core.flags.ruinsSandCityUnlockPending && character(core, "artina") && character(core, "maria")) { setFlag("ruinsSandCityUnlockSeen"); setFlag("ruinsSandCityUnlocked"); clearFlag("ruinsSandCityUnlockPending"); unlock("artina"); unlock("maria"); }
    else if (id === "hitwell" && core.defeatedElites?.includes("pursuer_edis") && character(core, "hitwell")) { setFlag("hitwellUnlockSeen"); unlock("hitwell"); }
    else if (id === "preshi" && core.defeatedElites?.includes("mech_ai_dragon") && character(core, "preshi")) { setFlag("preshiUnlockSeen"); unlock("preshi"); }
    else if (id === "mieryula" && core.defeatedElites?.includes("witherer_1312") && character(core, "mieryula")) { setFlag("mieryulaUnlockSeen"); unlock("mieryula"); }
    else if (id === "abe_karuna" && core.flags.abeKarunaUnlockPending && character(core, "abe_karuna")) { setFlag("abeKarunaUnlockSeen"); clearFlag("abeKarunaUnlockPending"); unlock("abe_karuna"); }
    // 天日国鹰7研究所：只写剧情解锁标记；338 起入口已正式开放，按标记即可出征。
    else if (id === "tenri_institute" && core.flags.tenriInstituteUnlockPending && character(core, "preshi") && character(core, "mieryula")) { setFlag("tenriInstituteUnlockSeen"); setFlag("tenriInstituteUnlocked"); clearFlag("tenriInstituteUnlockPending"); }
    else if (id === "roman_nursery" && core.defeatedElites?.includes("tenri_eva") && character(core, "roman")) { setFlag("romanNurseryUnlockSeen"); setFlag("romanNurseryUnlocked"); }
    else if (id === "muzan_ghoul" && core.defeatedElites?.includes("tenri_merged_ghouls") && character(core, "muzan")) { setFlag("muzanGhoulUnlockSeen"); setFlag("muzanGhoulUnlocked"); }
    // 458：剧情完成后直接入队（不走孕育殿堂兑换），普雷希已解锁为前置。
    // 462：此处必须用 core.flags —— isSatisfied 里的局部 flags 在 unlockEvent 作用域不存在，
    // 曾导致「flags is not defined」让剧情结尾按钮与 X 关闭都失败、角色永不入队。
    else if (id === "ivandi" && core.flags.ivandiUnlockPending && character(core, "ivandi")
      && (core.flags.preshiUnlockSeen || unlocked(core, "preshi"))) { setFlag("ivandiUnlockSeen"); clearFlag("ivandiUnlockPending"); unlock("ivandi"); }
    // 639 正式开放：剧情完成写标记并调 lockOnOpen 暂时锁定普雷希；
    // lockOnOpen 内仍以 mission.devLocked 为守卫，594 回锁期休眠语义不变。
    else if (id === "demon_castle" && core.flags.demonCastleUnlockPending) { setFlag("demonCastleUnlockSeen"); setFlag("demonCastleUnlocked"); clearFlag("demonCastleUnlockPending"); window.DemonCastlePreshiLock?.lockOnOpen?.(core); }
    // 677 达尔格力斯 + 虚龙剑共用事件：王子直接入队，虚龙剑开 160 兑换。
    else if (id === "dargalis_caravan" && core.flags.dargalisCaravanUnlockPending
      && window.UnlockEventView?.defeated?.(core, "four_general_guy")
      && character(core, "dargalis")) {
      setFlag("dargalisCaravanUnlockSeen"); setFlag("virtualDragonSwordNurseryUnlocked");
      clearFlag("dargalisCaravanUnlockPending"); unlock("dargalis");
    }
    // 686 埃米尔：首次击败魔后艾恩后剧情完成，只开放孕育殿堂 100 精华兑换。
    else if (id === "emil_awakening" && core.flags.emilUnlockPending
      && core.defeatedElites?.includes("demon_queen_ein") && character(core, "emil")) {
      setFlag("emilUnlockSeen"); setFlag("emilNurseryUnlocked");
      clearFlag("emilUnlockPending");
    }
    // 677 切尔西：首次击败破灭者贝丝妲后剧情完成直接入队。
    else if (id === "chelsea_arrival" && core.flags.chelseaUnlockPending
      && core.defeatedElites?.includes("breaker_besta") && character(core, "chelsea")) {
      setFlag("chelseaUnlockSeen"); clearFlag("chelseaUnlockPending"); unlock("chelsea");
    }
    else if (!knownEvents.has(id)) throw new Error("未知本地剧情解锁");
    const satisfied = isSatisfied(core, args);
    if (satisfied && window.UnlockEventProgress.complete(core, id)) changed = true;
    if (changed) return outcomes.changed;
    return alreadySatisfied || satisfied ? outcomes.accepted : outcomes.rejected;
  }
  return { unlockEvent, isSatisfied };
})();
