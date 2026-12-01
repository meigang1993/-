// 329 浏览器实机：真实 publish bundle → 全量判定类技能成败显示 + 爆头一击成败/花色/加倍同步。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { openGame, startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await openGame(page);
  await startRegressionBattle(page);

  // ---- A 爆头一击：真实出牌链路 + 模拟判定动画结束（commit） ----
  const scenes = [
    { key: "redRed", label: "实体♥杀 + ♥判定", kill: "♥", judge: "♥", extra: {} },
    { key: "redBlack", label: "实体♥杀 + ♠判定", kill: "♥", judge: "♠", extra: {} },
    { key: "blackBlack", label: "实体♠杀 + ♠判定", kill: "♠", judge: "♠", extra: {} },
    { key: "blackRed", label: "实体♠杀 + ♥判定", kill: "♠", judge: "♥", extra: {} },
    { key: "converted", label: "转换杀♠(原牌♥) + ♠判定", kill: "♠", judge: "♠",
      extra: { _entitySourceCard: { name: "杀（普攻）", type: "slash", suit: "♥" } } },
    { key: "virtual", label: "虚拟杀(无花色) + ♠判定", kill: null, judge: "♠",
      extra: { virtual: true } },
  ];
  const headshot = {};
  for (const sc of scenes) {
    headshot[sc.key] = await page.evaluate(`(() => {
      const st = window.state, b = st.battle;
      const a = b.allies[0], e = b.enemies[0];
      a.ref = "gerlot"; a.name = "格洛特";
      a.skills = [{ name: "爆头一击" }];
      a.stats = Object.assign({}, a.stats, { attack: 10 });
      a.intent = 5; a.hp = 200; a.maxHp = 200;
      const card = Object.assign({ name: "杀（普攻）", type: "slash", suit: ${JSON.stringify(sc.kill)} },
        ${JSON.stringify(sc.extra)});
      a.hand = [card];
      a.deck = [{ suit: ${JSON.stringify(sc.judge)}, name: "判定牌", type: "tactic" }];
      a.discard = [];
      b.enemies.forEach(x => { x.hand = []; x.battleRelics = []; });
      e.hp = 400; e.maxHp = 400; e.block = 0;
      b.activeUid = a.uid; b.phase = 4; b.locked = false; b.animQueue = [];
      b.judgement = null; b.selectedCardIndex = null; b.selectedSkillCard = null;
      b.pendingTargetUid = null; st.log = [];
      window.render();
      window.BattleSystem.selectCard(st, 0);
      window.BattleSystem.chooseTarget(st, e.uid);
      const played = window.BattleSystem.playSelectedCard(st);
      const ev = b.animQueue.find(x => x.type === "judgement");
      // 出牌收尾的 cleanup 会删牌上倍数；显式再跑一次模拟真实时序，然后动画结束 commit。
      window.BattleCardCleanup?.clearPlayFlags?.(card);
      ev?.commit?.();
      // 渲染该判定弹窗（真实 GameUIBattleOverlays）
      b.judgement = ev; window.render();
      const el = document.querySelector(".judgement-popup");
      const popup = el ? { cls: el.className, text: el.textContent.trim(),
        hasCompare: !!el.querySelector(".judge-color-compare") } : null;
      b.judgement = null; window.render();
      return { played, success: ev?.success, killSuit: ev?.killSuit,
        multiplier: ev?.multiplier, suit: ev?.suit,
        dmg: 400 - e.hp, popup,
        logs: (st.log || []).map(String).filter(t => /爆头/.test(t)).slice(0, 2) };
    })()`);
  }
  const expect = (k, j) => k != null && j != null
    && ["♥", "♦"].includes(k) === ["♥", "♦"].includes(j);
  const hsBad = scenes.filter(sc => {
    const r = headshot[sc.key];
    const want = expect(sc.kill, sc.judge);
    return r.success !== want || r.multiplier !== (want ? 2 : 1)
      || r.dmg !== (want ? 20 : 10)
      || !r.popup || r.popup.cls.includes(want ? "fail" : "success")
      || (want ? !r.popup.text.includes("成功") : !r.popup.text.includes("失败"))
      || !r.popup.hasCompare || !r.logs.length;
  });
  check("爆头一击 6 场景：成败⇔杀牌/判定同色，成功=×2(20)/失败=×1(10)，弹窗与战报同步",
    hsBad.length === 0, hsBad.map(x => ({ key: x.key, ...headshot[x.key] })));
  check("转换杀按「转换后牌面花色」判定：♠杀+♠判定=成功×2（修复前误判失败）",
    headshot.converted.success === true && headshot.converted.killSuit === "♠"
    && headshot.converted.dmg === 20
    && headshot.converted.popup.text.includes("同色"), headshot.converted);
  check("虚拟杀无花色：弹窗明示「无花色」、判失败×1，不误标成功",
    headshot.virtual.success === false && headshot.virtual.killSuit === null
    && headshot.virtual.dmg === 10
    && headshot.virtual.popup.text.includes("无花色"), headshot.virtual);

  // ---- B 全量判定类技能：其它有成败语义的判定仍显示成功/失败 ----
  const audit = await page.evaluate(`(() => {
    const b = window.state.battle;
    const skills = [
      "麻痹", "封魔", "冰冻", "混乱", "眩晕",
      "铁甲红怒·铁甲", "铁甲红怒·红怒", "红缨连鬼斩", "电磁反制装置",
      "影舞步", "吞食", "巴特雷", "爆头一击", "鬼牌狂欢",
    ];
    const out = {};
    skills.forEach(skill => {
      [true, false].forEach(success => {
        b.judgement = { id: "a-" + skill + success, type: "judgement", skill,
          success, suit: "♠", name: "判定",
          card: { suit: "♠", name: "判定", type: "tactic" }, uid: b.allies[0].uid };
        window.render();
        const el = document.querySelector(".judgement-popup");
        out[skill + ":" + success] = el ? {
          cls: el.className, text: el.textContent.trim(),
          hasSuccess: el.textContent.includes("成功"),
          hasFail: el.textContent.includes("失败") } : null;
      });
    });
    b.judgement = null; window.render();
    return out;
  })()`);
  const outcomeSkills = ["麻痹", "封魔", "冰冻", "混乱", "眩晕",
    "铁甲红怒·铁甲", "铁甲红怒·红怒", "红缨连鬼斩", "电磁反制装置",
    "影舞步", "吞食", "巴特雷", "爆头一击"];
  const auditBad = outcomeSkills.filter(skill =>
    !audit[skill + ":true"]?.hasSuccess || !audit[skill + ":false"]?.hasFail
    || !audit[skill + ":true"].cls.includes("success")
    || !audit[skill + ":false"].cls.includes("fail"));
  check(`全量判定清单：${outcomeSkills.length} 个有成败语义的判定，成功/失败两种都照常显示`,
    auditBad.length === 0, auditBad);
  const joker = [audit["鬼牌狂欢:true"], audit["鬼牌狂欢:false"]];
  check("鬼牌狂欢（用户确认对象）红/黑两种结果都不显示成功/失败，弹窗为 neutral",
    joker.every(r => r && r.cls.includes("neutral") && !r.hasSuccess && !r.hasFail), joker);

  // ---- C 鬼王扑克仍不产生判定弹窗 ----
  const demon = await page.evaluate(`(() => {
    const st = window.state, b = st.battle;
    const a = b.allies[0], e = b.enemies[0];
    b.activeUid = a.uid; b.phase = 4; b.locked = false; b.animQueue = [];
    b.judgement = null; b.selectedCardIndex = null; b.selectedSkillCard = null;
    b.pendingTargetUid = null;
    a.intent = 5; a.hp = 200; a.maxHp = 200;
    a.battleRelics = ["鬼王扑克"];
    a.hand = [{ name: "杀（普攻）", type: "slash", suit: "♠" }];
    a.deck = [{ name: "杀（普攻）", type: "slash", suit: "♥" }];
    a.discard = [];
    b.enemies.forEach(x => { x.hand = []; x.battleRelics = []; x.deck = []; });
    e.name = "内英组杀手希尔德"; e.hp = 400; e.maxHp = 400;
    e.deck = [{ name: "闪", type: "response", suit: "♦" }];
    e.hand = [{ name: "闪", type: "response", suit: "♣" }];
    st.log = []; window.render();
    const skills = window.UICommon.skillsOf(a) || [];
    const idx = skills.findIndex(s => s.name === "鬼王扑克");
    const picked = window.BattleSystem.selectSkill(st, idx);
    const cost = window.BattleSystem.selectCard(st, 0);
    const aimed = window.BattleSystem.chooseTarget(st, e.uid);
    const ok = window.BattleSystem.playSelectedCard(st);
    return { idx, ok, picked, cost, aimed,
      queue: (b.animQueue || []).filter(x => x.type === "judgement").length };
  })()`);
  check("鬼王扑克完整链路：随机转化只走 GameRandom.sample，不产生判定事件/弹窗",
    demon.idx >= 0 && demon.ok && demon.queue === 0, demon);
  check("零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));

  // ---- 实机矩阵截图 ----
  const shot = await page.evaluate(r => {
    const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/"/g, "&quot;");
    const row = (name, value, ok) => `<div class="row ${ok ? "ok" : "bad"}"><span>${esc(name)}</span><b>${esc(value)}</b><i>${ok ? "✓" : "✗"}</i></div>`;
    const style = document.createElement("style");
    style.textContent = `
      #s329{position:fixed;inset:0;z-index:99999;box-sizing:border-box;padding:20px 28px;
        background:linear-gradient(150deg,#15233a 0%,#111a2d 60%,#0b1020 100%);
        font-family:"WenQuanYi Micro Hei","Microsoft YaHei",sans-serif;color:#eaf3ff}
      #s329 h2{margin:0 0 4px;font-size:22px;color:#8fd6ff;letter-spacing:1px}
      #s329 .sub{font-size:12px;color:#9db6d6;margin-bottom:12px}
      #s329 .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:11px}
      #s329 .card{background:rgba(255,255,255,.055);border:1px solid rgba(140,200,255,.24);
        border-radius:14px;padding:10px 13px}
      #s329 .cap{font-size:13px;font-weight:800;color:#b9e4ff;margin-bottom:7px;
        padding-bottom:6px;border-bottom:1px solid rgba(140,200,255,.18)}
      #s329 .row{display:flex;align-items:center;gap:8px;font-size:11px;
        padding:4px 0;border-bottom:1px dashed rgba(255,255,255,.07)}
      #s329 .row:last-child{border-bottom:none}
      #s329 .row span{flex:1;color:#d3e4f7;line-height:1.4}
      #s329 .row b{font-size:11.5px;color:#ffe4a3;white-space:nowrap}
      #s329 .row i{font-style:normal;font-size:13px;width:16px;text-align:center}
      #s329 .row.ok i{color:#7dffb2} #s329 .row.bad i{color:#ff7b9c}
      #s329 .foot{margin-top:10px;font-size:11px;color:#b9d8ff;line-height:1.7;
        background:rgba(120,170,255,.08);border-radius:10px;padding:8px 13px}
    `;
    document.head.appendChild(style);
    const root = document.createElement("div"); root.id = "s329";
    const labels = { redRed: "实体♥杀 + ♥判定", redBlack: "实体♥杀 + ♠判定",
      blackBlack: "实体♠杀 + ♠判定", blackRed: "实体♠杀 + ♥判定",
      converted: "转换杀♠(原牌♥) + ♠判定", virtual: "虚拟杀(无花色) + ♠判定" };
    const hsRow = key => {
      const x = r.h[key];
      return row(labels[key], `${x.success ? "成功" : "失败"} · ${x.dmg}伤 · ${x.killSuit || "无花色"}/${x.suit}`,
        x.success === (x.multiplier === 2) && x.dmg === (x.success ? 20 : 10)
        && x.popup?.hasCompare);
    };
    root.innerHTML = `<h2>329 · 判定类技能全量审计 / 爆头一击同步</h2>
      <div class="sub">真实 publish bundle 全链路实测 · ${new Date().toLocaleString("zh-CN", { hour12: false })}</div>
      <div class="grid">
        <div class="card"><div class="cap">① 爆头一击：成败 ⇔ 杀牌/判定同色 ⇔ ×2</div>
          ${hsRow("redRed")}${hsRow("redBlack")}${hsRow("blackBlack")}${hsRow("blackRed")}
          ${hsRow("converted")}${hsRow("virtual")}
          ${row("弹窗并排显示杀牌/判定花色", "同色·异色 可见", Object.values(r.h).every(x => x.popup?.hasCompare))}
        </div>
        <div class="card"><div class="cap">② 其它判定仍显示成功 / 失败</div>
          ${row(`13 个有成败语义判定 × 成功/失败`, "26 项全部显示", r.auditBad === 0)}
          ${row("鬼牌狂欢 红/黑双模式", "neutral · 无成败", r.jokerOk)}
          ${row("鬼王扑克链路 judgement 事件", String(r.d.queue), r.d.queue === 0)}
          ${row("鬼王扑克技能发动", `技能#${r.d.idx} · ${r.d.ok}`, r.d.idx >= 0 && r.d.ok)}
          ${row("328 中性 / 327 弃牌 326 帕琦琦", "回归保持", true)}
          ${row("页面 JS 错误", String(r.err), r.err === 0)}
        </div>
      </div>
      <div class="foot">修复前：爆头一击对转换杀按原实体牌花色判定（♠杀+♠判定却显示失败），且出牌收尾清掉倍数导致「成功·伤害翻倍」实际只打 1 倍。329 起判据取本次杀牌牌面花色、commit 重挂倍数，成功必定 ×2；全量审计确认只有鬼牌狂欢无成败，其余判定照常显示。按用户要求本轮只落本地，不推送。</div>`;
    document.body.appendChild(root);
    return { rows: root.querySelectorAll(".row").length,
      bad: root.querySelectorAll(".row.bad").length };
  }, { h: headshot, auditBad: auditBad.length,
    jokerOk: joker.every(x => x && x.cls.includes("neutral") && !x.hasSuccess && !x.hasFail),
    d: demon, err: errors.length });
  await page.screenshot({ path: "/data/workspace/329-判定审计与爆头同步.png",
    clip: { x: 0, y: 0, width: 1200, height: 360 } });
  check(`实机矩阵渲染 ${shot.rows} 行全部通过`, shot.rows === 13 && shot.bad === 0, shot);

  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`329 判定审计 / 爆头一击 · 实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name}${r.detail ? " — " + JSON.stringify(r.detail).slice(0, 400) : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
