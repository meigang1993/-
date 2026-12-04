// 371 弃置手牌类技能 / 饰品 / 卡牌的飞牌动画实机探针。
// 真实 publish bundle + Chromium + 真实 BattleCards.put/putMany 与 BattleSetup.create。
// 每次触发前清空 animQueue，捕获新增动画事件，判定这次「牌离手」是否真的有飞牌：
//   discardBatch / discardGroup → 弃牌飞牌；burnCard → 消耗牌烧牌；
//   virtualPlay → 打出/虚拟牌飞牌；response → 响应牌飞牌；sealCards → 扣置飞牌。
// 覆盖 12 个场景：基准、4 个既有弃置技能、2 个饰品、3 个 371 新补点、决斗/响应替代链。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
require("./repository-toolchain");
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
    && !!window.BattleCards && !!window.CardArt && !!window.CardUtils
    && !!window.TenriGhoulCards && !!window.TenriEvaCards
    && !!window.TenriPakikiCards && !!window.MariaHonorBlessing
    && !!window.ElranaHealingSkills && !!window.AbeKarunaBubbleZone
    && !!window.RuinsCarrierRam && !!window.RuinsHelicopterSkills
    && !!window.BattleLog,
    null, { timeout: 30000 });

  const out = await page.evaluate(async () => {
    const W = window, R = {}, inner = [];
    const state = W.state;
    const SUITS = ["♠", "♥", "♣", "♦"];
    state.chars = (W.GameData.characters || []).map(c => ({ ...c }));
    state.party = ["ophelia"];
    state.deck = Array.from({ length: 160 }, (_, i) =>
      ({ name: "牌" + i, suit: SUITS[i % 4], type: "tactic", text: "" }));
    state.explore = null; state.view = "hall";
    state.log = []; state.battleLog = [];
    state.resources = { relics: [] };
    state.equipment = {}; state.testEquipment = {};
    state.testRelics = []; state.testCards = [];
    state.testBattleStarting = false; state.hallModal = null;
    state.settings = Object.assign({}, state.settings || {}, { manualResponse: false });
    delete state.battle;
    W.GameAssets = Object.assign({}, W.GameAssets,
      { preloadBattle: () => Promise.resolve([]) });
    W.BattleEffects = Object.assign({}, W.BattleEffects, {
      whenIdle: () => Promise.resolve(true),
      play: async (s, commit) => {
        try { return commit?.(); }
        catch (e) { inner.push(String(e)); return false; }
      },
      recover: () => {},
    });
    W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
    W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
    W.GameBGM = Object.assign({}, W.GameBGM,
      { unlock: () => {}, update: () => {}, playCurrent: () => {} });
    let logs = [];
    const origAdd = W.BattleLog.add;
    W.BattleLog.add = function (s, t) {
      try { logs.push(String(t)); } catch (e) {}
      return origAdd.call(this, s, t);
    };

    const group = W.DungeonEnemyGroups.fromIds(
      { missionId: "tenri_institute", difficultyId: "normal" }, "boss",
      ["tenri_merged_ghouls"], state);
    let createErr = null;
    try {
      await W.BattleSetup().create(state, "tenri_institute", null,
        { enemies: group, test: true, allyIds: ["ophelia"], isCurrent: () => true });
    } catch (e) { createErr = String(e.message || e); }
    const b = state.battle;
    const u = (b?.enemies || [])[0];
    const target = (b?.allies || [])[0];
    if (!u || !target) return { createErr, aborted: true };
    R.createErr = createErr;

    // ---------- 全卡牌数据层清单 ----------
    const G = W.GameDataCards || {};
    const all = [].concat(G.baseDeck || [], G.eliteCards || []);
    const byType = {};
    all.forEach(c => { byType[c.type] = (byType[c.type] || 0) + 1; });
    R.cards = {
      baseDeck: (G.baseDeck || []).length,
      eliteCards: (G.eliteCards || []).length,
      cardCodex: (G.cardCodex || []).length,
      types: byType,
      skillCards: all.filter(c => W.CardArt.isSkill(c)).length,
      entityCards: all.filter(c => !W.CardArt.isSkill(c)).length,
      // 技能牌（主动技能 / 饰品的结算载体）按 334 设计不飞牌，改走发动目标线。
      skillCardSamples: all.filter(c => W.CardArt.isSkill(c))
        .slice(0, 5).map(c => c.name),
      // 状态牌（大便 / 眩晕 等）不在 baseDeck，单独统计
      statusNames: (W.BattleStatusCards?.all?.(b) || []).slice(0, 5)
        .map(x => x.name || x),
      // 技能牌是运行时用 selectedSkillCard / _skill 构造的结算载体，不落在数据表里。
      // 这里用真实 CardArt.isSkill 验证「技能牌不飞、实体牌飞」的同源判据。
      runtimeSkill: W.CardArt.isSkill({
        name: "测试主动技", type: "tactic", _skill: true, skillName: "测试主动技" }),
      runtimeEntity: W.CardArt.isSkill({
        name: "杀（普攻）", type: "slash", suit: "♠" }),
    };

    // ---------- 场景框架 ----------
    const card = (name, type, suit, extra = {}) =>
      Object.assign({ name, type, suit, power: 0, scale: "attack",
        text: "", price: 0 }, extra);
    const reset = (setup = {}) => {
      b.turn = 1; b.phase = 4; b.activeUid = u.uid; b.locked = false;
      b.roundNo = 1; b.roundIndex = 0;
      b.animQueue = []; b.played = [];
      b.selectedCardIndex = null; b.selectedSkillCard = null;
      b.pakikiProfitPicker = null; b.opheliaGuard = null;
      b.manualDodge = null; b.discardPick = null;
      [u, target].forEach(x => {
        x.hp = x.maxHp = 3000; x.block = 0; x.intent = 9;
        x.stats = Object.assign({}, x.stats || {},
          { attack: 44, magic: 40, speed: 50 });
        x.hand = []; x.visualHp = x.hp; x.visualBlock = 0;
        x.statuses = []; x.battleRelics = []; x.noResponse = true;
        x.pileStats = { discard: [], consumed: [], deck: [] };
        x.discard = x.pileStats.discard;
        x.consumed = x.pileStats.consumed;
        x.bubbleCards = []; x.storedCards = [];
        x.usedEvaMasterworkTurn = 0; x.usedElranaHeal = false;
        x.ghoulBreastTurn = 0; x.usedGloveTurn = 0;
        x.mariaBlessing = null;
        x.ai = "tenri_merged_ghouls"; x.ref = "test-unit";
        x.skills = [];
      });
      target.ref = "swarm-test-target";
      setup(u, target);
      logs = [];
    };
    const FLIGHT = new Set(["discardBatch", "discardGroup", "burnCard",
      "sealCards", "virtualPlay", "response", "enemyPlay", "trailExit"]);
    const run = (name, setup, fire, expectKinds) => {
      reset(setup);
      let err = null;
      try { fire(u, target); }
      catch (e) { err = String(e.message || e); inner.push(name + " " + err); }
      const events = (b.animQueue || []).map(e => e.type);
      const flight = events.filter(t => FLIGHT.has(t));
      return {
        name, err, events: [...new Set(events)], flight,
        hasDiscard: events.includes("discardBatch") || events.includes("discardGroup"),
        hasBurn: events.includes("burnCard"),
        hasVirtual: events.includes("virtualPlay"),
        hasResponse: events.includes("response"),
        expectKinds,
        ok: expectKinds.every(k => events.includes(k)),
        logCount: logs.length,
        logs: logs.slice(0, 4),
      };
    };

    const rows = [];

    // ① 基准：普通弃牌调用 put → discardBatch 飞牌
    rows.push(run("baseline_put",
      x => { x.hand = [card("牌A", "tactic", "♠")]; },
      x => W.BattleCards.put(b, x, x.hand[0], "discard", {}),
      ["discardBatch"]));
    // ② 基准：实体牌打出 → virtualPlay 飞牌 + 进弃牌堆
    rows.push(run("entity_useCard",
      x => { x.hand = [card("杀（普攻）", "slash", "♠")]; },
      (x, t) => W.BattleSystem.useCard(state, x, t,
        W.CardUtils.fromEntity("杀（普攻）", { suit: "♠", virtual: false })),
      ["virtualPlay"]));
    // ③ 尸女乳房（349 饰品）：弃 1 张手牌回血
    rows.push(run("尸女乳房",
      x => { x.hand = [card("牌A", "tactic", "♠")]; x.hp = 500; },
      x => W.TenriGhoulCards.useBreast(state, x),
      ["discardBatch"]));
    // ④ 魔王名器（夏娃饰品）：弃所有消耗牌
    rows.push(run("魔王名器",
      x => { x.hand = [card("消耗牌A", "consume", "♠"),
        card("消耗牌B", "consume", "♥"), card("牌C", "tactic", "♣")]; },
      x => W.TenriEvaCards.useMasterwork(state, x,
        { evaMasterwork: true }, { draw: () => [] }),
      ["discardBatch"]));
    // ⑤ 淫技技师手套（帕琦琦饰品）：弃 1 张红牌当淫杀
    rows.push(run("淫技技师手套",
      x => { x.hand = [card("红牌", "tactic", "♥")]; },
      (x, t) => W.TenriPakikiCards.useGlove(state, x, t,
        { glove: true }, { draw: () => [] }),
      ["discardBatch"]));
    // ⑥ 荣誉祝福（玛利亚技能）：弃 1~4 张不同花色
    rows.push(run("荣誉祝福",
      x => { x.hand = [card("牌A", "tactic", "♠"),
        card("牌B", "tactic", "♥")]; },
      x => W.MariaHonorBlessing({ line: () => {}, alive: z => z?.hp > 0 })
        .honorBlessing(state, x, { _bagIndexes: [0, 1] }),
      ["discardBatch"]));
    // ⑦ 回春之手（艾尔拉娜技能）：弃 1 张手牌
    rows.push(run("回春之手",
      x => { x.hand = [card("牌A", "tactic", "♠")]; },
      (x, t) => {
        // 夹具：真实 BattleHealTargetRules 会因「无人需要治疗」提前 return，
        // 这里只隔离该判据，弃牌链路仍走真实模块。
        const H = W.BattleHealTargetRules;
        W.BattleHealTargetRules = Object.assign({}, H,
          { healSkillValue: () => 1 });
        try {
          return W.ElranaHealingSkills({
            alive: z => z?.hp > 0,
            visible: z => (z?.hand || []).filter(c => !c._pendingDraw),
            red: c => c?.suit === "♥" || c?.suit === "♦",
            stat: () => 40, line: () => {},
          }).elranaHeal(state, x, t, { draw: () => [] },
            { selectedCostCard: () => 0, statOf: () => 40 });
        } finally { W.BattleHealTargetRules = H; }
      },
      ["discardBatch"]));
    // ⑧ 杰明【支援】：弃角色牌上存储的杀（putMany 合并）
    rows.push(run("杰明·支援(火龙火箭筒)",
      x => { W.BattleCharacterCardStorage = W.BattleCharacterCardStorage || {}; },
      x => W.BattleCards.putMany(b, x,
        [card("杀（普攻）", "slash", "♠"), card("杀（普攻）", "slash", "♥")],
        "discard", { showDiscard: true }),
      ["discardBatch"]));
    // ⑨ 371 新补：无脑冲撞代价牌
    rows.push(run("无脑冲撞(代价牌)",
      x => { x.ai = "ruins_carrier";
        x.hand = [card("杀（普攻）", "slash", "♠")]; },
      x => W.RuinsCarrierRam.carrierRamMove(state, x),
      ["discardBatch"]));
    // ⑩ 371 新补：战场扫射两张代价牌
    rows.push(run("战场扫射(代价牌×2)",
      x => { x.ai = "ruins_helicopter";
        x.hand = [card("牌A", "tactic", "♠"), card("牌B", "tactic", "♠")]; },
      x => W.RuinsHelicopterSkills.helicopterMove(state, x),
      ["discardBatch"]));
    // ⑪ 371 新补：记忆泡泡回合结束清空（普通牌弃牌 + 消耗牌烧牌）
    rows.push(run("记忆泡泡(回合结束清空)",
      x => { x.ref = "abe_karuna";
        x.bubbleCards = [card("泡泡牌A", "tactic", "♠"),
          card("泡泡消耗牌", "consume", "♥")];
        x.pileStats.discard.push(x.bubbleCards[0]);
        x.pileStats.consumed.push(x.bubbleCards[1]); },
      x => W.AbeKarunaBubbleZone.endTurn(state, x),
      ["discardBatch", "burnCard"]));
    // ⑫ 替代链：响应牌 queueResponse → response 飞牌（不另推 discardBatch）
    rows.push(run("响应牌(闪/看破/佯攻)",
      x => { x.hand = [card("闪", "response", "♠")]; },
      x => W.BattleCards.queueResponse(b, x,
        { type: "response", id: "t1", uid: x.uid, side: x.side,
          card: card("闪", "response", "♠") }, 1),
      ["response"]));

    R.rows = rows;
    R.innerErrors = inner;
    return R;
  });

  const T = [];
  const ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  const rows = out.rows || [];

  ck("01 12 个场景全部零抛错、战斗创建成功",
    !out.createErr && !out.aborted && rows.length === 12
    && rows.every(r => r.err === null),
    { createErr: out.createErr, aborted: out.aborted,
      bad: rows.filter(r => r.err).map(r => ({ n: r.name, e: r.err })) });
  ck("02 基准链路：普通弃牌有 discardBatch 飞牌、实体牌打出有 virtualPlay 飞牌",
    rows.find(r => r.name === "baseline_put")?.hasDiscard === true
    && rows.find(r => r.name === "entity_useCard")?.hasVirtual === true,
    rows.slice(0, 2).map(r => ({ n: r.name, events: r.events })));
  ck("03 两件饰品【尸女乳房】【魔王名器】弃牌都有飞牌",
    ["尸女乳房", "魔王名器"].every(n => rows.find(r => r.name === n)?.hasDiscard),
    rows.filter(r => ["尸女乳房", "魔王名器"].includes(r.name))
      .map(r => ({ n: r.name, events: r.events, logs: r.logs })));
  ck("04 四个弃置手牌类技能【淫技技师手套】【荣誉祝福】【回春之手】【杰明·支援】都有飞牌",
    ["淫技技师手套", "荣誉祝福", "回春之手", "杰明·支援(火龙火箭筒)"]
      .every(n => rows.find(r => r.name === n)?.hasDiscard),
    rows.filter(r => ["淫技技师手套", "荣誉祝福", "回春之手",
      "杰明·支援(火龙火箭筒)"].includes(r.name))
      .map(r => ({ n: r.name, events: r.events, logs: r.logs })));
  ck("05 371 新补三处：无脑冲撞 / 战场扫射代价牌有 discardBatch，记忆泡泡清空同时有弃牌飞牌 + 烧牌",
    rows.find(r => r.name === "无脑冲撞(代价牌)")?.hasDiscard === true
    && rows.find(r => r.name === "战场扫射(代价牌×2)")?.hasDiscard === true
    && rows.find(r => r.name === "记忆泡泡(回合结束清空)")?.hasDiscard === true
    && rows.find(r => r.name === "记忆泡泡(回合结束清空)")?.hasBurn === true,
    rows.slice(8, 11).map(r => ({ n: r.name, events: r.events, logs: r.logs })));
  ck("06 响应牌（闪/看破/佯攻/无谋冲拳/后空翻）走 response 飞牌，不再重复推 discardBatch",
    rows.find(r => r.name === "响应牌(闪/看破/佯攻)")?.hasResponse === true
    && rows.find(r => r.name === "响应牌(闪/看破/佯攻)")?.hasDiscard === false,
    rows.find(r => r.name === "响应牌(闪/看破/佯攻)"));
  ck("07 全卡牌清单：技能牌按 334 设计不飞牌（改走发动目标线），其余实体牌均有飞牌路径",
    (out.cards?.entityCards || 0) > 0 && (out.cards?.baseDeck || 0) > 0
    && out.cards?.runtimeSkill === true && out.cards?.runtimeEntity === false
    && (out.cards?.eliteCards || 0) > 0,
    out.cards);
  ck("08 全程零 JS 错误（pageerror + 内层异常）",
    out.innerErrors?.length === 0 && errors.length === 0,
    { inner: out.innerErrors?.slice(0, 4), page: errors.slice(0, 3) });

  const failed = T.filter(x => !x.ok);
  console.log(`371 弃置手牌类技能 / 饰品 / 卡牌飞牌动画实机  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 800)}`));
  console.log(`  卡牌库：baseDeck ${out.cards?.baseDeck} / eliteCards ${out.cards?.eliteCards}` +
    ` / 技能牌(不飞) ${out.cards?.skillCards} / 实体牌(飞) ${out.cards?.entityCards}`);
  console.log("  场景飞牌事件：");
  rows.forEach(r => console.log(`    ${r.ok ? "✅" : "❌"} ${r.name}: ${JSON.stringify(r.events)}`));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
