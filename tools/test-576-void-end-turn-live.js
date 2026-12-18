// 576 虚无属性回合结束消耗 + 普雷希【女王调教】点击发动流程 · 真实 publish 浏览器实机
// 真实 BattleSetup / BattleSystem.endPlay / 技能栏点击链，不 mock 结算。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 360) : ""}`); };

const setup = async page => page.evaluate(async () => {
  const W = window, st = W.state;
  await W.BattleSetup().create(st, "demon_castle", () => {},
    { test: true, enemies: [{ id: "demon_queen_thrall", name: "魔后的精奴", hp: 400 }],
      allyIds: ["preshi"] });
  const b = st.battle, me = b.allies[0];
  b.phase = 4; b.activeUid = me.uid; b.locked = false; b.animQueue = [];
  (st.testEquipment ||= {})["preshi"] = ["魅魔女王母乳"];
  return true;
});

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    // A1：生成 2 张虚无【淫杀】不使用，真实结束回合链全部消耗。
    await setup(page);
    const A = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, me = b.allies[0];
      W.DemonCastleCardEffects.queenMilk(st, me,
        { name: "魅魔女王母乳", type: "tactic", queenMilk: true }, {});
      me.hand.push({ name: "杀（普攻）", type: "slash", slash: true });
      const before = { voids: me.hand.filter(c => c.void).length,
        hand: me.hand.length, consumed: (me.pileStats?.consumed || []).length };
      await W.BattleSystem.endPlay(st, () => {});
      const consumed = me.pileStats?.consumed || [];
      return { before, voids: me.hand.filter(c => c.void).length,
        consumed: consumed.length, voidNames: consumed.filter(c => c.void).map(c => c.name),
        normalLeft: me.hand.some(c => c.name === "杀（普攻）"),
        log: (st.battleLog || []).join(" ").slice(0, 600), turn: b.turn };
    });
    ck("A1 真实结束回合链：2 张未使用虚无【淫杀】全部进消耗堆、普通牌不被消耗、战报写明",
      A.before.voids === 2 && A.voids === 0
      && A.consumed === A.before.consumed + 2
      && A.voidNames.join() === "淫杀,淫杀" && A.normalLeft
      && A.log.includes("未使用的虚无牌"), A);

    // A2：用掉 1 张后结束，只消耗剩下那 1 张，不重复处置已使用的牌。
    await setup(page);
    const B = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, me = b.allies[0];
      W.DemonCastleCardEffects.queenMilk(st, me,
        { name: "魅魔女王母乳", type: "tactic", queenMilk: true }, {});
      const used = me.hand.find(c => c.void);
      me.hand.splice(me.hand.indexOf(used), 1);
      W.BattleCards.put(b, me, used, "consumed");
      const before = { left: me.hand.filter(c => c.void).length,
        consumed: (me.pileStats?.consumed || []).length };
      await W.BattleSystem.endPlay(st, () => {});
      return { before, consumed: (me.pileStats?.consumed || []).length,
        log: (st.battleLog || []).join(" ").slice(0, 600) };
    });
    ck("A2 已使用 1 张后：只消耗剩余 1 张、消耗堆恰好 +2、战报只提剩余那张",
      B.before.left === 1 && B.consumed === B.before.consumed + 1
      && B.log.includes("未使用的虚无牌淫杀被消耗"), B);

    // A3：时停清空结束阶段步骤，规则清算照常执行。
    await setup(page);
    const C = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, me = b.allies[0];
      W.DemonCastleCardEffects.queenMilk(st, me,
        { name: "魅魔女王母乳", type: "tactic", queenMilk: true }, {});
      const orig = W.MieryulaTimeStop.isSkillDisabled;
      try {
        W.MieryulaTimeStop.isSkillDisabled = () => true;
        await W.BattleSystem.endPlay(st, () => {});
        return { stopped: true, voids: me.hand.filter(c => c.void).length,
          consumed: (me.pileStats?.consumed || []).length,
          log: (st.battleLog || []).join(" ").slice(0, 500) };
      } finally { W.MieryulaTimeStop.isSkillDisabled = orig; }
    });
    ck("A3 时停清空结束阶段技能步骤后，未使用虚无牌仍按规则清算被消耗",
      C.stopped && C.voids === 0 && C.consumed === 2
      && C.log.includes("未使用的虚无牌"), C);

    // A4：普雷希【女王调教】真实点击发动流程（技能栏 → 点敌方 → 自动确认）。
    await setup(page);
    await page.evaluate(() => window.render?.());
    await page.locator('[data-skill-index="2"]').click();
    const click1 = await page.evaluate(() => ({ sel: window.state.battle.selectedSkillCard?.name,
      confirm: !!document.querySelector("[data-confirm-target]") }));
    await page.locator('[data-target="e0"]').first().click();
    await page.waitForTimeout(700);
    const D = await page.evaluate(() => {
      const b = window.state.battle, me = b.allies[0], en = b.enemies[0];
      return { trainedBy: en.trainedBy, used: me.usedQueenTraining,
        log: (window.state.battleLog || []).slice(0, 3),
        captions: (b.skillCaptions || []).map(c => c.text),
        badges: [...document.querySelectorAll(".status-icon.training-mark")].map(e => e.textContent),
        canPlay: window.BattleSystem.canPlay(me,
          { ...me.skills[2].card, _skill: true, skillName: "女王调教" }, b) };
    });
    ck("A4 点击发动流程：点技能栏选中【女王调教】→ 点敌方自动确认 → 标记/限定技置灰/战报/字幕/徽章齐全",
      click1.sel === "女王调教" && click1.confirm
      && D.trainedBy === "a0" && D.used === true && !D.canPlay
      && D.log.join(" ").includes("女王调教")
      && D.captions.some(t => t.includes("女王调教"))
      && D.badges.length === 1 && D.badges[0].includes("调"), { click1, D });
  } catch (e) {
    ck("FATAL 576 实机", false, e.message + " " + (e.stack || "").slice(0, 400));
  }
  const rel = HELP.relevantErrors(errors);
  ck("E1 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(r => r[1]).length;
  console.log(`\n576 虚无回合结束消耗与点击流程实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
