// 591 魔后艾恩：拉米亚暴虐 / 魔天剑制 / 回归魔眼 / 魔后宝石 + 贝丝妲战前对话
// 挂点：BattleCombatAttackValues.applyAttackRelics（gatlingRepeats 追加结算）、
//       EnemyDamageHooks.afterDamage（暴虐标记 / 魔眼受击 / 宝石命中记录）、
//       BattleCombatCardEffects（回归魔眼技能卡）、BattleEndPhase（魔后宝石）。
// 478 技能图标飞行与指向线统一走 BattleLines.skill，不新开画线入口。
window.DemonCastleBossSkills = (() => {
  const U = () => window.CardUtils;
  const log = (s, t) => window.BattleLog.add(s, t);
  const line = (s, u, n, t) => window.BattleLines?.skill?.(s, u, n, t);
  const has = (u, n) => !!u?.skills?.some(k => k.name === n);
  const stopped = u => !!window.MieryulaTimeStop?.isSkillDisabled?.(u);
  const vis = u => (u?.hand || []).filter(c => c && !c._pendingDraw);
  const units = s => (s?.battle?.allies || []).concat(s?.battle?.enemies || []);
  const isEin = u => u?.ai === "demon_queen_ein" || u?.id === "demon_queen_ein"
    || has(u, "拉米亚暴虐") || has(u, "魔天剑制");
  // 「暴虐」标记：tyrantBy 记归属、tyrantMarks 记叠加层数（头像徽章同源显示）。
  const marks = (u, owner) => u?.tyrantBy === owner?.uid ? (u.tyrantMarks || 0) : 0;
  const entity = card => window.CardUtils?.isEntityCard?.(card);
  const singleKill = card => entity(card) && window.CardUtils?.isSingleKill?.(card);
  const groupKill = card => entity(card) && window.CardUtils?.isGroupKillCard?.(card);

  // ⭐【拉米亚暴虐】/【魔天剑制】：在统一攻击流程内追加结算次数。
  // gatlingRepeats 是全库「此杀额外结算 X 次」的既有真相源（电锯剑 / 刺刀AK47 同款），
  // 单体 hitTarget 与群体 sweepDamage 都按它循环，无需新开第二套重复结算链。
  function onSlashResolve(state, actor, target, card) {
    if (!isEin(actor) || stopped(actor) || card?._einRepeatApplied
        || card?._extraSlashResolution) return;
    if (singleKill(card) && has(actor, "拉米亚暴虐")) {
      const x = marks(target, actor);
      if (x > 0) {
        card.gatlingRepeats = (card.gatlingRepeats || 1) + x;
        card._einRepeatApplied = true;
        line(state, actor, "拉米亚暴虐", target);
        log(state, `${actor.name} 的拉米亚暴虐触发，${target.name}持有${x}枚「暴虐」标记，此【杀】额外结算${x}次。`);
      }
    } else if (groupKill(card) && has(actor, "魔天剑制")) {
      const x = vis(actor).filter(c => c.suit === "♠").length;
      if (x > 0) {
        card.gatlingRepeats = (card.gatlingRepeats || 1) + x;
        card._einRepeatApplied = true;
        line(state, actor, "魔天剑制");
        log(state, `${actor.name} 的魔天剑制触发，手牌中${x}张♠黑桃牌，此【杀】额外结算${x}次。`);
      }
    }
    return card.gatlingRepeats;
  }

  // ⭐【拉米亚暴虐】：实体单体【杀】造成伤害后施加标记（可叠加）。
  // 对没有标记的角色施加时，清掉由同一艾恩施加在原目标身上的标记（转移口径）。
  function afterDamage(state, actor, target, card, hpLoss, damage, cardUser) {
    const source = cardUser || actor;
    if (!source || !isEin(source) || stopped(source) || !has(source, "拉米亚暴虐")) return;
    // 594 严格复查：gatlingRepeats 的额外结算段与主段共用同一 card 对象，
    // 每段都会走 EnemyDamageHooks.afterDamage。旧实现每段各叠 1 枚，
    // 实测 0→1→3→7 指数增长，连击失控；描述是「使用的实体单体杀造成伤害后
    // 施加 1 枚（可叠加）」，可叠加指多次出牌而非一次出牌的每段。
    // 写在牌上的本次出牌去重标记随 clearPlayFlags 清理，洗牌重抽不残留。
    if (!singleKill(card) || card?._extraSlashResolution || !(hpLoss > 0)
        || card?._tyrantApplied || target?.hp <= 0 || target?.side === source.side) return;
    const old = marks(target, source);
    if (!old) units(state).forEach(u => {
      if (u !== target && u.tyrantBy === source.uid) {
        delete u.tyrantBy; delete u.tyrantMarks;
      }
    });
    card._tyrantApplied = true;
    // 595 断续复查：受击/反击类弹窗（为我护驾等）打断时，剩余段由
    // manualDodgeResume / demonInvasionResume 用「打断瞬间的 card 快照」逐段重放，
    // 而第一段实际伤害走的是响应链里另一份 card 拷贝，_tyrantApplied 不会传到快照。
    // 实测护驾跳过后 3→4→5→6→7 每段各叠 1 枚，594 的「一次出牌只叠 1 枚」被断续链破功。
    // 故把本次出牌标记同步到战斗级锚点，由续跑构造处补进恢复段牌面；
    // spendIntent 在每张牌结算前清掉，保证「可叠加」指多次出牌。
    const battle = state?.battle;
    if (battle) battle.einPlayFlags = { ...(battle.einPlayFlags || {}), _tyrantApplied: true };
    target.tyrantBy = source.uid;
    target.tyrantMarks = old + 1;
    line(state, source, "拉米亚暴虐", target);
    log(state, `${source.name} 的拉米亚暴虐触发，${target.name}获得1枚「暴虐」标记（共${target.tyrantMarks}枚）。`);
  }

  // ⚔️【回归魔眼】：判定并记录花色；记录花色显示在角色牌上（magicEyeSuit 徽章）。
  function useMagicEye(state, actor, card) {
    if (!card?.magicEye || !isEin(actor) || stopped(actor)
        || !has(actor, "回归魔眼") || actor.usedMagicEye) return false;
    const judge = window.BattleStatusCardTriggers?.drawJudge?.(
      state, actor, "回归魔眼", () => true, () => useMagicEye(state, actor, card));
    // 594 严格复查：判定牌没有花色时不能白耗一次限一次机会、写「记录花色 undefined」。
    if (!judge?.card?.suit) return false;
    actor.usedMagicEye = true;
    actor.magicEyeSuit = judge.card.suit;
    line(state, actor, "回归魔眼");
    log(state, `${actor.name} 发动回归魔眼，判定牌为${judge.card.name}，记录花色 ${actor.magicEyeSuit}（显示在角色牌上）。`);
    return true;
  }

  // 受到与记录花色相同的实体牌伤害后，获得所有敌方角色各 1 张手牌。
  // 跨阵营交牌按 496 纪律：已有归属一律保留，都没有才标敌方原主；
  // 同一张牌 splice + push，绝不复制，入堆落点由 CardOwnership 统一判。
  function afterDamageTaken(state, actor, target, card, hpLoss, blockLoss = 0) {
    const owner = target;
    if (!owner?.magicEyeSuit || !has(owner, "回归魔眼") || stopped(owner)) return;
    // 600 真实命中口径：护甲全额吸收（hpLoss=0 但 blockLoss>0）也算「受到实体牌
    // 伤害」，与 594【魔后宝石】、581 拳斗杀 / 狂战标记、596 血刺一致；虚拟牌 /
    // 技能载荷仍由 entity(card) 挡掉。直接调 API 的历史实机不传 blockLoss，
    // 默认 0 时行为与旧版逐字等价。
    if (!entity(card) || !(hpLoss > 0 || blockLoss > 0)
        || card.suit !== owner.magicEyeSuit) return;
    const battle = state?.battle;
    const foes = (owner.side === "enemy" ? battle?.allies : battle?.enemies) || [];
    let n = 0;
    foes.forEach(u => {
      if (!u || u.hp <= 0 || u.side === owner.side) return;
      const given = vis(u)[0];
      if (!given) return;
      u.hand.splice(u.hand.indexOf(given), 1);
      if (!given.stolenFromUid && !given.originSide) given.stolenFromUid = u.uid;
      if (battle.animQueue) given._pendingDraw = true;
      owner.hand.push(given);
      // 684 角色间移牌统一挂点：接收者若是切尔西，【盗贼灵巧】逐张触发。
      window.NoaCharmSkills?.onHandGained?.(state, owner, u, [given]);
      window.BattleCards?.syncStatusCards?.(owner);
      battle.animQueue?.push({ type: "stealCard", fromUid: u.uid, fromSide: u.side,
        toUid: owner.uid, toSide: owner.side, count: 1, cards: [given] });
      window.BattleCards?.afterHandLost?.(battle, u);
      n += 1;
    });
    if (!n) return;
    line(state, owner, "回归魔眼");
    log(state, `${owner.name} 的回归魔眼触发，受到同花色实体牌伤害后获得所有敌方角色各1张手牌（共${n}张）。`);
  }

  // ⭐【魔后宝石】：敌方角色的回合结束阶段，若其本回合未用实体牌对持有者造成伤害，摸 1 张。
  // 命中记录写在 battle.einGemHits[回合角色 uid]（数组可存档），回合收口即清。
  function endTurn(state, unit) {
    const b = state?.battle;
    if (!b || !unit) return true;
    const hits = b.einGemHits?.[unit.uid] || [];
    units(state).filter(owner => owner.hp > 0 && owner.side !== unit.side && !stopped(owner)
      && window.RelicSystem?.hasEquipped?.(state, owner, "魔后宝石")).forEach(owner => {
      if (hits.includes(owner.uid)) return;
      window.BattleSystem?.draw?.(owner, 1, b);
      line(state, owner, "魔后宝石");
      log(state, `${owner.name} 的魔后宝石触发，${unit.name} 本回合未用实体牌对其造成伤害，摸1张牌。`);
    });
    if (b.einGemHits) delete b.einGemHits[unit.uid];
    return true;
  }
  function recordHit(state, actor, target, card) {
    const b = state?.battle;
    if (!b || !entity(card) || !target || !actor) return;
    const owners = units(state).filter(u => u.side !== actor.side
      && window.RelicSystem?.hasEquipped?.(state, u, "魔后宝石"));
    if (!owners.some(u => u.uid === target.uid)) return;
    (b.einGemHits ||= {});
    (b.einGemHits[actor.uid] ||= []);
    if (!b.einGemHits[actor.uid].includes(target.uid))
      b.einGemHits[actor.uid].push(target.uid);
  }

  // 【魔后刺剑】本回合淫气上限加成收口：属回合口径清理、不是技能发动，
  // 时停清空结束步骤时也必须执行（400 血之狂暴同款纪律）。
  function clearRapierBonus(unit) {
    if (unit?.ref !== "roman") unit.intentMaxBonus = 0;
  }

  // 贝丝妲在队伍里：把数据表里的 9 句对话转成 intro items（与 571 同款交换气泡）。
  function bestaIntro(ein, besta) {
    const tpl = (window.GameDataDemonCastleBoss || [])[0];
    const cast = { "艾恩": ein, "贝丝妲": besta };
    return (tpl?.specialDialogue || []).map(([who, text]) => ({ unit: cast[who], text }))
      .filter(item => item.unit && item.text);
  }
  return { isEin, marks, onSlashResolve, afterDamage, useMagicEye,
    afterDamageTaken, endTurn, recordHit, clearRapierBonus, bestaIntro };
})();
