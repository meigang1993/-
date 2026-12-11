// 400 复查 · 罗曼解锁剧情按钮真实点击实机：
// 击败夏娃重刃 → 回大厅触发剧情 → 推进对话 → 点「开放罗曼兑换」→ flag 写入 → 孕育殿堂兑换。
// 纯 publish 真实 file:// + DOM 点击；修复前按钮无绑定、点击后 flag 恒 false。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { dismissOpeningStory, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });

    // ── A. 构造「首次击败夏娃重刃后回到大厅」的真实状态 ──
    const pre = await page.evaluate(`(() => {
      const W = window, st = W.state;
      st.defeatedElites = ["tenri_eva"];
      st.flags = st.flags || {};
      delete st.flags.romanNurseryUnlockSeen;
      delete st.flags.romanNurseryUnlocked;
      if (st.unlockEvents?.completed) delete st.unlockEvents.completed.roman_nursery;
      const roman = (st.chars || []).find(c => c && c.id === "roman");
      if (roman) roman.locked = true;
      st.hallModal = null; st.view = "hall"; st.succubusCodex = false;
      W.HallUnlockEvents?.triggerAll?.();
      W.render?.();
      return { romanLocked: roman?.locked, hallModal: st.hallModal, view: st.view };
    })()`);
    check("A1 触发链挂起 romanNurseryUnlock 弹窗",
      pre.romanLocked === true && pre.hallModal === "romanNurseryUnlock" && pre.view === "hall", pre);

    await page.waitForTimeout(160);
    const dialog = await page.evaluate(`(() => {
      const t = document.body.innerText;
      return { title: t.includes("纯血王子罗曼"), first: t.includes("罗卡尔，我有了身孕"),
        hasAdv: !!document.querySelector("[data-adv-advance]") };
    })()`);
    check("A2 ADV 剧情面板真实渲染（标题 + 首句）",
      dialog.title && dialog.first && dialog.hasAdv, dialog);

    // ── B. 真实推进对话到结尾 ──
    await page.evaluate(`(() => { window.AdvDialogue?.skip?.(); })()`);
    await page.waitForTimeout(180);
    const btn = await page.evaluate(`(() => {
      const b = document.querySelector("[data-roman-nursery-unlock-complete]");
      return { exists: !!b, text: b?.textContent?.trim() || "", disabled: !!b?.disabled,
        note: document.body.innerText.includes("120精华宝珠") };
    })()`);
    check("B1 结尾出现「开放罗曼兑换」按钮、兑换说明且可点击",
      btn.exists && btn.text.includes("开放罗曼兑换") && !btn.disabled && btn.note, btn);

    // ── C. 真实点击（修复前这里完全无响应） ──
    await page.locator("[data-roman-nursery-unlock-complete]").click();
    await page.waitForTimeout(700);
    const after = await page.evaluate(`(() => {
      const st = window.state, roman = (st.chars || []).find(c => c.id === "roman");
      return { hallModal: st.hallModal,
        seen: !!st.flags?.romanNurseryUnlockSeen,
        unlockedFlag: !!st.flags?.romanNurseryUnlocked,
        progress: !!st.unlockEvents?.completed?.roman_nursery,
        romanLocked: roman?.locked,
        log: (st.log || []).slice(0, 2).join(" | ") };
    })()`);
    check("C1 点击后写入 romanNurseryUnlocked / Seen",
      after.seen && after.unlockedFlag, after);
    check("C2 点击后关闭弹窗并登记解锁事件进度",
      after.hallModal === null && after.progress, after);
    check("C3 剧情只开放兑换、不直接解锁角色", after.romanLocked === true, after);
    check("C4 战报写出开放兑换提示", after.log.includes("开放兑换"), after.log);

    // ── D. 孕育殿堂真实点击兑换 ──
    await page.evaluate(`(() => {
      const st = window.state;
      st.view = "nursery"; st.hallModal = null; st.succubusCodex = false;
      st.resources = st.resources || {}; st.resources.essence = 120;
      window.render?.();
    })()`);
    await page.waitForTimeout(180);
    const nurseryBtn = await page.evaluate(`(() => {
      const b = document.querySelector('[data-unlock="roman"]');
      return { exists: !!b, disabled: !!b?.disabled,
        hint: document.body.innerText.includes("120") };
    })()`);
    check("D1 孕育殿堂出现罗曼兑换按钮且可点击",
      nurseryBtn.exists && !nurseryBtn.disabled, nurseryBtn);
    if (nurseryBtn.exists && !nurseryBtn.disabled) {
      await page.locator('[data-unlock="roman"]').click();
      await page.waitForTimeout(600);
    }
    const redeemed = await page.evaluate(`(() => {
      const st = window.state, c = (st.chars || []).find(x => x.id === "roman");
      return { locked: c?.locked, essence: st.resources?.essence,
        hp: c?.hp, maxHp: c?.stats?.maxHp };
    })()`);
    check("D2 兑换后罗曼解锁、扣除 120 精华宝珠、血量回满",
      redeemed.locked === false && redeemed.essence === 0
      && redeemed.hp === redeemed.maxHp, redeemed);

    // ── E. 罗曼专属成长表（不再走 fallback） ──
    const growth = await page.evaluate(`(() => {
      const P = window.CharacterProgression, W = window;
      const tpl = (W.GameData?.characters || []).find(c => c.id === "roman");
      const base = tpl?.stats || { maxHp: 75, attack: 5, magic: 1, speed: 4 };
      const full = P.statsAt({ id: "roman", stats: base }, P.maxLevel);
      const fallback = P.profile("__missing__");
      const own = P.profile("roman");
      const ownMuzan = P.profile("muzan");
      return { own, ownMuzan, fallback, full, base,
        growthCount: Object.keys(P.growth).length,
        isOwn: JSON.stringify(own) !== JSON.stringify(fallback) };
    })()`);
    console.log("E.growth =", JSON.stringify(growth));
    // 453 合成少女为第 37 名，458 伊万迪为第 38 名，专属成长表补到 38 张；罗曼档位一字未改。
    check("E1 36 张专属成长表且罗曼用专属档（280/82/16/51）",
      growth.growthCount === 38 && growth.isOwn
      && growth.own.maxHp === 280 && growth.own.attack === 82
      && growth.own.magic === 16 && growth.own.speed === 51, growth.own);
    check("E2 25 级属性按专属成长插值（439/112/22/70）",
      growth.full.maxHp === 439 && growth.full.attack === 112
      && growth.full.magic === 22 && growth.full.speed === 70, growth.full);
    check("E3 450 无零用专属成长档（327/52/65/44）",
      growth.ownMuzan?.maxHp === 327 && growth.ownMuzan?.attack === 52
      && growth.ownMuzan?.magic === 65 && growth.ownMuzan?.speed === 44,
      growth.ownMuzan);

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n400 复查 · 罗曼解锁点击实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
