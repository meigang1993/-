// 450 🔵【尸鬼术血墙】非锁定技按键专项实机：用户口径「由玩家决定发动」，
// 参考全库其它非锁定技的「发动 / 不发动」按键逐项对齐 402 / 386 / 403 / 404 纪律：
// ① 挂起后不点任何按钮绝不自动发动；② 两个按钮文案 / title / 置灰实时判据；
// ③ 动画或其它 action 在跑时点击排队等空闲，不被静默吞掉（本轮修的真 BUG）；
// ④ disabled 点击无效 + 结算入口二次复核；⑤ 点「发动」完整结算、
//    点「不发动」不扣血不加甲；⑥ 与 402 血之狂暴按键范式逐项对照。
// 夹具纪律：skipPrepareSkill 收口后会继续跑判定 / 摸牌阶段并自动补手牌，
// 所以「弃尽【杀】」用 hook 记录 putMany 入堆牌验证，不看最终手牌；
// 发动 / 不发动 / 排队三个点击场景各用独立 page，避免异步阶段推进互相覆盖。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

const SETUP = () => {
  const W = window, st = W.state, b = st.battle;
  b.locked = false; b.phase = 1; b.animQueue = []; b.activeUid = "a0";
  b.awaitingBloodWallUid = null; b.bloodWallPromptedUid = null;
  b.bloodWallActivatedUid = null;
  b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
  b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
  // E 段会临时把单位改成罗曼做范式对照，挂起态必须清干净，否则
  // modes.romanRage 优先于 bloodWallStart 渲染，血墙按钮不会出现。
  b.romanRagePicker = null;
  b.roundOrder = ["a0", "e0"]; b.roundIndex = 0;
  const pile = { deck: [], discard: [], consumed: [] };
  const u = b.allies[0];
  Object.assign(u, {
    uid: "a0", name: "鬼舞辻无零", ref: "muzan", side: "ally",
    hp: 300, maxHp: 300, block: 0,
    hand: [
      { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" },
      { name: "杀（普攻）", type: "slash", suit: "♥", scale: "attack" },
      { name: "闪", type: "response", suit: "♦" },
    ],
    discard: pile.discard, consumed: pile.consumed, deck: pile.deck, pileStats: pile,
    statuses: [], battleRelics: [], _muzanDeathCounted: false,
    skills: [{ name: "尸鬼术血刺" }, { name: "尸鬼术血墙" }, { name: "尸鬼进化" }],
    stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 },
  });
  b.allies.splice(1); b.enemies.splice(1);
  st.battleLog = [];
  // hook 入堆记录：摸牌 / 洗牌不影响这个数组，精确证明「弃了几张什么牌」。
  W.__wallDiscarded = [];
  if (!W.__wallPutManyHooked) {
    const orig = W.BattleCards?.putMany;
    if (orig) {
      W.BattleCards.putMany = function (battle, unit, cards, ...rest) {
        if (Array.isArray(cards) && window.__wallDiscarded)
          window.__wallDiscarded.push(...cards.map(c => c?.name || ""));
        return orig.call(this, battle, unit, cards, ...rest);
      };
      W.__wallPutManyHooked = true;
    }
  }
  W.MuzanSkills.openBloodWall(st, u, b);
  W.render?.();
  return { awaiting: b.awaitingBloodWallUid, locked: b.locked, phase: b.phase };
};

const BUTTONS = () => {
  const q = s => document.querySelector(s);
  const use = q("[data-muzan-wall-use]"), skip = q("[data-muzan-wall-skip]");
  const cs = use ? getComputedStyle(use) : null;
  const st = window.state, b = st.battle, u = b?.allies?.[0];
  return {
    useExists: !!use, skipExists: !!skip,
    useText: use?.textContent?.trim() || "", skipText: skip?.textContent?.trim() || "",
    useTitle: use?.getAttribute("title") || "", skipTitle: skip?.getAttribute("title") || "",
    useDisabled: !!use?.disabled, useOpacity: cs ? Number(cs.opacity) : null,
    useCursor: cs?.cursor || "", skipClass: skip?.className || "",
    awaiting: b?.awaitingBloodWallUid ?? null, phase: b?.phase,
    hp: u?.hp, block: u?.block,
    kills: (u?.hand || []).filter(c => window.CardUtils?.isKillCard?.(c)).length,
    handLen: (u?.hand || []).length,
    discarded: [...(window.__wallDiscarded || [])],
    log: (st.battleLog || []).join(" | "),
  };
};

const idle = page => page.waitForTimeout(300);

async function freshPage(browser, errors) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  errors.push(...HELP.collectErrors(page));
  await HELP.openGame(page);
  await HELP.startFreshGame(page);
  await HELP.dismissOpeningStory(page);
  await HELP.openTestBattle(page);
  await page.evaluate(() => {
    const st = window.state;
    const m = (st.chars || []).find(c => c.id === "muzan");
    if (m) m.locked = false;
    st.party = ["muzan"]; st.testAllies = ["muzan"]; st.testEnemies = [0, 1];
    window.GameAssets.preloadBattle = async () => {};
    st.settings.battleSpeed = 2;
    window.BattleFX.playBattleStart = cb => cb?.();
    window.BattleLines.intro = () => 0;
    window.render?.();
  });
  await page.locator("[data-start-test-battle]").click();
  await page.locator(".battle-screen").waitFor({ state: "visible" });
  await page.waitForFunction(() => !window.BattleEffects?.animating
    && !window.BattleEffects?.draining);
  return page;
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const errors = [];
  try {
    // ══ 主页面：纯 UI 状态与判据检查（不触发阶段推进）══
    const page = await freshPage(browser, errors);

    const setup = await page.evaluate(SETUP);
    await idle(page);
    const init = await page.evaluate(BUTTONS);
    check("A1 准备阶段挂起：battle 不设 locked，玩家可自由点两个按键",
      setup.awaiting === "a0" && setup.locked === false && setup.phase === 1
      && init.useExists && init.skipExists, { setup, init });
    check("A2 非锁定技按键文案对齐全库：发动 / 跳过（不发动）",
      init.useText === "发动" && init.skipText === "跳过（不发动）"
      && init.skipClass.includes("ghost"), init);
    check("A3 404：发动按钮 title 写实时数值（损失50 / 弃2张【杀】 / 全体+50甲）",
      /损失50点生命值/.test(init.useTitle) && /弃置2张【杀】牌/.test(init.useTitle)
      && /各获得50点护甲/.test(init.useTitle)
      && !/代价：攻击力/.test(init.useTitle), init.useTitle);
    check("A4 386：「不发动」按钮 title 写明放弃后的后果",
      /不发动尸鬼术血墙/.test(init.skipTitle) && /保留全部手牌/.test(init.skipTitle)
      && /不损失生命值/.test(init.skipTitle), init.skipTitle);
    await page.waitForTimeout(900);
    const untouched = await page.evaluate(BUTTONS);
    check("A5 非锁定技由玩家决定：挂起后不点任何按钮绝不自动发动",
      untouched.hp === 300 && untouched.block === 0 && untouched.kills === 2
      && untouched.awaiting === "a0" && untouched.phase === 1
      && !/发动尸鬼术血墙，弃置/.test(untouched.log), untouched);

    const lowHp = await page.evaluate(() => {
      const W = window, u = W.state.battle.allies[0];
      u.hp = 40; W.render?.();
      return { hp: u.hp };
    });
    const dim = await page.evaluate(BUTTONS);
    check("B1 403/404：血量降到代价以下，发动按钮实时置灰且专属样式生效（opacity=.38）",
      lowHp.hp === 40 && dim.useDisabled === true
      && Math.abs(dim.useOpacity - 0.38) < 0.01
      && dim.useCursor === "not-allowed", dim);
    check("B2 置灰时 title 追加不可发动原因，跳过按钮仍可点",
      /不可发动/.test(dim.useTitle) && dim.skipExists, dim);
    const recovered = await page.evaluate(() => {
      const W = window, u = W.state.battle.allies[0];
      u.hp = 300; W.render?.(); return u.hp;
    });
    const back = await page.evaluate(BUTTONS);
    check("B3 血量恢复后下一次重绘自动解禁（按当前 hp 实时算，不做快照）",
      recovered === 300 && back.useDisabled === false
      && !/不可发动/.test(back.useTitle), back);
    const noKills = await page.evaluate(() => {
      const W = window, u = W.state.battle.allies[0];
      u.hand = u.hand.filter(c => !window.CardUtils?.isKillCard?.(c));
      W.render?.(); return u.hand.length;
    });
    const dim2 = await page.evaluate(BUTTONS);
    check("B4 无【杀】牌时同样实时置灰，不自动替玩家发动",
      noKills === 1 && dim2.useDisabled === true && dim2.hp === 300
      && dim2.block === 0, dim2);
    const bypass = await page.evaluate(() => {
      const W = window, st = W.state;
      const ok = W.MuzanSkills.activateBloodWall(st);
      const u = st.battle.allies[0];
      return { ok, hp: u.hp, block: u.block, awaiting: st.battle.awaitingBloodWallUid };
    });
    check("B5 402 同款：结算入口再复核当前状态，置灰判据无法被绕过",
      bypass.ok === false && bypass.hp === 300 && bypass.block === 0
      && bypass.awaiting === "a0", bypass);

    // ── E. 与 402 血之狂暴按键范式逐项对照（computed style，动态 link 的 cssRules 不可读）──
    const compare = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      b.locked = false; b.phase = 4; b.animQueue = [];
      b.awaitingBloodWallUid = null; b.bloodWallPromptedUid = null;
      const u = b.allies[0];
      Object.assign(u, { ref: "roman", name: "罗曼", hp: 80, maxHp: 80,
        hand: [
          { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" },
          { name: "杀（普攻）", type: "slash", suit: "♥", scale: "attack" },
          { name: "闪", type: "response", suit: "♦" },
          { name: "闪", type: "response", suit: "♣" },
          { name: "闪", type: "response", suit: "♠" },
        ],
        skills: [{ name: "血之狂暴" }],
        stats: { attack: 5, magic: 1, speed: 4, bloodlust: 1, handLimit: 4 } });
      b.romanRagePicker = null;
      W.RomanSkills?.playPhaseStart?.(st, u);
      W.render?.();
      const rageUse = document.querySelector('[data-roman-rage="0"]');
      const rageSkip = document.querySelector("[data-roman-rage-skip]");
      return {
        useText: rageUse?.textContent?.trim() || "",
        skipText: rageSkip?.textContent?.trim() || "",
        title: rageUse?.getAttribute("title") || "",
        hasRealtimeNumber: /损失\d+点生命值/.test(rageUse?.getAttribute("title") || ""),
        skipClass: rageSkip?.className || "",
      };
    });
    check("E1 402 血之狂暴同为「发动 / 不发动」+ ghost 放弃键 + 实时数值 title",
      compare.useText === "发动" && compare.skipText === "不发动"
      && compare.hasRealtimeNumber && compare.skipClass.includes("ghost"), compare);
    const rageDim = await page.evaluate(() => {
      const W = window, u = W.state.battle.allies[0];
      u.hp = 40; W.render?.();
      const btn = document.querySelector('[data-roman-rage="0"]');
      return { disabled: !!btn?.disabled,
        opacity: btn ? Number(getComputedStyle(btn).opacity) : null,
        filter: btn ? getComputedStyle(btn).filter : "" };
    });
    check("E2 402 未满血置灰：专属规则 opacity=.38 + grayscale",
      rageDim.disabled === true && Math.abs(rageDim.opacity - 0.38) < 0.01
      && /grayscale/.test(rageDim.filter), rageDim);
    await page.evaluate(SETUP);
    await idle(page);
    const wallDim = await page.evaluate(() => {
      const W = window, u = W.state.battle.allies[0];
      u.hp = 40; W.render?.();
      const btn = document.querySelector("[data-muzan-wall-use]");
      return { disabled: !!btn?.disabled,
        opacity: btn ? Number(getComputedStyle(btn).opacity) : null,
        filter: btn ? getComputedStyle(btn).filter : "" };
    });
    check("E3 450 专属置灰规则生效，与 402 同口径（.38 + grayscale）",
      wallDim.disabled === true && Math.abs(wallDim.opacity - 0.38) < 0.01
      && /grayscale/.test(wallDim.filter)
      && Math.abs(wallDim.opacity - rageDim.opacity) < 0.01,
      { wallDim, rageDim });
    await page.close();

    // ══ 独立页面 D1/D2：真实点「发动」══
    {
      const p = await freshPage(browser, errors);
      await p.evaluate(SETUP);
      await idle(p);
      await p.locator("[data-muzan-wall-use]").click();
      await p.waitForTimeout(700);
      const used = await p.evaluate(BUTTONS);
      check("D1 真实点「发动」：putMany 记录恰好弃 2 张【杀】、自损 50、全体+50甲",
        used.hp === 250 && used.block === 50
        && used.discarded.length === 2
        && used.discarded.every(n => /杀/.test(n)), used);
      check("D2 发动后挂起收口、准备阶段推进，战报写明 2 张【杀】",
        used.awaiting === null && used.phase !== 1
        && /发动尸鬼术血墙，弃置2张【杀】/.test(used.log), used);
      await p.close();
    }

    // ══ 独立页面 D3/D4：真实点「跳过（不发动）」══
    {
      const p = await freshPage(browser, errors);
      await p.evaluate(SETUP);
      await idle(p);
      await p.locator("[data-muzan-wall-skip]").click();
      await p.waitForTimeout(700);
      const skipped = await p.evaluate(BUTTONS);
      check("D3 真实点「跳过（不发动）」：一张牌不弃、不扣血不加甲",
        skipped.discarded.length === 0 && skipped.hp === 300
        && skipped.block === 0, skipped);
      check("D4 不发动也统一收口并记「放弃发动」，不虚报发动成功",
        skipped.awaiting === null && skipped.phase !== 1
        && /放弃发动尸鬼术血墙/.test(skipped.log)
        && !/发动尸鬼术血墙，弃置/.test(skipped.log), skipped);
      await p.close();
    }

    // ══ 独立页面 C：动画忙时点击排队，不静默吞掉（本轮修的真 BUG）══
    {
      const p = await freshPage(browser, errors);
      await p.evaluate(SETUP);
      await idle(p);
      await p.evaluate(() => {
        const W = window;
        W.__wallOrigWhenIdle = W.BattleEffects.whenIdle;
        W.__wallGate = null;
        W.BattleEffects.whenIdle = () => new Promise(r => { W.__wallGate = r; });
      });
      await p.locator("[data-muzan-wall-skip]").click();
      await p.waitForTimeout(250);
      const queued = await p.evaluate(BUTTONS);
      check("C1 动画忙时点「不发动」被排队而非静默吞掉（旧范式这里直接 return）",
        queued.awaiting === "a0" && queued.phase === 1
        && queued.hp === 300 && queued.block === 0, queued);
      await p.evaluate(() => { window.__wallGate?.(); });
      await p.waitForTimeout(700);
      const afterGate = await p.evaluate(() => {
        const W = window, b = W.state.battle, u = b?.allies?.[0];
        W.BattleEffects.whenIdle = W.__wallOrigWhenIdle;
        return { awaiting: b?.awaitingBloodWallUid ?? null, phase: b?.phase,
          hp: u?.hp, block: u?.block,
          discarded: [...(W.__wallDiscarded || [])],
          log: (W.state.battleLog || []).join(" | ") };
      });
      check("C2 空闲后排队任务完整执行：不发动记账、不扣血不加甲、不弃牌、阶段推进",
        afterGate.awaiting === null && afterGate.phase !== 1
        && afterGate.hp === 300 && afterGate.block === 0
        && afterGate.discarded.length === 0
        && /放弃发动尸鬼术血墙/.test(afterGate.log), afterGate);
      await p.close();
    }

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n450 血墙非锁定技按键专项 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
