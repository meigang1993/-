// 【技能图标飞行】472：技能牌发动时从行动者头像飞出技能图标到目标 / 公共区。
// 383 纪律仍然成立——技能牌不飞「牌面」（.flying-card），这里飞的是技能图标徽章；
// 指向线由 BattleEffectTargetLine 在同一事件里画，天然「图标飞行 + 指向线」成对。
window.BattleSkillIconFlight = U => {
  const { center, unitArt, targetArt, publicZone, runAnim, nextFrame } = U;
  const FLY_MS = 320;
  const EASE = "cubic-bezier(.16,1,.3,1)";
  let seq = 0;
  const done = (card) => !!card?._skillIconFlightDone;
  function badge(icon, enemy) {
    const el = document.createElement("div");
    el.className = `skill-icon-flight kind-${icon.kind}${enemy ? " enemy-icon" : ""}`;
    el.dataset.skillIcon = icon.text;
    el.dataset.skillName = icon.name;
    el.innerHTML = `<span class="skill-icon-glyph">${icon.html}</span>`;
    document.body.appendChild(el);
    return el;
  }
  // 起点 / 终点都用与指向线相同的 center()，保证图标沿线飞行。
  function points(event) {
    const from = unitArt(event.uid);
    const uids = Array.isArray(event.targetUids) && event.targetUids.length
      ? event.targetUids : [event.targetUid].filter(Boolean);
    const to = uids.map(uid => targetArt(uid)).find(Boolean) || publicZone();
    return from && to ? { from: center(from), to: center(to) } : null;
  }
  async function fly(state, event, active = () => true) {
    const icon = event.iconHtml
      ? { name: event.cardName || "技能", text: event.icon || "⭐",
        html: event.iconHtml, kind: event.iconKind || "passive" }
      : window.BattleSkillIcon?.of?.(event.card || {}, null) || null;
    const pts = icon && points(event);
    if (!pts || done(event.card)) return false;
    const el = badge(icon, !!event.enemyLine);
    if (event.card) event.card._skillIconFlightDone = true;
    (window.__skillIconFlights ||= []).push({
      name: icon.name, icon: icon.text,
      uid: event.uid, targetUid: event.targetUid || null,
    });
    el.style.left = `${pts.from.x}px`;
    el.style.top = `${pts.from.y}px`;
    window.BattleFX?.cardMove?.();
    await nextFrame();
    if (!active()) { el.remove(); return true; }
    const dx = pts.to.x - pts.from.x, dy = pts.to.y - pts.from.y;
    await runAnim(el, [
      { transform: "translate(-50%,-50%) scale(.55)", opacity: 0 },
      { transform: "translate(-50%,-50%) scale(1.15)", opacity: 1, offset: .35 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.9)`, opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.35)`, opacity: 0 },
    ], { duration: FLY_MS, easing: EASE, fill: "forwards" });
    el.remove();
    return true;
  }
  return { fly, badge, points, FLY_MS, done };
};
