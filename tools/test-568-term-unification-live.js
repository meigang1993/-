// 568 玩家可见术语统一 · 真实 publish 浏览器实机（file://，不改产品代码）
// 用户「出现杀意2个字了，没有修改成淫气怎么回事」：验收数据表技能描述、
// 公告全部条目、真实发动精华喷射的战报、以及运行时 bundle 文本均无旧称。
// 570 补充「武将→角色」：凯莉技能描述、存储牌注释、设定文档、公告、bundle 一并验收。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const fs = require("fs");
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 340) : ""}`); };
const OLD = "杀意", OLD2 = "武将", OLD_TERMS = [OLD, OLD2];
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const out = await page.evaluate(olds => {
      const list = window.GameDataDemonCastleEnemies || [];
      const texts = list.flatMap(u => (u.skills || []).map(k => k.text || ""));
      const notice = window.UpdateNoticeRecent || [];
      const noticeText = notice.map(d => `${d.title || ""}${(d.items || []).join("")}`).join("\n");
      const actor = { uid: "a0", name: "消耗者", side: "enemy", gender: "female",
        intent: 1, stats: { bloodlust: 2 }, hand: [], skills: [] };
      const thrall = { uid: "e1", name: "魔后的精奴", side: "enemy", gender: "male",
        hp: 400, hand: [{ name: "杀（普攻）", suit: "♠" }], skills: [{ name: "精华喷射" }] };
      const state = { battle: { allies: [], enemies: [actor, thrall] } };
      const orig = window.BattleLog.add;
      const logs = [];
      window.BattleLog.add = (s, t) => { logs.push(String(t)); };
      try { window.DemonCastleSkills.afterIntentSpend(state, actor, 1, undefined); }
      finally { window.BattleLog.add = orig; }
      return {
        four: list.length === 4,
        skillText: texts.find(t => t.includes("精华喷射")) || texts[0],
        skillClean: !olds.some(o => texts.join("").includes(o)),
        noticeClean: !olds.some(o => noticeText.includes(o)),
        noticeN: notice.length,
        log: logs[0] || "",
        intent: actor.intent,
        meta: document.querySelector('meta[name="game-build"]')?.content || "",
      };
    }, OLD_TERMS);
    ck("A1 真实浏览器数据表 4 只怪、精华喷射描述用「消耗淫气 / 恢复1点淫气」且零旧称",
      out.four && out.skillClean && out.skillText.includes("消耗淫气")
      && out.skillText.includes("恢复1点淫气") && !out.skillText.includes(OLD), out.skillText);
    ck("A2 真实浏览器公告全部条目零旧称（杀意 / 武将）",
      out.noticeClean && out.noticeN >= 12, { noticeN: out.noticeN });
    ck("A3 真实发动精华喷射：战报为「恢复1点淫气」、零旧称、淫气 1→2",
      !out.log.includes(OLD) && out.log.includes("恢复1点淫气") && out.intent === 2, out.log);
    const bundleFiles = fs.readdirSync(path.join(ROOT, "publish", "bundles"))
      .filter(n => /\.(js|map)$/.test(n));
    const dirty = bundleFiles.filter(n => read(`publish/bundles/${n}`).includes(OLD));
    ck("A4 运行时全部 bundle 与 .map（含 sourcesContent）零旧称",
      dirty.length === 0 && bundleFiles.length === 22, { n: bundleFiles.length, dirty });
    const product = ["src/original/data-demon-castle-enemies.js", "src/original/demon-castle-skills.js",
      "src/original/update-notice-recent.js", "publish/index.html"];
    ck("A5 产品源码与入口零旧称、版本戳 20260915-625",
      product.every(p => !read(p).includes(OLD)) && out.meta === "20260915-625", out.meta);
    const guardFiles = ["src/original/data-guard-kelly.js",
      "src/original/battle-character-card-storage.js", "src/original/battle-combat-defeat.js",
      "src/original/nanali-skills.js", "src/original/ui-battle-units.js",
      "src/original/update-notice-recent.js", "tools/test-character-card-storage-live.js",
      "docs/05-怪物与怪物技能与饰品.txt", "docs/original/game-settings.md"];
    const dirty2 = bundleFiles.filter(n => read(`publish/bundles/${n}`).includes(OLD2));
    const stale2 = guardFiles.filter(p => read(p).includes(OLD2));
    ck("A6 570 武将→角色：凯莉技能/存储牌注释/设定文档/公告/全部 bundle 用「角色牌」且零旧称",
      out.skillClean && out.noticeClean && out.meta === "20260915-625"
      && guardFiles.every(p => !read(p).includes(OLD2))
      && read("src/original/data-guard-kelly.js").includes("你将角色牌翻面")
      && read("src/original/update-notice-recent.js").includes("从自己角色牌起线一致")
      && dirty2.length === 0 && stale2.length === 0, { dirty2, stale2 });
  } catch (e) {
    ck("FATAL 实机执行", false, e.message + " " + (e.stack || "").slice(0, 400));
  }
  const rel = HELP.relevantErrors(errors);
  ck("E1 浏览器零相关 JS 错误", rel.length === 0, rel.slice(0, 4));
  const pass = R.filter(r => r[1]).length;
  console.log(`\n568 玩家可见术语统一实机 ${pass} / ${R.length} 通过`);
  await browser.close();
  process.exit(pass === R.length ? 0 : 1);
})();
