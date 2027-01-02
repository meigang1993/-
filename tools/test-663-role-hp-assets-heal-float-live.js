// 663 四项收口实机：真实 publish file:// 启动，验证普雷希角色行、全副本生命减 20%、
// 运行态素材请求零 404 / 零孤儿、植物共体恢复显示恢复数字（heal 飘字）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path"), fs = require("fs");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`OK ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${extra !== undefined ? " ← " + JSON.stringify(extra).slice(0, 600) : ""}`); }
};
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  const requests = [];
  page.on("request", r => { if (/\.(webp|png|jpg|ogg|mp3|wav|m4a)(\?|$)/i.test(r.url())) requests.push(r.url()); });
  const failed = [];
  page.on("requestfailed", r => { if (/\/assets\//.test(r.url())) failed.push(r.url()); });
  page.on("response", r => { if (r.status() >= 400 && /\/assets\//.test(r.url())) failed.push(`${r.status()} ${r.url()}`); });
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await sleep(1500);
    await page.locator("[data-start-game]").click();
    await HELP.dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await page.evaluate(() => Promise.all([window.GameBundles.load("battle"), window.GameBundles.load("hall"), window.GameBundles.load("dungeon")]));

    // A 选怪卡里的普雷希角色行
    await page.locator('[data-open-modal="team"]').click();
    await page.locator('[data-open-modal="testBattle"]').click();
    await page.locator("[data-start-test-battle]").waitFor({ state: "visible" });
    const A = await page.evaluate(`(() => {
      const cards = [...document.querySelectorAll("[data-test-enemy]")];
      const hit = cards.find(c => /四大将普雷希/.test(c.textContent));
      return { n: cards.length, line: hit?.querySelector(".role-line")?.textContent || null,
        text: hit?.textContent || null };
    })()`);
    check("01 选怪卡 54 张、普雷希名字下角色行按技能效果写（745 口径，非技能名字）", A.n === 54
      && A.line === "手牌压制与杀牌追击"
      && !/淫杀连击|母乳|女王威压|女王调教/.test(A.line || ""), A);

    // B 三档生命系数与 54 只怪逐只核对（相对 662 口径 ×0.8、其它属性不变）
    const B = await page.evaluate(`(() => {
      const W = window, G = W.GameData, GW = W.GameDataWorld, P = W.CharacterProgression;
      const keys = ["hp","attack","magic","speed"], charKey = { hp:"maxHp", attack:"attack", magic:"magic", speed:"speed" };
      const PREV = { normal: 0.7, elite: 3.2, boss: 4.8 }, CUR = G.enemyBalance;
      const chars = W.GameDataCharacters;
      const ref = (id,k) => chars.reduce((s,t)=>s+P.statsAt(t,GW.recommendedLevels[id][1])[charKey[k]],0)/chars.length;
      let total = 0, hpOK = true, othersOK = true, ratioOK = true;
      Object.entries(GW.recommendedLevels).forEach(([id]) => {
        const raw = GW.enemies[id], got = G.enemies[id], means = {};
        ["normal","elite","boss"].forEach(t => {
          const l = raw.filter(e => e?.type === t);
          means[t] = Object.fromEntries(keys.map(k => [k, l.length ? l.reduce((s,e)=>s+(Number(e[k])||0),0)/l.length : 0]));
        });
        got.forEach(e => {
          const orig = raw.find(x => x.id === e.id), t = e.type, tier = CUR[t];
          const w = k => means[t][k] > 0 ? Math.min(1.25, Math.max(0.8, (Number(orig[k])||0)/means[t][k])) : 1;
          const expect = (k,c) => Math.max(k === "hp" ? 10 : 1, Math.round(ref(id,k)*(k === "hp" ? c : tier[k])*w(k)));
          hpOK = hpOK && e.hp === expect("hp", tier.hp)
            && Math.abs(e.hp / Math.max(10, expect("hp", PREV[t])) - 0.8) < 0.03;
          othersOK = othersOK && ["attack","magic","speed"].every(k => e[k] === expect(k, tier.hp));
          total += 1;
        });
      });
      ratioOK = ["normal","elite","boss"].every(t => Math.abs(CUR[t].hp / PREV[t] - 0.8) < 1e-9);
      const sample = G.enemies.demon_castle.find(e => e.id === "demon_queen_ein");
      return { total, hpOK, othersOK, ratioOK, coef: CUR,
        scaling: { normal: G.scaleEnemyStats(sample, G.difficulties.normal, "boss").hp,
          hell: G.scaleEnemyStats(sample, G.difficulties.hell, "boss").hp },
        testMatch: JSON.stringify(G.testEnemies.map(e => [e.hp,e.attack,e.magic,e.speed]))
          === JSON.stringify(Object.values(G.enemies).flat().map(e => [e.hp,e.attack,e.magic,e.speed])) };
    })()`);
    check("02 三档生命系数 0.56 / 2.56 / 3.84，逐只为 662 口径 ×0.8",
      B.ratioOK && B.coef.normal.hp === 0.56 && B.coef.elite.hp === 2.56 && B.coef.boss.hp === 3.84
      && B.total === 54 && B.hpOK, B);
    check("03 攻击/魔力/速度、难度倍率与测试选怪同源且不回归",
      B.othersOK && B.scaling.normal * 3 === B.scaling.hell && B.testMatch, B);

    // C 运行态素材：零 404 / 零失败请求，且 253 个资产无孤儿（静态反查）
    const C = await page.evaluate(`(() => ({ imgs: [...document.images].filter(i => i.complete && i.naturalWidth === 0).length }))()`);
    const assetFiles = [];
    const go = rel => { for (const e of fs.readdirSync(path.join(ROOT, "publish/assets", rel), { withFileTypes: true })) {
      const r = path.join(rel, e.name); if (e.isDirectory()) go(r); else assetFiles.push(path.join("publish/assets", r).replace(/\\\\/g, "/")); } };
    go("");
    let prodText = "";
    const scan = base => { const walk = rel => { for (const e of fs.readdirSync(path.join(ROOT, base, rel), { withFileTypes: true })) {
      const r = path.join(rel, e.name); if (e.isDirectory()) walk(r);
      else if (/\.(js|html|css|json|map|txt|md)$/.test(e.name)) prodText += fs.readFileSync(path.join(ROOT, base, r), "utf8"); } }; walk(""); };
    ["src/original", "publish", "electron-entry"].forEach(scan);
    const orphan = assetFiles.filter(p => !prodText.includes(path.basename(p)));
    // 671 起魔王城卡图等素材只增不减，按 663 护栏 C2/C3 的「≥253、0 孤儿」动态口径。
    check("04 素材零未引用（≥253 动态口径）、真实浏览器资源请求零 404 / 零失败、无删除",
      assetFiles.length >= 253 && orphan.length === 0 && failed.length === 0 && C.imgs === 0,
      { n: assetFiles.length, orphan, failed: failed.slice(0, 5), brokenImgs: C.imgs, requested: requests.length });

    // D 植物共体恢复数字：启动真实测试战斗取合法 battle 上下文
    await page.locator("[data-start-test-battle]").click();
    await page.waitForFunction(() => !!window.state.battle, null, { timeout: 60000 });
    await sleep(900);
    const D = await page.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, H = W.BattleHpValue;
      const ally = b.allies[0], m = b.enemies[0];
      const savedSkills = m.skills || [], savedAi = m.ai, savedHp = m.hp, savedAllyHp = ally.hp;
      m.skills = [{ name: "植物共体", type: "passive", icon: "⭐" }].concat(savedSkills);
      m.ai = "four_general_mavica";
      m.hp = Math.max(1, H.maxHp(m) - 100);
      ally.hp = Math.max(1, H.maxHp(ally) - 100);
      const beforeFloats = (b.floats || []).length, mBefore = m.hp;
      W.BattleSystem.pushFloat(b, ally.uid, "heal", 30);   // 模拟常规治疗的原有飘字
      H.applyHeal(ally, 30);                              // 触发植物共体
      const gain = H.clean(m.hp - mBefore);
      const added = (b.floats || []).slice(beforeFloats);
      const healFloat = added.filter(x => x.kind === "heal");
      const logs = (st.battleLog || []).filter(x => /植物共体/.test(String(x)));
      const anim = (b.animQueue || []).slice(-3).filter(x => x.type === "float");
      const out = { gain, added: added.map(x => ({ uid: x.uid, kind: x.kind, value: x.value })),
        healFloat: healFloat.map(x => ({ uid: x.uid, value: x.value })),
        mavicaUid: m.uid, logs: logs.map(String).slice(0, 3), anim: anim.length };
      m.skills = savedSkills; m.ai = savedAi; m.hp = savedHp; ally.hp = savedAllyHp;
      return out;
    })()`);
    check("05 植物共体同步恢复 30 点并新增 heal 飘字（恢复数字可见）",
      D.gain === 30 && D.healFloat.some(x => x.uid === D.mavicaUid && x.value === 30)
      && D.logs.some(x => /恢复30点生命/.test(x)) && D.anim >= 1, D);
    check("06 原治疗目标与玛薇卡各一条 heal 飘字、数值不串台",
      D.healFloat.length === 2 && D.healFloat.some(x => x.uid !== D.mavicaUid && x.value === 30), D);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    check("07 全链零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 800));
    fail += 1;
  } finally { await browser.close(); }
  console.log(`\n663 四项收口实机 ${pass} 通过 / ${fail} 失败`);
  if (fail) process.exit(1);
})();
