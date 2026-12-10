// 450【鬼舞辻无零】三技能真实 publish 战斗实机：不是只读源码，而是真伤害链 /
// 真准备阶段挂起 / 真 DOM 按钮点击 / 真阵亡链，验收技能落地效果与互相联动。
// 覆盖：血刺触发矩阵与红黑判、护甲吸收、防自激、时停守卫；血墙发动/跳过/边界
// 与全体护甲；进化复利、去重、只改战斗单位；成长后血刺/血墙数值联动；零 JS 错误。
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
    await HELP.startRegressionBattle(page);
    const R = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, dmg = W.BattleSystem.damage;
      const KILL = n => ({ name: n || "杀（普攻）", type: "slash", suit: "♠", scale: "attack" });
      const mk = (uid, name, side, over) => Object.assign({
        uid, name, side, hp: 500, maxHp: 500, block: 0,
        hand: [], discard: [], consumed: [], statuses: [], skills: [], battleRelics: [],
        stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 },
        deck: [],
      }, over || {});
      const muzanSkills = ["尸鬼术血刺", "尸鬼术血墙", "尸鬼进化"]
        .map(name => ({ name }));
      // battle-flow 的 allUnits 用 WeakMap 缓存 allies.concat(enemies) 的结果数组：
      // 直接替换 b.allies / b.enemies 会让 BattleSystem.active 仍取到旧对象。
      // 故原地改造第一个单位对象（缓存里是同一引用），并裁掉其余单位。
      const shape = (arr, uid, data) => {
        const u = arr[0] || (arr.push({}), arr[0]);
        for (const k of ["_muzanDeathCounted", "muzanEvolutionStacks", "_muzanGrowthBase",
          "tempAttack", "tempMagic", "_pendingDraw", "ai", "annihilationMode",
          "defenseSystem", "battleRelics", "statuses", "consumed", "discard",
          "block", "hand", "skills", "stats", "deck", "hp", "maxHp", "ref",
          "name", "side", "uid"]) delete u[k];
        Object.assign(u, { uid }, data);
        arr.splice(1);
        return u;
      };
      const reset = (opt = {}) => {
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.reactionQueue = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
        b.comboAttackResume = null; b.pendingVictory = false; b.pendingDefeat = false;
        b.victoryScreen = false; b.defeat = false; b.testComplete = false;
        b.awaitingBloodWallUid = null; b.bloodWallPromptedUid = null;
        b.bloodWallActivatedUid = null; b.activeUid = "m0";
        st.battleLog = []; st.log = [];
        const M = shape(b.allies ||= [], "m0", {
          name: "鬼舞辻无零", ref: "muzan", side: "ally",
          skills: muzanSkills, stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 },
          hp: 500, maxHp: 500, block: 0, hand: opt.kills || [], discard: [],
          consumed: [], statuses: [], battleRelics: [],
          deck: Array.from({ length: 30 }, () => ({ name: "判定", type: "slash", suit: opt.suit || "♥" })),
        });
        const E = shape(b.enemies ||= [], "e0", {
          name: "敌A", side: "enemy", hp: 500, maxHp: 500, block: 0,
          hand: opt.enemyHand || [], discard: [], consumed: [], statuses: [],
          battleRelics: [], skills: [], stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 },
          deck: Array.from({ length: 30 }, () => ({ ...KILL(), suit: "♠" })),
        });
        b.roundOrder = ["m0", "e0"]; b.roundIndex = 0;
        return { M, E };
      };
      const hits = () => (st.battleLog || []).filter(t => /发动尸鬼术血刺/.test(String(t))).length;
      const logText = () => (st.battleLog || []).join(" | ");
      const res = {};

      // ── A. 血刺触发矩阵（真实伤害链）──
      const rows = [
        ["实体杀", KILL(), true], ["虚拟杀", { ...KILL(), virtual: true }, true],
        ["实体战术牌", { name: "枪林弹雨", type: "tactic", suit: "♠", hybridAttack: true }, true],
        ["虚拟战术牌", { name: "虚拟枪林弹雨", type: "tactic", suit: "♠", virtual: true }, true],
        ["技能载荷", { name: "燃烧", type: "skill", burningTick: true }, false],
        ["状态DOT", { name: "中毒结算", type: "skill", poisonTick: true }, false],
      ];
      res.matrix = [];
      for (const [label, card, want] of rows) {
        const { M, E } = reset({ suit: "♠", enemyHand: [KILL("牌1"), KILL("牌2")] });
        let err = null;
        try { dmg(st, M, 10, "诊断", E, card); } catch (e) { err = String(e).slice(0, 120); }
        res.matrix.push({ label, want, got: hits() > 0, err });
      }

      // ── B. 红判反打 = 魔力值；反打载荷不再二次判定 ──
      {
        const { M, E } = reset({ suit: "♥" });
        const hp0 = E.hp;
        dmg(st, M, 10, "诊断", E, KILL());
        res.red = { hp0, hp1: E.hp, magic: M.stats.magic, hits: hits(), log: logText().slice(0, 200) };
      }
      // 双无零互打：红判反打（type:skill）不得再触发第二次判定
      {
        const { M } = reset({ suit: "♥" });
        const M2 = shape(b.enemies, "e0", { name: "无零镜像", side: "enemy",
          ref: "muzan", skills: muzanSkills, hp: 500, maxHp: 500, block: 0,
          hand: [], discard: [], consumed: [], statuses: [], battleRelics: [],
          stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 },
          deck: Array.from({ length: 30 }, () => ({ name: "判定", type: "slash", suit: "♠" })) });
        const hp0 = M2.hp;
        dmg(st, M, 10, "诊断", M2, KILL());
        res.noSelf = { hp0, hp1: M2.hp, hits: hits() };
      }

      // ── C. 黑判：有牌弃 2 张 / 无牌自摸 2 张 ──
      {
        const { M, E } = reset({ suit: "♠", enemyHand: [KILL("牌1"), KILL("牌2"), KILL("牌3")] });
        const origPut = W.BattleCards.putMany, putTrace = [];
        W.BattleCards.putMany = (bb, holder, cards, pile, opts) => {
          putTrace.push({ n: (cards || []).length, pile, show: !!opts?.showDiscard, holder: holder?.uid });
          return origPut(bb, holder, cards, pile, opts);
        };
        const before = E.hand.length;
        dmg(st, M, 10, "诊断", E, KILL());
        W.BattleCards.putMany = origPut;
        res.black = { before, after: E.hand.length, discard: E.discard.length,
          putTrace, log: logText() };
      }
      {
        const { M, E } = reset({ suit: "♠", enemyHand: [] });
        const before = M.hand.length;
        dmg(st, M, 10, "诊断", E, KILL());
        res.blackEmpty = { before, after: M.hand.length, log: logText().slice(0, 240) };
      }

      // ── D. 护甲全额吸收仍触发 / 时停守卫 ──
      {
        const { M, E } = reset({ suit: "♠", enemyHand: [KILL("牌1")] });
        M.block = 50;
        dmg(st, M, 10, "诊断", E, KILL());
        res.armor = { hp: M.hp, block: M.block, hits: hits() };
      }
      {
        const orig = W.MieryulaTimeStop?.isSkillDisabled;
        const { M, E } = reset({ suit: "♥" });
        if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = () => true;
        dmg(st, M, 10, "诊断", E, KILL());
        res.timestop = { hits: hits(), enemyHp: E.hp };
        if (W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled = orig;
      }

      // ── E. 血墙：preview / 挂起 / 发动 / 跳过 / 边界 ──
      const twoKills = [KILL("杀1"), KILL("杀2")];
      {
        const { M } = reset({ kills: twoKills });
        const p = W.MuzanSkills.previewBloodWall(M);
        b.phase = 1;
        res.wallPreview = { loss: p.loss, kills: p.kills.length, canActivate: p.canActivate,
          should: W.MuzanSkills.shouldPromptBloodWall(M, b),
          opened: W.MuzanSkills.openBloodWall(st, M, b),
          awaiting: b.awaitingBloodWallUid };
      }
      {
        const { M } = reset({ kills: [] });
        b.phase = 1;
        res.wallNoKills = { canActivate: W.MuzanSkills.previewBloodWall(M).canActivate,
          should: W.MuzanSkills.shouldPromptBloodWall(M, b) };
      }
      {
        const { M } = reset({ kills: twoKills });
        M.hp = M.stats.attack + M.stats.magic; // loss >= hp：拒绝发动
        b.phase = 1;
        res.wallLethal = { canActivate: W.MuzanSkills.previewBloodWall(M).canActivate,
          should: W.MuzanSkills.shouldPromptBloodWall(M, b) };
      }
      // 全体护甲：再加两名队友，发动后逐个 +loss
      {
        const { M } = reset({ kills: twoKills });
        b.phase = 1;
        b.allies.push({ uid: "m1", name: "队友", side: "ally", hp: 300, maxHp: 300,
          block: 0, hand: [], discard: [], statuses: [], skills: [],
          stats: { attack: 1, magic: 1 } });
        const p = W.MuzanSkills.previewBloodWall(M);
        W.MuzanSkills.openBloodWall(st, M, b);
        const hp0 = M.hp, blocks0 = b.allies.map(u => u.block || 0);
        const ok = W.MuzanSkills.activateBloodWall(st);
        res.wallActivate = { ok, hp0, hp1: M.hp, loss: p.loss,
          handKills: (M.hand || []).filter(c => W.CardUtils.isKillCard(c)).length,
          blocks0, blocks1: b.allies.map(u => u.block || 0),
          awaiting: b.awaitingBloodWallUid, log: logText().slice(0, 240) };
      }
      {
        const { M } = reset({ kills: twoKills });
        b.phase = 1; W.MuzanSkills.openBloodWall(st, M, b);
        const hp0 = M.hp, blocks0 = b.allies.map(u => u.block || 0);
        const ok = W.MuzanSkills.skipBloodWall(st);
        res.wallSkip = { ok, hp0, hp1: M.hp, blocks0, blocks1: b.allies.map(u => u.block || 0),
          awaiting: b.awaitingBloodWallUid, log: logText() };
      }

      // ── F. 进化：真实击杀链、复利、去重、只改战斗单位 ──
      const tplBefore = JSON.stringify(st.chars.find(c => c.id === "muzan")?.stats || {});
      {
        const { M, E } = reset({ suit: "♠" });
        const a0 = M.stats.attack, m0 = M.stats.magic;
        dmg(st, E, 9999, "诊断", M, KILL("终结杀"));
        const one = { a: M.stats.attack, m: M.stats.magic, stacks: M.muzanEvolutionStacks,
          log: logText().slice(0, 220) };
        W.MuzanSkills.afterAnyDeath(st); // 同一具尸体不得重复计数
        const again = { a: M.stats.attack, m: M.stats.magic, stacks: M.muzanEvolutionStacks };
        const E2 = { uid: "e1", name: "敌B", side: "enemy", hp: 0, maxHp: 1,
          hand: [], discard: [], statuses: [], skills: [], stats: { attack: 1, magic: 1 } };
        b.enemies.push(E2);
        W.MuzanSkills.afterAnyDeath(st);
        res.evolution = { a0, m0, one, again,
          two: { a: M.stats.attack, m: M.stats.magic, stacks: M.muzanEvolutionStacks },
          tplBefore, tplAfter: JSON.stringify(st.chars.find(c => c.id === "muzan")?.stats || {}) };
      }
      // 成长后联动：血刺反打与血墙代价同步放大
      {
        const { M, E } = reset({ suit: "♥" });
        W.MuzanSkills.applyGrowth(M, 2);
        const loss = W.MuzanSkills.previewBloodWall(M).loss;
        const hp0 = E.hp;
        dmg(st, M, 10, "诊断", E, KILL());
        res.link = { attack: M.stats.attack, magic: M.stats.magic, loss,
          reflected: hp0 - E.hp, hits: hits() };
      }
      return res;
    });

    // ── 断言 ──
    check("A 触发矩阵：实体/虚拟牌触发，技能载荷与 DOT 不触发",
      R.matrix.every(r => r.got === r.want && !r.err), R.matrix);
    check("B1 红判反打伤害 = 魔力值 30",
      R.red.hp0 - R.red.hp1 === 30 && R.red.hits === 1, R.red);
    check("B2 反打用 skill 载荷，双无零互打不二次判定",
      R.noSelf.hits === 1 && R.noSelf.hp0 - R.noSelf.hp1 === 30, R.noSelf);
    check("C1 黑判弃置伤害来源 2 张牌：手牌真减 2、入堆 2 张、无凭空复制",
      R.black.before - R.black.after === 2
      && R.black.putTrace.some(t => t.n === 2 && t.holder === "e0" && t.pile === "discard" && t.show),
      R.black);
    check("C2 黑判来源无牌改为自己摸 2 张",
      R.blackEmpty.after - R.blackEmpty.before === 2
      && R.blackEmpty.log.includes("改为摸2张牌"), R.blackEmpty);
    check("D1 护甲全额吸收（hpLoss=0）仍触发血刺",
      R.armor.hits === 1 && R.armor.block === 40 && R.armor.hp === 500, R.armor);
    check("D2 时停守卫：被时停时不反打",
      R.timestop.hits === 0, R.timestop);
    check("E1 血墙 preview = 攻+魔 50、2 张杀、可发动并挂起",
      R.wallPreview.loss === 50 && R.wallPreview.kills === 2
      && R.wallPreview.canActivate && R.wallPreview.should
      && R.wallPreview.opened && R.wallPreview.awaiting === "m0", R.wallPreview);
    check("E2 无【杀】牌 / 自损致死均不弹提示",
      !R.wallNoKills.canActivate && !R.wallNoKills.should
      && !R.wallLethal.canActivate && !R.wallLethal.should,
      { noKills: R.wallNoKills, lethal: R.wallLethal });
    check("E3 发动：弃尽杀牌、自损 50、我方全体 +50 护甲",
      R.wallActivate.ok && R.wallActivate.hp0 - R.wallActivate.hp1 === 50
      && R.wallActivate.handKills === 0
      && R.wallActivate.blocks1.every((v, i) => v - R.wallActivate.blocks0[i] === 50),
      R.wallActivate);
    check("E4 跳过：不扣血不加甲、挂起清空",
      R.wallSkip.ok && R.wallSkip.hp0 === R.wallSkip.hp1
      && R.wallSkip.blocks1.every((v, i) => v === R.wallSkip.blocks0[i])
      && R.wallSkip.awaiting === null, R.wallSkip);
    check("F1 进化：阵亡一次攻魔各 ×1.1 取整（22 / 33）",
      R.evolution.one.a === 22 && R.evolution.one.m === 33
      && R.evolution.one.stacks === 1, R.evolution.one);
    check("F2 同一尸体不重复计数，第二具复利到 24 / 36",
      R.evolution.again.a === 22 && R.evolution.again.m === 33
      && R.evolution.two.a === 24 && R.evolution.two.m === 36
      && R.evolution.two.stacks === 2, R.evolution);
    check("F3 只改战斗单位，角色模板 stats 一字未动",
      R.evolution.tplBefore === R.evolution.tplAfter,
      { before: R.evolution.tplBefore, after: R.evolution.tplAfter });
    check("F4 成长后血刺反打 / 血墙代价同步按新攻魔放大",
      R.link.attack === 24 && R.link.magic === 36 && R.link.loss === 60
      && R.link.reflected === 36 && R.link.hits === 1, R.link);

    // ── G. 真实 DOM：准备阶段血墙按钮可点、点后收口 ──
    const dom = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const KILL = () => ({ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" });
      b.locked = false; b.phase = 1; b.activeUid = "m0"; b.animQueue = [];
      b.awaitingBloodWallUid = null; b.bloodWallPromptedUid = null;
      const M = {
        uid: "m0", name: "鬼舞辻无零", ref: "muzan", side: "ally", hp: 300, maxHp: 300,
        block: 0, hand: [{ ...KILL(), _wallTag: 1 }, { ...KILL(), _wallTag: 2 }],
        discard: [], consumed: [], statuses: [],
        battleRelics: [], skills: [{ name: "尸鬼术血刺" }, { name: "尸鬼术血墙" }, { name: "尸鬼进化" }],
        stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 },
        deck: Array.from({ length: 20 }, () => ({ name: "判定", type: "slash", suit: "♠" })),
      };
      const u = b.allies[0];
      Object.assign(u, M); for (const k of Object.keys(u)) if (!(k in M)) delete u[k];
      b.allies.splice(1);
      const e = b.enemies[0];
      Object.assign(e, { uid: "e0", name: "敌", side: "enemy", hp: 300, maxHp: 300,
        block: 0, hand: [], discard: [], consumed: [], statuses: [], battleRelics: [],
        skills: [], stats: { attack: 10, magic: 10, speed: 10 }, deck: [] });
      b.enemies.splice(1);
      b.roundOrder = ["m0", "e0"]; b.roundIndex = 0;
      W.MuzanSkills.openBloodWall(st, M, b);
      W.render?.();
      return { awaiting: b.awaitingBloodWallUid };
    });
    await page.waitForTimeout(160);
    const preClick = await page.evaluate(async () => {
      const W = window;
      await W.BattleEffects?.whenIdle?.();
      W.__trace = { runs: [], activate: [] };
      const origRun = W.BattleActionGuard.run;
      W.BattleActionGuard.run = function (label, task, opts) {
        W.__trace.runs.push(label); return origRun.call(this, label, task, opts);
      };
      // 450 复查五起血墙两个按键统一走 queueWallPrompt → runWhenIdle 排队，
      // 不再直接调 run；两个守卫入口都 hook，保留「点击确实被守卫保护」的判据。
      const origRunIdle = W.BattleActionGuard.runWhenIdle;
      W.BattleActionGuard.runWhenIdle = function (label, task, opts) {
        W.__trace.runs.push(label); return origRunIdle.call(this, label, task, opts);
      };
      const origAct = W.MuzanSkills.activateBloodWall;
      W.MuzanSkills.activateBloodWall = function (s) {
        const r = origAct(s); W.__trace.activate.push(r); return r;
      };
      return { animating: !!W.BattleEffects?.animating, locked: !!W.state.battle?.locked,
        awaiting: W.state.battle?.awaitingBloodWallUid,
        activeUid: W.BattleSystem.active(W.state.battle)?.uid };
    });
    const btn = await page.evaluate(() => {
      const use = document.querySelector("[data-muzan-wall-use]");
      const skip = document.querySelector("[data-muzan-wall-skip]");
      return { use: !!use, skip: !!skip, disabled: !!use?.disabled,
        text: (document.body.innerText.match(/尸鬼术血墙：[^\n]*/) || [""])[0] };
    });
    check("G1 真实 DOM 出现发动/跳过按钮，发动按钮可用且写明代价",
      btn.use && btn.skip && !btn.disabled && btn.text.includes("50点生命值")
      && !preClick.animating && !preClick.locked && preClick.activeUid === "m0",
      { btn, preClick });
    if (btn.use && !btn.disabled) await page.locator("[data-muzan-wall-use]").click();
    await page.waitForTimeout(400);
    const afterClick = await page.evaluate(() => {
      const b = window.state.battle, M = b.allies?.[0];
      // 准备阶段收口会继续摸牌，新摸到的杀牌不算「血墙没弃干净」：只认原牌标记。
      return { hp: M?.hp, block: M?.block,
        taggedLeft: (M?.hand || []).filter(c => c?._wallTag).length,
        awaiting: b.awaitingBloodWallUid, phase: b.phase, locked: !!b.locked,
        trace: window.__trace };
    });
    check("G2 真实点击发动后扣血、加甲、弃掉原有杀牌、挂起收口",
      afterClick.hp === 250 && afterClick.block === 50 && afterClick.taggedLeft === 0
      && afterClick.awaiting === null && afterClick.phase !== 1
      && afterClick.trace.runs.includes("尸鬼术血墙发动失败")
      && afterClick.trace.activate.includes(true), afterClick);

    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n450 无零三技能实际效果实机 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
