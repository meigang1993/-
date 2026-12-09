// 405 · 402 安全拆分复查：跨模块同名转发的「入口级守卫」专项实机。
// 真实 publish file:// 走完开场进战斗后，在浏览器里对聚合层源码做运行时故障注入：
//   ① 正常装配三个入口是同一函数引用；
//   ② 子模块整个缺失 → 显式抛错；
//   ③ 子模块在但漏导出 / 导出不是函数 → 显式抛错，不再静默失效。
// 402 收尾只防了「模块不存在」，405 补齐「模块在但导出不全」这条拆分引入的新失效通道。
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

    const src = fs.readFileSync(path.join(__dirname, "..", "src", "original", "roman-skills.js"), "utf8");
    const rageSrc = fs.readFileSync(path.join(__dirname, "..", "src", "original", "roman-rage.js"), "utf8");
    const r = await page.evaluate(aggregateSrc => {
      const W = window, out = {};
      const savedRage = W.RomanRage, savedSkills = W.RomanSkills;
      const rerun = () => { (new Function(aggregateSrc))(); };
      const tryRerun = () => {
        try { rerun(); return { threw: false, msg: "" }; }
        catch (e) { return { threw: true, msg: String(e.message || e) }; }
      };

      // ① 正常装配
      out.loaded = { rage: !!W.RomanRage, skills: !!W.RomanSkills };
      out.forward = {
        play: W.RomanSkills.playPhaseStart === W.RomanRage.playPhaseStart,
        state: W.RomanSkills.rageOptionState === W.RomanRage.rageOptionState,
        choose: W.RomanSkills.chooseRage === W.RomanRage.chooseRage,
      };
      const rage = W.RomanRage;

      // ② 子模块整个缺失
      delete W.RomanRage;
      out.missing = tryRerun();
      W.RomanRage = rage;

      // ③ 子模块在但漏导出 chooseRage
      W.RomanRage = { playPhaseStart: rage.playPhaseStart, rageOptionState: rage.rageOptionState };
      out.partialChoose = tryRerun();
      // ④ 漏导出 rageOptionState
      W.RomanRage = { playPhaseStart: rage.playPhaseStart, chooseRage: rage.chooseRage };
      out.partialState = tryRerun();
      // ⑤ 导出存在但不是函数
      W.RomanRage = { playPhaseStart: rage.playPhaseStart,
        rageOptionState: rage.rageOptionState, chooseRage: null };
      out.notFunction = tryRerun();

      // ⑥ 恢复完整模块后转发仍等价
      W.RomanRage = rage;
      out.recovered = tryRerun();
      out.recoveredForward = W.RomanSkills.chooseRage === rage.chooseRage;
      // 还原页面原状
      W.RomanSkills = savedSkills; W.RomanRage = savedRage;
      return out;
    }, src);

    console.log("R =", JSON.stringify(r, null, 1));
    check("405-A1 真实战斗里 RomanRage 与 RomanSkills 都已装配",
      r.loaded.rage && r.loaded.skills, r.loaded);
    check("405-A2 三入口转发等价（同一函数引用）",
      Object.values(r.forward).every(Boolean), r.forward);
    check("405-A3 子模块整个缺失 → 显式抛错「模块未装配」",
      r.missing.threw && r.missing.msg.includes("[roman-rage] 模块未装配"), r.missing);
    check("405-A4 漏导出 chooseRage → 显式抛错「入口不全」（不再静默失效）",
      r.partialChoose.threw && r.partialChoose.msg.includes("[roman-rage] 入口不全"), r.partialChoose);
    check("405-A5 漏导出 rageOptionState → 同样显式抛错",
      r.partialState.threw && r.partialState.msg.includes("[roman-rage] 入口不全"), r.partialState);
    check("405-A6 导出非函数 → 同样显式抛错",
      r.notFunction.threw && r.notFunction.msg.includes("[roman-rage] 入口不全"), r.notFunction);
    check("405-A7 恢复完整模块后重新装配成功且转发仍等价",
      !r.recovered.threw && r.recoveredForward, r.recovered);
    check("405-A8 子模块 return 含全部三个入口（静态，防漏导出）",
      /return \{[^}]*playPhaseStart[^}]*rageOptionState[^}]*chooseRage/.test(rageSrc));
    check("405-Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
    console.log(`\n405 拆分入口级守卫专项  通过 ${pass} / ${pass + fail}`);
  } finally { await browser.close(); }
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
