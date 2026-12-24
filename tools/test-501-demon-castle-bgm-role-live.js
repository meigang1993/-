// 501 魔王城 BGM 与选怪定位 · 真实 publish 浏览器实机（file://，不注入产品代码）
// 用户实机反馈：4 只新怪名字下面没有定位行、战斗 BGM 是机械工厂曲。
// 修复后逐项核对：role-line 渲染 / mission.bgm / primeBattle 预载 / battleBgm /
// 混合选择回退 machine_factory / 零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const NEW_OGG = "./assets/new-bgm/demon-castle-battle.18fcfadd.ogg";
const ROLES = ["弃牌补淫气", "弃牌防伤", "同色不可响应", "弃杀治疗",
  "调教标记与淫杀连击", "削命毒花与风属性压制", "水牢翻面与海神判定压制",
  "霸龙斩压制与迅猛成长", "暴虐连击与魔眼夺牌", "混沌手牌与暗属性追伤"];
const NAMES = ["魔后的精奴", "精灵忍者", "龙人剑士", "魅魔护士",
  "四大将普雷希", "四大将玛薇卡", "四大将凯西姆", "四大将盖伊", "魔后艾恩", "破灭者贝丝妲"];
// 591 领主追加在分组末尾；571 起精英自带专属曲，597 领主补上专属曲。
// battleTrack 按「boss 专属曲 → elite 专属曲 → 其它敌人专属曲 → mission.bgm → battle」回落。
const ELITE_OGG = "./assets/new-bgm/four-general-preshi.ffee1de4.ogg";
const BOSS_OGG = "./assets/new-bgm/demon-queen-ein.2f1656b6.ogg";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 320) : ""}`); };

async function newPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  await page.addInitScript(() => {
    window.__bgmLog = [];
    const Orig = window.Audio, desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
    window.Audio = function (...args) {
      const a = new Orig(...args);
      Object.defineProperty(a, "src", { configurable: true, get() { return desc.get.call(a); },
        set(v) { window.__bgmLog.push({ src: String(v), view: window.state?.view || "" }); desc.set.call(a, v); } });
      return a;
    };
    window.Audio.prototype = Orig.prototype;
  });
  await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
  await page.locator("#view").waitFor({ state: "visible" });
  await sleep(1800);
  await page.locator("[data-start-game]").click();
  await HELP.dismissOpeningStory(page);
  await page.locator(".villa-hall").waitFor({ state: "visible" });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("dungeon"), window.GameBundles.load("hall"),
  ]));
  return { page, errors };
}
async function openPicker(page) {
  await page.locator('[data-open-modal="team"]').click();
  await page.locator('[data-open-modal="testBattle"]').click();
  await page.locator("[data-start-test-battle]").waitFor({ state: "visible" });
}
async function start(page, indices, cancelDefault = true) {
  if (cancelDefault) await page.locator('[data-test-enemy="0"]').click();
  for (const i of indices) await page.locator(`[data-test-enemy="${i}"]`).click();
  await page.locator("[data-test-ally]").first().click();
  await page.locator("[data-start-test-battle]").click();
  await page.locator(".battle-screen").waitFor({ state: "visible", timeout: 60000 });
  await sleep(1600);
  return page.evaluate(() => {
    const W = window, b = W.state.battle;
    const music = (W.__bgmLog || []).filter(x => /\.(ogg|mp3)$/.test(x.src));
    return { missionId: b?.missionId, battleBgm: b?.battleBgm,
      enemies: (b?.enemies || []).map(e => ({ id: e.id, role: e.role, bgm: e.bgm || null })),
      music: music.map(x => x.view + ":" + x.src.split("/").pop()),
      finalOgg: music.filter(x => /\.ogg$/.test(x.src)).slice(-1)[0]?.src || null };
  });
}
(async () => {
  const browser = await chromium.launch({ headless: true,
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  const allErrors = [];
  try {
    // ── 场景 1：纯 4 新怪 ──
    let { page, errors } = await newPage(browser);
    await openPicker(page);
    const A = await page.evaluate(() => {
      const W = window, own = W.GameData?.enemies?.demon_castle || [];
      const cards = [...document.querySelectorAll("[data-test-enemy]")].filter(c =>
        own.some(e => e.name === c.querySelector("b")?.textContent));
      return { cards: document.querySelectorAll("[data-test-enemy]").length,
        names: cards.map(c => c.querySelector("b")?.textContent),
        roles: cards.map(c => c.querySelector(".role-line")?.textContent || null),
        oldRoles: [...document.querySelectorAll("[data-test-enemy] .role-line")].length,
        missionBgm: W.GameData?.missions?.find(m => m.id === "demon_castle")?.bgm || null,
        trackPure: W.GameBGM?.battleTrack?.("demon_castle", own),
        trackElite: W.GameBGM?.battleTrack?.("demon_castle",
          own.filter(e => e.type === "elite")),
        trackFallback: W.GameBGM?.battleTrack?.("machine_factory", []),
        noEnemyBgm: own.every(e => !e.bgm),
        noFourGenerals: ![...document.querySelectorAll("script")].some(s => /四大将/.test(s.src)) };
    });
    ck("A1 642 后 54 张选怪卡、10 只魔王城怪名字下均有 role-line 且文本精确",
      A.cards === 54 && A.names.join() === NAMES.join() && A.roles.join() === ROLES.join()
      && A.oldRoles >= 44, A);
    ck("A2 mission.bgm = 新曲 / 597 领主专属曲优先 / 仅精英时落精英曲 / 机械工厂仍回落 battle",
      A.missionBgm === NEW_OGG && A.trackPure === BOSS_OGG
      && A.trackElite === ELITE_OGG && A.trackFallback === "battle"
      && !A.noEnemyBgm && A.noFourGenerals, A);
    const B = await start(page, [44, 45, 46, 47]);
    ck("A3 纯 4 新怪开战：missionId=demon_castle、battleBgm=新曲、primeBattle 预载新曲、无机械工厂曲",
      B.missionId === "demon_castle" && B.battleBgm === NEW_OGG
      && B.music.some(x => /demon-castle-battle\.18fcfadd\.ogg/.test(x))
      && !B.music.some(x => /machine-factory-battle\.ogg/.test(x))
      && B.enemies.length === 4 && B.enemies.every(e => e.role && !e.bgm), B);
    ck("A4 战斗单位 4 只 role 随数据表传播、无 JS 错误",
      B.enemies.map(e => e.role).join() === ROLES.slice(0, 4).join()
      && errors.filter(e => !/favicon|ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      { roles: B.enemies.map(e => e.role), errors: errors.slice(0, 3) });
    allErrors.push(...errors);
    await page.close();

    // ── 场景 2：混合选择按既有纪律回退机械工厂 ──
    ({ page, errors } = await newPage(browser));
    await openPicker(page);
    const C = await start(page, [44], false);
    ck("A5 混合选择回退 machine_factory：机械工厂战斗曲、无新曲、零 JS 错误",
      C.missionId === "machine_factory"
      && C.music.some(x => /machine-factory-battle\.ogg/.test(x))
      && !C.music.some(x => /demon-castle-battle/.test(x))
      && errors.filter(e => !/favicon|ERR_FILE_NOT_FOUND/.test(e)).length === 0, C);
    allErrors.push(...errors);
    await page.close();
    ck("A6 两场景全程零 JS 错误",
      allErrors.filter(e => !/favicon|ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.slice(0, 4));
  } finally { await browser.close(); }
  const bad = R.filter(x => !x[1]);
  console.log(`\n501 魔王城 BGM 与选怪定位实机  ${R.length - bad.length} / ${R.length}`);
  if (bad.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
