// 334 浏览器实机：真实 publish bundle 装配 → 目标线记录判据 → 真实 DOM 画线/收线
// → 指定目标技能 useCard 端到端 → 敌方 AI 技能卡例外 → 【梦穴突袭】虚拟【淫杀】
// （336 起该虚拟牌可闪；本 F1 覆盖无闪命中，有闪抵消场景由 335 实机 F1 覆盖）
// 端到端补线 → 普通实体牌不重复 → 零 JS 错误。
// 对应 QA 目录登记项 test-334-target-line-live.js。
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
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await openGame(page);
  await startRegressionBattle(page);

  // ---- A 真实 bundle 装配 ----
  const asm = await page.evaluate(() => {
    const W = window;
    return {
      record: typeof W.BattleTargetLine?.record === "function",
      fx: typeof W.BattleEffectTargetLine === "function",
      handler: typeof W.BattleEffectHandlers?.targetLine === "function",
      runner: String(W.BattleEffectEventRunner || "").includes("targetLine"),
      handlersThrow: String(W.BattleEffectHandlers || "").includes("targetLine"),
      scriptOrder: (() => {
        const names = [...document.scripts].map(s => s.src || "");
        return names.some(n => n.includes("battle-rules.min.js"))
          && names.some(n => n.includes("battle-presentation.min.js"));
      })(),
    };
  });
  check("A1 真实 bundle：BattleTargetLine / 动画处理器 / handlers 导出 / runner 分发全部装配",
    asm.record && asm.fx && asm.handler && asm.runner, asm);
  check("A2 两个 bundle 都在页面脚本里（battle-rules 记录 / battle-presentation 播放）",
    asm.scriptOrder, asm);

  // ---- B 真实全局 record：判据矩阵 ----
  const matrix = await page.evaluate(() => {
    const T = window.BattleTargetLine;
    const mk = () => {
      const st = { battle: { animQueue: [],
        allies: [{ uid: "a1", hp: 100, side: "ally" }],
        enemies: [{ uid: "e1", hp: 100, side: "enemy" }, { uid: "e2", hp: 100, side: "enemy" }] } };
      return { st, actor: st.battle.allies[0], target: st.battle.enemies[0] };
    };
    const call = (card, tweak) => {
      const { st, actor, target } = mk();
      if (tweak) tweak(st, actor, target, card);
      const ok = T.record(st, actor, target, card);
      const ev = st.battle.animQueue.find(e => e.type === "targetLine");
      return { ok, ev };
    };
    const skill = { name: "卫星射线", _skill: true, skillName: "卫星射线" };
    const virtual = { name: "淫杀", type: "slash", virtual: true, _pakikiRaid: true };
    return {
      skill: call(skill).ok,
      virtual: call(virtual).ok,
      entity: call({ name: "杀（普攻）", type: "slash" }).ok,
      response: call({ name: "闪", type: "response", _skill: true }).ok,
      self: (() => { const { st, actor } = mk();
        return T.record(st, actor, actor, skill); })(),
      aiSkill: call({ ...skill, _playedFlightDone: true, _playedTargetUid: "e1" }).ok,
      flown: call({ ...virtual, _playedFlightDone: true, _playedTargetUid: "e1" }).ok,
      group: (() => { const r = call({ ...skill, allTargets: ["e1", "e2"] });
        return r.ok && r.ev?.targetUids?.join() === "e1,e2"; })(),
      dedup: (() => {
        const { st, actor, target } = mk();
        const first = T.record(st, actor, target, virtual);
        const second = T.record(st, actor, target, virtual);
        return first && !second
          && st.battle.animQueue.filter(e => e.type === "targetLine").length === 1;
      })(),
    };
  });
  check("B1 技能卡 / 虚拟牌记录；普通实体牌 / 响应牌 / 自我目标不记录",
    matrix.skill && matrix.virtual && !matrix.entity && !matrix.response && !matrix.self, matrix);
  check("B2 AI 技能卡（预置 _playedFlightDone）仍补线；已飞过牌的虚拟牌不重复",
    matrix.aiSkill && !matrix.flown, matrix);
  check("B3 群体一次画多条；同一次发动去重幂等",
    matrix.group && matrix.dedup, matrix);

  // ---- C 真实 DOM：画线 → 停留 → 收线 ----
  const dom = await page.evaluate(async () => {
    const st = window.state, b = st.battle;
    const uid = b.allies[0].uid, targetUid = b.enemies[0].uid;
    b.animQueue = []; b.locked = false;
    window.render?.();
    const before = !!document.querySelector(".target-line.show");
    const p = window.BattleEffectHandlers.targetLine(st,
      { type: "targetLine", uid, targetUid, enemyLine: false, holdMs: 220 },
      () => {}, () => true);
    await new Promise(r => setTimeout(r, 60));
    const el = document.querySelector(".target-line");
    const shown = !!el?.classList.contains("show");
    const width = Number.parseFloat(el?.style.width || "0");
    await p;
    const hidden = !document.querySelector(".target-line.show");
    return { before, shown, width, hidden };
  });
  check("C1 真实 DOM：targetLine 事件点亮 .target-line.show 且线宽 > 0，停留后收线",
    !dom.before && dom.shown && dom.width > 0 && dom.hidden, dom);

  // ---- D 玩家指定目标技能：真实 useCard 端到端 ----
  const skillUse = await page.evaluate(() => {
    const st = window.state, b = st.battle;
    const ally = b.allies[0], enemy = b.enemies[0];
    ally.hp = 300; ally.maxHp = 300; ally.intent = 5;
    enemy.hp = 300; enemy.maxHp = 300;
    b.animQueue = []; b.played = []; b.locked = false; b.phase = 4; b.turn = 3;
    const card = { name: "测试指定目标技能", type: "tactic", _skill: true,
      skillName: "测试指定目标技能", noIntentCost: true };
    const ok = window.BattleSystem.useCard(st, ally, enemy, card);
    const ev = b.animQueue.find(e => e.type === "targetLine");
    return { ok, allyUid: ally.uid, enemyUid: enemy.uid,
      ev: ev && { uid: ev.uid, targetUid: ev.targetUid,
        enemyLine: ev.enemyLine, cardName: ev.cardName },
      count: b.animQueue.filter(e => e.type === "targetLine").length };
  });
  check("D1 指定目标技能走真实 useCard 后队列里有 targetLine（uid=发动者 / targetUid=目标 / 仅 1 条）",
    skillUse.ok !== false && !!skillUse.ev
    && skillUse.ev.uid === skillUse.allyUid
    && skillUse.ev.targetUid === skillUse.enemyUid
    && skillUse.ev.enemyLine === false && skillUse.count === 1, skillUse);

  // ---- E 敌方 AI 技能卡：预置飞行标记也补线 ----
  const aiSkill = await page.evaluate(() => {
    const st = window.state, b = st.battle;
    b.animQueue = []; b.locked = false; b.phase = 4; b.turn = 3;
    const enemy = b.enemies[0], ally = b.allies[0];
    enemy.hp = 300; ally.hp = 300;
    const card = { name: "卫星射线", type: "tactic", _skill: true,
      skillName: "卫星射线", _playedFlightDone: true,
      _playedTargetUid: ally.uid, noIntentCost: true };
    const ok = window.BattleSystem.useCard(st, enemy, ally, card);
    const ev = b.animQueue.find(e => e.type === "targetLine");
    return { ok, enemyUid: enemy.uid, allyUid: ally.uid,
      ev: ev && { uid: ev.uid, targetUid: ev.targetUid,
        enemyLine: ev.enemyLine } };
  });
  check("E1 敌方 AI 自动发动技能（_playedFlightDone 已置）仍有目标线且标 enemyLine",
    aiSkill.ok !== false && !!aiSkill.ev
    && aiSkill.ev.uid === aiSkill.enemyUid
    && aiSkill.ev.targetUid === aiSkill.allyUid
    && aiSkill.ev.enemyLine === true, aiSkill);

  // ---- F 【梦穴突袭】虚拟【淫杀】端到端 ----
  const raid = await page.evaluate(() => {
    const st = window.state, b = st.battle;
    const p = b.enemies[0], a = b.allies[0];
    p.ref = "tenri_pakiki"; p.id = "tenri_pakiki"; p.ai = "tenri_pakiki";
    p.name = "影眼组幻梦师帕琦琦"; p.side = "enemy";
    p.hp = 600; p.maxHp = 600;
    p.stats = Object.assign({}, p.stats, { attack: 42, magic: 52, speed: 56 });
    p.skills = [{ name: "快乐梦境", type: "active" },
      { name: "贪食之梦", type: "passive" }, { name: "梦穴突袭", type: "passive" }];
    a.hp = 400; a.maxHp = 400; a.intent = 5; a.statuses = [];
    a.pakikiDream = null; a.pakikiSensitive = 0;
    a.hand = [{ name: "愈魔瓶", type: "consume", noIntentCost: true }];
    a.discard = []; a.consumed = [];
    b.animQueue = []; b.played = []; b.locked = false; b.phase = 4; b.turn = 3;
    const before = a.hp;
    const ok = window.BattleSystem.useCard(st, a, a, a.hand[0]);
    const evs = b.animQueue.filter(e => e.type === "targetLine");
    const hit = evs.find(e => e.uid === p.uid && e.targetUid === a.uid);
    const raidLog = (st.log || []).map(String).some(t => /梦穴突袭触发/.test(t));
    return { ok, before, after: a.hp, raidLog, hit: !!hit,
      count: evs.length, evs: evs.map(e => ({ uid: e.uid, t: e.targetUid })) };
  });
  check("F1 梦穴突袭虚拟【淫杀】：造成伤害且队列里有帕琦琦→玩家的 targetLine",
    raid.raidLog && raid.after < raid.before && raid.hit, raid);
  check("F2 突袭链路只补 1 条目标线（directDamage 与 useCard 两挂点去重生效）",
    raid.count === 1, raid);

  // ---- G 普通实体牌不因新挂点重复画线 ----
  const entity = await page.evaluate(() => {
    const st = window.state, b = st.battle;
    b.animQueue = []; b.locked = false; b.phase = 4; b.turn = 3;
    const a = b.allies[0], e = b.enemies[0];
    a.hp = 300; e.hp = 300; a.intent = 5;
    const ok = window.BattleSystem.useCard(st, a, e,
      { name: "杀（普攻）", type: "slash", noIntentCost: true });
    return { ok, n: b.animQueue.filter(x => x.type === "targetLine").length };
  });
  check("G1 普通实体【杀】不产生 targetLine（飞牌动画负责，不重复）",
    entity.n === 0, entity);

  check("H1 零 pageerror", errors.length === 0, errors.slice(0, 3));
  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`334 发动目标线 浏览器实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name} — ${JSON.stringify(r.detail).slice(0, 500)}`));
  process.exit(failed.length ? 1 : 0);
})().catch(err => { console.error(err); process.exit(1); });
