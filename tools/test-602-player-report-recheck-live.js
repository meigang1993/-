// 602 玩家反馈复查 ·「再次检查玩家反馈，确认修复」真实 publish 浏览器实机
// 反馈原文：安倍卡露娜打内应组杀手樱羽丽莎（最高难度），牌局记录条数 999 时
// 界面卡住（双方都还有存活角色），怀疑「牌局记录到了上限」或「牌堆摸完了」。
// 601 已修：BattleLog.push 按 GameStoreSaveLimits.lists.battleLog 同源截断到 999。
// 本轮按反馈原场景再走一遍真实链，并专门排除 601 验收未覆盖的两处盲区：
//   ① 999 条时**牌局记录面板打开**（玩家看到的正是它）下连续 render 的耗时上界、
//      真实挂起弹窗（handReveal / 记忆泡泡 / 吸魔邪眼）有出口可点、点完锁解除；
//   ② 存档必须等真实 BattleEffects.whenIdle()（产品 persist 的 stableBattle 门槛）
//      再验——drain 期间手动调 GameStore.save 会让 meta.clone 抛
//      INVALID_SAVE_STRUCTURE，那是夹具绕过产品门槛的误判，不是玩家可见 BUG
//      （产品链零 "automatic save failed"、零失败 toast）。
// 多轮循环 + Playwright 真实点击（onpointerdown 绑定）+ 真实 GameStore.save
// + 面板 DOM 量测 + 零 JS 错误。固定组合用 fromIds，不依赖 elite 池随机 sample。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1100) : ""}`); };
const CLICKABLE = ["[data-hand-reveal-pick]", "[data-karuna-bubble-skip]",
  "[data-risa-eye-choice]", "[data-risa-eye-result-confirm]"];

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  const warns = [];
  page.on("console", m => { if (/automatic save failed/.test(m.text())) warns.push(m.text().slice(0, 200)); });
  try {
    await HELP.startRegressionBattle(page);
    const setup = await page.evaluate(async () => {
      const W = window, st = W.state;
      // 反馈原场景固定组合（不依赖 elite 池随机 sample）：魔女 + 丽莎 + 魔女
      const g = W.DungeonEnemyGroups.fromIds(
        { missionId: "orc_dungeon", difficultyId: "hell" }, "elite",
        ["demon_witch", "assassin_sakura_risa", "demon_witch"], st);
      await W.BattleSystem.start(st, "orc_dungeon", W.render,
        { test: true, enemies: g, allyIds: ["abe_karuna", "lokar"] });
      W.__b = st.battle; W.__st = st;
      const b = st.battle, risa = b.enemies.find(u => u.id === "assassin_sakura_risa");
      return { allyRefs: b.allies.map(u => u.ref), enemyIds: b.enemies.map(u => u.id),
        risaHp: risa?.maxHp, risaSkills: (risa?.skills || []).map(s => s.name),
        cap: W.GameStoreSaveLimits.limits.lists.battleLog };
    });
    ck("A1 反馈原场景真实装配：安倍卡露娜 + 英雄级 300% 丽莎固定组、不死食尸鬼/吸魔邪眼/轻身飞翼齐、存档上限 1000",
      setup.cap === 1000 && setup.allyRefs.includes("abe_karuna")
      && setup.enemyIds.includes("assassin_sakura_risa") && setup.risaHp >= 1230
      && ["轻身飞翼", "吸魔邪眼", "不死食尸鬼"].every(n => setup.risaSkills.includes(n)), setup);

    // 等真实开局链（advanceToInput / drain）收敛，开局残留展示牌挂起用真实点击收口
    await page.evaluate(() => window.BattleEffects?.whenIdle?.());
    await sleep(1500);
    for (const sel of CLICKABLE) {
      if (await page.locator(sel).count()) {
        await page.locator(sel).first().click();
        await sleep(200);
        break;
      }
    }
    const prep = await page.evaluate(async () => {
      const W = window, st = W.__st, b = W.__b;
      // 玩家视角：打开牌局记录面板
      document.querySelector("[data-open-battle-log]")?.click();
      // 真实写入链刷到 999 条（模拟长局：丽莎不死复生 + 记忆泡泡逐牌询问 + 猜拳）
      for (let i = 0; i < 1000; i++) {
        W.BattleLog.add(st, `长局战报 ${i} 安倍卡露娜对内英组杀手樱羽丽莎`);
      }
      await W.BattleEffects.whenIdle?.();
      W.render?.();
      const at999 = { opened: !!document.querySelector(".battle-log-panel"),
        label: document.querySelector(".battle-log-panel small")?.textContent,
        entries: document.querySelectorAll(".battle-log-entry").length,
        len: st.battleLog.length, first: String(st.battleLog[0]),
        alive: { ally: b.allies.filter(u => u.hp > 0).length,
          enemy: b.enemies.filter(u => u.hp > 0).length } };
      // 999 条时真实出一次牌，触发反馈局里最容易堆积的「记忆泡泡」挂起
      const actor = b.allies.find(u => u.ref === "abe_karuna");
      const target = b.enemies.find(u => u.id === "assassin_sakura_risa");
      b.phase = 4; b.activeUid = actor.uid; b.locked = false; b.animQueue = [];
      actor.hand.push({ name: "杀（普攻）", suit: "♠", type: "slash",
        noIntentCost: true, ignoreResponse: true });
      W.BattleSystem.useCard(st, actor, target, actor.hand.at(-1));
      await W.BattleEffects.whenIdle?.();
      W.render?.();
      const bubblePrompt = { karunaBubble: !!b.karunaBubble, locked: b.locked,
        buttons: document.querySelectorAll("[data-karuna-bubble-skip]").length,
        len: st.battleLog.length };
      return { at999, bubblePrompt };
    });
    ck("A2 999 条时真实出牌触发记忆泡泡挂起，UI 有「放弃」按钮（反馈局的典型挂起态）",
      prep.bubblePrompt.karunaBubble && prep.bubblePrompt.buttons === 1
      && prep.bubblePrompt.len === 999, prep.bubblePrompt);
    ck("B1 面板打开、999 条标签与 DOM 一致；双方都还有存活角色（复现反馈中的局面）",
      prep.at999.opened && prep.at999.label === "999条"
      && prep.at999.entries === 999 && prep.at999.len === 999
      && prep.at999.alive.ally > 0 && prep.at999.alive.enemy > 0, prep.at999);

    const rounds = [], clicks = [], saves = [], toasts = [];
    for (let k = 0; k < 8; k++) {
      const r = await page.evaluate(async () => {
        const W = window, st = W.__st, b = W.__b;
        await W.BattleEffects.whenIdle?.();
        const t = performance.now();
        W.render?.();
        const ms = +(performance.now() - t).toFixed(1);
        let saveErr = "";
        try { await W.GameStore.save(st, { trusted: true }); }
        catch (e) { saveErr = e.code + " " + e.message; }
        return { ms, saveErr, len: st.battleLog.length, locked: b.locked,
          pend: ["handReveal", "karunaBubble", "karunaBubblePending",
            "risaEyePrompt", "manualDodge", "counterTrigger", "thunderHammer",
            "discardPick"].filter(x => b[x]),
          drained: !!W.BattleEffects.draining, anim: (b.animQueue || []).length,
          toasts: [...document.querySelectorAll(".toast,.dz-toast,[role=status]")]
            .map(x => x.textContent || "").filter(x => /存档|失败/.test(x)) };
      });
      rounds.push(r); saves.push(r.saveErr); toasts.push(...r.toasts);
      // 真实点击收口挂起（Playwright click 会触发产品绑定的 onpointerdown）
      let sel = null;
      for (const s of CLICKABLE) { if (await page.locator(s).count()) { sel = s; break; } }
      if (sel) {
        await page.locator(sel).first().click();
        await sleep(180);
        clicks.push(await page.evaluate(s => {
          const b = window.__b;
          return { sel: s, locked: b.locked,
            stillPend: ["handReveal", "karunaBubble", "risaEyePrompt"].filter(x => b[x]),
            log: window.__st.battleLog.length };
        }, sel));
      }
      await page.evaluate(k => window.BattleLog.add(window.__st, `续跑战报 ${k}`), k);
    }
    const B = await page.evaluate(async () => {
      const W = window, st = W.__st, b = W.__b;
      await W.BattleEffects.whenIdle?.();
      W.render?.();
      const final = { len: st.battleLog.length,
        label: document.querySelector(".battle-log-panel small")?.textContent,
        entries: document.querySelectorAll(".battle-log-entry").length,
        alive: { ally: b.allies.filter(u => u.hp > 0).length,
          enemy: b.enemies.filter(u => u.hp > 0).length },
        locked: b.locked, victory: !!b.victoryScreen, defeat: !!b.defeat,
        view: st.view, log: st.log.length };
      let e = "";
      try { await W.GameStore.save(st, { trusted: true }); }
      catch (x) { e = x.code + " " + x.message; }
      // 「牌堆摸完」再次排除
      b.allies.concat(b.enemies).forEach(u => {
        u.deck = []; u.discard = []; u.consumed = []; u.hand = [];
      });
      const t2 = performance.now();
      let drawErr = "", drawn;
      try { drawn = W.BattleSystem.draw(b.allies[0], 2, b); }
      catch (x) { drawErr = x.message; }
      // 1001 条越界对照组：存档校验仍拒绝（修复未削弱校验）
      st.battleLog = Array.from({ length: 1001 }, (_, i) => "绕过 " + i);
      let e2 = "";
      try { await W.GameStore.save(st, { trusted: true }); }
      catch (x) { e2 = x.code + " " + x.message; }
      W.BattleLog.add(st, "收敛验证");
      return { final, finalSaveErr: e,
        emptyDeck: { ms: +(performance.now() - t2).toFixed(1), drawn, drawErr },
        control: e2,
        reconverged: { len: st.battleLog.length, first: String(st.battleLog[0]) } };
    });
    const times = rounds.map(r => r.ms);
    ck("B2 连续 8 轮真实 render 耗时有上界（面板全量 999 条 < 400ms/次），不再随长局线性增长",
      times.length === 8 && Math.max(...times) < 400
      && Math.max(...times) - Math.min(...times) < 300
      && rounds.every(r => r.len === 999), { times, rounds });
    ck("B3 等真实 whenIdle 后每轮 GameStore.save 全成功、零产品链自动存档失败与失败 toast",
      saves.every(x => x === "") && warns.length === 0
      && toasts.every(x => !/自动存档失败/.test(x)) && B.finalSaveErr === "",
      { saves, warns, toasts, finalSaveErr: B.finalSaveErr });
    ck("B4 999 条时真实挂起弹窗有出口可点（handReveal/记忆泡泡/猜拳），点击后锁解除、记录不回归",
      clicks.length > 0 && clicks.every(c => c.locked === false
        && c.stillPend.length === 0 && c.log === 999)
      && B.final.label === "999条" && B.final.entries === 999 && B.final.len === 999,
      { clicks, final: B.final });
    ck("B5 8 轮后双方仍存活、无胜利/失败误判、state.log 仍 30、牌局记录面板常驻",
      B.final.alive.ally > 0 && B.final.alive.enemy > 0
      && !B.final.victory && !B.final.defeat && B.final.view === "battle"
      && B.final.log === 30, B.final);
    ck("B6 「牌堆摸完」再次排除：清空全部 piles 后真实 draw 立即返回空、零异常零死循环",
      B.emptyDeck.ms < 50 && Array.isArray(B.emptyDeck.drawn)
      && B.emptyDeck.drawn.length === 0 && B.emptyDeck.drawErr === "", B.emptyDeck);
    ck("B7 1001 条越界对照组仍被存档校验拒绝、再写一条真实战报立刻收敛回 999",
      B.control === "INVALID_SAVE_STRUCTURE INVALID_SAVE_STRUCTURE"
      && B.reconverged.len === 999 && B.reconverged.first === "收敛验证",
      { control: B.control, reconverged: B.reconverged });
    ck("B8 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 4));
    console.log(`\n602 玩家反馈复查（确认 601 修复）实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
