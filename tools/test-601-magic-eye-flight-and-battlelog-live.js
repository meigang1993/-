// 601 回归魔眼移牌动画 + 牌局记录 999 条卡住复查 · 真实 publish 浏览器实机
// 用户两问：
// ①「回归魔眼有没有移牌动画」——真实 BattleSystem.useCard 触发夺牌后，
//    由 BattleEffects.drain 真实消费 animQueue，MutationObserver 量测飞行 DOM：
//    3 张背面牌分别从 3 名敌方角色头像中心起飞、飞向艾恩头像，全程 is-back、
//    _pendingDraw 落位清除。结论：有，且每名敌方各一条头像→头像背面飞牌。
// ② 玩家反馈「安倍卡露娜打内应组杀手樱羽丽莎（最高难度），牌局记录条数 999
//    时界面卡住（双方都还有存活角色），可能是牌局记录到上限或牌堆摸完」。
//    真实阵容装配 + 真实 BattleLog.add 刷 1500 条 + 真实 GameStore.save 验证：
//    修复前 battleLog 无限增长，1001 条时 validateRaw 判 INVALID_SAVE_STRUCTURE
//    自动存档全线失败、面板 render 随条数线性变慢；牌堆摸完（清空全部 piles）
//    真实 draw 返回 [] 不死循环，故「牌堆摸完」不成立。
//    修复：BattleLog.push 按 GameStoreSaveLimits.lists.battleLog 同源截断（留 1 条余量
//    = 999）。真实链刷 1500 条稳定 999、存档成功、再刷立刻收敛；对照组绕过
//    BattleLog 直接灌 1001 条仍被存档校验拒绝，确认没有削弱校验。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1000) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);

    // ── A 回归魔眼移牌动画（真实 drain + 真实 DOM 量测） ──
    const A = await page.evaluate(async () => {
      const W = window, st = W.state;
      const boss = W.DungeonEnemyGroups.enemiesFor(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", st);
      (st.testEquipment ||= {}).preshi = [];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: boss, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, en = b.enemies[0];
      b.phase = 4; b.activeUid = b.allies[0].uid; b.locked = false; b.animQueue = [];
      en.hp = 3600; en.magicEyeSuit = "♠"; en.usedMagicEye = true;
      b.allies.forEach((u, i) => {
        u.hand = Array.from({ length: 4 },
          (_, j) => ({ name: `${i}-${j}`, type: "tactic", suit: "♥" }));
      });
      W.render?.();
      const card = { name: "杀（普攻）", suit: "♠", type: "slash",
        noIntentCost: true, ignoreResponse: true };
      b.allies[0].hand.push(card);
      W.BattleSystem.useCard(st, b.allies[0], en, card);
      const events = (b.animQueue || []).filter(e => e.type === "stealCard");
      const eventInfo = events.map(e => ({ from: e.fromUid, to: e.toUid,
        fromSide: e.fromSide, toSide: e.toSide, count: e.count,
        cards: (e.cards || []).map(c => c.name),
        pending: !!e.cards?.[0]?._pendingDraw }));
      // 真实动画消费链
      const flights = [];
      const obs = new MutationObserver(ms => {
        for (const m of ms) for (const n of m.addedNodes) {
          if (n.nodeType === 1 && n.classList?.contains("steal-card-fly")) {
            const r = n.getBoundingClientRect();
            flights.push({ cls: n.className, face: n.dataset.cardFace,
              left: n.style.left, top: n.style.top,
              w: Math.round(r.width), h: Math.round(r.height),
              x: Math.round(r.x), y: Math.round(r.y) });
          }
        }
      });
      obs.observe(document.body, { childList: true });
      let drainErr = "";
      try { await W.BattleEffects.drain(st, W.render); }
      catch (e) { drainErr = e.message; }
      obs.disconnect();
      const arts = [...document.querySelectorAll(".unit-art")].map(x => {
        const r = x.getBoundingClientRect();
        return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
      });
      return { eventInfo, flights, arts, drainErr,
        animLeft: (b.animQueue || []).length,
        hand: en.hand.length, foeHands: b.allies.map(u => u.hand.length),
        pendingAfter: events.map(e => !!e.cards?.[0]?._pendingDraw),
        logs: (st.battleLog || []).map(x => String(x.text || x))
          .filter(x => /回归魔眼触发/.test(x)).length };
    });
    const allyArts = A.arts.slice(1);
    const einArt = A.arts[0];
    ck("A1 魔眼夺牌产生 3 条 stealCard 动画事件：每名存活敌方各 1 张、归属随牌、待播标记齐",
      A.eventInfo.length === 3
      && A.eventInfo.every(e => e.fromSide === "ally" && e.toSide === "enemy"
        && e.to === "e0" && e.count === 1 && e.pending === true)
      && A.eventInfo.map(e => e.from).join() === "a0,a1,a2"
      && A.hand === 3 && A.foeHands.every(n => n === 3), A.eventInfo);
    ck("A2 真实 drain 播出 3 张背面飞牌（80×104、is-back、不翻正面），起点精确落在三名敌方头像中心",
      A.flights.length === 3 && A.drainErr === "" && A.animLeft === 0
      && A.flights.every(f => f.face === "back" && f.w === 80 && f.h === 104
        && /steal-card-fly/.test(f.cls) && /is-back/.test(f.cls)
        && !/is-front/.test(f.cls))
      && A.flights.every((f, i) => allyArts[i]
        && Math.abs((f.x + 40) - allyArts[i].x) <= 1
        && Math.abs((f.y + 52) - allyArts[i].y) <= 1),
      { flights: A.flights, arts: A.arts });
    ck("A3 飞牌按敌方终点标记、落位清除 _pendingDraw 并同步手牌、战报一次不回归",
      einArt && A.flights.every(f => /enemy-flying/.test(f.cls))
      && A.eventInfo.every(e => e.to === "e0")
      && A.pendingAfter.every(x => x === false)
      && A.logs === 1 && A.hand === 3 && A.foeHands.every(n => n === 3),
      { einArt, pendingAfter: A.pendingAfter, logs: A.logs });

    // ── B 玩家阵容：牌局记录上限与牌堆摸完 ──
    await page.evaluate(async () => {
      const W = window, st = W.state;
      // 602 复查：固定丽莎组，不依赖 elite 池随机 sample（否则 B0 偶发假红）
      const g = W.DungeonEnemyGroups.fromIds(
        { missionId: "orc_dungeon", difficultyId: "hell" }, "elite",
        ["demon_witch", "assassin_sakura_risa", "demon_witch"], st);
      await W.BattleSystem.start(st, "orc_dungeon", W.render,
        { test: true, enemies: g, allyIds: ["abe_karuna", "lokar"] });
      W.__b = st.battle; W.__st = st;
    });
    await sleep(2500);
    const B = await page.evaluate(async () => {
      const W = window, st = W.__st, b = W.__b;
      const out = { cap: W.GameStoreSaveLimits?.limits?.lists?.battleLog,
        allyRefs: b.allies.map(u => u.ref), enemyIds: b.enemies.map(u => u.id),
        enemyHp: b.enemies.map(u => u.hp),
        risaSkills: (b.enemies.find(u => u.id === "assassin_sakura_risa")?.skills || [])
          .map(s => s.name) };
      // B1 牌堆摸完：清空全部 piles 后真实 draw 不死循环、返回空
      b.allies.concat(b.enemies).forEach(u => {
        u.deck = []; u.discard = []; u.consumed = []; u.hand = [];
      });
      st.battleLog = []; W.render?.();
      const t0 = performance.now();
      let drawErr = "", drawn;
      try { drawn = W.BattleSystem.draw(b.allies[0], 2, b); }
      catch (e) { drawErr = e.message; }
      out.emptyDeck = { ms: +(performance.now() - t0).toFixed(1),
        drawn, drawErr, logLen: st.battleLog.length };
      // B2 真实 BattleLog.add 刷 1500 条
      for (let i = 0; i < 1500; i++) {
        W.BattleLog.add(st, `真实战报 ${i} 普通牌局记录文本用于验证运行时上限`);
      }
      out.pushed = { len: st.battleLog.length,
        first: String(st.battleLog[0]), last: String(st.battleLog.at(-1)),
        log: st.log.length };
      const t1 = performance.now();
      W.render?.();
      out.renderMs = +(performance.now() - t1).toFixed(1);
      let e = "";
      try { await W.GameStore.save(st, { trusted: true }); }
      catch (x) { e = x.code + " " + x.message; }
      out.saveErr = e;
      // B3 对照组：绕过 BattleLog 直接灌 1001 条，存档校验仍应拒绝
      st.battleLog = Array.from({ length: 1001 }, (_, i) => "绕过 " + i);
      let e2 = "";
      try { await W.GameStore.save(st, { trusted: true }); }
      catch (x) { e2 = x.code + " " + x.message; }
      out.control = e2;
      // B4 再走真实链立刻收敛
      W.BattleLog.add(st, "收敛验证");
      out.after = { len: st.battleLog.length, first: String(st.battleLog[0]) };
      let e3 = "";
      try { await W.GameStore.save(st, { trusted: true }); }
      catch (x) { e3 = x.code + " " + x.message; }
      out.afterSaveErr = e3;
      // B5 牌局记录面板 999 条 DOM 与渲染上界
      document.querySelector("[data-open-battle-log]")?.click();
      const t2 = performance.now();
      W.render?.();
      out.panel = { ms: +(performance.now() - t2).toFixed(1),
        entries: document.querySelectorAll(".battle-log-entry").length,
        countLabel: document.querySelector(".battle-log-panel small")?.textContent };
      document.querySelector("[data-close-battle-log]")?.click();
      return out;
    });
    ck("B0 真实玩家阵容装配：安倍卡露娜 + 英雄级（300%）内英组杀手樱羽丽莎固定组，不死食尸鬼/吸魔邪眼/轻身飞翼齐",
      B.cap === 1000 && B.allyRefs.includes("abe_karuna")
      && B.enemyIds.includes("assassin_sakura_risa")
      && Math.max(...B.enemyHp) >= 1230
      && ["轻身飞翼", "吸魔邪眼", "不死食尸鬼"].every(n => B.risaSkills.includes(n)),
      { cap: B.cap, allyRefs: B.allyRefs, enemyIds: B.enemyIds, enemyHp: B.enemyHp,
        risaSkills: B.risaSkills });
    ck("B1 「牌堆摸完」不成立：清空全部 piles 后真实 draw 立即返回空、零异常零死循环",
      B.emptyDeck.ms < 50 && Array.isArray(B.emptyDeck.drawn)
      && B.emptyDeck.drawn.length === 0 && B.emptyDeck.drawErr === "",
      B.emptyDeck);
    ck("B2 真实日志链刷 1500 条稳定收敛到 999 条（存档上限 1000 留余量）、最新在前、state.log 仍 30、自动存档成功",
      B.pushed.len === 999 && /真实战报 1499/.test(B.pushed.first)
      && /真实战报 501/.test(B.pushed.last) && B.pushed.log === 30
      && B.saveErr === "" && B.afterSaveErr === "", B);
    ck("B3 对照组：绕过 BattleLog 直接灌 1001 条仍被 validateRaw 判 INVALID_SAVE_STRUCTURE（修复不削弱存档校验）",
      B.control === "INVALID_SAVE_STRUCTURE INVALID_SAVE_STRUCTURE", B.control);
    ck("B4 越界后任意一次真实日志写入立刻收敛回 999 条并恢复存档",
      B.after.len === 999 && B.after.first === "收敛验证", B.after);
    ck("B5 牌局记录面板条数有上界、DOM 与渲染耗时不再随长局无限增长",
      B.panel.entries === 999 && B.panel.countLabel === "999条"
      && B.panel.ms < 400 && B.renderMs < 400, B.panel);
    ck("B6 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 4));
    console.log(`\n601 魔眼移牌动画与牌局记录上限实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
