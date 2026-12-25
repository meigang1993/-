// 458 护栏 REVERT 注入表（独立成文件以守 189 行硬约束）。
module.exports = {
  noAssembly: { "src/original/data-characters.js": [
    ["...(window.GameDataIvandi?.characters || []),", "...(window.GameDataIvandiX?.characters || []),"]] },
  noStats: { "src/original/data-ivandi.js": [
    ["maxHp: 63, bloodlust: 2,", "maxHp: 64, bloodlust: 2,"]] },
  noGrowthRow: { "src/original/character-progression.js": [
    ["    ivandi: { maxHp: 280", "    ivandiX: { maxHp: 280"]] },
  noSkillCard: { "src/original/data-ivandi.js": [
    ["ivandiDuel: true", "ivandiDuelX: true"]] },
  noOnceFlag: { "src/original/skill-once-per-turn.js": [
    ["    [\"ivandiDuel\", \"usedIvandiDuel\"],", "    [\"ivandiDuelX\", \"usedIvandiDuel\"],"]] },
  noTargetEnemy: { "src/original/battle-combat-targeting.js": [
    ["(card.fusedGirlSwoop || card.ivandiDuel) && target.side !== \"enemy\"", "card.fusedGirlSwoop && target.side !== \"enemy\""]] },
  noPlayability: { "src/original/battle-card-playability.js": [
    ["if (card.ivandiDuel && window.IvandiCommon && !window.IvandiCommon.canDuel(actor)) return true;", "if (false) return true;"]] },
  noCardEffect: { "src/original/battle-combat-card-effects.js": [
    ["if (card.ivandiDuel) {", "if (card.ivandiDuelX) {"]] },
  noVirtualUse: { "src/original/ivandi-duel.js": [
    ["const useCard = window.BattleSystem?.useCard;", "const useCard = window.BattleCombat?.useCard;"]] },
  noUsedFlag: { "src/original/ivandi-duel.js": [
    ["actor.usedIvandiDuel = true;", "void 0;"]] },
  noDamageHook: { "src/original/battle-damage-triggers.js": [
    ["window.IvandiSkills?.afterDamage?.(state, cardUser || actor, target, card, hpLoss, blockLoss);", "void 0;"]] },
  noUnlockIds: { "src/original/unlock-event-progress.js": [
    ["    \"ivandi\",  // 458", "    \"ivandiX\",  // 458"]] },
  noEventLines: { "src/original/ivandi-unlock-events.js": [
    ["切尔西公主让我来的，因为她不放心。", "切尔西公主让我来的。"]] },
  noButler38: { "src/original/butler-manual-progress.js": [
    ["（当前 38）", "（当前 37）"]] },
  noBudget50: { "tools/check-asset-budget.js": [
    ["publishAssetsTotal: 50 * 1024 * 1024,", "publishAssetsTotal: 44 * 1024 * 1024,"]] },
  // 461 起公告里有两处【458 伊万迪】（12月11日 新条目 + 12月7日 历史条目）：
  // 注入引擎逐条 replace 只动第一处，需两条才能同时打红 A8。
  noNotice458: { "src/original/update-notice-recent.js": [
    ["【458 伊万迪】", "【458X 伊万迪】"],
    ["【458 伊万迪】", "【458X 伊万迪】"]] },
  noModuleDep: { "tools/check-test-module-deps.js": [
    ["{ dep: \"ivandi-duel.js\",", "{ dep: \"ivandi-duelX.js\","]] },
  noCatalog: { "tools/qa-test-catalog.js": [
    ["  \"check-458-ivandi.js\",\n", ""]] },
  noLiveCases: { "tools/test-458-ivandi-live.js": [
    ["check(\"A1 伊万迪入表", "check(\"A1X 伊万迪入表"]] },
  noResetHook: { "src/original/battle-damage-triggers.js": [
    ["window.IvandiSkills?.resetDuelOnDamage?.(state, cardUser || actor, target, card, hpLoss, blockLoss);", "void 0;"]] },
  noResetFlag: { "src/original/ivandi-duel.js": [
    ["    unit.usedIvandiDuel = false;", "    void 0;"]] },
  noResetOwned: { "src/original/ivandi-duel.js": [
    ["card?.ivandiDuelVirtual ||", "card?.duelVirtual ||"]] },
  noResetFoe: { "src/original/ivandi-duel.js": [
    ["if (!target || target.side === unit.side) return false;", "if (false) return false;"]] },
  noResetIdempotent: { "src/original/ivandi-duel.js": [
    ["if (!unit.usedIvandiDuel) return false;", "if (false) return false;"]] },
  // 666：A9 改为「手牌数为全场最多」门槛，注入成绕过门槛即打红。
  noNoDiscard: { "src/original/ivandi-common.js": [
    ["return duelHand(unit).length >= Math.max(...others.map(item => duelHand(item).length));",
      "return true;"]] },
  noNewText: { "src/original/data-ivandi.js": [
    ["若你以此技能对敌方角色造成伤害（包含拼杀获胜造成的伤害），重置此技能的使用次数。", "若你以此技能对敌方角色造成伤害。"]] },
  noResetModule: { "src/original/ivandi-skills.js": [  // 依赖链: ivandi-common.js / ivandi-duel.js / ivandi-growth.js
    ['IvandiDuel: ["resolveDuel", "resetOnDamage"]', 'IvandiDuel: ["resolveDuel"]']] },
  noDrawBack: { "src/original/ivandi-duel.js": [
    ["const drawnA = actor.hp > 0 ? (draw?.(actor, 1, b) ?? []) : [];", "const drawnA = [];"]] },
  noDrawText: { "src/original/data-ivandi.js": [
    ["此虚拟牌结算完毕后，你与目标角色各摸一张牌。", "此虚拟牌结算完毕。"]] },
  noRate20: { "src/original/data-ivandi.js": [
    ["GROWTH_RATE: 0.2", "GROWTH_RATE: 0.3"]] },
  noGrowthText20: { "src/original/data-ivandi.js": [
    ["本场战斗你的攻击力基础值+20%（可叠加）", "本场战斗你的攻击力基础值+30%（可叠加）"]] },
  noFloorGuard: { "src/original/ivandi-growth.js": [
    ["Math.max(before + 1, Math.floor(before * (1 + rate)))", "Math.floor(before * (1 + rate))"]] },
  noSecondLine: { "src/original/data-ivandi.js": [
    ['"文武双全": "不要小看我，好歹我是始祖莉莉丝之女，巴比伦大魅魔。",', '"文武双全X": "不要小看我，好歹我是始祖莉莉丝之女，巴比伦大魅魔。",']] },
  noGrowthLine: { "src/original/ivandi-growth.js": [
    ['c.line(state, unit, "文武双全");', 'void 0;']] },
  noLineFallback: { "src/original/battle-line-data.js": [
    ['"文武双全": "不要小看我，好歹我是始祖莉莉丝之女，巴比伦大魅魔。",', '"文武双全X": "不要小看我，好歹我是始祖莉莉丝之女，巴比伦大魅魔。",']] },
  noDamageStatKey: { "src/original/ivandi-growth.js": [
    ["c.growthStatKey?.(unit, card)", '(window.BattleDamageAttributes?.attackType?.(card) === "magic" ? "magic" : "attack")']] },
  noDuelHand: { "src/original/ivandi-common.js": [
    ["const cards = duelHand(unit);", "const cards = visibleHand(unit);"]] },
  noDeathCheckA: { "src/original/ivandi-duel.js": [
    ["const drawnA = actor.hp > 0 ? (draw?.(actor, 1, b) ?? []) : [];", "const drawnA = draw?.(actor, 1, b) ?? [];"]] },
  noDeathCheckT: { "src/original/ivandi-duel.js": [
    ["const drawnT = target.hp > 0 ? (draw?.(target, 1, b) ?? []) : [];", "const drawnT = draw?.(target, 1, b) ?? [];"]] },
  noDrawFeedback: { "src/original/ivandi-duel.js": [
    ["F?.action?.(u, 1, cards)", '`摸${Array.isArray(cards) ? cards.length : 0}张牌`']] },
  noUseCardRollback: { "src/original/ivandi-duel.js": [
    ["if (ok === false || b.locked) {", "if (false) {"]] },
  noVirtualRollback: { "src/original/ivandi-duel.js": [
    ["文武决斗未发动", "虚拟牌生成失败"]] },
  noResetTimestop: { "src/original/ivandi-duel.js": [
    ["c.stopped(unit)) return false;", "false) return false;"]] },
  noOwnerStopGuard: { "src/original/battle-damage-triggers.js": [
    ["    window.IvandiSkills?.afterDamage?.(state, cardUser || actor, target, card, hpLoss, blockLoss);",
     "    if (!tsStopped(cardUser || actor))\n    window.IvandiSkills?.afterDamage?.(state, cardUser || actor, target, card, hpLoss, blockLoss);"]] },
  noGrowthVictimSide: { "src/original/ivandi-growth.js": [
    ["target.side === unit.side", "false"]] },
  noGrowthSourceGuard: { "src/original/ivandi-growth.js": [
    ["actor.uid !== unit.uid", "false"]] },
  noLockedGuard: { "src/original/ivandi-duel.js": [
    ["if (b.locked) return false;", "if (false) return false;"]] },
  noFailCaption: { "src/original/ivandi-duel.js": [
    ["window.BattleLines?.clearSkillCaption?.(state, actor, \"文武决斗\");", "void 0;"]] },
  noGrowthStatKey: { "src/original/ivandi-common.js": [
    ["  const growthStatKey = (unit, card) => {", "  const growthStatKey = (unit, card) => window.CardUtils?.damageStatKey?.(unit, card);\n  const _unusedGrowthStatKey = (unit, card) => {"]] },
  noVirtualMagicGuard: { "src/original/ivandi-common.js": [
    ["card.magicDuel", "false"]] },
  noDrawSignalGained: { "src/original/ivandi-duel.js": [
    ["        - (Number(sig?.redirected) || 0));", "        - 0);"]] },
  noOnceReason: { "src/original/ui-common-skill-model.js": [
    ['        ? "本出牌阶段已发动；以此技能对敌方造成伤害后重置使用次数"',
     '        ? "次数、手牌、淫气或目标条件不足"']] },
  noVirtualMagicNarrow: { "src/original/ivandi-common.js": [
    ['|| card.demonInvasion)) return "magic";',
     '|| card.demonInvasion || card.attackType === "magic")) return "magic";']] },
  noEnemySideGuard: { "src/original/ivandi-duel.js": [
    ['target.side !== "enemy" || target.hp <= 0',
     'target.side === actor.side || target.hp <= 0']] },
  noVirtualScaleKey: { "src/original/card-utils.js": [
    ['if (card?.virtual) return virtualStatKey(card);',
     'if (card?.virtual) return "attack";']] },
  noOriginalStatKey: { "src/original/card-utils.js": [
    ["const originalStatKey = card => {",
     "const originalStatKey = () => null;\n  const _unusedOriginalStatKey = card => {"]] },
  noVirtualFallback: { "src/original/card-utils.js": [
    ['|| (card.type === "slash" || isKillCard(card) ? "attack" : "magic");',
     '|| "attack";']] },
};
