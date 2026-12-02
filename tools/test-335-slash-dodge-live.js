// 335 浏览器实机：真实 publish bundle → 24 张杀牌（337 新增两张）逐张响应审计 →
// 【淫杀】实体杀牌可闪 / 被闪不挂敏感 → 快乐梦境是直接快乐属性伤害、非杀牌、
// 不进【闪】响应链 → 336 起【梦穴突袭】虚拟【淫杀】同为杀牌可闪，
// 突袭侧 forceAutoResponse 保证同步结算（F 段有闪 / 无闪两场景）。
// 对应 QA 目录登记项 test-335-slash-dodge-live.js。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await startRegressionBattle(page);

  const out = await page.evaluate(() => {
    const W = window, st = W.state, U = W.CardUtils, B = st.battle;
    const lists = [W.GameDataCards?.cardCodex, W.GameDataCards?.baseDeck,
      W.GameDataCards?.eliteCards];
    const byName = new Map();
    lists.flatMap(x => x || []).forEach(c => {
      if (c?.name && !byName.has(c.name)) byName.set(c.name, c);
    });
    const names = [...byName.keys()].filter(n => U.isKillCard(byName.get(n)));
    const reset = () => {
      B.animQueue = []; B.played = []; B.floats = []; B.locked = false;
      B.phase = 4; B.turn = 3; B.manualDodge = null; B.pendingTargetUid = null;
      B.pendingTargetUids = null; B.comboPartnerUid = null; B.thunderHammer = null;
      B.selectedCardIndex = null; B.selectedSkillCard = null;
      st.settings.manualResponse = false;
      st.log = [];
    };
    const units = () => B.allies.concat(B.enemies);
    const prepUnits = (dodgeCount) => {
      units().forEach(u => {
        u.hp = u.maxHp = 1000; u.statuses = []; u.skills = [];
        u.battleRelics = []; u.noResponse = false; u.tempAttack = 0; u.tempMagic = 0;
        u.pakikiDream = null; u.pakikiSensitive = 0; u.pakikiFood = false;
        u.deck = []; u.discard = []; u.consumed = [];
        u.hand = ["♥", "♦", "♥"].slice(0, dodgeCount).map(suit => ({
          name: "闪", type: "response", suit }));
        u.hand.push({ name: "杂牌", type: "tactic", suit: "♠" });
        // 337【大乱杀】需要 1 张单体【杀】+ 1 张【闪】两种不同类型响应；
        // 普通单体杀的 responseRule 不认单体杀牌，补这张不会影响其余 23 张。
        u.hand.push({ name: "杀（普攻）", type: "slash", suit: "♣" });
      });
      const a = B.allies[0];
      a.intent = 9;
    };
    const logs = () => st.log.map(String);
    const dodgedLog = () => logs().some(t => /抵消一次伤害|自动使用闪|自动打出闪/.test(t));

    // ---- B 24 张杀牌逐张端到端 ----
    const cards = [];
    for (const name of names) {
      reset(); prepUnits(3);
      const a = B.allies[0], e = B.enemies[0];
      const tpl = byName.get(name);
      const card = { ...tpl, suit: "♠" };
      delete card._pendingDraw;
      a.hand.unshift(card);
      let threw = null;
      try { W.BattleSystem.useCard(st, a, e, card); }
      catch (err) { threw = String(err.message || err); }
      const hpLoss = 1000 - e.hp;
      cards.push({ name, type: tpl.type, hpLoss, dodged: dodgedLog(), threw,
        locked: B.locked, manual: !!B.manualDodge,
        clashExempt: logs().some(t => /此拼杀不可响应/.test(t)),
        logs: logs().slice(0, 5).map(t => t.slice(0, 120)) });
    }

    // ---- C 实体【淫杀】：目标无闪 → 造成伤害 + 敏感 + 快乐属性 ----
    reset(); prepUnits(0);
    const a = B.allies[0], e = B.enemies[0];
    const pk = { ...byName.get("淫杀"), suit: "♠" };
    delete pk._pendingDraw;
    a.hand.unshift(pk);
    a.stats = Object.assign({}, a.stats, { magic: 40 });
    W.BattleSystem.useCard(st, a, e, pk);
    const hit = { hpLoss: 1000 - e.hp, sensitive: e.pakikiSensitive || 0,
      status: (e.statuses || []).includes("敏感"),
      pleasureLog: logs().some(t => /快乐属性伤害/.test(t)),
      dodgeLog: dodgedLog(),
      floatTypes: B.floats.filter(f => f.kind === "damage")
        .flatMap(f => f.damageTypes || []) };

    // ---- D 实体【淫杀】：目标有闪 → 抵消且不挂敏感 ----
    reset(); prepUnits(3);
    const a2 = B.allies[0], e2 = B.enemies[0];
    const pk2 = { ...byName.get("淫杀"), suit: "♠" };
    delete pk2._pendingDraw;
    a2.hand.unshift(pk2);
    W.BattleSystem.useCard(st, a2, e2, pk2);
    const dodged = { hpLoss: 1000 - e2.hp, sensitive: e2.pakikiSensitive || 0,
      status: (e2.statuses || []).includes("敏感"), dodgeLog: dodgedLog() };

    // ---- E 快乐梦境：载荷判据 + 红判/黑判端到端 ----
    const pcard = W.TenriPakikiCore.pleasureCard("快乐梦境");
    const payload = {
      isKillCard: U.isKillCard(pcard), isEntityCard: U.isEntityCard(pcard),
      isEntityOrVirtual: U.isEntityOrVirtualCard(pcard),
      type: pcard.type, name: pcard.name,
      damageTypes: pcard.damageTypes,
      attr: W.BattleDamageAttributes?.resolve?.(pcard, "快乐梦境", null),
      attackType: W.BattleDamageAttributes?.attackType?.(pcard, "快乐梦境", null),
      hasVirtual: !!pcard.virtual, hasSkill: !!pcard._skill,
    };
    const p = B.enemies[0], v = B.allies[0];
    const setupPakiki = () => {
      p.ref = "tenri_pakiki"; p.id = "tenri_pakiki"; p.ai = "tenri_pakiki";
      p.name = "影眼组幻梦师帕琦琦"; p.side = "enemy";
      p.stats = Object.assign({}, p.stats, { attack: 42, magic: 52, speed: 56 });
      p.skills = [{ name: "快乐梦境", type: "active" },
        { name: "贪食之梦", type: "passive" }, { name: "梦穴突袭", type: "passive" }];
    };
    // 红判：对带「梦」的角色造成快乐属性伤害；目标握 3 张闪也不能抵消
    reset(); prepUnits(3); setupPakiki();
    v.pakikiDream = { sourceUid: p.uid, sourceSide: "enemy", sourceName: p.name };
    v.deck = [{ suit: "♥", name: "判定" }];
    const vBefore = v.hp;
    W.TenriPakikiSkills.prepare(st, v, W.BattleSystem.damage);
    const red = { hpLoss: vBefore - v.hp, hasPleasure: logs().some(t => /快乐属性伤害/.test(t)),
      noDodge: !dodgedLog(), dreamStill: !!v.pakikiDream,
      logs: logs().slice(0, 4).map(t => t.slice(0, 130)) };
    // 黑判：带梦者对帕琦琦造成快乐属性伤害并清梦；帕琦琦握 3 张闪也不能抵消
    reset(); prepUnits(3); setupPakiki();
    v.pakikiDream = { sourceUid: p.uid, sourceSide: "enemy", sourceName: p.name };
    v.deck = [{ suit: "♠", name: "判定" }];
    const pBefore = p.hp;
    W.TenriPakikiSkills.prepare(st, v, W.BattleSystem.damage);
    const black = { hpLoss: pBefore - p.hp, hasPleasure: logs().some(t => /快乐属性伤害/.test(t)),
      noDodge: !dodgedLog(), dreamCleared: !v.pakikiDream,
      logs: logs().slice(0, 4).map(t => t.slice(0, 130)) };

    // ---- F 梦穴突袭虚拟【淫杀】：336 起同为【杀】牌，可被【闪】抵消 ----
    // 有闪：自动抵消 → 不造成伤害 → 消耗牌照常结算、不无效化。
    // 无闪：直接命中 → 造成伤害 → 消耗牌无效化并进消耗堆。
    // forceAutoResponse 保证两者当次调用内同步结算，不弹手动响应挂起。
    const raidRun = dodgeCount => {
      reset(); prepUnits(dodgeCount); setupPakiki();
      const actor = B.allies[0];
      const consume = { name: "愈魔瓶", type: "consume", noIntentCost: true };
      actor.hand.unshift(consume);
      const hpBefore = actor.hp;
      W.BattleSystem.useCard(st, actor, actor, consume);
      const lines = B.animQueue.filter(x => x.type === "targetLine");
      return { hpLoss: hpBefore - actor.hp,
        raidLog: logs().some(t => /梦穴突袭触发/.test(t)),
        voidLog: logs().some(t => /不再结算效果/.test(t)),
        normalLog: logs().some(t => /照常结算/.test(t)),
        dodge: dodgedLog(), manual: !!B.manualDodge, locked: B.locked,
        lineHit: lines.some(x => x.uid === p.uid && x.targetUid === actor.uid),
        lineCount: lines.length,
        logs: logs().slice(0, 8).map(t => t.slice(0, 130)) };
    };
    const raidDodge = raidRun(3);
    const raidHit = raidRun(0);
    const raid = { dodge: raidDodge, hit: raidHit };

    return { count: names.length, cards, hit, dodged, payload, red, black, raid };
  });

  // ---- 断言 ----
  check("A1 真实 bundle：24 张杀牌清单完整（CardUtils.isKillCard 口径）",
    out.count === 24, out.count);
  const exemptions = new Set(["拼杀"]);  // 牌面「【杀】牌数多于目标时不可响应」
  const bad = out.cards.filter(c => c.threw || c.locked || c.manual
    || (exemptions.has(c.name) ? !c.clashExempt || c.hpLoss <= 0
      : (c.hpLoss !== 0 || !c.dodged)));
  check("A2 24 张杀牌逐张：除【拼杀】外均可被响应抵消（大乱杀需 1 杀+1 闪）",
    bad.length === 0, bad.map(c => ({ name: c.name, hpLoss: c.hpLoss,
      dodged: c.dodged, clashExempt: c.clashExempt, threw: c.threw,
      logs: c.logs })));
  const pk = out.cards.find(c => c.name === "淫杀");
  check("A3 【淫杀】作为杀牌不再绕过【闪】：目标握 3 张闪时 hpLoss=0 且写抵消日志",
    !!pk && pk.hpLoss === 0 && pk.dodged, pk);
  check("C1 实体【淫杀】无闪目标：造成伤害、挂「敏感」2 回合、日志与飘字均为快乐属性",
    out.hit.hpLoss > 0 && out.hit.sensitive === 2 && out.hit.status
    && out.hit.pleasureLog && !out.hit.dodgeLog
    && out.hit.floatTypes.includes("pleasure"),
    out.hit);
  check("D1 【淫杀】被【闪】抵消时不挂「敏感」（此前同步挂标记）",
    out.dodged.hpLoss === 0 && out.dodged.dodgeLog
    && out.dodged.sensitive === 0 && !out.dodged.status, out.dodged);
  check("E1 快乐梦境载荷：type=skill / 非杀牌 / 非实体或虚拟牌 / 快乐属性 / 魔法攻击",
    out.payload.type === "skill" && out.payload.isKillCard === false
    && out.payload.isEntityCard === false && out.payload.isEntityOrVirtual === false
    && out.payload.damageTypes.join() === "pleasure"
    && out.payload.attr.join() === "pleasure"
    && out.payload.attackType === "magic"
    && !out.payload.hasVirtual && !out.payload.hasSkill, out.payload);
  check("E2 快乐梦境红判：直接造成快乐属性伤害，目标握 3 张闪也不能抵消",
    out.red.hpLoss > 0 && out.red.hasPleasure && out.red.noDodge
    && out.red.dreamStill, out.red);
  check("E3 快乐梦境黑判：直接造成快乐属性伤害并清「梦」，帕琦琦握闪也不能抵消",
    out.black.hpLoss > 0 && out.black.hasPleasure && out.black.noDodge
    && out.black.dreamCleared, out.black);
  check("F1 336：突袭虚拟【淫杀】有闪时自动抵消、不掉血、消耗牌照常结算且不无效化",
    out.raid.dodge.raidLog && out.raid.dodge.hpLoss === 0
    && out.raid.dodge.dodge && out.raid.dodge.normalLog
    && !out.raid.dodge.voidLog && !out.raid.dodge.manual
    && !out.raid.dodge.locked, out.raid.dodge);
  check("F2 336：突袭虚拟【淫杀】无闪时命中、造成伤害并使消耗牌无效化",
    out.raid.hit.raidLog && out.raid.hit.hpLoss > 0
    && out.raid.hit.voidLog && !out.raid.hit.dodge, out.raid.hit);
  check("F3 突袭两种结果都只补 1 条帕琦琦→玩家目标线（334 未退化）",
    out.raid.dodge.lineHit && out.raid.dodge.lineCount === 1
    && out.raid.hit.lineHit && out.raid.hit.lineCount === 1, out.raid);
  check("G1 零 pageerror", errors.length === 0, errors.slice(0, 3));

  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`335 杀牌闪抵消 / 快乐梦境非杀牌 浏览器实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name} — ${JSON.stringify(r.detail).slice(0, 900)}`));
  process.exit(failed.length ? 1 : 0);
})().catch(err => { console.error(err); process.exit(1); });
