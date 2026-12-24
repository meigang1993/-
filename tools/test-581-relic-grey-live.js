// 581 续：全库 16 件主动饰品（633 海神之叉 / 642 盖伊两件纳入）「次数用尽后技能栏置灰」专项实机
// 真实 publish 浏览器 + 真实 UICommonSkillModel.skillState / BattleSystem.canPlay / render DOM
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push(!!ok); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 400) : ""}`); };
// 每件饰品的「满足条件」夹具：名牌、花色、消耗牌、队友、淫气、生命
const FIX = {
  "1124号长舌头": { intent: 0 },
  "军令状": { cards: [{ n: "♥A", suit: "♥" }, { n: "♥B", suit: "♥" }] },
  "魅魔钢叉": { cards: [{ n: "♥A", suit: "♥" }] },
  "刺客胶衣": { cards: [{ n: "♠A", suit: "♠" }] },
  "武器库": { ally: true },
  "淫技技师手套": { cards: [{ n: "♥A", suit: "♥" }] },
  "魔王名器": { cards: [{ n: "消耗牌", type: "consume" }] },
  "尸女乳房": { cards: [{ n: "♥A", suit: "♥" }], hurt: true },
  "鬼王扑克": { cards: [{ n: "♠A", suit: "♠", type: "slash" }] },
  "魅魔女王母乳": {},
  "魔后刺剑": { intent: 0, cards: [{ n: "消耗牌", type: "consume" }] },
  "妈妈母乳": {},
  "阿娜温女王母乳": { cards: [{ n: "♥A", suit: "♥" }, { n: "♥B", suit: "♥" }] },
  "海神之叉": {},
  "龙眼双刃斧": { cards: [{ n: "♠A", suit: "♠", type: "slash" }] },
  "霸龙女王母乳": {},
};
// 各饰品实际写入的「已发动」标记：字段名 + 取值口径（布尔 / 回合号）
const USED_FIELD = {
  "1124号长舌头": ["usedWithererTongue", "bool"],
  "军令状": [null, "none"],
  "魅魔钢叉": ["usedSuccubusFork", "bool"],
  "刺客胶衣": ["usedAssassinLatex", "bool"],
  "武器库": ["usedArsenal", "bool"],
  "淫技技师手套": ["usedPakikiGloveTurn", "turn"],
  "魔王名器": ["usedEvaMasterworkTurn", "turn"],
  "尸女乳房": ["ghoulBreastTurn", "turn"],
  "鬼王扑克": ["usedDemonPoker", "bool"],
  "魅魔女王母乳": ["usedQueenMilk", "bool"],
  "魔后刺剑": ["usedQueenRapier", "bool"],
  "妈妈母乳": ["usedMotherMilk", "bool"],
  "阿娜温女王母乳": ["usedAlwenQueenMilk", "bool"],
  "海神之叉": ["usedSeaGodFork", "bool"],
  "龙眼双刃斧": ["usedDragonEyeAxe", "bool"],
  "霸龙女王母乳": ["usedDragonQueenMilk", "bool"],
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const matrix = await page.evaluate(async ({ FIX, USED_FIELD }) => {
      const W = window, st = W.state, model = W.UICommonSkillModel();
      const markUsed = (me, b, name) => {
        const [field, kind] = USED_FIELD[name];
        if (field) me[field] = kind === "turn" ? b.turn : true;
      };
      const names = W.RelicSystem.all(st).filter(d => d?.activeCard).map(d => d.name);
      const rows = [];
      for (const name of names) {
        const fx = FIX[name] || {};
        (st.testEquipment ||= {}).preshi = [name];
        await W.BattleSetup().create(st, "demon_castle", () => {},
          { test: true, enemies: [{ id: "demon_queen_thrall", name: "魔后的精奴", hp: 400 }],
            allyIds: ["preshi"] });
        const b = st.battle, me = b.allies[0], en = b.enemies[0];
        b.phase = 4; b.activeUid = me.uid; b.locked = false; b.animQueue = [];
        b.turn = 7; me.intent = fx.intent ?? 3; en.intent = 3;
        if (fx.hurt) me.hp = Math.max(1, me.maxHp - 20);
        (fx.cards || []).forEach(c => me.hand.push({ name: c.n, type: c.type || "tactic", suit: c.suit || "♥" }));
        if (fx.ally) b.allies.push({ ...me, uid: "a1", name: "队友", hand: [] });
        const skill = model.skillsOf(me).find(s => s.name === name && s.source === "relic");
        const card = skill?.card ? { ...skill.card, _skill: true } : null;
        const before = { usable: model.skillState(me, skill, b).usable,
          canPlay: W.BattleSystem.canPlay(me, card, b) };
        markUsed(me, b, name);
        const state = model.skillState(me, skill, b);
        W.render?.();
        const btn = [...document.querySelectorAll(".hand-skills .skill")]
          .find(e => (e.getAttribute("title") || "").includes(name));
        rows.push({ name, before, after: { usable: state.usable,
          canPlay: W.BattleSystem.canPlay(me, card, b), reason: state.reason },
          dom: btn ? { disabled: btn.classList.contains("disabled"),
            aria: btn.getAttribute("aria-disabled"),
            clickable: btn.hasAttribute("data-skill-index") } : null });
      }
      return { names, rows };
    }, { FIX, USED_FIELD });
    ck("G1 全库主动饰品恰好 16 件、逐件都在矩阵里",
      matrix.names.length === 16 && Object.keys(FIX).length === 16
      && matrix.names.every(n => FIX[n] && USED_FIELD[n]), matrix.names);
    for (const r of matrix.rows) {
      // 军令状描述无「限一次」，不参与次数用尽判据，但仍须验证置灰 UI 口径生效
      const isUnlimited = r.name === "军令状";
      ck(`G2 ${r.name}：${isUnlimited ? "无限次饰品仍可发动且不置灰" : "次数用尽后 canPlay=false 且技能栏图标真实置灰、不可点"}`,
        isUnlimited
          ? r.after.usable === true && !r.dom.disabled && r.after.canPlay === true
          : r.before.usable === true && r.after.usable === false
            && r.after.canPlay === false && r.dom.disabled === true
            && r.dom.aria === "true" && r.dom.clickable === false,
        r);
    }
    // 真实点击链：母乳用完后图标置灰（不是只写标记）
    const real = await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = ["魅魔女王母乳"];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: [{ id: "demon_queen_thrall", name: "魔后的精奴", hp: 400 }], allyIds: ["preshi"] });
      const b = st.battle, me = b.allies[0];
      b.phase = 4; b.activeUid = me.uid; b.locked = false; b.animQueue = [];
      me.intent = 3; W.render?.();
      const btn = [...document.querySelectorAll(".hand-skills .skill")]
        .find(e => (e.getAttribute("title") || "").includes("魅魔女王母乳"));
      const idx = btn?.getAttribute("data-skill-index");
      return { idx, before: { disabled: btn?.classList.contains("disabled"),
        clickable: btn?.hasAttribute("data-skill-index") } };
    });
    if (real.idx !== null && real.idx !== undefined) await page.locator(`[data-skill-index="${real.idx}"]`).click();
    await page.waitForTimeout(250);
    const real2 = await page.evaluate(async () => {
      const W = window, st = W.state;
      await W.BattleEffects?.drain?.(st, () => {});
      await W.BattleEffects?.whenIdle?.();
      W.render?.();
      const btn = [...document.querySelectorAll(".hand-skills .skill")]
        .find(e => (e.getAttribute("title") || "").includes("魅魔女王母乳"));
      return { used: !!st.battle.allies[0].usedQueenMilk,
        disabled: btn?.classList.contains("disabled"),
        clickable: btn?.hasAttribute("data-skill-index"),
        reason: W.UICommonSkillModel().skillState(st.battle.allies[0],
          W.UICommonSkillModel().skillsOf(st.battle.allies[0])
            .find(s => s.name === "魅魔女王母乳"), st.battle).reason };
    });
    ck("G3 真实点击发动【魅魔女王母乳】后：图标立即置灰、不可再点、发动前不置灰",
      real.before.clickable === true && real.before.disabled === false
      && real2.used && real2.disabled === true && real2.clickable === false, { real, real2 });
    // 真实尸女乳房结算（回合号口径）
    const breast = await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = ["尸女乳房"];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: [{ id: "demon_queen_thrall", name: "魔后的精奴", hp: 400 }], allyIds: ["preshi"] });
      const b = st.battle, me = b.allies[0];
      b.phase = 4; b.activeUid = me.uid; b.locked = false; b.animQueue = []; b.turn = 9;
      me.intent = 3; me.hp = Math.max(1, me.maxHp - 20);
      me.hand.push({ name: "♥A", type: "tactic", suit: "♥" });
      const skill = W.UICommonSkillModel().skillsOf(me).find(s => s.name === "尸女乳房");
      const card = { ...skill.card, _skill: true };
      const before = { usable: W.UICommonSkillModel().skillState(me, skill, b).usable,
        field: W.SkillOncePerTurn.fieldFor(card) };
      W.TenriGhoulCards.useBreast(st, me, {});
      const state = W.UICommonSkillModel().skillState(me, skill, b);
      W.render?.();
      const btn = [...document.querySelectorAll(".hand-skills .skill")]
        .find(e => (e.getAttribute("title") || "").includes("尸女乳房"));
      return { before, turn: me.ghoulBreastTurn, battleTurn: b.turn,
        after: { usable: state.usable, canPlay: W.BattleSystem.canPlay(me, card, b) },
        dom: { disabled: btn?.classList.contains("disabled"), clickable: btn?.hasAttribute("data-skill-index") } };
    });
    ck("G4 真实【尸女乳房】发动（ghoulBreastTurn 回合号）后登记表命中、图标置灰",
      breast.before.usable === true && breast.before.field === "ghoulBreast"
      && breast.turn === breast.battleTurn && breast.after.usable === false
      && breast.after.canPlay === false && breast.dom.disabled === true
      && breast.dom.clickable === false, breast);
  } catch (e) { ck("FATAL 581 饰品置灰实机", false, e.message + " " + (e.stack || "").slice(0, 400)); }
  const rel = HELP.relevantErrors(errors);
  ck("E1 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(Boolean).length;
  console.log(`\n581 主动饰品置灰专项实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
