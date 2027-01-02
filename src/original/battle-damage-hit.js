window.BattleDamageHit = ({
  deps, ctx, lifecycle, getTriggers, logSource,
}) => {
  function hitWithoutDodge(state, actor, target, amount, source, card) {
    const effectiveActor =
      window.NonokaLokiSkills?.sourceActor?.(state.battle, actor, card) || actor;
    // 488 精灵忍者【替身术】：即将受到实体牌或虚拟牌伤害时弃牌防止此伤害。
    if (window.DemonCastleSkills?.preventIncomingDamage?.(state, target, card, actor))
      return { dodged: false, hpLoss: 0 };
    if (card?._extraSlashResolution && !card._extraSlashTextQueued) {
      ctx.queueSlashText(state, actor, target, card);
      card._extraSlashTextQueued = true;
    }
    if (window.MannySkills?.transferSlash?.(
      state, actor, target, amount, source, card)) {
      return { dodged: false, hpLoss: 0 };
    }
    if (!card?.skipDamageModify
      && window.BertisGerlotSkills?.queueHeadshot?.(
        state, actor, target, amount, source, card, () => {
          hitWithoutDodge(state, actor, target, amount, source, card);
          lifecycle.finalizeDamage(state);
          window.FloraCarlosSkills?.queueSpeedAssaultSettlement?.(state, card);
          ctx.checkEnd(state);
        })) return { dodged: false, hpLoss: 0 };
    amount = card?.skipDamageModify
      ? amount
      : window.BertisGerlotSkills?.modifyIncomingDamage?.(
        state, actor, amount, card) ?? amount;
    // 【极速射线】在统一命中出口翻倍，避免攻击流程里再乘一次。
    if (!card?.skipDamageModify) amount = window.TenriInstituteSkills?.modifyIncomingDamage?.(
      state, actor, target, amount, card) ?? amount;
    if (ctx.checkDefeat(state) || state.battle?.locked) {
      return { dodged: false, hpLoss: 0 };
    }
    ctx.holdVisual(target);
    const beforeBlock = target.block;
    const blocked = card.ignoreBlock ? 0 : Math.min(target.block, amount);
    const remain = amount - blocked;
    // skipCriticalFx：技能生成的虚拟牌（如机尾机枪的虚拟【机枪扫杀】）只造成技能伤害，
    // 不应套用普通杀牌的暴击表现（放大飘字 + 额外粒子）。
    const critical = deps.isKillCard(card) && amount >= 5 && !card.skipCriticalFx;
    const damageTypes =
      window.BattleDamageAttributes?.resolve(card, source, effectiveActor)
      || ["physical"];
    const attackType =
      window.BattleDamageAttributes?.attackType?.(card, source, actor)
      || "physical";
    // groupHit：本次伤害属于群体结算（机枪扫杀/流星杀/魔王军入侵…）中的一段。
    // 群体结算逐个目标推进，若中途打死人就整段停 760ms 播死亡动画，扫射会被
    // 硬生生切成 N 截（实测每个死亡目标多耗约 700ms）。死亡表现本身是 CSS
    // 动画（.unit.dead.death-anim / deathFade 720ms），由渲染独立驱动，不依赖
    // 队列停顿，故中段死亡不再阻塞；仅最后一段仍保留停顿，保证收尾能看到阵亡。
    const effectMeta = {
      damageTypes,
      effectCritical: critical,
      attackType,
      magicDamage: attackType === "magic",
      hybridAttack: !!card.hybridAttack,
      groupHit: !!(card?.sweep || card?.allTargets || card?.aoeLineShown),
    };
    state.battle.lastHitUid = target.uid;
    state.battle.hitFxId += 1;
    const defense = window.EnemySkills?.absorbDefense?.(
      state, target, remain, effectMeta) || { absorbed: 0, rest: remain };
    const hpLoss = defense.rest;
    const hpBefore = target.hp;
    target.block -= blocked;
    // 620 【削命毒花】：单体杀造成的伤害改为削减生命最大值；不转换时照旧扣血。
    // 628："zero" = 上限归零即死，压过复活/防死类技能（否则六体女尸白扣女体、
    // 丽莎/食尸鬼挂待复活后按 0 上限复活成 0 血），仍走标准 markDefeated 结算。
    const slashCap = window.DemonCastleMavicaSkills?.convertSlashDamage?.(
      state, effectiveActor, target, card, hpLoss, blocked);
    if (!slashCap) window.BattleHpValue.applyDamage(target, hpLoss);
    if (slashCap !== "zero")
      window.SakuraRisaSkills?.preventDeath?.(state, target);
    window.FloraCarlosSkills?.recordSpeedAssaultHit?.(
      state, card, target, hpBefore, hpLoss);
    window.BattleStats?.damage?.(
      state.battle, effectiveActor, target, Math.min(hpBefore, hpLoss), hpBefore);
    const armorBreak = beforeBlock > 0 && target.block === 0;
    const finalVisual = ctx.visualOf(target);
    const armorEffectMeta = blocked && !remain ? effectMeta : null;
    const damageEffectMeta = hpLoss ? effectMeta : null;
    ctx.pushFloat(
      state.battle, target.uid, armorBreak ? "armor-break" : "armor",
      blocked, false, 0, { visualBlock: finalVisual.visualBlock },
      null, armorEffectMeta);
    ctx.pushFloat(
      state.battle, target.uid, "damage", hpLoss, critical,
      blocked || defense.absorbed ? 150 : 0, finalVisual,
      card?.comboPartnerUid ? "组合进攻" : null, damageEffectMeta);
    card.lastHpLoss = hpLoss;
    card.totalHpLoss = (card.totalHpLoss || 0) + hpLoss;
    const resultText = defense.absorbed && !hpLoss
      ? `防御系统抵消${defense.absorbed}，未伤及本体`
      : `造成${hpLoss}伤害（护甲抵消${blocked}${defense.absorbed ? `，防御系统抵消${defense.absorbed}` : ""}）`;
    if (armorBreak) state.battle.lastArmorBreakUid = target.uid;
    window.BattleLog.add(
      state, `${logSource(effectiveActor, source)}对${target.name}${resultText}。`);
    window.GuardKellySkills?.afterHit?.(
      state, actor, target, card);
    if (!card?.noAfterDamageTriggers) {
      getTriggers().afterDamage(
        state, effectiveActor, target, card, hpLoss, blocked, actor);
    } else if (hpLoss) {
      // 时停：【以牙还牙】归属 target（邦迪），被时停时不发动。
      // 此处是 noAfterDamageTriggers 分支，不经过通用触发链，需单独判。
      if (!window.MieryulaTimeStop?.isSkillDisabled?.(target))
      window.BondiSkills?.afterDamage?.(
        state, effectiveActor, target, card, hpLoss);
    }
    lifecycle.markDefeated(state, target);
    ctx.checkDefeat(state);
    const extra = window.BattleDamageRelics.resolveEdisSwordHit(
      state, actor, target, amount, card, hitWithoutDodge);
    window.FloraCarlosSkills?.queueSpeedAssaultSettlement?.(state, card);
    lifecycle.flushAfterDamage(state);
    return {
      dodged: false,
      hpLoss: hpLoss + (extra?.hpLoss || 0),
      blockLoss: blocked + (extra?.blockLoss || 0),
    };
  }

  return { hitWithoutDodge };
};
