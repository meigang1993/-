// 581 黑暗之力暗属性攻击特效：贝丝妲用黑色【杀】发动【黑暗之力】时，
// 从行动者头像向目标飞出一道紫黑暗刃（带拖尾与「暗」符），命中处扩散暗环。
// 与 472 技能图标飞行同用 BattleEffectUtils 的 center/锚点自愈（566 重绘口径），
// 不画指向线、不飞牌面，478「一次发动一条线」与 383 纪律均不受影响。
window.BattleDarkAttackFX = (() => {
  const U = window.BattleEffectUtils;
  const FLY_MS = 340;
  function points(event) {
    const from = U.unitArt(event.uid);
    const to = U.targetArt(event.targetUid) || U.publicZone();
    return from && to ? { from: U.center(from), to: U.center(to) } : null;
  }
  async function play(event, active = () => true) {
    const pts = points(event);
    if (!pts || !active()) return false;
    const el = document.createElement("div");
    el.className = `dark-attack-fx${event.side === "enemy" ? " enemy-dark" : ""}`;
    el.innerHTML = '<i class="dark-attack-core"></i><i class="dark-attack-trail"></i><i class="dark-attack-rune">暗</i>';
    document.body.appendChild(el);
    el.style.left = `${pts.from.x}px`;
    el.style.top = `${pts.from.y}px`;
    U.stampCssTiming?.(el);
    await U.nextFrame();
    if (!active()) { el.remove(); return true; }
    const dx = pts.to.x - pts.from.x, dy = pts.to.y - pts.from.y;
    el.style.setProperty("--dx", `${dx}px`);
    el.style.setProperty("--dy", `${dy}px`);
    await U.runAnim(el, [
      { transform: "translate(-50%,-50%) scale(.4) rotate(-20deg)", opacity: 0 },
      { transform: "translate(-50%,-50%) scale(1) rotate(-20deg)", opacity: 1, offset: .18 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.2) rotate(-20deg)`, opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(2) rotate(-20deg)`, opacity: 0 },
    ], { duration: FLY_MS, easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" });
    el.remove();
    return true;
  }
  return { play, FLY_MS };
})();
