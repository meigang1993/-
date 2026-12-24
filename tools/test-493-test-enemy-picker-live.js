// 493 测试战斗选怪 · 真实 publish 浏览器实机（file://，不注入产品代码）
// 打开真实测试战斗弹窗 → 4 只新怪必须出现且可点 → 真实开战 → 技能/立绘/BGM mission 口径
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", {
  paths: [__dirname, "/data/workspace/repo", "/data/workspace/lib/node_modules"] }));
const { dismissOpeningStory } = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NAMES = ["魔后的精奴", "精灵忍者", "龙人剑士", "魅魔护士"];
const IDS = ["demon_queen_thrall", "elf_ninja", "dragon_swordsman", "succubus_nurse"];
const SKILLS = ["精华喷射", "替身术", "剑心", "打针"];
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on("pageerror", e => errors.push("pageerror: " + String(e)));
  page.on("console", m => { if (m.type() === "error" && !/favicon|ERR_FILE_NOT_FOUND/.test(m.text())) errors.push("console: " + m.text()); });
  const R = [];
  const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 260) : ""}`); };
  try {
    await page.goto("file://" + path.join(__dirname, "..", "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await sleep(2200);
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await page.evaluate(() => Promise.all([
      window.GameBundles.load("battle"), window.GameBundles.load("dungeon"), window.GameBundles.load("hall"),
    ]));
    await page.locator('[data-open-modal="team"]').click();
    await page.locator('[data-open-modal="testBattle"]').click();
    await page.locator("[data-start-test-battle]").waitFor({ state: "visible" });

    const A = await page.evaluate(`(() => {
      const W = window, cards = [...document.querySelectorAll("[data-test-enemy]")];
      const own = W.GameData?.enemies?.demon_castle || [], list = W.GameData?.testEnemies || [];
      const ids = list.map(e => e.id);
      return {
        meta: (document.querySelector('meta[name="game-build"]') || {}).content,
        cards: cards.length, n: list.length, own: own.length,
        poolKeys: Object.keys(W.GameData?.enemies || {}),
        tail: ids.slice(-4), first: ids[0],
        dup: ids.length - new Set(ids).size,
        newCards: cards.filter(c => own.some(e => e.name === c.querySelector("b")?.textContent))
          .map(c => ({ idx: Number(c.dataset.testEnemy), name: c.querySelector("b")?.textContent })),
      };
    })()`);
    // 573/591 精英领主 + 620 玛薇卡 + 633 凯西姆 + 606 贝丝妲后，魔王城自有分组
    // 4→9（4 普通 + 5 精英领主），选怪列表 50→53；4 只普通怪仍在 index 44~47。
    ck("A1 54 张敌方角色卡、魔王城 10 只追加末尾、573/591/620/633/642/606 依次追加",
      A.cards === 54 && A.n === 54 && A.own === 10
      && A.tail.join() === "four_general_kasim,four_general_guy,demon_queen_ein,breaker_besta"
      && A.newCards.length === 10
      && A.newCards.map(x => x.name).join() === NAMES.concat(
        "四大将普雷希", "四大将玛薇卡", "四大将凯西姆", "四大将盖伊", "魔后艾恩", "破灭者贝丝妲").join()
      && A.newCards.map(x => x.idx).join() === "44,45,46,47,48,49,50,51,52,53" && A.dup === 0, A);
    ck("A2 自有分组进 enemies keys、既有 index 0 不漂移、版本戳 ≥734（轮次无关）",
      A.poolKeys[A.poolKeys.length - 1] === "demon_castle" && A.first === "mechanical_goblin"
      && /^20260915-(\d+)$/.test(A.meta) && Number(A.meta.split("-")[1]) >= 734,
      { keys: A.poolKeys, first: A.first, meta: A.meta });

    // 真实点击：先取消默认选中的 index 0，再点 4 只新怪
    await page.locator('[data-test-enemy="0"]').click();
    for (const idx of [44, 45, 46, 47]) await page.locator(`[data-test-enemy="${idx}"]`).click();
    const B = await page.evaluate(`(() => ({ picks: window.state.testEnemies,
      disabled: !!document.querySelector("[data-start-test-battle]")?.disabled,
      selected: [...document.querySelectorAll("[data-test-enemy].selected b")].map(e => e.textContent) }))()`);
    ck("A3 4 只新怪可真实点选、开始战斗按钮可用",
      B.picks.join() === "44,45,46,47" && B.disabled === false
      && B.selected.join() === NAMES.join(), B);

    await page.locator("[data-test-ally]").first().click();
    await page.locator("[data-start-test-battle]").click();
    await page.waitForFunction(() => !!window.state.battle || window.state.hallModal === "testBattle", null, { timeout: 60000 });
    await sleep(900);
    const C = await page.evaluate(`(() => {
      const b = window.state.battle;
      return { hasBattle: !!b, missionId: b?.missionId, test: b?.test, view: window.state.view,
        enemies: (b?.enemies || []).map(e => ({ id: e.id, name: e.name,
          skills: (e.skills || []).map(s => s.name), art: e.art, maxHp: e.maxHp,
          bloodlust: e.stats?.bloodlust, handLimit: e.stats?.handLimit })),
        log: (window.state.log || []).slice(0, 2),
        src: Object.fromEntries((window.GameData?.testEnemies || [])
          .map(e => [e.id, { hp: e.hp, bloodlust: e.bloodlust, handLimit: e.handLimit }])) };
    })()`);
    ck("A4 真实开战：missionId=demon_castle、4 只新怪全部入场且技能齐备",
      C.hasBattle && C.test === true && C.missionId === "demon_castle"
      && C.enemies.length === 4 && C.enemies.map(e => e.id).join() === IDS.join()
      && C.enemies.map(e => e.skills[0]).join() === SKILLS.join(), C);
    ck("A5 新怪立绘真实加载 1248×1248、数值与 GameData.testEnemies 同源（648/649 平衡后动态口径）",
      await page.evaluate(`(async () => {
        const arts = (window.state.battle?.enemies || []).map(e => e.art);
        const out = [];
        for (const a of arts) out.push(await new Promise(res => {
          const im = new Image(); im.onload = () => res({ ok: true, w: im.naturalWidth, h: im.naturalHeight });
          im.onerror = () => res({ ok: false }); im.src = a;
        }));
        return out.length === 4 && out.every(x => x.ok && x.w === 1248 && x.h === 1248);
      })()`)
      && C.enemies.length === 4
      && C.enemies.every(e => C.src[e.id] && e.maxHp === C.src[e.id].hp)
      && C.enemies[0].bloodlust === 1 && C.enemies[0].handLimit === 5, C.enemies.slice(0, 2));

    const D = await page.evaluate(`(() => ({
      pure: testBattleMissionId([44, 45, 46, 47]),
      mixed: testBattleMissionId([0, 44]),
      trackPure: window.GameBGM?.battleTrack?.("demon_castle", []),
    }))()`);
    // 501：demon_castle 接上魔王城普通战斗曲后，纯新怪选的 battleTrack 从默认
    // battle 键（机械工厂曲）改为 mission.bgm；混合回退与选怪分组反查一字未动。
    ck("A6 纯新怪选 demon_castle、混合回退 machine_factory、501 新曲接线",
      D.pure === "demon_castle" && D.mixed === "machine_factory"
      && D.trackPure === "./assets/new-bgm/demon-castle-battle.18fcfadd.ogg", D);
    ck("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 4));
  } finally { await browser.close(); }
  const red = R.filter(x => !x[1]);
  console.log(`\n493 测试战斗选怪实机  ${R.length - red.length} / ${R.length}`);
  if (red.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
