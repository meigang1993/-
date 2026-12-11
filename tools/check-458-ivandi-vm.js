// 458 护栏 vm 夹具：真实执行共享判据与成长模块（独立成文件守 189 行）。
const fs=require("fs"),path=require("path"),vm=require("vm");
const ROOT=path.resolve(__dirname,"..");
const DATA="src/original/data-ivandi.js";
module.exports = {
  duelMatrix(src) {
    return (() => {
      const box = { console };
      box.window = box;
      vm.runInNewContext(src(DATA), box);
      vm.runInNewContext(src("src/original/ivandi-common.js"), box);
      const hand = suits => suits.map((suit, i) => ({ suit, name: "牌" + i }));
      const p = (unit, suits) => box.IvandiCommon.duelPreview({ hand: hand(suits), hp: 50 });
      return {
        redWins: p(null, ["♥", "♥", "♠"]), blackWins: p(null, ["♣", "♠", "♦"]),
        equal: p(null, ["♥", "♠"]), empty: p(null, []),
        noSuit: p(null, [undefined, "♥"]), canDuel: box.IvandiCommon.canDuel,
      };
    })();
  },
  growthMatrix(src) {
    return (() => {
      const box = { console, logs: [] };
      box.window = box;
      vm.runInNewContext(src(DATA), box);
      vm.runInNewContext(src("src/original/ivandi-common.js"), box);
      vm.runInNewContext(src("src/original/ivandi-growth.js"), box);
      box.MieryulaTimeStop = { isSkillDisabled: () => false };
      box.BattleLog = { add: (_s, t) => box.logs.push(t) };
      box.CardUtils = { isEntityOrVirtualCard: c => c && c.type !== "skill" };
      box.BattleDamageAttributes = { attackType: () => "physical" };
      const unit = { ref: "ivandi", uid: "u1", hp: 50, skills: [{ name: "文武双全" }],
        stats: { attack: 4, magic: 4 } };
      const state = { battle: { allies: [unit], enemies: [] } };
      const call = (card, hpLoss, blockLoss, key) => box.IvandiGrowth.afterDamage(
        state, unit, { uid: "e1" }, card, hpLoss, blockLoss, key);
      call({ name: "杀", type: "slash", _ivandiStatKey: "attack" }, 5, 0);
      call({ name: "杀", type: "slash", _ivandiStatKey: "attack" }, 5, 0);
      call({ name: "魔法对决", type: "tactic", _ivandiStatKey: "magic",
        _ivandiOwnerUid: "u1" }, 0, 7);
      const before = { attack: unit.stats.attack, magic: unit.stats.magic };
      call({ name: "DOT", type: "skill" }, 5, 0);
      box.MieryulaTimeStop.isSkillDisabled = () => true;
      call({ name: "杀", type: "slash" }, 5, 0);
      return { unit, before, logs: box.logs.length };
    })();
  },
};
