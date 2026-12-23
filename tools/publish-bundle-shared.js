"use strict";

// 允许同一份源文件被打进多个 bundle 的显式白名单。
//
// 背景：登记表 skill-once-per-turn.js 原先只存在于 battle-rules，而 battle-skills
// 里的敌方技能守卫也要用它——属于跨包依赖。构建期用的是串行加载，当前顺序能保证
// 先定义后消费，但只要有人调整 bundle 顺序或新增消费方，就会变成
//「取不到全局 → 抛错 → 整场战斗出牌判定崩溃」的隐性雷。
//
// 因此把它同时打进两个包：每个包内自给自足，不再依赖另一个包的加载顺序。
// 共享文件必须满足：
//   1) 零依赖、纯声明式，重复执行幂等（后加载的覆盖先加载的，内容相同）；
//   2) 在每个引用它的 bundle 中排在所有消费方之前（顺序即装配依赖）。
const SHARED_SOURCES = [
  // 642 二轮：战斗侧共用 helper 消重；battle-rules 与 battle-skills 各自装配一份，
  // 纯声明式、重复执行幂等，由下方 consumers 保证排在所有消费方之前。
  {
    file: "battle-common-helpers.js",
    consumers: [
      "abe-mike-skills.js", "bondi-skills.js", "ruins-grunt-skills.js",
      "bakar-core-skills.js", "catherine-absorb-skills.js",
      "battle-card-active-relics-core.js", "witherer-relic-skills.js",
      "demon-castle-kasim-common.js", "demon-castle-mavica-card-effects.js",
      "flora-skills.js", "flora-speed-assault.js",
      "mieryula-skills.js", "wendy-skills.js",
      "roman-rage.js", "roman-skills.js",
      "ruins-witherer-hundred-eyes.js", "tenri-ghoul-core.js",
      "tenri-jamin-combat.js", "tenri-jamin-core.js",
    ],
  },
  // 统一 HP 数值清洁：恢复/扣血/飘字的消费方横跨 startup、battle-rules、
  // battle-skills、battle-presentation。纯声明式、重复执行幂等，运行时才调用。
  {
    file: "hp-value.js",
    consumers: [
      "battle-card-specials.js", "battle-damage-hit.js", "battle-damage-utils.js",
      "battle-status-card-triggers.js", "battle-combat-card-effects.js",
      "hoshino-kaiichi-skills.js", "nonoka-loki-skills.js",
      "enemy-status-effects.js", "enemy-damage-hooks.js", "enemy-skills.js",
      "bakar-fire-skills.js", "elrana-healing-skills.js", "hitwell-skills.js",
      "underwater-train-bite-skills.js", "witherer-relic-skills.js",
      "ruins-dragon-deathwave.js", "ruins-elite-skills.js", "ruins-grunt-rps.js",
      "ruins-witherer-skills.js", "battle-float-numbers.js",
    ],
  },
  {
    file: "skill-once-per-turn.js",
    consumers: ["battle-card-playability.js", "ruins-enemy-skills.js"],
  },
  // 时停标记表与登记表同理：battle-rules 的置灰判据读它，battle-skills 的技能逻辑写它。
  // 消费方补录：伊迪斯【无限暗刃】(beforeHeal) 与机械牛王【防御系统】(absorbDefense)
  // 都是在「被标记者自己的回合之外」触发的技能，跳过回合挡不住，必须显式守卫。
  {
    file: "mieryula-time-stop.js",
    consumers: [
      "battle-card-playability.js",
      "mieryula-skills.js",
      "edis-skills.js",
      "machine-factory-skills.js",
    ],
  },
  // 米尔尤拉【无谋霸姬】战术牌免疫：消费方横跨出牌判定、战术牌结算与伤害结算
  // （battle-card-playability / battle-card-tactics / battle-damage-lifecycle /
  //  battle-damage-resolution）。mieryula-skills.js 只是转发它，因此它必须排在
  //  skills 之前，否则转发时会因取不到全局而抛错。
  {
    file: "mieryula-tactic-immunity.js",
    consumers: ["mieryula-skills.js", "battle-card-playability.js"],
  },
  // 米尔尤拉技能模块：battle-rules 的置灰判据（无谋霸姬封锁战术牌）读它，
  // 本文件只在顶层定义、不在加载期调用依赖，因此同样适合打进两个包。
  {
    file: "mieryula-skills.js",
    consumers: ["battle-card-playability.js"],
  },
];

// 只在单个 bundle 内存在、但同样「缺文件即抛错」的拆出模块。
// 它们不需要打进多个包，因此不进 SHARED_SOURCES，但仍要参与顺序校验和夹具护栏
// ——否则一旦有人调整清单顺序，或某个 node 夹具只加载消费方，就会直接炸。
const ORDER_DEPENDENCIES = [
  // 642 二轮克隆消重拆出的 4 个单包共用模块。
  { file: "battle-play-phase-hooks.js", consumers: ["battle-share-flow.js", "battle-turn-input.js"] },
  { file: "ledger-hash.js", consumers: ["bounty-ledger.js", "receipt-ledger.js"] },
  { file: "tenri-content-registry.js", consumers: [
    "data-tenri-eva-content.js", "data-tenri-jamin-content.js", "data-tenri-pakiki-content.js"] },
  { file: "unlock-event-view.js", consumers: [
    "new-character-unlock-events.js", "recruit-unlock-events.js"] },  {
    file: "ui-selection-tip.js",
    consumers: ["ui-hand-view.js"],
  },
  // 卡露娜【记忆泡泡】的区域模块：技能模块在运行时委托它取容量、牌堆与渲染，
  // 必须排在其消费方之前，否则会出现「区域不渲染 / 存入时取不到容量」。
  {
    file: "abe-karuna-bubble-zone.js",
    consumers: ["abe-karuna-bubble-skills.js"],
  },
  // 2026-11-08 行收紧所拆出的 4 个子模块：同样「缺文件即抛错」，
  // 必须参与顺序校验，且任何 node 夹具手工加载消费方时都要顺带加载。
  {
    file: "battle-playability-registries.js",
    consumers: ["battle-card-playability.js"],
  },
  {
    file: "battle-white-lolita.js",
    consumers: ["battle-damage-resolution.js"],
  },
  {
    file: "battle-combat-trail.js",
    consumers: ["battle-combat.js"],
  },
  {
    file: "battle-krow-repeat-resume.js",
    consumers: ["battle-combat.js"],
  },
  // 重做饰品的两个独立技能文件（同一 bundle 内须早于全部消费方）。
  {
    file: "gaianis-amulet-skills.js",
    consumers: [
      "battle-status-card-storage.js",
      "battle-status-card-triggers.js",
      "battle-combat-card-effects.js",
    ],
  },
  {
    file: "holy-eagle-sword-skills.js",
    consumers: ["battle-combat-attack-values.js"],
  },
  // 淫气改造合并效果执行块：noa-charm-skills.limitOf 运行时经它取动态上限，
  // 与拆分模块同属显式装配依赖，必须先于 noa-charm-skills.js 加载。
  {
    file: "noa-side-effect-skills.js",
    consumers: ["noa-charm-skills.js"],
  },
  // 2026-11-11 预防性拆出的 3 个子模块：装配点显式抛错，必须早于消费方。
  {
    file: "noa-charm-discard.js",
    consumers: ["noa-charm-skills.js"],
  },
  {
    file: "gerlot-revenge-skills.js",
    consumers: ["bertis-gerlot-skills.js"],
  },
  {
    file: "update-notice-rules.js",
    consumers: ["update-notice.js"],
  },
  // 2026-11-17 行数收紧（>180）所拆出的 7 个子模块：装配点显式抛错，
  // 必须排在各消费方之前，且 node 夹具手工加载消费方时都要顺带加载。
  {
    file: "catherine-absorb-skills.js",
    consumers: ["catherine-skills.js"],
  },
  {
    file: "battle-combat-defeat.js",
    consumers: ["battle-combat.js"],
  },
  {
    file: "ui-battle-units-status.js",
    consumers: ["ui-battle-units.js"],
  },
  {
    file: "ui-hand-controls.js",
    consumers: ["ui-hand-view.js"],
  },
  {
    file: "maria-honor-blessing.js",
    consumers: ["artina-maria-skills.js"],
  },
  {
    file: "ruins-witherer-virtual-kill.js",
    consumers: ["ruins-witherer-skills.js"],
  },
  {
    file: "ruins-witherer-hundred-eyes.js",
    consumers: ["ruins-witherer-skills.js"],
  },
  {
    file: "store-merged-skills-repair.js",
    consumers: ["store-repairs.js"],
  },
];

const sharedFileNames = SHARED_SOURCES.map(entry => entry.file);

// 校验共享文件在单个 bundle 内的位置：必须早于该 bundle 内的任一消费方。
function sharedOrderFailures(bundles) {
  const failures = [];
  for (const [name, files] of Object.entries(bundles)) {
    if (!Array.isArray(files)) continue;
    for (const { file, consumers } of [...SHARED_SOURCES, ...ORDER_DEPENDENCIES]) {
      const at = files.indexOf(file);
      if (at < 0) continue;
      for (const consumer of consumers) {
        const consumerAt = files.indexOf(consumer);
        if (consumerAt >= 0 && consumerAt < at) {
          failures.push(
            `shared source ${file} must precede consumer ${consumer} in bundle ${name}`
          );
        }
      }
    }
  }
  return failures;
}

module.exports = {
  SHARED_SOURCES,
  ORDER_DEPENDENCIES,
  sharedFileNames,
  sharedOrderFailures,
};
