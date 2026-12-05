// 388 浏览器实机：卡牌图鉴「来源」显示真实中文怪物名，且归属登记零回归。
// 真实装配完整 GameData，不注入假数据；另走产品自己的图鉴面板渲染。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { openGame, startFreshGame, dismissOpeningStory } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

const RUINS = {
  "拼杀": "机械AI龙", "魔之连杀": "机械AI龙",
  "魅惑术": "XX型凋零者1312号", "魅杀": "XX型凋零者1312号",
  "偷袭": "内英组杀手希尔德", "冰冻术": "内英组杀手希尔德",
  "流星杀": "武装直升机", "吸魔杀": "武装直升机",
  "物资私分": "装甲运输车", "枪林弹雨": "装甲运输车",
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await openGame(page);
  await startFreshGame(page);
  await dismissOpeningStory(page);

  const R = await page.evaluate(expected => {
    const W = window, G = W.GameData || {}, out = {};
    const codex = G.cardCodex || [];
    const byName = new Map(codex.map(c => [c.name, c]));
    const enemies = Object.values(G.enemies || {}).flat().filter(Boolean);
    const enemyByName = new Map(enemies.map(e => [e.name, e]));
    const enemyIds = [...new Set(enemies.map(e => e.id).filter(Boolean))];
    out.codexCount = codex.length;
    out.enemyCount = enemies.length;

    // ---------- A 废墟沙城 10 张 ----------
    out.ruins = Object.entries(expected).map(([name, monster]) => {
      const src = byName.get(name)?.source || "";
      return { name, source: src, want: `废墟沙城·${monster}`,
        ok: src === `废墟沙城·${monster}`,
        hasId: enemyIds.some(id => src.includes(id)) };
    });
    out.ruinsIssues = out.ruins.filter(r => !r.ok || r.hasId);

    // ---------- B 全库 60 条 source ----------
    out.sourceIssues = [];
    for (const c of codex) {
      const src = c.source || "";
      if (src === "初始拥有") continue;
      const monster = src.split("·").pop();
      if (enemyIds.some(id => src.includes(id)))
        out.sourceIssues.push({ name: c.name, src, reason: "残留英文 enemy id" });
      else if (!enemyByName.has(monster))
        out.sourceIssues.push({ name: c.name, src, reason: "怪物名不在敌人表" });
    }
    out.initialOwned = codex.filter(c => c.source === "初始拥有").map(c => c.name);

    // ---------- C 两张水下列车牌 ----------
    out.fish = ["双重打杀", "暴走杀"].map(n => ({ name: n,
      source: byName.get(n)?.source || null }));

    // ---------- D 归属登记零回归（只改文案，不动三表） ----------
    const eliteNames = new Set((G.eliteCards || []).map(c => c.name));
    const unlockNames = new Set(Object.values(G.eliteUnlocks || {}).flat());
    out.ownership = {
      ruinsInElite: Object.keys(expected).filter(n => !eliteNames.has(n)),
      ruinsInUnlocks: Object.keys(expected).filter(n => !unlockNames.has(n)),
      unlockKeys: Object.keys(G.eliteUnlocks || {}).length,
      unlockKeysMissingEnemy: Object.keys(G.eliteUnlocks || {})
        .filter(id => !enemies.some(e => e.id === id)),
      eliteWithoutCodex: [...eliteNames].filter(n => !byName.has(n)),
    };
    return out;
  }, RUINS);

  check("S1 真实装配：图鉴 60 条、敌人表 44 只",
    R.codexCount === 60 && R.enemyCount === 44,
    { codexCount: R.codexCount, enemyCount: R.enemyCount });
  check("S2 废墟沙城 10 张来源全部为「废墟沙城·<中文怪物名>」，零英文 id",
    R.ruinsIssues.length === 0, R.ruinsIssues);
  check("S3 10 张来源里的怪物名逐字命中敌人表",
    R.ruins.every(r => r.ok), R.ruins.filter(r => !r.ok));
  check("S4 全库图鉴来源零异常（无 id 残留、怪物名均真实存在）",
    R.sourceIssues.length === 0, R.sourceIssues.slice(0, 5));
  check("S5 初始拥有的基础牌仍标「初始拥有」，未被误改成掉落来源",
    R.initialOwned.length >= 5, R.initialOwned);
  check("S6 【双重打杀】【暴走杀】来源对齐怪物全名「鱼人武士安倍麦克」",
    R.fish.every(f => f.source === "水下列车·鱼人武士安倍麦克"), R.fish);
  check("S7 只改文案：10 张牌仍全部登记在 eliteCards 与 eliteUnlocks",
    R.ownership.ruinsInElite.length === 0 && R.ownership.ruinsInUnlocks.length === 0,
    R.ownership);
  check("S8 24 个掉落组仍全部命中真实怪物、精英牌零图鉴孤儿",
    R.ownership.unlockKeys === 24
    && R.ownership.unlockKeysMissingEnemy.length === 0
    && R.ownership.eliteWithoutCodex.length === 0, R.ownership);

  // ---------- E 产品图鉴面板真实渲染 ----------
  const UI = await page.evaluate(() => {
    const W = window, st = W.state;
    // villa.js 的 modal map 里牌库面板的 key 是 "deck"，不是 "collection"；
    // 写错会被 modal() 重置成 null，图鉴面板根本不会渲染。
    st.view = "hall"; st.hallModal = "deck";
    st.cardCodex = true; st.selectedCodexCard = "拼杀";
    W.render?.();
    const detail = document.querySelector(".codex-card-detail .drop-source");
    const pick = document.querySelector('[data-codex-card="拼杀"]');
    return {
      hasPanel: !!document.querySelector(".card-codex-pop"),
      detail: detail?.textContent || null,
      tip: pick?.getAttribute("title") || null,
    };
  });
  check("S9 产品图鉴面板渲染出中文来源「废墟沙城·机械AI龙」",
    UI.hasPanel && !!UI.detail && UI.detail.includes("废墟沙城·机械AI龙")
    && !UI.detail.includes("mech_ai_dragon"), UI);
  check("S10 卡牌悬浮提示同样渲染中文来源、不残留 enemy id",
    !!UI.tip && UI.tip.includes("废墟沙城·机械AI龙")
    && !UI.tip.includes("mech_ai_dragon"), UI.tip?.slice(0, 120));

  // 再切到鱼人武士牌，验证 UI 也读的是修正后的全名
  const UI2 = await page.evaluate(() => {
    const W = window;
    W.state.selectedCodexCard = "双重打杀";
    W.render?.();
    const detail = document.querySelector(".codex-card-detail .drop-source");
    return { detail: detail?.textContent || null };
  });
  check("S11 图鉴面板渲染「水下列车·鱼人武士安倍麦克」",
    !!UI2.detail && UI2.detail.includes("水下列车·鱼人武士安倍麦克"), UI2);
  check("S12 全程零 JS 错误", errors.filter(t => !/favicon|ResizeObserver/.test(t)).length === 0,
    errors.filter(t => !/favicon|ResizeObserver/.test(t)).slice(0, 3));

  await browser.close();
  const fail = results.filter(r => !r.ok);
  results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
  console.log(`388 卡牌图鉴来源 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
