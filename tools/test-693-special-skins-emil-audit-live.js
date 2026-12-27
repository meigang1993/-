// 693 专项：① 全部特殊皮肤（specialIllustration）解锁链 + 图片真实解码；
// ② 埃米尔三技能边界复查（命运邪眼挂起态落盘 / 多状态牌续跑 / 爱抚致死与敏感 / 陷阱限次）。
// 真实 publish 浏览器，非静态断言。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 1800) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    // ─────────── A 全部特殊皮肤 ───────────
    const S = await p.evaluate(async () => {
      const W = window, st = W.state, skins = W.SkinSystem.skins;
      const specials = skins.filter(s => s.specialIllustration);
      const defaults = skins.filter(s => s.initial);
      const bad = [];
      specials.forEach(s => {
        if (s.id !== `${s.charId}_level_10_special`) bad.push(s.id + ":id");
        if (s.unlockLevel !== 10) bad.push(s.id + ":level");
        if (s.quality !== "special" || s.price !== 0 || s.name !== "特殊立绘") bad.push(s.id + ":meta");
        if (!defaults.some(d => d.charId === s.charId && d.id === `${s.charId}_default`)) bad.push(s.id + ":default");
      });
      const dupChars = specials.map(s => s.charId).filter((c, i, a) => a.indexOf(c) !== i);
      // 图片真实解码
      const decoded = await Promise.all(specials.map(s => new Promise(res => {
        const im = new Image();
        im.onload = () => res({ id: s.id, ok: true, w: im.naturalWidth, h: im.naturalHeight });
        im.onerror = () => res({ id: s.id, ok: false });
        im.src = s.art;
      })));
      // 解锁链：Lv.9 锁定 / Lv.10 自动入库 + 装备 + 正式立绘替换 / Lv.9 旧档清除
      const chain = specials.map(s => {
        const mk = lv => ({ chars: [{ id: s.charId, locked: false, level: lv, art: "BASE" }],
          ownedSkins: {}, equippedSkins: {}, testSkins: {}, battle: null });
        const low = mk(9), high = mk(10);
        W.SkinSystem.ensure(low);
        const lowOwned = W.SkinSystem.owned(low, s), lowEquip = W.SkinSystem.equip(low, s.id);
        low.ownedSkins[s.id] = true; low.equippedSkins[s.charId] = s.id;
        W.SkinSystem.ensure(low);
        const legacyCleared = !low.ownedSkins[s.id]
          && low.equippedSkins[s.charId] === `${s.charId}_default`;
        W.SkinSystem.ensure(high);
        const highOwned = W.SkinSystem.owned(high, s) && !!high.ownedSkins[s.id];
        const equip = W.SkinSystem.equip(high, s.id);
        const applied = W.SkinSystem.applyToChar(high, high.chars[0]).art;
        const trial = mk(0); trial.battle = { test: true };
        const trialOk = W.SkinSystem.testEquip(trial, s.charId, s.id)
          && W.SkinSystem.applyToChar(trial, trial.chars[0], true).art === s.art
          && !trial.ownedSkins[s.id] && trial.equippedSkins[s.charId] !== s.id;
        return { id: s.id, lowOwned, lowEquip, legacyCleared, highOwned, equip,
          appliedOk: applied === s.art, trialOk };
      });
      // 旧存档迁移授予（全库单一真相源）
      const migration = specials.map(s => {
        const save = { chars: [{ id: s.charId, locked: false, level: 10 }],
          resources: { relics: [] }, ownedSkins: {}, equippedSkins: {},
          testAllies: [s.charId], testEnemies: [0], testCards: [], testRelics: [],
          testEquipment: {}, testSkins: {}, testDifficulty: "normal",
          sortieStarting: false, testBattleStarting: false };
        let writes = 0;
        W.StoreMigrationNormalizers?.normalizeCollectionState?.(save, () => { writes += 1; });
        return { id: s.id, granted: !!save.ownedSkins[s.id], writes };
      });
      return { count: specials.length, bad, dupChars, decoded, chain, migration,
        qualitySpecial: skins.filter(s => s.quality === "special").length };
    });
    ck("S1 特殊皮肤注册表：28 条 specialIllustration 与 quality special 一一对应、字段/命名/默认皮肤配套全合规",
      S.count === 28 && S.qualitySpecial === 28 && S.bad.length === 0
      && S.dupChars.length === 0, { count: S.count, qualitySpecial: S.qualitySpecial, bad: S.bad, dup: S.dupChars });
    // 历史立绘有 1024 / 1280 两种规格；680/692 新批（dargalis/chelsea/emil）统一 1248。
    const NEW = ["dargalis_level_10_special", "chelsea_level_10_special", "emil_level_10_special"];
    ck("S2 28 张特殊立绘全部真实解码（正方形、无破图），新批 3 张为 1248×1248",
      S.decoded.length === 28 && S.decoded.every(d => d.ok && d.w === d.h && d.w >= 1024)
      && S.decoded.filter(d => NEW.includes(d.id)).every(d => d.w === 1248),
      S.decoded.filter(d => !d.ok || d.w !== d.h || d.w < 1024));
    ck("S3 28 条解锁链全绿：Lv.9 锁定/拒装/清旧档、Lv.10 自动入库/装备/换正式立绘、测试战斗试用不授予",
      S.chain.length === 28 && S.chain.every(c => !c.lowOwned && !c.lowEquip
        && c.legacyCleared && c.highOwned && c.equip && c.appliedOk && c.trialOk),
      S.chain.filter(c => c.lowOwned || c.lowEquip || !c.legacyCleared || !c.highOwned || !c.equip || !c.appliedOk || !c.trialOk));
    ck("S4 28 条旧存档迁移：Lv.10 旧档自动补授予且标记重写",
      S.migration.length === 28 && S.migration.every(m => m.granted && m.writes === 1),
      S.migration.filter(m => !m.granted || m.writes !== 1));
    // 真实大厅皮肤商店 DOM（抽样新接入的 emil）
    const D = await p.evaluate(() => {
      const s = window.state, c = s.chars.find(x => x.id === "emil");
      c.locked = false; c.level = 9; window.SkinSystem.ensure(s);
      s.hallModal = "skins"; s.skinFilterChar = "emil"; s.view = "hall";
      window.render();
      const preview = document.querySelector('.skin-preview[data-art-src*="emil-special"]');
      const card = preview?.parentElement;
      return { level: c.level, owned: window.SkinSystem.owned(s, window.SkinSystem.byId("emil_level_10_special")),
        hasCard: !!card, text: (card?.textContent || "").replace(/\s+/g, " ").slice(0, 160),
        btn: card?.querySelector("button")?.textContent || "" };
    });
    ck("S5 真实大厅皮肤商店：Lv.9 埃米尔特殊立绘卡片显示 Lv.10 解锁且未拥有",
      D.level === 9 && !D.owned && D.hasCard && /Lv\.10/.test(D.btn)
      && /Lv\.10 自动解锁/.test(D.text), D);

    // ─────────── B 埃米尔技能边界 ───────────
    const B = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "lokar"], enemies });
      const b = st.battle, E = b.allies.find(u => u.ref === "emil"), F = b.enemies;
      b.phase = 4; b.locked = false; b.animQueue = []; b.played = []; st.battleLog = [];
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic",
        uid: "z" + Math.random().toString(36).slice(2), ...x });
      const stun = id => ({ name: "眩晕", type: "status", statusKey: "stun", stun: true,
        suit: "", uid: id, void: true });
      const all = () => b.allies.concat(b.enemies);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false;
        b.fateEyePrompt = null; b.selectedCardIndex = null; b.selectedSkillCard = null;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.statuses = [];
          u.intent = 9; delete u.skipPlayPhase; delete u.usedEmilTentacleTrap;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || []; });
      };
      // B1 挂起态落盘：compactSaveData 必须清掉 fateEyePrompt（680 同类纪律）
      clear(); F[0].hand = [stun("st1")];
      F[0].pileStats.deck = [mk("黑判定", { suit: "♠" })]; F[0].deck = F[0].pileStats.deck;
      E.hand = [mk("红手牌", { suit: "♥" })];
      W.BattleStatusCards.judgement(st, F[0]);
      out.offer = { prompt: !!b.fateEyePrompt, locked: b.locked };
      const data = { chars: [], deck: [], shopCards: [], bounties: [], pendingBountyRewards: [],
        battle: JSON.parse(JSON.stringify(b)) };
      const hadPrompt = !!data.battle.fateEyePrompt;
      W.GameStoreCompact.compactSaveData(data);
      out.compact = { hadPrompt, left: !!data.battle.fateEyePrompt,
        inTransient: !!(W.GameStoreCompact && hadPrompt && !data.battle.fateEyePrompt) };
      out.recovery = { blocking: W.AppRuntimeRecovery.hasBlockingBattlePrompt(b),
        stable: W.BattleSaveCheckpointValidation.stable(st) };
      // B2 不发动后多张状态牌续跑判定
      clear(); F[0].hand = [stun("stA"), stun("stB")];
      F[0].pileStats.deck = [mk("黑判定1", { suit: "♠" }), mk("黑判定2", { suit: "♣" })];
      F[0].deck = F[0].pileStats.deck;
      E.hand = [mk("无关", { suit: "♣" })];
      W.BattleStatusCards.judgement(st, F[0]);
      const offered2 = !!b.fateEyePrompt;
      // 设计口径：每张状态牌判定前都询问一次改判；两次「不发动」后应全部结算。
      const skipped = W.EmilFateEye.pick(st, null);
      const offeredAgain = !!b.fateEyePrompt;
      const skipped2 = W.EmilFateEye.pick(st, null);
      out.multi = { offered2, skipped, offeredAgain, skipped2,
        prompt: !!b.fateEyePrompt, locked: b.locked,
        judgeLogs: st.battleLog.filter(x => /眩晕判定/.test(String(x))).length,
        leftStatus: F[0].hand.filter(c => c.type === "status").length,
        caress: st.battleLog.filter(x => /触手爱抚发作/.test(String(x))).length,
        judgements: b.animQueue.filter(e => e.type === "judgement").length };
      // B3 爱抚致死与敏感翻倍
      clear();
      E.stats.attack = 10; E.stats.magic = 10; E.tempAttack = 0; E.tempMagic = 0;
      E.pileStats.deck = [mk("摸A"), mk("摸B")]; E.deck = E.pileStats.deck;
      F[0].hp = 5; F[0].maxHp = 5000;
      const caressKill = W.EmilCaress.onStatusEffect(st, F[0], { name: "眩晕" }, true);
      out.kill = { ret: caressKill, hp: F[0].hp, hand: E.hand.length,
        log: st.battleLog.filter(x => /触手爱抚发作/.test(String(x))).join("").slice(0, 160),
        defeat: !!b.defeat, pendingDefeat: !!b.pendingDefeat };
      clear();
      E.stats.attack = 10; E.stats.magic = 10;
      E.pileStats.deck = [mk("摸C"), mk("摸D")]; E.deck = E.pileStats.deck;
      F[1].pakikiSensitive = 1;
      const hp0 = F[1].hp;
      W.EmilCaress.onStatusEffect(st, F[1], { name: "眩晕" }, true);
      out.sensitive = { loss: hp0 - F[1].hp, hand: E.hand.length };
      // B4 触手陷阱限次 + AI 判据
      clear(); b.activeUid = E.uid;
      E.hand = [mk("红1", { suit: "♥" })]; b.selectedCardIndex = 0;
      const trap = { name: "触手陷阱", type: "skill", emilTentacleTrap: true };
      const t1 = W.EmilTrap.handleSkillCard(st, E, F[0], trap, {});
      E.hand = [mk("红2", { suit: "♦" })]; b.selectedCardIndex = 0;
      const t2 = W.EmilTrap.handleSkillCard(st, E, F[1], trap, {});
      W.BattleTurnState.resetBeginTurn(E, b, 2);
      E.hand = [mk("红3", { suit: "♦" })]; b.selectedCardIndex = 0;
      const beforeReset = !!E.usedEmilTentacleTrap;
      const t3 = W.EmilTrap.handleSkillCard(st, E, F[2], trap, {});
      out.trap = { t1, t2, t3, beforeReset, used: !!E.usedEmilTentacleTrap,
        blocked: W.SkillOncePerTurn?.blocked?.(E, trap, b) };
      return out;
    });
    ck("S6 命运邪眼挂起态落盘：compactSaveData 清掉 fateEyePrompt（与 chelseaPhantomHand 同纪律）",
      B.offer.prompt && B.offer.locked && B.compact.hadPrompt
      && !B.compact.left && !B.recovery.stable, B);
    ck("S7 报错恢复认作可恢复提示、挂起中禁止检查点",
      B.recovery.blocking === true && B.recovery.stable === false, B.recovery);
    ck("S8 命运邪眼「不发动」后多张状态牌续跑：两张眩晕都判定结算、爱抚逐次触发、挂起与锁释放",
      B.multi.offered2 && B.multi.skipped && B.multi.offeredAgain && B.multi.skipped2
      && !B.multi.prompt && !B.multi.locked
      && B.multi.leftStatus === 0 && B.multi.caress === 2
      && B.multi.judgements === 2, B.multi);
    ck("S9 触手爱抚致死链：快乐复合伤害按攻+魔结算、摸 2 张、战报无异常",
      B.kill.ret && B.kill.hp === 0 && B.kill.hand === 2
      && /20点快乐属性复合伤害/.test(B.kill.log), B.kill);
    ck("S10 触手爱抚敏感翻倍：10+10 基础 → 40 点伤害且摸 2 张",
      B.sensitive.loss === 40 && B.sensitive.hand === 2, B.sensitive);
    ck("S11 触手陷阱：出牌阶段限一次、回合开始清零后可再发动",
      B.trap.t1 && !B.trap.t2 && !B.trap.beforeReset && B.trap.t3
      && B.trap.used && B.trap.blocked === true, B.trap);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S12 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n693 特殊皮肤全量解锁 / 埃米尔技能边界复查实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
