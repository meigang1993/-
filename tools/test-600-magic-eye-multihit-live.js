// 600 回归魔眼实际效果 + 受到连击/多段攻击断续复查 · 真实 publish 浏览器实机
// 用户「检查回归魔眼实际效果，还有受到连击或多段攻击有没有断续BUG」。
// 口径延续 598：真实 BattleSystem.useCard / damage / EnemyDamageHooks.afterDamage /
// BattleReactionQueue.captureHitContinuation / resumeInterruptedActions 续跑链，
// 不直调 afterDamageTaken 冒充「实机」。夹具只负责发手牌、挂受击类技能模板、
// 代为消费动画与弹窗（595 同款），机制全走产品代码。
// 修复前留证（真实链）：同花色实体牌伤害被护甲全额吸收（hpLoss=0 / blockLoss=20）
// 时，魔眼日志 0 条、夺牌 0 张；594 已把【魔后宝石】按「真实命中口径」扩到含
// 护甲值伤害，魔眼漏了 blockLoss 参数，属同款口径不一致真 BUG。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 900) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    // 真实英雄级艾恩装配
    await page.evaluate(async () => {
      const W = window, st = W.state;
      const boss = W.DungeonEnemyGroups.enemiesFor(
        { missionId: "demon_castle", difficultyId: "hell" }, "boss", st);
      (st.testEquipment ||= {}).preshi = [];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: boss, allyIds: ["preshi", "lokar", "manny"] });
      const b = st.battle, en = b.enemies[0];
      W.__b = b; W.__en = en;
      W.BattleAI.choose = () => null; // 夹具隔离真实回合推进的 AI 介入（595 同款）
      W.__stats = { hp: en.maxHp, attack: en.stats.attack,
        magic: en.stats.magic, speed: en.stats.speed };
      W.__lines = [];
      const origLine = W.BattleLines?.skill;
      if (origLine) W.BattleLines.skill = function () {
        W.__lines.push(arguments[2] || arguments[3] || ""); return origLine.apply(this, arguments);
      };
      // 通用夹具：手牌、护甲、挂起键、动画队列（dropAnims 让受击类面板能真实激活并置锁）
      W.__reset = (opt = {}) => {
        b.phase = 4; b.activeUid = b.allies[0].uid; b.locked = false; b.animQueue = [];
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.kaiichiShare = null; b.kaiichiShareQueue = [];
        b.counterTrigger = null; b.counterTriggerQueue = [];
        b.opheliaGuard = null; b.manualDodge = null; b.combo = 0;
        b.einGemHits = {}; delete b.einPlayFlags; b._deferSharePrompts = false;
        delete b._counterTriggerResolving; delete b._reactionFlushing;
        delete b._reactionNested;
        // 夹具残留防护：A3 把艾恩打到 hp=0 会让 checkEnd 写结算屏标志，
        // 若不清，后续 captureHitContinuation 会把剩余段当「结算中」整段丢掉，
        // 且 render 不再画战斗单位（不是产品 BUG，是夹具状态泄漏）。
        b.victoryScreen = null; b.pendingVictory = null; b.pendingDefeat = null;
        b.defeat = null; b.testComplete = null; b.victory = null;
        delete b.defeatedEnemyIds;
        en.hp = 3600; en.maxHp = 3600; en.block = opt.block || 0; en.hand = [];
        en.usedMagicEye = true; en.magicEyeSuit = "♠";
        en.ref = "demon_queen_ein"; en.id = "demon_queen_ein"; en.ai = "demon_queen_ein";
        en.skills = [{ name: "回归魔眼" }, { name: "拉米亚暴虐" }, { name: "魔天剑制" }];
        b.allies.forEach((u, i) => {
          u.hp = 9000; u.maxHp = 9000; u.block = 0;
          u.hand = Array.from({ length: opt.hands || 8 },
            (_, j) => ({ name: `${i}-${j}`, type: "tactic", suit: "♥" }));
          u.deck = Array.from({ length: 24 }, () => ({ name: "判定", type: "tactic", suit: "♠" }));
          u.discard = []; u.ref = undefined; u.skills = [];
          u.stats = Object.assign({}, u.stats, { attack: 20, magic: 20, handLimit: 99 });
        });
        if (opt.dropAnims) {
          // 夹具里动画队列无人消费：丢弃视觉事件，让 BattleCounterTriggers.activatePending
          // 与续跑链按产品代码真实置锁 / 激活（595 断续夹具同款代为播完）。
          b.animQueue.push = function () { return this.length; };
        }
        st.log = []; W.__lines = []; W.render?.();
      };
      // 真实打出一张牌（我方为攻击方、艾恩为受击方）
      W.__play = (card, target) => {
        const a = b.allies[0];
        a.hand.push(card);
        W.BattleSystem.useCard(st, a, target || en, card);
        return card;
      };
      W.__snap = () => {
        const logs = (st.log || []).map(x => String(x.text || x));
        return {
          eye: logs.filter(x => /回归魔眼触发/.test(x)).length,
          eyeLines: W.__lines.filter(x => /回归魔眼/.test(String(x))).length,
          hits: logs.filter(x => /对魔后艾恩造成/.test(x)).length,
          enHand: en.hand.length, foeHands: b.allies.map(u => u.hand.length),
          enHp: en.hp, enBlock: en.block, suit: en.magicEyeSuit,
          logs: logs.slice(0, 40),
          locked: !!b.locked, rq: (b.reactionQueue || []).length,
          resume: !!b.manualDodgeResume, din: !!b.demonInvasionResume,
          ct: !!b.counterTrigger, ctQ: (b.counterTriggerQueue || []).length,
          guard: !!b.opheliaGuard, share: !!b.kaiichiShare,
          dodge: !!b.manualDodge, flushing: !!b._reactionFlushing,
          stealEvents: (b.animQueue || []).filter(e => e?.type === "stealCard").length,
        };
      };
    });

    // ── A 实际效果 ──
    const A = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, en = W.__en;
      const out = {};
      // A0 真实开眼：判定牌花色写进 magicEyeSuit，头像大花色圆牌同步
      b.animQueue = []; en.usedMagicEye = false; en.magicEyeSuit = undefined;
      W.DemonCastleBossCardEffects.resolve(st, en, null, { magicEye: true }, {});
      W.render?.();
      const badge = document.querySelector(".joker-suit-badge.magic-eye-suit-badge");
      out.eye = { suit: en.magicEyeSuit, used: !!en.usedMagicEye,
        badge: badge?.textContent || null,
        font: badge ? parseFloat(getComputedStyle(badge).fontSize) : 0,
        title: badge?.getAttribute("title") || "" };
      // A1 单段同花色实体杀：夺所有存活敌方各 1 张，牌堆总数守恒、归属随牌
      W.__reset();
      const before = b.allies.reduce((s, u) => s + u.hand.length, 0) + en.hand.length;
      const c1 = { name: "杀（普攻）", suit: "♠", type: "slash",
        noIntentCost: true, ignoreResponse: true };
      W.__play(c1);
      const s1 = W.__snap();
      out.single = { ...s1, totalBefore: before,
        totalAfter: b.allies.reduce((s, u) => s + u.hand.length, 0) + en.hand.length,
        stolen: en.hand.map(c => ({ name: c.name, from: c.stolenFromUid, pending: !!c._pendingDraw })),
        dmg: 3600 - en.hp };
      // A2 护甲全额吸收 / 部分吸收（600 修复点）
      W.__reset({ block: 9999 });
      W.__play({ name: "杀（普攻）", suit: "♠", type: "slash",
        noIntentCost: true, ignoreResponse: true });
      out.fullBlock = { ...W.__snap(), blockAfter: en.block };
      W.__reset({ block: 5 });
      W.__play({ name: "杀（普攻）", suit: "♠", type: "slash",
        noIntentCost: true, ignoreResponse: true });
      out.partBlock = { ...W.__snap(), blockAfter: en.block, dmg: 3600 - en.hp };
      // A3 负向矩阵：异花色 / 虚拟牌 / 技能载荷 / 战术牌 / 时停 / 艾恩阵亡
      const neg = [];
      const cases = [
        ["异花色", { name: "杀（普攻）", suit: "♥", type: "slash", noIntentCost: true, ignoreResponse: true }],
        ["虚拟杀", { name: "杀（普攻）", suit: "♠", type: "slash", virtual: true,
          ignoreResponse: true, noIntentCost: true }],
        ["技能载荷", { name: "魔王千影杀", suit: "♠", type: "skill", ignoreResponse: true }],
        ["非杀实体牌", { name: "物资补给", suit: "♠", type: "tactic" }],
      ];
      for (const [label, card] of cases) {
        W.__reset(); W.__play(card);
        const s = W.__snap(); neg.push({ label, eye: s.eye, enHand: s.enHand, hits: s.hits });
      }
      W.__reset();
      window.MieryulaTimeStop = window.MieryulaTimeStop || {};
      const origStop = W.MieryulaTimeStop.isSkillDisabled;
      W.MieryulaTimeStop.isSkillDisabled = u => u === en;
      W.__play({ name: "杀（普攻）", suit: "♠", type: "slash", noIntentCost: true, ignoreResponse: true });
      neg.push({ label: "时停", eye: W.__snap().eye, enHand: W.__snap().enHand });
      W.MieryulaTimeStop.isSkillDisabled = origStop;
      W.__reset(); en.hp = 0;
      W.__play({ name: "杀（普攻）", suit: "♠", type: "slash", noIntentCost: true, ignoreResponse: true });
      neg.push({ label: "阵亡", eye: W.__snap().eye, enHand: W.__snap().enHand });
      out.neg = neg;
      // A4 群体杀：只有艾恩承伤段触发，其它友方目标段不误夺
      W.__reset();
      const sweep = { name: "机枪扫杀", suit: "♠", type: "slash", sweep: true,
        targetless: true, noIntentCost: true, ignoreResponse: true };
      W.__play(sweep);
      out.sweep = W.__snap();
      return out;
    });
    ck("A0 真实开眼：判定花色写入 magicEyeSuit、头像大花色圆牌 18px 同步、悬停说明完整",
      !!A.eye.suit && A.eye.used && A.eye.badge === A.eye.suit
      && A.eye.font === 18 && /获得所有敌方角色各1张手牌/.test(A.eye.title), A.eye);
    ck("A1 同花色实体单体杀：夺 3 名存活敌方各 1 张、牌堆总数守恒、归属随牌、真实伤害与战报/台词/动画",
      A.single.eye === 1 && A.single.enHand === 3
      && A.single.foeHands.every(n => n === 7)
      && A.single.totalBefore === A.single.totalAfter
      && A.single.stolen.every(x => !!x.from && x.pending)
      && A.single.dmg === 20 && A.single.hits === 1
      && A.single.eyeLines >= 1
      && A.single.logs.some(x => /回归魔眼触发.*共3张/.test(x)),
      { eye: A.single.eye, enHand: A.single.enHand, foeHands: A.single.foeHands,
        total: [A.single.totalBefore, A.single.totalAfter], stolen: A.single.stolen,
        dmg: A.single.dmg, lines: A.single.eyeLines });
    ck("A2 护甲全额/部分吸收按全库真实命中口径照样夺牌（600 修复点：blockLoss 透传）",
      A.fullBlock.eye === 1 && A.fullBlock.enHand === 3
      && A.fullBlock.blockAfter === 9979 && 3600 - A.fullBlock.enHp === 0
      && A.partBlock.eye === 1 && A.partBlock.enHand === 3
      && A.partBlock.dmg === 15 && A.partBlock.blockAfter === 0,
      { full: [A.fullBlock.eye, A.fullBlock.enHand, A.fullBlock.blockAfter],
        part: [A.partBlock.eye, A.partBlock.enHand, A.partBlock.dmg] });
    ck("A3 六类负向零误触发：异花色 / 虚拟杀 / 技能载荷 / 非杀实体牌 / 时停 / 艾恩阵亡",
      A.neg.length === 6 && A.neg.every(x => x.eye === 0 && (x.enHand === undefined || x.enHand === 0)),
      A.neg);
    ck("A4 群体杀只在艾恩承伤段触发一次，其它目标段不误夺",
      A.sweep.eye === 1 && A.sweep.enHand === 3 && A.sweep.hits === 1, A.sweep);

    // ── B 连击 / 多段断续 ──
    const RUN = spec => `(() => {
      const W=window,st=W.state,b=W.__b,en=W.__en;
      W.__reset(${JSON.stringify(spec.reset || {})});
      ${spec.setup || ""}
      const K=${JSON.stringify(spec.card)};
      W.__play(K, ${spec.target || "en"});
      return W.__snap();
    })()`;
    const SETTLE = `(async () => {
      const W=window,st=W.state,b=W.__b;
      W.render?.();
      if (!b.counterTrigger && b.counterTriggerQueue?.length) {
        b.animQueue = []; W.BattleCounterTriggers?.activatePending?.(b);
      }
      if (b.counterTrigger) {
        await W.BattleSystem.resolveCounterTrigger(st, false, W.render); return "counter";
      }
      if (b.opheliaGuard) { W.BattleSystem.resolveOpheliaGuard(st, null, W.render); return "guard"; }
      if (b.kaiichiShare) { b.kaiichiShare = null; b.kaiichiShareQueue = null; b.locked = false; }
      if (!b.locked) await W.BattleSystem.resumeInterruptedActions(st);
      return W.__snap();
    })()`;
    const settle = async () => {
      const trace = [];
      for (let i = 0; i < 80; i++) {
        const s = await page.evaluate(SETTLE);
        trace.push(s);
        await sleep(130);
        if (typeof s === "object" && i > 4 && !s.locked && !s.rq && !s.resume
          && !s.din && !s.ct && !s.ctQ && !s.guard && !s.share) break;
      }
      return { last: trace[trace.length - 1], panels: trace.filter(x => x === "counter").length,
        steps: trace.length, trace: trace.slice(0, 6) };
    };
    const K4 = { name: "杀（普攻）", suit: "♠", type: "slash",
      noIntentCost: true, ignoreResponse: true, gatlingRepeats: 4 };
    const B1 = await page.evaluate(RUN({ card: K4 }));
    ck("B1 4 段连击（gatlingRepeats=4）：逐段各夺一次、4×3 张、4 段伤害、零吞段零重复",
      B1.eye === 4 && B1.hits === 4 && B1.enHand === 12
      && B1.foeHands.every(n => n === 4) && B1.eyeLines >= 4
      && !B1.locked && !B1.rq, B1);
    const B2 = await page.evaluate(RUN({ card: { name: "双重打杀", suit: "♠", type: "slash",
      fixedRepeats: 2, noIntentCost: true, ignoreResponse: true } }));
    ck("B2 双重打杀（fixedRepeats=2）：2 段各夺一次、6 张、2 段伤害",
      B2.eye === 2 && B2.hits === 2 && B2.enHand === 6
      && B2.foeHands.every(n => n === 6), B2);
    const B3 = await page.evaluate(RUN({ card: { name: "杀（普攻）", suit: "♠",
      type: "slash", noIntentCost: true, gatlingRepeats: 4 },
      setup: `en.hand = [{ name: "闪", type: "response", suit: "♥" }];` }));
    ck("B3 【闪】合法抵消一段不算吞段：魔眼次数严格等于命中段数",
      B3.eye === B3.hits && B3.eye === 3 && B3.enHand === 9 && !B3.locked,
      { eye: B3.eye, hits: B3.hits, enHand: B3.enHand });
    // B4 真实断续：反击面板第一段后置锁、剩余 3 段由续跑链补跑
    const B4mid = await page.evaluate(RUN({
      card: K4, reset: { dropAnims: true },
      setup: `en.ref = "bertis";
        b.allies[1].ref = "gerlot";
        b.allies[1].skills = [{ name: "复仇反击", type: "trigger", icon: "🔵",
          text: "非锁定技，当你成为单体【杀】的目标并使用【闪】后，你可以视为对伤害来源使用1张虚拟【杀（普攻）】。" }];` }));
    const B4 = await settle();
    ck("B4 真实反击面板打断 4 段连击：第一段后 locked+manualDodgeResume 挂起，逐段跳过面板后 3 段全续跑、魔眼 4 次零吞段零重复",
      B4mid.locked && B4mid.ct && B4mid.resume
      && B4mid.eye === 1 && B4mid.hits === 1 && B4mid.enHand === 3
      && B4.panels >= 4
      && B4.last.eye === 4 && B4.last.hits === 4 && B4.last.enHand === 12
      && B4.last.foeHands.every(n => 4 === n)
      && !B4.last.locked && !B4.last.rq && !B4.last.resume && !B4.last.ctQ,
      { mid: { locked: B4mid.locked, ct: B4mid.ct, resume: B4mid.resume,
        rq: B4mid.rq, din: B4mid.din, ctQ: B4mid.ctQ,
        dodge: B4mid.dodge, flushing: B4mid.flushing,
        eye: B4mid.eye, hits: B4mid.hits, enHand: B4mid.enHand },
        panels: B4.panels, last: { eye: B4.last.eye, hits: B4.last.hits,
          enHand: B4.last.enHand, foeHands: B4.last.foeHands } });
    // B5 受击类逐段触发（半魅魔血摸牌 / 心血之咒）不吞魔眼段
    const B5 = await page.evaluate(RUN({ card: K4,
      setup: `en.ref = "hoshino_kaiichi";
        en.skills.push({ name: "半魅魔血", type: "trigger", icon: "🔵",
          text: "当你受到生命值伤害后，你摸3张牌，然后可以选择至多3张手牌并将这些牌交给一名其他友方角色。" });` }));
    ck("B5 半魅魔血逐段摸牌与魔眼逐段夺牌并存：4 段各一次、无段被弹窗链吞掉",
      B5.eye === 4 && B5.hits === 4 && B5.enHand === 24
      && B5.logs.filter(x => /半魅魔血令其/.test(x)).length === 4
      && !B5.locked && !B5.rq, { eye: B5.eye, hits: B5.hits, enHand: B5.enHand,
        blood: B5.logs.filter(x => /半魅魔血令其/.test(x)).length });
    // B6 群体多目标 + 续跑（demonInvasionResume）不串花色 / 不多夺
    const B6 = await page.evaluate(RUN({ card: { name: "机枪扫杀", suit: "♠",
      type: "slash", sweep: true, targetless: true, gatlingRepeats: 2,
      noIntentCost: true, ignoreResponse: true } }));
    const B6s = await settle();
    ck("B6 群体多目标 × 2 段：只在艾恩承伤的 2 段逐段夺牌、续跑链不重复夺、零残留挂起",
      B6.eye === 2 && B6.enHand === 6 && B6.hits === 2
      && B6s.last.eye === 2 && B6s.last.enHand === 6
      && !B6s.last.din && !B6s.last.locked && !B6s.last.rq,
      { mid: [B6.eye, B6.enHand, B6.hits], last: [B6s.last.eye, B6s.last.enHand] });
    // C 零回归：暴虐 / 魔天剑制 / 宝石 / 刺剑 / 徽章链
    const C = await page.evaluate(() => {
      const W = window, st = W.state, b = W.__b, en = W.__en, K = W.DemonCastleBossSkills;
      W.__reset();
      b.allies[0].tyrantBy = en.uid; b.allies[0].tyrantMarks = 3;
      const c = { name: "杀（普攻）", suit: "♠", type: "slash",
        noIntentCost: true, ignoreResponse: true };
      W.DemonCastleBossCardEffects.resolve(st, en, null, { magicEye: true }, {});
      en.magicEyeSuit = "♠";
      en.hand.push(c); W.BattleSystem.useCard(st, en, b.allies[0], c);
      const dmg = 9000 - b.allies[0].hp;
      const marks = K.marks(b.allies[0], en);
      W.render?.();
      const badge = document.querySelector(".joker-suit-badge.magic-eye-suit-badge");
      return { dmg, marks, badge: badge?.textContent,
        view: st.view, units: document.querySelectorAll(".unit").length,
        hasRender: typeof W.render, phase: b.phase,
        icons: [...document.querySelectorAll(".status-icons .status-icon")].map(x => x.className + "|" + x.textContent),
        tyrant: !!document.querySelector(".status-icon.tyrant-mark"),
        logs: (st.log || []).map(x => String(x.text || x)).filter(x => /额外结算|暴虐/.test(x)).length };
    });
    ck("C1 零回归：艾恩出牌侧拉米亚暴虐 4 段×192 只叠 1 枚、徽章与暴虐胶囊仍可见",
      C.dmg === 4 * 192 && C.marks === 4 && C.badge === "♠"
      && C.tyrant && C.logs >= 2, C);
    ck("C2 全程零相关 JS 错误",
      errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 4));
    console.log(`\n600 回归魔眼实际效果与多段断续实机  ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
