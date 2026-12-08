// 322 浏览器实机：真实 publish bundle 装配 → 真 DOM 里验证
//  ①粉色爱心飘字（♥ 伪元素 + 粉色压过 damage-magic）
//  ②快乐属性爱心粒子 .damage-heart
//  ③贪食之梦收集手牌推标准 giveCards 事件
//  ④离子导弹描述无触发方式字面
// 并输出一张真实渲染截图，零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const URL = "file://" + path.join(ROOT, "publish/index.html");
const SHOT = path.join(ROOT, "..", "粉色爱心飘字-322.png");
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, "onLine", { get: () => false, configurable: true }); }
    catch (e) { /* ignore */ }
  });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData,
    null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
  ]));
  await page.waitForFunction(() => !!window.BattleFloatNumbers
    && !!window.BattleDamageFX && !!window.BattleDamageAttributes
    && !!window.TenriPakikiSkills, null, { timeout: 30000 });
  await page.waitForTimeout(200);

  const out = await page.evaluate(() => {
    // ---- 舞台：真实立绘 + 一个可定位的 unit-art ----
    const stage = document.createElement("div");
    stage.id = "fx-probe-stage";
    Object.assign(stage.style, {
      position: "fixed", left: "0px", top: "0px", width: "1000px",
      height: "640px", zIndex: "0", overflow: "hidden",
      background: "linear-gradient(135deg,#3a1140 0%,#1b0a26 60%,#12071d 100%)",
      fontFamily: "WenQuanYi Micro Hei, Microsoft YaHei, sans-serif",
    });
    stage.innerHTML = '<div style="position:absolute;left:24px;top:22px;color:#ffb6de;'
      + 'font-size:22px;font-weight:900;letter-spacing:2px">322 · 快乐属性伤害表现（实机）</div>'
      + '<div style="position:absolute;left:24px;top:58px;color:#d9a8cf;font-size:13px">'
      + '粉色爱心浮动数字 + 爱心粒子 ｜ 修复前：魔法攻击载荷只拿 damage-magic，爱心 CSS 从未命中</div>'
      + '<div data-target="u1" style="position:absolute;left:392px;top:150px">'
      + '<div class="unit-art" style="width:216px;height:330px;border-radius:14px;'
      + 'border:2px solid rgba(255,140,200,.55);box-shadow:0 0 26px rgba(255,92,171,.32);'
      + 'background:url(assets/tenri-enemies/pakiki.34df257b.webp) center/cover no-repeat"></div></div>';
    document.body.appendChild(stage);

    // ---- 飘字：用应用自己的 state 对象就地改字段（window.state 是只读 getter）----
    const saved = { fallback: window.BattleHitFXFallback, cards: window.BattleCards,
      noa: window.NoaCharmSkills };
    window.BattleHitFXFallback = { hasDamageEffect: () => false, slashHit: () => {} };
    const appState = window.state;
    appState.battle = {
      floats: [
        { id: "f-pleasure", uid: "u1", kind: "damage", value: 52,
          damageTypes: ["pleasure"], attackType: "magic", magicDamage: true },
        { id: "f-magic", uid: "u1", kind: "damage", value: 30,
          damageTypes: ["thunder"], attackType: "magic", magicDamage: true },
      ],
      hitFxId: 1, animQueue: [], locked: false,
    };
    window.BattleFloatNumbers.cancel();
    window.BattleFloatNumbers.popFloats(appState, null, true);

    // ---- 粒子：直接驱动 BattleDamageFX.play（浮字链路里由 slashHit 触发）----
    window.BattleDamageFX.cancel();
    window.BattleDamageFX.play({ uid: "u1", damageTypes: ["pleasure"],
      magicDamage: true, effectCritical: false });

    return { savedExists: !!saved.fallback };
  });
  check("模块装配：BattleFloatNumbers / BattleDamageFX / TenriPakikiSkills", out.savedExists);

  await page.waitForTimeout(240);
  const dom = await page.evaluate(() => {
    const nums = [...document.querySelectorAll(".float-num")];
    nums.forEach(el => { el.style.zIndex = "10000"; });
    const heartNum = nums.find(el => el.classList.contains("damage-type-pleasure"));
    const plainNum = nums.find(el => !el.classList.contains("damage-type-pleasure"));
    const before = heartNum ? getComputedStyle(heartNum, "::before").content : "";
    const color = heartNum ? getComputedStyle(heartNum).color : "";
    const roots = [...document.querySelectorAll(".damage-attribute-fx")];
    roots.forEach(el => { el.style.zIndex = "9999"; });
    const pleasureRoot = roots.find(el => el.classList.contains("damage-attribute-pleasure"));
    const hearts = pleasureRoot ? pleasureRoot.querySelectorAll(".damage-heart") : [];
    const heartStyle = hearts[0] ? getComputedStyle(hearts[0]) : null;
    const jamin = (window.GameData.enemies.tenri_institute || [])
      .find(e => e.id === "tenri_jamin");
    const missile = (jamin?.skills || []).find(s => s.name === "离子导弹");
    return {
      numCount: nums.length,
      heartClass: heartNum?.className || "",
      heartText: heartNum?.textContent || "",
      before, color,
      plainClass: plainNum?.className || "",
      plainBefore: plainNum ? getComputedStyle(plainNum, "::before").content : "",
      rootClasses: roots.map(el => el.className),
      heartCount: hearts.length,
      heartBefore: heartStyle ? getComputedStyle(hearts[0], "::before").content : "",
      heartColor: heartStyle?.color || "",
      heartAnim: heartStyle?.animationName || "",
      missileText: missile?.text || "",
    };
  });

  check("两类飘字都生成（快乐 / 普通魔法）", dom.numCount >= 2,
    `count=${dom.numCount}`);
  check("快乐飘字同时带 damage-magic 与 damage-type-pleasure",
    /damage-magic/.test(dom.heartClass) && /damage-type-pleasure/.test(dom.heartClass),
    dom.heartClass);
  check("♥ 爱心伪元素生效（::before content 含 ♥）",
    dom.before.includes("♥"), `content=${dom.before}`);
  check("粉色压过紫色魔法飘字（联合选择器生效）",
    dom.color === "rgb(255, 135, 200)", `color=${dom.color}`);
  check("飘字仍显示真实伤害数值", /52/.test(dom.heartText), dom.heartText);
  check("普通魔法伤害不受影响（无 pleasure 类、无爱心）",
    !/damage-type-pleasure/.test(dom.plainClass)
    && !dom.plainBefore.includes("♥"), dom.plainClass);
  check("快乐属性粒子容器 .damage-attribute-pleasure 真实存在",
    dom.rootClasses.some(c => c.includes("damage-attribute-pleasure")),
    dom.rootClasses.join(" | "));
  check("爱心粒子 5 枚、♥ 字符心形 + 粉色 + damageHeart 动画",
    dom.heartCount === 5 && dom.heartBefore.includes("♥")
    && dom.heartColor === "rgb(255, 111, 184)"
    && dom.heartAnim === "damageHeart",
    `n=${dom.heartCount} content=${dom.heartBefore} color=${dom.heartColor} anim=${dom.heartAnim}`);
  check("离子导弹描述无触发方式字面", !/自动发动|点击勾玉|玩家侧点击/.test(dom.missileText)
    && /发动后蓄力点清零。/.test(dom.missileText), dom.missileText.slice(-60));

  // ---- collectFood 飞牌事件（真实 bundle 里的产品函数）----
  const fly = await page.evaluate(() => {
    const saved = { cards: window.BattleCards, noa: window.NoaCharmSkills };
    window.NoaCharmSkills = { onHandGained: () => {} };
    window.BattleCards = { syncStatusCards: () => {}, afterHandLost: () => {} };
    const mk = (uid, side, extra) => Object.assign({ uid, side, name: uid, ref: uid,
      hp: 300, maxHp: 300, statuses: [], hand: [], battleRelics: [],
      stats: { attack: 40, magic: 52, speed: 30 } }, extra);
    const p = mk("p", "enemy", { ref: "tenri_pakiki", name: "帕琦琦", pakikiFood: true });
    const a = mk("a", "ally", { pakikiFood: true, statuses: ["食能"],
      hand: [{ name: "敌牌1", type: "slash" }, { name: "敌牌2", type: "tactic" }] });
    const st = { battle: { allies: [a], enemies: [p], animQueue: [],
      turn: 1, phase: 4, locked: false, played: [], combo: 0 }, log: [] };
    window.TenriPakikiSkills.collectFood(st, a);
    const ev = st.battle.animQueue[0] || {};
    window.BattleCards = saved.cards; window.NoaCharmSkills = saved.noa;
    return { queue: st.battle.animQueue.length, ev: { type: ev.type,
      fromUid: ev.fromUid, fromSide: ev.fromSide, toUid: ev.toUid,
      toSide: ev.toSide, count: ev.count, cards: ev.cards?.length },
      gained: p.hand.length, left: a.hand.length };
  });
  check("贪食之梦推 1 条 giveCards（不是 gainCards）",
    fly.queue === 1 && fly.ev.type === "giveCards", JSON.stringify(fly.ev));
  check("飞牌起终点标准字段：敌人头像 → 帕琦琦头像",
    fly.ev.fromUid === "a" && fly.ev.fromSide === "ally"
    && fly.ev.toUid === "p" && fly.ev.toSide === "enemy");
  check("飞牌张数与真实转移手牌一致",
    fly.ev.count === 2 && fly.ev.cards === 2
    && fly.gained === 2 && fly.left === 0);

  // 截图前把爱心粒子动画停在第一帧之后的一帧并放大：真实 DOM / 真实 CSS，
  // 只是让快速飘散的心形便于静态观察，不影响上面的运行时断言。
  await page.evaluate(() => {
    const dx = [-78, -38, 0, 38, 78], dy = [14, -16, -46, -16, 14];
    document.querySelectorAll(".damage-heart").forEach((el, i) => {
      el.style.animationPlayState = "paused";
      el.style.opacity = "1";
      el.style.transform = `translate(${dx[i] || 0}px, ${dy[i] || 0}px) rotate(-45deg) scale(1.7)`;
      el.style.zIndex = "10001";
    });
    document.querySelectorAll(".damage-attribute-fx").forEach(el => { el.style.zIndex = "9999"; });
    document.querySelectorAll(".float-num").forEach(el => { el.style.zIndex = "10002"; });
  });
  await page.screenshot({ path: SHOT, clip: { x: 0, y: 0, width: 1000, height: 640 } });
  check("零 JS 错误", errors.length === 0, errors.join(" | "));

  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`322 文案/飞牌/爱心 · 实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name}${r.detail ? " — " + r.detail : ""}`));
  console.log("SHOT", SHOT);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
