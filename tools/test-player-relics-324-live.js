// 324 浏览器实机：真实 publish bundle 装配 → 玩家角色佩戴研究所四饰品 →
//  ①四件饰品技能列表 / 手牌区主动技能按钮真实 DOM / 点击可用
//  ②淫技技师手套选红牌并真实结算成【淫杀】快乐伤害
//  ③快乐玩具转换/还原、火龙火箭筒结束阶段挂起、战地功勋击杀加成
//  ④杰明三技能在玩家侧技能栏都能点、离子导弹未满 4 点置灰
//  ⑤头像旁不再有勾玉蓄力徽章、技能栏按钮渲染勾玉 SVG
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
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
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
  await page.waitForFunction(() => !!window.UICommon && !!window.RelicSystem
    && !!window.TenriPakikiSkills && !!window.TenriJaminSkills
    && !!window.GameUIHandView && !!window.BattleSystem, null, { timeout: 30000 });
  await page.waitForTimeout(200);

  const out = await page.evaluate(() => {
    const U = window.UICommon, app = window.state, R = {};
    const mk = (uid, side, extra) => Object.assign({
      uid, side, name: uid, ref: uid, hp: 300, maxHp: 300, block: 0,
      intent: 2, stats: { attack: 40, magic: 52, speed: 30, bloodlust: 2, handLimit: 5 },
      hand: [], statuses: [], battleRelics: [], skills: [],
    }, extra);
    const mkBattle = (allies, enemies) => ({ allies, enemies, phase: 4,
      activeUid: allies[0]?.uid, locked: false, turn: 1, animQueue: [], floats: [],
      played: [], combo: 0, log: [] });

    // ---- 1 四饰品技能列表 + 手牌区真实 DOM ----
    const red = { name: "红牌", type: "tactic", suit: "♥" };
    const black = { name: "黑牌", type: "tactic", suit: "♠" };
    const slash = { name: "杀（普攻）", type: "slash", suit: "♠" };
    const a = mk("a", "ally", { hand: [red, black, slash],
      battleRelics: ["火龙火箭筒", "战地功勋", "淫技技师手套", "快乐玩具"] });
    const e = mk("e", "enemy", { hp: 200, maxHp: 200 });
    const b = mkBattle([a], [e]); app.battle = b;
    const all = U.skillsOf(a);
    R.relics = all.filter(s => s.source === "relic").map(s => ({
      name: s.name, type: s.type, hasCard: !!s.card,
      usable: U.skillState(a, s, b).usable }));
    const ctx = { battle: b, actor: a,
      modes: { playable: true, transferLocked: false, discard: false, share: false,
        kaiichiShare: false, cadicisShare: false, borrowChoice: false,
        dimensionTransfer: false, millerShare: false, supportHandoff: false,
        hammer: false, extractStart: false, mimicStart: false, speedStart: false,
        karunaBubble: false },
      picks: { shareSet: new Set(), share: [], kaiichiSet: new Set(), kaiichi: [],
        millerSet: new Set(), discardSet: new Set(), supportSet: new Set() },
      needDiscard: 0, pickedCard: null, handChoice: null,
      canDiscardInPhase: () => false };
    const handHtml = window.GameUIHandView.render(ctx, U);
    const host = document.createElement("div");
    host.id = "relic-probe"; host.innerHTML = handHtml;
    document.body.appendChild(host);
    R.handDom = {
      skillButtons: host.querySelectorAll(".hand-skills [data-skill-index]").length,
      gloveBtn: !!host.querySelector('.hand-skills [data-skill-index="2"]'),
      noRocketBtn: !/data-skill-index="0"/.test(handHtml),
      hasGloveName: /淫技技师手套/.test(handHtml),
    };
    host.remove();

    // ---- 2 手套点击 + 选牌守门 + 真实结算 ----
    const gi = all.findIndex(s => s.name === "淫技技师手套");
    R.glove = { index: gi, selectOk: window.BattleSystem.selectSkill(app, gi),
      selected: b.selectedSkillCard?.name || null,
      redOk: window.BattleSystem.canSelectHandCost(a, b.selectedSkillCard, red, b, 0),
      blackOk: window.BattleSystem.canSelectHandCost(a, b.selectedSkillCard, black, b, 1) };
    const cost = { name: "红牌2", type: "tactic", suit: "♥" };
    const a2 = mk("a2", "ally", { hand: [cost], battleRelics: ["淫技技师手套"] });
    const e2 = mk("e2", "enemy", { hp: 100, maxHp: 100 });
    const st2 = { battle: mkBattle([a2], [e2]), log: [] };
    window.TenriPakikiSkills.useGlove(st2, a2, e2,
      { name: "淫技技师手套", pakikiGlove: true },
      { selectedHand: () => ({ ok: true, card: cost }) });
    R.glove.targetHp = e2.hp;
    R.glove.usedTurn = a2.usedPakikiGloveTurn;
    R.glove.costGone = !a2.hand.includes(cost);

    // ---- 3 快乐玩具 / 火箭筒 / 战地功勋 ----
    const t = { name: "战术牌", type: "tactic", suit: "♠", text: "原文本" };
    const a3 = mk("a3", "ally", { hand: [t], battleRelics: ["快乐玩具"] });
    const st3 = { battle: mkBattle([a3], [mk("e3", "enemy")]), log: [] };
    window.TenriPakikiSkills.convertHappyToy(st3, a3, t);
    R.toy = { name: t.name, type: t.type, pleasure: !!t.pleasureKill,
      free: !!t.noIntentCost, damageTypes: t.damageTypes || [] };
    window.TenriPakikiSkills.revertHappyToy(t);
    R.toyReverted = { name: t.name, type: t.type, text: t.text,
      clean: !t._pakikiOriginal && !t._pakikiHappyToy };

    const kills = [1, 2, 3].map(() => ({ name: "杀（普攻）", type: "slash" }));
    const a4 = mk("a4", "ally", { hand: kills, battleRelics: ["火龙火箭筒"] });
    const b4 = mkBattle([a4], [mk("e4", "enemy")]);
    const st4 = { battle: b4, log: [] };
    R.rocket = { ret: window.TenriJaminSkills.endTurn(st4, a4),
      locked: b4.locked, skill: b4.counterTrigger?.skill || null };

    const a5 = mk("a5", "ally", { battleRelics: ["战地功勋"] });
    const e5 = mk("e5", "enemy", { hp: 10, maxHp: 200 });
    const st5 = { battle: mkBattle([a5], [e5]), log: [] };
    e5.hp = 0;
    window.TenriJaminSkills.afterDamage(st5, a5, e5,
      { name: "杀（普攻）", type: "slash", virtual: false }, 10);
    R.merit = { attack: a5.stats.attack, magic: a5.stats.magic,
      stacks: a5.jaminMeritStacks };

    // ---- 4 精英技能玩家侧可点性 + 未满 4 点置灰 ----
    const jamin = (window.GameData.enemies.tenri_institute || [])
      .find(x => x.id === "tenri_jamin");
    const pakiki = (window.GameData.enemies.tenri_institute || [])
      .find(x => x.id === "tenri_pakiki");
    const elite = (tpl, charge) => {
      // 331 起【快乐梦境】需手牌凑齐 4 种标准花色才能发动；夹具同步给足 4 花色
      // （保留 1 张实体【杀】供杰明【潜能爆发】判定），否则玩家侧整卡置灰属预期。
      const p = mk("p", "ally", { ref: tpl.id, id: tpl.id, jaminCharge: charge,
        hand: ["♥", "♦", "♠", "♣"].map((suit, i) => ({
          name: i === 3 ? "杀（普攻）" : "牌" + i,
          type: i === 3 ? "slash" : "tactic", suit })), skills: tpl.skills });
      const bb = mkBattle([p], [mk("ee", "enemy")]); app.battle = bb;
      return U.skillsOf(p).filter(s => s.source !== "relic").map(s => ({
        name: s.name, hasCard: !!s.card, usable: U.skillState(p, s, bb).usable,
        reason: U.skillState(p, s, bb).reason }));
    };
    R.elite = { jaminFull: elite(jamin, 4), jaminEmpty: elite(jamin, 0),
      pakiki: elite(pakiki, 0) };

    // ---- 5 头像旁无徽章 / 技能栏勾玉 SVG ----
    const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;");
    R.badge = { svgOnly: typeof window.TenriJaminChargeIcon.badge === "undefined",
      svg: window.TenriJaminChargeIcon.svg(),
      statusNoCharge: !/jamin-charge-skill/.test(
        window.GameUIBattleUnitStatus?.statusIcons?.(
          { ai: "tenri_jamin", jaminCharge: 4, statuses: [],
            skills: [{ name: "离子导弹" }] }, { esc }) || "") };
    const missile = (jamin?.skills || []).find(s => s.name === "离子导弹");
    R.skillBtn = U.skillName(missile, 1, true, false, true, false,
      { reason: "实机" }, null);
    return R;
  });

  check("四饰品技能列表：手套 active+card 可用，其余自动生效",
    out.relics.length === 4
    && out.relics.find(s => s.name === "淫技技师手套").type === "active"
    && out.relics.find(s => s.name === "淫技技师手套").hasCard
    && out.relics.find(s => s.name === "淫技技师手套").usable
    && out.relics.find(s => s.name === "火龙火箭筒").type === "trigger"
    && out.relics.filter(s => s.type === "passive").length === 2,
    JSON.stringify(out.relics));
  check("手牌区真实 DOM：只有 1 个可点技能按钮（手套），火箭筒不误渲染成可点",
    out.handDom.skillButtons === 1 && out.handDom.gloveBtn
    && out.handDom.noRocketBtn && out.handDom.hasGloveName,
    JSON.stringify(out.handDom));
  check("手套点击链路：selectSkill 成功、红牌可选黑牌不可选",
    out.glove.selectOk && out.glove.selected === "淫技技师手套"
    && out.glove.redOk && !out.glove.blackOk);
  check("手套真实结算：红牌离手、造成 52 点魔力快乐伤害、限一次标记写入",
    out.glove.costGone && out.glove.targetHp === 48
    && out.glove.usedTurn === 1,
    `hp=${out.glove.targetHp} used=${out.glove.usedTurn}`);
  check("快乐玩具：战术牌就地转【淫杀】+ pleasure 属性 + 免淫气",
    out.toy.name === "淫杀" && out.toy.type === "slash"
    && out.toy.pleasure && out.toy.free
    && JSON.stringify(out.toy.damageTypes) === '["pleasure"]');
  check("快乐玩具：离手还原原牌名/类型/文本，无转换残留",
    out.toyReverted.name === "战术牌" && out.toyReverted.type === "tactic"
    && out.toyReverted.text === "原文本" && out.toyReverted.clean);
  check("火龙火箭筒：玩家侧结束阶段挂起、locked + 面板已开",
    out.rocket.ret === false && out.rocket.locked === true
    && out.rocket.skill === "火龙火箭筒", JSON.stringify(out.rocket));
  check("战地功勋：实体牌击杀后基础攻/魔各翻倍并记层数",
    out.merit.attack === 80 && out.merit.magic === 104
    && out.merit.stacks === 1, JSON.stringify(out.merit));
  check("杰明三技能玩家侧技能栏都能点（潜能爆发/离子导弹/卫星射线）",
    out.elite.jaminFull.length === 3
    && out.elite.jaminFull.every(s => s.hasCard && s.usable),
    JSON.stringify(out.elite.jaminFull));
  check("离子导弹未满 4 点整卡置灰（技能栏唯一入口守门生效）",
    !out.elite.jaminEmpty.find(s => s.name === "离子导弹").usable
    && out.elite.jaminEmpty.find(s => s.name === "潜能爆发").usable,
    JSON.stringify(out.elite.jaminEmpty));
  check("帕琦琦：快乐梦境玩家侧可点，两个被动自动生效",
    out.elite.pakiki.find(s => s.name === "快乐梦境").usable
    && out.elite.pakiki.filter(s => !s.usable).length === 2);
  check("头像旁不再有勾玉蓄力徽章（模块无 badge、状态徽章无 jamin-charge）",
    out.badge.svgOnly && /^<svg class="jamin-magatama"/.test(out.badge.svg)
    && out.badge.statusNoCharge);
  check("技能栏按钮渲染勾玉 SVG、带 data-skill-index、无 ⚔️",
    /<svg class="jamin-magatama"/.test(out.skillBtn)
    && /class="skill-magatama"/.test(out.skillBtn)
    && /data-skill-index="1"/.test(out.skillBtn)
    && !/⚔️/.test(out.skillBtn));
  check("零 JS 错误", errors.length === 0, errors.join(" | "));

  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`324 玩家饰品 / 技能栏 · 实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name}${r.detail ? " — " + r.detail : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
