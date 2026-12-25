// 666 文武决斗四次重做稿 · REVERT 注入表（只改内存文本，对应断言必须精准打红）
const INJECTS = {
  // 绕过「手牌数为全场最多」门槛
  noTopGuard: { "src/original/ivandi-common.js": [
    ["return duelHand(unit).length >= Math.max(...others.map(item => duelHand(item).length));",
      "return true;"]] },
  // 判据丢掉显式 battle，退回全局 state（跨 battle 串判复现）
  noBattleArg: { "src/original/ivandi-common.js": [
    ["const top = duelTopHand(unit, battle);", "const top = duelTopHand(unit);"]] },
  // 数据表改回旧稿措辞
  noSkillText: { "src/original/data-ivandi.js": [
    ["若你手牌数是全场最多，你可以视为对一名敌方角色使用一张虚拟牌。",
      "你可以弃置所有手牌，视为对一名敌方角色使用一张虚拟牌。"]] },
  // 摸牌战报退回「结算完毕」无摸牌口径
  noDrawAfter: { "src/original/ivandi-duel.js": [
    ["文武决斗结算完毕，双方各摸一张", "文武决斗结算完毕"]] },
  // 重置次数幂等守卫被削
  noReset: { "src/original/ivandi-duel.js": [
    ["if (!unit.usedIvandiDuel) return false;", "if (false) return false;"]] },
  // 制作名单漏写反馈QQ群
  noQQ: { "src/original/app-render-overlays.js": [
    ["反馈QQ群：", "反馈群："]] },
  // 采样音效挂载被删
  noSfx: { "src/original/battle-audio.js": [
    ["hpHit: \"./assets/sounds/hp-hit.mp3\"", "hpHit: \"\""]] },
  // 667：原牌属性真相源丢掉 speed 键（复现 458 实机 A31 历史偏差）
  noSpeedKey: { "src/original/card-utils.js": [
    ['return s === "magic" || s === "attack" || s === "speed" ? s : null;',
      'return s === "magic" || s === "attack" ? s : null;']] },
};
const EXPECTED = {
  noTopGuard: ["A2", "A3"], noBattleArg: ["A2", "A3"],
  noSkillText: ["A1"], noDrawAfter: ["A4"], noReset: ["A5"],
  noQQ: ["A6"], noSfx: ["A7"], noSpeedKey: ["A8"],
};
module.exports = { INJECTS, EXPECTED };
