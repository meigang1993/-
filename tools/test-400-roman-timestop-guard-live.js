// 400 复查五 · 罗曼时停守卫 + 公告新日期条目专项（真实 publish file:// + 真实模块 API）
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const { dismissOpeningStory, collectErrors, startRegressionBattle } = require(
  path.join(ROOT, "tests", "helpers", "preview-game.js"));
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

    // ── A. 公告：真实数据 + 真实 render + 大厅徽标 ──
    const notice = await page.evaluate(`(() => {
      const W = window, A = W.UpdateNoticeRecent || [], U = W.UpdateNotice;
      const html = U.render();
      const h3 = [...html.matchAll(/<h3>([^<]*)<\\/h3>/g)].map(m => m[1]);
      return { badge: U.latest(), latest: U.latestDate(), count: A.length,
        first: A[0]?.title, firstItems: A[0]?.items?.length || 0,
        second: A[1]?.title,
        firstText: (A[0]?.items || []).join(" | "),
        secondHasRoman: (A[1]?.items || [])(.join("").match(/title: "/g) || []).length === 1,
        thirdHasRoman: (A[2]?.items || [])(.join("").match(/title: "/g) || []).length === 1,
        h3: h3.slice(0, 3), footer: (html.match(/<time[^>]*>[^<]*<\\/time>/) || [])[0] || "",
        hallBadge: document.body.innerText.includes("2026.12.11") };
    })()`);
    console.log("A.notice =", JSON.stringify({ ...notice, firstText: notice.firstText.slice(0, 160) }));
    check("A1 公告数组首期为 2026年12月11日 新日期条目，次期仍是 12月7日 原条目",
      notice.first === "2026年12月11日 · 今日更新"
      && notice.second === "2026年12月7日 · 今日更新"
      && notice.firstItems >= 6, notice);
    check("A2 三个新角色写进 12月11日 新条目，12月7日 罗曼条目保留、12月3日 旧条目不含 400 罗曼",
      ["鬼舞辻无零", "合成少女", "伊万迪"].every(k => notice.firstText.includes(k))
      && notice.secondHasRoman === true && notice.thirdHasRoman === false, notice);
    check("A3 单一日期源：徽标 2026.12.11、页脚 datetime 2026-12-11、渲染首期 h3 对齐",
      notice.badge === "2026.12.11" && notice.latest.iso === "2026-12-11"
      && notice.footer.includes('datetime="2026-12-11"')
      && notice.footer.includes("更新至2026年12月11日")
      && notice.h3[0] === "2026年12月11日 · 今日更新"
      && notice.h3[1] === "2026年12月7日 · 今日更新"
      && notice.h3[2] === "2026年12月3日 · 今日更新", notice);
    check("A4 大厅真实 DOM 里显示新徽标 2026.12.11",
      notice.hallBadge === true, notice);

    await startRegressionBattle(page);

    // ── B. 时停守卫（全用真实 MieryulaTimeStop，靠 statuses 挂标记）──
    const r = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, R = W.RomanSkills,
        C = W.CardUtils, D = W.GameDataRoman, TS = W.MieryulaTimeStop;
      const a = b.allies[0], mate = b.allies[1] || a, e = b.enemies[0];
      const out = {};
      const reset = (hp = 75) => {
        TS.clear(st);
        a.ref = "roman"; a.name = "罗曼"; a.side = "ally";
        a.hp = hp; a.maxHp = 75; a.statuses = [];
        a.skills = (D.characters[0].skills || []).map(s => ({ ...s }));
        a.intent = 0; a.intentMaxBonus = 0; a.romanAwakened = false;
        a.art = D.ARTS.base; a.avatar = a.art;
        delete a.romanRageRoundNo;
        a.hand = []; a.deck = Array.from({ length: 30 },
          () => C.cloneEntity("闪", { suit: "♥" }));
        b.allies.concat(b.enemies).forEach(u => { if (u === a) return;
          u.hp = 600; u.maxHp = 600; u.hand = []; u.statuses = [];
          u.noResponse = false; });
        b.activeUid = a.uid; b.phase = 4; b.locked = false;
        b.romanRagePicker = null; b.pendingVictory = null; b.pendingDefeat = null;
        b.animQueue = []; st.log = [];
      };

      // B1 真实时停：picker 挂起后给罗曼挂「时停」状态
      reset();
      R.playPhaseStart(st, a);
      const up = !!b.romanRagePicker;
      a.statuses = [TS.KEY];
      const disabled = TS.isSkillDisabled(a);
      const ret = R.chooseRage(st, 0);
      out.B1 = { up, disabled, ret, hp: a.hp, bonus: a.intentMaxBonus,
        pickerAfter: !!b.romanRagePicker, lockedAfter: !!b.locked,
        log: (st.log || []).join(" | ").slice(0, 240) };

      // B1b 时停解除后同轮可重新弹（幂等令牌没写）
      a.statuses = [];
      R.playPhaseStart(st, a);
      out.B1b = { rePicked: !!b.romanRagePicker };

      // B2 普雷希在队 + 罗曼真实时停，开局不觉醒
      reset();
      mate.ref = D.PRESH_ID; mate.name = "普雷希"; mate.hp = 100; mate.maxHp = 100;
      a.statuses = [TS.KEY];
      R.battleStart(st);
      out.B2 = { stopped: TS.isSkillDisabled(a), awakened: !!a.romanAwakened,
        hasCourage: (a.skills || []).some(s => s.name === "战斗之勇"),
        art: a.art };

      // B3 对照：非时停，普雷希在队开局觉醒 + 特殊立绘
      reset();
      mate.ref = D.PRESH_ID; mate.name = "普雷希"; mate.hp = 100; mate.maxHp = 100;
      st.equippedSkins = st.equippedSkins || {};
      st.equippedSkins.roman = (D.skins || [])[0]?.id;
      R.battleStart(st);
      out.B3 = { awakened: !!a.romanAwakened,
        hasCourage: (a.skills || []).some(s => s.name === "战斗之勇"),
        art: a.art, expectSpecial: D.ARTS.awakenedSpecial };

      // B4 对照：非时停 402 单档弹窗仍精确（空手牌 X=0）
      reset();
      st.equippedSkins.roman = undefined;
      R.playPhaseStart(st, a);
      const r4 = R.chooseRage(st, 0);
      out.B4 = { ret: r4, hp: a.hp, bonus: a.intentMaxBonus,
        intent: a.intent, max: R.intentMax(a),
        pickerAfter: !!b.romanRagePicker, lockedAfter: !!b.locked };

      // B5 时停直接挂起时 playPhaseStart 就不弹
      reset();
      a.statuses = [TS.KEY];
      R.playPhaseStart(st, a);
      out.B5 = { picker: !!b.romanRagePicker, locked: !!b.locked };

      // B6 时停期间实体杀不触发饮欲而战（既有守卫回归）
      reset();
      a.statuses = [TS.KEY];
      const card = C.cloneEntity("杀", { suit: "♠" });
      a.hand = [C.cloneEntity("闪", { suit: "♥" }), card];
      a.intent = 9;
      W.BattleSystem.useCard(st, a, e, card);
      out.B6 = { hpLoss: 600 - e.hp, drink: !!card._romanBloodDrink };

      return out;
    })()`);
    for (const k of Object.keys(r)) console.log(`${k} = ${JSON.stringify(r[k])}`);

    check("B1 真实时停：picker 挂起后被时停，chooseRage 拒绝并清挂起/锁定，不扣血不加上限",
      r.B1.up && r.B1.disabled && r.B1.ret === true
      && r.B1.hp === 75 && r.B1.bonus === 0
      && r.B1.pickerAfter === false && r.B1.lockedAfter === false
      && r.B1.log.includes("被时停"), r.B1);
    check("B1b 时停解除后同一轮可重新弹出弹窗",
      r.B1b.rePicked === true, r.B1b);
    check("B2 普雷希在队开局直接觉醒：真实时停的罗曼不觉醒、不拿派生技能、不换立绘",
      r.B2.stopped && r.B2.awakened === false && r.B2.hasCourage === false
      && r.B2.art === "./assets/new-portraits/roman.30d1548a.webp", r.B2);
    check("B3 对照组：非时停且装备特殊立绘时，开局觉醒仍走专属觉醒图",
      r.B3.awakened && r.B3.hasCourage && r.B3.art === r.B3.expectSpecial, r.B3);
    check("B4 对照组：非时停 402 弹窗仍精确（扣 38、空手牌 X=0、淫气 1/1、解锁）",
      r.B4.ret === true && r.B4.hp === 37 && r.B4.bonus === 0
      && r.B4.intent === 1 && r.B4.max === 1
      && !r.B4.pickerAfter && !r.B4.lockedAfter, r.B4);
    check("B5 时停直接挂起时出牌阶段开始就不弹 picker",
      r.B5.picker === false && r.B5.locked === false, r.B5);
    check("B6 时停期间实体杀不触发饮欲而战（既有守卫无回归）",
      r.B6.hpLoss === 10 && r.B6.drink === false, r.B6);
    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n400 复查五 · 罗曼时停守卫 / 公告新日期条目  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
