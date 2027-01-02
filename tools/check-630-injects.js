// 630 护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件（618 全局替换纪律）。
const expected = {
noHurtExport: ["A1", "A2"],
noAiUse: ["A1"], oldInline: ["A1"],
noDataText: ["A1"], noRelicText: ["A1"], noChainComment: ["A1"],
noShield: ["A1", "A4"], no629Chain: ["A4"],
noCleanUse: ["A1", "A2"], noTeamSide: ["A2"],
};
const injects = {
  noHurtExport: f => { f.skills = f.skills
    .split("milkPair, hasHurtAlly, canReviveWithElixir };")
    .join("milkPair, canReviveWithElixir };"); },
  noAiUse: f => { f.ai = f.ai
    .split("S()?.hasHurtAlly?.(s, actor)").join("true"); },
  oldInline: f => { f.ai = f.ai
    .split("&& S()?.hasHurtAlly?.(s, actor))")
    .join("&& (s.battle?.enemies || []).some(u => u.hp > 0 && u.hp < (u.maxHp || u.stats?.maxHp || 0)))"); },
  noDataText: f => { f.data = f.data
    .split("只有我方任意角色不满血才弃两张同花色牌为全队恢复")
    .join("优先弃两张同花色牌为全队恢复"); },
  noRelicText: f => { f.relics = f.relics
    .split('"只有我方任意角色不满血时才弃两张同花色牌为全队恢复。"')
    .join('"弃两张同花色牌为全队恢复，有不满血队友时优先发动。"'); },
  noChainComment: f => { f.battleAI = f.battleAI
    .split("630：母乳全权归专属 AI").join("母乳全权归专属 AI"); },
  noShield: f => { f.battleAI = f.battleAI
    .split("&& !mavicaMilk(relicSkill) && !window.DemonCastleKasimCommon?.activeSkill?.(actor, relicSkill?.card)")
    .join(")"); },
  no629Chain: f => { f.g629 = f.g629.split("629 再次复查玛薇卡护栏").join("629X 再次复查护栏"); },
  noCleanUse: f => { f.skills = f.skills
    .split("h.hp(u) > 0 && h.hp(u) < h.maxHp(u)")
    .join("u.hp > 0 && u.hp < (u.maxHp || u.stats?.maxHp || 0)"); },
  noTeamSide: f => { f.skills = f.skills
    .split("const team = actor.side === \"enemy\" ? b.enemies : b.allies;")
    .join("const team = b.allies;"); },
};
module.exports = injects;
module.exports.expected = expected;
