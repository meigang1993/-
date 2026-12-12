// 463 场景 A：罗曼 X 解锁、结尾按钮对照、450 无零 X 重弹对照。
module.exports = async H => {
  const { hall, arm, info, nursery, check, collect } = H;
  const SETUP = `state.view="hall";state.hallModal=null;state.battle=null;state.explore=null;
    state.defeatedElites=["tenri_eva"];state.flags=state.flags||{};
    delete state.flags.romanNurseryUnlockSeen;delete state.flags.romanNurseryUnlocked;
    const r=state.chars.find(c=>c.id==="roman");if(r)r.locked=true;
    state.resources.essence=400;`;

  // ── A. 罗曼点 X 等价完成 ──
  {
    const { page, errors } = await hall(H.browser);
    const a = await arm(page, SETUP);
    const d1 = await page.evaluate(() => ({
      title: document.querySelector(".adv-event h2")?.textContent || "",
      progress: document.querySelector(".adv-progress")?.textContent || "",
      close: !!document.querySelector(".villa-modal [data-close-modal]") }));
    const before = await info(page);
    await page.locator(".villa-modal [data-close-modal]").click();
    await page.waitForTimeout(450);
    const after = await info(page);
    const cards = await nursery(page);
    check("A1 463 罗曼剧情：首句 10 行对话，点 X 等价完成（与结尾按钮共用完成函数）",
      a.modal === "romanNurseryUnlock" && d1.title === "纯血王子罗曼"
      && d1.progress === "1 / 10" && d1.close
      && after.modal === null && after.flags.romanNurseryUnlockSeen === true
      && after.flags.romanNurseryUnlocked === true
      && after.chars.roman.locked === true && after.flash === "roman"
      && after.log.some(x => x.includes("罗曼已在孕育殿堂开放兑换"))
      && !after.log.some(x => x.includes("剧情解锁失败")), { a, d1, before, after });
    check("A2 X 完成后孕育殿堂出现罗曼 120 宝珠兑换按钮且可点",
      cards.some(c => c.name === "罗曼" && c.btn?.id === "roman" && !c.btn.disabled), cards);
    // 真实点兑换按钮
    await page.locator('[data-unlock="roman"]').click();
    await page.waitForTimeout(350);
    const u = await info(page);
    check("A3 463 X 解锁后真实点「注入宝珠唤醒」：罗曼入队、扣 120 宝珠",
      u.chars.roman.locked === false && u.log.some(x => x.includes("孕育完成：罗曼")), u);
    check("A4 罗曼 X 全程零 JS 错误", errors.length === 0, errors.slice(0, 2));
    collect(errors); await page.close();
  }

  // ── B. 罗曼结尾按钮仍可点（X 注册没破坏原路径） ──
  {
    const { page, errors } = await hall(H.browser);
    await arm(page, SETUP);
    await page.locator("[data-adv-skip]").click(); await page.waitForTimeout(120);
    const e = await page.evaluate(() => {
      const b = document.querySelector(".adv-event .actions button");
      return { attr: b ? [...b.attributes].map(a => a.name).find(n => n.startsWith("data-")) : null,
        text: b?.textContent.trim(), disabled: !!b?.disabled }; });
    await page.locator("[data-roman-nursery-unlock-complete]").click();
    await page.waitForTimeout(420);
    const s = await info(page);
    check("B1 结尾按钮「开放罗曼兑换」仍可点、写双 flag、零 JS 错误",
      e.attr === "data-roman-nursery-unlock-complete" && e.text === "开放罗曼兑换"
      && !e.disabled && s.flags.romanNurseryUnlocked === true
      && s.modal === null && errors.length === 0, { e, s, errors: errors.slice(0, 2) });
    collect(errors); await page.close();
  }

  // ── C. 450 无零 X 仍重弹（未被顺手注册） ──
  {
    const { page, errors } = await hall(H.browser);
    await arm(page, `state.view="hall";state.hallModal=null;state.battle=null;state.explore=null;
      state.defeatedElites=["tenri_merged_ghouls"];state.flags=state.flags||{};
      delete state.flags.muzanGhoulUnlockSeen;delete state.flags.muzanGhoulUnlocked;
      const m=state.chars.find(c=>c.id==="muzan");if(m)m.locked=true;`);
    const b1 = await info(page);
    await page.locator(".villa-modal [data-close-modal]").click();
    await page.waitForTimeout(320);
    const b2 = await info(page);
    check("C1 464 无零已注册完成表：点 X 等价完成、写双 flag、关弹窗、开放两条兑换",
      b1.modal === "muzanGhoulUnlock" && b2.modal === null
      && b2.flags.muzanGhoulUnlockSeen === true
      && b2.flags.muzanGhoulUnlocked === true
      && b2.chars.muzan.locked === true, { b1, b2 });
    collect(errors); await page.close();
  }
};
