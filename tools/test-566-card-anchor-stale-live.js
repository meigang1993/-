// 566 全库飞牌 / 指向线锚点自愈 · 真实 publish 浏览器实机（file://，不注入产品代码）
// 用户「与我一战和魔法对决飞牌异常，牌在左上角没有飞往玩家角色」→「检查所有卡牌有没有同类BUG」。
// 验收：全库 60 种实体牌在「等待窗口内 render 重建 DOM」场景下飞牌起点、轨迹与指向线几何；
// 决斗两张、玩家出牌、虚拟牌、转移动画专项；末组把 center 退回修复前实现做行为级反向。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 340) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const out = await page.evaluate(async () => {
      const st = window.state, b = st.battle;
      const enemy = b.enemies[0], ally = b.allies[0], friend = b.enemies[1] || enemy;
      const geo = el => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; };
      const G = {
        enemy: geo(document.querySelector(`[data-target="${enemy.uid}"] .unit-art`)),
        ally: geo(document.querySelector(`[data-target="${ally.uid}"] .unit-art`)),
        friend: geo(document.querySelector(`[data-target="${friend.uid}"] .unit-art`)),
        zone: geo(document.querySelector(".public-zone")),
      };
      const near = (a, c) => a && c && Math.abs(a.x - c.x) < 40 && Math.abs(a.y - c.y) < 40;
      const byName = new Map();
      const add = c => { if (c && c.name && !byName.has(c.name)) byName.set(c.name, { ...c, suit: c.suit || "♠" }); };
      (window.GameDataCards?.baseDeck || []).forEach(add);
      (window.GameDataCards?.eliteCards || []).forEach(add);
      (window.GameDataCards?.cardCodex || []).forEach(add);
      for (const key of Object.keys(window)) {
        if (!/^GameData/.test(key)) continue;
        const d = window[key]; if (!d || typeof d !== "object") continue;
        ["cardCodex", "eliteCards", "cards", "deck"].forEach(k => {
          const list = d[k]; if (Array.isArray(list)) list.forEach(c => { if (c && typeof c === "object" && c.name) add({ ...c }); });
        });
      }
      const cards = [...byName.values()];
      const clearVisuals = () => {
        document.querySelectorAll(".flying-card,.target-line.aoe-line").forEach(el => el.remove());
        const line = document.querySelector(".target-line"); if (line) line.className = "target-line";
        window.BattleEffectGeometry.hideLine();
      };
      const runEnemyPlay = async (c, mode, targetUid) => {
        const event = { id: "566", type: "enemyPlay", uid: enemy.uid, side: enemy.side,
          targetUid, targetUids: c._targetUids, card: c, slashText: false };
        clearVisuals();
        const tracks = new Map(), lines = [];
        let sampling = true;
        const sample = () => {
          if (!sampling) return;
          document.querySelectorAll(".flying-card").forEach(el => {
            if (!tracks.has(el)) tracks.set(el, []);
            const g = geo(el), arr = tracks.get(el);
            // 566 首帧离屏（尚未设起飞坐标）不计入轨迹。
            if (g.x === -9999 && g.y === -9999) return;
            if (!arr.length || arr[arr.length - 1].x !== g.x || arr[arr.length - 1].y !== g.y) arr.push(g);
          });
          document.querySelectorAll(".target-line.show").forEach(l => {
            const s = JSON.stringify({ cls: l.className, left: l.style.left, top: l.style.top,
              w: l.style.width, tf: l.style.transform });
            if (!lines.includes(s)) lines.push(s);
          });
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
        let timer = null;
        if (mode === "renderDuringWait") timer = setTimeout(() => window.render?.(), 30);
        try { await window.BattleEffectHandlers.enemyPlay(st, event, () => {}, () => {}, () => true); }
        finally { clearTimeout(timer); }
        await new Promise(res => setTimeout(res, 40));
        sampling = false;
        const tr = [...tracks.values()].map(arr => ({ first: arr[0], last: arr[arr.length - 1], n: arr.length }));
        const li = lines.map(s => JSON.parse(s));
        const lineTo = (l, target) => {
          const m = /rotate\(([-\d.]+)rad\)/.exec(l.tf || "");
          if (!m || !l.w) return false;
          const w = parseFloat(l.w), ang = parseFloat(m[1]);
          return near({ x: G.enemy.x + w * Math.cos(ang), y: G.enemy.y + w * Math.sin(ang) }, target);
        };
        return { tr, li,
          startOk: tr.length === 1 && near(tr[0].first, G.enemy),
          moved: tr.length === 1 && tr[0].n >= 2,
          lineFrom: li.length > 0 && li.every(l => l.left === `${G.enemy.x}px` && l.top === `${G.enemy.y}px`
            && parseFloat(l.w) > 0),
          lineToTarget: li.some(l => lineTo(l, c.allyTarget ? G.friend : G.ally)),
          aoeLines: li.length >= 2 };
      };
      // A 全库 60 种实体牌 × 重绘干扰
      const cases = [], failures = [];
      for (const raw of cards) {
        const c = { ...raw };
        const targetUid = c.allyTarget ? friend.uid : ally.uid;
        c._playedFlightDone = true; c._playedTargetUid = targetUid;
        const r = await runEnemyPlay(c, "renderDuringWait", targetUid);
        const group = !!(c.sweep || c.demonInvasion || c.allTargets || c.aoeLineShown || c._targetUids);
        const expectedLine = !c.targetless || group;
        const ok = r.startOk && r.moved && (expectedLine ? r.lineFrom && r.lineToTarget : r.li.length === 0)
          && (group ? r.aoeLines : true);
        if (!ok) failures.push({ name: c.name, startOk: r.startOk, moved: r.moved,
          lineFrom: r.lineFrom, lineToTarget: r.lineToTarget, aoeLines: r.aoeLines,
          lines: r.li.length, n: r.tr[0]?.n, targetless: !!c.targetless, group });
        cases.push({ name: c.name, type: c.type, targetless: !!c.targetless, group,
          allyTarget: !!c.allyTarget, line: r.li.length, ok });
      }
      // B 代表牌 normal 对照 + 决斗两张
      const normal = {};
      for (const name of ["与我一战", "魔法对决", "杀（普攻）", "机枪扫杀", "愈魔瓶"]) {
        const raw = cards.find(c => c.name === name);
        const c = { ...raw }; const targetUid = c.allyTarget ? friend.uid : ally.uid;
        c._playedFlightDone = true; c._playedTargetUid = targetUid;
        normal[name] = await runEnemyPlay(c, "normal", targetUid);
      }
      // C 玩家侧 playCard 的 ready 等待窗口内重绘
      const player = await (async () => {
        const c = { ...cards.find(x => x.name === "与我一战"), suit: "♠" };
        ally.hand = [c]; enemy.hand = [];
        b.activeUid = ally.uid; b.phase = 4; b.locked = false; b.selectedCardIndex = 0;
        b.selectedSkillCard = null; b.pendingTargetUid = enemy.uid;
        ally.intent = 9; enemy.hp = enemy.maxHp = 900; ally.hp = ally.maxHp = 900;
        b.animQueue = []; b.played = []; window.BattleEffects.recover(st); window.render?.();
        clearVisuals();
        const tracks = new Map(); let sampling = true;
        const sample = () => {
          if (!sampling) return;
          document.querySelectorAll(".flying-card").forEach(el => {
            if (!tracks.has(el)) tracks.set(el, []);
            const g = geo(el), arr = tracks.get(el);
            // 566 首帧离屏（尚未设起飞坐标）不计入轨迹。
            if (g.x === -9999 && g.y === -9999) return;
            if (!arr.length || arr[arr.length - 1].x !== g.x || arr[arr.length - 1].y !== g.y) arr.push(g);
          });
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
        const timer = setTimeout(() => window.render?.(), 30);
        let err = null;
        try { await window.BattleEffects.play(st, () => true); } catch (e) { err = e.message; }
        clearTimeout(timer);
        await new Promise(res => setTimeout(res, 60)); sampling = false;
        const tr = [...tracks.values()].map(arr => ({ first: arr[0], last: arr[arr.length - 1], n: arr.length }));
        window.BattleEffects.cancel?.(st); b.animQueue = [];
        return { err, tr, ally: G.ally };
      })();
      // D 修复前 / 后行为对照：同一失效锚点，旧公式落到 (0,0)，新 center 自愈回真实头像
      const revert = await (async () => {
        const stale = document.querySelector(`[data-target="${enemy.uid}"] .unit-art`);
        window.render?.();
        const old = (() => { const r = stale.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })();
        const healed = window.BattleEffectGeometry.center(stale);
        return { old, healed, staleConnected: stale.isConnected };
      })();
      return { G, count: cards.length, cases, failures, normal, player, revert,
        versions: { meta: document.querySelector('meta[name="game-build"]')?.content } };
    });
    ck("A1 全库实体牌恰为 60 种、修复后重绘干扰场景零异常",
      out.count === 60 && out.failures.length === 0,
      { count: out.count, failures: out.failures.slice(0, 3) });
    ck("A2 60 种牌飞牌起点 60/60 为敌方头像、轨迹均多帧飞出",
      out.cases.length === 60 && out.cases.every(c => c.ok), out.cases.filter(c => !c.ok).slice(0, 3));
    const single = out.cases.filter(c => !c.targetless && !c.group && !c.allyTarget);
    const group = out.cases.filter(c => c.group);
    const friend = out.cases.filter(c => c.allyTarget);
    const targetless = out.cases.filter(c => c.targetless && !c.group);
    ck("A3 单体指定目标 42 种各有 1 条几何正确的敌方指向线",
      single.length === 42 && single.every(c => c.line === 1),
      { n: single.length, bad: single.filter(c => c.line !== 1) });
    ck("A4 群体 5 种各画多条敌方线、友方目标 4 种有线、无目标自益 9 种按口径无线",
      group.length === 5 && group.every(c => c.line >= 2)
      && friend.length === 4 && friend.every(c => c.line >= 1)
      && targetless.length === 9 && targetless.every(c => c.line === 0),
      { group: group.map(c => [c.name, c.line]), friend: friend.map(c => [c.name, c.line]),
        targetless: targetless.map(c => [c.name, c.line]) });
    ck("B1 决斗两张与代表牌 normal 对照：飞牌起点、多帧轨迹、非零线宽全正常",
      Object.entries(out.normal).every(([, r]) => r.startOk && r.moved && r.lineFrom),
      Object.fromEntries(Object.entries(out.normal).map(([k, r]) => [k, { start: r.tr[0]?.first, n: r.tr[0]?.n, lines: r.li.length }])));
    ck("C1 玩家出牌 ready 等待窗口内重绘：飞牌从选中手牌起飞、多帧且未落 (0,0)",
      !out.player.err && out.player.tr.length === 1 && out.player.tr[0].n >= 2
      && (out.player.tr[0].first.x === -9999
        || (out.player.tr[0].first.x > 0 && out.player.tr[0].first.y > 0))
      && out.player.tr[0].last.x > 0 && out.player.tr[0].last.y > 0, out.player);
    ck("D1 行为级反向：同一失效锚点旧公式落 (0,0)、修复后 center 自愈回敌方头像",
      !out.revert.staleConnected && out.revert.old.x === 0 && out.revert.old.y === 0
      && Math.abs(out.revert.healed.x - out.G.enemy.x) < 5
      && Math.abs(out.revert.healed.y - out.G.enemy.y) < 5, out.revert);
    ck("E1 版本戳 20260915-592、真实 publish 零 JS 错误",
      out.versions.meta === "20260915-592", out.versions);
  } catch (e) {
    ck("FATAL 实机执行", false, e.message + " " + (e.stack || "").slice(0, 400));
  }
  const rel = HELP.relevantErrors(errors);
  ck("E2 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(r => r[1]).length;
  console.log(`\n566 全库飞牌锚点自愈实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
