// 337 浏览器实机：真实 publish bundle 装配 → 夏娃重刃数据表 / BOSS 单人池 /
// 两张新卡图 DOM 加载 / 未压缩素材 / 三技能与两饰品挂点 / 大乱杀双响应判据 /
// 撕裂伤口翻倍 / 额外回合 / 拳斗杀护甲 / 魔王名器弃牌轨迹 /
// 340 迅捷螳螂刀玩家手动指定额外目标（逻辑层 + 真实 DOM 点击） /
// 341 组合伤害 / 战报实摸数 / 残留标记污染 三处修复的真实 bundle 回归。
// 对应 QA 目录登记项 test-tenri-eva-live.js。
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
  const out = await page.evaluate(async () => {
    const W = window, G = W.GameDataCards, E = W.GameDataTenriInstituteEnemies;
    const boss = (E || []).find(e => e.id === "tenri_eva");
    const cards = (G?.eliteCards || []).filter(c => c.enemy === "tenri_eva");
    const names = [...new Set(cards.map(c => c.name))];
    const art = W.CardArt;
    const arts = names.map(n => art?.url?.({ name: n, type: "slash" }));
    // 注意：不能把 loadImg 直接交给 map —— 回调第 2 参是 index，
    // 会被当成 expect 尺寸，导致 384×384 卡图恒判失败。
    const loadImg = (url, expect = 384) => new Promise(res => {
      if (!url) return res(false);
      const im = new Image();
      im.onload = () => res(im.naturalWidth === expect && im.naturalHeight === expect);
      im.onerror = () => res(false);
      im.src = url;
    });
    const artOk = await Promise.all(arts.map(u => loadImg(u, 384)));
    const portrait = await loadImg(boss?.art, 1024);
    // vm 式跑三技能（用真实模块，不重新实现）
    const S = W.TenriEvaSkills;
    const eva = { id: "tenri_eva", ai: "tenri_eva", uid: "e1", name: "夏娃重刃",
      side: "enemy", hp: 900, maxHp: 900, intent: 0, block: 0, hand: [], discard: [],
      stats: { attack: 60, magic: 45, bloodlust: 2 },
      skills: boss?.skills || [] };
    const foe = (uid, hp) => ({ uid, name: uid, side: "ally", hp, maxHp: 1000,
      hand: [], stats: { attack: 10 }, block: 0 });
    const state = { battle: { allies: [foe("a1", 1000), foe("a2", 400)],
      enemies: [eva], roundOrder: ["e1", "a1"], roundIndex: 1, roundNo: 2, turn: 3 } };
    const slash = { name: "杀", type: "slash", suit: "♠" };
    const tearWounded = S?.modifyOutgoingDamage?.(state, eva, state.battle.allies[1], 60, slash);
    const tearFull = S?.modifyOutgoingDamage?.(state, eva, state.battle.allies[0], 60, slash);
    const n0 = state.battle.roundOrder.length;
    S?.afterCardPlayed?.(state, eva, null, { ...slash });
    S?.endTurn?.(state, eva, { damage: () => ({ hpLoss: 60 }) });
    const extraTurn = state.battle.roundOrder.length === n0 + 1;
    const suppress = !!S?.suppressesResponse?.(state, eva, slash);
    delete state.battle.tenriEvaExtraTurnUid;
    // 响应规则：1 张单体杀 + 1 张闪
    const canRespondSlash = W.CardUtils.canRespondTo({ slashAndDodge: true },
      { name: "杀", type: "slash" });
    const canRespondDodge = W.CardUtils.canRespondTo({ slashAndDodge: true },
      { name: "闪", type: "response" });
    const canRespondOther = W.CardUtils.canRespondTo({ slashAndDodge: true },
      { name: "蓄力", type: "tactic" });
    state.battle.played = [];
    eva.hand = [{ name: "愈魔瓶", type: "consume" }, { name: "杀", type: "slash" }];
    eva.intent = 0; eva.usedEvaMasterworkTurn = null;
    S?.useMasterwork?.(state, eva, { evaMasterwork: true },
      { draw: (_u, n) => n });
    // ---- 338 复核：真实 useCard 逐项验证两张新卡效果与淫气 ----
    const st = W.state, B = st.battle;
    const respKill = () => ({ name: "杀（普攻）", type: "slash", suit: "♣" });
    const respDodge = () => ({ name: "闪", type: "response", suit: "♥" });
    const liveReset = (hand, intent = 2, targetBlock = 0) => {
      B.animQueue = []; B.played = []; B.floats = []; B.locked = false;
      B.phase = 4; B.turn = 3; B.manualDodge = null; B.pendingTargetUid = null;
      B.pendingTargetUids = null; B.combo = 0; B.selectedCardIndex = null;
      B.selectedSkillCard = null; st.settings.manualResponse = false; st.log = [];
      B.allies.concat(B.enemies).forEach(u => {
        u.hp = u.maxHp = 1000; u.statuses = []; u.skills = []; u.battleRelics = [];
        u.noResponse = false; u.tempAttack = 0; u.tempMagic = 0; u.block = 0;
        u.deck = []; u.discard = []; u.consumed = []; u.hand = [];
        u.pakikiDream = null; u.pakikiSensitive = 0; u.pakikiFood = false;
        u.playedSlashThisTurn = false; u.usedEvaMasterworkTurn = null;
      });
      const a = B.allies[0], e = B.enemies[0];
      a.stats = { attack: 60, magic: 45, speed: 50, maxHp: 1000,
        bloodlust: 2, handLimit: 5 };
      a.intent = intent; a.block = 0; e.block = targetBlock; e.hand = hand;
      return { a, e };
    };
    const tpl2 = n => (G.eliteCards || []).find(c => c.name === n);
    const liveRun = (name, hand, intent = 2, targetBlock = 0) => {
      const { a, e } = liveReset(hand, intent, targetBlock);
      const card = { ...(tpl2(name) || {}), suit: "♠" };
      a.hand = [card];
      const before = { intent: a.intent, block: a.block, hp: e.hp, eblock: e.block };
      let threw = null;
      try { W.BattleSystem.useCard(st, a, e, card); }
      catch (err) { threw = String(err.message || err); }
      return { before, after: { intent: a.intent, block: a.block },
        hpLoss: before.hp - e.hp, eblockLoss: before.eblock - e.block,
        dodged: st.log.some(t => /抵消一次伤害|自动打出1张杀\+1张闪/.test(String(t))),
        threw };
    };
    const lf = liveRun("拳斗杀", []), lfArm = liveRun("拳斗杀", [], 2, 30);
    const lr = liveRun("大乱杀", []), lrBoth = liveRun("大乱杀", [respKill(), respDodge()]);
    const lrOne = liveRun("大乱杀", [respDodge()]);
    const gates = ["拳斗杀", "大乱杀"].map(n => {
      const { a } = liveReset([], 0);
      const c = { ...(tpl2(n) || {}), suit: "♠" };
      a.hand = [c];
      return W.BattleSystem.canPlay(a, c, B);
    });
    const mw = (() => {
      const { a } = liveReset([], 2);
      const c = { name: "魔王名器", type: "tactic", evaMasterwork: true, targetless: true };
      a.hand = [{ name: "愈魔瓶", type: "consume", suit: "♣" }, c];
      a.battleRelics = ["魔王名器"];
      const atFull = W.BattleSystem.canPlay(a, c, B);
      a.hand = [c];
      return { atFull, noConsume: W.BattleSystem.canPlay(a, c, B) };
    })();
    // 340：玩家侧改为手动指定额外目标；敌方 AI / 直接结算仍自动采样（337 口径）。
    // 用真实选目标链路 selectCard → chooseTarget(...) → playSelectedCard，不绕过 UI 层。
    const mantisCases = (() => {
      const orig = B.enemies.slice();
      const reset = (n, relic) => {
        B.animQueue = []; B.played = []; B.floats = []; B.locked = false;
        B.phase = 4; B.turn = 3; B.manualDodge = null; B.pendingTargetUid = null;
        B.pendingTargetUids = null; B.combo = 0; B.selectedCardIndex = null;
        B.selectedSkillCard = null; B.mantisExtraPickable = false;
        st.settings.manualResponse = false; st.log = [];
        B.enemies = Array.from({ length: n }, (_, i) => ({
          ...(orig[0] || {}), uid: "m" + i, name: "m" + i, side: "enemy",
          hp: 1000, maxHp: 1000, block: 0, hand: [], statuses: [],
          battleRelics: [], intent: 2, skills: [], deck: [], discard: [], consumed: [],
          stats: { ...((orig[0] || {}).stats || {}) },
        }));
        B.allies.concat(B.enemies).forEach(u => {
          u.hp = u.maxHp = 1000; u.block = 0; u.hand = []; u.statuses = [];
          u.battleRelics = []; u.intent = 2; u.deck = []; u.discard = []; u.consumed = [];
          u.noResponse = false; u.tempAttack = 0; u.tempMagic = 0; u.skills = [];
          u.playedSlashThisTurn = false; u.usedEvaMasterworkTurn = null;
        });
        const a = B.allies[0];
        a.stats = { attack: 60, magic: 45, speed: 50, maxHp: 1000,
          bloodlust: 2, handLimit: 5 };
        a.intent = 2; a.battleRelics = relic ? ["迅捷螳螂刀"] : [];
        const c = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
        a.hand = [c];
        return { a, c };
      };
      const collect = before => ({
        loss: B.enemies.map((u, i) => before[i] - u.hp),
        logs: (st.log || []).map(String),
        chained: (st.log || []).some(t => /迅捷螳螂刀触发/.test(String(t))),
        extra: (st.log || []).map(String).find(t => /额外指定/.test(t)) || "",
        pickable: !!B.mantisExtraPickable,
        intentLeft: B.allies[0].intent,
      });
      const player = (n, relic, uids) => {
        const { a } = reset(n, relic);
        const selected = W.BattleSystem.selectCard(st, 0);
        const pickable = !!B.mantisExtraPickable;
        const chooses = uids.map(uid => W.BattleSystem.chooseTarget(st, uid));
        const uidsAtConfirm = B.pendingTargetUids ? B.pendingTargetUids.slice() : null;
        const before = B.enemies.map(u => u.hp);
        const played = W.BattleSystem.playSelectedCard(st);
        return { selected, pickableAtSelect: pickable, chooses, uidsAtConfirm,
          played, ...collect(before) };
      };
      const direct = (n, relic) => {
        const { a, c } = reset(n, relic);
        const before = B.enemies.map(u => u.hp);
        W.BattleSystem.useCard(st, a, B.enemies[0], c);
        return collect(before);
      };
      const toggle = (() => {
        reset(3, true);
        W.BattleSystem.selectCard(st, 0);
        W.BattleSystem.chooseTarget(st, "m0");
        W.BattleSystem.chooseTarget(st, "m0");
        return { uids: B.pendingTargetUids ? B.pendingTargetUids.slice() : null,
          pendingUid: B.pendingTargetUid || null };
      })();
      const fn = W.TenriEvaSkills?.mantisExtraPickable;
      const judgement = (() => {
        const { a, c } = reset(3, true);
        const onPlayer = !!fn?.(st, a, c);
        const onEnemy = !!fn?.(st, { ...B.enemies[0], side: "enemy", ai: undefined }, c);
        const lone = reset(1, true);
        const onLone = !!fn?.(st, lone.a, lone.c);
        const bare = reset(3, false);
        const onNoRelic = !!fn?.(st, bare.a, bare.c);
        return { onPlayer, onEnemy, onLone, onNoRelic };
      })();
      const ui = (() => {
        const { a } = reset(3, true);
        const tipCtx = () => ({ battle: B, pickedCard: a.hand[0], soulNeed: 2,
          handChoice: false });
        W.BattleSystem.selectCard(st, 0);
        W.BattleSystem.chooseTarget(st, "m0");
        const tipMain = W.UISelectionTip?.tip?.(tipCtx()) || "";
        W.BattleSystem.chooseTarget(st, "m1");
        const tipExtra = W.UISelectionTip?.tip?.(tipCtx()) || "";
        if (W.render) W.render();
        return { tipMain, tipExtra,
          marks: [...document.querySelectorAll(".target-mark")].map(e => e.textContent.trim()),
          confirmDisabled: document.querySelector("[data-confirm-target]")?.disabled ?? null };
      })();
      const out = {
        two: player(3, true, ["m0", "m1"]),
        onlyMain: player(3, true, ["m0"]),
        replace: player(3, true, ["m0", "m1", "m2"]),
        toggle, lone: player(1, true, ["m0"]),
        noRelic: player(3, false, ["m0"]),
        ai: direct(3, true), judgement, ui,
      };
      W.__mantisSetup = reset;   // 供下方真实 DOM 点击段复用（同一页面上下文）
      B.enemies = orig;
      return out;
    })();
    // 341：三处真 BUG 的真实 publish bundle 回归（组合 / 战报 / 残留标记）。
    const audit341 = (() => {
      const origE = B.enemies.slice(), origA = B.allies.slice();
      const R = {};
      // ① 千影杀（技能伤害载荷）+ 撕裂伤口：满血起手 2 段应 = 120，不再 180/240。
      R.shadow = (() => {
        W.__mantisSetup(1, false);
        W.BattleEffects?.recover?.(st);
        B.allies = [B.allies[0]];
        const eva = B.enemies[0];
        eva.ref = "tenri_eva";
        eva.skills = [{ name: "撕裂伤口" }, { name: "魔王千影杀" }];
        eva.stats = { ...(eva.stats || {}), attack: 60, magic: 45 };
        eva.evaSlashThisTurn = 2;
        st.log = [];
        const before = B.allies.map(u => u.hp);
        W.TenriEvaSkills.endTurn(st, eva,
          { damage: W.BattleSystem.damage, draw: W.BattleSystem.draw });
        return { before, after: B.allies.map(u => u.hp),
          loss: before[0] - B.allies[0].hp,
          logs: (st.log || []).filter(t => /千影杀|撕裂伤口/.test(String(t)))
            .map(String).slice(0, 8) };
      })();
      // ② 敌方 AI 复用带旧手动标记的牌：应忽略旧 uid，仍自动采样一名额外目标。
      R.stale = (() => {
        W.__mantisSetup(2, false);
        W.BattleEffects?.recover?.(st);
        const base = B.allies[0];
        B.allies = [base, { ...base, uid: "ally2", name: "ally2",
          hp: 1000, maxHp: 1000, block: 0, hand: [] }];
        const foe = B.enemies[0];
        foe.battleRelics = ["迅捷螳螂刀"];
        foe.stats = { ...(foe.stats || {}), attack: 60 };
        const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
        card._evaMantisPlayerChoice = true;
        card._evaMantisExtraUid = "已阵亡的旧uid";
        st.log = [];
        const before = B.allies.map(u => u.hp);
        W.BattleSystem.useCard(st, foe, B.allies[0], card);
        return { before, after: B.allies.map(u => u.hp),
          logs: (st.log || []).filter(t => /迅捷螳螂刀|造成/.test(String(t)))
            .map(String).slice(0, 8) };
      })();
      // ③ 牌库空且屏蔽重洗：弃 2 张、实摸 0 张，战报必须写「摸0张牌」。
      R.mw = (() => {
        W.__mantisSetup(1, false);
        W.BattleEffects?.recover?.(st);
        const a = B.allies[0];
        a.battleRelics = ["魔王名器"];
        a.hand = [{ name: "愈魔瓶", type: "consume" },
          { name: "物资补给", type: "consume" }];
        a.deck = []; a.discard = []; a.consumed = [];
        a.intent = 0; a.usedEvaMasterworkTurn = null;
        B.turn = 21;
        const pile = W.BattlePileStats, old = pile?.reshuffle;
        if (pile) pile.reshuffle = () => {};
        st.log = [];
        W.TenriEvaSkills.useMasterwork(st, a,
          { name: "魔王名器", evaMasterwork: true, targetless: true },
          { draw: W.BattleSystem.draw, damage: W.BattleSystem.damage });
        if (pile && old) pile.reshuffle = old;
        return { logs: (st.log || []).map(String).filter(t => /魔王名器/.test(t)),
          handNames: a.hand.map(c => c.name), intent: a.intent };
      })();
      // ④ 玩家重洗回带旧标记的牌：本次只选主目标应重写标记、不追加旧目标。
      R.stalePlayer = (() => {
        W.__mantisSetup(3, true);
        W.BattleEffects?.recover?.(st);
        const a = B.allies[0];
        const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
        card._evaMantisPlayerChoice = true;
        card._evaMantisExtraUid = "m2";
        a.hand = [card];
        W.BattleSystem.selectCard(st, 0);
        const pickableAfterSelect = !!B.mantisExtraPickable;
        W.BattleSystem.chooseTarget(st, "m0");
        const uids = B.pendingTargetUids ? B.pendingTargetUids.slice() : null;
        const before = B.enemies.map(u => u.hp);
        W.BattleSystem.playSelectedCard(st);
        return { pickableAfterSelect, uids,
          flags: { choice: card._evaMantisPlayerChoice, uid: card._evaMantisExtraUid },
          before, after: B.enemies.map(u => u.hp),
          logs: (st.log || []).filter(t => /迅捷螳螂刀|造成/.test(String(t)))
            .map(String).slice(0, 8) };
      })();
      B.enemies = origE; B.allies = origA;
      return R;
    })();
    // 342：牌对象标记残留 + 螳螂刀连锁伤害基数，真实 publish bundle 回归。
    const audit342 = (() => {
      const R = {};
      const allyStats = () => ({ attack: 60, magic: 45, speed: 50,
        maxHp: 1000, bloodlust: 2, handLimit: 5 });
      // ① 同一张杀牌重洗回手后第二次使用，千影杀仍计满 2 段。
      R.reuse = (() => {
        W.__mantisSetup(1, false);
        W.BattleEffects?.recover?.(st);
        const eva = B.enemies[0];
        eva.ref = "tenri_eva";
        eva.skills = [{ name: "撕裂伤口" }, { name: "魔王千影杀" }];
        eva.stats = { ...(eva.stats || {}), attack: 60, magic: 45 };
        eva.evaSlashThisTurn = 0;
        const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
        eva.hand = [card]; eva.intent = 2; st.log = [];
        W.BattleSystem.useCard(st, eva, B.allies[0], card);
        const n1 = eva.evaSlashThisTurn;
        eva.hand = [card]; eva.intent = 2; B.turn += 1; // 重洗 / 额外回合再打出
        W.BattleSystem.useCard(st, eva, B.allies[0], card);
        return { n1, n2: eva.evaSlashThisTurn, flagged: !!card._evaCounted };
      })();
      // ② 魔力口径单体杀：主目标与额外目标同为魔力 45，不再 45/60。
      R.magic = (() => {
        W.__mantisSetup(2, false);
        W.BattleEffects?.recover?.(st);
        const a = B.allies[0];
        a.battleRelics = ["迅捷螳螂刀"]; a.stats = allyStats(); a.intent = 2;
        const card = { name: "魔杀", type: "slash", suit: "♠",
          scale: "magic", attackType: "magic" };
        a.hand = [card]; st.log = [];
        const before = B.enemies.map(u => u.hp);
        W.BattleSystem.useCard(st, a, B.enemies[0], card);
        return { loss: B.enemies.map((u, i) => before[i] - u.hp),
          logs: (st.log || []).filter(t => /螳螂刀/.test(String(t))).map(String) };
      })();
      // ③ 同一次出牌多段结算只写一条触发战报（双重打杀）。
      R.dedup = (() => {
        W.__mantisSetup(2, false);
        W.BattleEffects?.recover?.(st);
        const a = B.allies[0];
        a.battleRelics = ["迅捷螳螂刀"]; a.stats = allyStats(); a.intent = 2;
        const card = { name: "双重打杀", type: "slash", suit: "♠",
          scale: "attack", gatlingRepeats: 2 };
        a.hand = [card]; st.log = [];
        W.BattleSystem.useCard(st, a, B.enemies[0], card);
        return { count: (st.log || []).filter(t => /迅捷螳螂刀触发/.test(String(t))).length };
      })();
      return R;
    })();
    // 343：按目标判定的饰品（名刀鬼切按血量 / 圣鹰剑按同目标标记）不能随
    // 主目标的 amount 串给螳螂刀的额外目标，真实 bundle 端到端回归。
    const audit343 = (() => {
      const R = {};
      const setup = relics => {
        W.__mantisSetup(2, false);
        W.BattleEffects?.recover?.(st);
        const a = B.allies[0];
        a.battleRelics = relics.slice();
        a.stats = { attack: 60, magic: 45, speed: 50, maxHp: 1000,
          bloodlust: 2, handLimit: 5 };
        a.intent = 2;
        return a;
      };
      const play = (hps, relics) => {
        const a = setup(relics);
        B.enemies.forEach((u, i) => { u.hp = hps[i]; });
        a.hand = [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }];
        st.log = [];
        W.BattleSystem.selectCard(st, 0);
        W.BattleSystem.chooseTarget(st, "m0");
        W.BattleSystem.chooseTarget(st, "m1");
        const before = B.enemies.map(u => u.hp);
        W.BattleSystem.playSelectedCard(st);
        return { loss: B.enemies.map((u, i) => before[i] - u.hp),
          logs: (st.log || []).filter(t =>
            /名刀鬼切|圣鹰剑|白色丝袜|螳螂刀/.test(String(t))).map(String).slice(0, 5) };
      };
      R.mainWounded = play([200, 1000], ["迅捷螳螂刀", "名刀鬼切"]);
      R.extraWounded = play([1000, 200], ["迅捷螳螂刀", "名刀鬼切"]);
      R.actorRelic = play([1000, 1000], ["迅捷螳螂刀", "艾尔拉娜白色丝袜"]);
      // 圣鹰剑：第一张只挂圣鹰剑打 m0 记录标记（不带螳螂刀，避免 m1 也被标记），
      // 第二张再挂螳螂刀，主 m0 翻倍、额外 m1 不是「同一个目标」不翻倍。
      R.holyEagle = (() => {
        const a = setup(["圣鹰剑"]);
        a.hand = [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }];
        st.log = [];
        W.BattleSystem.useCard(st, a, B.enemies[0], a.hand[0]);
        W.BattleEffects?.recover?.(st);
        const a2 = B.allies[0];
        a2.battleRelics = ["迅捷螳螂刀", "圣鹰剑"];
        a2.hand = [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }];
        a2.intent = 2; st.log = [];
        W.BattleSystem.selectCard(st, 0);
        W.BattleSystem.chooseTarget(st, "m0");
        W.BattleSystem.chooseTarget(st, "m1");
        const before = B.enemies.map(u => u.hp);
        W.BattleSystem.playSelectedCard(st);
        return { loss: B.enemies.map((u, i) => before[i] - u.hp),
          logs: (st.log || []).filter(t => /圣鹰剑|螳螂刀/.test(String(t)))
            .map(String).slice(0, 5) };
      })();
      return R;
    })();
    const live = { lf, lfArm, lr, lrBoth, lrOne, gates, mw, mantisCases,
      audit341, audit342, audit343 };
    return {
      boss: !!boss, bossType: boss?.type, stats: [boss?.hp, boss?.attack, boss?.magic,
        boss?.speed, boss?.bloodlust, boss?.handLimit, boss?.drawPerTurn, boss?.initialDraw],
      entrance: boss?.entrance, skillNames: (boss?.skills || []).map(s => s.name),
      hasBgm: !!boss?.bgm, cards: names, arts, artOk, portrait,
      relics: ["迅捷螳螂刀", "魔王名器"].map(n => !!W.GameDataFutureRelics?.[n]),
      hunt: !!W.BountyRewards?.hasHuntDrop?.("tenri_eva"),
      manual: !!W.ButlerManualProgress?.enemiesOf?.("tenri_institute", "boss")
        ?.some?.(e => e.id === "tenri_eva"),
      agg: !!S, tearWounded, tearFull, extraTurn, suppress,
      canRespondSlash, canRespondDodge, canRespondOther,
      masterworkHand: eva.hand.length, masterworkIntent: eva.intent,
      playedTrail: (state.battle.played || []).length,
      cardArtCount: Object.keys(art || {}).length,
      live: live,
    };
  });
  check("01 数据表含领主夏娃重刃，普通级 800/50/38/52、淫气2、手牌4、加成 1/1",
    out.boss && out.bossType === "boss" && JSON.stringify(out.stats)
      === JSON.stringify([800, 50, 38, 52, 2, 4, 1, 1]), out.stats);
  check("02 登场台词逐字一致、三技能齐备、专属 BGM 已挂",
    out.entrance === "老鼠进来了吗？看起来非常强呀，开始清理这群老鼠，她们要求一个都不放过，但是你这小哥哥很好看，留下来做我的玩具吧。"
    && ["撕裂伤口", "斯安威斯坦", "魔王千影杀"].every(n => out.skillNames.includes(n))
    && out.hasBgm);
  check("03 两张掉落牌进入 eliteCards，图鉴/商店可查",
    ["拳斗杀", "大乱杀"].every(n => out.cards.includes(n)), out.cards);
  check("04 两张新卡图 384×384 真实 DOM 加载成功，立绘加载成功",
    out.artOk.every(Boolean) && out.portrait,
    { arts: out.arts, artOk: out.artOk, portrait: out.portrait });
  check("05 两件饰品并入 GameDataFutureRelics，讨伐任务与管家手册自动纳入",
    out.relics.every(Boolean) && out.hunt && out.manual,
    { relics: out.relics, hunt: out.hunt, manual: out.manual });
  check("06 聚合层 TenriEvaSkills 在真实 bundle 中装配", out.agg);
  check("07 撕裂伤口：残血 60→120、满血保持 60", out.tearWounded === 120 && out.tearFull === 60,
    [out.tearWounded, out.tearFull]);
  check("08 斯安威斯坦：结束阶段插入额外回合并令实体杀不可响应",
    out.extraTurn && out.suppress);
  check("09 大乱杀响应判据：单体【杀】与【闪】可响应、其它牌不可",
    out.canRespondSlash && out.canRespondDodge && !out.canRespondOther);
  check("10 魔王名器：弃 1 张消耗牌、手牌剩 1、淫气重置至上限",
    out.masterworkHand === 1 && out.masterworkIntent === 2,
    [out.masterworkHand, out.masterworkIntent]);
  check("11 弃置的消耗牌在出牌区留下轨迹（327 口径）", out.playedTrail >= 1, out.playedTrail);
  check("13 拳斗杀真实 useCard：扣 1 点淫气、伤害=攻击力、护甲=生命+护甲伤害",
    out.live.lf.before.intent - out.live.lf.after.intent === 1
    && out.live.lf.hpLoss === 60 && out.live.lf.after.block === 60
    && out.live.lfArm.hpLoss + out.live.lfArm.eblockLoss === 60
    && out.live.lfArm.after.block === 60 && !out.live.lf.threw, out.live.lf);
  check("14 大乱杀真实 useCard：扣 1 点淫气、全体 105 复合伤害、1杀+1闪才抵消",
    out.live.lr.before.intent - out.live.lr.after.intent === 1
    && out.live.lr.hpLoss === 105 && !out.live.lr.dodged
    && out.live.lrBoth.hpLoss === 0 && out.live.lrBoth.dodged
    && out.live.lrOne.hpLoss === 105 && !out.live.lrOne.dodged,
    { all: out.live.lr, both: out.live.lrBoth, one: out.live.lrOne });
  check("15 淫气耗尽时两张新卡均置灰，不能白嫖",
    out.live.gates.every(g => g === false), out.live.gates);
  check("16 魔王名器：淫气充足也能发动，手牌无消耗牌时置灰",
    out.live.mw.atFull === true && out.live.mw.noConsume === false, out.live.mw);
  check("17 340 玩家手动：选主目标 m0 + 额外目标 m1，两人才各受 60 伤害",
    out.live.mantisCases.two.selected === true
    && out.live.mantisCases.two.pickableAtSelect === true
    && out.live.mantisCases.two.played === true
    && JSON.stringify(out.live.mantisCases.two.uidsAtConfirm) === JSON.stringify(["m0", "m1"])
    && JSON.stringify(out.live.mantisCases.two.loss) === JSON.stringify([60, 60, 0])
    && out.live.mantisCases.two.chained
    && /额外指定m1/.test(out.live.mantisCases.two.extra)
    && out.live.mantisCases.two.intentLeft === 1, out.live.mantisCases.two);
  check("18 只选主目标 = 主动放弃追加：只打 m0，系统不再替玩家随机补一个",
    JSON.stringify(out.live.mantisCases.onlyMain.uidsAtConfirm) === JSON.stringify(["m0"])
    && JSON.stringify(out.live.mantisCases.onlyMain.loss) === JSON.stringify([60, 0, 0])
    && !out.live.mantisCases.onlyMain.chained
    && out.live.mantisCases.onlyMain.extra === "", out.live.mantisCases.onlyMain);
  check("19 点第三名敌人只替换额外目标、不挤掉主目标（m0 + m2 受伤）",
    JSON.stringify(out.live.mantisCases.replace.uidsAtConfirm) === JSON.stringify(["m0", "m2"])
    && JSON.stringify(out.live.mantisCases.replace.loss) === JSON.stringify([60, 0, 60])
    && /额外指定m2/.test(out.live.mantisCases.replace.extra), out.live.mantisCases.replace);
  check("20 再次点击已选中的主目标 = 取消选择（toggle），不能无目标出牌",
    JSON.stringify(out.live.mantisCases.toggle.uids) === JSON.stringify([])
    && out.live.mantisCases.toggle.pendingUid === null, out.live.mantisCases.toggle);
  check("21 只剩一个敌人：不进入多选态、连锁不发动，但杀牌照常可出 / 扣 1 淫气 / 60 伤害",
    out.live.mantisCases.lone.pickable === false
    && out.live.mantisCases.lone.played === true
    && JSON.stringify(out.live.mantisCases.lone.loss) === JSON.stringify([60])
    && !out.live.mantisCases.lone.chained
    && out.live.mantisCases.lone.intentLeft === 1, out.live.mantisCases.lone);
  check("22 未佩戴螳螂刀：不进入多选态，只结算主目标",
    out.live.mantisCases.noRelic.pickable === false
    && JSON.stringify(out.live.mantisCases.noRelic.loss) === JSON.stringify([60, 0, 0])
    && !out.live.mantisCases.noRelic.chained, out.live.mantisCases.noRelic);
  check("23 敌方 AI / 直接结算仍自动采样追加一名额外目标（保持 337 口径）",
    out.live.mantisCases.ai.chained
    && out.live.mantisCases.ai.loss[0] === 60
    && out.live.mantisCases.ai.loss.filter(x => x === 60).length === 2
    && /额外指定m[12]/.test(out.live.mantisCases.ai.extra), out.live.mantisCases.ai);
  check("24 多选判据：玩家侧 + 佩戴 + ≥2 名存活敌方才开启，敌方 / 单敌人 / 未佩戴都关闭",
    out.live.mantisCases.judgement.onPlayer === true
    && out.live.mantisCases.judgement.onEnemy === false
    && out.live.mantisCases.judgement.onLone === false
    && out.live.mantisCases.judgement.onNoRelic === false,
    out.live.mantisCases.judgement);
  check("25 手牌区提示与头像标记：写明可不追加、区分「目标 / 额外」、确定按钮可用",
    out.live.mantisCases.ui.tipMain.includes("可再点另一名敌方")
    && out.live.mantisCases.ui.tipMain.includes("不选则只打主目标")
    && out.live.mantisCases.ui.tipExtra.includes("已指定主目标与额外目标")
    && out.live.mantisCases.ui.marks.includes("目标")
    && out.live.mantisCases.ui.marks.includes("额外")
    && out.live.mantisCases.ui.confirmDisabled === false, out.live.mantisCases.ui);

  // 26 真实 DOM 点击链路：点目标只选中、不自动出牌；点【确定使用】才结算两名目标。
  const dom = await (async () => {
    await page.evaluate(() => {
      const W = window, st = W.state;
      W.__mantisSetup(3, true);
      // 前半段直接调 useCard / playSelectedCard 会绕过动画收尾，残留
      // BattleEffects.runtime.animating=true 会让 [data-target] 的 onclick 被吞；
      // 用官方 recover 复位（与 cancel / restart 同一入口），再进入真实点击链路。
      W.BattleEffects?.recover?.(st);
      W.BattleSystem.selectCard(st, 0);
      W.__sbCount = 0;
      const origSelect = W.selectBattleTarget;
      W.selectBattleTarget = async function (uid) {
        W.__sbCount += 1;
        return origSelect.call(this, uid);
      };
      if (W.render) W.render();
    });
    const read = () => page.evaluate(() => ({
      uids: window.state.battle?.pendingTargetUids?.slice() || null,
      selected: window.state.battle?.selectedCardIndex ?? null,
      hp: window.state.battle.enemies.map(u => u.hp),
      confirmDisabled: document.querySelector("[data-confirm-target]")?.disabled ?? null,
      logs: (window.state.log || []).map(String)
        .filter(t => /迅捷螳螂刀触发|额外指定/.test(t)),
      locked: window.state.battle?.locked ?? null,
      animating: !!window.BattleEffects?.animating,
      sbCount: window.__sbCount || 0,
      pickers: Object.keys(window.state.battle || {})
        .filter(k => /Share|Picker|Handoff|Transfer|Comfort|Guard/.test(k)),
    }));
    await page.locator('[data-target="m0"]').first().click({ force: true });
    await page.waitForTimeout(220);
    const afterMain = await read();
    await page.locator('[data-target="m1"]').first().click({ force: true });
    await page.waitForTimeout(220);
    const afterExtra = await read();
    await page.locator('[data-confirm-target]').click({ force: true });
    await page.waitForTimeout(900);
    const afterConfirm = await read();
    return { afterMain, afterExtra, afterConfirm };
  })();
  check("26 真实点击：点主目标/额外目标都不自动出牌，点【确定使用】后两人才掉血",
    JSON.stringify(dom.afterMain.uids) === JSON.stringify(["m0"])
    && dom.afterMain.selected === 0
    && dom.afterMain.hp.every(h => h === 1000)
    && dom.afterMain.confirmDisabled === false
    && JSON.stringify(dom.afterExtra.uids) === JSON.stringify(["m0", "m1"])
    && dom.afterExtra.hp.every(h => h === 1000)
    && JSON.stringify(dom.afterConfirm.hp) === JSON.stringify([940, 940, 1000])
    && dom.afterConfirm.logs.some(t => /额外指定m1/.test(t))
    && dom.afterConfirm.uids === null, dom);
  check("27 341 千影杀+撕裂伤口：满血起手 2 段只造成 120，不再被翻倍成 180/240",
    out.live.audit341.shadow.before[0] === 1000
    && out.live.audit341.shadow.loss === 120
    && !out.live.audit341.shadow.logs.some(t => /撕裂伤口/.test(t)),
    out.live.audit341.shadow);
  check("28 341 敌方 AI 复用带旧手动标记的牌：忽略旧 uid，仍自动采样追加一名",
    out.live.audit341.stale.before[0] - out.live.audit341.stale.after[0] > 0
    && out.live.audit341.stale.before[1] - out.live.audit341.stale.after[1] > 0
    && out.live.audit341.stale.logs.some(t => /迅捷螳螂刀触发/.test(t))
    && !out.live.audit341.stale.logs.some(t => /已阵亡的旧uid/.test(t)),
    out.live.audit341.stale);
  check("29 341 魔王名器牌库空：实摸 0 张，战报写「摸0张牌」且淫气仍重置至上限",
    out.live.audit341.mw.logs.some(t => /弃置2张消耗牌，摸0张牌/.test(t))
    && out.live.audit341.mw.handNames.length === 0
    && out.live.audit341.mw.intent === 2, out.live.audit341.mw);
  check("30 341 玩家重洗回带旧标记的牌：只选主目标时重写标记、不追加旧目标",
    out.live.audit341.stalePlayer.pickableAfterSelect === true
    && JSON.stringify(out.live.audit341.stalePlayer.uids) === JSON.stringify(["m0"])
    && out.live.audit341.stalePlayer.flags.uid === null
    && JSON.stringify(out.live.audit341.stalePlayer.after)
      === JSON.stringify(out.live.audit341.stalePlayer.before.map((h, i) => i === 0 ? h - 60 : h)),
    out.live.audit341.stalePlayer);
  check("31 342 同一杀牌重洗回手二次使用：千影杀仍计满 2 段、标记随出牌收尾清除",
    out.live.audit342.reuse.n1 === 1 && out.live.audit342.reuse.n2 === 2
    && out.live.audit342.reuse.flagged === false, out.live.audit342.reuse);
  check("32 342 螳螂刀连锁沿用主结算口径：魔杀主/额外各 45（魔力），不再 45/60",
    JSON.stringify(out.live.audit342.magic.loss) === JSON.stringify([45, 45])
    && out.live.audit342.magic.logs.some(t => /迅捷螳螂刀触发/.test(t)),
    out.live.audit342.magic);
  check("33 342 同一次出牌多段结算只写一条螳螂刀触发战报（双重打杀）",
    out.live.audit342.dedup.count === 1, out.live.audit342.dedup);
  check("34 343 名刀鬼切：主目标残血翻倍不串给满血额外目标（120 / 60）",
    JSON.stringify(out.live.audit343.mainWounded.loss) === JSON.stringify([120, 60])
    && out.live.audit343.mainWounded.logs.some(t => /低生命目标m0/.test(t)),
    out.live.audit343.mainWounded);
  check("35 343 名刀鬼切：额外目标自身残血要吃自己的翻倍（60 / 120）",
    JSON.stringify(out.live.audit343.extraWounded.loss) === JSON.stringify([60, 120])
    && out.live.audit343.extraWounded.logs.some(t => /低生命目标m1/.test(t)),
    out.live.audit343.extraWounded);
  check("36 343 圣鹰剑：只标记主目标时额外目标不跟着翻倍（120 / 60）",
    JSON.stringify(out.live.audit343.holyEagle.loss) === JSON.stringify([120, 60]),
    out.live.audit343.holyEagle);
  check("37 343 按角色判定的饰品不受影响：白色丝袜主/额外同为 110",
    JSON.stringify(out.live.audit343.actorRelic.loss) === JSON.stringify([110, 110]),
    out.live.audit343.actorRelic);
  check("12 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`337/343 夏娃重刃 浏览器实机  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name}${r.detail !== "" ? " — " + JSON.stringify(r.detail).slice(0, 300) : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
