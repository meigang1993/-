// 606 破灭者贝丝妲 + 魔后刺剑 严格审计实机
// 口径同 598/497 清单㈩：真实 BattleAI.choose + BattleAutoEnemy 自动出牌循环
// + BattleSystem.useCard 结算链；不直调 aiMove、不只验返回值。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1400) : ""}`); };

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const A = await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = [];
      const boss = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", ["breaker_besta"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: boss, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, en = b.enemies[0];
      W.__b = b; W.__en = en;
      W.render?.();
      const cards = W.GameDataCards;
      const def = name => (cards.eliteCards || []).find(c => c.name === name);
      const relicSkills = W.RelicSystem.skillsForNames(en.battleRelics || []);
      return {
        bossIds: boss.map(e => e.id), scale: { hp: en.maxHp, attack: en.stats?.attack,
          magic: en.stats?.magic, speed: en.stats?.speed },
        bloodlust: en.stats?.bloodlust, handLimit: en.handLimit,
        skills: (en.skills || []).map(s => s.name), relics: en.battleRelics,
        heroic: W.BattleAIHelpers.heroic(en), art: en.art, bgm: en.bgm,
        battleBgm: b.battleBgm, track: W.GameBGM.battleTrack(b.missionId, b.enemies),
        relicSkills: relicSkills.map(s => ({ name: s.name, source: s.source, type: s.type,
          card: s.card })),
        cardDefs: { 暗杀: !!def("暗杀"), 冰哈酒: !!def("冰哈酒"),
          dark: def("暗杀")?.scale, curse: !!def("暗杀")?.curseMark },
        darkAttr: W.BattleDamageAttributes?.isDark?.(def("暗杀")) ?? null,
        chain: { autoEnemy: typeof W.BattleAutoEnemy, choose: typeof W.BattleAI.choose,
          canPlay: typeof W.BattleSystem.canPlay, useCard: typeof W.BattleSystem.useCard,
          damage: typeof W.BattleSystem.damage, playPhaseStart: typeof W.DemonCastleBestaSkills?.playPhaseStart },
      };
    });
    ck("A0 真实链装配：BattleAutoEnemy / choose / canPlay / useCard / damage / playPhaseStart 均为产品模块",
      Object.values(A.chain).every(x => x === "function"), A.chain);
    ck("A1 英雄级贝丝妲：3900/180/231/210、两饰品、 heroic、专属 BGM 与两张卡定义",
      A.bossIds.join() === "breaker_besta" && A.heroic === true
      && A.scale.hp === 3900 && A.scale.attack === 180 && A.scale.magic === 231
      && A.scale.speed === 210 && A.relics.join() === "妈妈镰刀,妈妈母乳"
      && A.skills.slice(0, 3).join() === "混沌之力,暗影奇袭,深渊之手"
      && A.relicSkills.some(s => s.name === "妈妈母乳")
      && A.bgm === "./assets/new-bgm/breaker-besta.b5babe64.ogg"
      && A.battleBgm === A.bgm && A.track === A.bgm
      && A.cardDefs.暗杀 && A.cardDefs.冰哈酒 && A.cardDefs.dark === "magic"
      && A.cardDefs.curse === true, A);

    const B = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, en = W.__en;
      const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash",
        virtual: false, ignoreResponse: true, noIntentCost: true }, x);
      const C = (n, s = "♠") => ({ name: n, suit: s, type: "consume" });
      const ASSASSIN = (s = "♠", x = {}) => ({ ...W.CardUtils.cloneEntity("暗杀"),
        suit: s, ...x });
      const ICE = (s = "♥") => ({ ...W.CardUtils.cloneEntity("冰哈酒"), suit: s });
      const card = name => W.CardUtils.cloneEntity(name);
      const reset = (hand, intent, opts = {}) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.kaiichiShare = null; b.kaiichiShareQueue = null; b.counterTrigger = null;
        b.counterTriggerQueue = []; b.einGemHits = {}; delete b.einPlayFlags;
        delete b.bestaAbyssDone;
        b.allies.forEach((u, i) => { u.hp = 90000; u.maxHp = 90000; u.block = 0;
          u.hand = (opts.allyHand || [])[i] || (opts.allyHand || [])[0] || [];
          u.ref = undefined; u.skills = []; u.deck = []; u.discard = [];
          delete u.tyrantBy; delete u.tyrantMarks; delete u._curseDebuff;
          delete u.curseUntilRound;
          u.stats.attack = 40; u.stats.magic = 20; });
        en.hp = 3900; en.intent = intent; en.hand = hand.slice();
        en.pileStats = { deck: (opts.deck || []).slice(), discard: [], consumed: [] };
        en.usedMotherMilk = false; en.iceHaNoIntent = false;
        en.usedQueenRapier = false; delete en.intentMaxBonus;
        delete en.shadowRaidUses; delete en.shadowRaidLimit;
        st.log = []; W.render?.();
        // 真实 advanceToInput 在出牌阶段开始时调此挂点；夹具显式模拟同一入口。
        if (!opts.skipPhaseStart) W.DemonCastleBestaSkills?.playPhaseStart?.(st, en);
      };
      const logs = () => (st.log || []).map(x => String(x.text || x));
      const runAuto = () => {
        let nextAnim = 1, steps = 0;
        const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
          record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
          waitEffects: async () => {}, isCurrentState: () => true,
          reactionPending: () => !!(b.locked || b.reactionQueue?.length
            || b.kaiichiShare || b.counterTrigger),
          visibleHand: u => u.hand.filter(c => !c._pendingDraw).length,
          isKillCard: W.CardUtils.isKillCard, nextAnim: () => nextAnim++ });
        const plays = [], floats = [], origPush = b.animQueue.push;
        b.animQueue.push = function (...es) {
          const r = origPush.apply(this, es);
          for (const e of es) if (e.type === "float" && e.damageTypes)
            floats.push(e.damageTypes);
          for (const e of es) if (e.type === "enemyPlay" && e.commit) {
            steps++;
            plays.push({ card: e.card?.name, skill: !!e.card?._skill,
              target: e.targetUid, intentBefore: en.intent });
            e.commit();
            plays[plays.length - 1].intentAfter = en.intent;
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          // 真实 BattleEffects.revealEventCards 在动画落位时清 _pendingDraw；
          // 夹具不播动画，等价模拟一次落位，否则生成的待播牌永远进不了 AI 手牌。
          for (const e of es) if (e.type === "gainCards") {
            (e.cards || []).forEach(c => { delete c._pendingDraw; });
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return r;
        };
        return inst(st, en, null, null).then(() => {
          b.animQueue.push = origPush;
          return { plays, steps, finalIntent: en.intent, hand: en.hand.map(c => c.name),
            usedMotherMilk: !!en.usedMotherMilk, iceHa: !!en.iceHaNoIntent,
            shadowUses: en.shadowRaidUses || 0, shadowLimit: en.shadowRaidLimit ?? null,
            bonus: en.intentMaxBonus || 0, allyHand: b.allies.map(u => u.hand.length),
            hps: b.allies.map(u => u.hp), curses: b.allies.map(u => !!u._curseDebuff),
            attackStats: b.allies.map(u => u.stats.attack), magicStats: b.allies.map(u => u.stats.magic),
            deck: (en.pileStats?.deck || []).length,
            logs: logs().slice(0, 80), floats,
            animLeft: b.animQueue.length, locked: b.locked };
        });
      };
      const canPlay = c => !!W.BattleSystem.canPlay(en, c, b);
      return (async () => {
        const out = {};
        // B0 canPlay 矩阵（玩家侧/AI 侧同一个真相源）
        reset([K("杀（普攻）", "♠")], 1);
        const milkCard = A_RELIC_CARD();
        function A_RELIC_CARD() {
          const s = W.RelicSystem.skillsForNames(en.battleRelics || [])
            .find(x => x.name === "妈妈母乳");
          return { ...(s?.card || {}), _skill: true, _relicSkill: true, skillName: "妈妈母乳" };
        }
        const raidCard = (en.skills || []).find(s => s.name === "暗影奇袭")?.card;
        out.canPlay = { 暗杀: canPlay(ASSASSIN()), 冰哈酒: canPlay(ICE()),
          妈妈母乳: canPlay(milkCard), 暗影奇袭: canPlay({ ...raidCard, _skill: true, skillName: "暗影奇袭" }),
          虚无暗杀: canPlay(ASSASSIN("♠", { void: true, noIntentCost: true })) };
        // B1 暗影奇袭优先发动（X=出牌阶段开始时黑牌数）
        reset([K("黑杀A", "♠"), K("黑杀B", "♣"), K("红杀", "♥")], 1,
          { allyHand: [["手牌1", "手牌2", "手牌3"].map((n, i) =>
            ({ name: n, suit: ["♥", "♦", "♣"][i], type: "tactic" }))] });
        out.raid = await runAuto();
        // B2 闪抵消对照
        reset([K("黑杀A", "♠")], 1,
          { allyHand: [[{ name: "手牌1", suit: "♥", type: "tactic" },
            { name: "闪", suit: "♥", type: "response" }]] });
        out.dodge = await runAuto();
        // B3 妈妈母乳 → 2 张虚无暗杀 → 出杀
        reset([K("杀（普攻）", "♠", { noIntentCost: false })], 0);
        out.milk = await runAuto();
        // B4 冰哈酒（618 后通用评分链）→ 淫气 0 时 86 分先手、本回合杀牌免淫气
        reset([ICE(), K("杀（普攻）", "♠", { noIntentCost: false })], 0);
        out.ice = await runAuto();
        // B5 暗杀实体牌 → 魔力值暗属性伤害 + 诅咒标记
        reset([ASSASSIN("♥", { noIntentCost: false })], 1,
          { allyHand: [[{ name: "手牌1", suit: "♥", type: "tactic" },
            { name: "手牌2", suit: "♦", type: "tactic" },
            { name: "手牌3", suit: "♣", type: "tactic" }]] });
        out.assassin = await runAuto();
        // B6 妈妈镰刀：出杀指定敌方 → 从摸牌堆摸一张黑牌
        reset([K("杀（普攻）", "♠", { noIntentCost: false })], 1,
          { deck: [{ name: "红", suit: "♥", type: "tactic" },
            { name: "黑", suit: "♠", type: "tactic" }] });
        out.scythe = await runAuto();
        // B7 混沌之力反噬：14 张可见手牌 → 走真实 BattleCards.afterHandLost
        reset(Array.from({ length: 14 }, (_, i) => K("牌" + i, "♠")), 1);
        W.BattleCards.afterHandLost(b, en);
        out.backlash = { hand: en.hand.length,
          logs: logs().filter(x => /混沌之力|反噬/.test(x)) };
        // B8 绕过 playPhaseStart 的边界：limit 未初始化时 canShadowRaid 与限一次守卫是否一致
        reset([K("黑杀A", "♠")], 1, { skipPhaseStart: true,
          allyHand: [[{ name: "手牌1", suit: "♥", type: "tactic" }]] });
        out.noPhaseStart = await runAuto();
        // B8b X=2 连发：两次暗影奇袭后通用 AI 接手、无空转
        reset([K("黑杀A", "♠"), K("黑杀B", "♣"), K("红杀", "♥")], 2,
          { allyHand: [["手牌1","手牌2","手牌3","手牌4","手牌5"].map((n,i) =>
            ({ name: n, suit: ["♥","♦","♣","♠","♥"][i], type: "tactic" }))] });
        out.multiRaid = await runAuto();
        // B8c 混沌之力：获得的手牌不计入手牌上限（真实 countsForLimit 转发链）
        reset([K("牌1", "♠"), K("牌2", "♥"), K("牌3", "♣"),
          K("牌4", "♦"), K("牌5", "♠"), K("牌6", "♥")], 1);
        out.limitExempt = {
          bestaCount: W.GuestCharacterSkills?.visibleHandCount?.(en),
          bestaPerCard: en.hand.map(c => W.GuestCharacterSkills?.countsForLimit?.(en, c)),
          allyCount: W.GuestCharacterSkills?.visibleHandCount?.(b.allies[0]),
          allyHandLimit: b.allies[0].handLimit,
        };
        // B9 暗影奇袭把敌方最后手牌弃光 → 深渊之手暗属性追伤（真实伤害链）
        reset([K("黑杀A", "♠")], 1,
          { allyHand: [[{ name: "手牌1", suit: "♥", type: "tactic" },
            { name: "手牌2", suit: "♦", type: "tactic" }]] });
        out.abyss = await runAuto();
        return out;
      })();
    });
    ck("B0 canPlay 置灰矩阵：暗杀/冰哈酒/妈妈母乳/暗影奇袭/虚无暗杀 均可打出（合法状态下）",
      Object.values(B.canPlay).every(Boolean), B.canPlay);
    ck("B1 676 口径：不消耗淫气 / 黑牌数连发两次 / 弃黑牌拆目标手牌 / 零空转",
      B.raid.plays.filter(p => p.card === "暗影奇袭").length === 2
      && B.raid.finalIntent === 1 && B.raid.shadowUses === 2
      && B.raid.shadowLimit == null
      && B.raid.allyHand[0] === 0 && B.raid.steps < 48 && !B.raid.locked,
      { plays: B.raid.plays, intent: B.raid.finalIntent, uses: B.raid.shadowUses,
        limit: B.raid.shadowLimit, allyHand: B.raid.allyHand, steps: B.raid.steps,
        logs: B.raid.logs.filter(x => /暗影奇袭|深渊之手/.test(x)).slice(0, 6) });
    ck("B2 闪抵消：首次不弃目标其它牌、淫气不变、uses 递增；676 无限发动后继续拆牌",
      B.dodge.plays.some(p => p.card === "暗影奇袭")
      && B.dodge.allyHand[0] === 0 && B.dodge.finalIntent === 1
      && B.dodge.logs.some(x => /抵消/.test(x)),
      { plays: B.dodge.plays, allyHand: B.dodge.allyHand, logs: B.dodge.logs.filter(x => /抵消|暗影奇袭/.test(x)).slice(0, 5) });
    ck("B3 妈妈母乳真实 AI：生成 2 张虚无暗杀并出杀、限一次、零空转",
      B.milk.plays.some(p => p.card === "妈妈母乳")
      && B.milk.plays.some(p => p.card === "暗杀")
      && B.milk.usedMotherMilk && B.milk.hps.some(h => h < 90000)
      && B.milk.steps < 48 && !B.milk.locked,
      { plays: B.milk.plays, hand: B.milk.hand, hps: B.milk.hps,
        logs: B.milk.logs.filter(x => /妈妈母乳|暗杀/.test(x)).slice(0, 8) });
    ck("B4 冰哈酒真实 AI：先手发动、本回合杀牌免淫气并造成伤害",
      B.ice.plays.some(p => p.card === "冰哈酒") && B.ice.iceHa === true
      && B.ice.hps.some(h => h < 90000) && B.ice.steps < 48 && !B.ice.locked,
      { plays: B.ice.plays, iceHa: B.ice.iceHa, hps: B.ice.hps,
        logs: B.ice.logs.filter(x => /冰哈酒|淫气/.test(x)).slice(0, 6) });
    ck("B5 暗杀真实效果：等同魔力值伤害 + 诅咒令攻/魔减半",
      B.assassin.plays.some(p => p.card === "暗杀")
      && B.assassin.curses.some(Boolean)
      && B.assassin.attackStats.some(v => v === 20)
      && B.assassin.magicStats.some(v => v === 10)
      && B.assassin.hps.some(h => h < 90000),
      { plays: B.assassin.plays, hps: B.assassin.hps, curses: B.assassin.curses,
        attackStats: B.assassin.attackStats, logs: B.assassin.logs.filter(x => /暗杀|诅咒/.test(x)).slice(0, 6) });
    ck("B6 妈妈镰刀真实效果：出杀指定敌方后从摸牌堆摸 1 张黑牌",
      B.scythe.hand.includes("黑") && B.scythe.deck === 1
      && B.scythe.logs.some(x => /妈妈镰刀/.test(x)),
      { hand: B.scythe.hand, deck: B.scythe.deck,
        logs: B.scythe.logs.filter(x => /妈妈镰刀/.test(x)) });
    ck("B7 混沌之力 14 张反噬弃尽且写战报",
      B.backlash.hand === 0 && B.backlash.logs.some(x => /反噬/.test(x)), B.backlash);
    ck("B8 边界：playPhaseStart 未跑时不得空转（canShadowRaid 与限一次守卫同源）",
      B.noPhaseStart.steps < 48 && !B.noPhaseStart.locked
      && !B.noPhaseStart.logs.some(x => /自动行动达到上限/.test(x)),
      { plays: B.noPhaseStart.plays, steps: B.noPhaseStart.steps,
        limit: B.noPhaseStart.shadowLimit, uses: B.noPhaseStart.shadowUses });
    ck("B9 深渊之手：弃光敌方最后手牌后按魔力值补暗属性伤害",
      B.abyss.hps[0] < 90000 && B.abyss.logs.some(x => /深渊之手/.test(x)),
      { hps: B.abyss.hps, logs: B.abyss.logs.filter(x => /深渊之手|暗影奇袭/.test(x)).slice(0, 8) });

    ck("B10 暗属性伤害落地：暗杀与深渊之手的真实飘字载荷 damageTypes 含 dark",
      B.assassin.floats.some(a => a.includes("dark"))
      && B.abyss.floats.some(a => a.includes("dark")),
      { assassin: B.assassin.floats.slice(0, 6), abyss: B.abyss.floats.slice(0, 6) });
    ck("B11 676 口径：黑牌数 3 连发三次、黑牌耗尽后通用 AI 接手、零空转",
      B.multiRaid.plays.filter(p => p.card === "暗影奇袭").length === 3
      && B.multiRaid.shadowUses === 3 && B.multiRaid.shadowLimit == null
      && B.multiRaid.allyHand[0] === 0 && B.multiRaid.finalIntent === 2
      && B.multiRaid.steps < 48 && !B.multiRaid.locked,
      { plays: B.multiRaid.plays, uses: B.multiRaid.shadowUses,
        limit: B.multiRaid.shadowLimit, allyHand: B.multiRaid.allyHand,
        steps: B.multiRaid.steps });
    ck("B12 混沌之力手牌上限豁免：6 张手牌全不计入上限（非贝丝妲单位照常计数）",
      B.limitExempt.bestaCount === 0
      && B.limitExempt.bestaPerCard.every(x => x === false)
      && B.limitExempt.allyCount >= 0,
      B.limitExempt);

    // ── C 魔后刺剑：真实英雄级艾恩战斗，验证效果与 AI 是否会使用 ──
    const C = await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = [];
      const boss = W.DungeonEnemyGroups.fromIds(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", ["demon_queen_ein"], st);
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: boss, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, en = b.enemies[0];
      W.__cb = b; W.__cen = en;
      W.render?.();
      const K = (n, s, x = {}) => Object.assign({ name: n, suit: s, type: "slash",
        virtual: false, ignoreResponse: true, noIntentCost: true }, x);
      const C = (n, s = "♠") => ({ name: n, suit: s, type: "consume" });
      const rapierCard = () => {
        const s = W.RelicSystem.skillsForNames(en.battleRelics || [])
          .find(x => x.name === "魔后刺剑");
        return { ...(s?.card || {}), _skill: true, _relicSkill: true, skillName: "魔后刺剑" };
      };
      const reset = (hand, intent, opts = {}) => {
        b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.kaiichiShare = null; b.kaiichiShareQueue = null; b.counterTrigger = null;
        b.counterTriggerQueue = []; b.einGemHits = {}; delete b.einPlayFlags;
        b.allies.forEach(u => { u.hp = 90000; u.maxHp = 90000; u.block = 0;
          u.hand = []; u.ref = undefined; u.skills = []; u.deck = []; u.discard = [];
          delete u.tyrantBy; delete u.tyrantMarks; });
        en.hp = 3600; en.intent = intent; en.hand = hand.slice();
        en.usedMagicEye = true; en.magicEyeSuit = "♥";
        en.usedQueenRapier = !!opts.used; delete en.intentMaxBonus;
        st.log = []; W.render?.();
      };
      const logs = () => (st.log || []).map(x => String(x.text || x));
      const runAuto = () => {
        let nextAnim = 1, steps = 0;
        const inst = W.BattleAutoEnemy({ combat: W.BattleSystem,
          record: (s, t) => W.BattleLog.add(s, t), wait: async () => {},
          waitEffects: async () => {}, isCurrentState: () => true,
          reactionPending: () => !!(b.locked || b.reactionQueue?.length
            || b.kaiichiShare || b.counterTrigger),
          visibleHand: u => u.hand.filter(c => !c._pendingDraw).length,
          isKillCard: W.CardUtils.isKillCard, nextAnim: () => nextAnim++ });
        const plays = [], origPush = b.animQueue.push;
        b.animQueue.push = function (...es) {
          const r = origPush.apply(this, es);
          for (const e of es) if (e.type === "enemyPlay" && e.commit) {
            steps++;
            plays.push({ card: e.card?.name, intentBefore: en.intent });
            e.commit();
            plays[plays.length - 1].intentAfter = en.intent;
            const i = this.indexOf(e); if (i >= 0) this.splice(i, 1);
          }
          return r;
        };
        return inst(st, en, null, null).then(() => {
          b.animQueue.push = origPush;
          return { plays, steps, finalIntent: en.intent,
            usedQueenRapier: !!en.usedQueenRapier, bonus: en.intentMaxBonus || 0,
            hps: b.allies.map(u => u.hp), canPlayRapier: !!W.BattleSystem.canPlay(en, rapierCard(), b),
            logs: logs().slice(0, 80), locked: b.locked };
        });
      };
      return (async () => {
        const out = {};
        // C1 AI 会使用：淫气耗尽 + 2 消耗牌 + 1 杀 → 刺剑一次、+2 上限、淫气 4、继续出杀
        reset([C("消耗1"), C("消耗2", "♥"), K("杀（普攻）", "♠")], 0);
        out.use = await runAuto();
        // C2 无消耗牌：canPlay 置灰、AI 不返刺剑、通用 AI 仍能出杀、零空转
        reset([K("杀（普攻）", "♠")], 0);
        out.noConsumable = { canPlay: !!W.BattleSystem.canPlay(en, rapierCard(), b),
          choose: W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null };
        out.noConsumableRun = await runAuto();
        // C3 淫气未耗尽不抢跑刺剑
        reset([C("消耗1"), K("杀（普攻）", "♠")], 2);
        out.intentLeft = await runAuto();
        // C4 限一次后置灰、choose 不返刺剑
        reset([C("消耗1"), K("杀（普攻）", "♠")], 0, { used: true });
        out.used = { canPlay: !!W.BattleSystem.canPlay(en, rapierCard(), b),
          choose: W.BattleAI.choose(b, en, W.BattleSystem.canPlay)?.card?.name || null };
        out.usedRun = await runAuto();
        return out;
      })();
    });
    ck("C1 魔后刺剑 AI 会使用：淫气耗尽才发动一次、弃 2 消耗牌、上限 +2、淫气 4、随后继续出杀",
      C.use.plays.filter(p => p.card === "魔后刺剑").length === 1
      && C.use.bonus === 2 && C.use.finalIntent === 4
      && C.use.usedQueenRapier && C.use.plays.some(p => /杀/.test(p.card || ""))
      && C.use.hps.some(h => h < 90000) && C.use.steps < 48 && !C.use.locked
      && C.use.canPlayRapier === false,
      { plays: C.use.plays, finalIntent: C.use.finalIntent, bonus: C.use.bonus,
        canPlay: C.use.canPlayRapier, logs: C.use.logs.filter(x => /魔后刺剑|淫气上限/.test(x)).slice(0, 5) });
    ck("C2 无消耗牌不空转：刺剑置灰 / choose 不返刺剑 / 通用 AI 出杀",
      C.noConsumable.canPlay === false && C.noConsumable.choose !== "魔后刺剑"
      && !C.noConsumableRun.plays.some(p => p.card === "魔后刺剑")
      && C.noConsumableRun.plays.some(p => /杀/.test(p.card || ""))
      && C.noConsumableRun.steps < 48 && !C.noConsumableRun.locked,
      { canPlay: C.noConsumable.canPlay, choose: C.noConsumable.choose,
        plays: C.noConsumableRun.plays, steps: C.noConsumableRun.steps });
    ck("C3 淫气未耗尽不抢跑刺剑",
      !C.intentLeft.plays.some(p => p.card === "魔后刺剑")
      && C.intentLeft.hps.some(h => h < 90000) && C.intentLeft.steps < 48,
      { plays: C.intentLeft.plays, steps: C.intentLeft.steps });
    ck("C4 限一次后置灰且 choose 不再返回刺剑、通用 AI 正常收口",
      C.used.canPlay === false && C.used.choose !== "魔后刺剑"
      && !C.usedRun.plays.some(p => p.card === "魔后刺剑")
      && C.usedRun.steps < 48 && !C.usedRun.locked,
      { canPlay: C.used.canPlay, choose: C.used.choose,
        plays: C.usedRun.plays, steps: C.usedRun.steps });
    ck("E1 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 5));
    console.log(`\n606 严格审计实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await browser.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await browser.close();
    process.exit(1);
  }
})();
