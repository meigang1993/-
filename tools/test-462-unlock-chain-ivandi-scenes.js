// 462 实机场景 D/E/F：458 剧情按钮真实 ServerCore 入队、X 关闭口径、触发条件矩阵。
module.exports = async H => {
  const { hall, arm, info, adv, check, collect } = H;
  const setup = `state.view="hall";state.hallModal=null;state.battle=null;state.explore=null;
    state.flags=state.flags||{};delete state.flags.ivandiUnlockPending;delete state.flags.ivandiUnlockSeen;
    const p=state.chars.find(c=>c.id==="preshi");if(p)p.locked=false;state.flags.preshiUnlockSeen=true;
    const iv=state.chars.find(c=>c.id==="ivandi");if(iv)iv.locked=true;
    window.IvandiUnlockEvents?.triggerClear?.(state,{missionId:"underwater_train",difficultyId:"warrior"});`;

  // ── D. 458 通关 → 剧情按钮 → 真实 ServerCore 入队（462 守 BUG） ──
  {
    const { page, errors } = await hall(H.browser);
    const a = await arm(page, setup);
    const d = await adv(page);
    await page.locator("[data-adv-skip]").click(); await page.waitForTimeout(120);
    const e = await adv(page);
    check("D1 458 水下列车勇士级通关回大厅弹 6 行剧情、两张立绘真实加载、结尾按钮可点",
      a.modal === "ivandiUnlock" && d.total === 6 && d.speaker === "普雷希"
      && d.progress === "1 / 6" && e.end?.attr === "data-ivandi-unlock-complete"
      && e.end.text === "伊万迪加入队伍" && !e.end.disabled
      && e.imgs.length === 2 && e.imgs[1] === 1248, { a, d, e });
    const before = await info(page);
    await page.locator("[data-ivandi-unlock-complete]").click(); await page.waitForTimeout(500);
    const after = await info(page);
    check("D2 462 关键：点结尾按钮走真实 ServerCore 不报错、伊万迪直接入队（非兑换）",
      after.modal === null && after.flags.ivandiUnlockSeen === true
      && !after.flags.ivandiUnlockPending && !after.chars.ivandi.locked
      && after.chars.ivandi.hp === 63 && after.flash === "ivandi"
      && after.log.some(x => x.includes("伊万迪加入角色栏"))
      && !after.log.some(x => x.includes("剧情解锁失败"))
      && errors.length === 0, { before, after, errors: errors.slice(0, 2) });
    const repeat = await page.evaluate(() => window.IvandiUnlockEvents.triggerPending(window.state));
    check("D3 完成后重复触发防护：triggerPending 返回 false、不重弹",
      repeat === false && after.modal === null, { repeat });
    collect(errors); await page.close();
  }

  // ── E. 458 点 X 关闭（既有口径：等价完成事件） ──
  {
    const { page, errors } = await hall(H.browser);
    await arm(page, setup);
    await page.locator(".villa-modal [data-close-modal]").click(); await page.waitForTimeout(500);
    const s = await info(page);
    check("E1 458 X 关闭按既有口径等价完成：入队、seen 写入、零 JS 错误（与 400 罗曼同口径）",
      s.modal === null && s.flags.ivandiUnlockSeen === true
      && !s.chars.ivandi.locked && !s.log.some(x => x.includes("剧情解锁失败"))
      && errors.length === 0, { s, errors: errors.slice(0, 2) });
    collect(errors); await page.close();
  }

  // ── F. 触发条件负向矩阵 ──
  {
    const { page, errors } = await hall(H.browser);
    const m = await page.evaluate(() => {
      const W = window, st = W.state;
      const base = () => { st.view = "hall"; st.hallModal = null; st.battle = null; st.explore = null;
        st.flags = st.flags || {};
        ["muzanGhoulUnlockSeen", "muzanGhoulUnlocked", "ivandiUnlockPending", "ivandiUnlockSeen"]
          .forEach(k => delete st.flags[k]);
        st.chars.find(c => c.id === "muzan").locked = true;
        st.chars.find(c => c.id === "ivandi").locked = true;
        const p = st.chars.find(c => c.id === "preshi"); if (p) p.locked = false;
        st.flags.preshiUnlockSeen = true; };
      const R = { missionId: "underwater_train", difficultyId: "warrior" }, o = {};
      base(); st.defeatedElites = []; o.muzanNoBoss = W.MuzanUnlockEvents.triggerPending(st);
      base(); st.defeatedElites = ["tenri_merged_ghouls"]; st.flags.muzanGhoulUnlockSeen = true;
      o.muzanSeen = W.MuzanUnlockEvents.triggerPending(st);
      base(); st.defeatedElites = ["tenri_merged_ghouls"]; st.chars.find(c => c.id === "muzan").locked = false;
      o.muzanUnlocked = W.MuzanUnlockEvents.triggerPending(st);
      base(); st.defeatedElites = ["tenri_merged_ghouls"]; o.muzanYes = W.MuzanUnlockEvents.triggerPending(st);
      base(); o.ivWrongMission = W.IvandiUnlockEvents.triggerClear(st, { ...R, missionId: "orc_dungeon" });
      base(); o.ivWrongDiff = W.IvandiUnlockEvents.triggerClear(st, { ...R, difficultyId: "adventure" });
      base(); st.flags.ivandiUnlockSeen = true; o.ivSeen = W.IvandiUnlockEvents.triggerClear(st, R);
      base(); st.chars.find(c => c.id === "preshi").locked = true; delete st.flags.preshiUnlockSeen;
      o.ivNoPreshi = W.IvandiUnlockEvents.triggerClear(st, R);
      base(); st.chars.find(c => c.id === "ivandi").locked = false;
      o.ivAlready = W.IvandiUnlockEvents.triggerClear(st, R);
      base(); o.ivYes = W.IvandiUnlockEvents.triggerClear(st, R);
      base(); W.IvandiUnlockEvents.triggerClear(st, R);
      o.ivRepeat = W.IvandiUnlockEvents.triggerClear(st, R);
      return o;
    });
    const neg = ["muzanNoBoss", "muzanSeen", "muzanUnlocked", "ivWrongMission", "ivWrongDiff",
      "ivSeen", "ivNoPreshi", "ivAlready", "ivRepeat"];
    check("F1 450/458 九组负向条件全部拒绝、两组正向条件精确触发",
      neg.every(k => m[k] === false) && m.muzanYes === true && m.ivYes === true, m);
    collect(errors); await page.close();
  }
};
