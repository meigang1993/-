// 694 专项：① 盗贼灵巧 × 凯瑟琳【窃取】复验（含去重/非接收者/神影手联动）；
// ② 【命运邪眼】对「判定类状态牌 / 判定类技能 / 判定类饰品」的覆盖面实证。
// 真实 publish 浏览器，非静态断言；每条判定都确认事件真的产生，再看是否询问改判。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2200) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["chelsea", "catherine", "emil", "lokar"], enemies });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.played = []; b.reactionQueue = null;
      const C = b.allies.find(u => u.ref === "chelsea"), K = b.allies.find(u => u.ref === "catherine"),
        M = b.allies.find(u => u.ref === "emil"), L = b.allies.find(u => u.ref === "lokar"),
        F = b.enemies;
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "q" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.fateEyePrompt = null; b.chelseaPhantomHand = null; b.chelseaPhantomChoice = null;
        b.chelseaPhantomSlashUids = []; b.selectedCardIndex = null; b.selectedSkillCard = null;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = [];
          u.intent = 9; u.skipPlayPhase = false; u.noResponse = false;
          delete u.usedEmilTentacleTrap; delete u.usedBarrett; delete u.dargalisBackpackBonus;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      };
      const setDeck = (u, cards) => { if (u.pileStats) { u.pileStats.deck = cards; u.deck = cards; }
        else { u.deck = cards; } };
      const dex = () => (st.battleLog || []).map(String).filter(x => /的盗贼灵巧发动/.test(x)).length;
      const judgeEvents = () => b.animQueue.filter(e => e.type === "judgement");
      const eye = () => !!b.fateEyePrompt;

      // ───── A 灵巧 × 窃取 ─────
      clear(); const steal1 = mk("窃取牌1"); F[0].hand = [steal1];
      setDeck(C, [mk("灵巧摸1"), mk("灵巧摸2")]);
      out.stealToChelsea = { ret: W.CatherineSkills.resolveSteal(st, K, F[0],
        { receiverUid: C.uid }, steal1), dex: dex(), inHand: C.hand.includes(steal1),
        done: !!steal1._chelseaDexDone };
      clear(); const steal2 = mk("窃取牌2"); F[0].hand = [steal2];
      out.stealToOther = { ret: W.CatherineSkills.resolveSteal(st, K, F[0],
        { receiverUid: L.uid }, steal2), dex: dex(), inHand: L.hand.includes(steal2) };
      clear(); b.activeUid = C.uid;
      const phantom = mk("神影手牌"); F[0].hand = [phantom];
      b.chelseaPhantomHand = { unitUid: C.uid, picks: 0, victims: [], targetUid: null };
      W.ChelseaSkills.takeFrom(st, F[0].uid, { quiet: true });
      const afterPhantom = dex();
      // 同一张牌入堆剥去重标记后，再被窃取交回切尔西：灵巧可再触发
      W.BattleCards.put(b, C, phantom, "discard", { skipAnim: true });
      C.hand.push(phantom);
      F[0].hand = [];
      const back = mk("二次窃取牌"); F[0].hand = [back];
      W.CatherineSkills.resolveSteal(st, K, F[0], { receiverUid: C.uid }, back);
      out.linkage = { afterPhantom, dex: dex(), inHand: C.hand.includes(back) };

      // ───── B 命运邪眼 × 5 类判定状态牌 ─────
      const keys = ["stun", "seal", "paralysis", "confusion", "freeze"];
      out.status = keys.map(key => {
        clear(); setDeck(M, [mk("我方牌库", { suit: "♥" })]);
        const status = { ...W.BattleStatusCardRegistry.create(key), uid: "s" + key };
        F[0].hand = [status];
        setDeck(F[0], [mk("原判定", { suit: "♠" })]);
        M.hand = [mk("改判牌", { suit: "♥" })];
        W.BattleStatusCards.judgement(st, F[0]);
        const r = { key, offered: eye(), locked: b.locked,
          skill: b.fateEyePrompt?.skill, statusKey: b.fateEyePrompt?.statusKey,
          anim: judgeEvents().length };
        W.EmilFateEye.cancel(st);
        return r;
      });
      // 护符压制状态牌判定时不应询问改判
      clear();
      const status2 = { name: "眩晕", type: "status", statusKey: "stun", stun: true,
        suit: "", uid: "sAmulet", void: true };
      F[0].hand = [status2]; setDeck(F[0], [mk("原判定2", { suit: "♠" })]);
      M.hand = [mk("改判牌2", { suit: "♥" })];
      F[0].battleRelics = ["盖亚妮丝护符"];
      W.BattleStatusCards.judgement(st, F[0]);
      out.amulet = { offered: eye(), locked: b.locked };
      F[0].battleRelics = [];
      W.EmilFateEye.cancel(st);

      // ───── C 判定类技能 / 饰品（逐条确认判定产生，但命运邪眼不询问） ─────
      out.skills = [];
      // C1 复用 BattleStatusCardTriggers.drawJudge 的四条链：尸鬼术血刺 / 人鱼悲歌 / 梦 / 回归魔眼
      // 695 起调用点必带 resume（重跑整条链），与真实产品链同口径。
      ["尸鬼术血刺", "人鱼悲歌", "梦", "回归魔眼"].forEach(skill => {
        clear(); setDeck(M, [mk("我方牌库", { suit: "♥" })]); M.hand = [mk("改判牌", { suit: "♥" })];
        setDeck(F[0], [mk("判定牌", { suit: "♠" })]);
        const successOf = c => ["♥", "♦"].includes(c.suit);
        const resume = () => W.BattleStatusCardTriggers.drawJudge(st, F[0], skill, successOf, resume);
        W.BattleStatusCardTriggers.drawJudge(st, F[0], skill, successOf, resume);
        out.skills.push({ id: "通用判定源/" + skill, offered: eye(), locked: b.locked,
          anim: judgeEvents().length });
        W.EmilFateEye.cancel(st);
      });
      // C2 水下列车【鬼牌狂欢】（中性判定，饰品/技能双结果生效）
      clear(); setDeck(M, [mk("我方牌库", { suit: "♥" })]); M.hand = [mk("改判牌", { suit: "♥" })];
      F[0].ai = "raff_assassin"; setDeck(F[0], [mk("狂欢判定", { suit: "♠" })]);
      W.UnderwaterTrainSkills.prepare(st, F[0], () => {});
      out.skills.push({ id: "鬼牌狂欢", offered: eye(), locked: b.locked,
        anim: judgeEvents().length, mode: F[0].jokerMode });
      // C3 【吞食】（红桃即死判定）
      clear(); setDeck(M, [mk("我方牌库", { suit: "♥" })]); M.hand = [mk("改判牌", { suit: "♥" })];
      F[0].ai = "terror_slime"; setDeck(F[0], [mk("吞食判定", { suit: "♥" })]);
      L.hand = [{ name: "粘液", type: "status", statusKey: "slime", slime: true,
        suit: "", uid: "slime1", void: true }];
      W.UnderwaterTrainSkills.prepare(st, F[0], () => {});
      out.skills.push({ id: "吞食", offered: eye(), locked: b.locked,
        anim: judgeEvents().length });
      // C4 废墟精英【影舞步】连续判定
      clear(); setDeck(M, [mk("我方牌库", { suit: "♥" })]); M.hand = [mk("改判牌", { suit: "♥" })];
      F[0].ai = "ruins_shadow_dancer"; setDeck(F[0], [mk("影舞步判定", { suit: "♠" }),
        mk("影舞步判定2", { suit: "♥" })]);
      W.RuinsElitePrepareSkills.shadowDance(st, F[0]);
      out.skills.push({ id: "影舞步", offered: eye(), locked: b.locked,
        anim: judgeEvents().length });
      // C5 曼妮【巴特雷】记录花色判定（皮肤/武器专属）
      clear(); setDeck(M, [mk("我方牌库", { suit: "♥" })]); M.hand = [mk("改判牌", { suit: "♥" })];
      const manny = L; manny.usedBarrett = false; setDeck(manny, [mk("巴特雷判定", { suit: "♥" })]);
      W.MannySkills.barrett(st, manny);
      out.skills.push({ id: "巴特雷", offered: eye(), locked: b.locked,
        anim: judgeEvents().length, suit: manny.mannyBarrettSuit });
      // C6 饰品【剪刀刃】拼花（clash，不是判定牌生效）
      clear(); setDeck(M, [mk("我方牌库", { suit: "♥" })]); M.hand = [mk("改判牌", { suit: "♥" })];
      const clash = W.BattlePileStats.clash(L, F[0]);
      out.clash = { success: clash.success, a: clash.actorCard?.suit,
        t: clash.targetCard?.suit, offered: eye() };
      return out;
    });
    const { stealToChelsea, stealToOther, linkage, status, amulet, skills, clash } = O;
    ck("S1 灵巧 × 窃取：接收者是切尔西时摸 1 张并写 1 条发动日志",
      stealToChelsea.ret && stealToChelsea.dex === 1 && stealToChelsea.inHand
      && stealToChelsea.done, stealToChelsea);
    ck("S2 窃取交给其他角色完全不触发灵巧",
      stealToOther.ret && stealToOther.dex === 0 && stealToOther.inHand, stealToOther);
    ck("S3 与神影手联动：单张恰好 1 次，入堆剥去重标记后窃取可再触发 1 次",
      linkage.afterPhantom === 1 && linkage.dex === 2 && linkage.inHand, linkage);
    ck("S4 命运邪眼对 5 类判定状态牌全部触发（stun/seal/paralysis/confusion/freeze），原判定牌未生效",
      status.length === 5 && status.every(r => r.offered && r.locked
        && r.statusKey === r.key && r.anim === 0), status);
    ck("S5 盖亚妮丝护符压制状态牌判定：不应询问改判",
      !amulet.offered, amulet);
    ck("S6 判定类技能/饰品/觉醒技内含判定：8 条抽样全部触发改判挂起，原判定牌未生效（695 全量覆盖）",
      skills.length === 8 && skills.every(r => r.offered && r.locked && r.anim === 0),
      skills);
    ck("S7 饰品【剪刀刃】是拼花 clash（双方各亮 1 张），不属于「判定牌生效前」的单张改判范畴",
      !clash.offered && clash.a !== undefined, clash);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S8 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n694 灵巧×窃取 / 命运邪眼判定覆盖面实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
