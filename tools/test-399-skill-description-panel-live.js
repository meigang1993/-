// 399 实机：真实 publish bundle 里玩家可见的技能描述 / 图标与源码口径一致。
// 静态护栏只读 src/original；这里从 file:// 加载真实页面读 window.GameData，
// 确认 11 组 bundle 重建后描述文本确实进了产物（不是只改了源码忘了打包）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { dismissOpeningStory, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (name, ok, extra = "") => {
  if (ok) { pass += 1; console.log(`✅ ${name}${extra ? " — " + extra : ""}`); }
  else { fail += 1; console.log(`❌ ${name}${extra ? " — " + extra : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });

    const snap = await page.evaluate(`(() => {
      const W = window;
      const chars = W.GameData?.characters || [];
      const enemyPools = Object.values(W.GameData?.enemies || {}).flat();
      const all = chars.concat(enemyPools);
      const find = name => {
        for (const c of all) {
          const s = (c.skills || []).find(x => x.name === name);
          if (s) return { owner: c.name || c.id, icon: s.icon || "", text: s.text || "" };
        }
        return null;
      };
      const texts = all.flatMap(c => (c.skills || []).map(s => s.text || ""));
      return {
        build: document.querySelector(".build-badge")?.textContent?.trim() || "",
        meta: document.querySelector('meta[name="game-build"]')?.content || "",
        harvest: find("收获分享"), berserk: find("狂战意志"),
        dream: find("梦想真理"), bubble: find("记忆泡泡"),
        eva: find("斯安威斯坦"),
        notice: (W.UpdateNoticeRecent || []).flatMap(x => x.items || [])
          .some(t => String(t).includes("【628 四项复查 / 公告清理】")),
        badNaked: texts.filter(t => /实体杀牌/.test(t)).length,
        badClick: texts.filter(t => /点击“泡泡手牌区”/.test(t)).length,
        badDreamPeriod: texts.filter(t => /使命技。3回合内/.test(t)).length,
        skillTotal: texts.length,
      };
    })()`);

    check("A0 真实页面加载成功（GameData 已装配）", snap.skillTotal > 100,
      `skills=${snap.skillTotal}`);
    check("A1 版本戳 419 已写入产物",
      (() => { const fs = require("fs"); const idx = fs.readFileSync(
    require("path").join(ROOT, "publish", "index.html"), "utf8");
    const m = (idx.match(/20260915-\d+/) || [])[0];
    return !!m && snap.meta === m && snap.build === "v" + m.replace("20260915-", "26.0915."); })(),
      `meta=${snap.meta} badge=${snap.build}`);
    check("A2 收获分享 → 🔵「非锁定技，弃牌阶段」",
      snap.harvest?.icon === "🔵" && snap.harvest.text.startsWith("非锁定技，弃牌阶段"),
      snap.harvest?.text.slice(0, 34));
    check("A3 狂战意志 → ⚔️「锁定技，」+ 至多10枚、无表现层说明",
      snap.berserk?.icon === "⚔️" && snap.berserk.text.startsWith("锁定技，")
      && snap.berserk.text.includes("至多10枚") && !snap.berserk.text.includes("头像旁")
      && snap.berserk.text.includes("出牌阶段限一次，你可以"),
      snap.berserk?.text.slice(0, 40));
    check("A4 梦想真理 → 💰「使命技，」+ 成功/失败细则",
      snap.dream?.icon === "💰" && snap.dream.text.startsWith("使命技，")
      && snap.dream.text.includes("成功：") && snap.dream.text.includes("失败：")
      && snap.dream.text.includes("实体牌达到20张"),
      snap.dream?.text.slice(0, 40));
    check("A5 记忆泡泡 → 🔵 描述用「直接使用」、不写「点击」",
      snap.bubble?.icon === "🔵" && snap.bubble.text.startsWith("非锁定技，")
      && snap.bubble.text.includes("你可以直接使用“泡泡手牌区”内的牌")
      && !snap.bubble.text.includes("点击"));
    check("A6 斯安威斯坦 → ⭐「实体【杀】牌」、无裸名",
      snap.eva?.icon === "⭐" && snap.eva.text.startsWith("锁定技，")
      && snap.eva.text.includes("你使用实体【杀】牌时")
      && !/实体杀牌/.test(snap.eva.text));
    check("A7 全库 bundle 技能描述：裸名 / 点击 / 使命技句号 0 残留",
      snap.badNaked === 0 && snap.badClick === 0 && snap.badDreamPeriod === 0,
      { badNaked: snap.badNaked, badClick: snap.badClick,
        badDreamPeriod: snap.badDreamPeriod });
    check("A8 公告 399 条目随 bundle 落地", snap.notice === true);
    check("A9 全程零 JS 错误", errors.length === 0, errors.slice(0, 2));
  } finally { await browser.close(); }
  console.log(`399 三国杀式描述 · publish 实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
