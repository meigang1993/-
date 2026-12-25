// 458【伊万迪】真实 publish 实机：角色表 38 名 / 0 级属性 / 双技能真实结算 /
// 红黑置灰 / 文武双全复利 / 剧情解锁链 / 管家与羁绊分母。不是只读源码。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path"), fs = require("fs"), vm = require("vm");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

// Node vm 真实执行解锁事件模块：triggerClear / triggerPending / 6 行剧情 / complete。
// mock 掉渲染与网络层，其余（flags / chars / view / hallModal）全部走真实模块代码。
async function unlockChain() {
  const read = f => fs.readFileSync(path.join(ROOT, "src/original", f), "utf8");
  const box = { console, JSON, Object, Array, String, Number, Math, Promise, Set, Map };
  box.window = box;
  box.AdvDialogue = {
    render: cfg => { box.__cfg = cfg; return "DIALOGUE_OK"; },
    cast: () => [],
  };
  box.ServerCore = { call: async () => ({ ok: true }) };
  const mkState = preshiLocked => ({
    view: "hall", hallModal: null, battle: null, explore: null,
    flags: {}, log: [], codexFlashId: null,
    chars: [
      { id: "preshi", locked: preshiLocked },
      { id: "ivandi", locked: true, stats: { maxHp: 63 }, hp: 63 },
    ],
  });
  const st = mkState(false);
  box.state = st;
  box.render = () => {};
  box.persist = async () => true;
  vm.runInNewContext(read("data-ivandi.js"), box);
  vm.runInNewContext(read("ivandi-unlock-events.js"), box);
  const M = box.IvandiUnlockEvents;
  const RUN = { missionId: "underwater_train", difficultyId: "warrior" };
  const wrongMission = M.triggerClear(st, { ...RUN, missionId: "orc_dungeon" });
  const wrongDiff = M.triggerClear(st, { ...RUN, difficultyId: "adventure" });
  const correct = M.triggerClear(st, RUN);
  const repeat = M.triggerClear(st, RUN);
  const pending = M.triggerPending(st);
  const modal = st.hallModal;
  st.hallModal = null;
  const dialogue = M.ivandiUnlock(st);
  const cfg = box.__cfg || {};
  const lines = (cfg.lines || []).map(x => x[1]);
  const speakers = (cfg.lines || []).map(x => x[0]);
  const button = cfg.buttonAttribute;
  const title = cfg.title;
  const note = cfg.note;
  await M.complete();
  const after = {
    seen: st.flags.ivandiUnlockSeen, locked: st.chars[1].locked,
    hp: st.chars[1].hp, modal: st.hallModal, flash: st.codexFlashId,
    log: st.log[0] || "",
  };
  const st2 = mkState(true);
  box.state = st2;
  const noPreshi = M.triggerClear(st2, RUN);
  return { wrongMission, wrongDiff, correct, repeat, pending, modal,
    dialogue, lines, speakers, button, title, note, after, noPreshi };
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const R = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const res = {}, chars = W.GameData?.characters || [];
      const c = chars.find(x => x.id === "ivandi");
      const skill = (c?.skills || []).find(s => s.name === "文武决斗");
      const skillCard = { ...(skill?.card || {}), _skill: true };
      const hand = suits => suits.map((suit, i) => ({ suit, name: "牌" + i, type: "slash" }));

      // ── A. 角色表 / 台词 / 成长档 / 解锁提示 / 图鉴 ──
      res.roster = {
        total: chars.length, name: c?.name, role: c?.role, gender: c?.gender,
        art: c?.art, locked: c?.locked, stats: c?.stats ? { ...c.stats } : null,
        skills: (c?.skills || []).map(s => ({ name: s.name, icon: s.icon,
          type: s.type, text: s.text, cardFlag: !!s.card?.ivandiDuel })),
        lines: W.GameDataIvandi?.LINES?.ivandi || null,
        text: c?.skills?.[0]?.text || null,
        cardText: c?.skills?.[0]?.card?.text || null,
        evaluation: c?.evaluation || null,
        skill2Text: c?.skills?.[1]?.text || null,
        growthRate: W.GameDataIvandi?.GROWTH_RATE ?? null,
        battleLines: W.BattleLineData?.skillLines?.ivandi || null,
        growth: W.CharacterProgression?.growth?.ivandi || null,
        growthCount: Object.keys(W.CharacterProgression?.growth || {}).length,
        hint: W.GameData?.unlockHints?.ivandi || null,
        codexHasName: (() => { try {
          return (W.SuccubusCodex?.render?.(st) || "").includes("伊万迪");
        } catch (e) { return false; } })(),
        modules: ["IvandiCommon", "IvandiDuel", "IvandiGrowth", "IvandiSkills",
          "IvandiUnlockEvents"].map(k => typeof W[k]),
      };

      // ── B. 红黑计数矩阵（真实共享判据模块） ──
      const p = suits => W.IvandiCommon?.duelPreview?.({ hand: hand(suits) }) || null;
      res.preview = { red: p(["♥", "♦", "♠"]), black: p(["♠", "♣", "♦"]),
        equal: p(["♥", "♠"]), empty: p([]), single: p(["♦"]),
        noSuit: p([undefined, "♥"]) };

      // ── C. 非锁定技按钮置灰（真实 skillState → canPlay 链） ──
      const mkActor = cards => ({ side: "ally", uid: "iv1", ref: "ivandi",
        name: "伊万迪", hp: 50, maxHp: 50, stats: { attack: 4, magic: 4, speed: 4 },
        hand: cards, discard: [], deck: [], skills: [{ ...skill }] });
      const stateOf = cards => {
        const a = mkActor(cards);
        const bb = { activeUid: a.uid, locked: false, phase: 4, allies: [a],
          enemies: [{ uid: "en1", side: "enemy", hp: 50, maxHp: 50,
            hand: [], discard: [], stats: {} }] };
        return W.UICommonSkillModel?.skillState?.(a, skillCard, bb)
          || W.UICommon?.skillState?.(a, skill, bb) || null;
      };
      res.grey = { equal: stateOf(hand(["♥", "♠"])), empty: stateOf([]),
        red: stateOf(hand(["♥", "♦", "♠"])) };

      // ── D. 受控 resolveDuel：抓虚拟牌载荷 / 手牌原样保留 / 双方各摸 1 张 / 台词 ──
      {
        const actor = { uid: "iva", ref: "ivandi", name: "伊万迪", side: "ally",
          hp: 50, stats: { attack: 4, magic: 4 },
          hand: hand(["♥", "♦", "♠"]), discard: [],
          skills: [{ ...skill }] };
        const target = { uid: "ene", name: "敌A", side: "enemy", hp: 60,
          hand: [], discard: [], stats: {} };
        const s = { battle: { allies: [actor], enemies: [target],
          activeUid: actor.uid, phase: 4 }, battleLog: [], log: [] };
        const saved = {
          use: W.BattleSystem?.useCard, put: W.BattleCards?.putMany,
          log: W.BattleLog?.add, line: W.BattleLines?.skill,
        };
        let captured = null, putCalls = 0;
        const draws = [], logs = [];
        let lines = 0;
        if (W.BattleSystem) W.BattleSystem.useCard = (_s, a, t, card) => {
          captured = { name: card.name, virtual: card.virtual,
            statKey: card._ivandiStatKey, owner: card._ivandiOwnerUid,
            skip: card._skipHandMove, from: a.uid, to: t.uid };
          return true;
        };
        if (W.BattleCards) W.BattleCards.putMany = () => { putCalls += 1; };
        if (W.BattleLog) W.BattleLog.add = (_s, t) => logs.push(t);
        if (W.BattleLines) W.BattleLines.skill = () => { lines += 1; };
        let ok = null, err = "";
        try {
          ok = W.IvandiSkills?.resolveDuel?.(s, actor, target, skillCard,
            (u, n) => { draws.push({ uid: u.uid, n }); return [{ suit: "♥", name: "摸" }]; });
        } catch (e) { err = String(e.message || e); }
        if (W.BattleSystem) W.BattleSystem.useCard = saved.use;
        if (W.BattleCards) W.BattleCards.putMany = saved.put;
        if (W.BattleLog) W.BattleLog.add = saved.log;
        if (W.BattleLines) W.BattleLines.skill = saved.line;
        res.duel = { ok, err, captured, draws, logs, lines, putCalls,
          handLeft: actor.hand.length, used: !!actor.usedIvandiDuel };
      }

      // ── E. 真实 publish useCard 链：直接伤害 / 拼杀获胜 / 拼杀失败 / 护甲吸收 / 连发 ──
      const shapeAt = (arr, i, data) => {
        while (arr.length <= i) arr.push({});
        const u = arr[i];
        for (const k of Object.keys(u)) delete u[k];
        return Object.assign(u, data);
      };
      const mk = (uid, name, side, over) => Object.assign({ uid, name, side,
        hp: 100, maxHp: 100, block: 0, hand: [], discard: [], consumed: [],
        statuses: [], battleRelics: [], skills: [], deck: [],
        stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 } }, over || {});
      const KILL = () => ({ name: "杀（普攻）", type: "slash" });
      const runDuel = (opt = {}) => {
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
        b.victoryScreen = false; b.defeat = false; b.testComplete = false;
        st.battleLog = []; st.log = [];
        const myHand = hand(opt.suits || ["♥", "♦", "♠"]);
        if (opt.mySlash) myHand.push({ ...KILL(), suit: undefined }); // 无花色不计红黑
        if (opt.myMagicSlash) myHand.push({ name: "魔杀", type: "slash", suit: undefined });
        const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
          ref: "ivandi", skills: (c?.skills || []).map(x => ({ ...x })),
          hp: opt.myHp ?? 63, maxHp: 63, hand: myHand,
          deck: (opt.deck || []).slice(),
          stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
        for (let i = 1; i < b.allies.length; i++)
          shapeAt(b.allies, i, mk("s" + i, "影子", "ally",
            { ref: "shadow", hp: 0, maxHp: 0 }));
        const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", {
          hp: opt.foeHp ?? 200, maxHp: 200, block: opt.block || 0,
          hand: opt.foeSlash ? [{ ...KILL(), suit: "♠" }]
            : opt.foeMagicSlash ? [{ name: "魔杀", type: "slash", suit: "♠" }] : [],
          deck: (opt.foeDeck || opt.deck || []).slice() }));
        for (let i = 1; i < b.enemies.length; i++)
          shapeAt(b.enemies, i, mk("es" + i, "敌影", "enemy", { hp: 0, maxHp: 0 }));
        b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0; b.activeUid = "iv0";
        const before = { hp: E.hp, myHp: IV.hp, atk: IV.stats.attack,
          mag: IV.stats.magic,
          hand: IV.hand.length, foeHand: E.hand.length };
        const card1 = { ...skillCard };
        let played = null, err = "";
        try { played = W.BattleSystem?.useCard?.(st, IV, E, card1); }
        catch (e) { err = String(e.message || e); }
        const log1 = (st.battleLog || []).join(" | ");
        const first = { hp: E.hp, myHp: IV.hp, atk: IV.stats.attack,
          mag: IV.stats.magic,
          hand: IV.hand.length, foeHand: E.hand.length, used: !!IV.usedIvandiDuel,
          // 666：摸牌回到虚拟牌结算之后，不再有「拼杀前各摸一张」。
          drawLog: /文武决斗结算完毕，双方各摸一张：[^。]+。/.test(log1),
          noPreDrawLog: !/拼杀前各摸一张/.test(log1),
          noDiscardLog: !/弃置所有手牌/.test(log1),
          growthLineLog: /发动技能【文武双全】/.test(log1) };
        let replay = null;
        if (opt.replay) {
          st.battleLog = [];
          // 不再手动替换手牌：直接用真实 draw() 摸完后的手牌（含 _pendingDraw 标记），
          // 验证「结算后补摸 → 红黑判据计入新牌 → 次数已重置 → 可再发动」真实联动。
          let played2 = null, err2 = "";
          try {
            played2 = W.BattleSystem?.useCard?.(st, IV, E,
              { ...(skill?.card || {}), _skill: true });
          } catch (e) { err2 = String(e.message || e); }
          replay = { played: played2, err: err2, hp: E.hp,
            used: !!IV.usedIvandiDuel, hand: IV.hand.length,
            log: (st.battleLog || []).join(" | ").slice(0, 400) };
        }
        return { played, err, before, ...first, replay,
          log: log1.slice(0, 800) };
      };
      const savedSkillLine = W.BattleLines?.skill;
      const skillLinesPlayed = [];
      if (W.BattleLines) W.BattleLines.skill = (...args) => {
        skillLinesPlayed.push(args[2]); return savedSkillLine?.(...args);
      };
      res.liveDuel = runDuel({ replay: true });                  // 敌方无杀 → 直接伤害
      res.clashWin = runDuel({ mySlash: true, foeSlash: true }); // 拼杀获胜
      res.clashLose = runDuel({ foeSlash: true });               // 拼杀失败（我挨打）
      res.armorHit = runDuel({ block: 99 });                     // 护甲全额吸收
      if (W.BattleLines) W.BattleLines.skill = savedSkillLine;
      res.skillLinesPlayed = skillLinesPlayed;

      // ── H. 实体牌伤害类型真相源：afterDamage 必须按 damageStatKey(owner,card) 加对属性 ──
      {
        const savedLine = W.BattleLines?.skill;
        if (W.BattleLines) W.BattleLines.skill = () => {};
        const cases = [
          { label: "实体普攻杀", card: { name: "杀（普攻）", type: "slash" }, want: "attack" },
          { label: "scale:magic战术牌", card: { name: "魔法对决", type: "tactic", scale: "magic" }, want: "magic" },
          { label: "magicDamage字段牌", card: { name: "魔杀", type: "slash", magicDamage: true }, want: "attack" },
          { label: "无scale普通战术牌", card: { name: "放血", type: "tactic" }, want: "magic" },
          { label: "extractMagicAttack用杀", card: { name: "杀（普攻）", type: "slash" },
            want: "magic", ownerExtra: { extractMagicAttack: true } },
        ];
        res.statKey = cases.map(x => {
          const u = Object.assign({ uid: "sk", ref: "ivandi", hp: 50,
            skills: [{ name: "文武双全" }], stats: { attack: 4, magic: 4 } },
          x.ownerExtra || {});
          const s2 = { battle: { allies: [u], enemies: [] }, battleLog: [], log: [] };
          const ok = W.IvandiSkills?.afterDamage?.(s2, u,
            { uid: "e", side: "enemy" }, x.card, 5, 0);
          const other = x.want === "attack" ? "magic" : "attack";
          return { label: x.label, ok, want: x.want,
            grew: u.stats[x.want] > 4, otherClean: u.stats[other] === 4,
            attack: u.stats.attack, magic: u.stats.magic };
        });
        if (W.BattleLines) W.BattleLines.skill = savedLine;
      }

      // ── I. 受控边界：封魔反馈 / useCard 失败 / 虚拟牌生成失败 ──
      const mkBoundary = (opt = {}) => {
        const s2 = { battle: { allies: [], enemies: [], animQueue: [] },
          battleLog: [], log: [] };
        const a = { uid: "iva", ref: "ivandi", name: "伊万迪", side: "ally",
          hp: 50, hand: hand(["♥", "♦", "♠"]),
          skills: [{ name: "文武决斗" }], stats: { attack: 4, magic: 4 } };
        const t = { uid: "ene", name: "敌A", side: "enemy", hp: 50, hand: [] };
        s2.battle.allies.push(a); s2.battle.enemies.push(t);
        const saved = { use: W.BattleSystem?.useCard,
          from: W.CardUtils?.fromEntity, log: W.BattleLog?.add,
          line: W.BattleLines?.skill };
        const draws = [], logs = [];
        if (W.BattleSystem) W.BattleSystem.useCard = () => opt.useCardResult;
        if (opt.fromEntityNull) W.CardUtils.fromEntity = () => null;
        if (W.BattleLog) W.BattleLog.add = (_s, x) => logs.push(x);
        if (W.BattleLines) W.BattleLines.skill = () => {};
        if (opt.sealed) { a.drawLockedThisTurn = true; t.drawLockedThisTurn = true; }
        let ok = null, err = "";
        try {
          ok = W.IvandiSkills?.resolveDuel?.(s2, a, t, skillCard,
            (u, n) => { draws.push({ uid: u.uid, n });
              return opt.sealed ? [] : [{ suit: "♥", name: "摸" }]; });
        } catch (e) { err = String(e.message || e); }
        if (W.BattleSystem) W.BattleSystem.useCard = saved.use;
        if (opt.fromEntityNull) W.CardUtils.fromEntity = saved.from;
        if (W.BattleLog) W.BattleLog.add = saved.log;
        if (W.BattleLines) W.BattleLines.skill = saved.line;
        return { ok, err, draws, used: !!a.usedIvandiDuel,
          log: logs.join(" | ") };
      };
      res.boundary = {
        sealed: mkBoundary({ sealed: true }),
        useCardFalse: mkBoundary({ useCardResult: false }),
        fromEntityNull: mkBoundary({ fromEntityNull: true }),
      };

      // ── J. 真实链阵亡：目标 / 自己被打死时不再给死者摸牌 ──
      const deckA = () => [{ suit: "♦", name: "牌堆牌", type: "slash" }];
      res.death = {
        foeDies: runDuel({ foeHp: 1, deck: deckA(), foeDeck: deckA() }),
        selfDies: runDuel({ myHp: 1, foeSlash: true, deck: deckA(), foeDeck: deckA() }),
      };

      // ── K. 真实链联动：摸到的牌带 _pendingDraw 也必须计入红黑判据 ──
      {
        b.animQueue = [{}];
        const r = runDuel({ deck: deckA(), foeDeck: deckA() });
        const iv = (b.allies || [])[0];
        const pv = W.IvandiCommon?.duelPreview?.(iv);
        const eq = W.IvandiCommon?.duelPreview?.({ hand: [{ suit: "♥" }, { suit: "♠" }] });
        const withNew = W.IvandiCommon?.duelPreview?.({ hand: [
          { suit: "♥" }, { suit: "♠" }, { suit: "♦", _pendingDraw: true }] });
        res.linkage = { myHand: r.hand,
          pending: (iv?.hand || []).filter(x => x._pendingDraw).length,
          realRed: pv?.red, realBlack: pv?.black, realCan: pv?.canActivate,
          eqCan: eq?.canActivate, newCan: withNew?.canActivate,
          newRed: withNew?.red, newBlack: withNew?.black };
        b.animQueue = [];
      }

      // ── L. 拼杀失败：敌方打在伊万迪身上的那一下不能反向成长（含黑多魔法对决） ──
      res.clashLoseGrowth = {
        attack: runDuel({ foeSlash: true }),
        magic: runDuel({ suits: ["♠", "♣", "♦"], foeMagicSlash: true }),
      };

      // ── M. battle.locked 吞掉虚拟牌：不摸牌、不吞次数、写「本次发动取消」 ──
      {
        const s2 = { battle: { allies: [], enemies: [], animQueue: [], locked: false },
          battleLog: [], log: [] };
        const a = { uid: "iva", ref: "ivandi", name: "伊万迪", side: "ally",
          hp: 50, hand: hand(["♥", "♦", "♠"]),
          skills: [{ name: "文武决斗" }], stats: { attack: 4, magic: 4 } };
        const t = { uid: "ene", name: "敌A", side: "enemy", hp: 50, hand: [] };
        s2.battle.allies.push(a); s2.battle.enemies.push(t);
        const saved = { use: W.BattleSystem?.useCard, log: W.BattleLog?.add,
          line: W.BattleLines?.skill };
        const draws = [], logs = [];
        if (W.BattleSystem) W.BattleSystem.useCard = (st2) => {
          st2.battle.locked = true;   // 模拟结算链中途被挂起/吞掉
          return undefined;           // 全库成功路径也是 undefined
        };
        if (W.BattleLog) W.BattleLog.add = (_s, x) => logs.push(x);
        if (W.BattleLines) W.BattleLines.skill = () => {};
        let ok = null, err = "";
        try {
          ok = W.IvandiSkills?.resolveDuel?.(s2, a, t, skillCard,
            (u, n) => { draws.push({ uid: u.uid, n }); return [{ suit: "♥" }]; });
        } catch (e) { err = String(e.message || e); }
        if (W.BattleSystem) W.BattleSystem.useCard = saved.use;
        if (W.BattleLog) W.BattleLog.add = saved.log;
        if (W.BattleLines) W.BattleLines.skill = saved.line;
        res.lockedInner = { ok, err, draws, used: !!a.usedIvandiDuel,
          log: logs.join(" | ") };
      }

      // ── N. 失败路径清掉「文武决斗」字幕，不留「发动了」的假提示 ──
      {
        const s2 = { battle: { allies: [], enemies: [], animQueue: [] },
          battleLog: [], log: [] };
        const a = { uid: "iva", ref: "ivandi", name: "伊万迪", side: "ally",
          hp: 50, hand: hand(["♥", "♦", "♠"]),
          skills: [{ name: "文武决斗" }], stats: { attack: 4, magic: 4 } };
        const t = { uid: "ene", name: "敌A", side: "enemy", hp: 50, hand: [] };
        s2.battle.allies.push(a); s2.battle.enemies.push(t);
        const saved = { use: W.BattleSystem?.useCard,
          clear: W.BattleLines?.clearSkillCaption, line: W.BattleLines?.skill,
          log: W.BattleLog?.add };
        const cleared = [], logs = [];
        if (W.BattleSystem) W.BattleSystem.useCard = () => false;
        if (W.BattleLines) {
          W.BattleLines.clearSkillCaption = (_s, _u, n) => cleared.push(n);
          W.BattleLines.skill = () => {};
        }
        if (W.BattleLog) W.BattleLog.add = (_s, x) => logs.push(x);
        let ok = null;
        try { ok = W.IvandiSkills?.resolveDuel?.(s2, a, t, skillCard,
          () => [{ suit: "♥" }]); } catch (e) {}
        if (W.BattleSystem) W.BattleSystem.useCard = saved.use;
        if (W.BattleLines) {
          W.BattleLines.clearSkillCaption = saved.clear;
          W.BattleLines.skill = saved.line;
        }
        if (W.BattleLog) W.BattleLog.add = saved.log;
        res.failedCaption = { ok, cleared, log: logs.join(" | ") };
      }

      // ── O. 技能按键实时性：使用牌 / 摸牌（含 _pendingDraw 动画期）/ 限一次 / locked ──
      {
        const setup2 = suits => {
          b.locked = false; b.animQueue = []; b.phase = 4; b.activeUid = "iv0";
          b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0;
          const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
            ref: "ivandi", skills: (c?.skills || []).map(x => ({ ...x })),
            hp: 63, maxHp: 63, hand: hand(suits), deck: [],
            stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
          for (let i = 1; i < b.allies.length; i++)
            shapeAt(b.allies, i, mk("s" + i, "影子", "ally", { hp: 0, maxHp: 0 }));
          const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", {
            hp: 200, maxHp: 200, hand: [], deck: [] }));
          for (let i = 1; i < b.enemies.length; i++)
            shapeAt(b.enemies, i, mk("es" + i, "敌影", "enemy", { hp: 0, maxHp: 0 }));
          return { IV, E };
        };
        const stateOf = () => W.UICommonSkillModel?.()?.skillState?.(
          b.allies[0], skill, b);
        const snap = () => ({ usable: stateOf()?.usable, reason: stateOf()?.reason });
        // 使用一张红牌：红2黑1 → 红1黑1
        {
          const { IV } = setup2(["♥", "♦", "♠"]);
          const before = snap();
          IV.hand.splice(0, 1);
          res.keys = { useCard: { before, after: snap() } };
        }
        // 摸一张红牌（动画期 _pendingDraw → 落位）
        {
          const { IV } = setup2(["♥", "♠"]);
          const before = snap();
          b.animQueue = [{}];
          IV.hand.push({ suit: "♦", name: "新摸红", type: "slash", _pendingDraw: true });
          const pending = snap();
          delete IV.hand[IV.hand.length - 1]._pendingDraw;
          const landed = snap();
          b.animQueue = [];
          res.keys.drawCard = { before, pending, landed };
        }
        // 限一次标记
        {
          const { IV } = setup2(["♥", "♦", "♠"]);
          const free = snap();
          IV.usedIvandiDuel = true;
          const used = snap();
          IV.usedIvandiDuel = false;
          const reset = snap();
          res.keys.once = { free, used, reset };
        }
        // battle.locked
        {
          setup2(["♥", "♦", "♠"]);
          const free = snap();
          b.locked = true;
          const locked = snap();
          b.locked = false;
          res.keys.locked = { free, locked };
        }
      }

      // ── P. 文武双全 × 虚拟牌饰品：8 组载荷逐项判成长属性 ──
      {
        const cases = [
          { label: "军令状虚拟魔王军入侵", name: "魔王军入侵", want: "magic",
            extra: { virtual: true, _skill: true, _relicSkill: true,
              _skipHandMove: true, generatedBySkill: "军令状" } },
          { label: "鬼王扑克虚拟魔弹特攻", name: "魔弹特攻", want: "magic",
            extra: { virtual: true, _skipHandMove: true } },
          { label: "渴血杀戮虚拟魔法对决", name: "魔法对决", want: "magic",
            extra: { virtual: true, _skill: true, _skipHandMove: true } },
          { label: "1124号长舌头虚拟勒杀", name: "勒杀", want: "attack",
            extra: { virtual: true, _skill: true, _skipHandMove: true } },
          { label: "诺亚虚拟咬杀", name: "咬杀", want: "attack",
            extra: { virtual: true, _skipHandMove: true } },
          { label: "组合进攻虚拟杀", name: "杀（普攻）", want: "attack",
            extra: { virtual: true, _skipHandMove: true, comboAttackVirtual: true } },
          { label: "追魂之刃虚拟重放杀(magic)", name: "杀（普攻）", want: "magic",
            extra: { virtual: true, _skipHandMove: true,
              _soulBladeStatKey: "magic", _soulBladeRepeat: true } },
          { label: "虚拟机枪扫杀", name: "机枪扫杀", want: "attack",
            extra: { virtual: true, _skipHandMove: true } },
        ];
        res.virtual = cases.map(v => {
          b.locked = false; b.animQueue = []; b.phase = 4; b.activeUid = "iv0";
          b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0;
          const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
            ref: "ivandi", skills: (c?.skills || []).map(x => ({ ...x })),
            hp: 63, maxHp: 63, hand: hand(["♥", "♦", "♠"]), deck: [],
            stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
          for (let i = 1; i < b.allies.length; i++)
            shapeAt(b.allies, i, mk("s" + i, "影子", "ally", { hp: 0, maxHp: 0 }));
          const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", {
            hp: 200, maxHp: 200, hand: [], deck: [] }));
          for (let i = 1; i < b.enemies.length; i++)
            shapeAt(b.enemies, i, mk("es" + i, "敌影", "enemy", { hp: 0, maxHp: 0 }));
          const card = W.CardUtils?.cloneEntity?.(v.name, v.extra);
          const before = { attack: IV.stats.attack, magic: IV.stats.magic };
          const ok = W.IvandiSkills?.afterDamage?.(
            { battle: b, battleLog: [], log: [] }, IV, E, card, 5, 0);
          return { label: v.label, want: v.want, ok,
            attackType: W.BattleDamageAttributes?.attackType?.(card),
            statKey: W.CardUtils?.damageStatKey?.(IV, card),
            growthKey: W.IvandiCommon?.growthStatKey?.(IV, card),
            grewAttack: IV.stats.attack > before.attack,
            grewMagic: IV.stats.magic > before.magic };
        });
        // 真实 useCard 链：军令状虚拟【魔王军入侵】确实打出伤害且只涨魔力
        {
          b.locked = false; b.animQueue = []; b.phase = 4; b.activeUid = "iv0";
          b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0;
          st.battleLog = []; st.log = [];
          const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
            ref: "ivandi", skills: (c?.skills || []).map(x => ({ ...x })),
            hp: 63, maxHp: 63, hand: hand(["♥", "♦", "♠"]), deck: [],
            stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
          for (let i = 1; i < b.allies.length; i++)
            shapeAt(b.allies, i, mk("s" + i, "影子", "ally", { hp: 0, maxHp: 0 }));
          const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", {
            hp: 200, maxHp: 200, hand: [], deck: [] }));
          for (let i = 1; i < b.enemies.length; i++)
            shapeAt(b.enemies, i, mk("es" + i, "敌影", "enemy", { hp: 0, maxHp: 0 }));
          const card = W.CardUtils?.cloneEntity?.("魔王军入侵", {
            virtual: true, _skill: true, _relicSkill: true, _skipHandMove: true,
            generatedBySkill: "军令状" });
          let played = null, err = "";
          try { played = W.BattleSystem?.useCard?.(st, IV, E, card); }
          catch (e) { err = String(e.message || e); }
          res.virtualReal = { invasion: { played, err,
            foeHp: E.hp, stacks: IV.ivandiGrowthStacks,
            attack: IV.stats.attack, magic: IV.stats.magic,
            log: (st.battleLog || []).join(" | ").slice(0, 400) } };
        }
      }

      // ── Q. 吸魔邪眼转交：真实 resolveDuel 战报按实际到手数 ──
      {
        b.locked = false; b.animQueue = []; b.phase = 4; b.activeUid = "iv0";
        b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0;
        const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
          ref: "ivandi", skills: (c?.skills || []).map(x => ({ ...x })),
          hp: 63, maxHp: 63, hand: hand(["♥", "♦", "♠"]),
          stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
        for (let i = 1; i < b.allies.length; i++)
          shapeAt(b.allies, i, mk("s" + i, "影子", "ally", { hp: 0, maxHp: 0 }));
        const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", {
          hp: 200, maxHp: 200, hand: [] }));
        for (let i = 1; i < b.enemies.length; i++)
          shapeAt(b.enemies, i, mk("es" + i, "敌影", "enemy", { hp: 0, maxHp: 0 }));
        const saved = { redir: W.SakuraRisaSkills?.drawRecipient,
          use: W.BattleSystem?.useCard, line: W.BattleLines?.skill,
          log: W.BattleLog?.add };
        const logs = [];
        if (W.SakuraRisaSkills) W.SakuraRisaSkills.drawRecipient = () => E;
        if (W.BattleSystem) W.BattleSystem.useCard = () => true;
        if (W.BattleLines) W.BattleLines.skill = () => {};
        if (W.BattleLog) W.BattleLog.add = (_s, x) => logs.push(x);
        IV.deck = [{ suit: "♦", name: "A牌", type: "slash" }];
        E.deck = [{ suit: "♦", name: "B牌", type: "slash" }];
        let ok = null, err = "";
        try { ok = W.IvandiSkills?.resolveDuel?.(st, IV, E, skillCard,
          (u, n) => W.BattleSystem?.draw?.(u, n, b)); }
        catch (e) { err = String(e.message || e); }
        if (W.SakuraRisaSkills) W.SakuraRisaSkills.drawRecipient = saved.redir;
        if (W.BattleSystem) W.BattleSystem.useCard = saved.use;
        if (W.BattleLines) W.BattleLines.skill = saved.line;
        if (W.BattleLog) W.BattleLog.add = saved.log;
        res.redirect = { ok, err, myHand: IV.hand.length,
          foeHand: E.hand.length, log: logs.join(" | ") };
      }

      // ── R. 【克罗研究记录】_repeat 额外结算仍按实体牌口径触发成长 ──
      {
        b.locked = false; b.animQueue = []; b.phase = 4;
        const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
          ref: "ivandi", skills: (c?.skills || []).map(x => ({ ...x })),
          hp: 63, maxHp: 63, hand: [], deck: [],
          stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
        const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", {
          hp: 200, maxHp: 200, hand: [], deck: [] }));
        const card = W.CardUtils?.cloneEntity?.("魔弹特攻",
          { _repeat: true, _skill: true, _skipHandMove: true, virtual: false });
        const before = { attack: IV.stats.attack, magic: IV.stats.magic };
        W.IvandiSkills?.afterDamage?.({ battle: b, battleLog: [], log: [] },
          IV, E, card, 5, 0);
        res.repeat = {
          isEntityOrVirtual: W.CardUtils?.isEntityOrVirtualCard?.(card),
          grewMagic: IV.stats.magic > before.magic,
          grewAttack: IV.stats.attack > before.attack };
      }

      // ── F. 文武双全复利矩阵 + 模板零污染 ──
      {
        const u = { uid: "g1", ref: "ivandi", hp: 50,
          skills: [{ name: "文武双全" }], stats: { attack: 4, magic: 4 } };
        const s2 = { battle: { allies: [u], enemies: [] }, battleLog: [], log: [] };
        const savedLine = W.BattleLines?.skill, lineCalls = [];
        if (W.BattleLines) W.BattleLines.skill = (_s, _u, n) => lineCalls.push(n);
        const call = (card, hp, block) => W.IvandiSkills?.afterDamage?.(
          s2, u, { uid: "x" }, card, hp, block);
        const seq = [
          call({ name: "杀", type: "slash", _ivandiStatKey: "attack" }, 5, 0),
          call({ name: "杀", type: "slash", _ivandiStatKey: "attack" }, 5, 0),
          call({ name: "魔法对决", type: "tactic", _ivandiStatKey: "magic",
            _ivandiOwnerUid: "g1" }, 0, 7),
        ];
        const before = { attack: u.stats.attack, magic: u.stats.magic };
        const dot = call({ name: "DOT", type: "skill" }, 5, 0);
        const armor = call({ name: "杀", type: "slash",
          _ivandiStatKey: "attack" }, 0, 3);
        const tpl = W.GameData?.characters?.find(x => x.id === "ivandi");
        const stored = (st.chars || []).find(x => x.id === "ivandi");
        if (W.BattleLines) W.BattleLines.skill = savedLine;
        res.growth = { seq, before, after: { attack: u.stats.attack,
          magic: u.stats.magic }, stacks: u.ivandiGrowthStacks || null,
          dot, armor, lineCalls, rate: W.GameDataIvandi?.GROWTH_RATE ?? null,
          tplStats: tpl?.stats ? { ...tpl.stats } : null,
          storedStats: stored?.stats ? { ...stored.stats } : null };
      }

      // ── G. 管家名录 38 名 / 羁绊池自动纳入 ──
      {
        const heroes = W.ButlerManualProgress?.heroList?.({ chars: [] }) || [];
        res.butler = { total: heroes.length,
          ivandi: heroes.find(h => h.id === "ivandi") || null };
        const gen = W.BountyTaskGenerator?.({ prepareTask: t => t });
        const base = { ...st, bounties: [] };
        const withLock = v => ({ ...base, chars: st.chars.map(x =>
          x?.id === "ivandi" ? { ...x, locked: v } : x) });
        const sOpen = withLock(false), sLocked = withLock(true);
        const sampleOrig = W.GameRandom.sample, chanceOrig = W.GameRandom.chance;
        let openTask = null, lockedHit = null;
        try {
          W.GameRandom.chance = () => false;
          W.GameRandom.sample = list => list.find(x => x && (x.id === "ivandi"
            || x.charId === "ivandi")) || list[0];
          for (let i = 0; i < 12 && !openTask; i += 1) {
            const t = gen?.generate?.(sOpen, { hunt: new Set(), bond: new Set() });
            if (t?.type === "bond") openTask = t;
          }
          for (let i = 0; i < 12 && !lockedHit; i += 1) {
            const t = gen?.generate?.(sLocked, { hunt: new Set(), bond: new Set() });
            if (t?.type === "bond" && t.charId === "ivandi") lockedHit = t;
          }
        } finally {
          W.GameRandom.sample = sampleOrig; W.GameRandom.chance = chanceOrig;
        }
        res.bond = { open: openTask && { type: openTask.type,
          charId: openTask.charId, charName: openTask.charName },
          lockedHit: !!lockedHit,
          valid: openTask ? gen?.isUnlockedBond?.(sOpen, openTask) : false };
      }
      // ── S. 虚拟【魔杀】与 4 张 magic 牌的成长属性矩阵（第四轮） ──
      {
        const matrix = [];
        for (const name of ["魔杀", "魔法对决", "魔弹特攻", "魔王军入侵"]) {
          for (const virtual of [false, true]) {
            b.locked = false; b.animQueue = []; b.phase = 4; b.activeUid = "iv0";
            b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0;
            const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
              ref: "ivandi", skills: (c?.skills || []).map(x => ({ ...x })),
              hp: 63, maxHp: 63, hand: hand(["♥", "♦", "♠"]), deck: [],
              stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
            for (let i = 1; i < b.allies.length; i++)
              shapeAt(b.allies, i, mk("s" + i, "影子", "ally", { hp: 0, maxHp: 0 }));
            const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", {
              hp: 200, maxHp: 200, hand: [], deck: [] }));
            for (let i = 1; i < b.enemies.length; i++)
              shapeAt(b.enemies, i, mk("es" + i, "敌影", "enemy", { hp: 0, maxHp: 0 }));
            const card = virtual
              ? W.CardUtils?.fromEntity?.(name,
                { _skipHandMove: true, noIntentCost: true })
              : W.CardUtils?.cloneEntity?.(name, {});
            const info = { name, virtual, scale: card?.scale,
              attackType: card?.attackType,
              damageStatKey: W.CardUtils?.damageStatKey?.(IV, card),
              growthStatKey: W.IvandiCommon?.growthStatKey?.(IV, card) };
            if (name === "魔杀" && virtual) {
              st.battleLog = []; st.log = [];
              // 第五轮：攻≠魔才能证明按哪个属性结算（第四轮攻=魔=4 分不出，
              // 把「虚拟魔杀按攻击力 4 点」误当成了设计）。卡面写的是等同于魔力。
              IV.stats.attack = 9; IV.stats.magic = 4;
              const before = { hp: E.hp, attack: IV.stats.attack,
                magic: IV.stats.magic };
              W.BattleSystem?.useCard?.(st, IV, E, card);
              info.real = { damage: before.hp - E.hp,
                attack: IV.stats.attack, magic: IV.stats.magic,
                stacks: IV.ivandiGrowthStacks,
                log: (st.battleLog || []).join(" | ").slice(0, 400) };
            }
            matrix.push(info);
          }
        }
        res.magicMatrix = matrix;
      }

      // ── T. 目标必须是存活敌方：已阵亡 / 同阵营 / side 缺失都不放行 ──
      {
        const cases = [];
        for (const [label, mutate] of [
          ["目标已阵亡", E => { E.hp = 0; }],
          ["目标同阵营", E => { E.side = "ally"; }],
          ["目标无侧标记", E => { delete E.side; }],
        ]) {
          b.locked = false; b.animQueue = []; b.phase = 4; b.activeUid = "iv0";
          b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0;
          st.battleLog = []; st.log = [];
          const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
            ref: "ivandi", skills: (c?.skills || []).map(x => ({ ...x })),
            hp: 63, maxHp: 63, hand: hand(["♥", "♦", "♠"]), deck: [],
            stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
          const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", {
            hp: 200, maxHp: 200, hand: [], deck: [] }));
          mutate(E);
          let ok = null, err = "";
          try { ok = W.IvandiDuel?.resolveDuel?.(st, IV, E, skillCard,
            () => [{ suit: "♥" }]); } catch (e) { err = String(e.message || e); }
          cases.push({ label, ok, err, usedAfter: !!IV.usedIvandiDuel,
            log: (st.battleLog || []).join(" | ").slice(0, 200) });
        }
        res.invalidTarget = cases;
      }

      // ── V. 存档 JSON round-trip 保留成长层数 / 角色模板零污染 ──
      {
        const IV = b.allies[0];
        IV.stats.attack = 9; IV.stats.magic = 7;
        IV.ivandiGrowthStacks = { attack: 4, magic: 3 };
        const round = JSON.parse(JSON.stringify(IV));
        const tpl = (W.GameData?.characters || []).find(x => x.id === "ivandi");
        res.checkpoint = {
          roundTrip: { attack: round.stats?.attack, magic: round.stats?.magic,
            stacks: round.ivandiGrowthStacks || null },
          template: { stats: JSON.parse(JSON.stringify(tpl?.stats || {})),
            stacks: tpl?.ivandiGrowthStacks ?? null,
            used: tpl?.usedIvandiDuel ?? null },
        };
      }
      // ── V2. 全库双形态扫描：dmgKey / growKey 只允许三张设计内差异 ──
      {
        const IV = b.allies[0], rows = [];
        for (const base of (W.GameData?.cardCodex || [])) {
          const name = base?.name; if (!name) continue;
          for (const virtual of [false, true]) {
            let card = null, err = "";
            try {
              card = virtual
                ? W.CardUtils?.fromEntity?.(name, { _skipHandMove: true })
                : W.CardUtils?.cloneEntity?.(name, {});
            } catch (e) { err = String(e.message || e); }
            if (!card) { rows.push({ name, virtual, err }); continue; }
            rows.push({ name, virtual,
              d: W.CardUtils?.damageStatKey?.(IV, card),
              g: W.IvandiCommon?.growthStatKey?.(IV, card) });
          }
        }
        const diff = rows.filter(r => r.d !== r.g && !r.err);
        res.codexScan = { total: rows.length,
          diffNames: diff.filter(r => r.virtual).map(r => r.name).sort(),
          errs: rows.filter(r => r.err).length,
          // 第五轮：所有 scale:"magic" 的虚拟杀牌都必须按魔力结算、按魔力成长。
          magicVirtualOK: ["魔杀", "魔之连杀", "魅杀", "流星杀", "吸魔杀", "淫杀"]
            .every(n => {
              const r = rows.find(x => x.name === n && x.virtual);
              return !!r && r.d === "magic" && r.g === "magic";
            }) };
      }

      // ── V3. 转换态（convertAs）两形态：仍严格与 damageStatKey 同口径 ──
      {
        const IV = b.allies[0];
        const cost = { suit: "♥", name: "杀", type: "slash" };
        const conv = [
          { label: "暗色魔杀转换牌",
            card: W.CardUtils?.convertAs?.("魔杀", cost,
              { dark: true, _entitySourceCard: cost }) },
          { label: "魅杀饰品转换牌",
            card: W.CardUtils?.convertAs?.("魅杀", cost,
              { _relicSkill: true, _skill: true }) },
        ].map(x => ({ label: x.label,
          d: W.CardUtils?.damageStatKey?.(IV, x.card),
          g: W.IvandiCommon?.growthStatKey?.(IV, x.card) }));
        res.converted = conv;
      }

      // ── V4. 459 虚拟牌按「原牌攻击类型」：6 张魔力杀牌 × 3 形态真实链 ──
      {
        const reset = () => {
          b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
          b.activeUid = "iv0"; b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0;
          b.selectedCardIndex = null; b.selectedSkillCard = null;
          b.pendingTargetUid = null; b.reactionQueue = null;
          b.pendingVictory = false; b.pendingDefeat = false;
          b.victoryScreen = false; b.defeat = false; b.testComplete = false;
          b.mieryulaBloodthirstPicker = null;
          st.battleLog = []; st.log = [];
          const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
            ref: "ivandi", hp: 63, maxHp: 63,
            skills: [{ name: "文武双全" }],
            stats: { attack: 9, magic: 4, speed: 4, handLimit: 3 } }));
          delete IV.ivandiGrowthStacks;
          for (let i = 1; i < b.allies.length; i++)
            shapeAt(b.allies, i, mk("s" + i, "影子", "ally",
              { hp: 0, maxHp: 0 }));
          const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", {
            hp: 300, maxHp: 300, hand: [], deck: [] }));
          for (let i = 1; i < b.enemies.length; i++)
            shapeAt(b.enemies, i, mk("es" + i, "敌影", "enemy",
              { hp: 0, maxHp: 0 }));
          return { IV, E };
        };
        const play = (name, label, mutate) => {
          const { IV, E } = reset();
          const card = label === "实体"
            ? W.CardUtils?.cloneEntity?.(name, {})
            : W.CardUtils?.fromEntity?.(name,
              { _skipHandMove: true, noIntentCost: true });
          if (!card) return { name, label, err: "模板缺失" };
          if (mutate) mutate(card);
          const before = { hp: E.hp, attack: IV.stats.attack,
            magic: IV.stats.magic };
          const info = { name, label, virtual: !!card.virtual,
            scale: card.scale, attackType: card.attackType,
            statKey: W.CardUtils?.damageStatKey?.(IV, card),
            growKey: W.IvandiCommon?.growthStatKey?.(IV, card),
            originKey: W.CardUtils?.originalStatKey?.(card) };
          let err = "";
          try { W.BattleSystem?.useCard?.(st, IV, E, card); }
          catch (e) { err = String(e.message || e); }
          info.err = err;
          info.damage = before.hp - E.hp;
          info.grewAttack = IV.stats.attack > before.attack;
          info.grewMagic = IV.stats.magic > before.magic;
          info.magicOK = info.damage === 4 && info.grewMagic
            && !info.grewAttack && info.statKey === "magic"
            && info.growKey === "magic";
          return info;
        };
        const strip = c => { delete c.scale; delete c.attackType; };
        res.originMatrix = [];
        for (const name of ["魔杀", "魔之连杀", "魅杀", "流星杀",
          "吸魔杀", "淫杀"]) {
          res.originMatrix.push(play(name, "实体", null));
          res.originMatrix.push(play(name, "虚拟", null));
          res.originMatrix.push(play(name, "虚拟剥离", strip));
        }
        res.originControls = [
          play("杀（普攻）", "虚拟", null),
          play("与我一战", "虚拟", null),
        ].map(x => ({ ...x, attackOK: x.damage === 9 && x.grewAttack
          && !x.grewMagic && x.statKey === "attack" }));

        // 渴血杀戮真实链：picker 选牌名 → 点敌方打出同名虚拟牌
        {
          const { IV, E } = reset();
          b.mieryulaBloodthirstPicker = { uid: IV.uid, cardName: "魔杀" };
          st.battleLog = []; st.log = [];
          let err = "", played = null;
          try {
            played = W.MieryulaSkills?.useBloodthirstVirtual?.(st, E.uid,
              { useCard: W.BattleSystem?.useCard });
          } catch (e) { err = String(e.message || e); }
          res.bloodthirst = { err, played, damage: 300 - E.hp,
            attack: IV.stats.attack, magic: IV.stats.magic,
            log: (st.battleLog || []).join(" | ").slice(0, 400) };
        }

        // 群尸齐攻真实链：实体【魔杀】主杀 + 队友同名虚拟扩散杀
        {
          const { IV, E } = reset();
          IV.ref = "fused_girl"; IV.name = "合成少女";
          IV.skills = [{ name: "六体女尸" }, { name: "群尸齐攻" }];
          IV.stats = { attack: 9, magic: 4, speed: 4, handLimit: 3 };
          delete IV.ivandiGrowthStacks;
          shapeAt(b.allies, 1, mk("s1", "队友", "ally", {
            hp: 60, maxHp: 60, stats: { attack: 9, magic: 4 } }));
          b.roundOrder = ["iv0", "s1", "e0"];
          const card = W.CardUtils?.cloneEntity?.("魔杀",
            { _playedFromHand: true });
          IV.hand = [card];
          st.battleLog = []; st.log = [];
          let err = "";
          try { W.BattleSystem?.useCard?.(st, IV, E, card); }
          catch (e) { err = String(e.message || e); }
          res.swarm = { err, damage: 300 - E.hp,
            log: (st.battleLog || []).join(" | ").slice(0, 500) };
        }
        // V4 跑了 20+ 次真实 useCard，动画层可能仍处 animating；复位后
        // 交给 W 段做真实 DOM 点击（bindSkills 会拦 animating 态）。
        W.BattleEffects?.cancel?.(st);
        reset();
      }

      // ── V5. 460 全库虚拟牌载荷清单：四形态同键 + 手写虚拟对象分类 ──
      {
        const IV = b.allies[0], C = W.CardUtils;
        const bad = [];
        let total = 0, slashTotal = 0;
        for (const tpl of (W.GameDataCards?.cardCodex || [])) {
          const name = tpl?.name; if (!name) continue;
          total++;
          const e = C?.cloneEntity?.(name, {});
          const entityKey = C?.damageStatKey?.(IV, e);
          if (C?.isKillCard?.(e)) slashTotal++;
          const stripped = C?.fromEntity?.(name, { _skipHandMove: true });
          if (stripped) { delete stripped.scale; delete stripped.attackType; }
          const forms = [
            ["虚拟", C?.fromEntity?.(name, { _skipHandMove: true })],
            ["虚拟剥字段", stripped],
            ["仅留牌名", { name, type: tpl.type, virtual: true }],
          ];
          for (const [label, c] of forms) {
            if (!c) { bad.push({ name, label, err: "构造失败" }); continue; }
            const k = C?.damageStatKey?.(IV, c);
            if (k !== entityKey)
              bad.push({ name, label, entityKey, got: k });
          }
        }
        res.codexVirtual = { total, slashTotal, bad };

        // 手写虚拟对象（源码逐个抄录）：走 attackAmount 的必须与实体模板同键；
        // 技能名载荷 / 动画对象 / 显式键属设计内，单独按固定口径锁死。
        const hand = [
          ["组合进攻虚拟杀", { name: "杀（普攻）", type: "slash", power: 0,
            scale: "attack", virtual: true, comboAttackVirtual: true }],
          ["queueSlashPlay 默认虚拟杀", { name: "杀", type: "slash",
            virtual: true, targetless: true }],
          ["魔法巡飞弹虚拟魔弹特攻", { name: "魔弹特攻", type: "tactic",
            magicBullet: true, _skill: true, virtual: true,
            magicMissileVirtual: true }],
          ["梦穴突袭虚拟淫杀", { name: "淫杀", type: "slash", virtual: true,
            pleasureKill: true, scale: "magic", magicDamage: true }],
          ["梦穴突袭虚拟淫杀·剥字段", { name: "淫杀", type: "slash",
            virtual: true, pleasureKill: true, magicDamage: true }],
          ["军令状虚拟魔王军入侵", C?.cloneEntity?.("魔王军入侵",
            { virtual: true, _skill: true, _relicSkill: true })],
          ["1124号长舌头虚拟勒杀", C?.cloneEntity?.("勒杀",
            { virtual: true, _skill: true })],
          ["渴血杀戮虚拟魔杀", C?.fromEntity?.("魔杀",
            { _skill: true, mieryulaBloodthirstVirtual: true })],
          ["群尸齐攻虚拟魔杀", C?.copyPlayable?.(C?.cloneEntity?.("魔杀", {}),
            { virtual: true, generatedBySkill: "群尸齐攻" })],
          ["莫娜反击虚拟魔杀", (() => {
            const x = C?.cloneEntity?.("魔杀", {});
            return x && { ...x, virtual: true, holy: true, counterattack: true };
          })()],
        ].map(([label, c]) => ({ label, name: c?.name,
          tplKey: c && C?.damageStatKey?.(IV, C?.cloneEntity?.(c.name, {})),
          loadKey: c && C?.damageStatKey?.(IV, c),
          origKey: c && C?.originalStatKey?.(c),
          growKey: c && W.IvandiCommon?.growthStatKey?.(IV, c) }));
        const byDesign = [
          ["锁魂镰刀动画虚拟牌", { name: "锁魂镰刀", type: "slash",
            virtual: true, targetless: true }, "attack"],
          ["坦克炮弹技能载荷", { name: "坦克炮弹", type: "skill", virtual: true,
            scale: "attack", responseKind: "dodge" }, "attack"],
          ["鲨影鱼雷扩散载荷", { name: "鲨影鱼雷", type: "slash",
            virtual: true, allTargets: ["e0"] }, "attack"],
          ["鲨影鱼雷扩散载荷·剥字段", { name: "鲨影鱼雷", type: "slash",
            virtual: true }, "attack"],
          ["追魂之刃重放虚拟杀", C?.clean?.(C?.cloneEntity?.("杀（普攻）", {}),
            { virtual: true, _soulBladeStatKey: "magic" }), "magic"],
        ].map(([label, c, want]) => ({ label, name: c?.name,
          loadKey: c && C?.damageStatKey?.(IV, c), want }));
        res.handVirtual = { mustMatch: hand, byDesign };
      }
      return res;
    });

    // ── W. 真实 DOM 点击：技能按钮 → 敌方头像 → 发动 ──
    await page.waitForFunction(() => !window.BattleEffects?.animating,
      null, { timeout: 5000 }).catch(() => {});
    const DOM = await (async () => {
      await page.evaluate(() => {
        const W = window, st = W.state, b = st.battle;
        const c = (W.GameData?.characters || []).find(x => x.id === "ivandi");
        const IV = b.allies[0];
        Object.assign(IV, { uid: "iv0", ref: "ivandi", name: "伊万迪",
          side: "ally", hp: 63, maxHp: 63,
          hand: ["♥", "♦", "♠"].map((suit, i) => ({ suit, name: "牌" + i, type: "slash" })),
          deck: [], discard: [], consumed: [],
          skills: (c?.skills || []).map(x => ({ ...x })),
          stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 },
          usedIvandiDuel: false });
        delete IV.ivandiGrowthStacks;
        b.enemies.forEach((e, i) => { if (i > 0) e.hp = 0; });
        Object.assign(b.enemies[0], { uid: "e0", side: "enemy", name: "敌A",
          hp: 200, maxHp: 200, hand: [], deck: [] });
        b.locked = false; b.animQueue = []; b.phase = 4; b.activeUid = "iv0";
        b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0;
        b.selectedCardIndex = null; b.selectedSkillCard = null;
        b.pendingTargetUid = null; b.turn = 1;
        st.battleLog = []; st.log = [];
        W.render?.();
      });
      const btn = page.locator(".active-skills [data-skill-index]");
      const btnCount = await btn.count();
      let err = "";
      if (btnCount) { try { await btn.first().click({ timeout: 3000 }); }
        catch (e) { err = String(e.message || e).slice(0, 140); } }
      const selected = await page.evaluate(() => ({
        name: window.state.battle.selectedSkillCard?.name || null,
        ivandi: !!window.state.battle.selectedSkillCard?.ivandiDuel }));
      const foe = page.locator('[data-target="e0"]');
      const foeCount = await foe.count();
      if (foeCount && selected.ivandi) {
        try { await foe.first().click({ timeout: 3000 }); }
        catch (e) { err += " | " + String(e.message || e).slice(0, 140); }
      }
      return { btnCount, foeCount, selected, err,
        ...await page.evaluate(() => ({
          foeHp: window.state.battle.enemies[0].hp,
          attack: window.state.battle.allies[0].stats.attack,
          used: !!window.state.battle.allies[0].usedIvandiDuel,
          hand: window.state.battle.allies[0].hand.length,
          log: (window.state.battleLog || []).join(" | ").slice(0, 700),
        })) };
    })();

    const U = await unlockChain();
    const own = R.roster;

    check("A1 伊万迪入表：第 38 名 / 属性 / 双技能 / 台词 / 成长档 / 立绘 / 图鉴 / 六模块装配",
      own.total === 38 && own.name === "伊万迪"
      && own.role === "魅魔国大臣·巴比伦大魅魔" && own.gender === "female"
      && own.art === "./assets/images/succubus-minister-portrait.ab29aaa3.webp"
      && own.stats && own.stats.attack === 4 && own.stats.magic === 4
      && own.stats.speed === 4 && own.stats.maxHp === 63
      && own.stats.bloodlust === 2 && own.stats.handLimit === 3
      && own.stats.drawPerTurn === 2 && own.stats.initialDraw === 1
      && own.skills.length === 2 && own.skills[0].icon === "⚔️"
      && own.skills[1].icon === "⭐" && own.skills[0].cardFlag === true
      && /^出牌阶段限一次/.test(own.skills[0].text || "")
      && !/非锁定技/.test(own.skills[0].text || "")
      && /^锁定技，当你使用实体或虚拟牌造成攻击力伤害后/.test(own.skills[1].text || "")
      && own.lines?.["文武决斗"] === "比试比试，谁是最强！"
      && own.battleLines?.["文武决斗"] === "比试比试，谁是最强！"
      && own.growth?.maxHp === 280 && own.growthCount === 38
      && /普雷希解锁后/.test(own.hint || "")
      && own.codexHasName === true
      && own.modules.every(t => t === "object"),
      { total: own.total, stats: own.stats, skills: own.skills,
        growthCount: own.growthCount, modules: own.modules, codex: own.codexHasName });

    check("A2 真实红黑判据：红多→与我一战/attack、黑多→魔法对决/magic、相等与空手不可发动、无花色不计色",
      R.preview.red?.virtualName === "与我一战" && R.preview.red?.statKey === "attack"
      && R.preview.red?.red === 2 && R.preview.red?.black === 1
      && R.preview.black?.virtualName === "魔法对决" && R.preview.black?.statKey === "magic"
      && R.preview.equal?.canActivate === false
      && R.preview.empty?.canActivate === false
      && R.preview.single?.canActivate === true
      && R.preview.noSuit?.red === 1 && R.preview.noSuit?.black === 0,
      R.preview);

    check("A3 技能按钮置灰：红黑相等 / 空手给出具体原因，红多可发动",
      R.grey.equal?.usable === false
      && /红色牌与黑色牌数量相等/.test(R.grey.equal?.reason || "")
      && R.grey.empty?.usable === false
      && /没有手牌/.test(R.grey.empty?.reason || "")
      && R.grey.red?.usable === true, R.grey);

    check("A4 文武决斗结算：不弃牌（3 张手牌保留、弃牌堆零写入）、结算完毕后各摸 1 张、虚拟牌载荷正确",
      R.duel.ok === true && R.duel.err === ""
      && R.duel.used === true
      && R.duel.handLeft === 3 && R.duel.putCalls === 0
      && !R.duel.logs.some(t => /弃置所有手牌/.test(t))
      && R.duel.draws.length === 2
      && R.duel.draws[0].uid === "iva" && R.duel.draws[0].n === 1
      && R.duel.draws[1].uid === "ene" && R.duel.draws[1].n === 1
      && R.duel.captured?.name === "与我一战"
      && R.duel.captured?.virtual === true
      && R.duel.captured?.statKey === "attack"
      && R.duel.captured?.owner === "iva"
      && R.duel.captured?.skip === true
      && R.duel.captured?.from === "iva" && R.duel.captured?.to === "ene"
      && R.duel.lines === 1
      && R.duel.logs.some(t => /发动文武决斗/.test(t))
      && R.duel.logs.some(t => /文武决斗结算完毕，双方各摸一张：伊万迪摸1张牌，敌A摸1张牌/.test(t))
      && R.duel.logs.findIndex(t => /文武决斗结算完毕，双方各摸一张/.test(t))
        > R.duel.logs.findIndex(t => /发动文武决斗/.test(t)), R.duel);

    check("A5 真实 publish useCard 链：虚拟【与我一战】造成伤害 → 成长 + 重置 + 结算后摸牌 + 同回合连发",
      R.liveDuel.played !== false && R.liveDuel.err === ""
      && R.liveDuel.log.includes("发动文武双全")
      && /重置【文武决斗】的使用次数/.test(R.liveDuel.log)
      && R.liveDuel.used === false
      && R.liveDuel.drawLog === true
      && R.liveDuel.hand === 3   // 666：不弃牌，牌堆空时结算后摸不到牌
      && R.liveDuel.hp < R.liveDuel.before.hp
      && R.liveDuel.atk > R.liveDuel.before.atk
      && R.liveDuel.replay?.played !== false && R.liveDuel.replay?.err === ""
      && R.liveDuel.replay?.hp < R.liveDuel.hp
      && R.liveDuel.replay?.used === false
      && /发动文武决斗/.test(R.liveDuel.log)
      && /与我一战/.test(R.liveDuel.log), R.liveDuel);

    check("A6 文武双全：+20% 保底复利 4→5→6→7 / 魔力 4→5、护甲吸收仍成长、DOT 不触发、模板零污染",
      R.growth.seq?.every(Boolean) === true
      && R.growth.before.attack === 6 && R.growth.before.magic === 5
      && R.growth.after.attack === 7 && R.growth.after.magic === 5
      && R.growth.stacks?.attack === 3 && R.growth.stacks?.magic === 1
      && R.growth.dot === false && R.growth.armor === true
      && R.growth.tplStats?.attack === 4 && R.growth.tplStats?.magic === 4
      && R.growth.storedStats?.attack === 4 && R.growth.storedStats?.magic === 4,
      R.growth);

    check("A7 管家手册 38 名含未解锁伊万迪灰剪影；羁绊池解锁后才可生成",
      R.butler.total === 38 && R.butler.ivandi?.name === "伊万迪"
      && R.butler.ivandi?.unlocked === false && R.butler.ivandi?.face === "伊"
      && R.bond.open?.type === "bond" && R.bond.open?.charId === "ivandi"
      && R.bond.open?.charName === "伊万迪" && R.bond.lockedHit === false
      && R.bond.valid === true, { butler: R.butler, bond: R.bond });

    const WANT = [
      "伊万迪！你来做什么，不是要你管理政务吗？",
      "切尔西公主让我来的，因为她不放心。",
      "那孩子，果然还是瞧不起我！",
      "女王殿下，你什么时候把背叛者贝丝妲公主带回去？那个女人十分危险。",
      "我打算利用艾恩把罗卡尔搞定，我诱惑不了他，他心里只有他母亲。",
      "居然如此，那我也好好观察一下罗卡尔。",
    ];
    check("A8 解锁链：仅水下列车·勇士级且普雷希已解锁排队、不抢弹窗、6 行剧情逐字、完成后直接入队",
      U.wrongMission === false && U.wrongDiff === false
      && U.correct === true && U.repeat === false && U.noPreshi === false
      && U.pending === true && U.modal === "ivandiUnlock"
      && U.dialogue === "DIALOGUE_OK" && U.title?.includes("伊万迪")
      && U.button === "data-ivandi-unlock-complete"
      && /加入角色栏/.test(U.note || "")
      && U.lines.length === 6 && U.lines.every((t, i) => t === WANT[i])
      && U.speakers[0] === "普雷希" && U.speakers[1] === "伊万迪"
      && U.after.seen === true && U.after.locked === false
      && U.after.hp === 63 && U.after.modal === null
      && U.after.flash === "ivandi"
      && /伊万迪加入角色栏/.test(U.after.log), U);

    // 464 用户口径「先摸再拼」：摸牌已提前到 useCard 之前，弃置的牌经
    // reshuffle 洗回牌堆后能立刻摸回来参与拼杀，463 稿「100% 反噬」不再成立。
    check("A9 666 结算后摸牌：我方有杀可拼、拼杀获胜、敌方掉血、重置次数",
      R.clashWin.played !== false && R.clashWin.err === ""
      && /文武决斗结算完毕，双方各摸一张/.test(R.clashWin.log || "")
      && /在与我一战中打出/.test(R.clashWin.log || "")
      && R.clashWin.hp < R.clashWin.before.hp
      && R.clashWin.myHp === R.clashWin.before.myHp
      && R.clashWin.used === false
      && /重置【文武决斗】的使用次数/.test(R.clashWin.log || "")
      && R.clashWin.drawLog === true, R.clashWin);

    check("A10 拼杀胜负与重置次数严格一致：敌方挨打必重置、我方挨打必不重置",
      R.clashLose.played !== false && R.clashLose.err === ""
      && R.clashLose.drawLog === true
      && /文武决斗结算完毕，双方各摸一张/.test(R.clashLose.log || "")
      && (R.clashLose.hp < R.clashLose.before.hp
        ? R.clashLose.used === false
          && /重置【文武决斗】的使用次数/.test(R.clashLose.log || "")
        : R.clashLose.myHp < R.clashLose.before.myHp
          && R.clashLose.used === true
          && !/重置【文武决斗】的使用次数/.test(R.clashLose.log || "")),
      R.clashLose);

    check("A11 护甲全额吸收仍算「造成伤害」（450 同口径），使用次数照常重置",
      R.armorHit.used === false
      && /重置【文武决斗】的使用次数/.test(R.armorHit.log)
      && R.armorHit.drawLog === true
      && R.armorHit.hp === R.armorHit.before.hp, R.armorHit);

    const WANT_TEXT = "出牌阶段限一次，若你手牌数是全场最多，你可以视为对一名敌方角色使用一张虚拟牌。"
      + "若你红色牌与黑色牌数量相等，此技能无法发动。"
      + "若红色牌较多，视为对其使用一张虚拟【与我一战】；若黑色牌较多，视为对其使用一张虚拟【魔法对决】。"
      + "此虚拟牌结算完毕后，你与目标角色各摸一张牌。"
      + "若你以此技能对敌方角色造成伤害（包含拼杀获胜造成的伤害），重置此技能的使用次数。";
    check("A12 技能描述按 666 四次重做稿 + 468 去标签逐字落库；三处文案在位",
      own.text === WANT_TEXT
      && /若你手牌数是全场最多/.test(own.text || "")
      && !/弃置所有手牌/.test(own.text || "")
      && /手牌数为全场最多/.test(own.cardText || "")
      && !/弃置/.test(own.cardText || "")
      && /不再弃置手牌/.test(own.evaluation || "")
      && /结算完毕后/.test(own.text || "")
      && /结算完毕后/.test(own.cardText || "")
      && /重置此技能的使用次数/.test(own.cardText || ""),
      { text: own.text, cardText: own.cardText });

    check("A14 实体牌伤害类型走 damageStatKey(owner,card)：5 组样本属性零误加",
      R.statKey?.length === 5
      && R.statKey.every(x => x.ok === true && x.grew === true && x.otherClean === true),
      R.statKey);

    check("A15 封魔摸牌反馈走全库 BattleDrawFeedback：写「因封魔无法摸牌」不虚报「摸0张牌」",
      /因封魔无法摸牌/.test(R.boundary.sealed.log || "")
      && !/摸0张牌/.test(R.boundary.sealed.log || "")
      && R.boundary.sealed.draws.length === 2, R.boundary.sealed);

    check("A16 useCard 返回 false：不弃牌、不摸牌、不消耗次数、显式失败收口",
      R.boundary.useCardFalse.ok === false
      && R.boundary.useCardFalse.used === false
      && R.boundary.useCardFalse.draws.length === 0   // 666：摸牌在 useCard 之后，失败不摸
      && /未能结算.*不消耗使用次数/.test(R.boundary.useCardFalse.log || "")
      && /手牌不弃置、双方不摸牌/.test(R.boundary.useCardFalse.log || "")
      && !/拼杀前各摸一张/.test(R.boundary.useCardFalse.log || ""),
      R.boundary.useCardFalse);

    check("A17 虚拟牌生成失败：不吞掉本回合一次机会、写出未发动战报",
      R.boundary.fromEntityNull.ok === false
      && R.boundary.fromEntityNull.used === false
      && /文武决斗未发动/.test(R.boundary.fromEntityNull.log || ""),
      R.boundary.fromEntityNull);

    check("A18 666 结算后摸牌：阵亡者不补摸，存活者各摸 1 张",
      R.death.foeDies.foeHand === 0
      && /文武决斗结算完毕，双方各摸一张/.test(R.death.foeDies.log || "")
      && /已阵亡不摸牌/.test(R.death.foeDies.log || "")
      && R.death.selfDies.hand >= 3
      && /文武决斗结算完毕，双方各摸一张/.test(R.death.selfDies.log || "")
      && !/已阵亡不摸牌/.test(R.death.selfDies.log || ""),
      R.death);

    check("A19 _pendingDraw 计入红黑与手牌数；结算后补摸的牌进入下次连发判据",
      R.linkage.eqCan === false && R.linkage.newCan === true
      && R.linkage.newRed === 2 && R.linkage.newBlack === 1
      // 666：不弃牌，结算后摸到的牌带 _pendingDraw 留在手牌里
      && R.linkage.myHand === 4 && R.linkage.pending === 1
      && R.linkage.realCan === true,
      R.linkage);

    check("A20 红多/黑多两种决斗：成长归属与拼杀胜负严格一致，挨打不反向成长",
      ["attack", "magic"].every(k => {
        const x = R.clashLoseGrowth[k];
        const win = x.hp < x.before.hp;
        const lose = x.myHp < x.before.myHp;
        return x.err === ""
          && /文武决斗结算完毕，双方各摸一张/.test(x.log || "")
          && (win ? /发动文武双全/.test(x.log || "")
            : lose && !/发动文武双全/.test(x.log || ""))
          && (!lose || (x.atk === x.before.atk && x.mag === x.before.mag));
      }), R.clashLoseGrowth);

    check("A21 battle.locked 吞掉虚拟牌：不弃牌、不摸牌、不吞次数、写「本次发动取消」",
      R.lockedInner.ok === false && R.lockedInner.err === ""
      && R.lockedInner.used === false && R.lockedInner.draws.length === 0
      && /本次发动取消，不消耗使用次数/.test(R.lockedInner.log || "")
      && /手牌不弃置、双方不摸牌/.test(R.lockedInner.log || "")
      && !/弃置所有手牌/.test(R.lockedInner.log || "")
      && !/文武决斗结算完毕/.test(R.lockedInner.log || "")
      && !/拼杀前各摸一张/.test(R.lockedInner.log || ""),
      R.lockedInner);

    check("A22 失败路径清掉「文武决斗」字幕，不残留假发动提示",
      R.failedCaption.ok === false
      && R.failedCaption.cleared?.includes("文武决斗") === true
      && /未能结算/.test(R.failedCaption.log || ""),
      R.failedCaption);

    check("A23 技能按键随使用牌/摸牌/限一次/战斗锁定实时变化，含 _pendingDraw 动画期",
      R.keys.useCard.before.usable === true
      && R.keys.useCard.after.usable === false
      && /红色牌与黑色牌数量相等/.test(R.keys.useCard.after.reason || "")
      && R.keys.drawCard.before.usable === false
      && R.keys.drawCard.pending.usable === true
      && R.keys.drawCard.landed.usable === true
      && R.keys.once.free.usable === true
      && R.keys.once.used.usable === false
      && /造成伤害后重置使用次数/.test(R.keys.once.used.reason || "")
      && R.keys.once.reset.usable === true
      && R.keys.locked.free.usable === true
      && R.keys.locked.locked.usable === false
      && /战斗结算中/.test(R.keys.locked.locked.reason || ""),
      R.keys);

    check("A24 文武双全 × 虚拟牌饰品：magic 类虚拟牌涨魔力、attack 类涨攻击力，零误加",
      R.virtual?.length === 8
      && R.virtual.filter(x => x.want === "magic")
        .every(x => x.grewMagic === true && x.grewAttack === false)
      && R.virtual.filter(x => x.want === "attack")
        .every(x => x.grewAttack === true && x.grewMagic === false)
      && R.virtualReal?.invasion?.stacks?.magic >= 1
      && R.virtualReal?.invasion?.stacks?.attack === 0,
      { virtual: R.virtual, real: R.virtualReal });

    check("A25 吸魔邪眼转交摸牌：按实际到手数写战报，不虚报「摸1张牌」",
      R.redirect.ok === true && R.redirect.err === ""
      && R.redirect.myHand === 3   // 666：不弃牌，摸到的牌被转交
      && /伊万迪未能摸牌（摸到的牌被吸魔邪眼转交）/.test(R.redirect.log || "")
      && !/伊万迪摸1张牌/.test(R.redirect.log || "")
      && /吸魔邪眼转交给敌A/.test(R.redirect.log || "")
      // 敌A 自己只「摸」1 张；转交来的那张已由独立战报记录，不重复算成摸牌。
      && /敌A摸1张牌/.test(R.redirect.log || ""),
      R.redirect);

    check("A26 【克罗研究记录】_repeat 额外结算仍按实体牌口径触发成长",
      R.repeat.isEntityOrVirtual === true
      && R.repeat.grewMagic === true && R.repeat.grewAttack === false,
      R.repeat);

    check("A27 真实 DOM 点击链：技能按钮 → 选中【文武决斗】→ 点敌方 → 发动 / 伤害 / 成长 / 重置",
      DOM.btnCount >= 1 && DOM.foeCount >= 1 && DOM.err === ""
      && DOM.selected.name === "文武决斗" && DOM.selected.ivandi === true
      && DOM.foeHp === 196 && DOM.attack === 5 && DOM.hand === 3
      && /手牌红2张／黑1张/.test(DOM.log || "")
      && /与我一战对敌A造成4伤害/.test(DOM.log || "")
      && /重置【文武决斗】的使用次数/.test(DOM.log || "")
      && /文武决斗结算完毕/.test(DOM.log || ""),
      DOM);

    const mm = R.magicMatrix || [];
    const vMagicSlash = mm.find(x => x.name === "魔杀" && x.virtual);
    check("A28 实体/虚拟【魔杀】都按魔力结算、都涨魔力；三张虚拟 magic 战术牌仍涨魔力，10 组矩阵 + 全库双形态扫描零差异",
      mm.length === 8
      && (R.converted || []).length === 2
      && (R.converted || []).every(x => x.d === x.g && x.d === "magic")
      && R.codexScan?.total >= 100 && R.codexScan?.errs === 0
      && R.codexScan?.magicVirtualOK === true
      && JSON.stringify(R.codexScan?.diffNames) === "[]"
      && vMagicSlash?.growthStatKey === "magic"
      && vMagicSlash?.damageStatKey === "magic"
      // 攻 9 / 魔 4：按魔力结算应打 4，不是攻击力的 9；且只有魔力 4→5。
      && vMagicSlash.real?.damage === 4
      && vMagicSlash.real?.attack === 9 && vMagicSlash.real?.magic === 5
      && vMagicSlash.real?.stacks?.magic === 1
      && !vMagicSlash.real?.stacks?.attack
      && mm.find(x => x.name === "魔杀" && !x.virtual)?.growthStatKey === "magic"
      && mm.find(x => x.name === "魔杀" && !x.virtual)?.damageStatKey === "magic"
      && mm.filter(x => ["魔法对决", "魔弹特攻", "魔王军入侵"].includes(x.name) && x.virtual)
        .every(x => x.growthStatKey === "magic")
      && mm.filter(x => !x.virtual).every(x =>
        x.growthStatKey === x.damageStatKey),
      { matrix: mm.map(x => ({ n: x.name, v: x.virtual, d: x.damageStatKey,
        g: x.growthStatKey })), real: vMagicSlash?.real,
        magicVirtualOK: R.codexScan?.magicVirtualOK });

    check("A29 改动未丢：目标必须存活敌方 / 存档层数保留 / 模板零污染 / 六模块装配与 bundle 同步",
      (R.invalidTarget || []).length === 3
      && (R.invalidTarget || []).every(x => x.ok === false && x.err === ""
        && x.usedAfter === false && !/发动文武决斗/.test(x.log || ""))
      && R.checkpoint?.roundTrip?.attack === 9
      && R.checkpoint?.roundTrip?.magic === 7
      && R.checkpoint?.roundTrip?.stacks?.attack === 4
      && R.checkpoint?.roundTrip?.stacks?.magic === 3
      && R.checkpoint?.template?.stats?.attack === 4
      && R.checkpoint?.template?.stats?.magic === 4
      && R.checkpoint?.template?.stacks === null
      && R.checkpoint?.template?.used === null
      && ["data-ivandi.js", "ivandi-common.js", "ivandi-duel.js",
        "ivandi-growth.js", "ivandi-skills.js", "ivandi-unlock-events.js"]
        .every(f => fs.existsSync(path.join(ROOT, "src/original", f)))
      && ["src/original/ivandi-common.js", "src/original/ivandi-duel.js",
        "src/original/ivandi-growth.js", "src/original/ui-common-skill-model.js",
        "src/original/skill-once-per-turn.js", "src/original/battle-turn-state.js"]
        .every(f => fs.existsSync(path.join(ROOT, f)))
      && fs.readFileSync(path.join(ROOT, "publish/bundles/battle-skills.min.js"), "utf8")
        .includes("growthStatKey"),
      { invalidTarget: R.invalidTarget, checkpoint: R.checkpoint });

    check("A30 虚拟牌按原牌攻击类型：6 张魔力杀牌 × 3 形态（含剥掉牌面字段）全按魔力；渴血杀戮 / 群尸齐攻真实链零漂移",
      (R.originMatrix || []).length === 18
      && (R.originMatrix || []).every(x => x.magicOK === true && x.err === "")
      && (R.originMatrix || []).filter(x => x.label === "虚拟剥离")
        .every(x => x.originKey === "magic" && !x.scale && !x.attackType)
      && (R.originControls || []).length === 2
      && (R.originControls || []).every(x => x.attackOK === true)
      && R.bloodthirst?.played === true && R.bloodthirst?.err === ""
      && R.bloodthirst?.damage === 4 && R.bloodthirst?.attack === 9
      && R.bloodthirst?.magic === 5
      && R.swarm?.err === "" && R.swarm?.damage === 8
      && /队友的魔杀对敌A造成4伤害/.test(R.swarm?.log || "")
      && /合成少女的魔杀对敌A造成4伤害/.test(R.swarm?.log || ""),
      { matrix: (R.originMatrix || []).filter(x => !x.magicOK),
        controls: R.originControls, bloodthirst: R.bloodthirst,
        swarm: R.swarm });

    check("A31 全库虚拟牌按原牌攻击类型：60 张模板 × 实体/虚拟/剥字段/仅留牌名四形态零差异，16 个手写载荷分类锁定",
      R.codexVirtual?.total >= 60 && R.codexVirtual?.slashTotal >= 24
      && (R.codexVirtual?.bad || []).length === 0
      && (R.handVirtual?.mustMatch || []).length === 10
      && (R.handVirtual?.mustMatch || []).every(x =>
        !!x.name && x.tplKey === x.loadKey && !!x.loadKey)
      && (R.handVirtual?.byDesign || []).length === 5
      && (R.handVirtual?.byDesign || []).every(x =>
        x.loadKey === x.want && !!x.name),
      { codexBad: R.codexVirtual?.bad,
        handBad: (R.handVirtual?.mustMatch || []).filter(x => x.tplKey !== x.loadKey),
        byDesignBad: (R.handVirtual?.byDesign || []).filter(x => x.loadKey !== x.want) });

    check("A13 ⭐文武双全：成长率 20% / 双技能 +20% 描述 / 两句台词与 fallback / 成长时播台词",
      own.growthRate === 0.2 && R.growth.rate === 0.2
      && /本场战斗你的攻击力基础值\+20%（可叠加）/.test(own.skill2Text || "")
      && /本场战斗你的魔力基础值\+20%（可叠加）/.test(own.skill2Text || "")
      && own.lines?.["文武决斗"] === "比试比试，谁是最强！"
      && own.lines?.["文武双全"] === "不要小看我，好歹我是始祖莉莉丝之女，巴比伦大魅魔。"
      && own.battleLines?.["文武双全"] === "不要小看我，好歹我是始祖莉莉丝之女，巴比伦大魅魔。"
      && R.growth.lineCalls?.length === 4
      && R.growth.lineCalls?.every(n => n === "文武双全")
      && R.skillLinesPlayed?.includes("文武双全"),
      { rate: own.growthRate, skill2Text: own.skill2Text,
        lines: own.lines, battleLines: own.battleLines,
        lineCalls: R.growth.lineCalls,
        skillLinesPlayed: R.skillLinesPlayed });

    const realErrors = errors.filter(e =>
      !/favicon|ResizeObserver loop|ERR_FILE_NOT_FOUND/.test(e));
    check("Z 全程零 JS 错误", realErrors.length === 0, realErrors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n458 伊万迪真实实机 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
