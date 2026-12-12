// 458 ⚔️【文武决斗】（463 用户三次重做稿）：出牌阶段限一次，弃置所有手牌，
// 按弃置牌里红/黑谁多指定敌方一名角色，红多→虚拟【与我一战】、
// 黑多→虚拟【魔法对决】。红黑相等时无法发动。464 用户口径「先摸再拼」：
// 发动时双方各摸 1 张，再走标准 BattleSystem.useCard 链（决斗轮流打杀同步结算）；
// 否则弃空手牌后伊万迪无牌可拼，红黑两分支都 100% 自己挨打、敌方零伤害。
// 虚拟牌走 CardUtils.fromEntity 从实体模板克隆，判据字段与实体牌天然同步。
// 结算伤害（含决斗拼杀获胜的那一下）归属本次发动且打在敌方身上时，
// 把 usedIvandiDuel 清回 false —— 同一出牌阶段可再次发动。
window.IvandiDuel = (() => {
  const C = () => window.IvandiCommon;
  function resolveDuel(state, actor, target, card, draw) {
    const c = C(), b = state?.battle;
    if (!c || !b || !actor || !target || !card) return false;
    if (!c.isIvandi(actor) || !c.hasSkill(actor, "文武决斗")) return false;
    if (c.stopped(actor)) {
      c.log(state, `${actor.name} 被时停，无法发动文武决斗。`); return false;
    }
    const p = c.duelPreview(actor);
    if (!p.canActivate) {
      c.log(state, `${actor.name} 无法发动文武决斗：${p.reason}。`); return false;
    }
    // 与 chooseTarget / playSkillCard 的「指定敌方一名角色」同口径：必须显式
    // 是存活敌方。只判「不是同阵营」会让 side 缺失的异常载荷（存档恢复 /
    // 复制牌 / 夹具）绕过，把决斗打到没有阵营标记的单位上。
    if (target.side !== "enemy" || target.hp <= 0) return false;
    // 450 纪律：window.BattleCombat 是「工厂函数」，运行时实例是 window.BattleSystem。
    const useCard = window.BattleSystem?.useCard;
    if (typeof useCard !== "function") return false;
    // 战斗已锁定（挂起 / 待响应）时整段不发动，连台词都不播。
    if (b.locked) return false;
    // 虚拟牌先生成再占次数：生成失败等于没发动，不能白白吞掉本回合一次机会。
    const v = c.virtualCard(p.virtualName, p.statKey, actor.uid);
    if (!v) {
      c.log(state, `${actor.name} 无法生成虚拟【${p.virtualName}】，文武决斗未发动。`);
      return false;
    }
    v._skipHandMove = true;
    // 463：弃置所有手牌是发动成本，必须在虚拟牌结算前付清。判据取 duelPreview
    // 的 cards（含 _pendingDraw），与重建后的 hand 逐字对齐；走 403 全库弃牌
    // 纪律 safeDiscard（还原转换态 + clean 运行时标记）+ 飞入出牌区动画，
    // 重建手牌后清掉失效选牌索引并同步魔力增幅（402 血之狂暴同款）。
    const discarded = p.cards.slice();
    const discardSet = new Set(discarded);
    actor.hand = (actor.hand || []).filter(card => !discardSet.has(card));
    b.selectedCardIndex = null; b.selectedCostCardIndex = null;
    b.selectedSkillCard = null; b.discardPick = null;
    if (discarded.length)
      window.BattleCards?.putMany?.(b, actor, discarded.map(c.safeDiscard),
        "discard", { showDiscard: true });
    c.syncMagic(state, actor);
    c.log(state, `${actor.name} 弃置所有手牌（${discarded.length}张：红${p.red}／黑${p.black}），`
      + `视为对${target.name}使用一张虚拟【${p.virtualName}】。`);
    // 限一次标记先占用；造成伤害后由 resetOnDamage 清回 false（每次发动只重置一次）。
    actor.usedIvandiDuel = true;
    c.line(state, actor, "文武决斗");
    c.log(state, `${actor.name} 发动文武决斗，弃置的红色牌${p.red}张／黑色牌${p.black}张`
      + `，红黑${p.red > p.black ? "红" : "黑"}较多。`);
    // 464【先摸再拼】：摸牌提前到虚拟牌结算之前，让弃空手牌的伊万迪与目标
    // 都有牌参与拼杀。抽出的张数不等于到手张数（吸魔邪眼会把牌转交给别人），
    // 实际到手数 = drawn - redirected；阵亡者不摸牌（与 card-effects.js 同口径）。
    const drawnA = actor.hp > 0 ? (draw?.(actor, 1, b) ?? []) : [];
    const drawnT = target.hp > 0 ? (draw?.(target, 1, b) ?? []) : [];
    const F = window.BattleDrawFeedback;
    const part = (u, cards, alive) => {
      if (!alive) return `${u.name}已阵亡不摸牌`;
      const sig = F?.signal?.(cards, u, 1, 0);
      const gained = Math.max(0, (Number(sig?.drawn) || 0)
        - (Number(sig?.redirected) || 0));
      if (gained > 0) return `${u.name}摸${gained}张牌`;
      const reason = F?.shortage?.(sig)
        || F?.action?.(u, 1, cards) || "未摸到牌";
      return `${u.name}未能摸牌（${reason}）`;
    };
    c.log(state, `文武决斗发动，拼杀前各摸一张：${part(actor, drawnA, actor.hp > 0)}，`
      + `${part(target, drawnT, target.hp > 0)}。`);
    const ok = useCard(state, actor, target, v);
    // 全库 useCard 成功路径返回 undefined（不是 true）：resolveCard 末尾的
    // continueAfterCounter 没有 return。battle.locked 时三段结算入口会静默吞掉
    // 虚拟牌，此时不能写「结算完毕」，更不能白吞一次次数（摸牌已前置完成）。
    if (ok === false || b.locked) {
      actor.usedIvandiDuel = false;
      window.BattleLines?.clearSkillCaption?.(state, actor, "文武决斗");
      c.log(state, `${actor.name} 的文武决斗未能结算，本次发动取消，`
        + `不消耗使用次数（已弃置的手牌不返还，拼杀前摸到的牌保留）。`);
      return false;
    }
    // 464：摸牌已前置到拼杀之前，此处只收口结算战报，不再重复摸牌。
    c.log(state, "文武决斗结算完毕。");
    return true;
  }
  // 伤害钩子：damageCopy 会 spread 虚拟牌的下划线字段，故决斗「拼杀获胜」那条
  // ctx.damage(..., last, sourceCard) 同样带 ivandiDuelVirtual / _ivandiOwnerUid。
  // 判「你对敌方造成伤害」用受击方阵营，而不是伤害来源参数：拼杀里最后打出杀的
  // 人可能是敌方，此时受击方是我方，天然不重置；拼杀获胜时受击方是敌方，照样计入。
  function resetOnDamage(state, actor, target, card, hpLoss, blockLoss) {
    const c = C(), b = state?.battle;
    if (!c || !b || !card?.ivandiDuelVirtual || !card?._ivandiOwnerUid) return false;
    // 「造成伤害」按 450 同口径：护甲全额吸收时 hpLoss=0 但 blockLoss>0 也算。
    if (!(hpLoss > 0 || blockLoss > 0)) return false;
    const unit = (b.allies || []).concat(b.enemies || [])
      .find(u => u.uid === card._ivandiOwnerUid);
    if (!unit || !c.isIvandi(unit) || !c.hasSkill(unit, "文武决斗")
      || c.stopped(unit)) return false;
    if (!target || target.side === unit.side) return false;
    if (!unit.usedIvandiDuel) return false;
    unit.usedIvandiDuel = false;
    c.log(state, `${unit.name} 以文武决斗对${target.name}造成伤害，`
      + `重置【文武决斗】的使用次数。`);
    return true;
  }
  return { resolveDuel, resetOnDamage };
})();
