window.GameUIBattleUnits = (U, I) => {
  const targeting = window.GameUIBattleTargeting;

  document.addEventListener("animationend", event => {
    if (event.animationName !== "deathFade"
      || !event.target.matches?.(".unit.death-anim")) return;
    const battle = window.state?.view === "battle" ? window.state.battle : null;
    const unitData = battle?.allies.concat(battle.enemies)
      .find(unit => unit.uid === event.target.dataset.target);
    if (!unitData?.deathAnimationPending || !event.target.isConnected) return;
    unitData.deathAnimationPending = false;
    // 637：一次死亡只播一次，动画起点随收尾清掉；复活类复位项也同步清。
    delete unitData.deathAnimStartedAt;
    window.render?.();
  });

  function unit(unitData, battle) {
    const active = battle.activeUid === unitData.uid ? "active-unit" : "";
    const broken = battle.lastArmorBreakUid === unitData.uid
      ? unitData.ai === "mechanical_bull_king" ? "defense-broken" : "armor-broken"
      : "";
    const thinking = battle.thinkingUid === unitData.uid ? "thinking" : "";
    const actor = BattleSystem.active(battle);
    const rawPickedCard = battle.selectedSkillCard || actor?.hand?.[battle.selectedCardIndex];
    const pickedCard = window.WithererSkills?.displayCard?.(actor, rawPickedCard) || rawPickedCard;
    const canTarget = targeting.targetAllowed(unitData, battle, actor, pickedCard);
    const shownHp = unitData.visualHp ?? unitData.hp;
    const isDead = shownHp <= 0 && !window.SakuraRisaSkills?.pendingRevival?.(unitData);
    const dead = isDead ? "dead" : "";
    if (!isDead) {
      delete unitData.deathShown;
      delete unitData.deathAnimationPending;
    }
    const deathAnim = isDead
      && (!unitData.deathShown || unitData.deathAnimationPending)
      ? "death-anim" : "";
    if (isDead && !unitData.deathShown) {
      unitData.deathShown = true;
      unitData.deathAnimationPending = true;
      // 637：记录死亡动画真实起点。整屏重建瞬间若 getAnimations() 还没拿到动画
      // 对象，preserveDeathAnim 用「当前时间 - 起点」续播，避免从 0% 重播。
      unitData.deathAnimStartedAt = performance.now();
    }
    const ready = targeting.prepareTargetReady(unitData, battle);
    const target = (canTarget || ready) && unitData.hp > 0 ? "selectable-target" : "";
    const chosen = battle.pendingTargetUid === unitData.uid || battle.comboPartnerUid === unitData.uid
      || battle.opheliaGuardUid === unitData.uid
      || (battle.pendingTargetUids || []).includes(unitData.uid) ? "chosen-target" : "";
    const sideClass = unitData.side === "enemy" ? "enemy" : "ally";
    const paralysisLock = unitData.skipPlayPhase && unitData.skipPlayReason === "麻痹"
      ? "has-paralysis-locked" : "";
    const stunLock = unitData.skipPlayPhase && unitData.skipPlayReason === "眩晕"
      ? "has-stun-locked" : "";
    const fullName = unitData.label ? `${unitData.name} ${unitData.label}` : unitData.name;
    return `<div class="unit ${sideClass}-unit ${active} ${broken} ${thinking} ${target} ${chosen} ${dead} ${deathAnim} ${paralysisLock} ${stunLock}" data-target="${U.esc(unitData.uid)}" aria-label="${U.esc(`${fullName}；${U.statTitle(unitData).replace(/\n/g, "；")}`)}">${unitBody(unitData, battle)}</div>`;
  }

  function unitSpeech(unitData, battle) {
    if (battle.speech?.global) return "";
    const line = battle.speech?.lines?.find(entry => entry.uid === unitData.uid)
      || (battle.speech?.uid === unitData.uid ? battle.speech : null);
    const dismiss = battle.speech?.dismissible ? ` data-dismiss-speech="1" title="点击关闭"` : "";
    return line?.text ? `<div class="unit-speech-bubble"${dismiss}>${U.esc(line.text)}</div>` : "";
  }

  function conquerMark(unitData) {
    const active = unitData?.ref === "aileng"
      && (unitData.skills || []).some(skill => skill.name === "征服欲望");
    return active
      ? `<span class="conquer-count" title="征服欲望：本回合造成伤害次数 ${unitData.ailengDamageHits || 0}/8">${Math.min(99, unitData.ailengDamageHits || 0)}</span>`
      : "";
  }

  // 标记徽章统一装进一个纵向弹性容器：此前每个徽章各自 absolute 定位，
  // 多个标记同时出现时会完全重叠（绿帽/粮食同位、炮弹/死亡音波同位、偶像/巨蛋/蓄力同位）。
  // 鬼牌标记 / 599 回归魔眼花色是头像中央的大圆牌，保持原定位，不并入此堆叠。
  function badgeStack(u) {
    const items = [
      I.greenHatMark(u), I.foodMark(u), I.rageMark(u), I.tankShellMark(u),
      I.missionMark(u), I.idolSuitMark(u), I.karunaSuitMark(u), I.domeSuitMark(u),
      I.artinaSuitMark(u), I.deathWaveSuitMark(u), I.mariaNumberMark(u),
      I.mariaBlessingMark(u), I.vulnerableMark(u),
    ].filter(Boolean);
    return items.length ? `<div class="mark-badges">${items.join("")}</div>` : "";
  }

  // 角色牌上的存储牌（移出游戏）要像三国杀角色牌上的「军/田/醇」一样公开可见：
  // 头像上挂「存×N」徽章，悬停列出牌名，避免玩家以为牌凭空消失了。
  function storedCardBadge(unitData) {
    const cards = window.BattleCharacterCardStorage?.cardsOf?.(unitData) || [];
    if (!cards.length) return "";
    const names = window.BattleCharacterCardStorage?.namesOf?.(cards) || "";
    const tip = `角色牌上的存储牌（移出游戏，不计入手牌，不能使用/打出/弃置）：${names}`;
    return `<span class="stored-card-badge" title="${U.esc(tip)}">存×${cards.length}</span>`;
  }

  function unitBody(unitData, battle) {
    const status = statusIcons(unitData);
    const intentMax = Math.min(99, Math.max(1, (unitData.stats?.bloodlust || 1) + (unitData.intentMaxBonus || 0) + (window.NoaSideEffectSkills?.intentMaxBonus?.(unitData) || 0)));
    const intent = `<span class="intent-flame ${(unitData.intent || 0) <= 0 ? "empty" : ""}" title="淫气：${unitData.intent || 0}/${intentMax}">${unitData.intent || 0}/${intentMax}</span>`;
    const moonSuits = (unitData.newMoonSuits || []).map(U.esc).join(" ");
    const moon = unitData.newMoonSuits?.length
      ? `<div class="target-mark moon-suits" title="新月之歌记录花色：${moonSuits}">${moonSuits}</div>`
      : "";
    const mimic = unitData.mimicName
      ? `<div class="target-mark mimic-name" title="模仿之音记录：${U.esc(unitData.mimicName)}">仿：${U.esc(unitData.mimicName)}</div>`
      : "";
    const relicTip = unitData.battleRelics?.map(name => RelicSystem.statText(name)).join("\n\n");
    const relics = unitData.battleRelics?.length
      ? `<span class="enemy-relic-badge" title="${U.esc(relicTip)}">饰×${unitData.battleRelics.length}</span>`
      : "";
    const marks = `${status}${moon}${mimic}${targetButtons(battle, unitData)}`;
    const gender = unitData.gender === "female" ? "♀" : unitData.gender === "male" ? "♂" : "";
    const count = (unitData.actionCount || 0)
      + (battle.activeUid === unitData.uid && battle.phase > 0 && battle.phase < 6 ? 1 : 0);
    const action = `<span class="action-count" title="本场行动数">${count}</span>`;
    const speech = unitSpeech(unitData, battle);
    return `<div class="unit-frame"><div class="unit-main ${unitData.side === "ally" ? "ally-main" : "enemy-main"}">${speech}${U.artBox(unitData, "unit-art", unitData.avatar || unitData.art, unitData.face)}${badgeStack(unitData)}${I.jokerSuitMark(unitData)}${I.magicEyeSuitMark(unitData)}${conquerMark(unitData)}${action}${unitData.label ? `<span class="duplicate-label">${U.esc(unitData.label)}</span>` : ""}${gender ? `<span class="gender-mark">${gender}</span>` : ""}${relics}${storedCardBadge(unitData)}${marks}${intent}<span class="hand-count unit-hand"><i></i>${U.realHandCount(unitData)}/${U.handLimit(unitData)}<i></i></span>${battle.thinkingUid === unitData.uid ? `<span class="thinking-label">思考中</span>` : ""}</div>${U.combatBar(unitData)}</div><div class="unit-name"><b>${U.esc(unitData.name)}</b></div>`;
  }

  if (!window.GameUIBattleUnitStatus) throw new Error("[ui-battle-units-status] 模块未装配：ui-battle-units-status.js 必须先于 ui-battle-units.js 加载");
  const { statusIcons } = window.GameUIBattleUnitStatus(U);

  function targetButtons(battle, unitData) {
    if (battle.comboPartnerUid === unitData.uid) return `<div class="target-mark">配合</div>`;
    if ((battle.pendingTargetUids || []).includes(unitData.uid))
      return `<div class="target-mark">${battle.mantisExtraPickable
        ? (battle.pendingTargetUids[1] === unitData.uid ? "额外" : "目标")
        : "锁魂"}</div>`;
    return battle.pendingTargetUid === unitData.uid ? `<div class="target-mark">目标</div>` : "";
  }

  function activeInfo(state) {
    const battle = state.battle;
    const shown = BattleSystem.active(battle);
    if (!shown) return `<aside class="active-info"><span class="muted">暂无行动角色</span></aside>`;
    const reference = state.chars.find(character => character.id === shown.ref);
    if (reference && window.RelicSystem) reference.relicStats = RelicSystem.statsOf(state, reference.id);
    const skillSource = shown.side === "ally" && reference
      ? { ...reference, ...shown, skills: shown.skills || reference.skills }
      : shown;
    const skills = U.skillsOf(skillSource)
      .filter(skill => skill.source !== "relic" && skill.source !== "derived")
      .map((skill, index) => {
        const skillState = U.skillState(shown, skill, battle);
        return U.skillName(
          skill, index, skillState.usable, battle.selectedSkillCard?.name === skill.card?.name,
          true, shown.side === "ally" && skill.type === "active" && !skillState.usable,
          skillState, shown
        );
      });
    const mimic = shown.mimicName
      ? `<div class="target-mark mimic-name" title="模仿之音记录：${U.esc(shown.mimicName)}">仿：${U.esc(shown.mimicName)}</div>`
      : "";
    return `<aside class="active-info">${skills.length ? `<div class="skill-list active-skills">${skills.join("")}</div>` : ""}<div class="active-portrait-shell" data-active-info="${U.esc(shown.uid)}" role="button" tabindex="0" aria-label="查看${U.esc(shown.name)}角色详情">${U.artBox(shown, "portrait large", shown.art, shown.face || shown.name[0])}${badgeStack(shown)}${I.jokerSuitMark(shown)}${I.magicEyeSuitMark(shown)}${conquerMark(shown)}${mimic}${storedCardBadge(shown)}<span class="hand-count unit-hand"><i></i>${U.realHandCount(shown)}/${U.handLimit(shown)}<i></i></span></div>${U.combatBar(shown)}</aside>`;
  }

  return { unit, activeInfo };
};
