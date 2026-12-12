// 462 实机场景 A/B/C：450 剧情按钮与殿堂兑换、450/400 X 关闭对照、453 派生资格。
module.exports = async H => {
  const { hall, arm, info, adv, nursery, check, collect } = H;

  // ── A. 450 剧情按钮 → 开放两角色兑换 → 两个殿堂按钮 ──
  {
    const { page, errors } = await hall(H.browser);
    const a = await arm(page, `state.view="hall";state.hallModal=null;state.battle=null;state.explore=null;
      state.defeatedElites=["tenri_merged_ghouls"];state.flags=state.flags||{};
      delete state.flags.muzanGhoulUnlockSeen;delete state.flags.muzanGhoulUnlocked;delete state.flags.fusedGirlShopOpen;
      state.chars.find(c=>c.id==="muzan").locked=true;state.chars.find(c=>c.id==="fused_girl").locked=true;
      state.resources.essence=400;`);
    const d = await adv(page);
    await page.locator("[data-adv-skip]").click(); await page.waitForTimeout(120);
    const e = await adv(page);
    check("A1 450 击败领主回大厅弹 14 行剧情，首句罗卡尔、结尾按钮可点",
      a.modal === "muzanGhoulUnlock" && d.total === 14 && d.speaker === "罗卡尔"
      && d.progress === "1 / 14" && !d.end && e.end?.attr === "data-muzan-ghoul-unlock-complete"
      && e.end.text === "开放无零兑换" && !e.end.disabled, { a, d, e });
    await page.locator("[data-muzan-ghoul-unlock-complete]").click();
    await page.waitForTimeout(420);
    const s = await info(page), cards = await nursery(page);
    check("A2 点结尾按钮：双 flag 写入 / 两条开放战报 / 弹窗关闭 / 角色仍待兑换",
      s.modal === null && s.flags.muzanGhoulUnlockSeen && s.flags.muzanGhoulUnlocked
      && s.chars.muzan.locked && s.chars.fused_girl.locked
      && s.log.some(x => x.includes("鬼舞辻无零已在孕育殿堂开放兑换"))
      && s.log.some(x => x.includes("合成少女已在孕育殿堂自动开放兑换")), { s });
    check("A3 453 资格由剧情自动派生：殿堂同时出现无零(120)/合成少女(110)两张可点卡片",
      cards.length === 2 && cards.some(c => c.btn?.id === "muzan" && !c.btn.disabled)
      && cards.some(c => c.btn?.id === "fused_girl" && !c.btn.disabled)
      && cards.some(c => c.hint.includes("×120")) && cards.some(c => c.hint.includes("×110")), cards);
    await page.locator('[data-unlock="muzan"]').click(); await page.waitForTimeout(300);
    await page.locator('[data-unlock="fused_girl"]').click(); await page.waitForTimeout(300);
    const u = await info(page);
    check("A4 真实点两个兑换按钮：各扣 120/110 宝珠、两角色入队、hp 回满",
      u.essence === 170 && !u.chars.muzan.locked && !u.chars.fused_girl.locked
      && u.chars.muzan.hp === 72 && u.chars.fused_girl.hp === 42
      && u.log.filter(x => x.includes("孕育完成")).length === 2, u);
    collect(errors); await page.close();
  }

  // ── B. 464 用户指令：450 点 X 关闭等价完成事件（与 400/458 统一口径） ──
  {
    const { page, errors } = await hall(H.browser);
    await arm(page, `state.view="hall";state.hallModal=null;state.battle=null;state.explore=null;
      state.defeatedElites=["tenri_merged_ghouls"];state.flags=state.flags||{};
      delete state.flags.muzanGhoulUnlockSeen;delete state.flags.muzanGhoulUnlocked;
      state.chars.find(c=>c.id==="muzan").locked=true;`);
    const b1 = await info(page);
    await page.locator(".villa-modal [data-close-modal]").click(); await page.waitForTimeout(300);
    const b2 = await info(page);
    // 463：400 罗曼已注册进 X 完成表（点 X 等价完成），450 无零仍保持重弹口径。
    check("B1 450 点 X 等价完成事件：双 flag 写入、弹窗关闭、开放两条兑换（464 用户指令）",
      b1.modal === "muzanGhoulUnlock" && b2.modal === null
      && b2.flags.muzanGhoulUnlockSeen === true
      && b2.flags.muzanGhoulUnlocked === true
      && b2.chars.muzan.locked
      && (b2.log || []).some(x => x.includes("鬼舞辻无零已在孕育殿堂开放兑换"))
      && (b2.log || []).some(x => x.includes("合成少女已在孕育殿堂自动开放兑换")),
      { b1, b2 });
    collect(errors); await page.close();
  }

  // ── C. 453 资格边界 / 未开放拒绝 / 老档兼容 / 解锁提示 ──
  {
    const { page, errors } = await hall(H.browser);
    const c = await page.evaluate(async () => {
      const st = window.state, F = window.FusedGirlUnlock;
      st.flags = st.flags || {};
      delete st.flags.muzanGhoulUnlocked; delete st.flags.fusedGirlShopOpen;
      st.chars.find(x => x.id === "muzan").locked = true;
      st.chars.find(x => x.id === "fused_girl").locked = true;
      st.resources.essence = 400;
      const notOpen = F.isEligible(st), openShop = F.openShop(st);
      const rejected = await window.ServerCore.call("unlockChar", { id: "fused_girl" }, st);
      const afterReject = { ok: rejected.ok, essence: st.resources.essence,
        locked: st.chars.find(x => x.id === "fused_girl").locked };
      st.chars.find(x => x.id === "muzan").locked = false;
      const oldSave = F.isEligible(st);
      st.chars.find(x => x.id === "muzan").locked = true;
      st.flags.muzanGhoulUnlocked = true;
      const byFlag = F.isEligible(st);
      const accepted = await window.ServerCore.call("unlockChar", { id: "fused_girl" }, st);
      return { notOpen, openShop, afterReject, oldSave, byFlag,
        accepted: accepted.ok, essence: st.resources.essence,
        hints: ["muzan", "fused_girl", "ivandi"].map(k => window.GameData.unlockHints[k]) };
    });
    const hidden = await page.evaluate(() => {
      const st = window.state;
      st.chars.find(x => x.id === "muzan").locked = true;
      st.chars.find(x => x.id === "fused_girl").locked = true;
      st.flags = st.flags || {};
      delete st.flags.muzanGhoulUnlocked; delete st.flags.fusedGirlShopOpen;
      st.view = "nursery"; window.render?.();
      return !document.body.innerText.includes("合成少女");
    });
    check("C1 453 未开放：资格 false / 殿堂不显示 / ServerCore 拒绝且不扣宝珠",
      !c.notOpen && !c.openShop && hidden && !c.afterReject.ok
      && c.afterReject.essence === 400 && c.afterReject.locked, c);
    check("C2 453 老档兼容两条路径 + 前置 flag 路径可兑换、三条 unlockHints 齐备",
      c.oldSave && c.byFlag && c.accepted && c.essence === 290
      && c.hints.every(Boolean) && c.hints[1].includes("×110"), c);
    collect(errors); await page.close();
  }
};
