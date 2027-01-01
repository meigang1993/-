// 743 实机：检查所有「虚拟牌类 / 临时牌类」技能与饰品生成物的效果是否与原牌一致，
// 并确认临时牌类没有 742 那种「效果与描述不一致」的同类问题。
// 真实 publish 浏览器 + 真实全局函数：CardUtils.fromEntity/copyPlayable/clean、
// BattleSystem.useCard/useVirtualKill、渴血杀戮 slashPool、解答迷惑 tutorPool。
// A 33 个生成器（虚拟类 18 + 临时类 15）× 实体原牌统一基准：字段同源 + 实际结算战报/掉血一致；
// B 渴血杀戮 28 张虚拟杀 / 解答迷惑 22 张临时战术 × 实体原牌逐张段数一致；
// C 742 覆盖对照：虚拟牌不继承 fixedRepeats 精确复现 1 段（双重打杀应 2 段）；
// D 手牌数口径例外（魔之连杀 / 拼杀）按卡面描述单独验收，非丢段；
// E 741 收窄回归 + 零 JS 错误。出包保持停止，产物仅本地。
process.env.PLAYWRIGHT_BROWSERS_PATH = "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { red.push(n); console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 8000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const allErrors = [];
  try {
    const pg = await br.newPage({ viewport: { width: 1600, height: 1000 } });
    allErrors.push(HELP.collectErrors(pg));
    await HELP.startRegressionBattle(pg);
    const out = await pg.evaluate(async () => {
      const W = window, st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
      let logs = [];
      const origAdd = W.BattleLog.add;
      W.BattleLog.add = function (s, t) { try { logs.push(String(t)); } catch (e) {} return origAdd.call(this, s, t); };
      W.BattleEffects.play = async (s, commit) => { try { return commit?.(); } catch (e) { return false; } };
      W.BattleEffects.whenIdle = () => Promise.resolve(true);
      W.BattleEffects.recover = () => {};
      W.GameAssets = Object.assign({}, W.GameAssets, { preloadBattle: () => Promise.resolve([]) });
      W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
      W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
      W.GameBGM = Object.assign({}, W.GameBGM, { unlock: () => {}, update: () => {}, playCurrent: () => {} });
      let sq = 0;
      const mk = (n, suit) => ({ name: n, suit, type: "tactic", power: 0, text: "", uid: "t743_" + (sq++) + "_" + Math.random().toString(36).slice(2) });
      const pool = W.GameData.enemies.ruins_sand_city || [];
      const tpl = pool.find(e => e.id === "noble_soldier") || W.GameData.testEnemies[0];
      const fresh = async () => {
        await W.BattleSetup().create(st, "ruins_sand_city", () => {},
          { test: true, allyIds: ["lokar", "manny"], enemies: [tpl, tpl] });
        const b = st.battle;
        b.animQueue = []; b.played = []; b.shownPlayed = [];
        st.battleLog = []; st.log = []; logs = [];
        b.locked = false; b.judgement = null; b.fateEyePrompt = null;
        b.phase = 4; b.turn = 141; b.roundNo = 9; b.roundIndex = 0;
        b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
        b.pendingTargetUids = null; b.mantisExtraPickable = false; b.comboPartnerUid = null;
        b.handReveal = null; b.noaCharmDiscard = null; b.thunderHammer = null;
        b.krowRepeatResume = null; b.supportHandoff = null; b.chelseaPhantomHand = null;
        b.chelseaPhantomChoice = null; b.victoryScreen = null; b.testComplete = false;
        b.defeat = false; b.manualCounter = null; b.selectedBagIndexes = null; b.combo = 0;
        W.BattleEffects.animating = false; W.BattleEffects.draining = false;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.block = 0; u.noResponse = false; u.skipPlayPhase = false;
          u.skipDrawPhase = false; u.drawLockedThisTurn = false; u.frozenSlash = false;
          u.battleRelics = []; u.charge = 0; u.usedEmilTentacleTrap = false; u.poop = false;
          u.ai = "machine_grunt";
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
          u.consumed = u.pileStats?.consumed || [];
        });
        b.allies.concat(b.enemies).forEach(u => {
          u.pileStats.deck = Array.from({ length: 12 }, (_, i) => mk("牌库" + i, "♠"));
          u.deck = u.pileStats.deck;
          u.hand = [];
        });
        b.activeUid = b.allies[0].uid;
        b.roundOrder = b.allies.concat(b.enemies).map(u => u.uid);
        return b;
      };
      const C = W.CardUtils;
      const src = n => W.GameData.cardCodex.find(c => c.name === n);
      const dmg = () => logs.filter(t => /造成\d+.*伤害|造成\d+点/.test(t));
      const RUNTIME = new Set(["_pendingDraw", "_countAsPlayed", "_playedFromHand", "_playedFlightDone",
        "_playedTargetUid", "_playedDamageSkipped", "_slashTextShown", "_attackAnimQueued",
        "_attackAnimDamagePending", "_extraSlashResolution", "_extraSlashTextQueued", "_targetUids",
        "_costCard", "lastHpLoss", "totalHpLoss", "headshotDone", "headshotQueued",
        "headshotMultiplier", "chargeMultiplier", "gatlingRepeats", "targetUids", "nextTargetIndex"]);
      const keys = c => Object.keys(c || {}).filter(k => !RUNTIME.has(k) && !k.startsWith("_")
        && !["suitsText", "source", "suits", "uid"].includes(k));
      const play = async (card, mode) => {
        const b = await fresh();
        const A = b.allies[0], F = b.enemies;
        A.intent = 9;
        let err = null, ok = null;
        try {
          if (mode === "entity" || mode === "temp") { A.hand = [card]; ok = W.BattleSystem.useCard(st, A, F[0], card); }
          else if (mode === "vkill") ok = W.BattleSystem.useVirtualKill(st, A, F[0], card);
          else ok = W.BattleSystem.useCard(st, A, F[0], card);
          await sleep(0);
        } catch (e) { err = String(e).slice(0, 160); }
        return { ok, err, dmgN: dmg().length, logs: dmg().slice(0, 8), all: logs.slice(0, 10),
          hp: F[0].hp, totalLoss: F.reduce((t, u) => t + 5000 - u.hp, 0),
          intent: A.intent, logN: logs.length, combo: b.combo };
      };
      const entityCard = n => { const c = { ...src(n), suit: "♦" }; delete c.suitsText; delete c.source; return c; };
      // ── A 生成器清单（源码出处逐一登记）──
      const FE = (n, x) => C.fromEntity(n, x);
      const CP = (b, x) => C.copyPlayable(b, x);
      const CL = (b, x) => C.clean(b, x);
      const LIT = { name: "杀（普攻）", type: "slash", power: 0, scale: "attack", suit: "" };
      const TEMP = { temporary: true, void: true, noIntentCost: true };
      const BLOOD = { _skill: true, _skipHandMove: true, mieryulaBloodthirstVirtual: true, noBloodlustCost: true };
      const SPECS = [
        // 虚拟牌类技能/饰品
        { g: "渴血杀戮", k: "virtual", n: "双重打杀", route: "virtual", f: () => FE("双重打杀", BLOOD) },
        { g: "渴血杀戮", k: "virtual", n: "杀（普攻）", route: "virtual", f: () => FE("杀（普攻）", BLOOD) },
        { g: "渴血杀戮", k: "virtual", n: "机枪扫杀", route: "virtual", f: () => FE("机枪扫杀", BLOOD) },
        { g: "渴血杀戮", k: "virtual", n: "咬杀", route: "virtual", f: () => FE("咬杀", BLOOD) },
        { g: "渴血杀戮", k: "virtual", n: "魔之连杀", route: "virtual", handCount: true, f: () => FE("魔之连杀", BLOOD) },
        { g: "血色刺伞", k: "virtual", n: "机枪扫杀", route: "virtual", f: () => FE("机枪扫杀", { _skipHandMove: true, skipAfterCardPlayed: true, skipMvpCardCount: true, bloodUmbrella: true, forceAutoResponse: true }) },
        { g: "疯狂屠戮", k: "virtual", n: "机枪扫杀", route: "virtual", f: () => FE("机枪扫杀", { _skipHandMove: true, skipAfterCardPlayed: true, skipMvpCardCount: true }) },
        { g: "妖刀村雨", k: "virtual", n: "杀（普攻）", route: "vkill", f: () => FE("杀（普攻）", { noIntentCost: true, sourceName: "妖刀村雨", _skipUseKillTriggers: true }) },
        { g: "控神魔眼", k: "virtual", n: "与我一战", route: "virtual", f: () => FE("与我一战", { _skipHandMove: true, skillName: "控神魔眼" }) },
        { g: "神速飞剑", k: "virtual", n: "刺杀", route: "virtual", f: () => FE("刺杀", { _floraBlade: true }) },
        { g: "神速之袭", k: "virtual", n: "刺杀", route: "virtual", f: () => FE("刺杀", { _entitySourceCard: null, _speedAssaultSettlement: 1 }) },
        { g: "刺刀AK47反击", k: "virtual", n: "杀（普攻）", route: "virtual", f: () => FE("杀（普攻）", { mannyCounter: true, counterattack: true }) },
        { g: "终焉回旋斩", k: "virtual", n: "魔杀", route: "virtual", f: () => FE("魔杀", { allTargets: [], aoeLineShown: true }) },
        { g: "无限暗刃", k: "virtual", n: "机枪扫杀", route: "virtual", f: () => FE("机枪扫杀", { allTargets: [], aoeLineShown: true, responseKind: "dodge" }) },
        { g: "歼灭模式", k: "virtual", n: "机枪扫杀", route: "virtual", f: () => FE("机枪扫杀", { allTargets: [], aoeLineShown: true }) },
        { g: "机尾机枪", k: "virtual", n: "机枪扫杀", route: "virtual", f: () => FE("机枪扫杀", { allTargets: [], aoeLineShown: true, responseKind: "dodge", skipCriticalFx: true }) },
        { g: "幻影剑舞", k: "virtual", n: "杀（普攻）", route: "virtual", f: () => FE("杀（普攻）", { ignoreResponse: true }) },
        { g: "拷贝魔眼(虚拟杀)", k: "virtual", n: "双重打杀", route: "vkill", f: () => CP(src("双重打杀"), { virtual: true, edisChain: false, _edisVirtualSlash: true }) },
        // 临时牌类技能/饰品
        { g: "解答迷惑", k: "temp", n: "双重打杀", route: "temp", f: () => { const c = { ...src("双重打杀"), suit: "♦", ...TEMP, wendyTutorGenerated: true, generatedBySkill: "解答迷惑" }; delete c.suitsText; delete c.source; return c; } },
        { g: "解答迷惑", k: "temp", n: "机枪扫杀", route: "temp", f: () => { const c = { ...src("机枪扫杀"), suit: "♦", ...TEMP, wendyTutorGenerated: true, generatedBySkill: "解答迷惑" }; delete c.suitsText; delete c.source; return c; } },
        { g: "解答迷惑", k: "temp", n: "与我一战", route: "temp", f: () => { const c = { ...src("与我一战"), suit: "♦", ...TEMP, wendyTutorGenerated: true, generatedBySkill: "解答迷惑" }; delete c.suitsText; delete c.source; return c; } },
        { g: "拷贝魔眼(临时)", k: "temp", n: "双重打杀", route: "temp", f: () => CP(src("双重打杀"), { copiedByEdis: true, ...TEMP, generatedBySkill: "拷贝魔眼" }) },
        { g: "杀欲窥视", k: "temp", n: "双重打杀", route: "temp", f: () => CP(src("双重打杀"), { ...TEMP, withererPeekSlash: true, generatedBySkill: "杀欲窥视" }) },
        { g: "龙眼双刃斧", k: "temp", n: "双重打杀", route: "temp", f: () => CL(src("双重打杀"), { ...TEMP, generatedBySkill: "龙眼双刃斧" }) },
        { g: "影舞步", k: "temp", n: "双重打杀", route: "temp", f: () => CP(src("双重打杀"), { ...TEMP, generatedBySkill: "影舞步" }) },
        { g: "红缨连鬼斩", k: "temp", n: "杀（普攻）", route: "vkill", f: () => FE("杀（普攻）", { ...TEMP, ignoreResponse: true, skipAfterCardPlayed: true, skipMvpCardCount: true, _skipHandMove: true, _skipPlayedSlashFlag: true, _chiyoChainVirtual: true, generatedBySkill: "红缨连鬼斩", sourceName: "红缨连鬼斩" }) },
        { g: "淫气改造", k: "temp", n: "咬杀", route: "vkill", f: () => FE("咬杀", { ...TEMP, generatedBySkill: "淫气改造", ignoreResponse: true }) },
        { g: "外神之眼", k: "temp", n: "杀（普攻）", route: "vkill", f: () => CP(LIT, { ...TEMP, generatedBySkill: "外神之眼" }) },
        { g: "百眼魅魔", k: "temp", n: "杀（普攻）", route: "vkill", f: () => CP(LIT, { ...TEMP, generatedBySkill: "百眼魅魔" }) },
        { g: "螺旋桨", k: "temp", n: "杀（普攻）", route: "vkill", f: () => CP(LIT, { ...TEMP, generatedBySkill: "螺旋桨" }) },
        { g: "偷袭", k: "temp", n: "杀（普攻）", route: "vkill", f: () => CP(LIT, { ...TEMP, generatedBySkill: "偷袭" }) },
        { g: "混乱", k: "temp", n: "杀（普攻）", route: "vkill", f: () => CP(LIT, { ...TEMP, generatedBySkill: "混乱" }) },
        { g: "群尸齐攻", k: "temp", n: "双重打杀", route: "vkill", f: () => CP({ ...C.clean(src("双重打杀")), name: "双重打杀", type: "slash" }, { virtual: true, ...TEMP, _skipHandMove: true, skipAfterCardPlayed: true, skipMvpCardCount: true, _skipPlayedSlashFlag: true, generatedBySkill: "群尸齐攻", _ghoulSwarmVirtual: true }) },
      ];
      const matrix = [];
      for (const s of SPECS) {
        let card = null, buildErr = null;
        try { card = s.f(); } catch (e) { buildErr = String(e); }
        const sk = keys(src(s.n)), gk = keys(card);
        const missing = sk.filter(k => !gk.includes(k));
        const ref = await play(entityCard(s.n), "entity");
        const gen = card ? await play({ ...card }, s.route) : null;
        matrix.push({ g: s.g, k: s.k, n: s.n, route: s.route, handCount: !!s.handCount,
          buildErr, missing, skN: sk.length, gkN: gk.length, ref, gen });
      }
      // ── B 全牌池 × 实体原牌逐张段数 ──
      const slashNames = W.MieryulaSkills.slashPool(st).map(c => c.name);
      const tacticNames = W.WendySkills.tutorPool(st).map(c => c.name);
      const poolRows = [];
      for (const n of slashNames) {
        const e = await play(entityCard(n), "entity");
        const v = await play(FE(n, { suit: "♦", ...BLOOD }), "virtual");
        poolRows.push({ t: "slash", n, e: { dmgN: e.dmgN, hp: e.hp, totalLoss: e.totalLoss },
          v: { dmgN: v.dmgN, hp: v.hp, totalLoss: v.totalLoss }, err: e.err || v.err });
      }
      for (const n of tacticNames) {
        const e = await play(entityCard(n), "entity");
        const c = { ...src(n), suit: "♦", ...TEMP, wendyTutorGenerated: true, generatedBySkill: "解答迷惑" };
        delete c.suitsText; delete c.source;
        const v = await play(c, "temp");
        poolRows.push({ t: "tactic", n, e: { dmgN: e.dmgN, hp: e.hp, totalLoss: e.totalLoss },
          v: { dmgN: v.dmgN, hp: v.hp, totalLoss: v.totalLoss }, err: e.err || v.err });
      }
      // ── C 742 覆盖对照 ──
      const fixed = FE("双重打杀", { suit: "♦", ...BLOOD });
      const reverted = FE("双重打杀", { suit: "♦", ...BLOOD }); reverted.fixedRepeats = 0;
      const control = { fixed: await play(fixed, "virtual"), reverted: await play(reverted, "virtual") };
      // ── D 手牌数口径例外：给虚拟【魔之连杀】使用者 2 张手牌杀，连锁应等于手牌数 ──
      const chainRow = matrix.find(r => r.g === "渴血杀戮" && r.n === "魔之连杀");
      // ── E 741 收窄回归 ──
      const b = await fresh();
      const A = b.allies[0];
      const status = W.BattleStatusCardRegistry.create("slime");
      const CONVERSION = ["succubusFork", "assassinLatex", "demonPoker", "crazyShooting", "pakikiGlove", "emilTentacleTrap"];
      const RESTORED = ["bloodPact", "elranaHeal", "elranaBag", "ailengBet", "dargalisCarry", "ghoulBreast"];
      const scope = [...CONVERSION, ...RESTORED].map(f => ({ f,
        status: W.BattleSystem.canSelectHandCost(A, { name: "t", type: "skill", [f]: true }, status, b, 0) }));
      return { matrix, poolRows, slashN: slashNames.length, tacticN: tacticNames.length,
        control, chainRow, scope, CONVERSION, RESTORED };
    });
    const { matrix, poolRows, slashN, tacticN, control, chainRow, scope, CONVERSION, RESTORED } = out;
    const fieldBad = matrix.filter(r => r.buildErr || r.missing.length);
    const effectBad = matrix.filter(r => !r.handCount && r.gen &&
      (r.gen.dmgN !== r.ref.dmgN || r.gen.hp !== r.ref.hp || r.gen.totalLoss !== r.ref.totalLoss));
    const genErrs = matrix.filter(r => r.gen?.err || r.ref?.err);
    const HAND_COUNT = ["魔之连杀", "拼杀"];
    const poolBad = poolRows.filter(r => r.err || (!HAND_COUNT.includes(r.n)
      && (r.e.dmgN !== r.v.dmgN || r.e.hp !== r.v.hp || r.e.totalLoss !== r.v.totalLoss)));
    ck("A 33 个虚拟/临时牌生成器字段与实体原牌同源（无缺失字段、无构造/结算异常）",
      matrix.length === 33 && fieldBad.length === 0 && genErrs.length === 0,
      { n: matrix.length, fieldBad, genErrs: genErrs.slice(0, 5) });
    ck("A 全部虚拟牌类技能/饰品实际结算效果与原牌一致（段数/掉血/总伤害逐项相等；手牌数口径例外除外）",
      effectBad.length === 0 && matrix.filter(r => r.k === "virtual").length === 18,
      effectBad.map(r => ({ g: r.g, n: r.n, gen: r.gen, ref: r.ref })));
    ck("A 全部临时牌类技能/饰品实际结算效果与原牌一致（无 742 同类问题）",
      matrix.filter(r => r.k === "temp" && !r.handCount).every(r => r.gen
        && r.gen.dmgN === r.ref.dmgN && r.gen.hp === r.ref.hp && r.gen.totalLoss === r.ref.totalLoss)
      && matrix.filter(r => r.k === "temp").length === 15,
      matrix.filter(r => r.k === "temp" && (!r.gen || r.gen.dmgN !== r.ref.dmgN)).map(r => r.g + "×" + r.n));
    ck("B 渴血杀戮 28 张虚拟杀 + 解答迷惑 22 张临时战术 × 实体原牌逐张段数一致（魔之连杀/拼杀按手牌数口径除外）",
      slashN >= 28 && tacticN >= 22 && poolBad.length === 0,
      poolBad.slice(0, 8));
    ck("C 742 修复覆盖两类生成物：虚拟【双重打杀】2 段；撤销 fixedRepeats 继承精确复现 1 段失效",
      control.fixed.dmgN === 2 && control.reverted.dmgN === 1, control);
    ck("D 手牌数口径例外登记：虚拟【魔之连杀】连锁按卡面「你【杀】牌数量」而非丢段，实体牌离手补 +1",
      !!chainRow && chainRow.handCount && chainRow.ref.dmgN === chainRow.gen.dmgN + 1
      && HAND_COUNT.every(n => poolRows.some(r => r.n === n)),
      { chainRow, handCountRows: poolRows.filter(r => HAND_COUNT.includes(r.n)) });
    ck("E 741 转换类选牌态收窄回归 + 零 JS 错误",
      scope.filter(r => CONVERSION.includes(r.f)).every(r => r.status === false)
      && scope.filter(r => RESTORED.includes(r.f)).every(r => r.status === true)
      && allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      { scope, errs: allErrors.flat().slice(0, 5) });
    require("fs").writeFileSync("/tmp/743-rows.json", JSON.stringify(out));
    console.log(`\n743 虚拟牌/临时牌技能与饰品效果一致性实机  ${pass} 通过 / ${red.length} 失败`);
    if (red.length) console.log("RED", red.join(" | "));
    await pg.close();
  } catch (e) { console.log("FATAL " + (e && e.stack || e)); red.push("FATAL"); }
  finally { await br.close(); }
  process.exit(red.length ? 1 : 0);
})();
