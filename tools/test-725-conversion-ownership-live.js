// 725 专项实机：搜索「所有转换类技能和饰品」，严格检查 723/724 同类归属 BUG——
// 把不是自己阵营的卡牌（originSide:"enemy" / stolenFromUid）转换后，转换态或被转换的
// 原牌被消耗（进 consumed 消耗堆 / void 自动重定向 / safeDiscard 入堆副本）时，会不会
// 绕过 BattleCards.put → CardOwnership.fix/destination 阵营守卫放错堆。
// 做法：包装 BattleCards.put 记录每次入堆（holder / pile / 归属 / 实际落点），逐条驱动
// 全库可驱动的转换入口，每条用「敌方归属牌 / 我方原生牌」双路径：
//   ① 转换态与 landed 副本都保留归属（originSide / _revertSnapshot 同源）；
//   ② 消耗落堆的 dest 与 sideOf 一致、敌方归属牌进敌方消耗堆、我方原生牌进我方消耗堆；
//   ③ 覆盖 convertAs 产物、就地改写（冰心双刺剑/快乐玩具/鲨鱼头套/暴走与极速）、
//      展示产物（神速之翼/凯莉）、饰品主动技（魅魔钢叉/鬼王扑克/刺客胶衣/淫技技师手套）、
//      角色技（疯狂射击/无脑冲撞）与 safeDiscard 三件套。
// 真实 publish 浏览器。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 3200) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = { cases: [], census: {} };
      const pool = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar", "chelsea", "dargalis"], enemies: pool.slice(0, 3) });
      const b = st.battle, M = b.allies[0], L = b.allies[1], E = b.enemies[0];
      const AP = M.pileStats, EP = E.pileStats;
      let n = 0;
      const mk = (name, x = {}) => ({ name, suit: "♠", type: "tactic", power: 0, uid: "t725_" + (n++), ...x });
      const foreign = (name, x = {}) => mk(name, { originSide: "enemy", stolenFromUid: E.uid, ...x });
      const native = (name, x = {}) => mk(name, x);
      const slash = x => ({ name: "杀（普攻）", suit: "♠", type: "slash", scale: "attack", power: 0, ...x });
      const origPut = W.BattleCards.put;
      let putCalls = [];
      const watch = () => {
        putCalls = [];
        W.BattleCards.put = function (bb, holder, card, pile, opts) {
          const landed = W.CardOwnership?.landed?.(card);
          putCalls.push({ holder: holder?.uid, pile,
            side: W.CardOwnership?.sideOf?.(bb, card),
            landedSide: W.CardOwnership?.sideOf?.(bb, landed),
            dest: W.CardOwnership?.destination?.(bb, holder, card)?.uid,
            name: card?.name, uid: card?.uid });
          return origPut.call(this, bb, holder, card, pile, opts);
        };
      };
      const unwatch = () => { W.BattleCards.put = origPut; };
      const reset = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.fateEyePrompt = null; b.phase = 4; b.activeUid = M.uid;
        b.reactionQueue = null; b.handReveal = null; b.selectedCardIndex = null;
        b.selectedCostCardIndex = null; b.pakikiProfitPicker = null;
        AP.deck = []; AP.discard = []; AP.consumed = [];
        EP.deck = []; EP.discard = []; EP.consumed = [];
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skills = []; u.ai = "machine_grunt"; u.ref = "";
          u.withererMode = null; u.usedCrazyShooting = false;
          u.usedSuccubusFork = false; u.usedDemonPoker = false;
          u.usedAssassinLatex = false; u.usedPakikiGloveTurn = null;
          u.deck = u.pileStats.deck; u.discard = u.pileStats.discard;
          u.consumed = u.pileStats.consumed;
          delete u._withererOriginal; delete u._pakikiOriginal; });
        M.ref = "emil"; L.ref = "lokar";
        AP.deck.push(mk("我方牌库"), mk("我方牌库2")); EP.deck.push(mk("敌方牌库"));
        b.allies.concat(b.enemies).forEach(u => { u.deck = u.pileStats.deck; });
        W.RelicSystem.hasEquipped = () => false;
        watch();
      };
      // 转换入口：返回 { conv, holder, kind }；kind=产物入堆 / 就地改写 / 展示产物。
      // 统一用一张「待转换牌」注入；捕获真实链生成的产物或就地改写后的原对象。
      const PATHS = {
        "01 convertAs基准": card => ({ conv: W.CardUtils.convertAs("刺杀", card,
          { void: true }), holder: M, kind: "产物入堆" }),
        "02 冰心双刺剑": card => {
          const c = slash({ ...card, name: "杀（普攻）", type: "slash", scale: "attack" });
          M.hand = [c]; W.RelicSystem.hasEquipped = (s, u, nm) => u === M && nm === "冰心双刺剑";
          W.RuinsRelicIceDagger.convertIceDaggers(st, M, [c]);
          return { conv: c, holder: M, kind: "就地改写" };
        },
        "03 快乐玩具": card => {
          M.hand = [card]; W.RelicSystem.hasEquipped = (s, u, nm) => u === M && nm === "快乐玩具";
          W.TenriPakikiCards.convertHappyToy(st, M, card);
          return { conv: card, holder: M, kind: "就地改写" };
        },
        "04 鲨鱼头套": card => {
          const c = slash({ ...card, name: "杀（普攻）", type: "slash", scale: "attack" });
          M.hand = [c]; W.RelicSystem.hasEquipped = (s, u, nm) => u === M && nm === "鲨鱼头套";
          W.UnderwaterTrainBiteSkills({ singleSlash: x => W.CardUtils.isSingleKill(x) })
            .prepareBite(st, M, c);
          return { conv: c, holder: M, kind: "就地改写" };
        },
        "05 暴走与极速": card => {
          const c = { ...card, suit: "♥" }; M.withererMode = "暴走";
          W.WithererSkills.convertBerserkCard(st, M, c);
          return { conv: c, holder: M, kind: "就地改写" };
        },
        "06 神速之翼": card => {
          M.hand = [card]; M.skills = [{ name: "神速之翼" }];
          const r = W.FloraSkills.dodgeAsFlash(st, M, E, [], {}, [], () => true);
          return { conv: r || card, holder: M, kind: "展示产物" };
        },
        "07 凯莉响应转换": card => {
          // 完整响应链：view → GuardKellySkills.responseCard（cloneEntity 展示产物，
          // 不入堆），真正入堆的是 sources 里的原牌；剪切邪斩令响应牌进消耗堆。
          M.ai = "guard_kelly"; M.hand = [card];
          const shown = W.GuardKellySkills.responseCard(M, card, "佯攻");
          W.BattleDodgeCards({ deps: { nextAnim: () => 1 },
            ctx: { hasSkill: (u, nm) => nm === "剪切邪斩" && u === E },
            canDodge: () => true }).play(st, M, E, [card]);
          return { conv: shown, holder: M, kind: "展示产物" };
        },
        "08 淫技技师手套": card => {
          const c = { ...card, suit: "♥" }; M.hand = [c]; let conv = null;
          W.TenriPakikiCards.useGlove(st, M, E,
            { name: "淫技技师手套", pakikiGlove: true, _skill: true },
            { useCard: (s, a, t, x) => { conv = x; } });
          return { conv, holder: M, kind: "产物入堆" };
        },
        "09 魅魔钢叉": card => {
          const c = { ...card, suit: "♥" }; M.hand = [c];
          W.RelicSystem.hasEquipped = (s, u, nm) => u === M && nm === "魅魔钢叉";
          let conv = null;
          const ctx = { useCard: (s, a, t, x) => { conv = x; },
            selectedHand: () => ({ i: 0, card: c, ok: true }),
            moveHand: (s, a, i, pile) => { const x = a.hand.splice(i, 1)[0];
              W.BattleCards.put(s.battle, a, x, pile, { skipAnim: true }); return x; },
            putMany: (s, a, cs, pile, opts) => W.BattleCards.putMany(s.battle, a, cs, pile, opts) };
          W.BattleCardActiveRelics({ draw: () => 0 }, ctx)
            .succubusFork(st, M, E, { name: "魅魔钢叉", _skill: true, succubusFork: true });
          return { conv, holder: M, kind: "产物入堆" };
        },
        "10 鬼王扑克": card => {
          const chosen = { ...card, type: "slash" };
          M.hand = [chosen]; W.RelicSystem.hasEquipped = (s, u, nm) => u === M && nm === "鬼王扑克";
          let conv = null;
          const ctx = { useCard: (s, a, t, x) => { conv = x; },
            selectedHand: () => ({ i: 0, card: chosen, ok: true }),
            moveHand: (s, a, i, pile) => { const x = a.hand.splice(i, 1)[0];
              W.BattleCards.put(s.battle, a, x, pile, { skipAnim: true }); return x; },
            putMany: (s, a, cs, pile, opts) => W.BattleCards.putMany(s.battle, a, cs, pile, opts) };
          W.BattleCardActiveRelics({ draw: () => 0 }, ctx)
            .demonPoker(st, M, E, { name: "鬼王扑克", _skill: true, demonPoker: true });
          return { conv, holder: M, kind: "产物入堆" };
        },
        "11 疯狂射击": card => {
          const c = { ...card, suit: "♥" }; M.hand = [c]; b.selectedCardIndex = 0;
          let conv = null;
          W.CarlosSkills.crazyShooting(st, M, {}, { useCard: (s, a, t, x) => { conv = x; } });
          return { conv, holder: M, kind: "产物入堆" };
        },
        "12 无脑冲撞": card => {
          const c = slash({ ...card, name: "杀（普攻）", type: "slash", scale: "attack" });
          M.ai = "ruins_carrier"; M.hand = [c];
          const r = W.RuinsCarrierRam.carrierRamMove(st, M);
          return { conv: r?.card || null, holder: M, kind: "产物入堆" };
        },
        "13 刺客胶衣": card => {
          M.hand = [card]; W.RelicSystem.hasEquipped = (s, u, nm) => u === M && nm === "刺客胶衣";
          let conv = null;
          const ctx = { useCard: (s, a, t, x) => { conv = x; },
            selectedHand: () => ({ i: 0, card, ok: true }),
            moveHand: (s, a, i, pile) => { const x = a.hand.splice(i, 1)[0];
              W.BattleCards.put(s.battle, a, x, pile, { skipAnim: true }); return x; },
            putMany: (s, a, cs, pile, opts) => W.BattleCards.putMany(s.battle, a, cs, pile, opts) };
          W.BattleCardActiveRelics({ draw: () => 0 }, ctx)
            .assassinLatex(st, M, E, { name: "刺客胶衣", _skill: true, assassinLatex: true });
          return { conv, holder: M, kind: "产物入堆" };
        },
      };
      const sideOf = c => W.CardOwnership.sideOf(b, c);
      const ownInfo = c => ({ originSide: c?.originSide, stolenFromUid: c?.stolenFromUid,
        snapOwn: c?._revertSnapshot?.originSide, snapUid: c?._revertSnapshot?.stolenFromUid,
        side: sideOf(c), landedSide: sideOf(W.CardOwnership.landed(c)),
        dest: W.CardOwnership.destination(b, M, c)?.uid });
      // A：每个入口 × 敌方归属 / 我方原生 × 两种消耗方式。
      for (const [entry, run] of Object.entries(PATHS))
        for (const kind of ["敌方归属", "我方原生"])
          for (const mode of ["显式consumed", "void重定向"]) {
            reset();
            const src = (kind === "敌方归属" ? foreign : native)("转换代价");
            let r;
            try { r = run(src); } catch (e) { out.cases.push({ entry, kind, mode, err: String(e) }); continue; }
            const callsBefore = putCalls.slice();
            if (r?.conv && r.kind !== "展示产物") {
              const conv = r.conv;
              if (mode === "void重定向" && !conv.void) conv.void = true;
              W.BattleCards.put(b, r.holder, conv,
                mode === "显式consumed" ? "consumed" : "discard", { skipAnim: true });
            }
            const calls = putCalls.slice();
            const landed = r?.conv ? W.CardOwnership.landed(r.conv) : null;
            // put 入堆的是 landed 副本（revertConvertedCopy 新建对象），按 name+uid+归属定位。
            const inPile = (pile, c) => (pile || []).some(x => x && x.name === c?.name
              && x.uid === c?.uid && x.originSide === c?.originSide);
            const loc = c => c ? ({ allyC: inPile(AP.consumed, c), enemyC: inPile(EP.consumed, c),
              allyD: inPile(AP.discard, c), enemyD: inPile(EP.discard, c) }) : null;
            out.cases.push({ entry, kind, mode, kindOf: r?.kind,
              hasConv: !!r?.conv, convName: r?.conv?.name,
              own: r?.conv ? ownInfo(r.conv) : null,
              callsBefore, calls, landedLoc: loc(landed),
              srcLoc: loc(src), srcOwn: ownInfo(src) });
          }
      unwatch();
      // B：safeDiscard 三件套（ivandi / muzan / roman）对就地改写态的入堆副本归属。
      const safe = [];
      for (const [name, api] of [["Ivandi", W.IvandiCommon], ["Muzan", W.MuzanCommon],
        ["Roman", W.RomanRage]])
        for (const kind of ["敌方归属", "我方原生"]) {
          reset();
          const c = slash({ ...(kind === "敌方归属" ? foreign : native)("杀（普攻）"),
            name: "杀（普攻）", type: "slash", scale: "attack" });
          M.hand = [c]; W.RelicSystem.hasEquipped = (s, u, nm) => u === M && nm === "冰心双刺剑";
          W.RuinsRelicIceDagger.convertIceDaggers(st, M, [c]);
          const copy = api.safeDiscard(c);
          W.BattleCards.put(b, M, copy, "consumed", { skipAnim: true });
          safe.push({ name, kind, copyName: copy?.name,
            own: ownInfo(copy), side: sideOf(copy),
            dest: W.CardOwnership.destination(b, M, copy)?.uid,
            loc: { allyC: AP.consumed.some(x => x.name === copy.name && x.uid === copy.uid),
              enemyC: EP.consumed.some(x => x.name === copy.name && x.uid === copy.uid) },
            origSide: sideOf(c) });
        }
      out.safe = safe;
      // C：运行时清点（转换核心 API + 归属守卫 + 转换类技能/饰品文本）
      const units = [].concat(...Object.values(W.GameData.enemies || {}).map(a => a || []),
        W.GameData.characters || [], W.GameData.testEnemies || []);
      const texts = units.flatMap(u => (u.skills || []).map(s => s.text || ""));
      out.census = {
        convertAs: typeof W.CardUtils.convertAs,
        inheritOwnership: typeof W.CardOwnership.inheritOwnership,
        landed: typeof W.CardOwnership.landed,
        iceDagger: typeof W.RuinsRelicIceDagger.convertIceDaggers,
        happyToy: typeof W.TenriPakikiCards.convertHappyToy,
        berserk: typeof W.WithererSkills.convertBerserkCard,
        convertSkillTexts: texts.filter(t => /转换|视为|当【|当.*使用/.test(t)).length,
        skillTotal: units.flatMap(u => (u.skills || []).map(s => s.name || "")).length,
        cardTotal: (W.GameData.marketCards || []).length + (W.GameData.eliteCards || []).length
          + (W.GameData.baseDeck || []).length,
      };
      return out;
    });
    const { cases, safe, census } = O;
    const expectSide = kind => kind === "敌方归属" ? "enemy" : null;
    const destOk = (side, dest) => side === "enemy"
      ? !!dest && dest.startsWith("e") : !!dest && dest.startsWith("a");
    // 每次 put 的落点必须与牌的归属同源（敌方归属→敌方单位，无归属→holder 我方）。
    const callsOk = c => c.calls.length > 0 && c.calls.every(x =>
      destOk(x.side, x.dest) && x.landedSide === x.side);
    const landedOk = c => c.kindOf === "展示产物" || !c.hasConv ? true
      : (c.kind === "敌方归属"
        ? c.landedLoc.enemyC && !c.landedLoc.allyC && !c.landedLoc.allyD && !c.landedLoc.enemyD
        : c.landedLoc.allyC && !c.landedLoc.enemyC && !c.landedLoc.allyD && !c.landedLoc.enemyD);
    ck("S1 全库转换入口矩阵：13 个入口 × 敌方归属/我方原生 × 显式 consumed / void 重定向 = 52 例全部可执行、无异常",
      cases.length === 52 && cases.every(c => !c.err), cases.filter(c => c.err));
    ck("S2 所有转换态与 landed 副本保留归属：敌方归属牌 sideOf=enemy、快照同源，我方原生牌不带归属",
      cases.filter(c => c.hasConv && c.kindOf !== "展示产物").every(c => c.kind === "敌方归属"
        ? c.own.side === "enemy" && c.own.landedSide === "enemy"
          && c.own.originSide === "enemy"
          && (!c.own.snapOwn || c.own.snapOwn === "enemy")
        : c.own.side === null && c.own.originSide === undefined),
      cases.filter(c => c.hasConv && c.kindOf !== "展示产物" && (c.kind === "敌方归属"
        ? !(c.own.side === "enemy" && c.own.landedSide === "enemy")
        : c.own.side !== null)).slice(0, 6));
    ck("S3 严格无「放错消耗牌堆」：52 例每次 put 的 dest 与归属同源，无绕过守卫的直接写堆",
      cases.every(callsOk), cases.filter(c => !callsOk(c)).slice(0, 8)
        .map(c => ({ entry: c.entry, kind: c.kind, mode: c.mode, calls: c.calls })));
    ck("S4 转换态被消耗后实体落堆正确：敌方归属牌的 landed 副本进敌方消耗堆、我方原生牌进我方消耗堆，牌堆不串",
      cases.every(landedOk), cases.filter(c => !landedOk(c)).slice(0, 8)
        .map(c => ({ entry: c.entry, kind: c.kind, mode: c.mode, landedLoc: c.landedLoc })));
    ck("S5 convertAs 产物类入口（7 个）全部继承 originSide/stolenFromUid，消耗后归敌方堆",
      cases.filter(c => c.kindOf === "产物入堆" && c.kind === "敌方归属").length === 14
      && cases.filter(c => c.kindOf === "产物入堆" && c.kind === "敌方归属")
        .every(c => c.hasConv && c.own.originSide === "enemy" && c.calls.every(x => x.side === "enemy"
          && destOk(x.side, x.dest))),
      cases.filter(c => c.kindOf === "产物入堆" && c.kind === "敌方归属"
        && (!c.hasConv || c.own.originSide !== "enemy")).slice(0, 6));
    ck("S6 就地改写类（冰心双刺剑/快乐玩具/鲨鱼头套/暴走与极速）× 双归属 × 双消耗：快照/原对象归属不丢、落堆正确",
      cases.filter(c => c.kindOf === "就地改写").length === 16
      && cases.filter(c => c.kindOf === "就地改写").every(c => c.own.side === expectSide(c.kind)
        && c.own.landedSide === expectSide(c.kind) && callsOk(c) && landedOk(c)),
      cases.filter(c => c.kindOf === "就地改写" && (!callsOk(c) || !landedOk(c))).slice(0, 6));
    ck("S7 展示产物类（神速之翼/凯莉响应转换）：产物不入堆、其原牌入堆仍走归属守卫，落点同源",
      cases.filter(c => c.kindOf === "展示产物").length === 8
      && cases.filter(c => c.kindOf === "展示产物").every(c => callsOk(c)),
      cases.filter(c => c.kindOf === "展示产物" && !callsOk(c)).slice(0, 6));
    ck("S8 safeDiscard 三件套（伊万迪/无零/罗曼）对冰心改写态的入堆副本：还原为原牌且归属保留、消耗落堆同源",
      safe.length === 6 && safe.every(x => x.side === expectSide(x.kind)
        && x.dest && destOk(x.side, x.dest)
        && (x.kind === "敌方归属" ? x.loc.enemyC && !x.loc.allyC
          : x.loc.allyC && !x.loc.enemyC)), safe);
    ck("S9 运行时清点：convertAs / inheritOwnership / landed 与四处转换核心 API 齐备，技能与卡牌池非空",
      census.convertAs === "function" && census.inheritOwnership === "function"
      && census.landed === "function" && census.iceDagger === "function"
      && census.happyToy === "function" && census.berserk === "function"
      && census.skillTotal > 200 && census.cardTotal > 300
      && census.convertSkillTexts >= 10, census);
    const bad = errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S10 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) {
    fail++; console.log("FATAL " + (e && e.stack || e));
  } finally {
    await br.close();
  }
  console.log(`\n725 全库转换类技能/饰品归属复查实机  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
