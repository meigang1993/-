// 464 场景：指向线全量补齐（挂起态 / 直点角色标记 / 豁免态）。
module.exports = async ({ page, check }) => {
  const R = await page.evaluate(() => {
    const W = window, st = W.state, b = st.battle, P = W.BattleTargetLinePicker;
    const out = { hasPicker: !!P, cases: {}, exempt: {}, awaiting: {} };
    const clear = () => {
      b.locked = true; b.animQueue = []; b.targetLineHold = null;
      b.selectedCardIndex = null; b.selectedSkillCard = null;
      b.pendingTargetUid = null; b.pendingTargetUids = null;
      P.PROMPTS.forEach(([k]) => { delete b[k]; });
      P.AWAITING.forEach(([k]) => { delete b[k]; });
      window.render?.();
    };
    const actor = b.allies[0], target = b.allies[1] || b.enemies[0];
    const cases = [
      ["gerdaComfort", { unitUid: null }, "unitUid"],
      ["kaiichiShare", { unitUid: null, indexes: [0] }, "unitUid"],
      ["newMoonShare", { unitUid: null, count: 1, indexes: [] }, "unitUid"],
      ["millerShare", { unitUid: null, indexes: [], cards: [] }, "unitUid"],
      ["supportHandoff", { unitUid: null }, "unitUid"],
      ["ailengDrillPicker", { actorUid: null, card: {} }, "actorUid"],
      ["catherineStealPicker", { actorUid: null, targetUid: "x" }, "actorUid"],
      ["mieryulaBloodthirstPicker", { uid: null, cardName: "杀（普攻）" }, "uid"],
      ["wendyTutorPicker", { uid: null, cardName: "杀（普攻）" }, "uid"],
      ["pakikiGluttonyPicker", { unitUid: null, targets: [] }, "unitUid"],
      ["dimensionTransfer", { actorUid: null, targetUid: "x" }, "actorUid"],
      ["opheliaGuard", { actorUid: null, targetUid: "x" }, "actorUid"],
    ];
    for (const [key, prompt, field] of cases) {
      clear();
      const p = { ...prompt }; p[field] = actor.uid;
      b[key] = p;
      const hit = P.detect(b, target.uid);
      const ok = P.aim(st, target.uid);
      W.BattleEffects?.sync?.(st);
      const line = document.querySelector(".target-line");
      const ev = b.animQueue.filter(e => e.type === "targetLine");
      out.cases[key] = { ok, hit: !!hit, hold: !!b.targetLineHold,
        actor: actor.uid, dest: target.uid,
        name: ev[0]?.cardName, uid: ev[0]?.uid, to: ev[0]?.targetUid,
        clearHold: ev[0]?.clearHold, lines: ev.length,
        shown: !!(line && line.classList.contains("show")),
        flash: !!(line && line.classList.contains("flash")),
        enemy: !!(line && line.classList.contains("enemy-line")) };
    }
    // 不选角色态 / 标准选牌流程豁免
    clear();
    for (const k of ["mannyArmoryPicker", "noaCharmDiscard"]) {
      b[k] = { uid: actor.uid };
      out.exempt[k] = { aim: P.aim(st, target.uid), detect: P.detect(b, target.uid) };
      delete b[k];
    }
    b.selectedCardIndex = 0;
    out.exempt.standardCard = P.detect(b, target.uid);
    b.selectedCardIndex = null;
    // 6 个准备阶段直点角色标记
    for (const [key, name] of P.AWAITING) {
      clear(); b[key] = actor.uid;
      const hit = P.detect(b, target.uid), ok = P.aim(st, target.uid);
      const ev = b.animQueue.filter(e => e.type === "targetLine");
      out.awaiting[key] = { name, ok, hit: !!hit, hold: !!b.targetLineHold,
        cardName: ev[0]?.cardName, lines: ev.length };
    }
    clear(); b.locked = false;
    return out;
  });
  check("D1 12 类选角色挂起态：aim 命中、写 hold、推 1 条发动目标线、DOM 线显示且闪",
    R.hasPicker && Object.keys(R.cases).length === 12
    && Object.values(R.cases).every(x => x.ok && x.hit && x.hold
      && x.name && x.uid === "a0" && x.to === "a1"
      && x.clearHold === true && x.lines === 1
      && x.shown && x.flash && x.enemy === false), R.cases);
  check("D2 6 个准备阶段直点角色标记全部补线（技能名与登记表一致）",
    Object.values(R.awaiting).every(x => x.ok && x.hit && x.hold
      && x.name === x.cardName && x.lines === 1), R.awaiting);
  check("D3 不选角色态与标准选牌流程豁免，不重复画线",
    ["mannyArmoryPicker", "noaCharmDiscard"].every(k =>
      R.exempt[k].aim === false && !R.exempt[k].detect)
    && R.exempt.standardCard === null, R.exempt);
};
