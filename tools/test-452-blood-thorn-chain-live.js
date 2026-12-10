// 452 · ⭐【尸鬼术血刺】连击 / 全体攻击断续复查 + 相关卡牌·技能·饰品全清单。
// 血刺是「受击方」锁定技：受实体牌或虚拟牌造成生命值/护甲值伤害后判定一次。
// 本专项按 407【电磁反制装置】同款口径，逐类验证：
//  A 载荷矩阵（实体/虚拟/转换/技能/DOT/无牌）
//  B 连击 3 段：每段各判定 1 次、伤害全落地、无 locked、反打/弃牌逐段
//  C 全体攻击：逐目标直伤 + 真实 useCard 群体杀 + 魔王军入侵逐目标响应
//  D 半魅魔血交牌弹窗挂起续算 / 手工 locked 注入：不丢段、不虚报
//  E 红判反打把伤害来源打死后，连击剩余段是否仍判定（断续重点）
//  F 黑判弃牌堆干净（safeDiscard）/ 飞入出牌区 / syncMagic
//  G 判定牌堆耗尽、多次判定回收、时停、护甲全额吸收
//  H 全库「连击 / 全体 / 多段」来源清单：卡牌 / 技能 / 饰品逐项按载荷口径验证
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const R = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, dmg = W.BattleSystem.damage;
      const KILL = n => ({ name: n || "杀（普攻）", type: "slash", suit: "♠", scale: "attack" });
      const muzanSkills = ["尸鬼术血刺", "尸鬼术血墙", "尸鬼进化"].map(name => ({ name }));
      const mk = (uid, name, side, over) => Object.assign({
        uid, name, side, hp: 500, maxHp: 500, block: 0,
        hand: [], discard: [], consumed: [], statuses: [], skills: [], battleRelics: [],
        stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 }, deck: [],
      }, over || {});
      const judgeDeck = (u, suit, n) => {
        u.deck = Array.from({ length: n }, () => ({ name: "判定", type: "slash", suit }));
        u.discard = [];
      };
      // 保留 b.allies / b.enemies 数组引用，原地裁剪 + push（避免整体替换数组）。
      const setUnits = (allies, enemies) => {
        while (b.allies.length > 1) b.allies.pop();
        while (b.enemies.length > 1) b.enemies.pop();
        b.allies.splice(0, b.allies.length, ...allies);
        b.enemies.splice(0, b.enemies.length, ...enemies);
        b.activeUid = (allies[0] || {}).uid;
        b.roundOrder = b.allies.concat(b.enemies).map(u => u.uid);
        b.roundIndex = 0;
      };
      const reset = (opt = {}) => {
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.comboAttackResume = null; b.combo = 0; b.comboPartnerUid = null;
        b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
        b.defeat = false; b.testComplete = false; b.activeUid = "m0";
        b.selectedCardIndex = null; b.selectedCostCardIndex = null;
        b.selectedSkillCard = null; b.discardPick = null;
        b.kaiichiShare = null; b.kaiichiShareQueue = null;
        b.awaitingBloodWallUid = null; b.bloodWallPromptedUid = null;
        b.bloodWallActivatedUid = null; b.manualDodge = null; b.opheliaGuard = null;
        st.battleLog = []; st.log = [];
        const M = mk("m0", "鬼舞辻无零", "ally", {
          ref: "muzan", skills: muzanSkills,
          stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 },
          hp: opt.mHp || 500, maxHp: opt.mHp || 500,
          hand: opt.kills || [], discard: [], consumed: [], statuses: [], battleRelics: [],
        });
        judgeDeck(M, opt.suit || "♥", opt.judgeCount || 30);
        const E = mk("e0", "敌A", "enemy", {
          hp: opt.eHp || 500, maxHp: opt.eHp || 500,
          hand: opt.enemyHand || [], discard: [], consumed: [], statuses: [],
          battleRelics: [], skills: [],
          stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 },
        });
        judgeDeck(E, "♠", 30);
        setUnits([M].concat(opt.extraAllies || []), [E].concat(opt.extraEnemies || []));
        return { M, E };
      };
      const hits = () => (st.battleLog || []).filter(t => /发动尸鬼术血刺/.test(String(t))).length;
      const redHits = () => (st.battleLog || []).filter(t => /红判：/.test(String(t))).length;
      const blackHits = () => (st.battleLog || []).filter(t => /黑判：/.test(String(t))).length;
      const logText = () => (st.battleLog || []).join(" | ");
      const hit = (M, E, card, amount) => dmg(st, M, amount || 10, "452诊断", E, card);
      const res = {};

      // ── A. 载荷矩阵（10 类） ──
      const rows = [
        ["实体杀", KILL(), true],
        ["虚拟杀（组合进攻/追魂之刃）", { ...KILL(), virtual: true, comboAttackVirtual: true }, true],
        ["实体战术牌（枪林弹雨）", { name: "枪林弹雨", type: "tactic", suit: "♠", hybridAttack: true }, true],
        ["虚拟战术牌（军令状·魔王军入侵）", { name: "魔王军入侵", type: "tactic", suit: "♠", virtual: true, demonInvasion: true }, true],
        ["转换牌（刺杀→杀）", { ...KILL(), convertedFrom: { name: "刺杀", type: "tactic" }, _entityConversion: true }, true],
        ["克罗研究记录 _repeat 额外结算", { name: "枪林弹雨", type: "tactic", suit: "♠", _skill: true, _repeat: true }, true],
        ["技能载荷（锁魂镰刀/电钻火花）", { name: "锁魂镰刀", type: "skill", soulScythe: true }, false],
        ["状态DOT（燃烧/中毒/勒脖）", { name: "中毒结算", type: "skill", poisonTick: true }, false],
        ["纯技能追加段（疯狂刺刀）", { name: "疯狂刺刀", type: "skill", _drillExtraHit: true }, false],
        ["无来源载荷", { name: "无来源", type: "skill" }, false],
      ];
      res.matrix = [];
      for (const [label, card, want] of rows) {
        const { M, E } = reset({ suit: "♠", enemyHand: [KILL("牌1"), KILL("牌2")] });
        let err = null;
        try { hit(M, E, card); } catch (e) { err = String(e).slice(0, 140); }
        res.matrix.push({ label, want, got: hits() > 0, err });
      }

      // ── B. 连击 3 段（红判）：每段各判定 1 次、反打 3 次、伤害全落地 ──
      {
        const { M, E } = reset({ suit: "♥", eHp: 500 });
        const hp0 = M.hp, eHp0 = E.hp, per = [];
        for (let i = 0; i < 3; i++) {
          const before = hits();
          hit(M, E, { ...KILL(), name: "杀·段" + (i + 1) }, 10);
          per.push({ seg: i + 1, delta: hits() - before, mHp: M.hp, eHp: E.hp });
        }
        res.comboRed = { hp0, eHp0, finalM: M.hp, finalE: E.hp,
          judges: hits(), reds: redHits(), per, locked: b.locked,
          animJudges: (b.animQueue || []).filter(x => x.type === "judgement" && x.skill === "尸鬼术血刺").length };
      }
      // 连击 3 段（黑判）：每段弃 2 张，来源手牌逐段减少
      {
        const { M, E } = reset({ suit: "♠",
          enemyHand: Array.from({ length: 8 }, (_, i) => KILL("牌" + (i + 1))) });
        const per = [];
        for (let i = 0; i < 3; i++) {
          const before = hits();
          hit(M, E, { ...KILL(), name: "杀·段" + (i + 1) }, 10);
          per.push({ seg: i + 1, delta: hits() - before, hand: E.hand.length, discard: E.discard.length });
        }
        res.comboBlack = { judges: hits(), blacks: blackHits(), per,
          locked: b.locked, finalHand: E.hand.length, finalDiscard: E.discard.length };
      }

      // ── C. 全体攻击 ──
      // C1 逐目标直伤（敌方 AOE 打我方全体，无零是其中一名受击者）
      {
        const M = mk("m0", "鬼舞辻无零", "ally", {
          ref: "muzan", skills: muzanSkills,
          stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 },
          hp: 500, maxHp: 500, hand: [], discard: [], consumed: [], statuses: [], battleRelics: [],
        });
        judgeDeck(M, "♥", 30);
        const A1 = mk("a1", "友方B", "ally", {}), A2 = mk("a2", "友方C", "ally", {});
        const E0 = mk("e0", "敌·AOE发动者", "enemy", {});
        const E1 = mk("e1", "敌1", "enemy", {}), E2 = mk("e2", "敌2", "enemy", {});
        [A1, A2, E0, E1, E2].forEach(u => judgeDeck(u, "♠", 20));
        reset({ suit: "♥" });
        setUnits([M, A1, A2], [E0, E1, E2]);
        st.battleLog = [];
        const sweep = { name: "机枪扫杀", type: "slash", suit: "♠", scale: "attack",
          sweep: true, targetless: true, allTargets: ["m0", "a1", "a2"] };
        const before = [M.hp, A1.hp, A2.hp];
        for (const u of [M, A1, A2]) hit(u, E0, sweep, 10);
        res.aoeDirect = { before, after: [M.hp, A1.hp, A2.hp],
          judges: hits(), locked: b.locked };
      }
      // C2 真实 useCard 群体杀（敌方发动者打我方全体）
      {
        reset({ suit: "♥" });
        const M = b.allies[0];
        const A1 = mk("a1", "友方B", "ally", {}), A2 = mk("a2", "友方C", "ally", {});
        const E0 = mk("e0", "敌·AOE发动者", "enemy", {});
        [A1, A2, E0].forEach(u => judgeDeck(u, "♠", 20));
        setUnits([M, A1, A2], [E0]);
        st.battleLog = [];
        const sweep = { name: "机枪扫杀", type: "slash", suit: "♠", scale: "attack",
          sweep: true, targetless: true, power: 1, _playedFromHand: true,
          allTargets: ["m0", "a1", "a2"] };
        E0.hand = [sweep];
        b.selectedCardIndex = 0; b.phase = 4; b.activeUid = E0.uid;
        let err = null;
        try { W.BattleSystem.useCard(st, E0, M, sweep); }
        catch (e) { err = String(e).slice(0, 220); }
        res.aoeUseCard = { err, hps: [M.hp, A1.hp, A2.hp], judges: hits(),
          locked: b.locked, demon: !!b.demonInvasionResume,
          manual: !!b.manualDodgeResume, queue: !!(b.reactionQueue?.length) };
      }
      // C3 魔王军入侵（逐目标响应形态）按载荷口径逐段判定
      {
        const { M, E } = reset({ suit: "♥" });
        const invasion = { name: "魔王军入侵", type: "tactic", suit: "♠",
          demonInvasion: true, targetless: true, hybridAttack: true };
        for (let i = 0; i < 3; i++) hit(M, E, { ...invasion, name: "魔王军入侵·段" + (i + 1) }, 10);
        res.invasion = { judges: hits(), locked: b.locked, mHp: M.hp };
      }

      // ── D. 半魅魔血交牌弹窗挂起续算 / 手工 locked ──
      {
        const { M } = reset({ suit: "♥" });
        const K = mk("a1", "星野海一", "ally", {
          ref: "hoshino_kaiichi",
          skills: [{ name: "半魅魔血" }], hand: [KILL("交1"), KILL("交2"), KILL("交3")],
        });
        judgeDeck(K, "♠", 20);
        const E0 = mk("e0", "敌·AOE", "enemy", {});
        judgeDeck(E0, "♠", 20);
        setUnits([M, K], [E0]);
        st.battleLog = [];
        const sweep = { name: "机枪扫杀", type: "slash", suit: "♠", scale: "attack",
          sweep: true, targetless: true, power: 1, _playedFromHand: true,
          allTargets: ["m0", "a1"] };
        E0.hand = [sweep];
        b.selectedCardIndex = 0; b.phase = 4; b.activeUid = E0.uid; b.turn = 7;
        b.kaiichiShare = null; b.kaiichiShareQueue = null; b.manualDodge = null;
        let err = null;
        try { W.BattleSystem.useCard(st, E0, M, sweep); }
        catch (e) { err = String(e).slice(0, 220); }
        res.realPrompt = { err, hps: [M.hp, K.hp], judges: hits(),
          locked: b.locked, share: !!b.kaiichiShare,
          shareQueue: (b.kaiichiShareQueue || []).length,
          demon: !!b.demonInvasionResume, manual: !!b.manualDodgeResume };
      }
      {
        const { M, E } = reset({ suit: "♥" });
        hit(M, E, { ...KILL(), name: "段1" }, 10);
        const before = { judges: hits(), mHp: M.hp };
        b.locked = true;
        hit(M, E, { ...KILL(), name: "段2" }, 10);
        hit(M, E, { ...KILL(), name: "段3" }, 10);
        const during = { judges: hits(), mHp: M.hp };
        b.locked = false;
        hit(M, E, { ...KILL(), name: "段2补跑" }, 10);
        hit(M, E, { ...KILL(), name: "段3补跑" }, 10);
        res.lockedInject = { before, during,
          after: { judges: hits(), mHp: M.hp } };
      }

      // ── E. 红判反打把伤害来源打死后，连击剩余段是否仍判定（断续重点） ──
      {
        const { M, E } = reset({ suit: "♥", eHp: 5 });
        const per = [];
        for (let i = 0; i < 3; i++) {
          const before = hits();
          hit(M, E, { ...KILL(), name: "杀·段" + (i + 1) }, 10);
          per.push({ seg: i + 1, delta: hits() - before, eHp: E.hp, mHp: M.hp });
        }
        res.actorDead = { judges: hits(), reds: redHits(), per, locked: b.locked };
      }

      // ── F. 黑判弃牌堆干净 / 飞入出牌区 / syncMagic ──
      {
        const dirty = () => ({ ...KILL("脏牌"), _romanBloodDrink: true,
          battleCourageDone: true, _drillExtraHit: true, lastHpLoss: 3 });
        const { M, E } = reset({ suit: "♠", enemyHand: [dirty(), dirty(), dirty()] });
        const origPut = W.BattleCards.putMany;
        const trace = [];
        W.BattleCards.putMany = (bb, holder, cards, pile, opts) => {
          trace.push({ pile, count: cards.length,
            dirty: cards.filter(c => c._romanBloodDrink || c.battleCourageDone
              || c._drillExtraHit || c.lastHpLoss).length,
            showDiscard: !!opts?.showDiscard });
          return origPut(bb, holder, cards, pile, opts);
        };
        const origSync = W.CatherineSkills?.syncMagic;
        let syncCalls = 0;
        if (W.CatherineSkills) W.CatherineSkills.syncMagic = (...a) => {
          syncCalls += 1; return origSync?.(...a);
        };
        hit(M, E, KILL(), 10);
        W.BattleCards.putMany = origPut;
        if (W.CatherineSkills) W.CatherineSkills.syncMagic = origSync;
        const events = (b.animQueue || []).filter(x =>
          x.type === "discardBatch" || x.type === "cardFlight");
        res.safeDiscard = { trace, syncCalls,
          handLeft: E.hand.length, discardLen: E.discard.length,
          anim: events.map(x => ({ type: x.type, toPublic: !!x.toPublic })),
          log: logText().slice(0, 260) };
      }

      // ── G. 判定牌堆耗尽 / 多次回收 / 时停 / 护甲全额吸收 ──
      {
        const { M, E } = reset({ suit: "♥", judgeCount: 2 });
        let err = null;
        try { for (let i = 0; i < 6; i++) hit(M, E, KILL(), 5); }
        catch (e) { err = String(e).slice(0, 160); }
        res.judgeExhaust = { err, judges: hits(), deck: M.deck.length,
          discard: M.discard.length, locked: b.locked };
      }
      {
        const { M, E } = reset({ suit: "♥" });
        const orig = W.MieryulaTimeStop?.isSkillDisabled;
        if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = u => u?.ref === "muzan";
        hit(M, E, KILL(), 10);
        const stopped = { judges: hits(), mHp: M.hp };
        if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = orig;
        res.stopped = stopped;
      }
      {
        const { M, E } = reset({ suit: "♥" });
        M.block = 999;
        hit(M, E, KILL(), 10);
        res.blockAbsorb = { judges: hits(), hpLoss: 500 - M.hp, block: M.block };
      }

      // ── H. 全库「连击 / 全体 / 多段」来源清单：卡牌 / 技能 / 饰品 ──
      // 三类载荷：实体牌 / 虚拟牌 / 技能载荷。逐项真实 damage 一次，按口径验证。
      const SOURCES = [
        // 卡牌
        ["卡牌·机枪扫杀（全体实体杀）", { name: "机枪扫杀", type: "slash", suit: "♠", sweep: true, targetless: true }, true],
        ["卡牌·魔王军入侵（全体复合战术）", { name: "魔王军入侵", type: "tactic", suit: "♠", demonInvasion: true, hybridAttack: true }, true],
        ["卡牌·组合进攻（2段虚拟杀）", { ...KILL(), virtual: true, comboAttackVirtual: true }, true],
        ["卡牌·双重打杀（gatlingRepeats=2 实体）", { ...KILL("双重打杀"), gatlingRepeats: 2 }, true],
        ["卡牌·暴走杀（多段实体）", { ...KILL("暴走杀"), fixedRepeats: 3 }, true],
        ["卡牌·勒杀（多段逐段标记）", { ...KILL("勒杀"), strangleKill: true }, true],
        ["卡牌·追杀（连锁实体）", { ...KILL("追杀"), chainExtra: true }, true],
        ["卡牌·魔之连杀额外目标（实体载荷）", { ...KILL("魔之连杀"), _chainExtra: true }, true],
        ["卡牌·迅捷螳螂刀额外目标（实体载荷）", { ...KILL(), _evaMantisExtra: true }, true],
        ["卡牌·追魂之刃重放（虚拟杀）", { ...KILL(), virtual: true, _soulBladeRepeat: true }, true],
        ["卡牌·刺杀转换牌（_entityConversion）", { ...KILL(), _entityConversion: true, convertedFrom: { name: "刺杀" } }, true],
        // 技能
        ["技能·绿机枪（gatlingRepeats 实体多段）", { ...KILL("绿机枪"), gatlingRepeats: 3 }, true],
        ["技能·机械牛头王狂热机枪（全体实体载荷）", { name: "狂热机枪", type: "slash", suit: "♠", sweep: true, allTargets: ["m0"] }, true],
        ["技能·六体女尸群尸齐攻（全体实体载荷）", { name: "群尸齐攻", type: "slash", suit: "♠", sweep: true, allTargets: ["m0"] }, true],
        ["技能·锁魂镰刀 4 链全体（skill 载荷）", { name: "锁魂镰刀", type: "skill", soulScythe: true }, false],
        ["技能·电钻火花追加段（skill 载荷）", { name: "疯狂刺刀", type: "skill", _drillExtraHit: true }, false],
        ["技能·百眼魅魔多段（skill 载荷）", { name: "百眼魅魔", type: "skill", hundredEyes: true }, false],
        // 饰品
        ["饰品·冲击手炮双击（实体多段）", { ...KILL(), shockHandCannonDouble: true, gatlingRepeats: 2 }, true],
        ["饰品·曼妮双倍（实体多段）", { ...KILL(), mannyDouble: true, gatlingRepeats: 2 }, true],
        ["饰品·三头犬三连（实体多段）", { ...KILL(), _cerberusTripleApplied: true, gatlingRepeats: 3 }, true],
        ["饰品·克罗研究记录额外结算（_repeat 实体战术）", { name: "枪林弹雨", type: "tactic", suit: "♠", _skill: true, _repeat: true }, true],
        ["饰品·军令状虚拟魔王军入侵（虚拟战术）", { name: "魔王军入侵", type: "tactic", suit: "♠", virtual: true, demonInvasion: true }, true],
      ];
      res.sources = [];
      for (const [label, card, want] of SOURCES) {
        const { M, E } = reset({ suit: "♠", enemyHand: [KILL("牌1"), KILL("牌2")] });
        let err = null;
        try { hit(M, E, card, 10); } catch (e) { err = String(e).slice(0, 140); }
        res.sources.push({ label, want, got: hits() > 0, err });
      }
      res.sourceTotal = SOURCES.length;
      return res;
    });

    const M = R.matrix, S = R.sources;
    check("A 载荷矩阵：实体/虚拟/转换/_repeat 触发，skill 载荷/DOT/追加段/无牌不触发",
      M.length === 10 && M.every(r => r.want === r.got && !r.err), M.filter(r => r.want !== r.got));

    const cr = R.comboRed;
    check("B1 连击 3 段（红判）：每段各判定 1 次、反打 3 次、3 段伤害全落地、无 locked、3 条判定动画",
      cr.judges === 3 && cr.reds === 3 && cr.per.every(x => x.delta === 1)
      && cr.finalM === cr.hp0 - 30 && cr.finalE === cr.eHp0 - 90
      && cr.locked === false && cr.animJudges === 3, cr);
    const cb = R.comboBlack;
    check("B2 连击 3 段（黑判）：每段弃 2 张、来源手牌 8→2、弃牌堆逐段累计、无 locked",
      cb.judges === 3 && cb.blacks === 3 && cb.per.every(x => x.delta === 1)
      && cb.finalHand === 2 && cb.finalDiscard === 6 && cb.locked === false, cb);

    check("C1 全体逐目标直伤：3 名我方全掉血、只有无零判定 1 次、无 locked",
      R.aoeDirect.after.every((hp, i) => hp === R.aoeDirect.before[i] - 10)
      && R.aoeDirect.judges === 1 && R.aoeDirect.locked === false, R.aoeDirect);
    check("C2 真实 useCard 群体杀：3 目标全掉血、无零只判定 1 次、零挂起",
      !R.aoeUseCard.err && R.aoeUseCard.hps.every(hp => hp < 500)
      && R.aoeUseCard.judges === 1 && !R.aoeUseCard.locked
      && !R.aoeUseCard.demon && !R.aoeUseCard.manual && !R.aoeUseCard.queue,
      R.aoeUseCard);
    check("C3 魔王军入侵逐目标形态：3 段各判定 1 次、无 locked",
      R.invasion.judges === 3 && R.invasion.locked === false, R.invasion);

    check("D1 真实半魅魔血交牌弹窗：零 JS 错误、无零判定落地、不丢段、无残留挂起",
      !R.realPrompt.err && R.realPrompt.judges >= 1
      && !R.realPrompt.demon && !R.realPrompt.manual, R.realPrompt);
    const li = R.lockedInject;
    check("D2 手工 locked：锁定期间不写血刺虚报战报、解锁后两段补跑且判定补齐",
      li.during.judges === li.before.judges && li.during.mHp === li.before.mHp
      && li.after.judges === 3 && li.after.mHp === li.before.mHp - 20, li);

    check("E 红判反打致死伤害来源后，连击剩余段仍逐段判定（不因 actor.hp<=0 丢段）",
      R.actorDead.judges === 3 && R.actorDead.per.every(x => x.delta === 1),
      R.actorDead);

    const sd = R.safeDiscard;
    check("F 黑判弃牌：入堆前 safeDiscard 清运行时标记、showDiscard 飞入出牌区、syncMagic 调用、手牌真减 2",
      sd.trace.length === 1 && sd.trace[0].pile === "discard"
      && sd.trace[0].count === 2 && sd.trace[0].dirty === 0
      && sd.trace[0].showDiscard === true && sd.syncCalls === 1
      && sd.handLeft === 1 && sd.discardLen === 2, sd);

    check("G1 判定牌堆耗尽（2 张打 6 段）：零异常、6 次判定、牌堆回收不丢",
      !R.judgeExhaust.err && R.judgeExhaust.judges === 6
      && R.judgeExhaust.locked === false, R.judgeExhaust);
    check("G2 时停：无零被时停时不判定；护甲全额吸收（hpLoss=0）仍判定",
      R.stopped.judges === 0 && R.blockAbsorb.judges === 1
      && R.blockAbsorb.hpLoss === 0, { stopped: R.stopped, block: R.blockAbsorb });

    check("H 全库来源清单（卡牌 11 + 技能 6 + 饰品 5 = 22）：逐项按载荷口径触发/不触发、零异常",
      R.sourceTotal === 22 && S.length === 22
      && S.every(r => r.want === r.got && !r.err),
      S.filter(r => r.want !== r.got || r.err));

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n452 血刺连击/全体/全库来源专项 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
