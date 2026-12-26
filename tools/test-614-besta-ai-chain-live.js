// 614 专项实机：暗影奇袭次数 / 奇袭后 AI 出牌链 / 妈妈母乳虚无暗杀 / 图鉴排版 / 描述瘦身。
// 用户「检查暗影奇袭次数是否正常，贝丝妲发动完奇袭好像没有使用牌，AI是不是有问题」。
// 真实 publish 浏览器：598 同款 hook-commit 自动出牌链 + 614 真实 drain 落位链双口径。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 900) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await page.goto(`file://${path.join(__dirname, "..", "publish", "index.html")}`);
    await page.locator("#view").waitFor({ state: "visible" });
    await page.locator("[data-start-game]").click();
    await HELP.dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });

    // ── A 魅魔图鉴解锁条件不再被下一行角色图遮挡 ──
    const A = await page.evaluate(() => {
      const W = window, st = W.state;
      st.view = "hall"; st.succubusCodex = true; W.render?.();
      const rows = [...document.querySelectorAll(".codex-char .unlock-line")].map(el => {
        const r = el.getBoundingClientRect(), card = el.closest(".codex-char").getBoundingClientRect();
        const cx = Math.min(r.right - 2, r.left + r.width / 2), cy = Math.min(r.bottom - 2, r.top + 4);
        const top = document.elementFromPoint(cx, cy);
        return { h: Math.round(r.height), overflow: Math.round(r.bottom - card.bottom),
          covered: !!(top && !el.contains(top) && !el.isSameNode(top)
            && !el.closest(".codex-char")?.contains(top)) };
      });
      return { n: rows.length, maxOverflow: Math.max(...rows.map(r => r.overflow)),
        covered: rows.filter(r => r.covered).length, maxH: Math.max(...rows.map(r => r.h)) };
    });
    ck("A1 38 条解锁描述全渲染、零溢出零遮挡（614 图鉴行高自适应）",
      A.n === 38 && A.maxOverflow <= 0 && A.covered === 0, A);

    // ── B 描述瘦身 ──
    const B = await page.evaluate(async () => {
      await Promise.all([window.GameBundles.load("hall"), window.GameBundles.load("battle"),
        window.GameBundles.load("dungeon")]);
      const t = (window.GameDataDemonCastleBoss || []).find(e => e.id === "breaker_besta")
        ?.skills?.find(s => s.name === "暗影奇袭")?.text || "";
      return { text: t, noIntentCost: (window.GameDataDemonCastleBoss || [])
        .find(e => e.id === "breaker_besta")?.skills?.find(s => s.name === "暗影奇袭")?.card?.noIntentCost };
    });
    ck("B1 暗影奇袭公开描述不写免淫气/闪抵消，机制字段 noIntentCost 仍在",
      !!B.text && !B.text.includes("不消耗淫气") && !B.text.includes("可以使用闪抵消")
      && B.noIntentCost === true, B);

    // ── C 真实 autoEnemy 链（598 同款 hook commit）次数与奇袭后出牌 ──
    const C = await page.evaluate(async () => {
      const W = window, st = W.state;
      const mk = async difficulty => {
        const src = W.DungeonEnemyGroups.fromIds(
          { missionId: "demon_castle", difficultyId: difficulty }, "boss", ["breaker_besta"], st);
        await W.BattleSetup().create(st, "demon_castle", () => {}, { test: true,
          enemies: src, allyIds: ["preshi"] });
        W.__b = st.battle; W.__en = st.battle.enemies[0];
      };
      const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash", virtual: false }, x);
      const reset = (hand, intent, allyHand) => {
        const b = W.__b, en = W.__en;
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.block = 0; u.hand = allyHand.slice(); });
        en.hp = en.maxHp; en.intent = intent; en.hand = hand.slice();
        en.shadowRaidUses = 0; en.usedMotherMilk = false; en.iceHaNoIntent = false;
        W.DemonCastleBestaSkills.playPhaseStart(st, en);
        st.log = []; W.render?.();
      };
      const runAuto = () => {
        const b = W.__b, en = W.__en; let nextAnim = 1;
        const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
          record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
          waitEffects: async () => {}, isCurrentState: () => true,
          reactionPending: () => !!(b.locked || b.reactionQueue?.length),
          visibleHand: u => u.hand.filter(c => !c._pendingDraw).length,
          isKillCard: W.CardUtils.isKillCard, nextAnim: () => nextAnim++ });
        const plays = [], origPush = b.animQueue.push;
        b.animQueue.push = function (...es) {
          const r = origPush.apply(this, es);
          for (const e of es) if (e.type === "enemyPlay" && e.commit) {
            plays.push({ card: e.card?.name, skill: !!e.card?._skill,
              uses: en.shadowRaidUses, intent: en.intent });
            e.commit();
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return r;
        };
        return inst(st, en, null, null).then(() => {
          b.animQueue.push = origPush;
          return { plays, limit: en.shadowRaidLimit, uses: en.shadowRaidUses,
            intent: en.intent, hand: en.hand.map(c => c.name),
            logs: (st.log || []).map(x => String(x.text || x)) };
        });
      };
      const out = {};
      await mk("normal");
      out.info = { name: W.__en.name, magic: W.__en.stats?.magic, bloodlust: W.__en.stats?.bloodlust };
      // C1 X=2（两黑牌）+ 红杀：奇袭 2 次后仍出杀
      reset([K("暗杀", "♠", { darkAssassination: true, scale: "magic" }),
        K("暗杀", "♣", { darkAssassination: true, scale: "magic" }), K("雷杀", "♥")], 1,
        [K("杀（普攻）", "♠"), K("闪", "♥", { type: "response" })]);
      out.c1 = await runAuto();
      // C2 X=1：奇袭 1 次后仍出杀
      reset([K("杀（普攻）", "♠"), K("雷杀", "♥")], 1,
        [K("杀（普攻）", "♠"), K("闪", "♥", { type: "response" }), K("蓄力", "♣", { type: "tactic" })]);
      out.c2 = await runAuto();
      // C3 目标空手：一次奇袭都不发动，直接出杀
      reset([K("杀（普攻）", "♠"), K("火杀", "♣"), K("雷杀", "♥")], 1, []);
      out.c3 = await runAuto();
      // C4 淫气 0、X=3：奇袭照常发动、淫气恒 0
      reset([K("暗杀", "♠", { darkAssassination: true, scale: "magic" }), K("火杀", "♣"),
        K("毒杀", "♠"), K("雷杀", "♥")], 0,
        [K("杀（普攻）", "♠"), K("闪", "♥", { type: "response" })]);
      out.c4 = await runAuto();
      return out;
    });
    const raidCount = r => r.plays.filter(p => p.card === "暗影奇袭").length;
    const afterRaid = r => r.plays.slice(raidCount(r)).filter(p => !p.skill).map(p => p.card);
    ck("C0 真实领主模板装配：破灭者贝丝妲、魔力 77、淫气上限 1",
      C.info.name === "破灭者贝丝妲" && C.info.magic === 77 && C.info.bloodlust === 1, C.info);
    ck("C1 676 口径：奇袭恰 2 次（黑牌数）、无 X 快照、uses 2、奇袭后继续出杀牌",
      raidCount(C.c1) === 2 && C.c1.limit === undefined && C.c1.uses === 2
      && afterRaid(C.c1).includes("雷杀") && C.c1.intent === 0, C.c1.plays);
    ck("C2 676 口径：奇袭恰 1 次（1 黑牌）、无 X 快照、uses 1、奇袭后继续出杀牌",
      raidCount(C.c2) === 1 && C.c2.limit === undefined && C.c2.uses === 1
      && afterRaid(C.c2).includes("雷杀"), C.c2.plays);
    ck("C3 目标空手时零奇袭、AI 直接出杀（canShadowRaid 收口）",
      raidCount(C.c3) === 0 && C.c3.uses === 0 && afterRaid(C.c3).includes("杀（普攻）"), C.c3.plays);
    ck("C4 淫气 0、无 X 快照仍可发动奇袭，全程 intent 恒 0（609 口径不退化）",
      raidCount(C.c4) === 2 && C.c4.limit === undefined && C.c4.uses === 2
      && C.c4.intent === 0 && C.c4.plays.every(p => p.intent === 0), C.c4.plays);
    ck("C5 每次奇袭战报写「本回合第 N 次」且次数与 uses 对齐",
      C.c1.logs.filter(t => /发动暗影奇袭.*本回合第[12]次/.test(t)).length === 2
      && C.c2.logs.filter(t => /发动暗影奇袭.*本回合第1次/.test(t)).length === 1);

    // ── D 真实 drain 落位链：妈妈母乳虚无【暗杀】被 AI 使用 ──
    const D = await page.evaluate(async () => {
      const W = window, st = W.state;
      const src = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", ["breaker_besta"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {}, { test: true,
        enemies: src, allyIds: ["preshi"] });
      const b = st.battle, en = b.enemies[0];
      const K = (n, s) => ({ name: n, suit: s, type: "slash", virtual: false });
      b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
      b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000;
        u.hand = [K("杀（普攻）", "♠"), { name: "闪", type: "response", suit: "♥" }]; });
      en.hp = en.maxHp; en.intent = 1; en.hand = [K("杀（普攻）", "♠"), K("火杀", "♣"), K("毒杀", "♠")];
      en.shadowRaidUses = 0; en.usedMotherMilk = false;
      W.DemonCastleBestaSkills.playPhaseStart(st, en);
      st.log = [];
      const origPush = b.animQueue.push;
      b.animQueue.push = function (...es) {
        const r = origPush.apply(this, es);
        if (this.length && !W.BattleEffects.draining && !W.BattleEffects.animating)
          W.BattleEffects.drain(st, () => {});
        return r;
      };
      let nextAnim = 1;
      const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
        record: (s, t) => W.BattleLog.add(s, t),
        wait: ms => new Promise(r => setTimeout(r, Math.min(ms, 30))),
        waitEffects: async () => { await W.BattleEffects.whenIdle(); },
        isCurrentState: () => true,
        reactionPending: () => !!(b.locked || b.reactionQueue?.length),
        visibleHand: u => u.hand.filter(c => !c._pendingDraw).length,
        isKillCard: W.CardUtils.isKillCard, nextAnim: () => nextAnim++ });
      await Promise.race([inst(st, en, () => {}, () => true),
        new Promise(r => setTimeout(r, 20000))]);
      b.animQueue.push = origPush;
      const logs = (st.log || []).map(x => String(x.text || x));
      return { relics: en.battleRelics, usedMotherMilk: en.usedMotherMilk,
        raid: logs.filter(t => /发动暗影奇袭/.test(t)).length,
        milk: logs.some(t => /发动妈妈母乳/.test(t)),
        assassinations: logs.filter(t => /使用♠暗杀/.test(t)).length,
        noCost: logs.filter(t => /暗杀不消耗淫气/.test(t)).length,
        pending: en.hand.filter(c => c._pendingDraw).length,
        animLeft: b.animQueue.length, intent: en.intent };
    });
    ck("D1 英雄级自带妈妈镰刀/妈妈母乳，真实 drain 链下发动妈妈母乳且无待播牌残留",
      D.relics.join() === "妈妈镰刀,妈妈母乳" && D.usedMotherMilk === true
      && D.pending === 0 && D.animLeft === 0, D);
    ck("D2 奇袭后 AI 继续出牌：生成的 2 张虚无【暗杀】都被真实使用且不消耗淫气",
      D.raid >= 1 && D.milk && D.assassinations === 2 && D.noCost === 2, D);

    const errs = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("E1 全程零相关 JS 错误", errs.length === 0, errs.slice(0, 3));
    console.log(`\n614 贝丝妲 AI / 奇袭次数 / 图鉴排版专项实机  ${R.filter(x => x[1]).length} / ${R.length}`);
  } finally {
    await browser.close();
  }
  process.exit(R.every(x => x[1]) ? 0 : 1);
})().catch(e => { console.error("FATAL", e); process.exit(1); });
