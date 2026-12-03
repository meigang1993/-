window.BattleStatusCardRegistry = (() => {
  const definitions = Object.freeze({
    stun: {
      name: "眩晕", flag: "stun", text:
        "状态牌，带有虚无属性。判定阶段进行判定；若结果为黑色，跳过本回合出牌阶段。判定结算后消耗此牌。",
    },
    seal: {
      name: "封魔", flag: "seal", text:
        "状态牌，带有虚无属性。判定阶段进行判定；若结果为红色，跳过摸牌阶段，且本回合无法摸牌。判定结算后消耗此牌。",
    },
    paralysis: {
      name: "麻痹", flag: "paralysis", text:
        "状态牌，带有虚无属性。判定阶段进行判定；若结果为♥红桃或♠黑桃，跳过本回合出牌阶段，且直到你的下个回合开始前无法使用或打出响应牌（闪、杀、看破、埋伏、后空翻等）。判定结算后消耗此牌。",
    },
    confusion: {
      name: "混乱", flag: "confusion", text:
        "状态牌，带有虚无属性。判定阶段进行判定；若结果为♠黑桃或♥红桃，随机对我方其他一名角色视为使用一张虚拟【杀（普攻）】。判定结算后消耗此牌。",
    },
    freeze: {
      name: "冰冻", flag: "freeze", text:
        "状态牌，带有虚无属性。判定阶段进行判定；若结果为♦方块或♣梅花，本回合无法使用【杀】牌。判定结算后消耗此牌。",
    },
    landmine: {
      name: "地雷", flag: "landmine", text:
        "状态牌。在使用或打出响应牌时受到等同于来源攻击力的伤害，随后地雷消耗。"
        + "出牌阶段可点击此牌发起猜拳：赢了拆除，输了受到伤害并消耗。",
    },
    slime: { name: "粘液", flag: "slime" },
    poop: { name: "大便", flag: "poop", text: "状态牌，占用1点手牌上限。当此牌被移出手牌区时，对持有者造成施加者攻击力的伤害，然后此牌消耗。" },
  });
  const fixedLabels = Object.values(definitions).map(item => item.name);

  function keyOf(card) {
    if (!card) return "";
    const found = Object.entries(definitions)
      .find(([, definition]) => card[definition.flag]);
    if (found) return found[0];
    if (card.type !== "status") return "";
    return String(card.statusKey || card.name || "");
  }

  function isStatus(card) {
    return !!keyOf(card);
  }

  function labelOf(card) {
    return definitions[keyOf(card)]?.name || String(card?.name || "");
  }

  function has(unit, cardOrKey) {
    const key = typeof cardOrKey === "string" ? cardOrKey : keyOf(cardOrKey);
    return !!key && (unit?.hand || []).some(card => keyOf(card) === key);
  }

  function canReceive(unit, card) {
    return !isStatus(card) || !has(unit, card);
  }

  function sync(unit, battle = window.state?.battle) {
    if (!unit) return [];
    const seen = new Set();
    const kept = [];
    const duplicates = [];
    (unit.hand || []).forEach(card => {
      const key = keyOf(card);
      if (key && seen.has(key)) duplicates.push(card);
      else {
        if (key) seen.add(key);
        kept.push(card);
      }
    });
    if (duplicates.length) {
      unit.hand = kept;
      duplicates.forEach(card => {
        if (battle && window.BattleCards?.put) {
          window.BattleCards.put(battle, unit, card, "consumed", {
            skipAfterHandLost: true,
          });
        } else {
          (unit.consumed ||= []).push(card);
        }
      });
    }
    const labels = [...seen].map(key => definitions[key]?.name || key);
    unit.statuses = (unit.statuses || [])
      .filter(status => !fixedLabels.includes(status) && !labels.includes(status));
    unit.statuses.push(...labels);
    return duplicates;
  }

  function create(key, source = null) {
    const definition = definitions[key];
    if (!definition) return null;
    const isLandmine = key === "landmine";
    // 【大便】与地雷 / 粘液同属常驻状态牌：不虚无、不随回合结束自动消耗。
    const persistent = isLandmine || key === "slime" || key === "poop";
    return {
      name: definition.name,
      type: isLandmine ? "status" : (key === "slime" ? "consume" : "status"),
      statusKey: key,
      [definition.flag]: true,
      targetless: true,
      suit: "",
      void: !persistent,
      statusExpiresEndTurn: !persistent,
      landmineSourceUid: isLandmine ? (source?.uid || source?.name || "") : undefined,
      landmineAttack: isLandmine ? (source?.stats?.attack || source?.tempAttack || 0) : undefined,
      text: definition.text || "",
    };
  }

  return { canReceive, create, has, isStatus, keyOf, labelOf, sync };
})();
