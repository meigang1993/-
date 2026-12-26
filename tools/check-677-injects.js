// 677 护栏 REVERT 注入：每项模拟一处登记/挂点缺失，精准打红对应断言。
const expected = {
  noCharData: ["A1"], noSkin: ["A2"], noLines: ["A3"],
  noFourRegistrations: ["A4"], noUnlockCond: ["A5"],
  noSkillModule: ["A6"], noEngineHooks: ["A7"], noButler: ["A8"],
};
module.exports = {
  expected,
  noCharData: F => { F.chars = F.chars.replace("GameDataDargalis?.characters", "GameDataMissing?.characters"); },
  noSkin: F => { F.skins = F.skins.replace("dargalis_level_10_special", "dargalis_removed"); },
  noLines: F => { F.lines = F.lines.replaceAll("BattleLineData.skillLines", "BattleLineData.none"); },
  noFourRegistrations: F => { F.binds = F.binds.replace("data-dargalis-caravan-unlock-complete", "data-removed"); },
  noUnlockCond: F => { F.dargalis = F.dargalis.replace('DEFEAT_TARGET: "four_general_guy"', 'DEFEAT_TARGET: "removed_target"'); },
  noSkillModule: F => { F.dSkills = F.dSkills.replace("window.DargalisSkills", "window.DargalisSkillsRemoved"); },
  noEngineHooks: F => { F.battleHooks = F.battleHooks.replace("DargalisSkills?.endTurn", "DargalisSkills?.removed"); },
  noButler: F => { F.butler = F.butler.replace("当前 41", "当前 38"); },
};
