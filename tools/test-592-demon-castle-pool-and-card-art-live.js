// 592 魔王城临时池移除与四张卡图 · 真实 publish 浏览器实机（file://，不注入产品代码）
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", {
  paths: [__dirname, "/data/workspace/repo", "/data/workspace/lib/node_modules"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.join(__dirname, "..");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 320) : ""}`); };
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + String(e)));
  page.on("console", m => { if (m.type() === "error" && !/favicon|ERR_FILE_NOT_FOUND/.test(m.text())) errors.push("console: " + m.text()); });
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await sleep(2200);
    await page.locator("[data-start-game]").click();
    await HELP.dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await page.evaluate(() => Promise.all([window.GameBundles.load("battle"),
      window.GameBundles.load("dungeon"), window.GameBundles.load("hall")]));
    await sleep(200);

    const A = await page.evaluate(() => {
      const W = window, G = W.DungeonEnemyGroups;
      const own = (W.GameData.enemies.demon_castle || []).map(e => e.id);
      const mf = (W.GameData.enemies.machine_factory || []).map(e => e.id);
      const normals = W.GameDataDemonCastleEnemies.filter(e => e.type === "normal").map(e => e.id);
      const run = { missionId: "demon_castle", difficultyId: "normal" };
      const samples = [], all = [];
      for (let k = 0; k < 60; k++) {
        const out = G.enemiesFor(run, "normal", W.state).map(e => e.id);
        samples.push(out); all.push(...out);
      }
      const elite = G.enemiesFor(run, "elite", W.state).map(e => e.id);
      const boss = G.enemiesFor(run, "boss", W.state).map(e => e.id);
      const from = G.fromIds(run, "boss", ["demon_queen_ein"], W.state).map(e => e.id);
      const bounty = G.eliteGroup(W.GameData.enemies.demon_castle,
        W.GameData.difficulties.normal, "four_general_preshi", W.state).map(e => e.id);
      return { meta: document.querySelector('meta[name="game-build"]')?.content || "",
        own, mf, normals, samples, all, elite, boss, from, bounty,
        // 672：时点数值全部改由产品真相源动态同源，避免每轮补怪/补组后快照漂移。
        expectedOwn: [].concat(W.GameDataDemonCastleEnemies,
          W.GameDataDemonCastleElite || [], W.GameDataDemonCastleBoss || []).map(e => e.id),
        groups: [W.GameDataDemonCastleEliteGroup, W.GameDataDemonCastleMavicaGroup,
          W.GameDataDemonCastleGuyGroup, W.GameDataDemonCastleKasimGroup],
        notice: { periods: W.UpdateNoticeRecent.length,
          items: W.UpdateNoticeRecent[0]?.items?.length || 0,
          text: (W.UpdateNoticeRecent[0]?.items || []).join(" | ") },
        group: W.GameDataDemonCastleEliteGroup, groupBoss: W.GameDataDemonCastleBossGroup };
    });
    ck("A1 版本戳格式 / 自有分组与真相源同源 / 三型节点与 fromIds、赏金全在魔王城自有池且零机器工厂怪",
      /^20260915-\d+$/.test(A.meta) && A.own.join() === A.expectedOwn.join()
      && A.samples.every(x => x.length >= 1 && x.length <= 4 && x.every(id => A.normals.includes(id)))
      && A.all.every(id => A.own.includes(id)) && !A.all.some(id => A.mf.includes(id))
      && A.groups.some(g => g.join() === A.elite.join()) && A.bounty.join() === A.group.join()
      && ["demon_queen_ein", "breaker_besta"].includes(A.boss.join()) && A.from.join() === "demon_queen_ein"
      && ![...A.elite, ...A.boss, ...A.from].some(id => A.mf.includes(id)),
      { meta: A.meta, own: A.own, boss: A.boss, elite: A.elite, from: A.from, bounty: A.bounty });

    const B = await page.evaluate(() => {
      const W = window;
      const names = ["淫斗", "淫肉派对", "速杀", "整理箱"];
      const types = { "淫斗": "tactic", "淫肉派对": "tactic", "速杀": "slash", "整理箱": "consume" };
      return { urls: names.map(n => W.CardArt.url(n)), fallbacks: names.map(n => W.CardArt.fallbackUrl({ type: types[n] })),
        codex: names.map(n => W.GameData.cardCodex.some(c => c.name === n)),
        unlocks: { preshi: W.GameData.eliteUnlocks.four_general_preshi,
          ein: W.GameData.eliteUnlocks.demon_queen_ein },
        notice: { periods: W.UpdateNoticeRecent.length,
          items: W.UpdateNoticeRecent[0]?.items?.length || 0,
          text: (W.UpdateNoticeRecent[0]?.items || []).join(" | ") } };
    });
    ck("A2 CardArt 四张专属图各就位、互不重复且不等于类型兜底、图鉴与掉落登记同源",
      new Set(B.urls).size === 4
      && B.urls.every((u, i) => u.startsWith("./assets/generated/cards/card-art-") && u !== B.fallbacks[i])
      && B.codex.every(Boolean)
      && B.unlocks.preshi.join() === "淫斗,淫肉派对" && B.unlocks.ein.join() === "速杀,整理箱"
      && A.notice.periods === 1 && A.notice.items === 1
      && A.notice.text.includes("【新副本内容】"), B);

    const C = await page.evaluate(async () => {
      const W = window;
      const urls = ["淫斗", "淫肉派对", "速杀", "整理箱"].map(n => W.CardArt.url(n));
      return Promise.all(urls.map(u => new Promise(res => {
        const im = new Image();
        im.onload = () => res({ u, w: im.naturalWidth, h: im.naturalHeight, ok: true });
        im.onerror = () => res({ u, ok: false });
        im.src = u;
      })));
    });
    ck("A3 四张新卡图在真实浏览器内 384×384 全部解码成功、零破图",
      C.length === 4 && C.every(x => x.ok && x.w === 384 && x.h === 384), C);

    // 真实点选领主开战，确认自有池接线后战斗仍可正常建立
    await page.locator('[data-open-modal="team"]').click();
    await page.locator('[data-open-modal="testBattle"]').click();
    await page.locator("[data-start-test-battle]").waitFor({ state: "visible" });
    await page.locator('[data-test-enemy="0"]').click();
    // 672：领主在 testEnemies 的索引随新怪追加漂移，改由 id 动态反查。
    const lordIdx = await page.evaluate(() =>
      window.GameData.testEnemies.findIndex(e => e.id === "demon_queen_ein"));
    await page.locator(`[data-test-enemy="${lordIdx}"]`).click();
    await page.locator("[data-test-ally]").first().click();
    await page.locator("[data-start-test-battle]").click();
    await page.waitForFunction(() => !!window.state.battle, null, { timeout: 60000 });
    await sleep(800);
    const D = await page.evaluate(() => ({ battle: !!window.state?.battle,
      enemies: (window.state?.battle?.enemies || []).map(e => e.id),
      mission: window.state?.battle?.missionId }));
    ck("A4 592 后真实点选领主开战：战斗建立、敌方为魔后艾恩、missionId=demon_castle",
      D.battle && D.enemies.includes("demon_queen_ein") && D.mission === "demon_castle", D);
    ck("A5 全程零 JS 错误", errors.length === 0, errors);
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 900));
    R.push(["FATAL", false]);
  } finally { await browser.close(); }
  const bad = R.filter(([, ok]) => !ok);
  console.log(`\n592 魔王城临时池与四张卡图实机  ${R.length - bad.length} / ${R.length}`);
  if (bad.length) process.exitCode = 1;
})();
