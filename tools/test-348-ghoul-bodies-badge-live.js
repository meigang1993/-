// 348【六体女尸】女体标记专属徽章 · 真实 UI 回归 + 截图。
// 此前只渲染「女N」且走默认粉色圆点，与性别/其它状态难区分；现为独立胶囊徽章，
// 显示完整标记名 + 实时剩余枚数。本文件走真实战斗 UI（render），验证：
//   1. 敌方单位卡出现 .status-icon.ghoul-bodies 专属徽章
//   2. 文案「女体5」含数字、title 写全技能机制、计算样式不再是默认粉色圆点
//   3. 走真实 preventDeath 消耗标记时数字 5→4→3→2→1 实时刷新，0 时徽章消失
//   4. 对照组：无标记时不存在该徽章
// 产物：/data/workspace/shot-ghoul-bodies-badge-unit.png（真实战斗界面）
//      /data/workspace/shot-ghoul-bodies-badge-counts.png（放大特写 + 枚数递减 + 默认态对照）
require("./repository-toolchain");
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

const SHOT_UNIT = "/data/workspace/shot-ghoul-bodies-badge-unit.png";
const SHOT_COUNTS = "/data/workspace/shot-ghoul-bodies-badge-counts.png";

let pass = 0, total = 0;
const T = (name, cond, extra) => {
  total++;
  if (cond) pass++;
  console.log(`${cond ? "✅" : "❌"} ${name}` + (cond ? "" : `  ← ${JSON.stringify(extra || {})}`));
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await startRegressionBattle(page);

  const setup = await page.evaluate(() => {
    const b = window.state.battle;
    b.allies.concat(b.enemies).forEach(u => { u.statuses = []; });
    const foe = b.enemies[0];
    foe.name = "被合体的食尸鬼少女们";
    foe.ai = "tenri_merged_ghouls";
    foe.ref = "tenri_merged_ghouls";
    foe.hp = foe.maxHp = 500;
    foe.ghoulBodies = 5;
    foe.statuses = ["女体5"];
    // 仅截图用：临时放大徽章，不写回任何产品样式文件。
    const st = document.createElement("style");
    st.id = "shot-ghoul-zoom";
    st.textContent = `.unit[data-target="${foe.uid}"] .status-icons { transform: scale(2.2); transform-origin: right top; right: 16px !important; top: 8px !important; }`;
    document.head.appendChild(st);
    window.render();
    return { uid: foe.uid, name: foe.name };
  });

  const read = uid => page.evaluate(u => {
    const n = document.querySelector(`.unit[data-target="${u}"] .status-icon.ghoul-bodies`);
    if (!n) return null;
    const cs = getComputedStyle(n);
    return { text: (n.textContent || "").trim(), title: n.title || "",
      cls: n.className, bg: cs.backgroundImage !== "none" ? cs.backgroundImage : cs.backgroundColor,
      color: cs.color, width: cs.width, radius: cs.borderRadius,
      outer: n.outerHTML };
  }, uid);

  // ---------- ① 初始 5 枚：专属徽章 / 数字 / 说明 / 非默认样式 ----------
  const first = await read(setup.uid);
  const defaultBadge = await page.evaluate(() => {
    const b = window.state.battle, u = b.enemies[1] || b.allies[0];
    u.statuses = ["毒"];
    window.render();
    const n = document.querySelector(`.unit[data-target="${u.uid}"] .status-icon`);
    return n ? { text: (n.textContent || "").trim(),
      bg: getComputedStyle(n).backgroundColor, cls: n.className,
      outer: n.outerHTML } : null;
  });
  T("01 敌方单位卡出现 .ghoul-bodies 专属徽章", !!first && /ghoul-bodies/.test(first.cls), first);
  T("02 徽章显示「女体5」完整标记名 + 实时枚数", first?.text === "女体5", first?.text);
  T("03 title 写全【六体女尸】机制与剩余枚数",
    !!first && /六体女尸/.test(first.title) && /剩余5枚/.test(first.title)
    && /恢复所有生命值/.test(first.title), first?.title);
  T("04 计算样式是专属渐变胶囊，不是默认粉色圆点",
    !!first && /gradient/.test(first.bg || "") && first.radius !== "50%"
    && !/227, 90, 154/.test(first.bg || ""), first);
  T("05 默认态对照：普通状态仍是默认粉色圆点（专属样式没串到别的徽章）",
    !!defaultBadge && !/ghoul-bodies/.test(defaultBadge.cls)
    && /227, 90, 154/.test(defaultBadge.bg || ""), defaultBadge);

  // ---------- ② 真实 preventDeath 消耗：数字实时刷新 ----------
  const frames = [];
  for (let i = 0; i < 5; i++) {
    const r = await page.evaluate(u => {
      const b = window.state.battle;
      const foe = b.enemies.find(x => x.uid === u);
      foe.hp = 0;
      const prevented = !!window.SakuraRisaSkills?.preventDeath?.(window.state, foe);
      window.render();
      return { prevented, bodies: foe.ghoulBodies, hp: foe.hp };
    }, setup.uid);
    const badge = await read(setup.uid);
    frames.push({ ...r, text: badge?.text || null, outer: badge?.outer || null });
  }
  const expected = ["女体4", "女体3", "女体2", "女体1", null];
  T("06 消耗 5 次：徽章数字 4→3→2→1 实时刷新，用尽后消失",
    frames.every((f, i) => f.prevented === true && f.bodies === 4 - i
      && f.text === expected[i]), frames.map(f => ({ bodies: f.bodies, text: f.text })));
  T("07 每次防死都回满血（maxHp 500）",
    frames.every(f => f.hp === 500), frames.map(f => f.hp));

  // ---------- ③ 第 6 次真死 + 对照组 ----------
  const sixth = await page.evaluate(u => {
    const b = window.state.battle, foe = b.enemies.find(x => x.uid === u);
    foe.hp = 0;
    const prevented = !!window.SakuraRisaSkills?.preventDeath?.(window.state, foe);
    window.render();
    return { prevented, hp: foe.hp, bodies: foe.ghoulBodies,
      badge: !!document.querySelector(`.unit[data-target="${u}"] .status-icon.ghoul-bodies`) };
  }, setup.uid);
  T("08 标记耗尽后第 6 次不再防死、徽章保持消失",
    sixth.prevented === false && sixth.bodies === 0 && !sixth.badge, sixth);

  // ---------- ④ 恢复 5 枚，截真实战斗界面 ----------
  await page.evaluate(u => {
    const b = window.state.battle, foe = b.enemies.find(x => x.uid === u);
    foe.hp = foe.maxHp = 500; foe.ghoulBodies = 5;
    foe.statuses = ["女体5"];
    const other = b.enemies[1] || b.allies[0];
    other.statuses = [];
    window.render();
  }, setup.uid);
  // 单位卡局部特写：整页 zoom 放大后按卡片真实边界裁切（不改任何产品样式）。
  // 不隐藏浮层——部分浮层容器是单位卡的祖先，误隐藏会让整个卡片消失。
  await page.evaluate(() => {
    const zoom = document.getElementById("shot-ghoul-zoom");
    if (zoom) zoom.remove();
    // 只隐藏「思考中」圆形浮层本身（精确类名），不碰任何祖先容器。
    document.querySelectorAll(".thinking-label").forEach(n => { n.style.visibility = "hidden"; });
    document.body.style.zoom = "2.4";
  });
  const rect = await page.evaluate(u => {
    const el = document.querySelector(`.unit[data-target="${u}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  }, setup.uid);
  if (rect) {
    await page.screenshot({ path: SHOT_UNIT, clip: {
      x: Math.max(0, rect.x - 16), y: Math.max(0, rect.y - 16),
      width: Math.min(1440 - Math.max(0, rect.x - 16), rect.width + 40),
      height: Math.min(900 - Math.max(0, rect.y - 16), rect.height + 70),
    } });
  } else {
    await page.screenshot({ path: SHOT_UNIT, fullPage: false });
  }
  await page.evaluate(() => {
    document.body.style.zoom = "";
    document.querySelectorAll(".thinking-label").forEach(n => { n.style.visibility = ""; });
  });

  // ---------- ⑤ 放大特写板：真实 DOM 节点搬入展示板（产品 CSS 仍生效） ----------
  await page.evaluate(framesOuter => {
    const style = document.createElement("style");
    style.textContent = `#ghoul-board .status-icons { position: static !important; transform: none !important; display: inline-flex; }
      #ghoul-board .status-icon { transform: none !important; }
      #ghoul-board .zoom { transform: scale(3.4); transform-origin: center; }`;
    document.head.appendChild(style);
    const board = document.createElement("div");
    board.id = "ghoul-board";
    board.style.cssText = "position:fixed;inset:0;z-index:99999;background:radial-gradient(circle at 50% 30%,#172b2a,#0a1014 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;font-family:'WenQuanYi Micro Hei',sans-serif;color:#eafff8";
    const h = document.createElement("div");
    h.textContent = "【六体女尸】女体标记 · 专属徽章";
    h.style.cssText = "font-size:26px;font-weight:900;letter-spacing:2px;text-shadow:0 0 18px rgba(80,240,190,.5)";
    board.appendChild(h);
    const sub = document.createElement("div");
    sub.textContent = "生命值降为 0 时消耗 1 枚防止死亡并恢复所有生命值 · 数字实时显示剩余枚数";
    sub.style.cssText = "font-size:14px;color:#9fd8c8;margin-top:-18px";
    board.appendChild(sub);

    const row = document.createElement("div");
    row.style.cssText = "display:flex;gap:38px;align-items:flex-end";
    const items = [
      { label: "战斗开始 · 5 枚", outer: framesOuter[0] },
      { label: "消耗 1 枚 · 4 枚", outer: framesOuter[1] },
      { label: "消耗 2 枚 · 3 枚", outer: framesOuter[2] },
      { label: "消耗 3 枚 · 2 枚", outer: framesOuter[3] },
      { label: "消耗 4 枚 · 1 枚", outer: framesOuter[4] },
      { label: "用尽 · 徽章消失", outer: null },
    ];
    items.forEach(it => {
      const cell = document.createElement("div");
      cell.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:16px;min-width:130px";
      const box = document.createElement("div");
      box.className = "zoom";
      box.style.cssText = "height:44px;width:110px;display:flex;align-items:center;justify-content:center";
      box.innerHTML = it.outer || '<div style="font-size:20px;color:#668077">—</div>';
      cell.appendChild(box);
      const cap = document.createElement("div");
      cap.textContent = it.label;
      cap.style.cssText = "font-size:13px;color:#a8d9ca";
      cell.appendChild(cap);
      row.appendChild(cell);
    });
    board.appendChild(row);

    const cmp = document.createElement("div");
    cmp.style.cssText = "display:flex;gap:46px;align-items:center;margin-top:8px;padding:14px 30px;border-top:1px solid rgba(140,255,220,.18)";
    const mk = (label, outer) => {
      const c = document.createElement("div");
      c.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:12px";
      const z = document.createElement("div");
      z.className = "zoom"; z.style.cssText = "height:40px;display:flex;align-items:center;justify-content:center";
      z.innerHTML = outer;
      c.appendChild(z);
      const t = document.createElement("div");
      t.textContent = label; t.style.cssText = "font-size:13px;color:#8fb9ad";
      c.appendChild(t); return c;
    };
    cmp.appendChild(mk("默认状态徽章（旧口径 · 粉色圆点）", framesOuter.defaultOuter));
    cmp.appendChild(mk("女体标记（348 专属 · 青绿胶囊 + 枚数）", framesOuter[0]));
    board.appendChild(cmp);
    document.body.appendChild(board);
  }, {
    0: first?.outer, 1: frames[0].outer, 2: frames[1].outer,
    3: frames[2].outer, 4: frames[3].outer, defaultOuter: defaultBadge?.outer,
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOT_COUNTS, fullPage: false });

  T("09 全程零 JS 错误", errors.length === 0, errors.slice(0, 2));
  console.log(`348 女体标记专属徽章 · 真实 UI  通过 ${pass} / ${total}`);
  console.log("SHOT_UNIT " + SHOT_UNIT);
  console.log("SHOT_COUNTS " + SHOT_COUNTS);
  await browser.close();
  process.exit(pass === total ? 0 : 1);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
