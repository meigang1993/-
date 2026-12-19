// 599 回归魔眼头像花色徽章 · 真实 publish 浏览器 DOM 量测实机
// 用户「回归魔眼，角色头像好像没有显示花色，参考拉芙技能，鬼牌狂欢」。
// 修复前留证：开眼后只有右上角状态栏里 9px、33×16 的「魔眼♥」文字胶囊，
// 头像中央零花色圆牌；拉芙【鬼牌狂欢】则是 26×26、18px 的大花色圆牌。
// 本实机直接量真实 DOM 的 computedStyle / getBoundingClientRect，不再只验类名存在。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 700) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const A = await page.evaluate(async () => {
      const W = window, st = W.state;
      const boss = W.DungeonEnemyGroups.enemiesFor(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", st);
      (st.testEquipment ||= {}).preshi = [];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: boss, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, en = b.enemies[0];
      W.__b = b; W.__en = en;
      W.render?.();
      const before = {
        eyeStatus: !!document.querySelector(".status-icon.magic-eye-suit"),
        bigBadge: !!document.querySelector(".joker-suit-badge.magic-eye-suit-badge"),
      };
      // 真实开眼链：判定 → 写 magicEyeSuit → 台词 → 战报
      const opened = W.DemonCastleBossCardEffects.resolve(st, en, null, { magicEye: true }, {});
      W.render?.();
      const info = el => {
        if (!el) return null;
        const c = getComputedStyle(el), r = el.getBoundingClientRect();
        return { text: el.textContent, cls: el.className, title: el.getAttribute("title"),
          font: parseFloat(c.fontSize), w: Math.round(r.width), h: Math.round(r.height),
          cx: Math.round(r.x + r.width / 2), cy: Math.round(r.y + r.height / 2),
          color: c.color, bg: c.backgroundColor, visible: c.visibility };
      };
      const badge = document.querySelector(".joker-suit-badge.magic-eye-suit-badge");
      const art = document.querySelector(".enemy-unit .unit-art");
      const bi = info(badge), ai = info(art);
      return { before, opened, suit: en.magicEyeSuit, badge: bi, art: ai,
        eyeStatus: !!document.querySelector(".status-icon.magic-eye-suit"),
        centered: bi && ai ? Math.abs(bi.cx - (ai.x0 || ai.cx)) : null,
        artBox: art ? (() => { const r = art.getBoundingClientRect();
          return { cx: Math.round(r.x + r.width / 2), top: Math.round(r.y) }; })() : null,
        logs: (st.log || []).map(x => String(x.text || x)).filter(x => /回归魔眼/.test(x)),
      };
    });
    ck("A1 真实开眼后头像中央出现大花色圆牌：文本=记录花色、26×26、18px、位于立绘水平中心",
      A.opened === true && !!A.suit && A.before.bigBadge === false
      && A.badge?.text === A.suit && A.badge.w === 26 && A.badge.h === 26
      && A.badge.font === 18 && A.badge.visible === "visible"
      && A.artBox && Math.abs(A.badge.cx - A.artBox.cx) <= 1,
      { before: A.before, suit: A.suit, badge: A.badge, artBox: A.artBox });
    ck("A2 不再是 9px「魔眼♥」小胶囊；悬停说明写全「同花色实体牌伤害后获得所有敌方各1张手牌」",
      A.eyeStatus === false && /回归魔眼记录花色/.test(A.badge?.title || "")
      && /与记录花色相同的实体牌伤害/.test(A.badge?.title || "")
      && /获得所有敌方角色各1张手牌/.test(A.badge?.title || "")
      && A.logs.some(x => /记录花色/.test(x)), { eyeStatus: A.eyeStatus, title: A.badge?.title, logs: A.logs });

    // B 四花色矩阵 + 死亡 / 非法花色 / 非艾恩单位负向 + activeInfo 大头像
    const B = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, en = W.__en;
      const marks = () => [...document.querySelectorAll(".joker-suit-badge.magic-eye-suit-badge")]
        .map(el => ({ text: el.textContent, cls: el.className, font: parseFloat(getComputedStyle(el).fontSize),
          w: Math.round(el.getBoundingClientRect().width),
          title: el.getAttribute("title") }));
      const rows = [];
      for (const suit of ["♥", "♦", "♠", "♣"]) {
        en.magicEyeSuit = suit; W.render?.();
        rows.push({ suit, m: marks()[0] || null });
      }
      // 大头像（当前行动者为艾恩）
      b.phase = 4; b.activeUid = en.uid; b.locked = false;
      en.magicEyeSuit = "♠"; W.render?.();
      const big = document.querySelector(".active-portrait-shell .joker-suit-badge.magic-eye-suit-badge");
      const active = big ? { text: big.textContent,
        font: parseFloat(getComputedStyle(big).fontSize),
        w: Math.round(big.getBoundingClientRect().width) } : null;
      // 死亡后消失
      en.hp = 0; W.render?.();
      const dead = marks().length;
      en.hp = 3600;
      // 非法花色 / 未开眼 / 非艾恩单位
      en.magicEyeSuit = undefined; W.render?.();
      const noEye = marks().length;
      en.magicEyeSuit = "★"; W.render?.();
      const badSuit = marks().length;
      en.magicEyeSuit = "♠";
      const other = { uid: "aX", ai: "someone_else", id: "someone_else",
        ref: "someone_else", hp: 100, magicEyeSuit: "♥" };
      W.render?.();
      const onOther = W.GameUIInfoMarks().magicEyeSuitMark(other);
      // 真实 afterDamageTaken 夺牌链仍按记录花色生效（显示改造不碰机制）
      b.allies.forEach(u => { u.hp = 9000; u.maxHp = 9000; u.hand = [
        { name: "闪", type: "response" }, { name: "闪2", type: "response" }]; });
      const before = en.hand.length;
      W.DemonCastleBossSkills.afterDamageTaken(st, b.allies[0], en,
        { type: "slash", suit: "♠" }, 10);
      const stole = en.hand.length - before;
      W.DemonCastleBossSkills.afterDamageTaken(st, b.allies[1], en,
        { type: "slash", suit: "♥" }, 10);
      const wrongSuit = en.hand.length - before - stole;
      return { rows, active, dead, noEye, badSuit, onOther, stole, wrongSuit,
        hasMark: typeof W.GameUIInfoMarks().magicEyeSuitMark };
    });
    ck("B1 四花色逐张显示正确字符与红/黑配色：♥♦ 红、♠♣ 黑，均为 26×26 / 18px 大圆牌",
      B.rows.length === 4 && B.rows.every((r, i) =>
        r.m?.text === ["♥", "♦", "♠", "♣"][i]
        && (i < 2 ? /\bred\b/.test(r.m.cls) : /\bblack\b/.test(r.m.cls))
        && r.m.w === 26 && r.m.font === 18
        && /回归魔眼记录花色/.test(r.m.title)), B.rows.map(r => [r.suit, r.m?.cls]));
    ck("B2 当前行动者大头像同步显示：34×34 / 24px；死亡、未开眼、非法花色、非艾恩单位都不误显示",
      B.active?.text === "♠" && B.active.w === 34 && B.active.font === 24
      && B.dead === 0 && B.noEye === 0 && B.badSuit === 0
      && B.onOther === "" && B.hasMark === "function", B);
    ck("B3 显示改造零机制回归：同花色实体牌受击仍夺牌、异花色不夺",
      B.stole === 3 && B.wrongSuit === 0, { stole: B.stole, wrongSuit: B.wrongSuit });

    // C 拉芙【鬼牌狂欢】同款对照（真实装配 + 真实渲染，确认参考原型未回归）
    const C = await page.evaluate(async () => {
      const W = window, st = W.state;
      const elite = W.DungeonEnemyGroups.fromIds(
        { missionId: "underwater_train", difficultyId: "normal" }, "elite", ["raff_assassin"]);
      if (!elite.length || elite[0].id !== "raff_assassin") return { err: "no raff" };
      (st.testEquipment ||= {}).preshi = [];
      await W.BattleSetup().create(st, "underwater_train", () => {},
        { test: true, enemies: elite, allyIds: ["preshi", "lokar", "manny"] });
      const raff = st.battle.enemies[0];
      raff.jokerSuit = "♥"; raff.jokerMode = "red"; W.render?.();
      const jk = document.querySelector(".joker-suit-badge:not(.magic-eye-suit-badge)");
      const info = el => el ? { text: el.textContent, cls: el.className,
        font: parseFloat(getComputedStyle(el).fontSize),
        w: Math.round(el.getBoundingClientRect().width),
        title: el.getAttribute("title") } : null;
      const art = document.querySelector(".enemy-unit .unit-art");
      const ar = art?.getBoundingClientRect();
      const jr = jk?.getBoundingClientRect();
      return { ai: raff.ai, joker: info(jk),
        centered: jr && ar ? Math.abs(Math.round(jr.x + jr.width / 2)
          - Math.round(ar.x + ar.width / 2)) <= 1 : false,
        magicEyeBadges: document.querySelectorAll(".magic-eye-suit-badge").length,
        fnSame: typeof W.GameUIInfoMarks().jokerSuitMark === "function"
          && typeof W.GameUIInfoMarks().magicEyeSuitMark === "function" };
    });
    ck("C1 参考原型拉芙【鬼牌狂欢】不回归：同款 26×26 / 18px 头像中央大花色圆牌，两徽章同模块同口径",
      !C.err && C.ai === "raff_assassin" && C.joker?.text === "♥"
      && C.joker.w === 26 && C.joker.font === 18 && C.centered
      && /鬼牌狂欢判定/.test(C.joker.title || "")
      && C.magicEyeBadges === 0 && C.fnSame, C);
    ck("C2 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 4));
    console.log(`\n599 回归魔眼头像花色徽章实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
