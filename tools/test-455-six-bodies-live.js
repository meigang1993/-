// 455【六体女尸】实际效果专项：所有伤害类型致死 / 恢复所有生命值 / 标记为 0 真死。
// 真实 publish + 真实浏览器 + 真实伤害链与死亡结算，不是只读源码、不是 mock 判定。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

// D1：全库 BattleHpValue.applyDamage 调用点必须同行/紧邻接免死统一入口。
// 例外：hp-value.js 自身定义、damage-utils 的 directDamage 由 lifecycle 统一接。
const srcFiles = fs.readdirSync(path.join(ROOT, "src/original"))
  .filter(f => f.endsWith(".js")).map(f => path.join(ROOT, "src/original", f));
const applySites = [];
for (const f of srcFiles) {
  const lines = fs.readFileSync(f, "utf8").split("\n");
  lines.forEach((l, i) => {
    if (!l.includes("BattleHpValue.applyDamage(") || l.includes("const applyDamage")) return;
    if (f.endsWith("hp-value.js")) return;
    applySites.push({ file: path.basename(f), line: i + 1,
      guarded: l.includes("SakuraRisaSkills?.preventDeath")
        || (lines[i + 1] || "").includes("SakuraRisaSkills?.preventDeath")
        || f.endsWith("battle-damage-utils.js") });
  });
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const R = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const FG = (W.GameData?.characters || []).find(x => x.id === "fused_girl");
      const SKILLS = (FG?.skills || []).map(x => ({ ...x }));
      const logText = () => (st.battleLog || []).join(" | ");
      const clear = () => {
        ["awaitingFusedGirlSwoopUid", "fusedGirlSwoopPromptedUid",
          "fusedGirlSwoopActivatedUid", "ghoulSwarmResume", "_deferSharePrompts"]
          .forEach(k => delete b[k]);
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
        b.victoryScreen = false; b.defeat = false; b.testComplete = false;
        b.failedTriggered = false; b.test = false; b.testRecovery = false;
        b.hitFxId = 0; st.battleLog = []; st.log = [];
      };
      const mk = (uid, name, side, over) => Object.assign({
        uid, name, side, hp: 42, maxHp: 42, block: 0, hand: [], discard: [],
        consumed: [], statuses: [], battleRelics: [], skills: [], deck: [],
        stats: { attack: 20, magic: 10, speed: 10, handLimit: 99 },
      }, over || {});
      const shapeAt = (arr, i, data) => {
        while (arr.length <= i) arr.push({});
        const u = arr[i];
        for (const k of Object.keys(u)) delete u[k];
        return Object.assign(u, data);
      };
      // 每次场景都重新走真实 battleStart 拿 5 枚标记；mates=0 除影子外无存活同伴。
      const reset = (opt = {}) => {
        clear();
        const mates = opt.mates ?? 0;
        const F = shapeAt(b.allies ||= [], 0, mk("f0", "合成少女", "ally", {
          ref: "fused_girl", id: "fused_girl", skills: SKILLS,
          stats: { attack: 20, magic: 10, speed: 10, handLimit: 99 },
          hp: 42, maxHp: 42, hpLossMark: undefined,
        }));
        const list = [F];
        for (let i = 1; i <= mates; i++)
          list.push(shapeAt(b.allies, i, mk("a" + i, "队友" + i, "ally", { ref: "mate", hp: 300, maxHp: 300 })));
        for (let i = mates + 1; i < b.allies.length; i++)
          shapeAt(b.allies, i, mk("s" + i, "影子", "ally", { ref: "shadow", hp: 0, maxHp: 0 }));
        const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy", { hp: 500, maxHp: 500 }));
        for (let i = 1; i < b.enemies.length; i++)
          shapeAt(b.enemies, i, mk("es" + i, "敌影", "enemy", { hp: 0, maxHp: 0 }));
        b.roundOrder = list.map(u => u.uid).concat("e0");
        b.roundIndex = 0; b.activeUid = "f0";
        W.TenriGhoulCore?.battleStart?.(st);
        return { F, E };
      };
      const skillCard = () => ({ name: "诊断", type: "skill", ignoreResponse: true,
        skipDamageModify: true, skipCriticalFx: true, noIntentCost: true });
      const slashCard = () => ({ name: "杀（普攻）", type: "slash", suit: "♠",
        scale: "attack", ignoreResponse: true, skipDamageModify: true });
      // 统一记录：一次伤害期间 preventDeath 调用次数 + bodies 变化。
      const wrapPrevent = () => {
        const orig = W.SakuraRisaSkills?.preventDeath;
        const hits = { n: 0, results: [] };
        if (orig) W.SakuraRisaSkills.preventDeath = (s, u) => {
          hits.n += 1; const r = orig(s, u); hits.results.push(!!r); return r;
        };
        return { hits, restore: () => { if (orig) W.SakuraRisaSkills.preventDeath = orig; } };
      };
      const res = {};

      // ── A. 起始徽章 / 精确恢复所有生命值 / 一次伤害只消耗 1 枚 ──
      {
        const { F, E } = reset();
        res.start = { bodies: F.ghoulBodies,
          badge: (F.statuses || []).some(s => /^女体\d*$/.test(s)),
          log: logText().slice(0, 200) };
        F.hp = 1;
        const w = wrapPrevent();
        const floats = [];
        const origPush = W.BattleSystem?.pushFloat;
        if (origPush) W.BattleSystem.pushFloat = (...a) => { floats.push(a); return origPush(...a); };
        W.BattleSystem?.damage(st, F, 999, "诊断", E, skillCard());
        w.restore(); if (origPush) W.BattleSystem.pushFloat = origPush;
        const maxHp = W.BattleHpValue?.maxHp?.(F);
        res.revive = { hp: F.hp, maxHp, visualHp: F.visualHp, bodies: F.ghoulBodies,
          deathsCleared: ["deathShown", "deathAnimationPending", "deferredDeathVisual",
            "deathDiscarded", "storedDiscarded"].every(k => !(k in F)),
          healFloat: floats.some(a => a[2] === "heal" && a[3] === maxHp),
          badge: (F.statuses || []).some(s => s === `女体${F.ghoulBodies}`),
          log: logText().slice(0, 400), calls: w.hits };
      }

      // ── B. 所有伤害类型致死：逐类真实入口，看是否消耗 1 枚并回满 ──
      const caseOf = (label, fn) => {
        const { F, E } = reset();
        F.hp = 1;
        let ret;
        try { ret = fn(F, E); } catch (e) { return { label, err: String(e) }; }
        return { label, hp: F.hp, bodies: F.ghoulBodies, ret,
          badge: (F.statuses || []).some(s => s === `女体${F.ghoulBodies}`),
          log: logText().slice(0, 220) };
      };
      const types = [];
      types.push(caseOf("实体【杀】牌伤害", (F, E) =>
        W.BattleSystem?.damage(st, F, 999, "实体杀", E, slashCard())));
      types.push(caseOf("虚拟【杀】牌伤害", (F, E) => {
        const v = W.CardUtils?.copyPlayable?.(slashCard(),
          { virtual: true, temporary: true, void: true, noIntentCost: true });
        W.BattleSystem?.useVirtualKill?.(st, E, F, v || slashCard());
      }));
      types.push(caseOf("技能载荷伤害", (F, E) =>
        W.BattleSystem?.damage(st, F, 999, "尸鬼飞袭", E, skillCard())));
      types.push(caseOf("直伤（无视护甲）", (F, E) => {
        const D = W.BattleSystem?.damage;
        return D?.directDamage ? D.directDamage(st, F, 999, "直伤", E)
          : W.BattleSystem?.directDamage?.(st, F, 999, "直伤", E);
      }));
      types.push(caseOf("混乱自伤（状态牌）", F => {
        F.stats.attack = 999;
        W.BattleStatusCardTriggers?.triggerConfusion?.(st, F);
      }));
      types.push(caseOf("地雷自伤（状态牌）", F => {
        F.hand.push({ name: "地雷", type: "status", statusKey: "landmine",
          landmine: true, landmineAttack: 999 });
        W.BattleStatusCardTriggers?.triggerLandmine?.(st, F);
      }));
      types.push(caseOf("死亡音波（生命流失）", (F, E) => {
        E.ai = "ruins_dragon"; E.ruinsDeathWaveSuits = ["♠"];
        E.stats.attack = 999; F.suitsUsedThisTurn = {};
        W.RuinsDragonDeathWave?.checkDeathWave?.(st, F);
      }));
      types.push(caseOf("外神之眼自伤", (F, E) => {
        const api = W.RuinsWithererVirtualKill?.({
          stat: () => 999, log: (s, t) => W.BattleLog?.add?.(s, t) });
        api?.eyeOfOuterGod?.(st, F, E);
      }));
      types.push(caseOf("百眼魅魔自伤", (F, E) => {
        const api = W.RuinsWithererVirtualKill?.({
          stat: () => 999, log: (s, t) => W.BattleLog?.add?.(s, t) });
        api?.fireHundredEyes?.(st, E, F, [F]);
      }));
      types.push(caseOf("增援部队自伤", (F, E) => {
        b.enemies.push(mk("dead1", "阵亡友军", "enemy", { hp: 0, maxHp: 100 }));
        W.RuinsElitePrepareSkills?.reinforce?.(st, F);
      }));
      types.push(caseOf("榨取精华 hp-loss", (F, E) => {
        const actor = E; // 已在真实战斗数组内，避免 CharacterSkillAccess 拒绝游离单位
        actor.hand = [{ name: "红桃1", suit: "♥" }, { name: "红桃2", suit: "♥" }];
        const D = W.BattleSystem?.damage;
        const use = W.BattleSystem?.useCard || D?.useCard;
        return use?.(st, actor, F,
          { name: "榨取精华", extract: true, type: "skill" });
      }));
      res.types = types;

      // 护甲全额吸收：生命值未降为 0，不消耗、不回血。
      {
        const { F, E } = reset();
        F.hp = 42; F.block = 999;
        W.BattleSystem?.damage(st, F, 999, "护甲测试", E, skillCard());
        res.armor = { hp: F.hp, bodies: F.ghoulBodies, log: logText().slice(0, 220) };
      }
      // 时停：技能被禁用，不消耗、真死（设计口径）。
      {
        const { F, E } = reset();
        F.hp = 1; F.statuses = ["时停"];
        W.BattleSystem?.damage(st, F, 999, "时停测试", E, skillCard());
        res.stopped = { hp: F.hp, bodies: F.ghoulBodies };
      }
      // 连击两段：每次降为 0 各消耗 1 枚。
      {
        const { F, E } = reset();
        F.hp = 1;
        W.BattleSystem?.damage(st, F, 999, "第一段", E, skillCard());
        const mid = { hp: F.hp, bodies: F.ghoulBodies };
        F.hp = 1;
        W.BattleSystem?.damage(st, F, 999, "第二段", E, skillCard());
        res.multi = { mid, end: { hp: F.hp, bodies: F.ghoulBodies } };
      }

      // ── C. 标记为 0 真的能死亡（真实死亡结算链）──
      {
        const { F, E } = reset({ mates: 0 });
        const seq = [];
        for (let i = 0; i < 6; i++) {
          F.hp = 1;
          if (i === 5) F.hand.push({ name: "遗留手牌", suit: "♠" });
          W.BattleSystem?.damage(st, F, 999, "第" + (i + 1) + "段", E, skillCard());
          seq.push({ hp: F.hp, bodies: F.ghoulBodies });
        }
        const handBefore = F.hand.length;
        // 死亡浮字未播完时 pendingFatalAnim 会挂起结算，真实游戏由动画链清掉后补跑；
        // 这里清掉动画队列，驱动同一条真实 checkDefeat → discardDeadHands 链。
        b.animQueue = [];
        W.BattleSystem?.checkDefeat?.(st);
        const aliveUids = (b.allies || []).filter(u => u && u.hp > 0).map(u => u.uid);
        const noRevivalPending = !W.SakuraRisaSkills?.pendingRevival?.(F);
        const noPrevent = W.TenriInstituteSkills?.preventDeath?.(st, F) === false;
        F.hp = 0;
        W.BattleSystem?.damage(st, F, 999, "死后追加", E, skillCard());
        res.zeroDeath = { seq, hpAfterExtra: F.hp,
          noBadge: !(F.statuses || []).some(s => /^女体/.test(s)),
          handBefore, handAfter: F.hand.length, aliveUids,
          noRevivalPending, noPrevent, bodies: F.ghoulBodies,
          log: logText().slice(0, 500) };
      }
      // 只剩她一个 ally 时，标记用尽后 checkDefeat 判全军覆没。
      {
        const { F, E } = reset({ mates: 0 });
        let seq = [];
        for (let i = 0; i < 6; i++) {
          F.hp = 1;
          W.BattleSystem?.damage(st, F, 999, "全灭第" + (i + 1) + "段", E, skillCard());
          seq.push(F.hp);
        }
        b.animQueue = [];
        W.BattleSystem?.checkDefeat?.(st);
        res.wipe = { seq, failedTriggered: !!b.failedTriggered,
          locked: !!b.locked, hp: F.hp };
      }
      // UI：真实 render 后单位卡灰化（死亡态），不是只改数据。
      {
        const { F } = reset();
        F.ghoulBodies = 0; F.hp = 0; F.visualHp = 0;
        F.statuses = (F.statuses || []).filter(s => !/^女体/.test(s));
        delete F.deathShown; delete F.deathAnimationPending;
        try { W.render?.(); } catch (e) { res.uiErr = String(e); }
        const node = document.querySelector('.unit[data-target="f0"]');
        res.ui = { deadClass: !!node && /\bdead\b/.test(node.className || ""),
          html: node ? (node.className || "").slice(0, 160) : "NO_NODE" };
      }
      res.applySites = null;
      return res;
    });

    R.applySites = applySites;

    check("A1 战斗开始获得 5 枚「女体」标记并显示头像徽章",
      R.start.bodies === 5 && R.start.badge === true && /获得5枚/.test(R.start.log), R.start);
    check("A2 恢复「所有生命值」精确等于 maxHp（42），且 visualHp 同步、死亡标记清空、heal 浮字",
      R.revive.hp === R.revive.maxHp && R.revive.maxHp === 42
      && R.revive.visualHp === 42 && R.revive.deathsCleared === true
      && R.revive.healFloat === true, R.revive);
    check("A3 一次伤害只走 1 次免死入口、只消耗 1 枚（4→3 后徽章实时刷新）",
      R.revive.calls.n === 1 && R.revive.calls.results[0] === true
      && R.revive.bodies === 4 && R.revive.badge === true
      && /消耗1枚/.test(R.revive.log) && /恢复所有生命值（42）/.test(R.revive.log), R.revive);

    const okType = t => !t.err && t.hp === 42 && t.bodies === 4 && t.badge === true;
    R.types.forEach((t, i) => check(`B${i + 1} ${t.label}：降为 0 时消耗 1 枚并回满血`, okType(t), t));
    check("B12 护甲全额吸收（生命值未降为 0）不消耗标记、不回血",
      R.armor.hp === 42 && R.armor.bodies === 5, R.armor);
    check("B13 时停期间技能失效：不消耗标记、真的死亡",
      R.stopped.hp === 0 && R.stopped.bodies === 5, R.stopped);
    check("B14 连击两段各降为 0 一次，各消耗 1 枚（5→4→3）",
      R.multi.mid.hp === 42 && R.multi.mid.bodies === 4
      && R.multi.end.hp === 42 && R.multi.end.bodies === 3, R.multi);

    check("C1 5 次防死后标记归 0，第 6 次降为 0 真死（hp=0、不再回血）",
      R.zeroDeath.seq.length === 6
      && R.zeroDeath.seq.slice(0, 5).every(x => x.hp === 42)
      && R.zeroDeath.seq[4].bodies === 0
      && R.zeroDeath.seq[5].hp === 0 && R.zeroDeath.seq[5].bodies === 0,
      R.zeroDeath.seq);
    check("C2 真死后无任何待复活兜底、免死入口返回 false、女体徽章清除、追加伤害不复活",
      R.zeroDeath.noRevivalPending && R.zeroDeath.noPrevent
      && R.zeroDeath.noBadge && R.zeroDeath.hpAfterExtra === 0, R.zeroDeath);
    check("C3 阵亡弃置真实生效、存活列表不再含她",
      R.zeroDeath.handBefore === 1 && R.zeroDeath.handAfter === 0
      && !R.zeroDeath.aliveUids.includes("f0"), R.zeroDeath);
    check("C4 全军覆没判定：标记用尽后 checkDefeat 真实置 failedTriggered",
      R.wipe.seq[5] === 0 && R.wipe.failedTriggered === true
      && R.wipe.locked === true, R.wipe);
    check("C5 UI 单位卡在标记 0、hp=0 时真实灰化（dead class）",
      R.ui.deadClass === true, R.ui);
    check("D1 全库 applyDamage 致死路径无漏网（每条都接免死统一入口）",
      R.applySites.every(s => s.guarded)
      && R.applySites.filter(s => s.file !== "battle-damage-utils.js").length >= 9,
      R.applySites.filter(s => !s.guarded));
    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n455 六体女尸真实实机 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
