// 666【文武决斗】四次重做稿真实 publish 实机：全场最多手牌门槛 / 不弃牌 /
// 结算完毕后各摸一张 / 伤害重置连发 / 制作名单反馈QQ群 / 音效链回归。不是只读源码。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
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
    // ── 制作名单：独立页面走真实 DOM 点击链，避免污染回归战斗启动链 ──
    {
      const cp = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
      await cp.goto("file://" + path.join(ROOT, "publish", "index.html"));
      await cp.locator("[data-open-credits]").waitFor({ state: "visible" });
      await cp.locator("[data-open-credits]").click();
      const credits = await cp.locator(".credits-panel").innerText();
      check("C1 制作名单写入反馈QQ群：526582872",
        credits.includes("反馈QQ群：526582872") && credits.includes("制作名单"),
        credits.slice(0, 220));
      await cp.close();
    }

    await HELP.startRegressionBattle(page);
    const R = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle;
      const res = {};
      const chars = W.GameData?.characters || [];
      const c = chars.find(x => x.id === "ivandi");
      const skill = (c?.skills || []).find(s => s.name === "文武决斗");
      const skillCard = { ...(skill?.card || {}), _skill: true };
      const hand = suits => suits.map((suit, i) => ({ suit, name: "牌" + i, type: "slash" }));

      // ── A. 【手牌数是全场最多】真实判据矩阵（显式传 battle） ──
      const mkUnit = (uid, side, cards, hp = 50) => ({ uid, side, name: uid,
        ref: side === "ally" ? "ivandi" : "foe",
        hp, maxHp: 50, hand: cards, discard: [], stats: {},
        skills: [{ ...skill }] });
      const mkBattle = (me, others) => ({
        allies: [me, ...others.filter(u => u.side === "ally")],
        enemies: others.filter(u => u.side === "enemy"),
        activeUid: me.uid, phase: 4, locked: false,
      });
      const preview = (me, others, bb) =>
        W.IvandiCommon?.duelPreview?.(me, bb || mkBattle(me, others)) || null;
      const me = cards => mkUnit("iv1", "ally", cards);
      res.top = {
        // 我方 2 张，敌方 4 张 → 非全场最多
        notTop: preview(me(hand(["♥", "♠"])), [mkUnit("e1", "enemy", hand(["♠", "♣", "♦", "♥"]))]),
        // 并列最多同样计入（普雷希口径）
        tie: preview(me(hand(["♥", "♠"])), [mkUnit("e1", "enemy", hand(["♠", "♣"]))]),
        // 我方 3 张最多 + 红多
        red: preview(me(hand(["♥", "♦", "♠"])), [mkUnit("e1", "enemy", hand(["♠"]))]),
        // 我方 3 张最多 + 黑多
        black: preview(me(hand(["♠", "♣", "♦"])), [mkUnit("e1", "enemy", hand(["♥"]))]),
        // 最多但红黑相等
        equal: preview(me(hand(["♥", "♠"])), [mkUnit("e1", "enemy", [])]),
        // 空手
        empty: preview(me([]), [mkUnit("e1", "enemy", [])]),
        // 手牌更多的单位已阵亡 → 不计入 others
        deadTop: preview(me(hand(["♥", "♦"])),
          [mkUnit("e1", "enemy", hand(["♠", "♣", "♦", "♥"]), 0)]),
        // _pendingDraw 仍计入红黑与手牌数
        pending: (() => {
          const u = me([{ suit: "♥", name: "牌0", _pendingDraw: true },
            { suit: "♦", name: "牌1" }, { suit: "♠", name: "牌2" }]);
          return preview(u, [mkUnit("e1", "enemy", [{ suit: "♠", name: "敌牌", _pendingDraw: true }])]);
        })(),
        // 孤立单位不属于该 battle 时不与别人手牌串判
        alien: W.IvandiCommon?.duelPreview?.({ uid: "alien", hand: hand(["♥", "♦"]) },
          mkBattle(me(hand(["♠"])), [mkUnit("e1", "enemy", hand(["♠", "♣", "♦", "♥"]))])),
        // 无 battle 的 VM 夹具不置灰
        noBattle: W.IvandiCommon?.duelPreview?.({ hand: hand(["♥", "♦"]) }, null),
      };
      res.wantText = c?.skills?.[0]?.text || "";
      res.cardText = c?.skills?.[0]?.card?.text || "";
      res.evaluation = c?.evaluation || "";

      // ── B. 真实 publish useCard 链 ──
      const shapeAt = (arr, i, data) => {
        while (arr.length <= i) arr.push({});
        const u = arr[i];
        for (const k of Object.keys(u)) delete u[k];
        return Object.assign(u, data);
      };
      const mk = (uid, name, side, over) => Object.assign({ uid, name, side,
        hp: 100, maxHp: 100, block: 0, hand: [], discard: [], consumed: [],
        statuses: [], battleRelics: [], skills: [], deck: [],
        stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 } }, over || {});
      const KILL = () => ({ name: "杀（普攻）", type: "slash", suit: "♠" });
      const runDuel = (opt = {}) => {
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
        b.victoryScreen = false; b.defeat = false; b.testComplete = false;
        st.battleLog = []; st.log = [];
        const myHand = hand(opt.suits || ["♥", "♦", "♠"]);
        if (opt.mySlash) myHand.push({ ...KILL(), suit: undefined });
        const IV = shapeAt(b.allies ||= [], 0, mk("iv0", "伊万迪", "ally", {
          ref: "ivandi", skills: (c?.skills || []).map(x => ({ ...x })),
          hp: opt.myHp ?? 63, maxHp: 63, hand: myHand,
          deck: (opt.deck || []).slice(),
          stats: { attack: 4, magic: 4, speed: 4, handLimit: 3 } }));
        for (let i = 1; i < b.allies.length; i++)
          shapeAt(b.allies, i, mk("s" + i, "影子", "ally",
            { ref: "shadow", hp: opt.allyHand ? 50 : 0,
              maxHp: 50, hand: opt.allyHand || [] }));
        const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", {
          hp: opt.foeHp ?? 200, maxHp: 200, block: opt.block || 0,
          hand: opt.foeSlash ? [KILL()] : opt.foeHand || [],
          deck: (opt.foeDeck || opt.deck || []).slice() }));
        for (let i = 1; i < b.enemies.length; i++)
          shapeAt(b.enemies, i, mk("es" + i, "敌影", "enemy", { hp: 0, maxHp: 0 }));
        b.roundOrder = ["iv0", "e0"]; b.roundIndex = 0; b.activeUid = "iv0";
        const savedPut = W.BattleCards?.putMany;
        let putCalls = 0;
        if (W.BattleCards) W.BattleCards.putMany = (...a) => { putCalls += 1; return savedPut?.(...a); };
        const before = { hp: E.hp, myHp: IV.hp, hand: IV.hand.length,
          foeHand: E.hand.length, atk: IV.stats.attack, mag: IV.stats.magic };
        let played = null, err = "";
        try { played = W.BattleSystem?.useCard?.(st, IV, E, { ...skillCard }); }
        catch (e) { err = String(e.message || e); }
        const lockedAfter = b.locked;
        if (W.BattleCards) W.BattleCards.putMany = savedPut;
        const log = (st.battleLog || []).join(" | ");
        const first = { hp: E.hp, myHp: IV.hp, hand: IV.hand.length,
          foeHand: E.hand.length, atk: IV.stats.attack, mag: IV.stats.magic,
          used: !!IV.usedIvandiDuel, putCalls, lockedAfter,
          drawLog: /文武决斗结算完毕，双方各摸一张：/.test(log),
          noPreDrawLog: !/拼杀前各摸一张/.test(log),
          noDiscardLog: !/弃置所有手牌/.test(log),
          order: (() => {
            const a = log.indexOf("使用与我一战"), d = log.indexOf("文武决斗结算完毕");
            return a >= 0 && d >= 0 && a > d;
          })(),
          damageLog: /以文武决斗对敌A造成伤害，重置/.test(log),
          growth: /发动文武双全/.test(log) };
        let replay = null;
        if (opt.replay) {
          st.battleLog = [];
          let err2 = "";
          try { W.BattleSystem?.useCard?.(st, IV, E, { ...(skill?.card || {}), _skill: true }); }
          catch (e) { err2 = String(e.message || e); }
          replay = { err: err2, hp: E.hp, used: !!IV.usedIvandiDuel,
            hand: IV.hand.length, atk: IV.stats.attack,
            log: (st.battleLog || []).join(" | ").slice(0, 500) };
        }
        return { played, err, before, ...first, replay, log: log.slice(0, 1200) };
      };
      res.live = runDuel({ replay: true });
      res.clashWin = runDuel({ mySlash: true, foeSlash: true });
      res.clashLose = runDuel({ foeSlash: true, deck: [{ name: "杀（普攻）", type: "slash" }] });
      res.armor = runDuel({ block: 99 });
      res.notTop = runDuel({ allyHand: [KILL(), KILL(), KILL(), KILL()] });
      res.equal = runDuel({ suits: ["♥", "♠"], allyHand: [] });
      res.foeDies = runDuel({ foeHp: 1 });

      // ── C. 失败回滚：useCard 返回 false / battle.locked ──
      {
        const actor = mkUnit("iva", "ally", hand(["♥", "♦", "♠"]));
        const target = mkUnit("ene", "enemy", [], 60);
        const bb = { allies: [actor], enemies: [target], activeUid: "iva", phase: 4, locked: false };
        const s = { battle: bb, battleLog: [], log: [] };
        const savedUse = W.BattleSystem?.useCard;
        const draws = [];
        if (W.BattleSystem) W.BattleSystem.useCard = () => false;
        let ok = null;
        try { ok = W.IvandiSkills?.resolveDuel?.(s, actor, target, skillCard,
          (u, n) => { draws.push(u.uid); return []; }); } catch (e) { /* noop */ }
        if (W.BattleSystem) W.BattleSystem.useCard = savedUse;
        res.fail = { ok, draws, used: !!actor.usedIvandiDuel,
          hand: actor.hand.length, log: (s.battleLog || []).join(" | ") };
      }

      // ── D. 音效真实链回归 ──
      {
        const m = { media: [], osc: 0, buf: 0 };
        const op = Audio.prototype.play;
        Audio.prototype.play = function (...a) { m.media.push(this.src.split("/").pop()); return op.apply(this, a); };
        const AC = W.AudioContext || W.webkitAudioContext;
        const oc = AC.prototype.createOscillator, bc = AC.prototype.createBufferSource;
        AC.prototype.createOscillator = function (...a) { m.osc += 1; return oc.apply(this, a); };
        AC.prototype.createBufferSource = function (...a) { m.buf += 1; return bc.apply(this, a); };
        W.BattleFX?.unlockAudio?.();
        W.BattleFX?.beep?.();
        W.BattleFX?.floatSfx?.("damage");
        W.BattleDamageFX?.impact?.({ uid: "x", damageTypes: ["wind"], types: ["wind"] });
        await new Promise(r => setTimeout(r, 650));
        Audio.prototype.play = op;
        AC.prototype.createOscillator = oc; AC.prototype.createBufferSource = bc;
        res.audio = { ...m, sfxVolume: W.state?.settings?.sfxVolume,
          modules: ["BattleAudio", "BattleAudioSamples", "BattleDamageAudio"].every(k => !!W[k]) };
      }
      return res;
    });

    const T = R.top;
    check("A1 手牌非全场最多时无法发动并写明原因",
      !T.notTop.canActivate && T.notTop.reason === "手牌数不是全场最多，无法发动", T.notTop);
    check("A2 并列最多计入（普雷希口径）且红黑相等才拦下",
      T.tie.top && !T.tie.canActivate && T.tie.reason.includes("相等")
      && !T.tie.reason.includes("全场最多"), T.tie);
    check("A3 全场最多·红多→与我一战/attack", T.red.canActivate
      && T.red.virtualName === "与我一战" && T.red.statKey === "attack" && T.red.top, T.red);
    check("A4 全场最多·黑多→魔法对决/magic", T.black.canActivate
      && T.black.virtualName === "魔法对决" && T.black.statKey === "magic", T.black);
    check("A5 红黑相等 / 空手均无法发动", !T.equal.canActivate && !T.empty.canActivate
      && T.equal.reason.includes("相等") && T.empty.reason === "没有手牌",
      { equal: T.equal, empty: T.empty });
    check("A6 阵亡单位不计入全场最多比较", T.deadTop.canActivate && T.deadTop.top, T.deadTop);
    check("A7 _pendingDraw 计入红黑与手牌数", T.pending.canActivate
      && T.pending.red === 2 && T.pending.black === 1 && T.pending.top, T.pending);
    check("A8 跨 battle 孤立载荷不串判 / 无 battle 夹具不置灰",
      T.alien.canActivate && T.noBattle.canActivate, { alien: T.alien, noBattle: T.noBattle });
    check("A9 数据表三处文案按 666 稿：最多手牌 / 不弃牌 / 结算完毕后摸牌",
      R.wantText.includes("若你手牌数是全场最多") && R.wantText.includes("此虚拟牌结算完毕后")
      && !R.wantText.includes("弃置所有手牌")
      && R.cardText.includes("手牌数为全场最多") && R.cardText.includes("结算完毕后")
      && !R.cardText.includes("弃置")
      && R.evaluation.includes("不再弃置手牌") && !R.evaluation.includes("弃尽手牌"),
      { text: R.wantText.slice(0, 120), card: R.cardText.slice(0, 120) });

    const L = R.live;
    check("B1 真实链：不弃牌（手牌保留、弃牌堆零写入、无弃置战报）",
      L.hand === L.before.hand && L.putCalls === 0 && L.noDiscardLog, L);
    check("B2 真实链：摸牌在虚拟牌结算完毕之后，且不再有「拼杀前各摸」",
      L.drawLog && L.noPreDrawLog && L.order, L);
    check("B3 真实链：造成伤害→重置次数→同阶段连发→复利成长继续",
      L.hp < L.before.hp && !L.used && L.damageLog && L.growth
      && L.replay && L.replay.hp < L.hp && L.replay.atk > L.atk
      && !L.replay.err, { first: L, replay: L.replay });
    check("B4 真实链：正常出牌后 battle.locked 未被误判为失败回滚",
      !L.lockedAfter && L.log.includes("文武决斗结算完毕"), { lockedAfter: L.lockedAfter });
    check("B5 拼杀获胜（我方有杀）造成伤害仍重置次数", R.clashWin.hp < R.clashWin.before.hp
      && !R.clashWin.used && R.clashWin.damageLog, R.clashWin);
    check("B6 拼杀落败 / 护甲全额吸收：次数口径与旧口径一致",
      R.clashLose.atk >= R.clashLose.before.atk && R.armor.damageLog && !R.armor.used,
      { lose: R.clashLose, armor: R.armor });
    check("B7 手牌非全场最多的真实链：技能发动被拦、敌方零伤害",
      R.notTop.hp === R.notTop.before.hp && R.notTop.hand === R.notTop.before.hand
      && !R.notTop.drawLog, R.notTop);
    check("B8 红黑相等的真实链：技能发动被拦、敌方零伤害",
      R.equal.hp === R.equal.before.hp && !R.equal.drawLog, R.equal);
    check("B9 目标阵亡不给死者补摸", R.foeDies.hp === 0
      && R.foeDies.log.includes("已阵亡不摸牌"), R.foeDies);
    const F = R.fail;
    check("B10 结算失败回滚：不弃牌、不摸牌、不吞次数、写明取消",
      F.ok === false && F.draws.length === 0 && !F.used && F.hand === 3
      && F.log.includes("本次发动取消"), F);
    const A = R.audio;
    check("D1 音效链真实发声：采样播放 + 合成音 + wind 专属音",
      A.media.some(n => n === "hp-hit.mp3") && A.osc > 0 && A.buf > 0
      && A.modules && A.sfxVolume > 0, A);
    check("Z 全程零 JS 错误", HELP.relevantErrors(errors).length === 0,
      HELP.relevantErrors(errors).slice(0, 4));
    console.log(`\n666 文武决斗四次重做稿真实实机 通过 ${pass} / ${pass + fail}`);
    await browser.close();
    process.exit(fail ? 1 : 0);
  } catch (e) {
    console.error("FATAL", e);
    await browser.close();
    process.exit(1);
  }
})();
