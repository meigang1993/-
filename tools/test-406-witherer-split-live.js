// 406 · 百眼魅魔拆分专项实机：真实 publish file:// 装配 + 运行时故障注入。
// 真实走完开场进战斗，验证：
//   ① 两个模块都在真实 bundle 里装配成功；
//   ② 缺模块 / 漏导出 / 导出非函数 → 聚合层显式抛错（405 静默失效通道已封）；
//   ③ 恢复完整模块后重新装配成功，导出面六项齐全；
//   ④ 真实跑一次 endTurn（弃红桃 / 驱动虚拟杀 / 推迟交牌 / 挂起续算标记）
//      与 resumeHundredEyes，转发后的行为与原实现一致、零残留。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path"), fs = require("fs");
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
    await HELP.openGame(page);
    await HELP.startFreshGame(page);
    await HELP.dismissOpeningStory(page);
    await HELP.startRegressionBattle(page);

    const mainSrc = fs.readFileSync(
      path.join(__dirname, "..", "src", "original", "ruins-witherer-skills.js"), "utf8");
    const heSrc = fs.readFileSync(
      path.join(__dirname, "..", "src", "original", "ruins-witherer-hundred-eyes.js"), "utf8");
    check("406-A0 子模块源码导出三个入口（静态）",
      /return \{ endTurn, resumeHundredEyes, scheduleDeferredShares \};/.test(heSrc)
      && heSrc.includes("window.RuinsWithererHundredEyes = ({ visible, alive, log, timeStopped, fireHundredEyes }) =>"));
    const r = await page.evaluate(aggregateSrc => {
      const W = window, out = {};
      const savedHE = W.RuinsWithererHundredEyes, savedSkills = W.RuinsWithererSkills;
      const tryRerun = () => {
        try { (new Function(aggregateSrc))(); return { threw: false, msg: "" }; }
        catch (e) { return { threw: true, msg: String(e.message || e) }; }
      };
      out.loaded = { he: !!W.RuinsWithererHundredEyes, skills: !!W.RuinsWithererSkills };
      const HE = W.RuinsWithererHundredEyes;

      // ① 整个缺失
      delete W.RuinsWithererHundredEyes;
      out.missing = tryRerun();
      W.RuinsWithererHundredEyes = HE;

      // ② 模块在但漏导出 resumeHundredEyes
      W.RuinsWithererHundredEyes = () => ({ endTurn() {}, scheduleDeferredShares() {} });
      out.partial = tryRerun();
      // ③ 导出非函数
      W.RuinsWithererHundredEyes = () => ({ endTurn() {}, resumeHundredEyes: null });
      out.notFunction = tryRerun();
      // ④ 模块本身不是工厂
      W.RuinsWithererHundredEyes = {};
      out.notFactory = tryRerun();

      // ⑤ 恢复完整模块后重新装配
      W.RuinsWithererHundredEyes = HE;
      out.recovered = tryRerun();
      out.exportKeys = Object.keys(W.RuinsWithererSkills || {});
      out.fn = {
        endTurn: typeof W.RuinsWithererSkills?.endTurn,
        resume: typeof W.RuinsWithererSkills?.resumeHundredEyes,
        modify: typeof W.RuinsWithererSkills?.modifyOutgoingDamage,
      };
      W.RuinsWithererSkills = savedSkills; W.RuinsWithererHundredEyes = savedHE;
      return out;
    }, mainSrc);

    console.log("R =", JSON.stringify(r, null, 1));
    check("406-A1 真实战斗里两个模块都已装配", r.loaded.he && r.loaded.skills, r.loaded);
    check("406-A2 子模块整个缺失 → 显式抛错「模块未装配」",
      r.missing.threw && r.missing.msg.includes("[ruins-witherer-hundred-eyes] 模块未装配"), r.missing);
    check("406-A3 漏导出 resumeHundredEyes → 显式抛错「入口不全」",
      r.partial.threw && r.partial.msg.includes("[ruins-witherer-hundred-eyes] 入口不全"), r.partial);
    check("406-A4 导出非函数 → 同样显式抛错",
      r.notFunction.threw && r.notFunction.msg.includes("[ruins-witherer-hundred-eyes] 入口不全"), r.notFunction);
    check("406-A5 模块本身不是工厂 → 显式抛错",
      r.notFactory.threw && r.notFactory.msg.includes("[ruins-witherer-hundred-eyes] 模块未装配"), r.notFactory);
    check("406-A6 恢复完整模块后重新装配成功，导出面六项齐全且全是函数",
      !r.recovered.threw && r.exportKeys.length === 6
      && r.exportKeys.join(",") === "modifyOutgoingDamage,afterDamage,endTurn,resumeHundredEyes,aiTacticBonus,aiTacticTarget"
      && Object.values(r.fn).every(t => t === "function"),
      { recovered: r.recovered, keys: r.exportKeys, fn: r.fn });

    // 真实跑一次 endTurn / resumeHundredEyes（隔离 state，临时桩替换全局副作用）
    const live = await page.evaluate(() => {
      const W = window;
      const saved = {
        log: W.BattleLog?.add, lines: W.BattleLines?.skill,
        put: W.BattleCards?.put, vk: W.BattleSystem?.useVirtualKill,
        float: W.BattleSystem?.pushFloat, sample: W.GameRandom?.sample,
        share: W.HoshinoKaiichiShareQueue,
      };
      const mk = (hearts, lockAt, shareQ) => {
        const allies = [0, 1, 2].map(i => ({
          uid: "a" + i, name: "友" + i, side: "ally", hp: 100,
          stats: { attack: 10 }, hand: [],
        }));
        const w = {
          uid: "w", name: "1312", side: "enemy", ai: "ruins_witherer",
          hp: 200, stats: { attack: 10 },
          hand: hearts.map((suit, i) => ({ name: "红桃" + i, suit, type: "tactic" })),
        };
        const battle = {
          allies, enemies: [w], locked: false, animQueue: [],
          kaiichiShareQueue: shareQ ? [{ unitUid: "a0", maxCount: 1 }] : [],
          __lockAt: lockAt, __log: [], __lines: [],
          __put: [], __vk: [], __floats: [], __scheduled: 0,
        };
        return { state: { battle }, battle, w, allies };
      };
      W.BattleLog.add = (state, text) => (state.__log ||= []).push(String(text));
      W.BattleLines.skill = (state, unit, name) =>
        (state.__lines ||= []).push([unit?.name, name]);
      W.BattleCards.put = (battle, unit, card, pile) =>
        (battle.__put ||= []).push([unit?.name, card?.name, pile]);
      W.BattleSystem.useVirtualKill = (state, actor, target, card) => {
        const b = state.battle;
        (b.__vk ||= []).push([actor.name, target.name]);
        if (b.__lockAt != null && b.__vk.length >= b.__lockAt) b.locked = true;
      };
      W.BattleSystem.pushFloat = (battle, uid, kind, amount) =>
        (battle.__floats ||= []).push([uid, kind, amount]);
      W.GameRandom.sample = list => (list || [])[0];
      W.HoshinoKaiichiShareQueue = () => ({
        scheduleShare: state => { state.battle.__scheduled += 1; },
      });

      const out = {};
      try {
        // 正常三段：弃 3 张红桃 → 3 名友方各驱动一次 → 交牌调度 1 次
        const n = mk(["♥", "♥", "♥"], null, true);
        W.RuinsWithererSkills.endTurn(n.state, n.w);
        out.normal = {
          log: n.state.__log, lines: n.state.__lines,
          put: n.battle.__put.length, vk: n.battle.__vk.length,
          scheduled: n.battle.__scheduled, defer: !!n.battle._deferSharePrompts,
          resume: !!n.battle.hundredEyesResume, handLeft: n.w.hand.length,
        };
        // 中途 locked：第 2 段后挂起，剩余友方写进 hundredEyesResume
        const m = mk(["♥"], 2, true);
        W.RuinsWithererSkills.endTurn(m.state, m.w);
        out.hung = {
          vk: m.battle.__vk.length, resume: m.battle.hundredEyesResume,
          defer: !!m.battle._deferSharePrompts, scheduled: m.battle.__scheduled,
        };
        // 解锁后续算：补跑剩余段，defer 再次清理
        m.battle.locked = false;
        W.RuinsWithererSkills.resumeHundredEyes(m.state);
        out.resumed = {
          vk: m.battle.__vk.length, resume: !!m.battle.hundredEyesResume,
          defer: !!m.battle._deferSharePrompts, scheduled: m.battle.__scheduled,
          log: m.state.__log.filter(t => /百眼魅魔/.test(t)).length,
        };
        // 早返回：无红桃不发动
        const z = mk([], null, false);
        W.RuinsWithererSkills.endTurn(z.state, z.w);
        out.noHearts = { log: (z.state.__log || []).length,
          put: (z.battle.__put || []).length };
      } catch (e) { out.error = String(e); }
      finally {
        // 还原所有全局桩，避免污染同页后续断言
        if (saved.log) W.BattleLog.add = saved.log;
        if (saved.lines) W.BattleLines.skill = saved.lines;
        if (saved.put) W.BattleCards.put = saved.put;
        if (saved.vk) W.BattleSystem.useVirtualKill = saved.vk;
        if (saved.float) W.BattleSystem.pushFloat = saved.float;
        if (saved.sample) W.GameRandom.sample = saved.sample;
        W.HoshinoKaiichiShareQueue = saved.share;
      }
      return out;
    });
    console.log("LIVE =", JSON.stringify(live, null, 1));
    check("406-B1 真实 endTurn：弃 3 张红桃 / 驱动 3 段 / 交牌调度 1 次 / 无残留",
      !live.error && live.normal.put === 3 && live.normal.vk === 3
      && live.normal.scheduled === 1 && !live.normal.defer && !live.normal.resume
      && live.normal.handLeft === 0
      && live.normal.log.some(t => /发动百眼魅魔，弃置3张红桃牌/.test(t)),
      live.normal);
    check("406-B2 中途 locked 挂起：写 hundredEyesResume 且 defer 已清",
      !live.error && live.hung.vk === 2 && !!live.hung.resume
      && !live.hung.defer, live.hung);
    check("406-B3 resumeHundredEyes 续算补跑剩余段、清挂起、再次调度交牌",
      !live.error && live.resumed.vk === 3 && !live.resumed.resume
      && !live.resumed.defer && live.resumed.scheduled === 2, live.resumed);
    check("406-B4 无红桃早返回、零副作用",
      !live.error && live.noHearts.log === 0 && live.noHearts.put === 0, live.noHearts);
    check("406-Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
    console.log(`\n406 百眼魅魔拆分专项实机  通过 ${pass} / ${pass + fail}`);
  } finally { await browser.close(); }
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
