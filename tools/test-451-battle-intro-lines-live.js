// 451 专项：战斗开场台词气泡链。修复「普雷希在队 · 罗曼开局觉醒」时
// BattleLines.skill 的 setTimeout(0) 单条技能气泡覆盖 BattleLines.intro 的
// 整组开场台词，导致其他角色 / 精英 / BOSS 的台词全部消失。
// 真实 publish + 真实 BattleSetup.create + 真实 BattleLines.intro，等宏任务
// 触发后检查 state.battle.speech.lines。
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
    // preview-game.startRegressionBattle 会把 BattleLines.intro stub 成 () => 0
    // 以跳过开场台词；本专项要验的正是开场台词链，进战斗加载完 battle bundles
    // 后重新执行 battle-lines.js 恢复真实实现（BattleLineIntro 等依赖已在页面内）。
    await HELP.startRegressionBattle(page);
    await page.addScriptTag({ path: path.join(__dirname, "..", "src", "original", "battle-lines.js") });
    await page.waitForFunction(() => {
      const W = window, b = W.state?.battle;
      return !W.BattleEffects?.animating && !W.BattleEffects?.draining
        && !(b?.animQueue?.length);
    }, { timeout: 20000 });

    const R = await page.evaluate(async () => {
      const W = window, st = W.state;
      W.GameAssets.preloadBattle = async () => {};
      const setup = W.BattleSetup();
      const ALL = ["lokar", "besta_doll", "manny", "nonoka", "roman", "preshi", "muzan"];
      ALL.forEach(id => {
        const c = st.chars.find(x => x.id === id);
        if (c) { c.locked = false; c.hp = c.stats?.maxHp || 300; }
      });
      const normalEnemies = () => [{ id: "test_enemy_intro", name: "测试敌人",
        type: "normal", ai: "succubus", hp: 300, attack: 10, magic: 10, speed: 10 }];
      const bossEnemies = () => [{ id: "tenri_merged_ghouls", name: "被合体的食尸鬼少女们",
        type: "boss", ai: "tenri_merged_ghouls", hp: 300, attack: 10, magic: 10, speed: 10 }];
      const lines = () => (st.battle?.speech?.lines || []).map(x => ({
        uid: x.uid, name: x.name, text: x.text }));
      const speechInfo = () => ({
        count: lines().length, lines: lines(),
        introPause: !!st.battle?.speech?.introPause,
        dismissible: !!st.battle?.speech?.dismissible,
      });
      const scene = async (party, enemies, label) => {
        W.BattleLines?.cancel?.(st);
        W.BattleEffects?.cancel?.(st);
        st.party = party;
        st.battleLog = [];
        await setup.create(st, "machine_factory", () => {}, {
          exploration: false, enemies: enemies(),
        });
        const b = st.battle;
        b.animQueue = []; b.locked = false;
        const introWait = W.BattleLines.intro(st);
        // 让 BattleCaptionController.skill 的 setTimeout(0) 真正跑完。
        await new Promise(r => setTimeout(r, 60));
        const out = {
          label, speech: speechInfo(),
          introIsPromise: !!introWait && typeof introWait.then === "function",
          awakened: !!b.allies.find(u => u.ref === "roman")?.romanAwakened,
          queueGone: !Object.hasOwn(b, "introLineQueue"),
          caption: b.skillCaption?.text || "",
          log: (st.battleLog || []).filter(t => /准备杀戮/.test(String(t))).join(" | "),
        };
        W.BattleLines?.cancel?.(st);
        return out;
      };
      const res = {};
      // A. 普通队（无罗曼/普雷希）：4 条我方开场台词
      res.A = await scene(["lokar", "besta_doll", "manny", "nonoka"], normalEnemies, "普通队");
      // B. 罗曼+普雷希+2 其他：其他角色 + 普雷希 + 罗曼觉醒台词同组显示
      res.B = await scene(["roman", "preshi", "lokar", "manny"], normalEnemies, "罗曼普雷希+普通敌");
      // C. 罗曼+普雷希 + BOSS（有 intro 台词，pause 路径）
      res.C = await scene(["roman", "preshi", "lokar", "manny"], bossEnemies, "罗曼普雷希+BOSS");
      // D. 罗曼无普雷希：不觉醒、无觉醒台词
      res.D = await scene(["roman", "lokar", "manny", "nonoka"], normalEnemies, "罗曼无普雷希");
      // E. 时停罗曼：不觉醒、无觉醒台词，其他角色台词正常
      const beforeE = W.MieryulaTimeStop?.isSkillDisabled;
      if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = u => u?.ref === "roman";
      res.E = await scene(["roman", "preshi", "lokar", "manny"], normalEnemies, "时停罗曼");
      if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = beforeE;

      // F. 旧 BUG 机制对照：修好后若再直接调 BattleLines.skill（不经队列），
      //    setTimeout(0) 的单条气泡仍会覆盖整组 intro —— 证明必须走队列。
      res.F = await (async () => {
        W.BattleLines?.cancel?.(st);
        st.party = ["roman", "preshi", "lokar", "manny"];
        await setup.create(st, "machine_factory", () => {},
          { exploration: false, enemies: normalEnemies() });
        const b = st.battle;
        b.animQueue = []; b.locked = false;
        W.BattleLines.intro(st);
        const roman = b.allies.find(u => u.ref === "roman");
        // 模拟修复前：battleStart 直接播技能台词
        W.BattleLines.skill(st, roman, "准备杀戮·普雷希");
        await new Promise(r => setTimeout(r, 60));
        const info = speechInfo();
        W.BattleLines?.cancel?.(st);
        return info;
      })();

      // G. 字幕 / 战报 / 队列清理 / 存档瞬态
      res.G = await (async () => {
        W.BattleLines?.cancel?.(st);
        st.party = ["roman", "preshi", "lokar", "manny"];
        await setup.create(st, "machine_factory", () => {},
          { exploration: false, enemies: normalEnemies() });
        const b = st.battle;
        b.animQueue = []; b.locked = false;
        const caption = b.skillCaption?.text || "";
        const logged = (st.battleLog || []).some(t => /发动技能【准备杀戮·普雷希】/.test(String(t)));
        const queuedBefore = (b.introLineQueue || []).length;
        W.BattleLines.intro(st);
        const queuedAfter = Object.hasOwn(b, "introLineQueue");
        // 未走 intro 的残留队列必须在存档压缩时清掉，绝不写进存档
        const b2 = { introLineQueue: [{ unit: {}, name: "x" }] };
        W.GameStoreCompact.stripBattleTransientCards(b2);
        W.BattleLines?.cancel?.(st);
        return { caption, logged, queuedBefore, queuedAfter, savedQueue: b2.introLineQueue };
      })();
      return res;
    });

    const textOf = s => (s.speech.lines || []).map(x => x.text).join("|");
    const romanLine = "我要速战速决，我等不及想和母亲大人亲密相处了！";
    const bossLine = "又有男人可以吃了，嘿嘿，这次是帅哥，难得的猎物，先榨干再吃掉！";

    check("A 普通队：4 名我方角色开场台词全在，无罗曼觉醒台词",
      R.A.speech.count === 4 && !textOf(R.A).includes(romanLine)
      && R.A.awakened === false && R.A.introIsPromise === false, R.A.speech);
    check("B 罗曼+普雷希：开场台词同组显示（其他角色 + 普雷希 + 罗曼觉醒），不再只剩 1 条",
      R.B.awakened === true && R.B.speech.count >= 4
      && textOf(R.B).includes(romanLine)
      && textOf(R.B).includes("我会保护大家，绝不会在这里倒下。")
      && textOf(R.B).includes("休想抢走我的特殊加油机。")
      && R.B.queueGone === true, R.B.speech);
    check("C BOSS 路径：敌方 intro + 我方台词 + 罗曼觉醒台词全在，pause 标记保留",
      R.C.awakened === true && R.C.introIsPromise === true
      && R.C.speech.introPause === true && R.C.speech.count >= 5
      && textOf(R.C).includes(bossLine) && textOf(R.C).includes(romanLine), R.C.speech);
    // 罗曼不在 allyIntroLines 表内（只有觉醒技能台词），故本场景是 3 条我方台词。
    check("D 罗曼无普雷希：不觉醒、无觉醒台词，其他 3 名角色台词正常",
      R.D.awakened === false && R.D.speech.count === 3
      && !textOf(R.D).includes(romanLine), R.D.speech);
    check("E 时停罗曼：不觉醒、无觉醒台词，其他角色台词正常",
      R.E.awakened === false && R.E.speech.count === 3
      && !textOf(R.E).includes(romanLine), R.E.speech);
    check("F 旧 BUG 机制对照：直接调 BattleLines.skill 仍会覆盖整组 intro（只剩罗曼 1 条）",
      R.F.count === 1 && R.F.lines[0]?.text === romanLine, R.F);
    check("G 字幕条 / 战报 / 队列消费 / 存档瞬态四项等价保留",
      /罗曼.*发动了.*准备杀戮·普雷希/.test(R.G.caption)
      && R.G.logged === true && R.G.queuedBefore === 1
      && R.G.queuedAfter === false && Array.isArray(R.G.savedQueue)
      && R.G.savedQueue.length === 0, R.G);
    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n451 开场台词链专项 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
