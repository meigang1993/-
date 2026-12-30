// 723 专项实机：① 严格检查「消耗卡牌类技能」把不是自己阵营的卡牌消耗时会不会放错消耗牌堆；
// ② 检查【四次元背包】残留 BUG：离开战斗后是否恢复原手牌上限。
// A 组 8 条消耗路径 × 敌方归属牌 / 我方原生牌 = 16 例（真实 publish 浏览器 + 产品公开入口）：
//   BattleCards.put 基准 / 虚无牌回合结束 / 判定后状态牌 / 盖亚妮丝护符无效化 /
//   梦穴突袭（723 归属修复点）/ 热血契约 / 拆解状态牌 / 剪切邪斩消耗【闪】。
// B 组：成长到 +5 → 引擎/UI/AI 三口径同源 → 存档压缩与读档重建 → 4 个离战出口 →
//   再开一局手牌上限恢复原值、模板无 bonus 残留。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 3000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = { cases: [], exits: [], pack: {} };
      const pool = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar", "dargalis"], enemies: pool.slice(0, 3) });
      const b = st.battle, M = b.allies.find(u => u.ref === "emil"),
        L = b.allies.find(u => u.ref === "lokar"), D = b.allies.find(u => u.ref === "dargalis"),
        E = b.enemies[0];
      const AP = M.pileStats, EP = E.pileStats;
      let n = 0;
      const mk = (name, x = {}) => ({ name, suit: "♠", type: "tactic", uid: "t723_" + (n++), ...x });
      // 「不是自己阵营的牌」：敌方固化归属 + 原主 uid（与偷牌/神影手的产品形态一致）。
      const foreign = (name, x = {}) => mk(name, { originSide: "enemy", stolenFromUid: E.uid, ...x });
      const native = (name, x = {}) => mk(name, x);
      const where = c => ({ ally: AP.consumed.includes(c), enemy: EP.consumed.includes(c),
        allyDiscard: AP.discard.includes(c), enemyDiscard: EP.discard.includes(c) });
      const reset = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.fateEyePrompt = null; b.phase = 4; b.activeUid = M.uid;
        b.reactionQueue = null; b.handReveal = null;
        AP.deck = []; AP.discard = []; AP.consumed = [];
        EP.deck = []; EP.discard = []; EP.consumed = [];
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.skills = []; u.ai = "machine_grunt"; u.ref = "";
          u.usedBloodPact = false; u.noResponse = false;
          u.deck = u.pileStats.deck; u.discard = u.pileStats.discard;
          u.consumed = u.pileStats.consumed; });
        M.ref = "emil"; L.ref = "lokar"; D.ref = "dargalis";
        AP.deck.push(mk("我方牌库"), mk("我方牌库2")); EP.deck.push(mk("敌方牌库"));
        b.allies.concat(b.enemies).forEach(u => { u.deck = u.pileStats.deck; });
      };
      // 8 条消耗路径（每条返回被消耗的牌）。ownerSide 决定预期落堆。
      const PATHS = {
        put基准: card => { W.BattleCards.put(b, M, card, "consumed", { skipAnim: true }); },
        虚无牌回合结束: card => { M.hand = [card]; W.BattleVoidCards.consumeAtTurnEnd(st, M); },
        判定后状态牌: card => { M.hand = [card]; W.BattleStatusCardStorage.consumeRemoved(st, M, card, false); },
        护符无效化: card => { W.RelicSystem.hasEquipped = (s, u, nm) => u === M;
          W.GaianisAmuletSkills.nullifyStatus(st, M, card, "测试"); },
        梦穴突袭: card => { M.hand = [card]; E.ref = "tenri_pakiki"; E.skills = [{ name: "梦穴突袭" }];
          W.TenriPakikiCombat.interceptConsume(st, M, E, card,
            { useVirtualKill: () => { M.hp -= 10; } }); },
        热血契约: card => {
          L.hand = [card]; L.usedBloodPact = false;
          const deps = { draw: () => 0 };
          const ctx = { selectedHand: () => ({ i: 0, ok: true }),
            moveHand: (state, actor, i, pile) => {
              const [c] = actor.hand.splice(i, 1);
              W.BattleCards.put(state.battle, actor, c, pile, { skipAnim: true });
              return c; } };
          W.BattleCardSpecials(deps, ctx).bloodPact(st, L); },
        拆解状态牌: card => {
          M.hand = [card]; E.side = "enemy";
          const ctx = { putCard: (state, u, c, pile, opts) =>
            W.BattleCards.put(state.battle, u, c, pile, opts) };
          W.BattleCardHandInteractions(ctx, { log: () => {}, reveal: () => {},
            visible: u => (u?.hand || []).filter(c => !c._pendingDraw) })
            .discardTarget(st, E, M, { name: "拆解", discardTarget: true, assassinate: true }); },
        剪切邪斩: card => {
          M.hand = [card];
          const ctx = { hasSkill: (u, nm) => nm === "剪切邪斩" && u === E };
          W.BattleDodgeCards({ deps: { nextAnim: () => 1 }, ctx,
            canDodge: (threat, c) => c.name === "闪" }).play(st, M, E, [card]); },
      };
      for (const [name, run] of Object.entries(PATHS)) for (const kind of ["敌方归属", "我方原生"]) {
        reset();
        const card = (kind === "敌方归属" ? foreign : native)("消耗代价",
          name === "虚无牌回合结束" ? { void: true, type: "consume" }
            : name === "判定后状态牌" || name === "护符无效化" || name === "拆解状态牌"
              ? { type: "status", statusKey: "stun", stun: true, void: true }
              : name === "梦穴突袭" || name === "热血契约" ? { type: "consume" }
                : name === "剪切邪斩" ? { name: "闪", type: "response" } : {});
        if (name === "剪切邪斩") card.name = "闪";
        try { run(card); } catch (e) { out.cases.push({ name, kind, err: String(e) }); continue; }
        out.cases.push({ name, kind, ...where(card), hand: M.hand.length + L.hand.length,
          dest: W.CardOwnership.destination(b, M, card)?.uid });
      }
      // ④【四次元背包】成长 / 同源 / 存档 / 离战 / 再开局。
      const ch = st.chars.find(c => c.id === "dargalis");
      const base = ch?.stats?.handLimit;
      const charTemplate = W.GameData.characters.find(c => c.id === "dargalis");
      const setDeck = (u, cs) => { u.pileStats.deck = cs; u.deck = cs; };
      reset();
      // reset 会清空全部单位技能，B 组需把达尔格力斯模板技能装回（create 时同源）。
      D.skills = [{ name: "四次元背包" }, { name: "异次元搬运" }];
      const steps = [];
      for (let i = 0; i < 7; i++) {
        D.hand = [];
        setDeck(D, Array.from({ length: 12 }, (_, j) => mk("补" + i + "_" + j)));
        W.DargalisSkills.endTurn(st, D, { draw: W.BattleSystem.draw });
        steps.push({ bonus: D.dargalisBackpackBonus,
          engine: W.BattleRuntimeHelpers().handLimit(D),
          ui: W.UICommon.handLimit(D), ai: W.BattleAIHelpers.handLimit(D),
          hand: D.hand.length });
      }
      out.pack.steps = steps;
      out.pack.charDuring = { limit: ch?.stats?.handLimit, has: "dargalisBackpackBonus" in ch };
      // 存档压缩：chars 只留 6 字段、battle 内 bonus 保留（同场读档合理），模板不被写坏。
      const save = W.GameStoreCompact.compactSaveData(JSON.parse(JSON.stringify(
        { chars: [ch], battle: null })));
      out.pack.save = { keys: Object.keys(save.chars[0] || {}),
        hasBonus: "dargalisBackpackBonus" in (save.chars[0] || {}),
        templateLimit: charTemplate?.stats?.handLimit };
      // 读档按模板重建（migrateCharacter 口径同源抽查）
      const migrated = W.GameStoreMigrationCharacters?.migrateCharacter
        ? W.GameStoreMigrationCharacters.migrateCharacter(charTemplate, save.chars, {}) : null;
      out.pack.migrated = migrated ? { limit: migrated.stats?.handLimit,
        hasBonus: "dargalisBackpackBonus" in migrated } : null;
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["dargalis", "emil"], enemies: pool.slice(0, 2) });
      const D2 = st.battle.allies.find(u => u.ref === "dargalis");
      const exits = [
        ["retreat", () => W.BattleSystem.retreat(st)],
        ["backToTestConfig", () => W.BattleSystem.backToTestConfig(st)],
        ["continueVictory", () => W.BattleSystem.continueVictory(st)],
        ["returnHall", () => W.BattleSystem.returnHall(st)],
      ];
      for (const [name, leave] of exits) {
        // 每个出口前重开一局并成长到 +5，确认「离开战斗」时确实带着成长态。
        await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
          allyIds: ["dargalis", "emil"], enemies: pool.slice(0, 2) });
        const d = st.battle.allies.find(u => u.ref === "dargalis");
        for (let i = 0; i < 5; i++) { d.hand = [];
          setDeck(d, Array.from({ length: 12 }, (_, j) => mk("离战" + name + j)));
          W.DargalisSkills.endTurn(st, d, { draw: W.BattleSystem.draw }); }
        const before = { bonus: d.dargalisBackpackBonus,
          limit: W.BattleRuntimeHelpers().handLimit(d), ui: W.UICommon.handLimit(d) };
        await leave();
        out.exits.push({ name, before, battle: !!st.battle, view: st.view,
          charLimit: ch?.stats?.handLimit, charHas: "dargalisBackpackBonus" in ch,
          uiChar: W.UICommon.handLimit(ch), engineChar: W.BattleRuntimeHelpers().handLimit(ch),
          aiChar: W.BattleAIHelpers.handLimit(ch) });
      }
      // 最后再开一局：新战斗单位不带 bonus，上限恢复原值
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["dargalis", "emil"], enemies: pool.slice(0, 2) });
      const D3 = st.battle.allies.find(u => u.ref === "dargalis");
      out.pack.second = { base, bonus: D3.dargalisBackpackBonus,
        engine: W.BattleRuntimeHelpers().handLimit(D3), ui: W.UICommon.handLimit(D3),
        ai: W.BattleAIHelpers.handLimit(D3), statsLimit: D3.stats.handLimit };
      out.pack.D2 = { bonus: D2.dargalisBackpackBonus,
        limit: W.BattleRuntimeHelpers().handLimit(D2) };
      return out;
    });
    const { cases, exits, pack } = O;
    const good = c => c.kind === "敌方归属"
      ? c.enemy && !c.ally && !c.allyDiscard && !c.enemyDiscard
      : c.ally && !c.enemy && !c.allyDiscard && !c.enemyDiscard;
    ck("S1 消耗类技能归属矩阵：8 条消耗路径 × 敌方归属牌/我方原生牌 = 16 例全部执行、无异常",
      cases.length === 16 && cases.every(c => !c.err), cases.filter(c => c.err));
    ck("S2 严格无「放错消耗牌堆」：16 例按阵营归堆，敌方归属牌一律进敌方消耗堆、我方原生牌进我方消耗堆，牌堆总数不串",
      cases.every(good), cases.filter(c => !good(c)));
    ck("S3 梦穴突袭 723 归属修复点：敌方归属消耗牌不落我方堆（修复前直接 push actor.consumed 会放错）",
      cases.filter(c => c.name === "梦穴突袭").length === 2
      && cases.filter(c => c.name === "梦穴突袭").every(good),
      cases.filter(c => c.name === "梦穴突袭"));
    ck("S4 热血契约 / 拆解 / 剪切邪斩 / 虚无 / 状态牌 / 护符 6 类消耗技能双路径归属正确",
      cases.filter(c => c.name !== "梦穴突袭" && c.name !== "put基准").length === 12
      && cases.filter(c => c.name !== "梦穴突袭" && c.name !== "put基准").every(good),
      cases.filter(c => !good(c) && c.name !== "梦穴突袭" && c.name !== "put基准"));
    ck("S5 归属守卫同源：敌方归属牌 destination 指向敌方单位、sideOf=enemy",
      cases.filter(c => c.kind === "敌方归属").every(c => c.dest && c.dest.startsWith("e")),
      cases.filter(c => c.kind === "敌方归属" && !(c.dest || "").startsWith("e")));
    ck("S6 四次元背包成长：7 次结束阶段补至上限、bonus 封顶 +5，引擎/UI/AI 三口径逐次同源",
      pack.steps.length === 7 && pack.steps[0].bonus === 1
      && pack.steps[4].bonus === 5 && pack.steps[6].bonus === 5
      && pack.steps.every(s => s.engine === s.ui && s.ui === s.ai)
      && pack.steps[6].engine === pack.steps[0].engine + 4
      && pack.charDuring.limit === pack.second.base && !pack.charDuring.has,
      pack.steps);
    ck("S7 存档/读档无残留：compactCharacter 只留 6 字段、模板手牌上限不被写坏、读档重建不含 bonus",
      pack.save.keys.length === 6 && !pack.save.hasBonus
      && pack.save.templateLimit === pack.second.base
      && (!pack.migrated || (!pack.migrated.hasBonus
        && pack.migrated.limit === pack.second.base)),
      pack);
    ck("S8 四个离战出口（retreat / backToTestConfig / continueVictory / returnHall）均清战斗、回大厅，角色模板与三口径上限恢复原值",
      exits.length === 4 && exits.every(x => x.before.bonus === 5 && x.before.limit === x.before.ui
        && !x.battle && x.view === "hall" && x.charLimit === pack.second.base
        && !x.charHas && x.uiChar === pack.second.base
        && x.engineChar === pack.second.base && x.aiChar === pack.second.base), exits);
    ck("S9 离战后再开一局：新战斗单位不继承 bonus、手牌上限恢复原值，UI/AI/引擎三口径一致",
      !pack.second.bonus && pack.second.engine === pack.second.base
      && pack.second.ui === pack.second.base && pack.second.ai === pack.second.base
      && pack.second.statsLimit === pack.second.base
      && !pack.D2.bonus && pack.D2.limit === pack.second.base, pack.second);
    const bad = errors.filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("S10 全程零 JS 错误", bad.length === 0, bad.slice(0, 5));
  } catch (e) {
    fail++; console.log("FATAL " + (e && e.stack || e));
  } finally {
    await br.close();
  }
  console.log(`\n723 消耗类技能归属 / 四次元背包离战恢复实机  ${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
