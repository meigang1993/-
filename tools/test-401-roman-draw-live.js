// 401 实机：罗曼摸牌属性调整（基础 2+1 / 4+1）真实浏览器验证。
// 真实 publish bundle + BattleRuntimeHelpers 公式 + BattleSystem.draw 真实摸牌。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  try {
    await startRegressionBattle(page);
    const r = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const roman = (W.GameData?.characters || []).find(c => c.id === "roman");
      const helpers = W.BattleRuntimeHelpers?.();
      const initCount = roman && helpers ? helpers.initialDrawCount(roman) : null;
      const turnCount = roman && helpers ? helpers.turnDrawCount(roman) : null;
      // 真实摸牌：把 allies[0] 的 stats 换成罗曼 stats，清空手牌 / 补牌堆
      const u = b.allies[0];
      const beforeStats = u.stats;
      u.stats = { ...roman.stats };
      u.hand = [];
      b.deck = Array.from({ length: 60 }, (_, i) => ({
        name: "杀（普攻）", type: "slash", suit: "♠", id: "draw" + i }));
      const draw = W.BattleSystem?.draw;
      const drawnInit = typeof draw === "function" ? draw(u, initCount, b) : null;
      const afterInit = u.hand.length;
      const drawnTurn = typeof draw === "function" ? draw(u, turnCount, b) : null;
      const afterTurn = u.hand.length;
      u.stats = beforeStats;
      return {
        hasRoman: !!roman, stats: roman && { ...roman.stats },
        initCount, turnCount, drawnInit: drawnInit?.length ?? null,
        afterInit, drawnTurn: drawnTurn?.length ?? null, afterTurn,
        bundleHas: (W.GameDataRoman ? true : false),
        build: W.GameData?.gameBuild || "",
      };
    });
    console.log("ROMAN_DRAW =", JSON.stringify(r));
    check("401 罗曼 0 级数据表为 drawPerTurn 1 / initialDraw 1（加成值口径）",
      r.hasRoman && r.stats.drawPerTurn === 1 && r.stats.initialDraw === 1, r.stats);
    check("401 运行时公式：初始摸牌 4+1=5、每回合摸牌 2+1=3",
      r.initCount === 5 && r.turnCount === 3,
      { initCount: r.initCount, turnCount: r.turnCount });
    check("401 真实 BattleSystem.draw：起手摸 5 张、再摸 3 张全部到手",
      r.afterInit === 5 && r.drawnInit === 5
      && r.afterTurn === 8 && r.drawnTurn === 3,
      { afterInit: r.afterInit, drawnInit: r.drawnInit, afterTurn: r.afterTurn, drawnTurn: r.drawnTurn });
    check("401 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n401 · 罗曼摸牌属性调整专项  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
