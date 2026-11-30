// 【离子导弹】勾玉图标 · 321 浏览器实机
// file:// 打开 publish/index.html，真实装配 startup-app（UICommonSkills）+
// battle-skills（TenriJaminChargeIcon），用产品同款 U.skillName 生成技能按钮，
// 插入真实 DOM 验证 SVG / CSS / 文案，并确认普通主动技不受影响。
// 让直接 `node tools/test-xxx-live.js` 也能找到仓库内已安装的 headless shell；
// run-live-suite.js 走 PLAYWRIGHT_BROWSERS_PATH 注入，这里做同口径的兜底。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const URL = "file://" + path.join(ROOT, "publish/index.html");
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.addInitScript(() => {
    try {
      Object.defineProperty(navigator, "onLine", { get: () => false, configurable: true });
    } catch (e) { /* ignore */ }
  });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData
    && !!window.UICommonSkills, null, { timeout: 30000 });
  await page.evaluate(() => window.GameBundles.load("battle"));
  await page.waitForFunction(() => !!window.TenriJaminChargeIcon,
    null, { timeout: 30000 });
  await page.waitForTimeout(200);

  const out = await page.evaluate(() => {
    const esc = s => String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const U = window.UICommonSkills({ esc, classToken: t => t || "passive" });
    const jamin = (window.GameData.enemies.tenri_institute || [])
      .find(e => e.id === "tenri_jamin");
    const missile = (jamin?.skills || []).find(s => s.name === "离子导弹");
    const potential = (jamin?.skills || []).find(s => s.name === "潜能爆发");
    const st = { reason: "实机" };
    const html = U.skillName(missile, 0, false, false, true, false, st, null);
    const plain = U.skillName(potential, 0, false, false, true, false, st, null);
    const summary = U.skillSummary({ skills: [missile] });

    const host = document.createElement("div");
    host.id = "magatama-probe";
    host.innerHTML = html;
    document.body.appendChild(host);
    const svg = host.querySelector(".skill-magatama svg.jamin-magatama");
    const hole = host.querySelector(".jamin-magatama-hole");
    const cssWidth = svg ? getComputedStyle(svg).width : "";
    const holeFill = hole ? getComputedStyle(hole).fill : "";
    const btnText = host.textContent || "";

    // 模块缺失兜底：退回文字「勾玉」，绝不退回 ⚔️。
    const saved = window.TenriJaminChargeIcon;
    delete window.TenriJaminChargeIcon;
    const fallback = U.skillName(missile, 0, false, false, true, false, st, null);
    window.TenriJaminChargeIcon = saved;

    host.remove();
    return {
      icon: missile?.icon, text: missile?.text || "",
      html, plain, summary, btnText,
      hasSvg: !!svg, hasHole: !!hole, cssWidth, holeFill,
      fallback, hasChargeIcon: !!saved,
    };
  });

  check("装配：UICommonSkills / TenriJaminChargeIcon / 杰明数据表", out.hasChargeIcon
    && !!out.icon && !!out.text);
  check("数据表离子导弹 icon = 勾玉", out.icon === "勾玉", `icon=${out.icon}`);
  check("技能描述删除全部触发方式文案、保留机制口径",
    !/点击勾玉|玩家侧点击|自动发动/.test(out.text)
    && /发动后蓄力点清零。/.test(out.text));
  check("技能按钮 HTML 含勾玉 SVG 与 skill-magatama 容器",
    out.html.includes('<svg class="jamin-magatama"')
    && out.html.includes('class="skill-magatama"'));
  check("技能按钮 HTML 不再出现 ⚔️ 主动技图标", !out.html.includes("⚔️"));
  check("真实 DOM 里能查到 .skill-magatama svg.jamin-magatama", out.hasSvg);
  check("CSS 生效：技能按钮内勾玉 SVG 宽 20px", out.cssWidth === "20px",
    `width=${out.cssWidth}`);
  check("勾玉孔洞元素存在且填充色生效", out.hasHole
    && out.holeFill !== "" && out.holeFill !== "none", `fill=${out.holeFill}`);
  check("按钮可见文本不含 ⚔️", !out.btnText.includes("⚔️"));
  check("潜能爆发仍渲染 ⚔️，普通主动技不受影响", out.plain.includes("⚔️")
    && !out.plain.includes("jamin-magatama"));
  check("角色摘要/悬停文本为「勾玉 离子导弹」可读文本",
    out.summary.includes("勾玉 离子导弹") && !out.summary.includes("<svg"));
  check("勾玉模块缺失时退回文字「勾玉」，绝不退回 ⚔️",
    out.fallback.includes("勾玉") && !out.fallback.includes("⚔️")
    && !out.fallback.includes("<svg"));
  check("零 JS 错误", errors.length === 0, errors.join(" | "));

  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`离子导弹勾玉图标 · 321 实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name}${r.detail ? " — " + r.detail : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
