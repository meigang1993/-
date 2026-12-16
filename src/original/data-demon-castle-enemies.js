// 魔国首都布兰迪克：魔王城 · 普通怪物表（488，2026-12-15 用户稿）
// 数值为「普通级基础值」，五档难度仍走 GameData.scaleEnemyStats 统一缩放。
// drawPerTurn / initialDraw 存加成值 N（引擎按 2+N / 4+N 结算），与研究所同口径；
// 用户稿「每回合摸牌数基础2+N，初始摸牌数基础4+N」即实摸 2+N / 4+N。
// 用户稿旧称「杀意上限」按全库统一文案写作「淫气上限」(bloodlust)。
// 🔵 触发技按 399 描述契约补「非锁定技，」前缀；⚔️ 主动技不带标签前缀。
// 立绘取自 482/487 素材合集包，按 ASCII 命名原样接入 publish/assets/demon-castle-enemies/。
// 精英与 BOSS 尚未设计，dungeon-enemies.js 的精英/BOSS 分支仍沿用机械工厂临时池。
window.GameDataDemonCastleEnemies = [
  { id: "demon_queen_thrall", name: "魔后的精奴", type: "normal", role: "弃牌补淫气", gender: "male", face: "奴", art: "./assets/demon-castle-enemies/thrall.10eb604d.webp", hp: 400, attack: 62, magic: 45, speed: 60, bloodlust: 1, handLimit: 5, drawPerTurn: 3, initialDraw: 2, evaluation: "为同阵营角色补回淫气的辅助型普通怪，女性存活时不照顾男性消耗者。", skills: [{ name: "精华喷射", type: "trigger", icon: "🔵", text: "非锁定技，当我方其他角色消耗杀意后，你可以弃置一张牌，使该角色恢复1点杀意。" }], ai: "demon_queen_thrall", aiLogic: "女性角色存活时不会对男性发动此技能。" },
  { id: "elf_ninja", name: "精灵忍者", type: "normal", role: "弃牌防伤", gender: "female", face: "忍", art: "./assets/demon-castle-enemies/elf-ninja.3340bfcb.webp", hp: 340, attack: 52, magic: 63, speed: 70, bloodlust: 2, handLimit: 3, drawPerTurn: 2, initialDraw: 1, evaluation: "弃牌防止实体牌或虚拟牌伤害的高速忍者，手牌耗尽前极难被一击打倒。", skills: [{ name: "替身术", type: "trigger", icon: "🔵", text: "非锁定技，当你即将受到实体牌或虚拟牌伤害时，你可以弃置一张牌防止此伤害。" }], ai: "elf_ninja", aiLogic: "受到实体牌或虚拟牌伤害且手牌充足时自动弃置一张牌防止此伤害。" },
  { id: "dragon_swordsman", name: "龙人剑士", type: "normal", role: "同色不可响应", gender: "female", face: "剑", art: "./assets/demon-castle-enemies/dragon-swordsman.909a1acc.webp", hp: 440, attack: 65, magic: 52, speed: 55, bloodlust: 1, handLimit: 4, drawPerTurn: 1, initialDraw: 1, evaluation: "展示一张牌后本回合同色牌不可响应的剑术型普通怪，输出集中且难以闪避。", skills: [{ name: "剑心", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以展示一张牌。本回合你使用与展示牌颜色相同的牌时，不可响应。", card: { name: "剑心", type: "skill", demonCastleSwordHeart: true, targetless: true, noIntentCost: true, icon: "⚔️" } }], ai: "dragon_swordsman", aiLogic: "使用展示后同颜色手牌。" },
  { id: "succubus_nurse", name: "魅魔护士", type: "normal", role: "弃杀治疗", gender: "female", face: "护", art: "./assets/demon-castle-enemies/succubus-nurse.7921802a.webp", hp: 310, attack: 47, magic: 60, speed: 50, bloodlust: 1, handLimit: 3, drawPerTurn: 2, initialDraw: 2, evaluation: "弃置实体【杀】牌按自身魔力值治疗我方，弃群体【杀】牌时改为全体恢复的后勤单位。", skills: [{ name: "打针", type: "active", icon: "⚔️", text: "出牌阶段限一次，你可以指定我方一名角色，弃置一张实体【杀】牌，使该角色恢复等同于你魔力值的生命值。若弃置的是群体【杀】牌，改为我方全体角色恢复。", card: { name: "打针", type: "skill", demonCastleInjection: true, allyTarget: true, noIntentCost: true, icon: "⚔️" } }], ai: "succubus_nurse", aiLogic: "对不满血的任意一名我方角色发动。" },
];
