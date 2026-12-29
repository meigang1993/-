// 714 诊断：命运邪眼改判/不发动 铁甲红怒/爆头一击/梦标记/鬼斩 等判定链时，
// 杀牌结算是否被 b.locked 提前吞掉（prepareSlash 内挂起 → 攻击流程 return）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 2600) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = [];
      const pool = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal");
      const mino = pool.find(e => e.ai === "minotaur") || pool[0];
      const chiyo = (W.GameData.enemies.machine_factory || []).find(e => e.id === "invader_chiyo");
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "gerlot", "lokar"],
        enemies: [ { ...mino }, { ...(chiyo || pool[1]), type: "elite" }, pool[2] ] });
      const b = st.battle;
      let sq = 0;
      const mk = (n, suit, x = {}) => ({ name: n, suit, type: "slash", power: 0,
        uid: "q" + (sq++) + "_" + Math.random().toString(36).slice(2), ...x });
      const all = () => (b.allies || []).concat(b.enemies || []);
      const M = b.allies.find(u => u.ref === "emil"), G = b.allies.find(u => u.ref === "gerlot");
      const L = b.allies.find(u => u.ref === "lokar"), E = b.enemies;
      const clear = (emilHand) => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.judgement = null; b.fateEyePrompt = null; b.phase = 4; b.turn = 141;
        b._fateEyePendingResumes = []; b._fateEyeReplacementUids = [];
        b.reactionQueue = null; delete b._chiyoJudgeCtx; delete b._fateEyeForced;
        delete b._fateEyePass; delete b._fateEyePhaseResume;
        delete b._fateEyePrepareResume; delete b._fateEyeTurnResume;
        b.chiyoChain = null; b.cardResumeQueue = [];
        all().forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.block = 0; u.playedSlashThisTurn = false;
          delete u.pakikiDream; delete u.usedDargalisCarry;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
        M.hand = emilHand || [];
      };
      const setDeck = (u, cards) => { u.pileStats.deck = cards; u.deck = cards;
        u.pileStats.discard = []; u.discard = u.pileStats.discard;
        u.pileStats.consumed = []; u.consumed = u.pileStats.consumed; };
      const dump = tag => ({ tag, prompt: !!b.fateEyePrompt, locked: b.locked,
        anims: (b.animQueue || []).reduce((o, e) => (o[e.type] = (o[e.type] || 0) + 1, o), {}),
        hp: all().map(u => u.hp), intent: all().map(u => u.intent),
        hands: all().map(u => (u.hand || []).map(c => c.name + c.suit)),
        played: (b.played || []).length,
        logs: (st.battleLog || []).map(String).slice(-14) });
      const flags = card => ({ ignoreResponse: !!card.ignoreResponse,
        _chiyoExtra: card._chiyoExtra || 0, headshotMultiplier: card.headshotMultiplier || 0,
        _minotaurPreventUids: (card._minotaurPreventUids || []).slice(),
        _countAsPlayed: !!card._countAsPlayed });
      const drive = (mode, max = 14) => { let n = 0;
        while (b.fateEyePrompt && n++ < max) W.EmilFateEye.pick(st, mode === "改判" ? 0 : null);
        return n; };
      const playAnims = async () => {
        const events = [];
        for (let i = 0; i < 40 && b.animQueue.length; i++) {
          const e = b.animQueue.shift();
          events.push(e.type);
          if (e.type === "judgement") {
            if (e.discardTo && e.card && !e.discardTo.includes(e.card)
              && !W.EmilFateEyeIntercept?.isReplacement?.(st, e.card)) e.discardTo.push(e.card);
            e.commit?.();
          } else if (e.type === "float" && e.onSettled) e.onSettled();
          await W.render?.();
        }
        return events;
      };
      const CASE = async (id, mode, setup, emilHand) => {
        clear(emilHand);
        const { actor, target, card, decks } = setup();
        Object.entries(decks || {}).forEach(([uid, cards]) => {
          const u = all().find(x => x.uid === uid); if (u) setDeck(u, cards);
        });
        W.BattleSystem.useCard(st, actor, target, card);
        const hang = dump("hang");
        const picks = drive(mode);
        const after = dump("after");
        const events = await playAnims();
        const anim = dump("anim");
        out.push({ id, mode, picks, hang, after, anim, events,
          flags: flags(card), actor: actor.name, target: target.name,
          actorUid: actor.uid, targetUid: target.uid });
      };
      // ── A 铁甲红怒·红怒（actor 敌方 minotaur 出杀）──
      const rage = (mode, emilHand) => CASE("铁甲红怒·红怒/" + mode, mode, () => {
        const A = E[0], T = L;
        A.ai = "minotaur";
        const card = mk("杀", "♥"); A.hand = [card];
        return { actor: A, target: T, card,
          decks: { [A.uid]: [mk("红怒判红", "♥"), mk("红怒判黑", "♠")],
            [M.uid]: [mk("我方牌库", "♥")] } };
      }, emilHand);
      await rage("改判", [mk("改判红", "♥"), mk("备用", "♣")]);
      await rage("不发动", [mk("改判红", "♥")]);
      await rage("无邪眼", []);
      // ── B 铁甲红怒·铁甲（target 敌方 minotaur，我方出杀）──
      const armor = (mode, emilHand) => CASE("铁甲红怒·铁甲/" + mode, mode, () => {
        const A = L, T = E[0]; T.ai = "minotaur";
        const card = mk("杀", "♠"); A.hand = [card];
        return { actor: A, target: T, card,
          decks: { [T.uid]: [mk("铁甲判黑", "♠"), mk("铁甲判红", "♥")],
            [M.uid]: [mk("我方牌库", "♥")] } };
      }, emilHand);
      await armor("改判", [mk("改判红", "♥"), mk("备用", "♣")]);
      await armor("不发动", [mk("改判红", "♥")]);
      await armor("无邪眼", []);
      // ── C 鬼斩（敌方 invader_chiyo 出杀）──
      const ghost = (mode, emilHand) => CASE("红缨连鬼斩/" + mode, mode, () => {
        const A = E[1], T = L;
        const card = mk("杀", "♥"); A.hand = [card];
        return { actor: A, target: T, card,
          decks: { [A.uid]: [mk("鬼斩黑止", "♠"), mk("鬼斩红2", "♦"), mk("鬼斩红1", "♥")],
            [M.uid]: [mk("我方牌库", "♥")] } };
      }, emilHand);
      await ghost("改判", Array.from({ length: 6 }, (_, i) => mk("改判红" + i, "♥")));
      await ghost("不发动", [mk("改判红", "♥")]);
      await ghost("无邪眼", []);
      // ── D 爆头一击（我方 gerlot 出杀）──
      const head = (mode, emilHand) => CASE("爆头一击/" + mode, mode, () => {
        const A = G, T = E[2];
        const card = mk("杀", "♠"); A.hand = [card];
        return { actor: A, target: T, card,
          decks: { [A.uid]: [mk("爆头判红", "♥"), mk("爆头判黑", "♠")],
            [M.uid]: [mk("我方牌库", "♥")] } };
      }, emilHand);
      await head("改判", [mk("改判黑", "♠"), mk("备用", "♣")]);
      await head("不发动", [mk("改判黑", "♠")]);
      await head("无邪眼", []);
      // ── E 梦标记（我方带梦标记者准备阶段判定，看后续 directDamage 与回合链）──
      const dream = (mode, emilHand) => CASE("梦标记/" + mode, mode, () => {
        const A = L, T = E[2];
        A.pakikiDream = { sourceUid: E[2].uid, sourceName: E[2].name };
        const card = mk("杀", "♥"); A.hand = [card];
        return { actor: A, target: T, card,
          decks: { [A.uid]: [mk("梦判红", "♥"), mk("梦判黑", "♠")],
            [M.uid]: [mk("我方牌库", "♥")] } };
      }, emilHand);
      await dream("改判", [mk("改判黑", "♠")]);
      await dream("不发动", [mk("改判黑", "♠")]);
      await dream("无邪眼", []);
      return out;
    });
    // ── 断言 ──
    const by = id => O.find(c => c.id === id);
    const hpOf = (c, i) => c.anim.hp[i];
    const dmg = (c, i) => 5000 - hpOf(c, i);
    ck("S1 铁甲红怒·红怒：改判 / 不发动后本次【杀】伤害与无邪眼一致（20），挂起期零偷偷结算",
      ["改判", "不发动"].every(m => dmg(by("铁甲红怒·红怒/" + m), 2) === 20)
      && dmg(by("铁甲红怒·红怒/无邪眼"), 2) === 20
      && ["改判", "不发动"].every(m => by("铁甲红怒·红怒/" + m).hang.anims.float == null),
      O.filter(c => c.id.startsWith("铁甲红怒·红怒")).map(c => ({ id: c.id, dmg: dmg(c, 2), hang: c.hang.anims })));
    ck("S2 铁甲红怒·铁甲：改判 / 不发动后本次【杀】伤害与无邪眼一致（12），铁甲防伤标记按判定结果生效",
      ["改判", "不发动"].every(m => dmg(by("铁甲红怒·铁甲/" + m), 3) === 12)
      && dmg(by("铁甲红怒·铁甲/无邪眼"), 3) === 12,
      O.filter(c => c.id.startsWith("铁甲红怒·铁甲")).map(c => ({ id: c.id, dmg: dmg(c, 3) })));
    ck("S3 红缨连鬼斩：不发动时原杀+2 虚拟杀共 60 伤害与无邪眼一致；改判后连击按改判红数增加、段数与伤害严格对应、无残留",
      dmg(by("红缨连鬼斩/不发动"), 2) === 60
      && dmg(by("红缨连鬼斩/无邪眼"), 2) === 60
      && dmg(by("红缨连鬼斩/改判"), 2) > 60
      && dmg(by("红缨连鬼斩/改判"), 2) % 20 === 0
      && by("红缨连鬼斩/改判").after.anims.virtualPlay === dmg(by("红缨连鬼斩/改判"), 2) / 20
      && by("红缨连鬼斩/改判").after.anims.float === by("红缨连鬼斩/改判").after.anims.virtualPlay
      && by("红缨连鬼斩/改判").flags._chiyoExtra === 0,
      O.filter(c => c.id.startsWith("红缨连鬼斩")).map(c => ({ id: c.id, dmg: dmg(c, 2),
        vp: c.after.anims.virtualPlay, extra: c.flags._chiyoExtra })));
    ck("S4 爆头一击：改判/不发动的伤害与无邪眼一致（22，含翻倍），判定事件与 commit resume 链不丢",
      ["改判", "不发动", "无邪眼"].every(m => dmg(by("爆头一击/" + m), 5) === 22),
      O.filter(c => c.id.startsWith("爆头一击")).map(c => ({ id: c.id, dmg: dmg(c, 5),
        logs: c.after.logs.filter(x => /爆头/.test(x)) })));
    ck("S5 梦标记组合场景：带梦标记者出杀，改判/不发动/无邪眼伤害一致（12），不因梦标记无效化",
      ["改判", "不发动", "无邪眼"].every(m => dmg(by("梦标记/" + m), 5) === 12),
      O.filter(c => c.id.startsWith("梦标记")).map(c => ({ id: c.id, dmg: dmg(c, 5) })));
    ck("S6 所有挂起场景：改判/不发动都逐张弹窗、收口后无挂起/锁/闭包残留",
      O.filter(c => !c.id.endsWith("无邪眼") && c.picks > 0).every(c =>
        c.hang.prompt && c.hang.locked && c.picks >= 1
        && !c.after.prompt && !c.anim.prompt
        // 爆头一击由判定动画 commit 解锁（329 既有纪律），after 仍 locked 属正常。
        && (c.anim.locked === false)),
      O.filter(c => !c.id.endsWith("无邪眼") && c.picks > 0).map(c => ({ id: c.id,
        hang: [c.hang.prompt, c.hang.locked], picks: c.picks,
        after: [c.after.prompt, c.after.locked] })));
    ck("S7 全程零 JS 错误", errors.filter(e =>
      !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      errors.slice(0, 5));
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 1200)); fail += 1; }
  finally { await br.close(); }
  console.log(`\n714 命运邪眼 × 杀牌前置判定（铁甲/鬼斩/爆头/梦）杀牌无效 BUG 实机  ${pass} 通过 / ${fail} 失败`);
  process.exitCode = fail ? 1 : 0;
})();
