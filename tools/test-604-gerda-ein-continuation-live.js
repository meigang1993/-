// 604 拉米亚暴虐 / 魔天剑制 × 萌虎跑跑「断续」复查实机（真实 publish 浏览器，file://，不改产品代码）
// 用户「暴虐 / 魔天剑制 对 萌虎跑跑。有没有断续BUG」。
// 断续=弹窗/挂起打断额外结算后的剩余段续跑；覆盖手动闪避提示、半魅魔血交牌提示，
// 以及 manualDodgeResume / reactionQueue / demonInvasionResume 三条真实续跑链。
// 605 口径修正：萌虎跑跑与半魅魔血同款「一次攻击交一张」逐段触发（603 根牌锚点修复已撤销），
// 群体杀每段各交 1 张；来源手牌交完后该段及后续段按「否则此【杀】对你无效」失效。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 700) : ""}`); };

const INIT = `(() => {
  const W = window, st = W.state, b = st.battle;
  const en = b.enemies[0], allies = b.allies;
  W.__reset = () => {
    b.phase = 4; b.activeUid = en.uid; b.locked = false; b.animQueue = [];
    b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
    b.kaiichiShare = null; b.kaiichiShareQueue = null; b.kaiichiShareScheduled = false;
    b.manualDodge = null; b.opheliaGuard = null; b.counterTrigger = null;
    b.opheliaGuardUid = null; b.opheliaGuardRedirectUid = null; b.opheliaGuardRepeats = 0;
    b.counterTriggerQueue = null; b.einGemHits = {}; delete b.einPlayFlags;
    allies.forEach(u => { u.hp = 9000; u.maxHp = 9000; u.hand = [];
      u.stats = Object.assign({}, u.stats, { handLimit: 99 });
      u.block = 0; u.ref = undefined; u.skills = []; u.noResponse = false;
      delete u.tyrantBy; delete u.tyrantMarks; delete u.usedMagicEye; });
    en.hp = 3000; en.intent = 9; en.hand = []; en.magicEyeSuit = undefined;
    en.usedQueenRapier = false;
    st.log = [];
    st.settings = st.settings || {};
    st.settings.manualResponse = false;
    W.__lines = [];
    W.__steal = 0; W.__allowCalls = 0; W.__allowFalse = 0;
  };
  // 本专项只测断续链，手牌由夹具直接 useCard 打出；真实 AI 决策链由 597/598 专项覆盖。
  W.BattleAI.choose = () => null;
  const origLine = W.BattleLines?.skill;
  if (origLine && !W.__lineHooked) {
    W.BattleLines.skill = function () { W.__lines?.push(arguments[2] || arguments[3] || ""); return origLine.apply(this, arguments); };
    W.__lineHooked = true;
  }
  // 夹具内计数真实 allowKill 判定与新产生的 stealCard 动画事件（不改产品代码）。
  const origAllow = W.GerdaSkills?.allowKill;
  if (origAllow && !W.__allowHooked) {
    W.GerdaSkills.allowKill = function (...args) {
      const q = args[0]?.battle?.animQueue || [];
      const before = q.filter(x => x.type === "stealCard").length;
      const result = origAllow.apply(this, args);
      W.__steal = (W.__steal || 0) + Math.max(0,
        q.filter(x => x.type === "stealCard").length - before);
      W.__allowCalls = (W.__allowCalls || 0) + 1;
      W.__allowFalse = (W.__allowFalse || 0) + (result === false ? 1 : 0);
      return result;
    };
    W.__allowHooked = true;
  }
  return { allies: allies.map(u => u.name), en: en.name };
})()`;

const RUN = spec => `(() => {
  const W = window, st = W.state, b = st.battle;
  const en = b.enemies[0], allies = b.allies;
  W.__reset();
  const g = allies[${spec.gerdaAt || 0}];
  W.__gIndex = ${spec.gerdaAt || 0};
  g.ref = "gerda";
  g.skills = [{ name: "萌虎跑跑", type: "passive", icon: "⭐",
    text: "锁定技，当你成为【杀】的目标时，伤害来源须交给你任意1张手牌，否则此【杀】对你无效。" }];
  if (${JSON.stringify(!!spec.shareOn0)}) {
    allies[0].ref = "hoshino_kaiichi";
    allies[0].skills = [{ name: "半魅魔血", type: "trigger", icon: "🔵",
      text: "非锁定技，当你受到实体牌或虚拟牌造成的伤害后，你摸3张牌，然后可以选择至多3张手牌并将这些牌交给一名其他友方角色。" }];
  }
  if (${JSON.stringify(!!spec.shareOn1)}) {
    allies[1].ref = "hoshino_kaiichi";
    allies[1].skills = [{ name: "半魅魔血", type: "trigger", icon: "🔵",
      text: "非锁定技，当你受到实体牌或虚拟牌造成的伤害后，你摸3张牌，然后可以选择至多3张手牌并将这些牌交给一名其他友方角色。" }];
  }
  if (${JSON.stringify(!!spec.dodge)}) {
    st.settings.manualResponse = true;
    g.hand = [{ name: "闪", type: "response", suit: "♥" }, { name: "闪", type: "response", suit: "♥" },
      { name: "闪", type: "response", suit: "♥" }, { name: "闪", type: "response", suit: "♥" }];
  }
  const card = ${JSON.stringify(spec.card)};
  if (${spec.type === "A"}) { g.tyrantBy = en.uid; g.tyrantMarks = ${spec.marks}; }
  if (${spec.type === "B"}) {
    en.hand = [{ name: "♠牌1", type: "consume", suit: "♠" },
      { name: "♠牌2", type: "consume", suit: "♠" }];
    if (${JSON.stringify(!!spec.noHand)}) en.hand.forEach(c => { c._pendingDraw = true; });
  }
  if (${spec.type === "A"} && ${JSON.stringify(!!spec.pay)}) {
    en.hand.push({ name: "给付牌1", type: "consume", suit: "♥" },
      { name: "给付牌2", type: "consume", suit: "♥" });
  }
  if (${spec.type === "A"} && ${JSON.stringify(!!spec.noHand)}) en.hand = [];
  en.hand.push(card);
  W.render?.();
  W.BattleSystem.useCard(st, en, g, card);
  W.__card = card;
  return { locked: !!b.locked, dodge: !!b.manualDodge, share: !!b.kaiichiShare,
    shareQ: (b.kaiichiShareQueue || []).length, guard: !!b.opheliaGuard,
    rq: (b.reactionQueue || []).length, din: !!b.demonInvasionResume,
    resume: !!b.manualDodgeResume, anchor: JSON.stringify(b.einPlayFlags || {}),
    repeats: card.gatlingRepeats, hps: allies.map(u => u.hp),
    paid: JSON.stringify(card._gerdaRunPaid || {}),
    stealEvents: (b.animQueue || []).filter(x => x.type === "stealCard").length,
    gerdaHand: g.hand.map(c => ({ name: c.name, from: c.stolenFromUid, pending: !!c._pendingDraw })),
    enHand: en.hand.map(c => c.name),
    marks: W.DemonCastleBossSkills.marks(g, en) };
})()`;

// 真实跳过 / 解锁入口 + 真实续跑链；交牌窗按既有专项实机口径代为解锁（无真实弹窗可点）
const SETTLE = `(async () => {
  const W = window, st = W.state, b = st.battle;
  W.render?.();
  if (b.manualDodge) { await W.BattleSystem.resolveManualDodge(st, false, 0, W.render); return "dodge"; }
  if (b.opheliaGuard) { W.BattleSystem.resolveOpheliaGuard(st, null, W.render); return "guard"; }
  if (!b.counterTrigger && b.counterTriggerQueue?.length) {
    b.animQueue = [];
    W.BattleCounterTriggers?.activatePending?.(b);
  }
  if (b.counterTrigger) { await W.BattleSystem.resolveCounterTrigger(st, false, W.render); return "counter"; }
  if (b.kaiichiShare) {
    b.kaiichiShare = null; b.kaiichiShareQueue = null; b.locked = false;
  }
  if (!b.locked) W.BattleSystem.resumeInterruptedActions(st);
  return { locked: !!b.locked, anim: (b.animQueue || []).length,
    queue: (b.reactionQueue || []).length, share: !!(b.kaiichiShare || b.kaiichiShareQueue?.length),
    resume: !!b.manualDodgeResume, din: !!b.demonInvasionResume,
    guard: !!b.opheliaGuard, dodge: !!b.manualDodge, ct: !!b.counterTrigger,
    ctQ: (b.counterTriggerQueue || []).length,
    hps: b.allies.map(u => u.hp), len: (st.log || []).length };
})()`;

const AFTER = `(() => {
  const W = window, st = W.state, b = st.battle;
  const logs = (st.log || []).map(x => String(x.text || x));
  return { hps: b.allies.map(u => u.hp), enHp: b.enemies[0].hp,
    dmg: b.allies.reduce((sum, u) => sum + (9000 - u.hp), 0),
    paid: JSON.stringify(W.__card?._gerdaRunPaid || {}),
    steal: W.__steal || 0, allowCalls: W.__allowCalls || 0, allowFalse: W.__allowFalse || 0,
    anchor: JSON.stringify(b.einPlayFlags || {}),
    locked: !!b.locked, rq: (b.reactionQueue || []).length,
    resume: !!b.manualDodgeResume, din: !!b.demonInvasionResume,
    share: !!b.kaiichiShare, dodge: !!b.manualDodge,
    ct: !!b.counterTrigger, ctQ: (b.counterTriggerQueue || []).length,
    giveLogs: logs.filter(x => /为使【杀】对.*生效，交给.*一张/.test(x)).length,
    noHandLogs: logs.filter(x => /没有可交给/.test(x)).length,
    repeatLogs: logs.filter(x => /额外结算/.test(x)).length,
    shareLogs: logs.filter(x => /半魅魔血令其/.test(x)).length,
    markLogs: logs.filter(x => /获得1枚「暴虐」标记/.test(x)).length,
    gerdaHand: b.allies[W.__gIndex || 0].hand.map(c => ({ name: c.name, from: c.stolenFromUid, pending: !!c._pendingDraw })),
    enHand: b.enemies[0].hand.map(c => c.name),
    marks: W.DemonCastleBossSkills.marks(b.allies[W.__gIndex || 0], b.enemies[0]),
    lines: (W.__lines || []).filter(x => /萌虎跑跑|拉米亚暴虐|魔天剑制/.test(String(x))).length,
    all: logs.slice(0, 80) };
})()`;

async function settle(page) {
  const trace = [];
  let clean = 0;
  for (let i = 0; i < 60; i++) {
    const s = await page.evaluate(SETTLE);
    trace.push(s);
    await sleep(160);
    const done = typeof s === "object" && i > 4 && !s.locked && !s.anim && !s.queue
      && !s.share && !s.resume && !s.din && !s.guard && !s.dodge && !s.ct && !s.ctQ;
    clean = done ? clean + 1 : 0;
    if (clean >= 2) break;
  }
  return trace;
}
const clean = a => !a.locked && !a.rq && !a.resume && !a.din && !a.share && !a.dodge && !a.ct && !a.ctQ;

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    await page.evaluate(async () => {
      const W = window, st = W.state;
      (st.testEquipment ||= {}).preshi = [];
      await W.BattleSetup().create(st, "demon_castle", () => {},
        { test: true, enemies: [{ id: "demon_queen_ein", name: "魔后艾恩", hp: 3000,
          attack: 64, magic: 75, speed: 74 }],
          allyIds: ["preshi", "lokar", "manny"] });
    });
    const init = await page.evaluate(INIT);
    ck("A0 真实战斗夹具：艾恩领主 + 3 名真实我方角色、断续链模块齐备",
      init.en === "魔后艾恩" && init.allies.length === 3, init);

    const single = { name: "杀（普攻）", type: "slash", suit: "♠", virtual: false,
      ignoreResponse: true, noIntentCost: true };
    const plain = { ...single, ignoreResponse: false };
    const group = { name: "机枪扫杀", type: "slash", suit: "♥", sweep: true,
      virtual: false, ignoreResponse: true, noIntentCost: true };
    const specs = [
      { key: "A-plain", type: "A", marks: 3, card: single, pay: true },
      { key: "A-noHand", type: "A", marks: 3, card: single, noHand: true },
      { key: "A-dodge", type: "A", marks: 3, card: plain, pay: true, dodge: true },
      { key: "A-dodge-noHand", type: "A", marks: 3, card: plain, noHand: true, dodge: true },
      { key: "B-plain", type: "B", card: group },
      { key: "B-gerda1", type: "B", card: group, gerdaAt: 1 },
      { key: "B-shareOn1", type: "B", card: group, shareOn1: true },
      { key: "B-shareOn0-gerda1", type: "B", card: group, gerdaAt: 1, shareOn0: true },
      { key: "B-shareOn0-gerda2", type: "B", card: group, gerdaAt: 2, shareOn0: true },
      { key: "B-noHand", type: "B", card: group, noHand: true },
      { key: "B-shareOn1-noHand", type: "B", card: group, shareOn1: true, noHand: true },
      { key: "B-shareOn0-gerda1-noHand", type: "B", card: group, gerdaAt: 1, shareOn0: true, noHand: true },
    ];
    const out = {};
    for (const spec of specs) {
      const mid = await page.evaluate(RUN(spec));
      const trace = await settle(page);
      const a = await page.evaluate(AFTER);
      out[spec.key] = { mid, a, rounds: trace.length };
    }
    const g = k => out[k];
    // 交出去的都是同一张张原牌：战报数 = 动画数 = 格尔达手里带敌方原主归属的牌数，
    // 且交出的牌都已离开艾恩手牌（逐段口径下 1 张杀可交 1~N 张）。
    const okPayment = a => {
      const paid = a.gerdaHand.filter(c => c.from === "e0");
      return a.giveLogs === a.steal && paid.length === a.giveLogs
        && paid.every(c => !a.enHand.includes(c.name)) && clean(a);
    };

    ck("B1 拉米亚暴虐 × 萌虎跑跑：4 段全落地 256、共用同一牌面只交 1 张牌 / 1 条事件 / 1 条战报、牌面缓存随出牌收尾清除",
      g("A-plain").a.dmg === 256
      && g("A-plain").mid.stealEvents === 1 && okPayment(g("A-plain").a)
      && g("A-plain").a.paid === "{}" && g("A-plain").a.marks === 4
      && g("A-plain").a.markLogs === 1 && g("A-plain").a.repeatLogs === 1,
      { mid: { steal: g("A-plain").mid.stealEvents },
        a: { dmg: g("A-plain").a.dmg, give: g("A-plain").a.giveLogs, marks: g("A-plain").a.marks } });

    ck("B2 手动闪避提示打断：真实跳过入口后 4 段经 manualDodgeResume 全续跑、1 次交牌、零锁/队列残留、无虚报",
      g("A-dodge").mid.locked && g("A-dodge").mid.dodge
      && g("A-dodge").a.dmg === 256 && okPayment(g("A-dodge").a)
      && g("A-dodge").a.noHandLogs === 0 && g("A-dodge").a.marks === 4
      && g("A-dodge").a.markLogs === 1,
      { mid: { locked: g("A-dodge").mid.locked, dodge: g("A-dodge").mid.dodge },
        a: { dmg: g("A-dodge").a.dmg, give: g("A-dodge").a.giveLogs, resume: g("A-dodge").a.resume } });

    ck("B3 艾恩无可见手牌：暴虐 4 段（含闪避打断）整张杀失效、0 伤害、仅 1 条「没有可交给」、零交牌零动画零虚报",
      ["A-noHand", "A-dodge-noHand"].every(k =>
        g(k).a.dmg === 0 && g(k).a.noHandLogs === 1 && g(k).a.giveLogs === 0
        && g(k).mid.stealEvents === 0 && g(k).a.marks === 3 && clean(g(k).a)),
      ["A-noHand", "A-dodge-noHand"].map(k => ({ k, dmg: g(k).a.dmg,
        noHand: g(k).a.noHandLogs, give: g(k).a.giveLogs, steal: g(k).mid.stealEvents })));

    ck("B4 魔天剑制 × 萌虎跑跑：9 段逐段落地（其余两目标各 3 段 192、格尔达 2 段 128）、每段各交 1 张 / 1 条飞牌，来源手牌交完后按「否则此【杀】无效」收口",
      ["B-plain", "B-gerda1"].every(k => g(k).a.dmg === 512
        && g(k).a.hps.filter(h => h === 8808).length === 2
        && g(k).a.hps.filter(h => h === 8872).length === 1
        && g(k).mid.stealEvents === 2 && g(k).a.giveLogs === 2
        && okPayment(g(k).a) && g(k).a.repeatLogs === 1),
      ["B-plain", "B-gerda1"].map(k => ({ k, dmg: g(k).a.dmg, give: g(k).a.giveLogs,
        steal: g(k).mid.stealEvents, hps: g(k).a.hps })));

    ck("B5 半魅魔血交牌提示打断群体链：reactionQueue + demonInvasionResume 续跑干净、9 段逐段落地、逐段 3 次半魅魔血、每段各交 1 张（共 2 张）",
      g("B-shareOn1").mid.locked && g("B-shareOn1").mid.share
      && g("B-shareOn1").mid.rq === 2 && g("B-shareOn1").mid.din
      && g("B-shareOn1").mid.paid === "{}"
      && g("B-shareOn1").a.dmg === 512 && g("B-shareOn1").a.shareLogs === 3
      && g("B-shareOn1").a.giveLogs === 2 && okPayment(g("B-shareOn1").a),
      { mid: { rq: g("B-shareOn1").mid.rq, din: g("B-shareOn1").mid.din,
          paid: g("B-shareOn1").mid.paid }, a: { dmg: g("B-shareOn1").a.dmg,
          share: g("B-shareOn1").a.shareLogs, give: g("B-shareOn1").a.giveLogs } });

    ck("B6 交牌发生在续跑段：格尔达为第 2 / 第 3 个 demonInvasionResume 目标时，打断瞬间零交牌零动画、解锁后逐段各交 1 张（共 2 张）且 9 段全落地",
      ["B-shareOn0-gerda1", "B-shareOn0-gerda2"].every(k =>
        g(k).mid.locked && g(k).mid.share && g(k).mid.din
        && g(k).mid.stealEvents === 0 && g(k).mid.paid === "{}"
        && g(k).a.dmg === 512 && g(k).a.shareLogs === 3
        && g(k).a.giveLogs === 2 && okPayment(g(k).a)),
      ["B-shareOn0-gerda1", "B-shareOn0-gerda2"].map(k => ({ k,
        midSteal: g(k).mid.stealEvents, midPaid: g(k).mid.paid,
        dmg: g(k).a.dmg, give: g(k).a.giveLogs })));

    ck("B7 无可见手牌 × 群体杀 / 交牌断续：格尔达段全失效、其余目标段齐（128）、零虚报零残留、魔天剑制不叠暴虐标记",
      ["B-noHand", "B-shareOn1-noHand", "B-shareOn0-gerda1-noHand"].every(k =>
        g(k).a.dmg === 128 && g(k).a.noHandLogs === 1 && g(k).a.giveLogs === 0
        && g(k).mid.stealEvents === 0 && g(k).a.marks === 0 && clean(g(k).a)),
      ["B-noHand", "B-shareOn1-noHand", "B-shareOn0-gerda1-noHand"].map(k => ({ k,
        dmg: g(k).a.dmg, hps: g(k).a.hps, noHand: g(k).a.noHandLogs,
        give: g(k).a.giveLogs })));

    ck("B8 每张杀的交牌次数 / 动画条数 / 战报次数一致，全程无「视为使用」类虚报、无残留锁与续跑态",
      Object.entries(out).every(([k, x]) => {
        const expected = k.startsWith("A-") ? 4 : (k.includes("noHand") ? 3 : 9);
        return x.a.noHandLogs <= 1
          && x.a.giveLogs === x.a.steal && x.a.allowCalls === expected
          && (x.a.noHandLogs ? x.a.allowFalse >= 1 : true)
          && clean(x.a);
      }),
      Object.entries(out).map(([k, x]) => [k, x.a.giveLogs, x.a.steal, x.a.allowCalls]));

    ck("B9 全程零 JS 错误", errors.length === 0, errors);
    console.log(`\n604 暴虐 / 魔天剑制 × 萌虎跑跑断续复查实机  ${R.length - R.filter(x => !x[1]).length} / ${R.length}`);
    if (R.some(x => !x[1])) process.exitCode = 1;
  } catch (e) {
    console.log("FATAL", String(e.stack || e).slice(0, 1600));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
