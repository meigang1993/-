// 479 设计稿护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 只注入合规改写后的文案与参数；原稿表述不进入任何仓库文件。
const expected = {
  noCompliantLine4: ["B1", "B2"],
  noCompliantLine5: ["B1", "B2"],
  noLines18: ["A1"],
  noLevel30: ["A2"],
  noGrowth40: ["A2"],
  noExp6: ["A2"],
  noGold230: ["A2"],
  noUnlockAdventure: ["A3"],
  noEntryLocked: ["C1"],
  noTempPool: ["C2"],
  noPreshiFlow: ["C3"],
  noRuntimeAbsent: ["C4"],
  noAgents: ["D1"],
  noDiary: ["D1"],
  noEnglish: ["D1"],
  noSkeleton: ["D2"],
};
const injects = {
  noCompliantLine4: f => { f.design = f.design.replace(
    "4. 罗卡尔：好吧，妈妈我知道了。等事情结束，我想好好陪您吃顿饭。",
    "4. 罗卡尔：好吧，妈妈我知道了。"); },
  noCompliantLine5: f => { f.design = f.design.replace(
    "5. 贝丝妲：好，宝贝。打完这一仗，妈妈哪儿都不去，就在家等你。",
    "5. 贝丝妲：好的，宝贝。"); },
  noLines18: f => { f.design = f.design.replace("| 层数 | 18 层 |", "| 层数 | 14 层 |"); },
  noLevel30: f => { f.skeleton = f.skeleton.replace("| 等级上限 | 30 级 |", "| 等级上限 | 25 级 |"); },
  noGrowth40: f => { f.skeleton = f.skeleton.replace("| 属性成长 | 增加 40% |", "| 属性成长 | 提高 30% |"); },
  noExp6: f => { f.skeleton = f.skeleton.replace("| 战斗胜利经验 | 6 倍 |", "| 战斗胜利经验 | 5 倍 |"); },
  noGold230: f => { f.design = f.design.replace("`goldMultiplier: 230`", "`goldMultiplier: 200`"); },
  noUnlockAdventure: f => { f.design = f.design.replace(
    "首次通关**天日国鹰7研究所·冒险级**后", "首次通关**天日国鹰7研究所·勇士级**后"); },
  noEntryLocked: f => { f.design = f.design.replace(
    "**副本入口暂时锁定不开放，因为没有设计怪物。**", "**副本入口已正式开放。**"); },
  noTempPool: f => { f.skeleton = f.skeleton.replace(
    "以**魔国机械工厂临时怪物池**占位", "以**自有怪物池**占位"); },
  noPreshiFlow: f => { f.design = f.design.replace(
    "首次通关魔王城后**自动重新解锁**", "首次通关魔王城后**不重新解锁**"); },
  noRuntimeAbsent: f => { f.future = f.future.replace('requiresFlag: "demonCastleUnlocked"', "devLocked: true,"); },
  noAgents: f => { f.agents = f.agents.replace("- **479 魔王城设计稿", "- **479X 魔王城设计稿"); },
  noDiary: f => { f.diary = f.diary.replace("## §479 魔王城设计稿", "## §479X 魔王城设计稿"); },
  noEnglish: f => { f.settings = f.settings.replace(
    "479 demon castle design draft (canonical)", "479X demon castle design draft"); },
  noSkeleton: f => { f.skeleton = f.skeleton.replace(
    "| 能力 | 复用位置 |", "| 能力 | 位置 |"); },
};
module.exports = injects;
module.exports.expected = expected;
