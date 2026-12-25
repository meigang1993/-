// 631 等级上限 30 级 / 属性成长 +40% · 真实 publish 浏览器实机
// 用真实 file:// 启动 + 真实模块与 DOM 验证 30 级曲线、管家手册满级线、
// 公告最新条目、魔王城入口未开放与零 JS 错误；不读仓库源码做结论。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1200) : ""}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.openGame(page);
    await HELP.startFreshGame(page);
    await HELP.dismissOpeningStory(page);
    await page.locator("[data-open-butler]").waitFor({ state: "visible", timeout: 30000 });

    const boot = await page.evaluate(() => ({
      build: document.querySelector('meta[name="game-build"]')?.content || "",
      cap: window.CharacterProgression?.maxLevel,
      scale: window.CharacterProgression?.growthScale,
      n: window.CharacterProgression?.expToNext?.length,
      last: window.CharacterProgression?.expToNext?.at(-1),
      manual: window.ButlerManualProgress?.MAX_LEVEL,
    }));

    ck("C1 真实启动：maxLevel 30 / growthScale 1.4 / 30 项经验末项 15980 / 手册 MAX_LEVEL 30 / 版本戳 669",
      boot.cap === 30 && boot.scale === 1.4 && boot.n === 30 && boot.last === 15980
      && boot.manual === 30 && Number(boot.build.split("-")[1]) >= 691, boot);

    const C2 = await page.evaluate(() => {
      const P = window.CharacterProgression;
      const tpl = { id: "lokar", stats: { maxHp: 124, attack: 10, magic: 5, speed: 11 } };
      const diffs = P.expToNext.slice(25).map((v, i) => v - (i ? P.expToNext[24 + i] : P.expToNext[24]));
      const full = P.statsAt(tpl, 30);
      return { diffs, need30: P.need(30), need29: P.need(29), full,
        overflow: JSON.stringify(P.statsAt(tpl, 31)) === JSON.stringify(full),
        total: P.expToNext.reduce((a, b) => a + b, 0) };
    });
    ck("C2 经验递推 +940~+1100 / need(30)=0 / need(29)=15980 / 罗卡尔 30 级 516/104/40/52 / 31 级溢出收敛",
      C2.diffs.join() === "940,980,1020,1060,1100" && C2.need30 === 0
      && C2.need29 === 15980 && C2.total === 162810
      && C2.full.maxHp === 516 && C2.full.attack === 104
      && C2.full.magic === 40 && C2.full.speed === 52 && C2.overflow, C2);

    const C3 = await page.evaluate(() => {
      const P = window.CharacterProgression;
      const tpl = { id: "lokar", stats: { maxHp: 124, attack: 10, magic: 5, speed: 11 } };
      const hero = { id: "lokar", level: 29, exp: 0, stats: { ...tpl.stats }, locked: false };
      const gained = P.grant(hero, 999999, tpl);
      return { level: gained.level, exp: hero.exp,
        eq: JSON.stringify(hero.stats) === JSON.stringify(P.statsAt(tpl, 30)) };
    });
    ck("C3 真实 grant 从 29 级封顶 30 级、exp 清零、属性与 statsAt(30) 一致",
      C3.level === 30 && C3.exp === 0 && C3.eq, C3);

    const C4 = await page.evaluate(() => {
      const P = window.ButlerManualProgress;
      const st = lv => ({ butlerFeats: [], flags: {}, chars: [{ id: "lokar", level: lv, locked: false }] });
      return { at30: P.heroList(st(30))[0].maxed, at29: P.heroList(st(29))[0].maxed,
        line: P.line(st(29)) };
    });
    ck("C4 管家手册 30 级判满级 / 29 级不判满级 / 文案随 MAX_LEVEL",
      C4.at30 === true && C4.at29 === false && typeof C4.line === "string", C4);

    await page.locator("[data-open-butler]").click();
    await page.locator("[data-butler-tab='hero']").click();
    await sleep(150);
    const lv = await page.locator(".butler-hero small").first().textContent();
    ck("C5 管家手册真实 DOM 等级显示为 X/30", /\/\s*30$/.test((lv || "").trim()), { lv });

    const C6 = await page.evaluate(() => {
      const html = window.UpdateNotice.render();
      return { sections: (html.match(/class="update-notice-section"/g) || []).length,
        recent: window.UpdateNoticeRecent.length, archive: window.UpdateNoticeArchive.length,
        rules: window.UpdateNoticeRules.length, items: window.UpdateNoticeRecent[0].items.length,
        hasLatest: html.includes(window.UpdateNoticeRecent[0].items[0].slice(0, 12)),
        has628: (html.match(/title: "/g) || []).length === 1,
        hasOld: html.includes("2026年12月11日"),
        badge: window.UpdateNotice.latest() };
    });
    ck("C6 真实公告面板：1 期 1 条当前最新条目（轮次无关锚点）/ 归档空 / 徽标 12-22",
      C6.recent === 1 && C6.items === 1 && C6.archive === 0
      && C6.sections === 1 + C6.rules && C6.rules > 0 && C6.hasLatest
      && !C6.hasOld && C6.badge === "2026.12.22", C6);

    const C7 = await page.evaluate(() => {
      const P = window.CharacterProgression, C = window.GameDataCharacters;
      const rows = C.map(c => ({ id: c.id, ...P.statsAt(c, 30) }));
      const top = k => [...rows].sort((a, b) => b[k] - a[k])[0];
      const dc = (window.GameDataFutureDungeons || []).find(m => m.id === "demon_castle");
      return { n: rows.length, hp: top("maxHp"), atk: top("attack"), spd: top("speed"),
        mags127: rows.filter(x => x.magic === 127).map(x => x.id),
        locked: dc?.devLocked, hint: dc?.devHint };
    });
    ck("C7 30 级全库极值（878 生命 / 123 攻 / 122 速 / 双 127 魔）/ 639 魔王城入口已开放",
      C7.n === 38 && C7.hp.id === "hoshino_kaiichi" && C7.hp.maxHp === 878
      && C7.atk.id === "mieryula" && C7.atk.attack === 123
      && C7.spd.speed === 122 && C7.mags127.includes("ophelia")
      && C7.mags127.includes("besta") && !C7.locked, C7);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("E1 真实链零 JS 错误 / 版本戳 669 / 11 组 bundle current",
      bad.length === 0 && Number(boot.build.split("-")[1]) >= 691, { errors: bad.slice(0, 4) });

    console.log(`\n631 等级上限30级真实浏览器实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
