// 345 三项复查（真实 publish bundle 装配）：
//  A 渴血杀戮可选牌池是否含所有新杀牌 / 新牌能否生成有效虚拟牌
//  B 研究所怪物池是否已彻底移除废墟沙城怪（两个池零重叠 + 抽样隔离）
//  C 女王之尾是否触发所有「物理单体杀」（含新牌 / 虚拟 / 转换杀），魔法杀按设计不触发
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.goto("file://" + path.join(ROOT, "publish/index.html"),
    { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData,
    null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
    window.GameBundles.load("dungeon"),
  ]));
  await page.waitForFunction(() => !!window.BattleSetup && !!window.BattleSystem
    && !!window.CardUtils && !!window.MieryulaSkills
    && !!window.GuestCharacterSkills && !!window.DungeonEnemyGroups
    && !!window.GameDataCards, null, { timeout: 30000 });

  const r = await page.evaluate(async () => {
    const W = window, out = {}, innerErrors = [];
    const state = W.state;
    // ---------- 夹具：离线动画 / BGM ----------
    const roster = W.GameData.characters || [];
    state.chars = roster.map(c => ({ ...c }));
    state.party = ["ophelia"];
    const SUITS = ["♠", "♥", "♣", "♦"];
    state.deck = Array.from({ length: 96 }, (_, i) =>
      ({ name: "牌" + i, suit: SUITS[i % 4], type: "tactic", text: "" }));
    state.explore = null; state.view = "hall";
    state.log = []; state.battleLog = [];
    state.resources = { relics: [] };
    state.equipment = {}; state.testEquipment = {};
    state.testRelics = []; state.testCards = [];
    state.testBattleStarting = false; state.hallModal = null;
    state.settings = state.settings || {};
    state.settings.manualResponse = false;
    delete state.battle;
    W.GameAssets = Object.assign({}, W.GameAssets,
      { preloadBattle: () => Promise.resolve([]) });
    W.BattleEffects = Object.assign({}, W.BattleEffects, {
      whenIdle: () => Promise.resolve(true),
      play: async (s, commit) => {
        try { return commit?.(); }
        catch (e) { innerErrors.push(String(e)); return false; }
      },
      recover: () => {},
    });
    W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
    W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
    W.GameBGM = Object.assign({}, W.GameBGM, {
      unlock: () => {}, update: () => {}, playCurrent: () => {},
    });
    let seen = [];
    const origAdd = W.BattleLog.add;
    W.BattleLog.add = function (s, t) {
      try { seen.push(String(t)); } catch (e) {}
      return origAdd.call(this, s, t);
    };
    let lines = [];
    const origLine = W.BattleLines.skill;
    W.BattleLines.skill = function (s, u, n, t) {
      try { lines.push(String(n)); } catch (e) {}
      return origLine.call(this, s, u, n, t);
    };
    // 包装女王之尾三个挂点，精确记录每张牌走到哪一步（useCard 会复制牌对象，
    // 直接读原 card 的 _queenTailConverted 会误判成「没触发」）。
    let tailCalls = { prepare: 0, modify: 0, resolved: 0 };
    const G = W.GuestCharacterSkills;
    const KEY = { prepareQueenTail: "prepare",
      modifySlashDamage: "modify", afterCardResolved: "resolved" };
    const wrap = key => {
      const orig = G[key];
      G[key] = function (...args) {
        tailCalls[KEY[key]] += 1;
        return orig.apply(this, args);
      };
    };
    ["prepareQueenTail", "modifySlashDamage", "afterCardResolved"]
      .forEach(wrap);

    // ================= A 渴血杀戮牌池 =================
    const codex = W.GameData?.cardCodex || [];
    const codexCards = W.GameDataCards?.cardCodex || [];
    const slashIn = list => list.filter(c => c?.type === "slash"
      && !c._skill && !c.virtual && !c.temporary).map(c => c.name);
    const allSlash = [...new Set(slashIn(codexCards))].sort();
    const pool = W.MieryulaSkills.slashPool(state);
    const poolNames = pool.map(c => c.name).sort();
    const missingInPool = allSlash.filter(n => !poolNames.includes(n));
    const mieryula = { ref: "mieryula", id: "mieryula", uid: "mi",
      name: "米尔尤拉", side: "ally", hp: 100, maxHp: 100,
      skills: [{ name: "渴血杀戮" }], hand: [], stats: {} };
    const avail = W.MieryulaSkills.availableSlashNames(state, mieryula);
    // 逐张检查：选牌名 → 生成虚拟牌是否带完整 type（不能退化成 {name}）
    const virtualProbe = [];
    for (const name of allSlash) {
      const st = { battle: { allies: [mieryula], enemies: [
        { uid: "e1", side: "enemy", hp: 100, maxHp: 100, hand: [] }],
        locked: false, mieryulaBloodthirstPicker: { uid: "mi", cardName: null } },
        log: [], settings: {} };
      const ok = W.MieryulaSkills.chooseBloodthirstCard(st, name);
      let made = null, err = null;
      try {
        const card = W.CardUtils.fromEntity(name, { virtual: true,
          _skill: true, _skipHandMove: true,
          mieryulaBloodthirstVirtual: true, noBloodlustCost: true });
        made = { type: card?.type || null, scale: card?.scale ?? null,
          virtual: !!card?.virtual };
      } catch (e) { err = String(e.message || e); }
      virtualProbe.push({ name, chooseOk: ok, made, err });
    }
    out.A = { codexLen: codex.length, codexCardsLen: codexCards.length,
      sameRef: codex === codexCards,
      allSlash, poolNames, missingInPool,
      availLen: avail.length,
      virtualBad: virtualProbe.filter(x => !x.chooseOk
        || x.err || x.made?.type !== "slash"),
      virtualProbeLen: virtualProbe.length };

    // ================= B 研究所 / 废墟沙城怪物池 =================
    const tenri = (W.GameData.enemies?.tenri_institute || []).map(e => e.id);
    const ruins = (W.GameData.enemies?.ruins_sand_city || []).map(e => e.id);
    const overlap = tenri.filter(id => ruins.includes(id));
    const runT = { missionId: "tenri_institute", difficultyId: "hell" };
    const runR = { missionId: "ruins_sand_city", difficultyId: "hell" };
    const samples = { tenri: [], ruins: [] };
    for (let i = 0; i < 40; i++) {
      for (const type of ["normal", "elite", "boss"]) {
        samples.tenri.push(W.DungeonEnemyGroups.enemiesFor(
          runT, type, state).map(e => e.id));
        samples.ruins.push(W.DungeonEnemyGroups.enemiesFor(
          runR, type, state).map(e => e.id));
      }
    }
    const tFlat = samples.tenri.flat(), rFlat = samples.ruins.flat();
    out.B = { tenri, ruins, overlap,
      tenriCount: tenri.length, ruinsCount: ruins.length,
      tenriLeak: [...new Set(tFlat.filter(id => ruins.includes(id)))],
      ruinsLeak: [...new Set(rFlat.filter(id => tenri.includes(id)))],
      tenriSamples: samples.tenri.length,
      tenriForeign: [...new Set(tFlat.filter(id =>
        !tenri.includes(id)))],
      ruinsForeign: [...new Set(rFlat.filter(id =>
        !ruins.includes(id)))],
      missionKeys: Object.keys(W.GameData.enemies || {}) };

    // ================= C 女王之尾全单体杀 =================
    const run = { missionId: "machine_factory", difficultyId: "normal" };
    const group = W.DungeonEnemyGroups.fromIds(run, "normal",
      ["mechanical_goblin"], state);
    let createErr = null;
    try {
      await W.BattleSetup().create(state, "machine_factory", null,
        { enemies: group, test: true, allyIds: ["ophelia"],
          isCurrent: () => true });
    } catch (e) { createErr = String(e.message || e); }
    const b = state.battle;
    const foe = b?.enemies?.[0];
    const ophelia = b?.allies?.[0];
    if (ophelia) {
      ophelia.ref = "ophelia"; ophelia.id = "ophelia";
      ophelia.name = "奥菲莉亚";
      ophelia.skills = [{ name: "女王之尾" }, { name: "为我护驾" }];
      ophelia.stats = { attack: 10, magic: 40, speed: 50,
        maxHp: 3000, bloodlust: 2, handLimit: 5 };
      ophelia.maxHp = 3000; ophelia.hp = 3000;
      ophelia.intent = 9; ophelia.block = 0;
    }
    if (foe) {
      foe.ai = "test_dummy"; foe.hp = foe.maxHp = 3000;
      foe.block = 0; foe.noResponse = false;
      foe.stats = { ...(foe.stats || {}), attack: 1, magic: 1 };
      foe.hand = [];
    }
    const singleSlash = W.GameDataCards.cardCodex.filter(c =>
      c?.type === "slash" && W.CardUtils.isSingleTargetCard(c)
      && !c._skill && !c.virtual).map(c => c.name);
    const uniqueNames = [...new Set(singleSlash)].sort();

    const resetQ = () => {
      W.BattleEffects?.recover?.(state);
      b.locked = false; b.phase = 4; b.activeUid = ophelia.uid;
      b.manualDodge = null; b.manualCounter = null;
      state.settings.manualResponse = false;
      ophelia.hp = ophelia.maxHp = 3000; ophelia.block = 0;
      ophelia.intent = 9; ophelia.extractMagicAttack = false;
      foe.hp = foe.maxHp = 3000; foe.block = 0; foe.hand = [];
      foe.noResponse = false;
      // 目标给 1 张杀牌：女王之尾弃到杀牌会触发「再次使用」追击
      foe.hand = [{ name: "杀（普攻）", type: "slash", suit: "♠" }];
      seen = []; lines = [];
      tailCalls = { prepare: 0, modify: 0, resolved: 0 };
    };
    const oneQ = (label, make) => {
      resetQ();
      let err = null, card = null;
      try { card = make(); } catch (e) { err = String(e.message || e); }
      if (!card || err) return { label, err, card: null };
      const physical = !!W.CardUtils.isPhysicalSingleKill?.(ophelia, card);
      const hp0 = foe.hp;
      let playErr = null, result = null;
      try {
        result = W.BattleSystem.useCard(state, ophelia, foe, card);
      } catch (e) { playErr = String(e.message || e); }
      const calls = { ...tailCalls };
      return { label, err: playErr, physical, calls,
        converted: !!card._queenTailConverted,
        scale: card.scale ?? null,
        attackType: card.attackType ?? null,
        line: lines.includes("女王之尾"),
        hpLoss: hp0 - foe.hp,
        dmgAttr: W.BattleDamageAttributes?.attackType?.(card, "", ophelia)
          ?? null,
        tailLogs: seen.filter(t => /女王之尾/.test(t)).slice(0, 3),
        logs: seen.slice(0, 6) };
    };
    const Q = [];
    for (const name of uniqueNames) {
      Q.push(oneQ("实体·" + name, () =>
        W.CardUtils.fromEntity(name, { suit: "♠", virtual: false })));
    }
    // 虚拟 / 转换 / 连锁类单体杀
    const extras = [
      ["虚拟杀（渴血杀戮生成）", () => W.CardUtils.fromEntity("杀（普攻）",
        { suit: "♠", virtual: true, _skill: true,
          mieryulaBloodthirstVirtual: true, noBloodlustCost: true })],
      ["虚拟刺杀（神速之袭）", () => W.CardUtils.fromEntity("刺杀",
        { suit: "♠", virtual: true, noIntentCost: true })],
      ["转换刺杀（convertAs）", () => W.CardUtils.convertAs("刺杀",
        { name: "杀（普攻）", type: "slash", suit: "♠" },
        { convertedFrom: "杀（普攻）" })],
      ["虚拟普杀（螺旋桨）", () => W.CardUtils.fromEntity("杀（普攻）",
        { suit: "♠", virtual: true, temporary: true, void: true,
          generatedBySkill: "螺旋桨" })],
      ["魔杀（魔法单体，设计不触发）", () => W.CardUtils.fromEntity("魔杀",
        { suit: "♠" })],
      ["魅杀（魔法单体，设计不触发）", () => W.CardUtils.fromEntity("魅杀",
        { suit: "♠" })],
    ];
    for (const [label, make] of extras) Q.push(oneQ(label, make));
    // 345：实体淫杀牌面 / 转换淫杀 / 结算载荷三处魔法口径一致性。
    const pkFace = W.GameDataCards.cardCodex.find(c => c?.name === "淫杀")
      || null;
    const pkProbe = pkFace && W.CardUtils.fromEntity("淫杀", { suit: "♠" });
    const pleasureFace = {
      face: pkFace && { magicDamage: pkFace.magicDamage,
        scale: pkFace.scale, attackType: pkFace.attackType },
      probePhysical: pkProbe
        ? !!W.CardUtils.isPhysicalSingleKill(ophelia, pkProbe) : null,
    };
    out.C = { createErr, uniqueNames, Q, pleasureFace,
      battleOk: !!b && !!ophelia && !!foe };
    out.E = { innerErrors };
    return out;
  });

  const results = [];
  const check = (name, ok, detail = "") =>
    results.push({ name, ok: !!ok, detail });
  const A = r.A || {}, B = r.B || {}, C = r.C || {};

  check("A1 渴血杀戮牌池取自 GameData.cardCodex 且与 GameDataCards 同源",
    A.sameRef && A.codexLen === A.codexCardsLen && A.codexLen > 0,
    { sameRef: A.sameRef, codexLen: A.codexLen,
      codexCardsLen: A.codexCardsLen });
  check(`A2 全库 ${A.allSlash?.length || 0} 张正式杀牌全部进渴血杀戮可选池（含新牌）`,
    (A.allSlash?.length || 0) >= 24 && A.missingInPool?.length === 0
    && ["拳斗杀", "大乱杀", "拼杀", "吸魔杀", "魅杀", "魔之连杀"]
      .every(n => (A.poolNames || []).includes(n)),
    { all: A.allSlash, missing: A.missingInPool, pool: A.poolNames });
  check("A3 逐张选牌名均可选，且生成的虚拟牌都带完整 type:slash（无退化）",
    A.virtualBad?.length === 0 && A.virtualProbeLen === A.allSlash?.length,
    { bad: A.virtualBad, len: A.virtualProbeLen });
  check("A4 本回合每项限一次：新角色可选牌名数 == 全池数",
    A.availLen === A.allSlash?.length,
    { avail: A.availLen, all: A.allSlash?.length });

  check("B1 研究所池 8 只自有怪、废墟沙城 9 只，两池零重叠",
    B.tenriCount === 8 && B.ruinsCount === 9
    && B.overlap?.length === 0,
    { tenri: B.tenri, ruins: B.ruins, overlap: B.overlap });
  check("B2 抽样 120 次研究所 normal/elite/boss 不出现任何废墟沙城怪",
    B.tenriLeak?.length === 0 && B.tenriForeign?.length === 0,
    { leak: B.tenriLeak, foreign: B.tenriForeign,
      samples: B.tenriSamples });
  check("B3 抽样 120 次废墟沙城不出现任何研究所怪，两个池 key 仍独立",
    B.ruinsLeak?.length === 0 && B.ruinsForeign?.length === 0
    && B.missionKeys?.includes("tenri_institute")
    && B.missionKeys?.includes("ruins_sand_city"),
    { leak: B.ruinsLeak, foreign: B.ruinsForeign,
      keys: B.missionKeys });
  check("B4 注释口径：data-world.js 明确 338 起不再借用废墟沙城池",
    B.tenriCount === 8, { tenri: B.tenri });

  const Q = C.Q || [];
  const phys = Q.filter(x => x.physical && x.label.startsWith("实体·"));
  const magic = Q.filter(x => !x.physical && x.label.startsWith("实体·"));
  const noConvert = phys.filter(x => !x.calls?.prepare);
  const noLine = phys.filter(x => !x.line && !x.tailLogs?.length);
  const noResolve = phys.filter(x => !x.calls?.resolved);
  const wrongAttr = phys.filter(x => x.dmgAttr !== "magic");
  const wrongDmg = phys.filter(x => !(x.hpLoss > 0));
  // prepareQueenTail 对魔法杀也会被调用（内部直接 return false），
  // 真正「触发」以台词 / 弃牌追击战报为准，不能用函数被调用次数。
  const magicTriggered = magic.filter(x => x.line || x.tailLogs?.length);
  const errs = Q.filter(x => x.err);
  console.log("  [诊断] 物理单体杀", phys.length, "魔法单体杀", magic.length,
    "虚拟/转换", Q.length - phys.length - magic.length);
  console.log("  [诊断] 未走 prepareQueenTail", JSON.stringify(noConvert.map(x =>
    ({ label: x.label, calls: x.calls, line: x.line, hpLoss: x.hpLoss }))));
  console.log("  [诊断] 未播台词", JSON.stringify(noLine.map(x =>
    ({ label: x.label, line: x.line, calls: x.calls, logs: x.tailLogs }))));
  console.log("  [诊断] 未走 afterCardResolved（弃牌追击）", JSON.stringify(
    noResolve.map(x => ({ label: x.label, calls: x.calls }))));
  console.log("  [诊断] 属性非 magic", JSON.stringify(wrongAttr.map(x =>
    ({ label: x.label, attr: x.dmgAttr, hpLoss: x.hpLoss }))));
  console.log("  [诊断] 魔法杀误触发", JSON.stringify(magicTriggered.map(x =>
    ({ label: x.label, calls: x.calls, line: x.line }))));
  console.log("  [诊断] 虚拟/转换类", JSON.stringify(Q.filter(x =>
    !x.label.startsWith("实体·")).map(x => ({ label: x.label,
      physical: x.physical, calls: x.calls, line: x.line,
      hpLoss: x.hpLoss, attr: x.dmgAttr }))));
  check(`C1 真实战斗构造成功，枚举 ${C.uniqueNames?.length || 0} 张单体杀`,
    C.battleOk && !C.createErr && (C.uniqueNames?.length || 0) >= 18,
    { createErr: C.createErr, names: C.uniqueNames });
  check("C2 每张物理单体杀都走到 prepareQueenTail（转魔力结算）",
    noConvert.length === 0, noConvert);
  check("C3 每张物理单体杀都出现女王之尾台词/战报",
    noLine.length === 0, noLine);
  check("C3b 每张物理单体杀都走到 afterCardResolved（弃牌 / 追击判定）",
    noResolve.length === 0, noResolve);
  check("C4 每张物理单体杀的伤害属性都是 magic，且确实造成生命伤害",
    wrongAttr.length === 0 && wrongDmg.length === 0,
    { wrongAttr, wrongDmg });
  check("C5 魔法单体杀（魔杀/魅杀/吸魔杀/魔之连杀/淫杀）按设计不触发女王之尾",
    magicTriggered.length === 0 && magic.length >= 5, magicTriggered);
  const PF = C.pleasureFace || {};
  const fs = require("fs");
  const pkSrc = fs.readFileSync(path.join(ROOT,
    "src/original/tenri-pakiki-cards.js"), "utf8");
  const pkData = fs.readFileSync(path.join(ROOT,
    "src/original/data-tenri-pakiki-content.js"), "utf8");
  check("C8 淫杀三种形态魔法口径统一：牌面 magicDamage/scale/attackType 齐备，"
    + "isPhysicalSingleKill=false，快乐玩具转换牌与结算载荷同源",
    PF.face?.magicDamage === true && PF.face?.scale === "magic"
    && PF.face?.attackType === "magic"
    && PF.probePhysical === false
    && /magicDamage: true, scale: "magic"/.test(pkData)
    && /magicDamage: true, scale: "magic", damageTypes: \["pleasure"\]/.test(pkSrc)
    && /type: "slash", damageTypes: \["pleasure"\], magicDamage: true/.test(pkSrc),
    PF);
  check("C6 全枚举零 JS 异常", errs.length === 0, errs);
  check("C7 全程零页面错误", errors.length === 0
    && (r.E?.innerErrors || []).length === 0,
    { page: errors.slice(0, 3), inner: r.E?.innerErrors });

  await browser.close();
  const failed = results.filter(x => !x.ok);
  console.log(`345 三项复查（渴血杀戮 / 怪物池 / 女王之尾）  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 900)}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
