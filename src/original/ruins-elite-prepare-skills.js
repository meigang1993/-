// 废墟沙城精英 · 准备阶段两个技能（影舞步 / 增援部队）
// 从 ruins-elite-skills.js 拆出：两者只由 prepare() 调用，边界完整；主文件保留
// 潜影背刺、暗幕隐身与各代理函数。无状态 helper 在子模块内自带一份，避免跨模块
// 隐式依赖。装配点在主文件显式 throw，本文件必须先于主文件加载。
window.RuinsElitePrepareSkills = (() => {
  const visible = unit => (unit?.hand || []).filter(card => !card._pendingDraw);
  const black = card => card?.suit === "♠" || card?.suit === "♣";
  const log = (state, text) => window.BattleLog?.add?.(state, text);
  // 摸牌兜底：BattleSystem.draw 未装配时仍按同一口径从本单位摸牌堆补齐。
  const refill = (state, u, n) => { for (let i = 0; i < n; i += 1) { window.BattlePileStats?.reshuffle?.(u); const c = u.deck?.pop(); if (!c) break; if (state.battle?.animQueue) c._pendingDraw = true; u.hand.push(c); } };

  // 影舞步：连续判定直到出现红色牌为止，不再限张数（原实现硬编码上限 6 张）。
  // 判定过的牌先暂存、循环结束再统一进弃牌堆——原写法每判定一张就推进弃牌堆，
  // 洗牌堆会把它重新洗回牌堆，全黑牌库时会无限循环卡死浏览器。
  // 698：每张判定牌生效前都询问命运邪眼（改判 / 不发动都继续到下一张弹窗）。
  // 循环状态外置到战斗级瞬态，挂起时 step 闭包被拦截层保存，pick 后从本张
  // 判定重入，已暂存判定牌与已获得牌都不丢。落盘由 store-compact 清瞬态键。
  function shadowDance(state, unit) {
    const b = state.battle;
    const ctx = b._shadowDanceCtx || (b._shadowDanceCtx = {
      judged: [], drawn: 0,
      // 兜底上限：牌堆+弃牌堆张数有限，每轮永久消耗一张，理论上必然终止；
      // 留一道硬上限只为防病态数据（如洗牌回调被改动）导致死循环。
      cap: ((unit.deck?.length || 0) + (unit.discard?.length || 0)) * 2 + 8,
    });
    const finish = () => {
      // 712【归属复查】：判定牌可能带阵营归属（我方来源牌被敌方摸到判定），
      // 直接 push 判定者共享弃牌堆会让我方牌流失、敌方堆凭空多牌；与 706 的
      // 原判定牌同口径走归属守卫。摘掉对应判定事件的 discardTo，否则判定动画
      // commit 会把它再推回判定者堆，形成一牌两堆。
      ctx.judged.forEach(card => {
        if (!card.originSide && !card.stolenFromUid) { unit.discard.push(card); return; }
        window.BattleCards?.put?.(b, unit, card, "discard",
          { skipAnim: true, skipAfterHandLost: true });
        (b.animQueue || []).forEach(e => {
          if (e?.type === "judgement" && e.skill === "影舞步" && e.card === card)
            delete e.discardTo;
        });
      });
      if (ctx.drawn) {
        state.battle?.animQueue?.push({ type: "gainCards", uid: unit.uid,
          side: unit.side, count: ctx.drawn, cards: unit.hand.slice(-ctx.drawn) });
        window.BattleLines?.skill?.(state, unit, "影舞步");
      }
      delete b._shadowDanceCtx;
    };
    const step = () => {
      if (ctx.judged.length > ctx.cap) { finish(); return; }
      const I = window.EmilFateEyeIntercept;
      const run = forced => {
        if (!forced) window.BattlePileStats?.reshuffle(unit);
        const card = forced || unit.deck?.pop();
        if (!card) return null;
        if (!forced && !card._pendingDraw) ctx.judged.push(card);
        state.battle?.animQueue?.push({
          type: "judgement", id: window.GameRandom?.id?.("hd") || "hd",
          skill: "影舞步", suit: card.suit, name: card.name, card,
          discardTo: unit.discard, success: black(card),
          color: black(card) ? "black" : "red", uid: unit.uid,
        });
        return card;
      };
      const card = I?.guardDraw
        ? I.guardDraw(state, unit, "影舞步", step, run) : run(null);
      if (card === null) return;  // 命运邪眼挂起中 / 牌堆耗尽
      if (!black(card)) {
        log(state, `${unit.name} 影舞步判定：${card.suit}${card.name}，停止。`);
        finish(); return;
      }
      const gain = window.CardUtils?.copyPlayable?.(card,
        { temporary: true, void: true, noIntentCost: true, generatedBySkill: "影舞步" });
      if (gain) { if (state.battle?.animQueue) gain._pendingDraw = true; unit.hand.push(gain); ctx.drawn += 1; }
      log(state, `${unit.name} 影舞步判定：${card.suit}${card.name}，获得该黑色判定牌。`);
      step();  // 下一张判定：再次询问
    };
    step();
  }

  function reinforce(state, unit) {
    const dead = (state.battle.enemies || []).filter(enemy => enemy.hp <= 0 && enemy !== unit);
    if (!dead.length || unit.hp <= 0) return;
    // 382：技能口径是「每复活一名损失 10% 生命值，直到自己死亡」。此前一次性
    // 复活全部死者、再把总损失夹到 0：只剩 10% 血时 3 名队友照样全活，
    // 车自己却死了且没走任何死亡结算（activeUid 停在死者身上、准备阶段不收口、
    // 胜利结算拿不到死亡记录），表现即「结算时点不动继续、卡关」。
    // 现按当前血量只复活付得起的几名（至少 1 名），付不起的保持阵亡。
    const per = Math.ceil((unit.maxHp || 1) * 0.1);
    const affordable = Math.max(1, Math.floor(Math.max(0, unit.hp) / per));
    const revived = dead.slice(0, Math.min(dead.length, affordable));
    // 死亡弃牌挂在 checkDefeat 的 hp<=0 过滤上：死亡浮字未播完（pendingFatalAnim）
    // 会整段跳过，而增援先把 hp 抬回正数，那次补弃便永远轮不到；deathDiscarded 残留
    // 还会让再次阵亡不再弃牌。统一在此补弃 + 清标记，再以纯补给摸至手牌上限。
    const draw = window.BattleSystem?.draw;
    revived.forEach(enemy => {
      const cards = (enemy.hand || []).splice(0);
      // 403：复活补弃的手牌也要飞入出牌区，与阵亡弃牌同口径。
    if (cards.length) window.BattleCards?.putMany?.(state.battle, enemy, cards, "discard",
      { skipAfterHandLost: true, showDiscard: true });
      delete enemy.deathDiscarded;
      enemy.hp = window.BattleHpValue.maxHp(enemy);
      const limit = window.NoaSideEffectSkills?.handLimit?.(enemy)
        ?? Math.max(0, Math.floor(Number(enemy.stats?.handLimit) || 0));
      const need = Math.max(0, limit - visible(enemy).length);
      // 纯补给：不触发摸牌类饰品，也不被吸魔邪眼转交或封魔克扣。
      if (need) draw ? draw(enemy, need, state.battle, null, { cleanRefill: true })
        : refill(state, enemy, need);
    });
    const loss = revived.length * per;
    const before = unit.hp;
    window.BattleHpValue.applyDamage(unit, loss); window.SakuraRisaSkills?.preventDeath?.(state, unit);
    const lost = before - unit.hp;
    window.BattleLines?.skill?.(state, unit, "增援部队");
    const rest = dead.length - revived.length;
    log(state, `${unit.name} 发动增援部队，满血复活${revived.length}名友军，弃置其所有手牌并摸至手牌上限，损失${lost}点生命。`
      + (rest > 0 ? `剩余${rest}名因生命值不足未能复活。` : ""));
    // 393 现场：车 10% 血复活 1 名队友后自损致死，玩家再击杀那名复活的队友，
    // 胜利界面出不来、「继续」点不动。382 在这里补的 checkDefeat + checkEnd
    // 实际一次都没生效，根因是本技能自己推的 hp-loss 浮字：
    // BattleCombatVisuals.pendingFatalAnim 把「animQueue 里指向 hp<=0 单位的
    // float(damage|hp-loss)」当作死亡动画未播完，checkDefeat 与 checkEnd 都据此
    // 直接 return。车被代价扣到 0 后还有刚复活的队友活着，胜利判定本应留到那名
    // 队友被击杀时再跑；而这条指向死车的浮字会一直挂在 animQueue 里（实测击杀
    // 队友 3 秒后仍在，drain 始终 animating/draining），把后续所有结束判定挡死。
    // 修法：自损致死的单位不推 hp-loss 浮字（技能日志已写明损失生命，死亡灰化
    // 由 hp<=0 驱动，不依赖飘字），让结算链先跑；存活时才保留原飘字表现。
    if (unit.hp <= 0) {
      window.BattleSystem?.checkDefeat?.(state);
      window.BattleSystem?.checkEnd?.(state);
    }
    if (lost > 0 && unit.hp > 0) {
      window.BattleSystem?.pushFloat?.(state.battle, unit.uid, "hp-loss", lost);
    }
  }

  return { shadowDance, reinforce };
})();
