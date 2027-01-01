// 687【切尔西】🔵怪盗神影手 / ⭐盗贼灵巧。
// 挂点：chelsea-draw-phase（摸牌阶段发动/跳过选择）、chelsea-phantom-picker（多选统一发动/逐敌推进）、
// battle-runtime-helpers.turnDrawCount、battle-action-677（点敌人多选/取消 / 完成）、battle-turn-state.cleanupPrompts。
// 708 口径：先选 1~4 名不同敌人（再点取消），统一发动后各弹展示各取 1 张。
// 流程参考三国杀张辽【突袭】：摸牌阶段可放弃部分摸牌，改为指定若干角色各获得其一张手牌。
window.ChelseaSkills = (() => {
  const D = () => window.GameDataChelsea;
  const C = () => window.NewCharacter677Core;
  const isChelsea = unit => unit?.ref === "chelsea" || unit?.id === "chelsea";
  const has = (unit, name) => !!C()?.hasSkill(unit, name);
  const maxTargets = () => D()?.MAX_TARGETS ?? 4;
  const picker = state => state?.battle?.[D()?.PICKER_KEY || "chelseaPhantomHand"];
  // 摸牌阶段：少摸一半（向下取整的是「少摸」量，实摸 N-floor(N/2)）。
  function drawHalf(unit) {
    return isChelsea(unit) && has(unit, "怪盗神影手") && !!unit?.chelseaPhantomActive;
  }
  // 玩家侧改由 chelsea-draw-phase 询问；这里只管敌方 / 自动出牌链的同源落地。
  function beginDrawPhase(state, unit) {
    const core = C(), b = state?.battle;
    if (!core || !b || !isChelsea(unit) || !has(unit, "怪盗神影手")) return;
    if (unit.side === "ally" && !state.settings?.autoEnemy) return;
    unit.chelseaPhantomActive = true;
    b.chelseaPhantomHand = { unitUid: unit.uid, picks: 0, victims: [], targetUid: null,
      stage: "auto", queue: [], index: -1 };
    core.line(state, unit, "怪盗神影手");
    autoTake(state, unit);
    delete b.chelseaPhantomHand;
    unit.chelseaPhantomActive = false;
  }
  function autoTake(state, unit) {
    const core = C();
    core.opposing(state.battle, unit)
      .filter(u => core.alive(u) && core.visibleHand(u).length)
      .slice(0, maxTargets()).forEach(v => takeFrom(state, v.uid, { quiet: true }));
  }
  // 708：统一发动后按名单依次弹手牌展示，responses 的 chelseaPhantom 分发回结算。
  function openPick(state, unit, victim) {
    const b = state.battle, p = picker(state);
    if (p) { p.targetUid = victim.uid; p.stage = "pick"; }
    b.handReveal = { actorUid: unit.uid, targetUid: victim.uid,
      cardName: "怪盗神影手", card: { name: "怪盗神影手", type: "skill" },
      mode: "chelseaPhantom", repeatAfter: false };
    b.locked = true;
    return true;
  }
  // 708 多选阶段：点未选敌人加入名单、点已选敌人取消；选满 4 名或点确定统一发动。
  // options.quiet 是敌方 / 自动出牌链与 vm 夹具的即时结算入口，语义保持不变。
  function takeFrom(state, targetUid, options = {}) {
    const core = C(), b = state?.battle;
    const prompt = picker(state);
    if (!core || !prompt || !b) return false;
    const unit = core.byUid(b, prompt.unitUid);
    const victim = core.byUid(b, targetUid);
    if (!unit || !victim || victim.side === unit.side || !core.alive(victim)
      || prompt.picks >= maxTargets() || !core.visibleHand(victim).length) return false;
    const card = core.visibleHand(victim)[0];
    if (unit.side !== "ally" || state.settings?.autoEnemy || options.quiet)
      return resolvePhantomPick(state, unit, victim, card, { direct: true });
    if (prompt.stage !== "select") return false;   // 逐敌选牌阶段不接受点敌人
    const victims = prompt.victims ||= [];
    const at = victims.indexOf(targetUid);
    if (at >= 0) { victims.splice(at, 1); return true; }   // 再点已选敌人 = 取消
    if (victims.length >= maxTargets()) return false;
    victims.push(targetUid);
    core.record(state, `${unit.name}选择【${victim.name}】为怪盗神影手目标（已选${victims.length}/${maxTargets()}名）。`);
    if (victims.length >= maxTargets()) window.ChelseaPhantomPicker?.activate?.(state);
    return true;
  }
  // 708 安全拆分：逐敌推进搬到 chelsea-phantom-picker.js，严格转发。
  const pickerModule = () => window.ChelseaPhantomPicker;
  function activate(state) { return pickerModule()?.activate?.(state); }
  function advancePick(state, given) { return pickerModule()?.advancePick?.(state, given); }
  function skipPhantomPick(state) { return pickerModule()?.skipPhantomPick?.(state); }
  // 与【偷窃】"steal" 结算同口径：状态牌被偷走立即消耗，普通牌带归属守卫、
  // stealCard 飞牌 / afterHandLost / onHandGained；【盗贼灵巧】由 afterGainCard 单一挂点转发。
  function resolvePhantomPick(state, unit, victim, card, options = {}) {
    const core = C(), b = state?.battle;
    const prompt = picker(state);
    if (!core || !b || !prompt || !unit || !victim || !card
      || victim.hand.indexOf(card) < 0) return false;
    victim.hand.splice(victim.hand.indexOf(card), 1);
    if (window.BattleStatusCards?.isStatus?.(card)) {
      window.BattleCards?.put?.(b, victim, card, "consumed", { forcedDiscard: true });
      core.record(state, `${unit.name}的怪盗神影手偷走并消耗${victim.name}的${card.name}状态牌。`);
    } else {
      if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = victim.uid;
      // 687/689：所得【杀】牌用战斗级 uid 名单 + hasNoIntentCost 聚合判据免淫气，
      // 不在牌上留痕；名单随回合开始清零、入堆剥除，不污染共享牌堆、跨回合不白嫖。
      if (isSlashCard(card)) (b.chelseaPhantomSlashUids ||= []).push(card.uid);
      if (b.animQueue) card._pendingDraw = true;
      unit.hand.push(card);
      window.NoaCharmSkills?.onHandGained?.(state, unit, victim, [card]);
      window.BattleCards?.syncStatusCards?.(unit);
      b.animQueue?.push({ type: "stealCard", fromUid: victim.uid, fromSide: victim.side,
        toUid: unit.uid, toSide: unit.side, count: 1, cards: [card] });
      window.BattleCards?.afterHandLost?.(b, victim);
      afterGainCard(state, unit, victim, card);
      core.record(state, `${unit.name}的怪盗神影手获得${victim.name}一张手牌（${card.name}）。${isSlashCard(card) ? "所得【杀】牌不消耗淫气。" : ""}`);
    }
    prompt.picks += 1;
    prompt.targetUid = null;
    core.line(state, unit, "怪盗神影手");
    if (options.direct) {
      if (prompt.picks >= maxTargets()) finish(state);
      else if (typeof render === "function") render();
    } else if (prompt.stage === "pick" && Array.isArray(prompt.queue)) {
      b.locked = !!b.chelseaPhantomHand;
      // 718：移牌飞牌与盗贼灵巧摸牌动画播完后才显示下一名敌人的选牌弹窗。
      window.ChelseaPhantomPicker?.deferAdvance?.(state, prompt);
    } else {
      // 708 兼容旧挂起态（vm 夹具 / 旧档快照）：不逐敌推进、不误收口。
      b.locked = !!b.chelseaPhantomHand;
      prompt.stage = null;
      if (typeof render === "function") render();
    }
    return true;
  }
  // 687/689/690 追加效果：只认「切尔西本人 + 本回合神影手获得且尚在手/正在结算
  // 的【杀】牌」，与 battle-card-playability.hasNoIntentCost 聚合层同源。
  // 690：牌一离开切尔西手中就从名单移除（入堆 / 转交 / 打出消费三条路径），
  // 敌方摸到这张杀牌时名单里已无 uid，绝不会白嫖免淫气。
  const isSlashCard = card => !!card
    && (card.type === "slash" || !!window.CardUtils?.isKillCard?.(card));
  const phantomUids = b => b?.chelseaPhantomSlashUids || [];
  function releasePhantomSlash(b, card) {
    const list = phantomUids(b);
    const i = card?.uid ? list.indexOf(card.uid) : -1;
    if (i < 0) return false;
    list.splice(i, 1);
    return true;
  }
  function isPhantomSlash(b, card) {
    return isSlashCard(card) && phantomUids(b).includes(card.uid);
  }
  function noIntentCost(actor, card) {
    const b = window.state?.battle;
    return isChelsea(actor) && has(actor, "怪盗神影手") && isPhantomSlash(b, card)
      // 结算链（spendIntent 读牌时牌已离手，带 _cardResolutionId）仍认本次免费；
      // 除此之外必须还在切尔西手里，任何名单残留都不生效。
      && ((actor.hand || []).includes(card) || !!card?._cardResolutionId);
  }
  // 683 全库统一挂点：NoaCharmSkills.onHandGained 是既有「从其他角色获得手牌」
  // 的唯一转发点，各转交链把来源与实体牌一并传入；逐张走 afterGainCard。
  // card._chelseaDexDone 保证与三条显式链天然去重；入堆时由 BattleCards.put 剥除。
  function onHandGained(state, unit, from, cards) {
    if (!from || !cards) return;
    const list = Array.isArray(cards) ? cards : [cards];
    // 690：牌从切尔西手里被转交出去（giveCards 等直接改 hand、不经 put 的链），
    // 与入堆同口径立即撤销免淫气资格，避免牌到了敌方手里仍留名单残留。
    if (isChelsea(from)) list.forEach(c => releasePhantomSlash(state?.battle, c));
    list.forEach(c => afterGainCard(state, unit, from, c));
  }
  function afterGainCard(state, unit, from, card) {
    const core = C();
    if (!core || !isChelsea(unit) || !has(unit, "盗贼灵巧")
      || !from || from.uid === unit.uid) return;
    if (card) {
      if (!(unit.hand || []).includes(card) || card._chelseaDexDone) return;
      card._chelseaDexDone = true;
    }
    core.draw(state, unit, 1);
    core.record(state, `${unit.name}的盗贼灵巧发动，获得${from.name}的手牌后摸一张牌。`);
    core.line(state, unit, "盗贼灵巧");
  }
  // 「完成」/ 取满 4 张：清挂起态与残留手牌展示、解锁，并由 finishDrawPhase
  // 收口到出牌阶段（跳过发动的路径在 settle 里已解锁，不走这里）。
  async function finish(state) {
    const b = state?.battle;
    if (!b) return false;
    const prompt = picker(state);
    delete b.chelseaPhantomHand;
    if (b.handReveal?.mode === "chelseaPhantom") b.handReveal = null;
    const unit = C()?.byUid(b, b.activeUid);
    if (unit) unit.chelseaPhantomActive = false;
    b.locked = false;
    const wasDrawPhase = b.phase === 3;
    if (prompt) C()?.record(state, `${unit?.name || "切尔西"} 的怪盗神影手结束，共获得${prompt.picks}张手牌。`);
    if (typeof render === "function") render();
    if (wasDrawPhase && unit) await window.BattleSystem?.finishDrawPhase?.(state, unit, render);
    if (typeof persist === "function") persist({ battleOperation: true });
    return true;
  }
  return { drawHalf, beginDrawPhase, takeFrom, activate, advancePick, skipPhantomPick,
    resolvePhantomPick, afterGainCard,
    onHandGained, isSlashCard, isPhantomSlash, releasePhantomSlash, noIntentCost,
    finish, autoTake, openPick, picker, isChelsea };
})();
