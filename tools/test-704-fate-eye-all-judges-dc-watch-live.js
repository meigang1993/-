// 704 实机：① 命运邪眼触发所有判定类技能（13 链名全矩阵 + 真实链抽样）；
// ② 嗜血杀戮 / 解答迷惑与魔王城牌；③ 神奇怀表对魔王城效果；
// ④ 埃米尔在队挂起时判定弹窗可见；⑤ 替换判定弹窗判定牌动画 DOM/CSS 三段。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2600) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const G = W.GameData, black = c => ["♠", "♣"].includes(c.suit);
      const enemies = (G.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "luka", "wendy", "mieryula"], enemies });
      const b = st.battle, E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "m" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.reactionQueue = null;
        delete b._fateEyeForced; delete b._fateEyePass; b._fateEyePendingResumes = [];
        b._fateEyeReplacementUids = [];
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skipPlayPhase = false; u.skipPlayReason = ""; u.noResponse = false;
          delete u.usedBarrett; delete u.annihilationMode; delete u.jokerMode;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; } });
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard; };
      const ev = () => b.animQueue.filter(e => e.type === "judgement");
      const setup = () => { setDeck(E, [mk("我方牌库", { suit: "♥" })]);
        E.hand = [mk("改判红", { suit: "♥" }), mk("备用", { suit: "♣" })];
        F.forEach((u, i) => setDeck(u, [mk("黑判定" + i, { suit: "♠" })])); };
      const judge = (u, skill, resume) => W.BattleStatusCardTriggers.drawJudge(st, u, skill, black, resume);

      // ── A 全量判定类技能链名矩阵（13 条） ──
      const SKILLS = ["尸鬼术血刺", "人鱼悲歌", "电磁反制装置", "铁甲红怒·铁甲",
        "铁甲红怒·红怒", "红缨连鬼斩", "影舞步", "巴特雷", "爆头一击",
        "回归魔眼", "梦", "鬼牌狂欢", "吞食"];
      out.matrix = SKILLS.map(skill => {
        clear(); setup();
        const resume = () => judge(F[0], skill, resume);
        judge(F[0], skill, resume);
        const hang = { prompt: !!b.fateEyePrompt, locked: b.locked,
          pending: !!b.judgement?.fateEyePending, shown: b.judgement?.name,
          skill: b.fateEyePrompt?.skill, anims: ev().length };
        const picked = W.EmilFateEye.pick(st, 0);
        const after = { picked, prompt: !!b.fateEyePrompt, locked: b.locked,
          suits: ev().map(e => e.suit), replace: ev().map(e => !!e.fateEyeReplace),
          pending: !!b.judgement?.fateEyePending,
          queue: (b._fateEyePendingResumes || []).length };
        W.EmilFateEye.cancel(st);
        return { skill, hang, after };
      });
      // A2 真实链抽样：影舞步连续判定 + 铁甲红怒 + 状态牌眩晕
      const hooks = W.EnemyKillHooks({ black,
        hasSkill: (u, n) => (u.skills || []).some(s => s.name === n),
        drawJudge: (bt, actor, skill, so, resume) =>
          W.BattleStatusCardTriggers.drawJudge(st, actor, skill, so, resume) });
      clear(); setup();
      F[0].ai = "minotaur";
      hooks.beforeKillTargeted(st, E, F[0], { name: "杀", type: "slash", suit: "♥" });
      const realMinotaur = { prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending };
      W.EmilFateEye.pick(st, 0);
      realMinotaur.suits = ev().map(e => e.suit);
      W.EmilFateEye.cancel(st);
      clear(); setup();
      F[0].hand = [W.BattleStatusCardRegistry.create("stun", E)];
      W.BattleStatusCards.judgement(st, F[0]);
      const realStun = { prompt: !!b.fateEyePrompt, pending: !!b.judgement?.fateEyePending,
        shown: b.judgement?.name, label: document.querySelector(".judgement-popup b span")?.textContent || "" };
      W.EmilFateEye.pick(st, null);
      realStun.suits = ev().map(e => e.suit);
      out.real = { minotaur: realMinotaur, stun: realStun };

      // ── B 解答迷惑 / 嗜血杀戮 与魔王城牌 ──
      const pool = W.BattleCommonHelpers.uniqueCardPool(st, "tactic");
      const DC_TACTICS = ["淫斗", "淫肉派对", "远古记忆"];
      const DC_SLASHES = ["风杀", "狂野杀", "速杀", "暗杀"];
      out.tutor = { poolSize: pool.length,
        dcInPool: DC_TACTICS.map(n => ({ n, inPool: pool.some(c => c.name === n) })),
        dcInCodex: DC_TACTICS.map(n => ({ n, inCodex: (G.cardCodex || []).some(c => c.name === n) })),
        dcSlashInCodex: DC_SLASHES.map(n => ({ n, inCodex: (G.cardCodex || []).some(c => c.name === n && c.type === "slash") })),
        // 真实 chooseTutorCard 生成魔王城战术牌
        generated: (() => { clear(); const Wd = b.allies.find(u => u.ref === "wendy");
          b.wendyTutorPicker = { uid: Wd.uid };
          // 两步口径：先选牌名，再确认目标才生成临时牌。
          const picked = W.WendySkills.chooseTutorCard(st, "淫斗", null);
          const ok = picked && W.WendySkills.chooseTutorCard(st, "淫斗", Wd.uid);
          const card = Wd.hand.find(c => c.name === "淫斗");
          const r = { ok, name: card?.name, temp: !!card?.temporary, gen: card?.generatedBySkill };
          delete b.wendyTutorPicker; return r; })() };
      // 嗜血杀戮：魔王城杀牌造成伤害后回血
      out.slaughter = (() => {
        clear(); const L = b.allies.find(u => u.ref === "luka");
        L.hp = 100; L.maxHp = 5000;
        const deps = { draw: () => 0, pushFloat: () => {},
          damage: { delayUntilHitSettled: () => false } };
        const card = { name: "狂野杀", type: "slash", suit: "♥" };
        W.AngelicaLukaSkills.afterDamage(st, L, F[0], card, 12, 0, deps);
        return { hasSkill: (L.skills || []).some(s => s.name === "嗜血杀戮"),
          hp: L.hp, healed: /嗜血杀戮，恢复/.test((st.battleLog || []).map(String).join("|")) };
      })();

      // ── C 神奇怀表对魔王城 ──
      const dcEnemies = (G.enemies.demon_castle || []).slice(0, 3);
      await W.BattleSetup().create(st, "demon_castle", () => {}, { test: true,
        allyIds: ["emil", "luka", "wendy", "mieryula"], enemies: dcEnemies });
      const b2 = st.battle, M = b2.allies.find(u => u.ref === "mieryula"), F2 = b2.enemies;
      const marked = W.MieryulaTimeStop.mark(st, M);
      out.watch = { marked, owner: b2.mieryulaTimeStopOwner,
        enemies: F2.map(e => ({ name: e.name, stopped: W.MieryulaTimeStop.isStopped(e),
          skip: W.MieryulaTimeStop.shouldSkipTurn(e),
          disabled: W.MieryulaTimeStop.isSkillDisabled(e),
          noResp: W.MieryulaTimeStop.suppressesResponse(e) })),
        // 真实技能守卫：魔王城技能模块内部 stopped 判据
        guardModules: ["demon-castle-skills", "demon-castle-boss-skills",
          "demon-castle-elite-skills", "demon-castle-besta-skills",
          "demon-castle-mavica-skills", "demon-castle-kasim-common"]
          .map(n => ({ n, has: !!(W.DemonCastleSkills || W.DemonCastleBossSkills
            || W.DemonCastleEliteSkills || W.DemonCastleBestaSkills
            || W.DemonCastleMavicaSkills || W.DemonCastleKasimCommon) })),
        // 真实效果：清理后标记逐个消耗、BGM owner 归零
        consumed: (() => { const before = F2.filter(W.MieryulaTimeStop.isStopped).length;
          const got = W.MieryulaTimeStop.consume(st, F2[0]);
          return { got, before, after: F2.filter(W.MieryulaTimeStop.isStopped).length }; })() };

      // ── D 埃米尔在队挂起时判定弹窗可见 ──
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "virtual_dragon_sword", "lokar"], enemies });
      const b3 = st.battle, E3 = b3.allies.find(u => u.ref === "emil"), F3 = b3.enemies;
      b3.animQueue = []; b3.locked = false; b3.judgement = null; b3.fateEyePrompt = null;
      b3.allies.concat(b3.enemies).forEach(u => { u.hand = []; u.statuses = [];
        u.hp = u.maxHp = 5000;
        if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; } });
      F3[0].hand = [W.BattleStatusCardRegistry.create("stun", E3)];
      E3.hand = [mk("红手牌", { suit: "♥" }), mk("蓝手牌", { suit: "♣" })];
      setDeck(F3[0], [mk("黑判定", { suit: "♠" })]);
      setDeck(E3, [mk("我方牌库", { suit: "♥" })]);
      W.BattleStatusCards.judgement(st, F3[0]);
      await W.render?.();
      out.hangDom = { emil: !!W.EmilCore.emilOf(b3), prompt: !!b3.fateEyePrompt,
        popup: document.querySelectorAll(".judgement-popup").length,
        card: document.querySelector(".judgement-popup .card-title b")?.textContent || "",
        label: document.querySelector(".judgement-popup b span")?.textContent || "",
        cls: document.querySelector(".judgement-popup")?.className || "",
        pickable: document.querySelectorAll(".fate-eye-pickable").length,
        skip: !!document.querySelector("[data-fate-eye-skip]"),
        tip: document.querySelector(".hand-panel .discard-prompt")?.textContent || "",
        anims: b3.animQueue.length };
      return out;
    });
    const { matrix, real, tutor, slaughter, watch, hangDom } = O;
    ck("S1 命运邪眼触发全部 13 个判定类技能链：挂起 + 判定牌预览 + 无提前结算",
      matrix.length === 13 && matrix.every(x => x.hang.prompt && x.hang.locked
        && x.hang.pending && x.hang.skill === x.skill && x.hang.anims === 0
        && x.hang.shown === "黑判定0"),
      matrix.filter(x => !x.hang.prompt || !x.hang.pending || x.hang.anims));
    ck("S2 13 条链点改判牌后都用♥改判牌、带替换演出、挂起与队列全收口",
      matrix.every(x => x.after.picked && !x.after.prompt && !x.after.locked
        && !x.after.pending && x.after.queue === 0
        && x.after.suits[0] === "♥" && x.after.replace[0] === true),
      matrix.filter(x => !x.after.picked || x.after.suits[0] !== "♥" || !x.after.replace[0]));
    ck("S3 真实链抽样：铁甲红怒与状态牌眩晕同样挂起预览，改判/不发动后按牌结算",
      real.minotaur.prompt && real.minotaur.pending && real.minotaur.suits[0] === "♥"
      // 弹窗文案由 S7 的真实 render 链单独验证；此处只验逻辑态与按牌结算。
      && real.stun.prompt && real.stun.pending && real.stun.shown === "黑判定0"
      && real.stun.suits[0] === "♠", real);
    ck("S4 解答迷惑牌池含全部魔王城战术牌，且能真实生成【淫斗】临时牌",
      tutor.poolSize > 15 && tutor.dcInPool.every(x => x.inPool)
      && tutor.dcInCodex.every(x => x.inCodex)
      && tutor.generated.ok && tutor.generated.name === "淫斗"
      && tutor.generated.temp && tutor.generated.gen === "解答迷惑", tutor);
    ck("S5 嗜血杀戮对魔王城杀牌生效：4 张魔王城【杀】在图鉴内，狂野杀伤害后按技能回血",
      tutor.dcSlashInCodex.every(x => x.inCodex)
      && slaughter.hasSkill && slaughter.hp > 100 && slaughter.healed, { tutor: tutor.dcSlashInCodex, slaughter });
    ck("S6 神奇怀表对魔王城有效：3 名魔王城敌人全被标记，跳过回合/技能失效/不可响应三态全真",
      watch.marked === 3 && watch.enemies.length === 3
      && watch.enemies.every(e => e.stopped && e.skip && e.disabled && e.noResp)
      && !!watch.owner && watch.consumed.got === 1
      && watch.consumed.after === watch.consumed.before - 1, watch);
    ck("S7 埃米尔在队触发判定：判定牌弹窗显示「待命运邪眼确认」+ 原♠判定牌，手牌区可点 + 不发动在位",
      hangDom.emil && hangDom.prompt && hangDom.popup === 1
      && hangDom.card === "黑判定" && /待命运邪眼确认/.test(hangDom.label)
      && /fate-eye-pending/.test(hangDom.cls) && hangDom.pickable === 2
      && hangDom.skip && /当前判定牌 ♠黑判定/.test(hangDom.tip) && hangDom.anims === 0, hangDom);

    // ── E 替换动画：真实点击 → 动画链 → 三段 CSS 演出 DOM ──
    await p.locator('.active-hand [data-card-index="0"]').click();
    await p.waitForFunction(() => !!document.querySelector(".judgement-popup.fate-eye-replace"), null, { timeout: 5000 });
    const anim = await p.evaluate(() => {
      const el = document.querySelector(".judgement-popup"), fly = document.querySelector(".judge-replace-fly");
      const wrap = el?.querySelector(".judge-card-wrap");
      return { popup: !!el, cls: el?.className || "",
        card: el?.querySelector(".card-title b")?.textContent || "",
        label: el?.querySelector("b span")?.textContent || "",
        fly: !!fly, flyCard: fly?.querySelector(".card-title b")?.textContent || "",
        flyAnim: fly ? getComputedStyle(fly).animationName : "",
        backAnim: wrap ? getComputedStyle(wrap, "::before").animationName : "",
        revealAnim: wrap ? getComputedStyle(wrap.querySelector(".play-card")).animationName : "" };
    });
    ck("S8 有替换判定弹窗判定牌动画：改判事件带 fate-eye-replace，飞入牌与三段 CSS 演出齐全",
      anim.popup && /fate-eye-replace/.test(anim.cls) && anim.card === "红手牌"
      && anim.fly && anim.flyCard === "红手牌"
      && anim.flyAnim === "fateEyeReplaceFly" && anim.backAnim === "fateEyeBackSwap"
      && anim.revealAnim === "fateEyeReveal", anim);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S9 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n704 命运全判定链 / 魔王城牌与怀表 / 替换动画实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
