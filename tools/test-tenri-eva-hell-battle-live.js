// 343 夏娃重刃【英雄级（hell）】真实战斗链路检查。
// 真实 publish bundle 装配 → 真实 BattleSetup.create 起 hell BOSS 战 → 真实 BattleAI
// 决策 → 真实 useCard 结算 → 300% 数值流入伤害 / 两件掉落饰品 / 三技能端到端。
// 另在英雄级真实 battle 上验证 343 修复：额外目标按自身状态重算按目标判定的饰品修正。
//
// 夹具说明：publish/index.html 里 window.state 是只读 getter，不能整体替换；
// 一律用应用自己的 state 对象就地改字段（320 帕琦琦英雄级同口径）。
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.goto("file://" + path.join(ROOT, "publish/index.html"),
    { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData,
    null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
    window.GameBundles.load("dungeon"),
  ]));
  await page.waitForFunction(() => !!window.BattleSetup && !!window.BattleSystem
    && !!window.BattleAI && !!window.TenriEvaSkills && !!window.RelicSystem
    && !!window.DungeonEnemyGroups && !!window.UICommon && !!window.SkillOncePerTurn,
  null, { timeout: 30000 });

  const r = await page.evaluate(async () => {
    const W = window, out = {}, innerErrors = [];
    // ---------------- 夹具 ----------------
    const state = W.state;
    const roster = W.GameData.characters || [];
    state.chars = roster.map(c => ({ ...c }));
    const allyIds = roster.slice(0, 2).map(c => c.id);
    state.party = allyIds.slice();
    const SUITS = ["♠", "♥", "♣", "♦"];
    state.deck = Array.from({ length: 96 }, (_, i) =>
      ({ name: "牌" + i, suit: SUITS[i % 4],
        type: i % 3 === 0 ? "slash" : "tactic", text: "" }));
    state.explore = null; state.view = "hall";
    state.log = []; state.battleLog = [];
    state.resources = { relics: [] };
    state.equipment = {}; state.testEquipment = {};
    state.testRelics = []; state.testCards = [];
    state.testBattleStarting = false; state.hallModal = null;
    state.settings = state.settings || {};
    state.settings.manualResponse = false;
    delete state.battle;
    W.GameAssets = Object.assign({}, W.GameAssets,
      { preloadBattle: () => Promise.resolve([]) });
    W.BattleEffects = Object.assign({}, W.BattleEffects, {
      whenIdle: () => Promise.resolve(true),
      play: async (s, commit) => {
        try { return commit?.(); }
        catch (e) { innerErrors.push(String(e)); return false; }
      },
      recover: () => {},
    });
    W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
    W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
    W.GameBGM = Object.assign({}, W.GameBGM, {
      unlock: () => {}, update: () => {}, playCurrent: () => {},
    });

    // ---------------- A 真实英雄级 BOSS 战构造 ----------------
    const run = { missionId: "tenri_institute", difficultyId: "hell" };
    const group = W.DungeonEnemyGroups.fromIds(run, "boss", ["tenri_eva"], state);
    const poolSamples = [];
    for (let i = 0; i < 40; i++) {
      const g = W.DungeonEnemyGroups.enemiesFor(run, "boss", state);
      poolSamples.push((g || []).map(e => e.id));
    }
    const hell = W.GameData.difficulties.hell;
    let createErr = null, res = null;
    try {
      res = await W.BattleSetup().create(state, "tenri_institute", null,
        { enemies: group, test: true, allyIds, isCurrent: () => true });
    } catch (e) { createErr = String(e.message || e); }
    const b = state.battle;
    const eva = (b?.enemies || []).find(u =>
      u.id === "tenri_eva" || u.ref === "tenri_eva" || u.ai === "tenri_eva");
    // 保证两名存活我方：螳螂刀的额外目标在 BOSS 战里就是我方队友。
    if (b && b.allies.length < 2) {
      const base = b.allies[0];
      b.allies.push({ ...base, uid: "ally2", name: "队友2", hp: base.maxHp,
        maxHp: base.maxHp, hand: [], statuses: [], battleRelics: [] });
    }
    // 英雄级杀牌/千影杀单段 150~300，我方角色原始 maxHp 只有百余点会被
    // clamp 成「实际扣血」，看不出真实伤害口径；统一抬到 3000 只改夹具血量。
    (b?.allies || []).forEach(a => {
      a.maxHp = 3000; a.hp = 3000;
      a.stats = { ...(a.stats || {}), maxHp: 3000 };
    });
    out.A = {
      createErr, resOk: !!res && !!b,
      hell: { name: hell?.name, attrText: hell?.attrText,
        enemyRelics: hell?.enemyRelics, boss: hell?.enemy?.boss },
      groupIds: (group || []).map(e => e.id),
      poolAlwaysLegal: poolSamples.every(ids =>
        (ids.length === 1 && ids[0] === "tenri_eva")
        || (ids.length === 3 && ids[0] === "tenri_ghoul"
          && ids[1] === "tenri_merged_ghouls" && ids[2] === "tenri_ghoul")),
      poolSamples: poolSamples.length,
      enemies: b?.enemies?.length, allies: b?.allies?.length,
      eva: eva && { id: eva.id, ref: eva.ref, type: eva.type, ai: eva.ai,
        hp: eva.hp, maxHp: eva.maxHp,
        stats: { attack: eva.stats?.attack, magic: eva.stats?.magic,
          speed: eva.stats?.speed, bloodlust: eva.stats?.bloodlust,
          handLimit: eva.stats?.handLimit },
        skills: (eva.skills || []).map(s => s.name),
        battleRelics: (eva.battleRelics || []).slice() },
      hasEquipped: eva && {
        mantis: W.RelicSystem.hasEquipped(state, eva, "迅捷螳螂刀"),
        masterwork: W.RelicSystem.hasEquipped(state, eva, "魔王名器"),
      },
      skillbar: eva ? (W.UICommon.skillsOf(eva) || []).map(s => s.name) : [],
      bgm: b?.battleBgm || b?.missionBgm || null,
    };

    // ---------------- B 真实 AI 决策 + 真实 useCard（英雄级数值 / 螳螂刀） ----------------
    const kill = () => ({ name: "杀（普攻）", type: "slash", suit: "♠",
      scale: "attack" });
    if (eva && b) {
      b.turn = 1; b.phase = 4; b.activeUid = eva.uid; b.locked = false;
      b.roundNo = 1; b.roundIndex = 0;
      (b.allies || []).forEach(a => { a.hp = a.maxHp; a.block = 0; a.hand = [];
        a.noResponse = false; a.statuses = []; a.battleRelics = []; });
      eva.hp = eva.maxHp; eva.intent = 2; eva.hand = [kill()];
      eva.evaSlashThisTurn = 0;
      state.log = [];
      const hp0 = b.allies.map(a => a.hp);
      let aiMove = null, aiErr = null, useErr = null, used = null;
      try { aiMove = W.BattleAI.choose(b, eva, W.BattleSystem.canPlay); }
      catch (e) { aiErr = String(e.message || e); }
      try {
        used = W.BattleSystem.useCard(state, eva,
          aiMove?.target || b.allies[0], aiMove?.card || eva.hand[0]);
      } catch (e) { useErr = String(e.message || e); }
      out.B = {
        aiErr, useErr, used,
        move: aiMove && { name: aiMove.card?.name,
          isKill: !!aiMove.card && W.CardUtils.isKillCard(aiMove.card),
          target: aiMove.target?.uid },
        loss: b.allies.map((a, i) => hp0[i] - a.hp),
        chained: (state.log || []).filter(t => /迅捷螳螂刀触发/.test(String(t))).length,
        tearLogs: (state.log || []).filter(t => /撕裂伤口/.test(String(t))).length,
        intentLeft: eva.intent,
        slashCount: eva.evaSlashThisTurn,
        logs: (state.log || []).map(String).slice(0, 9),
      };
    }

    // ---------------- C 三技能端到端（英雄级 150 攻 / 300% 数值） ----------------
    if (eva && b) {
      W.BattleEffects?.recover?.(state);
      b.locked = false; b.phase = 4;
      (b.allies || []).forEach(a => { a.hp = a.maxHp; a.block = 0;
        a.hand = []; a.noResponse = false; a.statuses = []; });
      // 千影杀：2 张杀 → 全体各 2×150，技能载荷不被撕裂伤口翻倍（341 口径）。
      eva.evaSlashThisTurn = 2;
      b.roundOrder = [eva.uid, ...b.allies.map(a => a.uid)];
      b.roundIndex = 0; b.roundNo = 2;
      state.log = [];
      const hp1 = b.allies.map(a => a.hp);
      let endErr = null;
      try {
        W.TenriEvaSkills.endTurn(state, eva,
          { damage: W.BattleSystem.damage, draw: W.BattleSystem.draw });
      } catch (e) { endErr = String(e.message || e); }
      out.C = {
        endErr,
        shadowLoss: b.allies.map((a, i) => hp1[i] - a.hp),
        tearOnShadow: (state.log || []).some(t => /撕裂伤口/.test(String(t))),
        extraTurnInserted: b.roundOrder.length > 1 + b.allies.length,
        extraTurnUid: b.tenriEvaExtraTurnUid || null,
        shadowLogs: (state.log || []).filter(t => /千影杀|额外回合|斯安威斯坦/.test(String(t))).slice(0, 5),
      };
      // 魔王名器：真实技能卡 useCard，弃消耗牌 / 摸牌 / 淫气重置 / 限一次。
      W.BattleEffects?.recover?.(state);
      b.locked = false; b.phase = 4; b.turn = 3;
      eva.hand = [{ name: "愈魔瓶", type: "consume", suit: "♣" }];
      eva.deck = [kill(), kill(), kill(), kill()];
      eva.intent = 0; delete eva.usedEvaMasterworkTurn;
      state.log = [];
      const mw = () => ({ name: "魔王名器", type: "skill", _skill: true,
        evaMasterwork: true, targetless: true });
      let mwErr = null, mw1 = null, mw2 = null;
      try { mw1 = W.BattleSystem.useCard(state, eva, eva, mw()); }
      catch (e) { mwErr = String(e.message || e); }
      const mwLog1 = (state.log || []).filter(t => /魔王名器/.test(String(t))).slice(0, 3);
      state.log = [];
      try { mw2 = W.BattleSystem.useCard(state, eva, eva, mw()); }
      catch (e) { mwErr = (mwErr || "") + " | " + String(e.message || e); }
      out.C.masterwork = { mwErr, mw1, mw2, mwLog1,
        intent: eva.intent, used: eva.usedEvaMasterworkTurn ?? null,
        hand: eva.hand.map(c => c.name),
        secondLog: (state.log || []).filter(t => /魔王名器/.test(String(t))).slice(0, 3) };
    }

    // ---------------- D 343：英雄级真实 battle 上验证「额外目标自己重算」 ----------------
    if (eva && b) {
      const dCase = (woundedUid) => {
        W.BattleEffects?.recover?.(state);
        b.locked = false; b.phase = 4; b.turn = 9;
        eva.hp = eva.maxHp; eva.intent = 2;
        // 去掉撕裂伤口，隔离出「按目标判定」的名刀鬼切（第三件注入，玩家侧不可达，
        // 仅作英雄级健壮性）；两件夏娃饰品保持挂载。
        eva.skills = (eva.skills || []).filter(s => s.name !== "撕裂伤口");
        eva.battleRelics = ["迅捷螳螂刀", "魔王名器", "名刀鬼切"];
        (b.allies || []).forEach(a => {
          a.hp = a.uid === woundedUid ? Math.floor(a.maxHp * 0.2) : a.maxHp;
          a.block = 0; a.hand = []; a.noResponse = false; a.statuses = [];
          a.battleRelics = [];
        });
        eva.hand = [kill()];
        state.log = [];
        const before = b.allies.map(a => a.hp);
        const main = b.allies.find(a => a.uid === woundedUid)
          || b.allies[0];
        let err = null;
        try { W.BattleSystem.useCard(state, eva, main, eva.hand[0]); }
        catch (e) { err = String(e.message || e); }
        return { err, woundedUid,
          loss: b.allies.map((a, i) => before[i] - a.hp),
          logs: (state.log || []).filter(t =>
            /名刀鬼切|螳螂刀/.test(String(t))).slice(0, 5) };
      };
      const main = dCase(b.allies[0].uid);      // 主目标残血、额外满血
      const extra = dCase(b.allies[1].uid);     // 主满血、额外目标残血
      out.D = { main, extra };
    }

    // ---------------- E 零异常 ----------------
    out.E = { innerErrors, pageErrors: 0 };
    return out;
  });

  const results = [];
  const check = (name, ok, detail = "") =>
    results.push({ name, ok: !!ok, detail });

  const A = r.A || {}, B = r.B || {}, C = r.C || {}, D = r.D || {};
  check("01 真实 hell BOSS 战构造成功、fromIds 固定单人 tenri_eva、40 次池抽样只出两种合法组合",
    A.resOk && !A.createErr && A.enemies === 1 && A.poolAlwaysLegal
    && A.poolSamples === 40 && JSON.stringify(A.groupIds) === JSON.stringify(["tenri_eva"]),
    { createErr: A.createErr, enemies: A.enemies, groupIds: A.groupIds,
      poolAlwaysLegal: A.poolAlwaysLegal });
  check("02 英雄级 300% 数值真正落到 BOSS：2400 血 / 150 攻 / 114 魔 / 156 速",
    A.eva && A.eva.hp === 2400 && A.eva.maxHp === 2400
    && A.eva.stats.attack === 150 && A.eva.stats.magic === 114
    && A.eva.stats.speed === 156 && A.hell?.boss?.hp === 300
    && /300%/.test(A.hell?.attrText || ""), A.eva && { hp: A.eva.hp,
      stats: A.eva.stats, hell: A.hell });
  check("03 三技能齐备、两件掉落饰品自动挂载、技能栏含魔王名器、专属 BGM",
    A.eva && ["撕裂伤口", "斯安威斯坦", "魔王千影杀"]
      .every(n => A.eva.skills.includes(n))
    && A.hasEquipped?.mantis && A.hasEquipped?.masterwork
    && (A.skillbar || []).some(n => /魔王名器/.test(n))
    && !!A.bgm && A.hell?.enemyRelics === true,
    { skills: A.eva?.skills, relics: A.eva?.battleRelics,
      hasEquipped: A.hasEquipped, skillbar: A.skillbar, bgm: A.bgm });
  check("04 真实 BattleAI 选出实体杀牌、真实 useCard 结算、淫气扣 1、千影杀计 1",
    B.used !== false && !B.aiErr && !B.useErr && B.move?.isKill
    && B.intentLeft === 1 && B.slashCount === 1,
    { used: B.used, aiErr: B.aiErr, useErr: B.useErr, move: B.move,
      intentLeft: B.intentLeft, slashCount: B.slashCount });
  check("05 英雄级数值流入伤害：夏娃实体杀主/额外各 150，螳螂刀只写一条触发战报",
    JSON.stringify(B.loss) === JSON.stringify([150, 150])
    && B.chained === 1 && B.tearLogs === 0,
    { loss: B.loss, chained: B.chained, tearLogs: B.tearLogs, logs: B.logs });
  check("06 魔王千影杀 2 段 × 150 攻 = 全体各 300，技能载荷不被撕裂伤口翻倍",
    !C.endErr && C.shadowLoss?.every(v => v === 300)
    && C.tearOnShadow === false,
    { endErr: C.endErr, shadowLoss: C.shadowLoss,
      tearOnShadow: C.tearOnShadow, shadowLogs: C.shadowLogs });
  check("07 斯安威斯坦结束阶段插入 1 个额外回合并登记 tenriEvaExtraTurnUid",
    C.extraTurnInserted === true && !!C.extraTurnUid
    && (C.shadowLogs || []).some(t => /额外回合|斯安威斯坦/.test(t)),
    { extraTurnInserted: C.extraTurnInserted, extraTurnUid: C.extraTurnUid,
      shadowLogs: C.shadowLogs });
  check("08 魔王名器真实技能卡：弃消耗牌摸牌、淫气回上限、同一回合二次发动被拦",
    !C.masterwork?.mwErr && C.masterwork?.mw1 !== false
    && C.masterwork?.intent === 2
    && (C.masterwork?.mwLog1 || []).some(t => /发动魔王名器/.test(t))
    && C.masterwork?.used !== null
    && C.masterwork?.mw2 === false,
    C.masterwork);
  check("09 343 英雄级：主目标残血翻倍不串给满血额外目标（300 / 150）",
    !D.main?.err && D.main?.loss?.[0] === 300 && D.main?.loss?.[1] === 150,
    D.main);
  check("10 343 英雄级：额外目标自身残血吃自己的翻倍（150 / 300）",
    !D.extra?.err && D.extra?.loss?.[0] === 150 && D.extra?.loss?.[1] === 300,
    D.extra);
  check("11 全程零 JS 错误", errors.length === 0
    && (r.E?.innerErrors || []).length === 0,
    { page: errors.slice(0, 3), inner: r.E?.innerErrors });

  await browser.close();
  const failed = results.filter(x => !x.ok);
  console.log(`343 夏娃重刃 英雄级真实战斗  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name} — ${JSON.stringify(x.detail).slice(0, 500)}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
