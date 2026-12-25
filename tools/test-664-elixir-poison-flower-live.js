// 664 实机：真实 publish file:// 战斗链里，花妖秘药不得复活被削命毒花杀死的角色。
// 三场景：① 上限归零即死；② 归零后 maxHp 被复活/存档类链写回；③ 上限未归零、
// 只被削过上限的死者仍可按削减后 maxHp 复活（628 C5 纪律）。零产品 mock。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass += 1; console.log(`OK ${n}`); } else { fail += 1; console.log(`FAIL ${n}${d !== undefined ? " ← " + JSON.stringify(d).slice(0, 500) : ""}`); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await p.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await p.locator("#view").waitFor({ state: "visible" });
    await sleep(1500);
    await p.locator("[data-start-game]").click(); await HELP.dismissOpeningStory(p);
    await p.locator(".villa-hall").waitFor({ state: "visible" });
    await p.evaluate(() => Promise.all([window.GameBundles.load("battle"), window.GameBundles.load("hall"), window.GameBundles.load("dungeon")]));
    await p.locator('[data-open-modal="team"]').click();
    await p.locator('[data-open-modal="testBattle"]').click();
    await p.locator("[data-start-test-battle]").waitFor({ state: "visible" });
    await p.locator("[data-start-test-battle]").click();
    await p.waitForFunction(() => !!window.state.battle, null, { timeout: 60000 });
    await sleep(900);
    const A = await p.evaluate(() => {
      const W = window, st = W.state, b = st.battle, H = W.BattleHpValue, S = W.DemonCastleMavicaSkills;
      const m = b.enemies[0], t = b.allies[0];
      const actor = b.allies.find(u => u !== t) || { uid: "probe-actor", side: t.side, name: "探针队友", hand: [], hp: 100, maxHp: 100 };
      const saved = { mSkills: m.skills.slice(), tHp: t.hp, tMax: t.maxHp, tStatsMax: t.stats?.maxHp };
      m.skills = [{ name: "削命毒花", type: "passive", icon: "⭐" }].concat(m.skills);
      const slash = { name: "杀（普攻）", type: "slash" };
      const reset = () => { t.hp = 100; t.maxHp = 100; if (t.stats) t.stats.maxHp = 100;
        delete t.maxHpLost; delete t.maxHpBase; delete t.poisonFlowerDeath; delete t.deathShown;
        delete t.risaRevivePending; delete t.tenriRevivePending; };
      // ① 归零即死 → 秘药拒绝
      reset();
      const z = S.convertSlashDamage(st, m, t, slash, 200, 0);
      const zero = { ret: z, mark: !!t.poisonFlowerDeath, hp: t.hp, max: t.maxHp,
        can: S.canReviveWithElixir(t), flower: S.flowerElixir(st, actor, t), hpAfter: t.hp };
      // ② 归零即死后 maxHp 被写回 → 秘药仍拒绝（664 核心）
      reset();
      const z2 = S.convertSlashDamage(st, m, t, slash, 200, 0);
      t.maxHp = 100; if (t.stats) t.stats.maxHp = 100;
      const rewritten = { ret: z2, mark: !!t.poisonFlowerDeath, max: t.maxHp,
        can: S.canReviveWithElixir(t), flower: S.flowerElixir(st, actor, t), hpAfter: t.hp };
      // ③ 上限未归零、之后被别的伤害打死 → 仍按削减后 maxHp 复活
      reset();
      const part = S.convertSlashDamage(st, m, t, slash, 40, 0);
      H.applyDamage(t, 999);
      const before = { hp: t.hp, max: t.maxHp, can: S.canReviveWithElixir(t) };
      const flower = S.flowerElixir(st, actor, t);
      const partial = { ret: part, before, flower, hp: t.hp, max: t.maxHp,
        expectHp: H.clean(60 * .3), logs: (st.battleLog || []).filter(x => /花妖秘药|上限/.test(String(x))).map(String).slice(-4) };
      // 复位
      m.skills = saved.mSkills; t.hp = saved.tHp; t.maxHp = saved.tMax;
      if (t.stats) t.stats.maxHp = saved.tStatsMax;
      delete t.maxHpLost; delete t.maxHpBase; delete t.poisonFlowerDeath; delete t.deathShown;
      return { zero, rewritten, partial, exports: Object.keys(S) };
    });
    ck("01 归零即死：poisonFlowerDeath 标记、canReviveWithElixir=false、花妖秘药 false、hp 仍 0",
      A.zero.ret === "zero" && A.zero.mark && A.zero.can === false && A.zero.flower === false
      && A.zero.hpAfter === 0, A.zero);
    ck("02 ★664 核心：归零致死后 maxHp 被写回 100，秘药仍拒绝复活",
      A.rewritten.ret === "zero" && A.rewritten.mark && A.rewritten.max === 100
      && A.rewritten.can === false && A.rewritten.flower === false && A.rewritten.hpAfter === 0, A.rewritten);
    ck("03 上限未归零的削减死者仍可复活，且按削减后 maxHp×30% 恢复（628 C5 纪律）",
      A.partial.ret === true && A.partial.before.can === true && A.partial.flower === true
      && A.partial.hp === A.partial.expectHp && A.partial.max === 60, A.partial);
    ck("04 四处真相源导出在位（专用结算 / AI / 置灰 / 目标判据同源）",
      A.exports.includes("canReviveWithElixir") && A.exports.includes("flowerElixir")
      && A.exports.includes("convertSlashDamage"), A.exports.length);
    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("05 全链零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 800)); fail += 1; }
  finally { await br.close(); }
  console.log(`\n664 秘药×毒花实机 ${pass} 通过 / ${fail} 失败`);
  if (fail) process.exit(1);
})();
