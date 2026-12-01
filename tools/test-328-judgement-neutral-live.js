// 328 浏览器实机：真实 publish bundle → 技能效果判定不显示「成功/失败」+ 鬼王扑克链路无判定弹窗。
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

  // ---- A 判定弹窗渲染：中性 vs 有成败语义 ----
  const popups = await page.evaluate(`(() => {
    const st = window.state, b = st.battle;
    const cases = [
      { key: "jokerRed", skill: "鬼牌狂欢", success: true, suit: "♥", name: "判定" },
      { key: "jokerBlack", skill: "鬼牌狂欢", success: false, suit: "♠", name: "判定" },
      { key: "demonPoker", skill: "鬼王扑克", success: false, suit: "♣", name: "判定" },
      { key: "paralysisOk", skill: "麻痹", success: true, suit: "♠", name: "判定" },
      { key: "paralysisFail", skill: "麻痹", success: false, suit: "♦", name: "判定" },
      { key: "headshot", skill: "爆头一击", success: true, suit: "♥", name: "判定" },
    ];
    const out = {};
    cases.forEach(c => {
      b.animQueue = []; b.judgement = {
        id: "jd-" + c.key, type: "judgement", skill: c.skill, success: c.success,
        suit: c.suit, name: c.name,
        card: { suit: c.suit, name: c.name, type: "tactic" }, uid: b.allies[0].uid,
      };
      window.render();
      const el = document.querySelector(".judgement-popup");
      out[c.key] = el ? {
        cls: el.className, text: el.textContent.trim(),
        hasSuccess: el.textContent.includes("成功"),
        hasFail: el.textContent.includes("失败"),
        hasSkill: el.textContent.includes(c.skill),
        hasCard: !!el.querySelector(".play-card"),
      } : null;
      b.judgement = null; window.render();
    });
    return out;
  })()`);
  const neutral = k => popups[k] && popups[k].cls.includes("neutral")
    && !popups[k].hasSuccess && !popups[k].hasFail
    && popups[k].hasSkill && popups[k].hasCard;
  const outcome = (k, word, cls) => popups[k] && popups[k].cls.includes(cls)
    && popups[k].text.includes(word) && popups[k].hasCard;
  check("鬼牌狂欢红色（大鬼牌）：不显示成功、弹窗为 neutral",
    neutral("jokerRed"), popups.jokerRed);
  check("鬼牌狂欢黑色（小鬼牌）：不再误标「失败」，弹窗为 neutral",
    neutral("jokerBlack"), popups.jokerBlack);
  check("鬼王扑克（用户点名兜底）：即使出现判定事件也不显示成功/失败",
    neutral("demonPoker"), popups.demonPoker);
  check("状态牌判定 / 爆头一击等有成败语义的判定保持「成功」「失败」显示",
    outcome("paralysisOk", "成功", "success")
    && outcome("paralysisFail", "失败", "fail")
    && outcome("headshot", "成功", "success"),
    [popups.paralysisOk, popups.paralysisFail, popups.headshot]);

  // ---- B 真实鬼牌狂欢事件带 neutral 标记 ----
  const joker = await page.evaluate(`(() => {
    const st = window.state, b = st.battle;
    b.animQueue = []; b.judgement = null;
    const raff = b.enemies[0];
    raff.ai = "raff_assassin"; raff.jokerMode = null;
    raff.deck = [{ suit: "♠", name: "判定" }]; raff.discard = [];
    st.log = [];
    window.UnderwaterTrainSkills.prepare({ battle: b, log: st.log }, raff, () => {});
    const ev = b.animQueue.find(x => x.type === "judgement");
    return ev ? { skill: ev.skill, success: ev.success, neutral: ev.neutral,
      suit: ev.suit, mode: raff.jokerMode } : null;
  })()`);
  check("真实 jokerCarnival 判定事件：skill=鬼牌狂欢、黑色 success=false 但 neutral=true（小鬼牌模式仍生效）",
    !!joker && joker.skill === "鬼牌狂欢" && joker.success === false
    && joker.neutral === true && joker.mode === "black", joker);

  // ---- C 判定 handler 音效：中性不播、有成败语义照常播 ----
  const sfx = await page.evaluate(async () => {
    const st = window.state, b = st.battle;
    const orig = window.BattleFX.judgeResult;
    let n = 0;
    window.BattleFX.judgeResult = () => { n += 1; };
    const mk = (skill, success, neutral) => ({
      id: "sfx-" + skill + success, type: "judgement", skill, success, neutral,
      suit: "♠", name: "判定", card: { suit: "♠", name: "判定", type: "tactic" },
      uid: b.allies[0].uid,
    });
    const H = window.BattleEffectHandlers.judgement;
    await H({ battle: b }, mk("鬼牌狂欢", false, true), () => {}, () => true);
    const afterNeutral = n;
    await H({ battle: b }, mk("麻痹", true, false), () => {}, () => true);
    const afterStatus = n;
    window.BattleFX.judgeResult = orig;
    b.judgement = null;
    return { afterNeutral, afterStatus };
  });
  check("判定 handler：中性判定不播成败音，状态牌判定照常播 1 次",
    sfx.afterNeutral === 0 && sfx.afterStatus === 1, sfx);

  // ---- D 鬼王扑克完整链路：本身不产生判定弹窗 ----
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
    return { idx, picked, cost, aimed, ok };
  })()`);
  await page.waitForTimeout(1600);
  const demonAfter = await page.evaluate(`(() => {
    const b = window.state.battle;
    return { judgement: !!b.judgement,
      queue: (b.animQueue || []).filter(x => x.type === "judgement").length,
      popups: document.querySelectorAll(".judgement-popup").length };
  })()`);
  check("鬼王扑克完整链路：随机转化只走 GameRandom.sample，不产生 judgement 事件/弹窗",
    demon.idx >= 0 && demon.picked && demon.cost && demon.aimed && demon.ok
    && !demonAfter.judgement && demonAfter.queue === 0 && demonAfter.popups === 0,
    { demon, demonAfter });
  check("零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));

  // ---- 实机矩阵渲染图 ----
  const shot = await page.evaluate(r => {
    const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/"/g, "&quot;");
    const row = (name, value, ok) => `<div class="row ${ok ? "ok" : "bad"}"><span>${esc(name)}</span><b>${esc(value)}</b><i>${ok ? "✓" : "✗"}</i></div>`;
    const style = document.createElement("style");
    style.textContent = `
      #s328{position:fixed;inset:0;z-index:99999;box-sizing:border-box;padding:24px 30px;
        background:linear-gradient(150deg,#15233a 0%,#111a2d 60%,#0b1020 100%);
        font-family:"WenQuanYi Micro Hei","Microsoft YaHei",sans-serif;color:#eaf3ff}
      #s328 h2{margin:0 0 4px;font-size:23px;color:#8fd6ff;letter-spacing:1px}
      #s328 .sub{font-size:12px;color:#9db6d6;margin-bottom:15px}
      #s328 .grid{display:grid;grid-template-columns:repeat(2,1fr);gap:13px}
      #s328 .card{background:rgba(255,255,255,.055);border:1px solid rgba(140,200,255,.24);
        border-radius:14px;padding:12px 14px}
      #s328 .cap{font-size:13px;font-weight:800;color:#b9e4ff;margin-bottom:9px;
        padding-bottom:7px;border-bottom:1px solid rgba(140,200,255,.18)}
      #s328 .row{display:flex;align-items:center;gap:8px;font-size:11.5px;
        padding:5px 0;border-bottom:1px dashed rgba(255,255,255,.07)}
      #s328 .row:last-child{border-bottom:none}
      #s328 .row span{flex:1;color:#d3e4f7;line-height:1.45}
      #s328 .row b{font-size:12px;color:#ffe4a3;white-space:nowrap}
      #s328 .row i{font-style:normal;font-size:13px;width:16px;text-align:center}
      #s328 .row.ok i{color:#7dffb2} #s328 .row.bad i{color:#ff7b9c}
      #s328 .foot{margin-top:13px;font-size:11.5px;color:#b9d8ff;line-height:1.8;
        background:rgba(120,170,255,.08);border-radius:10px;padding:9px 14px}
    `;
    document.head.appendChild(style);
    const root = document.createElement("div"); root.id = "s328";
    const N = k => r.p[k] && r.p[k].cls.includes("neutral") && !r.p[k].hasSuccess && !r.p[k].hasFail;
    root.innerHTML = `<h2>328 · 技能效果判定不显示「成功/失败」</h2>
      <div class="sub">真实 publish bundle 全链路实测 · ${new Date().toLocaleString("zh-CN", { hour12: false })}</div>
      <div class="grid">
        <div class="card"><div class="cap">① 判定弹窗渲染（真实 UI）</div>
          ${row("鬼牌狂欢 · 红色（大鬼牌）", "neutral · 无成败", N("jokerRed"))}
          ${row("鬼牌狂欢 · 黑色（小鬼牌）", "neutral · 不再标失败", N("jokerBlack"))}
          ${row("鬼王扑克（按技能名兜底）", "neutral · 无成败", N("demonPoker"))}
          ${row("麻痹 · 判定成功", "success · 显示成功", r.p.paralysisOk && r.p.paralysisOk.cls.includes("success") && r.p.paralysisOk.hasSuccess)}
          ${row("麻痹 · 判定失败", "fail · 显示失败", r.p.paralysisFail && r.p.paralysisFail.cls.includes("fail") && r.p.paralysisFail.hasFail)}
          ${row("爆头一击 · 判定成功", "success · 保持原样", r.p.headshot && r.p.headshot.hasSuccess)}
          ${row("判定音效", `中性 0 次 / 状态牌 ${r.s.afterStatus} 次`, r.s.afterNeutral === 0 && r.s.afterStatus === 1)}
        </div>
        <div class="card"><div class="cap">② 事件与链路保障</div>
          ${row("真实 jokerCarnival 事件", r.j ? "鬼牌狂欢 · 黑 · neutral=true" : "缺失", !!r.j && r.j.skill === "鬼牌狂欢" && r.j.success === false && r.j.neutral === true)}
          ${row("黑色仍进入小鬼牌模式", r.j ? r.j.mode : "—", !!r.j && r.j.mode === "black")}
          ${row("鬼王扑克完整链路", `技能#${r.d.idx} 发动=${r.d.ok}`, r.d.idx >= 0 && r.d.ok)}
          ${row("链路 judgement 事件数", String(r.da.queue), r.da.queue === 0)}
          ${row("链路判定弹窗数", String(r.da.popups), r.da.popups === 0)}
          ${row("链路 battle.judgement", r.da.judgement ? "残留" : "null", !r.da.judgement)}
          ${row("页面 JS 错误", String(r.err), r.err === 0)}
        </div>
      </div>
      <div class="foot">修复前：judgement-popup 按 success 一律显示「成功/失败」并播成败音，鬼牌狂欢黑色（小鬼牌模式，仍生效）被误标为失败。328 起由 CardUtils.isNeutralJudgement 单一真相源判定（evt.neutral + 技能名兜底「鬼牌狂欢」「鬼王扑克」），中性弹窗只展示技能名与判定牌；状态牌、爆头一击等有成败语义的判定保持原样。鬼王扑克本身不产生 judgement 事件。</div>`;
    document.body.appendChild(root);
    return { rows: root.querySelectorAll(".row").length,
      bad: root.querySelectorAll(".row.bad").length };
  }, { p: popups, s: sfx, j: joker, d: demon, da: demonAfter, err: errors.length });
  await page.screenshot({ path: "/data/workspace/328-判定弹窗中性化.png",
    clip: { x: 0, y: 0, width: 1200, height: 470 } });
  check(`实机矩阵渲染 ${shot.rows} 行全部通过`, shot.rows === 14 && shot.bad === 0, shot);

  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`328 判定弹窗中性化 · 实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name}${r.detail ? " — " + JSON.stringify(r.detail).slice(0, 400) : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
