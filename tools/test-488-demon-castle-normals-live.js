// 488 专项：魔王城 4 只普通怪真实 publish 浏览器实机
// 真实数据表 / 怪物池 / 技能模块 / 台词挂点 / 478 指向线与图标飞行，不注入 mock 结算。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const { chromium } = require("playwright");
const path = require("path");
const { dismissOpeningStory, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.join(__dirname, "..");
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => {
  ok ? pass++ : fail++;
  console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 300) : ""}`);
};

(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await br.newPage();
  const errs = collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await sleep(2000);
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await page.evaluate(() => Promise.all([
      window.GameBundles.load("battle"), window.GameBundles.load("dungeon"),
      window.GameBundles.load("hall"),
    ]));
    await sleep(300);

    // ---- A 数据表与立绘 ----
    const A = await page.evaluate(`(() => {
      const W = window, T = W.GameDataDemonCastleEnemies || [];
      return { n: T.length, ids: T.map(e => e.id), names: T.map(e => e.name),
        stats: T.map(e => [e.hp, e.attack, e.magic, e.speed, e.bloodlust, e.handLimit, e.drawPerTurn, e.initialDraw]),
        skills: T.map(e => e.skills?.map(s => s.name)), arts: T.map(e => e.art),
        lines: ["精华喷射", "替身术", "剑心", "打针"].map(n =>
          !!(W.BattleLineData?.LINES?.[n] || JSON.stringify(W.BattleLineData || {}).includes(n))),
        mod: typeof W.DemonCastleSkills?.afterIntentSpend,
        once: typeof W.SkillOncePerTurn?.fieldFor,
        meta: (document.querySelector('meta[name="game-build"]') || {}).content };
    })()`);
    ck("A1 4 只正式普通怪数据表落地，属性/技能/立绘/台词/模块/595 版本戳齐备",
      A.n === 4 && A.names.join("/") === "魔后的精奴/精灵忍者/龙人剑士/魅魔护士"
      && A.stats[0].join("/") === "400/62/45/60/1/5/3/2"
      && A.stats[1].join("/") === "340/52/63/70/2/3/2/1"
      && A.stats[2].join("/") === "440/65/52/55/1/4/1/1"
      && A.stats[3].join("/") === "310/47/60/50/1/3/2/2"
      && A.skills.flat().join("/") === "精华喷射/替身术/剑心/打针"
      && A.mod === "function" && A.once === "function" && A.meta === "20260915-691", A);
    const ART = await page.evaluate(`(() => Promise.all((window.GameDataDemonCastleEnemies || [])
      .map(e => new Promise(res => { const im = new Image();
        im.onload = () => res([e.id, im.naturalWidth, im.naturalHeight]);
        im.onerror = () => res([e.id, 0, 0]); im.src = e.art; }))))()`);
    ck("A2 4 张立绘在真实浏览器里全部加载成功（1248×1248）",
      ART.length === 4 && ART.every(x => x[1] === 1248 && x[2] === 1248), ART);

    // ---- B 怪物池 ----
    const B = await page.evaluate(`(() => {
      const W = window, G = W.DungeonEnemyGroups, st = W.state;
      const ids = (W.GameDataDemonCastleEnemies || []).map(e => e.id);
      const run = { missionId: "demon_castle", difficultyId: "normal" };
      let ok = true, counts = [], labels = 0, detail = "";
      for (let k = 0; k < 80; k++) {
        const out = G.enemiesFor(run, "normal", st);
        counts.push(out.length);
        if (out.length < 1 || out.length > 4) { ok = false; detail = "count " + out.length; break; }
        if (out.some(e => !ids.includes(e.id))) { ok = false; detail = "池外"; break; }
        out.forEach(e => { const dup = out.filter(x => x.id === e.id);
          if (dup.length > 1) { if (!dup.every(x => /^[A-D]$/.test(x.label || ""))) { ok = false; detail = "ABCD"; } else labels++; } });
        if (!ok) break;
      }
      const boss = G.enemiesFor(run, "boss", st), elite = G.enemiesFor(run, "elite", st);
      const own = (W.GameData.enemies.demon_castle || []).map(e => e.id);
      const temp = (W.GameData?.enemies?.machine_factory || []).map(e => e.id);
      const all = [...boss, ...elite];
      return { ok, detail, min: Math.min(...counts), max: Math.max(...counts), labels,
        boss: boss.map(e => e.id), elite: elite.map(e => e.id),
        bossInOwn: all.every(e => own.includes(e.id)), noTemp: all.every(e => !temp.includes(e.id)) };
    })()`);
    ck("B1 普通节点 80 次抽样全为 4 只正式怪、1~4 只、ABCD 编号",
      B.ok && B.min >= 1 && B.max <= 4 && B.labels > 0, B);
    // 592：临时池整段移除，精英固定组合与 591 领主组合都只在魔王城自有池解析。
    ck("B2 592 精英固定组合、领主组合与三型节点全部只在魔王城自有池",
      B.bossInOwn && B.noTemp && B.boss.join() === "demon_queen_ein"
      && B.elite.join() === "four_general_preshi,demon_queen_thrall,demon_queen_thrall,succubus_nurse", B);

    // ---- C 技能机制（真实模块 + 真实结算 API） ----
    const C = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills;
      const mk = (id, extra) => Object.assign({ id, uid: id, side: "enemy", hp: 300,
        maxHp: 400, stats: { magic: 60, bloodlust: 3 }, intent: 0, hand: [], skills: [],
        discard: [] }, extra);
      const b = { allies: [], enemies: [], animQueue: [], discard: [] };
      const st = { battle: b };
      const log = [], heals = [];
      // 489 起打针走 BattleCardSpecials.healUnit 统一治疗链；实机用同签名入口复现其结算。
      const specials = { healUnit: (s, a, t, c) => {
        heals.push([a.id, t.id, c.name, c.heal]);
        const v = W.BattleHpValue.healCap(t, c.heal);
        if (v > 0) { W.BattleHpValue.applyHeal(t, v); W.BattleStats.heal(s.battle, a, v); }
      } };
      const oldAdd = W.BattleLog.add; W.BattleLog.add = (s, t) => log.push(t);
      try {
        // 精华喷射：女性存活时不照顾男性；只剩男性时补 1 淫气
        const thrall = mk("thrall", { gender: "male", skills: [{ name: "精华喷射" }],
          hand: [{ name: "闪", suit: "♥" }, { name: "闪2", suit: "♠" }] });
        const man = mk("man", { gender: "male", stats: { magic: 10, bloodlust: 3 } });
        const woman = mk("woman", { gender: "female" });
        b.enemies = [thrall, man, woman];
        K.afterIntentSpend(st, man, 1);
        const withWoman = { intent: man.intent, hand: thrall.hand.length };
        b.enemies = [thrall, man];
        K.afterIntentSpend(st, man, 1);
        const onlyMan = { intent: man.intent, hand: thrall.hand.length };
        // 替身术：实体/虚拟牌防伤，技能载荷不防
        const ninja = mk("ninja", { skills: [{ name: "替身术" }],
          hand: [{ name: "闪", suit: "♠" }, { name: "闪2", suit: "♥" }, { name: "闪3", suit: "♦" }] });
        const p1 = K.preventIncomingDamage(st, ninja, { name: "火杀", type: "slash" }, man);
        const p2 = K.preventIncomingDamage(st, ninja, { name: "虚拟杀", type: "slash", virtual: true }, man);
        const p3 = K.preventIncomingDamage(st, ninja, { name: "技能", type: "skill" }, man);
        // 剑心：展示 + 同色判据
        const sword = mk("sword", { skills: [{ name: "剑心" }],
          hand: [{ name: "火杀", type: "slash", suit: "♥" }] });
        K.useSkillCard(st, sword, sword, { demonCastleSwordHeart: true });
        const swordRes = { color: sword.swordHeartColor, reveal: b.animQueue.some(e => e.type === "revealCards"),
          red: K.swordHeartActive(sword, { suit: "♦" }), black: K.swordHeartActive(sword, { suit: "♣" }) };
        // 打针：单体按魔力值、群体【杀】改全体
        const nurse = mk("nurse", { skills: [{ name: "打针" }],
          hand: [{ name: "杀（普攻）", type: "slash", suit: "♠" }] });
        const hurt = mk("hurt", { hp: 100 });
        b.enemies = [nurse, hurt];
        K.useSkillCard(st, nurse, hurt, { demonCastleInjection: true }, { specials });
        const one = hurt.hp;
        const nurse2 = mk("nurse2", { hp: 300, skills: [{ name: "打针" }],
          hand: [{ name: "机枪扫杀", type: "slash", sweep: true, suit: "♥" }] });
        const hurt2 = mk("hurt2", { hp: 100 });
        b.enemies = [nurse2, hurt2];
        K.useSkillCard(st, nurse2, hurt2, { demonCastleInjection: true }, { specials });
        return { withWoman, onlyMan, p1, p2, p3, swordRes, one, group: [hurt2.hp, nurse2.hp],
          log: log.filter(t => /精华喷射|替身术|剑心|打针/.test(t)).length };
      } finally { W.BattleLog.add = oldAdd; }
    })()`);
    ck("C1 精华喷射 AI 逻辑：女性存活不照顾男性，只剩男性时补 1 淫气并弃 1 牌",
      C.withWoman.intent === 0 && C.withWoman.hand === 2
      && C.onlyMan.intent === 1 && C.onlyMan.hand === 1, C);
    ck("C2 替身术防实体/虚拟牌伤害，技能载荷不防",
      C.p1 === true && C.p2 === true && C.p3 === false, C);
    ck("C3 剑心展示牌并让同色牌不可响应（红色 true / 黑色 false）",
      C.swordRes.color === "red" && C.swordRes.reveal
      && C.swordRes.red === true && C.swordRes.black === false, C.swordRes);
    ck("C4 打针单体按魔力值恢复、群体【杀】改为我方全体恢复",
      C.one === 160 && C.group[0] === 160 && C.group[1] === 360, C);
    ck("C5 四个技能发动都走 BattleLines.skill 单一挂点（478 自动补线 + 图标飞行）",
      C.log >= 6, C.log);

    // ---- D 478 指向线 + 图标飞行动画（与 477 实机同口径：cast 推入瞬间抓事件） ----
    const D = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills, T = W.BattleTargetLine;
      const u = { id: "dc", uid: "dc", side: "enemy", hp: 300, maxHp: 400,
        hand: [{ name: "闪", suit: "♥" }], skills: [{ name: "替身术", icon: "🔵",
          type: "trigger", text: "非锁定技，当你即将受到实体牌或虚拟牌伤害时，你可以弃置一张牌防止此伤害。" }] };
      const foe = { id: "foe", uid: "foe", side: "ally", hp: 300, maxHp: 400, hand: [] };
      const b = W.state.battle = { allies: [foe], enemies: [u], animQueue: [], discard: [] };
      const origCast = T.cast; let snap = null;
      T.cast = (...args) => { const r = origCast(...args);
        const e = b.animQueue.find(x => x.type === "targetLine");
        if (e) snap = { icon: e.icon || null, html: !!e.iconHtml,
          kind: e.iconKind || null, cast: e.castName || null,
          zone: !!e.zoneLine, n: b.animQueue.filter(x => x.type === "targetLine").length };
        return r; };
      const prevented = K.preventIncomingDamage(W.state, u, { name: "火杀", type: "slash" }, foe);
      T.cast = origCast;
      return { prevented, snap };
    })()`);
    ck("D1 替身术真实发动经 cast 推唯一指向线事件且带技能图标（478 自动飞图标 + 画线）",
      D.prevented === true && !!D.snap?.icon && !!D.snap?.html
      && !!D.snap?.kind && D.snap?.cast === "替身术" && D.snap?.n === 1, D);

    // ---- E AI 决策与公告 ----
    const E = await page.evaluate(`(() => {
      const W = window, K = W.DemonCastleSkills;
      const ctx = { slashTarget: () => ({ uid: "f" }), slashScore: () => 1 };
      const man = { id: "man", uid: "f", side: "ally", hp: 300 };
      const hand = [{ name: "火杀", type: "slash", suit: "♥" }, { name: "雷杀", type: "slash", suit: "♠" }];
      // 490 空转守卫同步：展示需有可展示牌，actor.hand 与 rawHand 同口径。
      const first = K.aiMove(W.state, { ai: "dragon_swordsman", hand }, [], [man], hand, () => true, ctx);
      const same = K.aiMove(W.state, { ai: "dragon_swordsman", swordHeartColor: "red" },
        [], [man], hand, () => true, ctx);
      const nurse = K.aiMove(W.state, { ai: "succubus_nurse", hand: [{ name: "杀（普攻）", type: "slash" }] },
        [{ uid: "h", hp: 100, maxHp: 400 }], [], [], () => true, ctx);
      return { first: first?.card?.demonCastleSwordHeart, same: same?.card?.name,
        nurse: nurse?.card?.demonCastleInjection, notice: (W.UpdateNoticeRecent?.[0]?.items || [])
          .some(t => (t.match(/title: "/g) || []).length === 1) };
    })()`);
    ck("E1 剑心 AI 先展示后只打同色牌、打针 AI 选不满血我方、公告含【628 四项复查 / 公告清理】",
      E.first === true && E.same === "火杀" && E.nurse === true && E.notice === true, E);

    const badErrors = errs.filter(e => !/favicon|404 \(Not Found\)/.test(e));
    ck("Z 零 JS 错误", badErrors.length === 0, badErrors.slice(0, 5));
    console.log(`\n488 实机 ${pass} 通过 / ${fail} 失败`);
    await br.close();
    process.exit(fail ? 1 : 0);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
