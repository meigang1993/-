// 450 解锁剧情按钮真实点击实机：罗曼（400 回归）+ 鬼舞辻无零（450 新增）。
// 真实 publish file:// + DOM 点击：击败领主 → 回大厅触发 → ADV 跳到结尾 → 点完成按钮
// → flag / 进度 / 弹窗关闭 → 孕育殿堂 120 宝珠兑换。修复前按钮无绑定则点了没反应。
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
const setup = (page, cfg) => page.evaluate(c => {
  const st = window.state;
  st.defeatedElites = c.defeated;
  st.flags = st.flags || {};
  c.clearFlags.forEach(f => delete st.flags[f]);
  const ch = (st.chars || []).find(x => x && x.id === c.charId);
  if (ch) ch.locked = true;
  if (st.unlockEvents?.completed) delete st.unlockEvents.completed[c.eventId];
  st.hallModal = null; st.view = "hall"; st.adv = null; st.succubusCodex = false;
  window.HallUnlockEvents?.triggerAll?.();
  window.render?.();
  return { hallModal: st.hallModal, locked: ch?.locked };
}, cfg);
const endBtn = (page, attr) => page.evaluate(a => {
  const b = document.querySelector("[" + a + "]");
  return { exists: !!b, text: b?.textContent?.trim() || "", disabled: !!b?.disabled,
    inActions: !!b?.closest(".actions"),
    outsideAdvBox: b ? !b.closest("[data-adv-advance]") : false,
    lastLine: document.querySelector(".adv-text")?.textContent || "",
    note: document.body.innerText.includes("120") };
}, attr);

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

    // ── A. 罗曼（400 回归）：按钮仍可点、flag 仍写入 ──
    const a0 = await setup(page, { defeated: ["tenri_eva"], eventId: "roman_nursery",
      charId: "roman", clearFlags: ["romanNurseryUnlockSeen", "romanNurseryUnlocked"] });
    check("A1 罗曼事件仍由 tenri_eva 触发", a0.hallModal === "romanNurseryUnlock" && a0.locked === true, a0);
    await page.evaluate(() => window.AdvDialogue?.skip?.());
    await page.waitForTimeout(180);
    const ab = await endBtn(page, "data-roman-nursery-unlock-complete");
    check("A2 罗曼结尾按钮存在、可点、在对话框外",
      ab.exists && !ab.disabled && ab.inActions && ab.outsideAdvBox && ab.text.includes("开放罗曼兑换"), ab);
    await page.locator("[data-roman-nursery-unlock-complete]").click();
    await page.waitForTimeout(700);
    const a1 = await page.evaluate(() => ({ seen: !!window.state.flags?.romanNurseryUnlockSeen,
      unlocked: !!window.state.flags?.romanNurseryUnlocked, modal: window.state.hallModal,
      done: !!window.UnlockEventProgress?.isCompleted?.(window.state, "roman_nursery") }));
    check("A3 罗曼按钮真实点击生效（flag + 进度 + 关弹窗）",
      a1.seen && a1.unlocked && a1.modal === null && a1.done, a1);

    // ── B. 无零：两个事件共存时罗曼不抢弹，无零剧情与按钮正常 ──
    const b0 = await setup(page, { defeated: ["tenri_eva", "tenri_merged_ghouls"],
      eventId: "muzan_ghoul", charId: "muzan",
      clearFlags: ["muzanGhoulUnlockSeen", "muzanGhoulUnlocked"] });
    check("B1 击败被合体的食尸鬼少女们后挂起无零弹窗（不与罗曼串台）",
      b0.hallModal === "muzanGhoulUnlock" && b0.locked === true, b0);
    const dialog = await page.evaluate(() => ({ title: document.body.innerText.includes("最初食尸鬼"),
      first: document.body.innerText.includes("全部打倒了吗？"),
      portraits: document.querySelectorAll(".adv-stage img").length,
      hasAdv: !!document.querySelector("[data-adv-advance]") }));
    check("B2 ADV 剧情面板真实渲染（标题 / 首句 / 3 立绘）",
      dialog.title && dialog.first && dialog.portraits === 3 && dialog.hasAdv, dialog);
    await page.evaluate(() => window.AdvDialogue?.skip?.());
    await page.waitForTimeout(180);
    const bb = await endBtn(page, "data-muzan-ghoul-unlock-complete");
    check("B3 结尾出现「开放无零兑换」按钮、最后一句与说明且可点",
      bb.exists && !bb.disabled && bb.inActions && bb.outsideAdvBox
      && bb.text.includes("开放无零兑换") && bb.note
      && bb.lastLine.includes("那就谢谢了，小哥哥，我会满足你的。"), bb);
    await page.locator("[data-muzan-ghoul-unlock-complete]").click();
    await page.waitForTimeout(700);
    const b1 = await page.evaluate(() => {
      const st = window.state, c = (st.chars || []).find(x => x.id === "muzan");
      return { seen: !!st.flags?.muzanGhoulUnlockSeen, unlocked: !!st.flags?.muzanGhoulUnlocked,
        modal: st.hallModal, locked: c?.locked,
        done: !!window.UnlockEventProgress?.isCompleted?.(st, "muzan_ghoul"),
        log: (st.log || []).slice(0, 2).join(" | ") };
    });
    check("B4 无零按钮真实点击写入 flag / 进度 / 关弹窗",
      b1.seen && b1.unlocked && b1.modal === null && b1.done, b1);
    check("B5 剧情只开放兑换、不直接入队", b1.locked === true && b1.log.includes("开放兑换"), b1);

    // ── C. 孕育殿堂真实点击兑换 ──
    await page.evaluate(() => {
      const st = window.state;
      st.view = "nursery"; st.hallModal = null; st.succubusCodex = false;
      st.resources = st.resources || {}; st.resources.essence = 120;
      window.render?.();
    });
    await page.waitForTimeout(180);
    const nb = await page.evaluate(() => {
      const b = document.querySelector('[data-unlock="muzan"]');
      return { exists: !!b, disabled: !!b?.disabled };
    });
    check("C1 孕育殿堂出现无零兑换按钮且可点击", nb.exists && !nb.disabled, nb);
    if (nb.exists && !nb.disabled) {
      await page.locator('[data-unlock="muzan"]').click();
      await page.waitForTimeout(600);
    }
    const redeemed = await page.evaluate(() => {
      const st = window.state, c = (st.chars || []).find(x => x.id === "muzan");
      return { locked: c?.locked, essence: st.resources?.essence, hp: c?.hp, maxHp: c?.stats?.maxHp };
    });
    check("C2 兑换后无零解锁、扣 120 宝珠、血量回满",
      redeemed.locked === false && redeemed.essence === 0 && redeemed.hp === redeemed.maxHp, redeemed);

    // ── D. 数据 / 台词 / 成长表 ──
    const data = await page.evaluate(() => {
      const W = window, P = W.CharacterProgression;
      const c = (W.GameDataMuzan?.characters || [])[0] || {};
      // 战斗台词表在 battle-* bundle，大厅阶段未必加载；数据表在 startup 必定在场。
      const lines = W.GameDataMuzan?.LINES?.muzan || {};
      const battleLines = W.BattleLineData?.skillLines?.muzan || null;
      return { stats: c.stats, lines, battleLines,
        growthCount: Object.keys(P?.growth || {}).length, own: P?.profile?.("muzan") };
    });
    check("D1 0 级属性与摸牌加成按用户稿落库",
      data.stats.attack === 3 && data.stats.magic === 4 && data.stats.speed === 3
      && data.stats.maxHp === 72 && data.stats.drawPerTurn === 1 && data.stats.initialDraw === 2, data.stats);
    const linesOk = data.lines["尸鬼术血刺"] === "血刺反攻！被囚禁百年，我的力量变弱了。"
      && data.lines["尸鬼术血墙"] === "我的墙能暂时保护你们。"
      && data.lines["尸鬼进化"] === "我的力量正在恢复。";
    check("D2 三条技能台词全部实装（数据表 + 已加载的战斗台词表）",
      linesOk && (!data.battleLines
        || (data.battleLines["尸鬼术血刺"] === data.lines["尸鬼术血刺"]
          && data.battleLines["尸鬼术血墙"] === data.lines["尸鬼术血墙"]
          && data.battleLines["尸鬼进化"] === data.lines["尸鬼进化"])),
      { lines: data.lines, battleLoaded: !!data.battleLines });
    check("D3 36 张专属成长表，无零用 327/52/65/44 档",
      data.growthCount === 36 && data.own?.maxHp === 327 && data.own?.attack === 52
      && data.own?.magic === 65 && data.own?.speed === 44, data.own);

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n450 解锁按钮点击实机（含罗曼回归） 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
