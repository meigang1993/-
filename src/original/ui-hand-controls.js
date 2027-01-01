// 手牌区控件（各模式提示与按钮）：从 ui-hand-view.js 拆出，保持对外行为完全一致。
// selectionTip 由主文件注入，加载期零副作用；缺文件时主文件显式抛错。
window.GameUIHandControls = ({ selectionTip }) => {
  function renderControls(context, U) {
    const { battle, actor, modes, picks, needDiscard, pickedCard, picked, ready, disabled } = context;
    if (battle.chelseaPhantomChoice) {
      return `<span class="discard-prompt">怪盗神影手（摸牌阶段）：发动则少摸一半牌，随后指定1至4名敌方各获得其一张手牌，所得【杀】牌不消耗淫气；跳过则摸正常牌数。</span><button data-chelsea-phantom-use="1">发动</button><button class="ghost" data-chelsea-phantom-skip="1">跳过（不发动，正常摸牌）</button>`;
    }
    // 700【命运邪眼】：不弹遮罩弹窗，判定牌生效前直接在埃米尔的手牌区点一张
    // 已有手牌打出替换之；提示条只负责说明与「不发动」，与次元转移 / 神影手
    // 的手牌区选牌同口径。点牌由 BattleActionHandBindings 分流到 pickFromHand。
    if (modes.fateEye) {
      const p = battle.fateEyePrompt, j = battle.judgement;
      // 702：判定弹窗已翻开原判定牌，提示条同步点名，玩家能确认后再决定改判。
      const shown = j?.fateEyePending
        ? `当前判定牌 ${U.esc(j.suit || "")}${U.esc(j.name || "")}，` : "";
      // 710：提示条与判定弹窗同源标出「状态牌 / 技能」，玩家能确认是哪一种判定。
      const label = window.BattleJudgeSource?.labelOf?.(p?.skill)
        || `${U.esc(p?.skill || "判定")}判定`;
      return `<span class="discard-prompt">命运邪眼：${U.esc(label)}生效前，${shown}从${U.esc(actor.name)}的手牌区点一张已有手牌打出替换之；不发动则原判定牌照常生效。</span><button class="ghost" data-fate-eye-skip="1">不发动</button>`;
    }
    if (battle.chelseaPhantomHand) {
      const p = battle.chelseaPhantomHand, picks = p.picks || 0;
      if (p.stage === "pick") {
        const victim = battle.allies.concat(battle.enemies).find(u => u.uid === p.targetUid);
        return `<span class="discard-prompt">怪盗神影手：已获得 ${picks} 张，正从【${U.esc(victim?.name || "敌方角色")}】的手牌中选择1张（每名敌方角色只取1张）。</span>`;
      }
      const chosen = (p.victims || []).map(uid =>
        battle.allies.concat(battle.enemies).find(u => u.uid === uid)?.name || uid);
      const tip = chosen.length ? `已选 ${chosen.length}/4 名：${U.esc(chosen.join("、"))}；点已选敌人可取消` : "点击敌方角色选择目标";
      return `<span class="discard-prompt">怪盗神影手：${tip}；选择1至4名敌方角色后统一发动，各获得其一张手牌，所得【杀】牌不消耗淫气。</span><button data-chelsea-phantom-confirm="1" ${chosen.length ? "" : "disabled"}>选择/确定（发动）</button><button class="ghost" data-chelsea-phantom-done="1">放弃</button>`;
    }
    if (modes.borrowChoice) {
      const useSlash = battle.handReveal.mode === "borrowSlashChoice";
      return `<span class="discard-prompt">借刀杀人：从${U.esc(actor.name)}的手牌区选择${useSlash ? "实际使用的单体杀牌" : "要获得的1张手牌"}。</span>`;
    }
    if (modes.ailengDrill) {
      return `<span class="discard-prompt">战斗演练：${U.esc(actor.name)}使用了${U.esc(battle.ailengDrillPicker?.card?.name || "卡牌")}，点击一名队友将这张牌交给TA。</span><button data-aileng-drill-skip="1">不交</button>`;
    }
    if (modes.catherineSteal) {
      const victim = battle.allies.concat(battle.enemies)
        .find(unit => unit.uid === battle.catherineStealPicker?.targetUid);
      return `<span class="discard-prompt">窃取：已指定${U.esc(victim?.name || "敌方角色")}，请点击一名我方角色接收其手牌。</span><button data-catherine-receiver-skip="1">放弃</button>`;
    }
    if (modes.mieryulaBloodthirst) {
      return `<span class="discard-prompt">渴血杀戮：已选择${U.esc(battle.mieryulaBloodthirstPicker?.cardName || "杀牌")}，请点击一名敌方角色，视为使用一张该牌名的虚拟牌（不消耗淫气）。</span><button data-mieryula-skip="1">不发动</button>`;
    }
    if (modes.wendyTutor) {
      return `<span class="discard-prompt">解答迷惑：已选择${U.esc(battle.wendyTutorPicker?.cardName || "战术牌")}，点击一名队友交给TA，或点击${U.esc(actor.name)}自己加入其手牌。</span>`;
    }
    if (modes.dimensionTransfer) {
      const pickedCost = battle.dimensionTransfer?.costIndex != null;
      // 非锁定技：玩家必须能明确选择「不发动」。按钮与提示文案都写明后果，
      // 避免原来只写「放弃发动」时被当成选牌流程中的取消操作。
      return `<span class="discard-prompt">次元转移：${pickedCost ? "已选择黑色牌，请点击一名敌方角色承受本次伤害（不能选伤害来源本人）" : "请先从手牌中选择1张黑色牌"}；也可跳过（不发动），本次伤害仍由原目标承受。</span><button data-dimension-transfer-skip="1" title="不发动次元转移，本次伤害仍由原目标承受">跳过（不发动）</button>`;
    }
    if (modes.kaiichiShare) {
      return `<span class="discard-prompt">半魅魔血：已选${picks.kaiichi.length}/${battle.kaiichiShare.maxCount}张，选择至多3张后点击一名队友一次性交出。</span><button data-kaiichi-share-skip="1">不交</button>`;
    }
    if (modes.cadicisShare) {
      return `<span class="discard-prompt">指挥官责任：点击${U.esc(actor.name)}的一张手牌交给目标，还需交出${battle.cadicisResponsibility.remaining || 1}张。</span><button data-cadicis-responsibility-skip="1">不交</button>`;
    }
    if (modes.share) {
      return `<span class="discard-prompt">新月之歌：已选${picks.share.length}/${battle.newMoonShare.count}张，选满后点击一名其他我方角色交出，或不交。</span><button data-new-moon-skip="1">不交</button>`;
    }
    if (modes.romanRage) {
      // 402：单档发动 + 不发动。判据每次 render 都按当前 hp 重算 —— 生命值
      // 未满时置灰，挂起期间恢复为满血后下一次重绘自动解除置灰。
      const st = window.RomanSkills?.rageOptionState?.(actor);
      // 404：按钮只留「发动」2 字（原长标签挤占弹窗）；实时 X / 代价全部
      // 迁到 title 悬停提示，玩家仍能看清「保留几张杀、淫气上限 +几」。
      const label = "发动";
      const tip = `损失${st?.loss ?? 0}点生命值，弃置${st?.discardCount ?? 0}张非【杀】牌；`
        + `保留${st?.keepKills ?? 0}张【杀】·淫气上限+${st?.bonus ?? 0}`;
      return `<span class="discard-prompt">血之狂暴：损失当前50%生命值，弃置所有非【杀】牌手牌；本回合淫气上限+X并重置淫气（X为保留的【杀】牌数）。生命值未满时不可发动。手牌区红色角标「将弃置」的牌会在发动时弃掉。</span><button data-roman-rage="0" ${st?.disabled ? "disabled" : ""} title="${tip}">${label}</button><button class="ghost" data-roman-rage-skip="1">不发动</button>`;
    }
    if (modes.millerShare) {
      return `<span class="discard-prompt">收获分享：已选${picks.miller.length}/${needDiscard}张，点队友交出，或直接弃置。</span><button data-miller-discard="1" ${picks.miller.length ? "" : "disabled"}>直接弃置</button>`;
    }
    if (modes.gerdaComfort) {
      return `<span class="discard-prompt">萌虎慰劳：点击一名其他队友，双方各摸2张牌；也可以放弃。</span><button data-gerda-comfort-skip="1">放弃</button>`;
    }
    if (modes.karunaBubble) {
      const name = U.esc(battle.karunaBubble?.card?.name || "牌");
      return `<span class="discard-prompt">记忆泡泡：将刚使用的${name}放入泡泡手牌区？</span><button data-karuna-bubble-store="1">放入</button><button class="ghost" data-karuna-bubble-skip="1">放弃</button>`;
    }
    if (modes.hammer) {
      return `<span class="discard-prompt">霹雳之锤：点击一张手牌弃置，令刚被闪抵消的杀强制造成伤害。</span><button class="ghost" data-cancel-hammer="1">放弃发动</button>`;
    }
    if (modes.discard) {
      return `<span class="discard-prompt">${context.discardTip} 已选${picks.discard.length}/${needDiscard}</span><button data-confirm-discard="1" ${picks.discard.length >= needDiscard && needDiscard > 0 ? "" : "disabled"}>确认弃置</button>`;
    }
    // 【支援】仁德式分牌：牌已使用离手，只做「选 1 张手牌 → 点队友」两步，
    // 点队友即交出，不再有「选中出牌源 + 确定 / 取消」的确认界面。
    if (modes.supportHandoff) {
      const chosen = battle.supportCardIndex != null
        ? `已选【${U.esc(actor.hand[battle.supportCardIndex]?.name || "手牌")}】，` : "先从手牌区选任意1张要交出的牌，";
      return `<span class="discard-prompt">支援（已使用）：${chosen}再点击一名其他友方角色交给TA；两步即完成，无需「确定」。</span><button class="ghost" data-support-handoff-skip="1">不交</button>`;
    }
    if (picked) {
      const label = pickedCard?.targetless || context.handChoice || pickedCard?.comboAttack ? "使用" : "确定";
      return `<button data-confirm-target="1" ${ready && !battle.locked ? "" : "disabled"}>${label}</button><button class="ghost" data-cancel-target="1" ${disabled}>取消</button><span class="muted">${selectionTip(context)}</span>`;
    }
    if (modes.queenDecreeStart) {
      return `<button data-skip-extract="1">跳过兽女王之命</button><span class="muted">准备阶段：点击一名其他我方角色发动兽女王之命（跳过本回合出牌阶段，回合结束时令其获得一个额外回合），或跳过继续结算。</span>`;
    }
    if (modes.fusedGirlSwoop) {
      return `<button data-skip-extract="1">跳过尸鬼飞袭</button><span class="muted">准备阶段：可点技能栏【尸鬼飞袭】再指定一名敌方角色发动，随机造成0倍、1倍或2倍攻击力伤害（各三分之一）；或跳过进入出牌阶段。</span>`;
    }
    if (modes.bloodWallStart) {
      const p = window.MuzanSkills?.previewBloodWall?.(actor) || {};
      const kills = p.kills?.length || 0, loss = p.loss || 0;
      // 404：非锁定技「发动」按钮只留 2 字，实时代价 / 收益全部迁到 title，
      // 每次 render 按当前 hp 与手牌重算（挂起期间掉血 / 【杀】被弃掉都实时
      // 同步）；结算入口 activateBloodWall 再复核一次，置灰按钮无法绕过。
      const tip = `损失${loss}点生命值，弃置${kills}张【杀】牌；`
        + `我方全体存活角色各获得${loss}点护甲`
        + (p.canActivate ? "" : "（当前无【杀】牌或自损会致死，不可发动）");
      // 386 次元转移同口径：「不发动」也要写明放弃后的后果，别让玩家猜。
      const skipTip = "不发动尸鬼术血墙：保留全部手牌、不损失生命值，直接进入出牌阶段";
      return `<span class="discard-prompt">尸鬼术血墙：弃置所有【杀】牌（${kills}张），损失${loss}点生命值，我方全体获得${loss}点护甲。</span>`
        + `<button data-muzan-wall-use="1" ${p.canActivate ? "" : "disabled"} title="${tip}">发动</button>`
        + `<button class="ghost" data-muzan-wall-skip="1" title="${skipTip}">跳过（不发动）</button>`;
    }
    if (modes.speedStart) {
      const phase = battle.phase === 6 ? "结束阶段" : "准备阶段";
      return `<button data-skip-extract="1">跳过神速之袭</button><span class="muted">${phase}：点击敌方角色可发动神速之袭，或跳过继续结算。</span>`;
    }
    if (modes.extractStart) {
      return `<button data-skip-extract="1">跳过榨取</button><span class="muted">准备阶段：可发动榨取精华，或跳过进入出牌阶段。</span>`;
    }
    if (modes.mimicStart) {
      return `<button data-skip-extract="1">跳过模仿</button><span class="muted">准备阶段：可发动模仿之音，或跳过进入下一阶段。</span>`;
    }
    return `<button data-end-play="1" ${disabled}>结束出牌</button>`;
  }
  return { renderControls };
};
