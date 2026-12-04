// 382 【怪面诺亚·淫气改造】溢出弃牌挂起期间拖拽出牌 → 卡死，真实浏览器回归。
//   A 挂起建立；B 真实 pointer 拖拽被拦（牌不出、选中态不残留）；
//   C 点手牌选弃牌 → 确认弃置 → 挂起解除、出现「结束出牌」；
//   D 真实点「结束出牌」回合能推进；E 手牌回到上限时自动解除挂起；
//   F 零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const {
  openGame, startFreshGame, dismissOpeningStory, collectErrors,
} = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, total = 0;
const T = (name, cond, extra) => {
  total += 1; if (cond) pass += 1;
  console.log(`${cond ? "✅" : "❌"} ${name}` + (cond ? "" : `  ← ${JSON.stringify(extra || {})}`));
  return !!cond;
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  try {
    await openGame(page);
    await startFreshGame(page);
    await dismissOpeningStory(page);
    await page.locator("[data-open-butler]").waitFor({ state: "visible", timeout: 30000 });
    await page.evaluate(() => {
      const st = window.state;
      const c = st.chars.find(x => x.id === "noa");
      if (c) { c.locked = false; c.level = 10; }
      st.view = "hall";
      st.testAllies = ["noa", "beth"];
      st.testEnemies = [0];
      st.hallModal = "testBattle";
      st.settings = st.settings || {};
      st.settings.battleSpeed = 2;
      window.GameAssets.preloadBattle = async () => {};
      window.BattleFX.playBattleStart = cb => cb?.();
      window.BattleLines.intro = () => 0;
      window.render?.();
    });
    await page.locator("[data-start-test-battle]").waitFor({ state: "visible", timeout: 15000 });
    await page.locator("[data-start-test-battle]").evaluate(el => el.click());
    await page.locator(".battle-screen").waitFor({ state: "visible", timeout: 30000 });
    await page.waitForTimeout(700);
    await page.waitForFunction(() => {
      const b = window.state?.battle;
      return !!b && !!b.activeUid && !b.thinkingUid
        && (!b.animQueue || b.animQueue.length === 0);
    }, { timeout: 20000 });

    const before = await page.evaluate(() => {
      const st = window.state, b = st.battle;
      const noa = b.allies.find(u => u.ref === "noa");
      b.activeUid = noa.uid;
      b.locked = false; b.handReveal = null;
      b.noaCharmDiscard = null; b.discardPick = null;
      Object.defineProperty(b, "phase", {
        configurable: true, enumerable: true, writable: true, value: 4,
      });
      b.allies.forEach(u => { if (u !== noa) u.stats.handLimit = 20; });
      noa.hand = Array.from({ length: 7 }, () => ({
        name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack",
      }));
      noa.intent = 5;
      const limit = window.NoaSideEffectSkills.handLimit(noa);
      window.NoaCharmSkills.balanceHand(st, noa, () => [], { onlySelf: true });
      window.render?.();
      return { limit, need: b.noaCharmDiscard?.need || 0, hand: noa.hand.length,
        endPlay: !!document.querySelector("[data-end-play]") };
    });
    T("A1 回合开始手牌 7 > 上限 4，挂起 need=3", before.limit === 4
      && before.need === 3 && before.hand === 7, before);
    T("A2 挂起态不提供「结束出牌」按钮（只能选牌弃置）", !before.endPlay, before);

    // 真实 pointer 拖拽到敌方头像
    const card = page.locator(".play-card[data-card-index]").first();
    const box = await card.boundingBox();
    const foe = page.locator(".enemy-unit .unit-art").first();
    const fbox = await foe.boundingBox();
    T("A3 手牌与敌方头像均可交互", !!box && !!fbox, { box, fbox });
    if (box && fbox) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 20, box.y + box.height / 2 - 10, { steps: 3 });
      await page.mouse.move(fbox.x + fbox.width / 2, fbox.y + fbox.height / 2, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(900);
    }
    const afterDrag = await page.evaluate(() => {
      const b = window.state.battle, noa = b.allies.find(u => u.ref === "noa");
      return { hand: noa.hand.length, selected: b.selectedCardIndex,
        target: b.pendingTargetUid, charm: b.noaCharmDiscard?.need || 0,
        usedLog: (window.state.log || []).some(s => String(s).includes("使用♠杀")) };
    });
    T("B1 拖拽被拦：手牌仍 7 张、无选中态、无目标", afterDrag.hand === 7
      && afterDrag.selected == null && afterDrag.target == null, afterDrag);
    T("B2 拖拽没有打出牌、挂起仍在", !afterDrag.usedLog && afterDrag.charm === 3, afterDrag);

    // 点 3 张手牌选弃牌 → 确认弃置
    const picks = page.locator(".play-card.discardable[data-card-index]");
    for (let i = 0; i < 3; i += 1) {
      await picks.nth(i).evaluate(el => el.click());
      await page.waitForTimeout(120);
    }
    const picked = await page.evaluate(() => ({
      indexes: window.state.battle.discardPick?.indexes || [],
      disabled: document.querySelector("[data-confirm-discard]")?.disabled,
    }));
    T("C1 点手牌走弃牌选择，选够 3 张且确认按钮可用",
      picked.indexes.length === 3 && picked.disabled === false, picked);
    await page.locator("[data-confirm-discard]").evaluate(el => el.click());
    await page.waitForTimeout(900);
    const afterConfirm = await page.evaluate(() => {
      const b = window.state.battle, noa = b.allies.find(u => u.ref === "noa");
      return { charm: b.noaCharmDiscard || null, hand: noa.hand.length,
        endPlay: !!document.querySelector("[data-end-play]"),
        endDisabled: document.querySelector("[data-end-play]")?.disabled,
        picks: b.discardPick?.indexes || [] };
    });
    T("C2 确认弃置后挂起解除、手牌回到 4 张、出现「结束出牌」",
      !afterConfirm.charm && afterConfirm.hand === 4
      && afterConfirm.endPlay && afterConfirm.endDisabled === false, afterConfirm);

    // 真实点结束出牌，回合必须能推进（不再卡死）
    const uidBefore = await page.evaluate(() => window.state.battle.activeUid);
    await page.locator("[data-end-play]").evaluate(el => el.click());
    await page.waitForTimeout(1200);
    const afterEnd = await page.evaluate(() => ({
      phase: window.state.battle?.phase,
      activeUid: window.state.battle?.activeUid,
      charm: window.state.battle?.noaCharmDiscard || null,
      view: window.state.view,
    }));
    T("D1 结束出牌后回合推进（phase 或行动单位变化）",
      afterEnd.phase !== 4 || afterEnd.activeUid !== uidBefore, { uidBefore, ...afterEnd });

    // 挂起期间手牌回到上限 → 自动解除（第二道防线）
    const auto = await page.evaluate(() => {
      const st = window.state, b = st.battle;
      const noa = b.allies.find(u => u.ref === "noa");
      b.activeUid = noa.uid;
      Object.defineProperty(b, "phase", {
        configurable: true, enumerable: true, writable: true, value: 4,
      });
      b.locked = false;
      b.noaCharmDiscard = { unitUid: noa.uid, need: 3 };
      noa.hand = Array.from({ length: 4 }, () => ({
        name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack",
      }));
      window.NoaCharmSkills.balanceHand(st, noa, () => [], { onlySelf: true });
      return { charm: b.noaCharmDiscard || null, hand: noa.hand.length };
    });
    T("E1 手牌已回到上限时自动清挂起，不再要求弃牌",
      !auto.charm && auto.hand === 4, auto);

    T("F1 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } catch (e) {
    console.error("382 诺亚实机异常", e.stack);
    T("FATAL 未抛异常", false, { message: e.message });
  } finally {
    await browser.close();
  }
  console.log(`382 诺亚溢出弃牌拖拽卡死 · 实机  通过 ${pass} / ${total}`);
  if (pass !== total) process.exit(1);
})();
