// 633 四大将凯西姆 · 公共判据与工具（316 安全拆分：本模块零依赖，先于四个实现模块装配）
// 单一真相源：isKasim / 攻击力与魔力快照 / 实体牌判据 / 判定牌 / 负面标记清单。
// 四个实现模块（skills / card-effects / relic-effects / ai）只读这里，不各写一份漂移。
window.DemonCastleKasimCommon = (() => {
  const log = (s, t) => window.BattleLog.add(s, t);
  const line = (s, u, n, t) => window.BattleLines?.skill?.(s, u, n, t);
  const has = (u, n) => !!u?.skills?.some(k => k.name === n);
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const visible = u => (u?.hand || []).filter(c => c && !c._pendingDraw);
  const units = b => (b?.allies || []).concat(b?.enemies || []);
  const isKasim = u => u?.ai === "four_general_kasim"
    || u?.id === "four_general_kasim" || has(u, "水牢术");
  const stateOf = b => window.state?.battle === b ? window.state : { battle: b };
  const equipped = (state, u, name) => !!window.RelicSystem?.hasEquipped?.(state, u, name);
  const H = () => window.BattleHpValue;
  const WAVE_STEP = 5;
  const SUITS = ["♥", "♦", "♣", "♠"];

  // 攻击力 / 魔力统一走 stats + temp*（与 606 / 620 stat 同口径）。
  const stat = (u, key) => (u?.stats?.[key] || 0)
    + (key === "magic" ? (u?.tempMagic || 0) : key === "attack" ? (u?.tempAttack || 0) : 0);
  const compound = u => Math.max(0, stat(u, "attack") + stat(u, "magic"));
  const entityCard = c => !!window.CardUtils?.isEntityCard?.(c);
  // 633 通用 AI 饰品/技能位屏蔽判据：凯西姆两张主动卡全权归专属 AI。
  const activeSkill = (actor, card) => !!isKasim(actor)
    && !!(card?.waterPrison || card?.seaGodFork);
  const teamOf = (u, b) => u?.side === "enemy" ? (b?.enemies || []) : (b?.allies || []);
  const foesOf = (u, b) => u?.side === "enemy" ? (b?.allies || []) : (b?.enemies || []);
  const aliveFoes = (u, b) => foesOf(u, b).filter(x => x && x.hp > 0);

  // 人鱼悲歌判定：走既有状态卡判定链（带 judgement 动画与牌堆回收），
  // 模块缺失时按同口径从牌堆翻一张，保证真实战斗与 VM 夹具行为一致（450 同款）。
  function drawJudge(state, unit, skill) {
    const successOf = c => SUITS.includes(c?.suit);
    if (window.BattleStatusCardTriggers?.drawJudge)
      return window.BattleStatusCardTriggers.drawJudge(state, unit, skill, successOf);
    window.BattlePileStats?.reshuffle?.(unit);
    const card = unit.deck?.pop?.() || { suit: "♠", name: "判定" };
    if (!card._pendingDraw) (unit.discard ||= []).push(card);
    state.battle?.animQueue?.push({
      type: "judgement", id: window.GameRandom?.id?.("sc") || "jg", skill,
      suit: card.suit, name: card.name, card, discardTo: unit.discard,
      success: successOf(card), color: ["♠", "♣"].includes(card.suit) ? "black" : "red",
      uid: unit.uid,
    });
    return { card, success: successOf(card) };
  }

  // 【人鱼圣水】「清除负面标记」单一真相源：只清负面，不动女体 / 食能 /
  // 暴走 / 极速 / 歼灭等正面或中性标记。翻面同时复位 faceDown（坚守阵地口径），
  // 毒 / 感电 / 敏感的计数字段一并清零，避免徽章消失但效果仍在。
  // 633 二轮复查：统一治疗链单一真相源（629【阿娜温女王母乳】同款）。
  // 真实 useCard 链走 specials.healUnit；伤害触发 / 直调夹具没有 specials 时
  // 按同一组公开挂点复刻，杜绝绕过 beforeHeal 恢复封锁 / 圣痕解除 / onHeal /
  // afterHeal 钩子。人鱼肉与【人鱼悲歌】♥回血都只读这一份，不各写一份漂移。
  function unifiedHeal(state, actor, unit, amount, api = {}, cardName = "人鱼肉") {
    const card = { name: cardName, heal: amount, flatHeal: true };
    if (api?.specials?.healUnit) {
      const before = H().hp(unit);
      api.specials.healUnit(state, actor, unit, card);
      return H().clean(H().hp(unit) - before);
    }
    const h = H(), pushFloat = window.BattleSystem?.pushFloat;
    const v = h.clean(amount), cap = h.healCap(unit, v);
    // beforeHeal 返回的是「修正后的治疗量」而非可恢复量，直接拿来写战报会出现
    // 满血缺口 200、目标值 240 却报「恢复240」的虚报（633 一轮已修过的老坑）。
    const modified = window.EnemySkills?.beforeHeal?.(
      state, unit, v, actor, card, window.BattleSystem?.damage);
    const healed = h.clean(modified == null ? cap : Math.min(cap, h.clean(modified)));
    if (healed > 0) {
      h.applyHeal(unit, healed);
      window.BattleStats?.heal?.(state.battle, actor, healed);
    }
    window.BattleSystem?.pushFloat?.(state.battle, unit.uid, "heal", healed);
    if (healed > 0) {
      window.EnemySkills?.clearHolyScar?.(state, unit);
      window.EnemySkills?.onHeal?.(state, window.BattleSystem?.draw);
      window.ElranaAceNanaliSkills?.afterHeal?.(state, unit, api || {}, actor);
      window.HitwellSkills?.afterHeal?.(state, unit, healed, { pushFloat });
      window.BertisGerlotSkills?.refreshArrogance?.(state);
    }
    return healed;
  }

  const NEGATIVE_MARKS = Object.freeze([
    "翻面", "眩晕", "封魔", "麻痹", "混乱", "冰冻", "地雷", "粘液", "大便",
    "毒", "感电", "射线", "时停", "锁魂", "梦", "敏感", "圣痕", "妒火",
    "勒脖", "刺弹", "待复活",
  ]);
  const isNegativeMark = s => NEGATIVE_MARKS.includes(s) || /^计时\d+$/.test(String(s || ""));
  // 字段型负面标记：徽章不落在 statuses 上、由 UI 从字段直接渲染，且伤害结算
  // 只读字段（圣痕 → EnemySkills.modifyDamage 圣属性翻倍；脆弱 →
  // RuinsCardSkills.modifyIncomingDamage +50%）。只清 statuses 徽章会留下
  // 「徽章消失但效果仍在」的幽灵标记，633 四轮复查实测复现。
  const FIELD_MARKS = Object.freeze([
    ["holyScar", "圣痕"], ["vulnerable", "脆弱"],
  ]);
  // 「身上有负面标记」单一真相源：statuses 标记 / 手里的状态牌 / 字段型徽章。
  // 专属 AI 与出牌置灰共用，避免 AI 发现不了字段型标记而不发动净化。
  function hasNegativeMark(unit) {
    if (!unit) return false;
    return (unit.statuses || []).some(isNegativeMark)
      || visible(unit).some(c => window.BattleStatusCardRegistry?.isStatus?.(c))
      || FIELD_MARKS.some(([key]) => !!unit[key]);
  }
  function clearNegativeMarks(state, unit) {
    if (!unit) return [];
    const b = state.battle;
    const removed = (unit.statuses || []).filter(isNegativeMark);
    unit.statuses = (unit.statuses || []).filter(s => !isNegativeMark(s));
    if (removed.includes("翻面")) {
      unit.faceDown = false;
      delete unit.faceDownAnimationUntil;
      unit.faceUpAnimationUntil = Date.now() + 350;
    }
    ["poison", "shock", "pakikiSensitive"].forEach(k => {
      if (Number(unit[k]) > 0) unit[k] = 0;
    });
    // 字段型徽章与 statuses 同名时只记一次，战报「清除N个负面标记」不重复计数。
    FIELD_MARKS.forEach(([key, label]) => {
      if (!unit[key]) return;
      if (window.RuinsCardSkills?.clearVulnerable && key === "vulnerable")
        window.RuinsCardSkills.clearVulnerable(state, unit);
      else unit[key] = false;
      if (!removed.includes(label)) removed.push(label);
    });
    window.BattleStatusCardRegistry?.sync?.(unit, b);
    return removed;
  }

  return { log, line, has, stopped, visible, units, isKasim, stateOf, equipped,
    H, WAVE_STEP, SUITS, stat, compound, entityCard, activeSkill, teamOf, foesOf, aliveFoes,
    drawJudge, unifiedHeal, NEGATIVE_MARKS, FIELD_MARKS, isNegativeMark,
    hasNegativeMark, clearNegativeMarks };
})();
