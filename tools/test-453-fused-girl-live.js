// 453【合成少女】真实 publish 实机：角色数据 / 解锁门槛 / 三技能复用链 /
// 非锁定技指定目标挂起 / 羁绊管家分母。不是只读源码。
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
      const W = window, st = W.state, b = st.battle;
      const KILL = n => ({ name: n || "杀（普攻）", type: "slash", suit: "♠", scale: "attack" });
      // 453 复查：用真实角色模板的技能（含 card），才能走标准 useCard 链。
      const FG = (W.GameData?.characters || []).find(x => x.id === "fused_girl");
      const SKILLS = (FG?.skills || []).map(x => ({ ...x }));
      const logText = () => (st.battleLog || []).join(" | ");
      const clear = () => {
        ["awaitingFusedGirlSwoopUid", "fusedGirlSwoopPromptedUid",
          "fusedGirlSwoopActivatedUid", "awaitingBloodWallUid", "bloodWallPromptedUid",
          "bloodWallActivatedUid", "ghoulSwarmResume", "_deferSharePrompts"].forEach(k => delete b[k]);
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
        b.victoryScreen = false; b.defeat = false; b.testComplete = false;
        st.battleLog = []; st.log = [];
      };
      const mk = (uid, name, side, over) => Object.assign({
        uid, name, side, hp: 100, maxHp: 100, block: 0, hand: [], discard: [],
        consumed: [], statuses: [], battleRelics: [], skills: [], deck: [],
        stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 },
      }, over || {});
      // 450 纪律：battle-flow 的 allUnits 用 WeakMap 缓存 allies.concat(enemies)，
      // 直接替换数组会让 BattleSystem.active 仍取到旧对象。故原地改造数组内
      // 每个对象（引用不变），多余的设成 hp=0 影子，不 splice、不换数组。
      const shapeAt = (arr, i, data) => {
        while (arr.length <= i) arr.push({});
        const u = arr[i];
        for (const k of Object.keys(u)) delete u[k];
        return Object.assign(u, data);
      };
      const reset = (opt = {}) => {
        clear();
        const mates = opt.mates ?? 2;
        const F = shapeAt(b.allies ||= [], 0, mk("f0", "合成少女", "ally", {
          ref: "fused_girl", skills: SKILLS,
          stats: { attack: 20, magic: 10, speed: 10, handLimit: 99 },
          hp: 42, maxHp: 42,
        }));
        const list = [F];
        for (let i = 1; i <= mates; i++)
          list.push(shapeAt(b.allies, i, mk("a" + i, "队友" + i, "ally", { ref: "mate" })));
        for (let i = mates + 1; i < b.allies.length; i++)
          shapeAt(b.allies, i, mk("s" + i, "影子", "ally",
            { ref: "shadow", hp: 0, maxHp: 0 }));
        const E = shapeAt(b.enemies ||= [], 0, mk("e0", "敌A", "enemy",
          { hp: 500, maxHp: 500 }));
        for (let i = 1; i < b.enemies.length; i++)
          shapeAt(b.enemies, i, mk("es" + i, "敌影", "enemy", { hp: 0, maxHp: 0 }));
        b.roundOrder = list.map(u => u.uid).concat("e0");
        b.roundIndex = 0; b.activeUid = "f0";
        return { F, E, mates: list.slice(1) };
      };
      const res = {};

      // ── A. 角色数据 / 台词 / 成长档 ──
      const chars = W.GameData?.characters || [];
      const c = chars.find(x => x.id === "fused_girl");
      res.roster = { total: chars.length, expected: W.GameData.characters.length, own: c && {
        name: c.name, role: c.role, cost: c.unlockCost,
        s: { ...c.stats }, skills: (c.skills || []).map(s => ({ name: s.name, icon: s.icon })),
      }, growth: W.CharacterProgression?.growth?.fused_girl || null,
        lines: W.BattleLineData?.skillLines?.fused_girl || null };

      // ── B. 解锁：无零未解锁拒绝 → 解锁后自动开放 → 110 宝珠入队 ──
      const mkCore = flags => ({ chars: [{ id: "fused_girl", locked: true, stats: { maxHp: 42 } }],
        resources: { essence: 200 }, flags: { ...flags } });
      const c1 = mkCore({});
      res.gateLocked = W.LocalCoreCharacterOps?.unlockChar?.(c1, { id: "fused_girl" });
      const c2 = mkCore({ muzanGhoulUnlocked: true });
      res.gateOpen = W.LocalCoreCharacterOps?.unlockChar?.(c2, { id: "fused_girl" });
      res.gateAfter = { locked: c2.chars[0].locked, essence: c2.resources.essence };
      // 453 复查：openShop 是纯派生，不应写 flag（ServerCore.apply 会整表覆盖）。
      const elig = { flags: { muzanGhoulUnlocked: true }, chars: [] };
      const flagsBefore = Object.keys(elig.flags);
      res.autoOpen = W.FusedGirlUnlock?.openShop?.(elig);
      res.autoOpenFlags = { before: flagsBefore, after: Object.keys(elig.flags) };
      res.eligibleLegacy = W.FusedGirlUnlock?.isEligible?.({ flags: {}, chars: [{ id: "muzan", locked: false }] });
      res.unlockHints = { fused: W.GameData?.unlockHints?.fused_girl || "",
        muzan: W.GameData?.unlockHints?.muzan || "" };
      const codexHtml = W.SuccubusCodex?.render?.({ ...st, view: "hall", succubusCodex: true }) || "";
      res.codex = { fused: codexHtml.includes('id="codex-fused_girl"'),
        muzan: codexHtml.includes('id="codex-muzan"'),
        mother: codexHtml.includes("母亲：鬼舞辻无零"), len: codexHtml.length };

      // ── C. 六体女尸：5 枚标记 / 防死回满 / 用尽后死亡 / 时停失效 ──
      {
        const { F, E } = reset({ mates: 0 });
        W.TenriGhoulCore?.battleStart?.(st);
        res.bodies = { start: F.ghoulBodies,
          badge: (F.statuses || []).some(s => /^女体\d*$/.test(s)),
          log: logText().slice(0, 200) };
        F.hp = 1;
        try {
          W.BattleSystem?.damage?.(st, F, 5, "诊断", E,
            { name: "诊断", type: "skill", ignoreResponse: true,
              skipDamageModify: true, skipCriticalFx: true, noIntentCost: true });
        } catch (e) { res.damageErr = String(e); }
        res.reviveReal = { hp: F.hp, bodies: F.ghoulBodies, log: logText().slice(0, 300) };
      }
      {
        const { F } = reset({ mates: 0 });
        W.TenriGhoulCore?.battleStart?.(st);
        const seq = [];
        for (let i = 0; i < 6; i++) {
          F.hp = 0;
          seq.push({ ok: !!W.TenriInstituteSkills?.preventDeath?.(st, F), hp: F.hp, left: F.ghoulBodies });
        }
        res.reviveSeq = seq;
        F.hp = 0; F.statuses = ["时停"];
        res.reviveStopped = W.TenriGhoulCore?.preventDeath?.(st, F);
        res.reviveStoppedBodies = F.ghoulBodies;
      }

      // ── D. 群尸齐攻：实体单体杀 → 每个存活队友各一张同名虚拟杀 ──
      {
        const { F, E } = reset({ mates: 2 });
        const orig = W.BattleSystem?.useVirtualKill;
        const calls = [];
        if (W.BattleSystem) W.BattleSystem.useVirtualKill = (state, mate, target, virtual) => {
          calls.push({ mate: mate.uid, name: virtual.name, virtual: !!virtual.virtual });
          return true;
        };
        W.TenriGhoulCore?.beforeKillTargeted?.(st, F, E, KILL());
        const n1 = calls.length;
        W.TenriGhoulCore?.beforeKillTargeted?.(st, F, E, { ...KILL(), virtual: true });
        const n2 = calls.length;
        W.TenriGhoulCore?.beforeKillTargeted?.(st, F, E, { ...KILL(), allTargets: ["e0"] });
        const n3 = calls.length;
        if (W.BattleSystem) W.BattleSystem.useVirtualKill = orig;
        res.swarm = { calls, virtualNoRecurse: n1 === n2, aoeNoTrigger: n2 === n3,
          log: logText().slice(0, 260) };
      }

      // ── E. 尸鬼飞袭：榨取精华式发动 / 三档随机 / 跳过 / 边界 ──
      {
        const { F, E } = reset({ mates: 0 });
        b.phase = 1;
        res.prompt = W.FusedGirlPrepareHooks?.queue?.(st, F, b);
        res.await = b.awaitingFusedGirlSwoopUid;
        res.targets = W.FusedGirlSkills?.swoopTargets?.(st, b);
        const swoopSkill = W.UICommon?.skillsOf?.(F)?.find(x => x.name === "尸鬼飞袭");
        res.skillCard = { card: !!swoopSkill?.card?.fusedGirlSwoop,
          skillState: W.UICommon?.skillState?.(F, swoopSkill, b) || null };
        // 真实按钮链：点技能栏 → 点敌方目标 → 标准 playSelectedCard / useCard
        const sel = W.BattleSystem?.selectPrepareSkill?.(st, "尸鬼飞袭");
        res.selected = { sel, flag: !!b.selectedSkillCard?.fusedGirlSwoop,
          name: b.selectedSkillCard?.name, isSkill: !!b.selectedSkillCard?._skill };
        const chose = W.BattleSystem?.chooseTarget?.(st, "e0");
        res.chose = { chose, pending: b.pendingTargetUid };
        const hp0 = E.hp, atk = F.stats.attack;
        const played = W.BattleSystem?.playSelectedCard?.(st);
        res.swoop = { played, hp0, hp1: E.hp, atk,
          done: b.fusedGirlSwoopActivatedUid, used: !!F.usedFusedGirlSwoop,
          log: logText().slice(0, 360) };
        // 限一次登记表：发动后同一技能卡应被 blocked
        res.once = W.SkillOncePerTurn?.blocked?.(F,
          { ...(swoopSkill?.card || {}), _skill: true }, b);
        // 发动后 settle 不应写「放弃发动」战报
        let finished = 0;
        res.afterActivateSettle = await W.FusedGirlPrepareHooks?.settle?.(st, F, b,
          async () => { finished += 1; }, null, () => true);
        res.afterActivateLog = { finished, skipLog: /放弃发动尸鬼飞袭/.test(logText()) };
      }
      {
        const { F } = reset({ mates: 0 });
        b.phase = 1;
        W.FusedGirlPrepareHooks?.queue?.(st, F, b);
        let finished = 0;
        const ok = await W.FusedGirlPrepareHooks?.settle?.(st, F, b,
          async () => { finished += 1; }, null, () => true);
        res.skip = { ok, finished, log: logText().slice(0, 220),
          keys: ["awaitingFusedGirlSwoopUid", "fusedGirlSwoopPromptedUid",
            "fusedGirlSwoopActivatedUid"].map(k => b[k]) };
      }
      {
        const { F } = reset({ mates: 0 });
        b.phase = 1; b.enemies = [];
        res.noFoes = W.FusedGirlPrepareHooks?.queue?.(st, F, b);
      }
      {
        const { F } = reset({ mates: 0 });
        b.phase = 1; F.statuses = ["时停"];
        res.stoppedPrompt = W.FusedGirlPrepareHooks?.queue?.(st, F, b);
      }
      // 三档随机：分布 / 确定性随机流 / 伤害严格 = 0、1、2 倍攻击力
      {
        const G = W.TenriGhoulCore;
        const snap = { seed: st.random?.seed, cursor: st.random?.cursor };
        const counts = [0, 0, 0];
        for (let i = 0; i < 300; i += 1) counts[G.rollSwoop(st)] += 1;
        res.rolls = { table: G.SWOOP_ROLLS, counts };
        const seq = () => { const fake = { random: { version: 1, seed: 12345, cursor: 0 } };
          return Array.from({ length: 24 }, () => G.rollSwoop(fake)); };
        const a1 = seq(), a2 = seq();
        res.rollDeterministic = JSON.stringify(a1) === JSON.stringify(a2)
          && new Set(a1).size === 3;
        if (st.random) { st.random.seed = snap.seed; st.random.cursor = snap.cursor; }
        const dmgs = [];
        // clear() 每次重置 battleLog，0 倍战报必须在循环内累计，
        // 不能只在末尾看最后一次循环的日志（453 复查二夹具修正）。
        let zeroLog = false;
        for (let i = 0; i < 60; i += 1) {
          const { F, E } = reset({ mates: 0 });
          b.phase = 1;
          W.FusedGirlPrepareHooks?.queue?.(st, F, b);
          const hp0 = E.hp;
          W.FusedGirlSkills?.resolveSwoop?.(st, F, E);
          dmgs.push(hp0 - E.hp);
          if (/无事发生（0倍）/.test(logText())) zeroLog = true;
        }
        res.damageMatrix = { distinct: [...new Set(dmgs)].sort((x, y) => x - y),
          atk: 20, all: dmgs.length, zeroLog };
      }
      // ── F. 羁绊任务池 / 管家手册名录 ──
      const heroes = W.ButlerManualProgress?.heroList?.({ chars: [] }) || [];
      res.heroes = heroes.length;
      res.expectedHeroes = W.GameData.characters.length;
      res.heroFused = heroes.some(h => h.id === "fused_girl"
        && h.name === "合成少女" && h.unlocked === false);
      const gen = W.BountyTaskGenerator?.({ prepareTask: t => t });
      const base = { ...st, bounties: [] };
      const withLock = v => ({ ...base, chars: st.chars.map(c => c?.id === "fused_girl"
        ? { ...c, locked: v } : c) });
      const sLocked = withLock(true), sOpen = withLock(false);
      const sampleOrig = W.GameRandom.sample, chanceOrig = W.GameRandom.chance;
      let openTask = null, lockedHit = null;
      try {
        W.GameRandom.chance = () => false;   // 强制先走 bondTask
        W.GameRandom.sample = list => list.find(x => x && (x.id === "fused_girl"
          || x.charId === "fused_girl")) || list[0];
        for (let i = 0; i < 10 && !openTask; i += 1) {
          const t = gen.generate(sOpen, { hunt: new Set(), bond: new Set() });
          if (t?.type === "bond") openTask = t;
        }
        for (let i = 0; i < 10 && !lockedHit; i += 1) {
          const t = gen.generate(sLocked, { hunt: new Set(), bond: new Set() });
          if (t?.type === "bond" && t.charId === "fused_girl") lockedHit = t;
        }
      } finally {
        W.GameRandom.sample = sampleOrig; W.GameRandom.chance = chanceOrig;
      }
      res.bond = { open: openTask && { type: openTask.type, charId: openTask.charId,
          charName: openTask.charName }, lockedHit: !!lockedHit,
        unlockedBond: openTask ? gen.isUnlockedBond(sOpen, openTask) : false };
      res.errors = [];
      return res;
    });

    const own = R.roster.own || {};
    check("A1 角色入表：合成少女 / 鬼王之女 / 参战 / 110 宝珠（模板同源分母）",
      R.roster.total === R.roster.expected && own.name === "合成少女" && own.role === "鬼王之女"
      && own.cost === 110, R.roster);
    check("A2 0 级属性与摸牌加成（攻4/魔3/速2/血42/淫气2/手牌4；2+2、4+1）",
      own.s && own.s.attack === 4 && own.s.magic === 3 && own.s.speed === 2
      && own.s.maxHp === 42 && own.s.bloodlust === 2 && own.s.handLimit === 4
      && own.s.drawPerTurn === 2 && own.s.initialDraw === 1, own.s);
    check("A3 三技能图标与第 37 张专属成长档在位（458 后共 38 张）",
      own.skills?.length === 3 && own.skills[0].name === "六体女尸"
      && own.skills[1].name === "群尸齐攻" && own.skills[2].name === "尸鬼飞袭"
      && own.skills[2].icon === "🔵" && R.roster.growth
      && R.roster.growth.maxHp === 257, { skills: own.skills, growth: R.roster.growth });
    check("A4 三句台词单一真相源（含消耗标记台词）",
      R.roster.lines && R.roster.lines["六体女尸"] === "不要，我的姐妹啊，母亲大人救救我们啊！"
      && R.roster.lines["群尸齐攻"] === "大家一起上吧！"
      && R.roster.lines["尸鬼飞袭"] === "姐姐，飞出去抓住他！", R.roster.lines);

    check("B1 解锁门槛：无零未解锁时拒绝兑换",
      !!R.gateLocked && R.gateLocked.changed === false, R.gateLocked);
    check("B2 无零解锁后自动开放资格，110 宝珠扣费并入队",
      R.gateOpen && R.gateAfter.locked === false && R.gateAfter.essence === 90,
      { gate: R.gateOpen, after: R.gateAfter });
    check("B3 老档兼容：无零已入队也自动开放；资格纯派生不写假 flag",
      R.autoOpen === true && R.eligibleLegacy === true
      && JSON.stringify(R.autoOpenFlags.before) === JSON.stringify(R.autoOpenFlags.after),
      { auto: R.autoOpen, legacy: R.eligibleLegacy, flags: R.autoOpenFlags });
    check("B4 解锁提示与魅魔图鉴：450 无零 / 453 合成少女补齐，母亲=鬼舞辻无零",
      /110/.test(R.unlockHints.fused) && /无零/.test(R.unlockHints.fused)
      && /120/.test(R.unlockHints.muzan) && R.codex.fused && R.codex.muzan
      && R.codex.mother, { hints: R.unlockHints, codex: R.codex });

    check("C1 六体女尸：战斗开始 5 枚「女体」标记并显示在头像徽章",
      R.bodies.start === 5 && R.bodies.badge === true
      && /获得5枚/.test(R.bodies.log), R.bodies);
    check("C2 真实伤害链降为 0 时消耗 1 枚、防止死亡并恢复所有生命值",
      !R.damageErr && R.reviveReal.hp > 0 && R.reviveReal.bodies === 4
      && /消耗1枚/.test(R.reviveReal.log), R.reviveReal);
    check("C3 五次防死后标记用尽，第六次不再防死（正常死亡）",
      R.reviveSeq.length === 6 && R.reviveSeq.slice(0, 5).every(x => x.ok && x.hp > 0)
      && R.reviveSeq[5].ok === false && R.reviveSeq[5].hp === 0
      && R.reviveSeq[4].left === 0, R.reviveSeq);
    check("C4 时停期间六体女尸失效（不消耗标记、不回血）",
      R.reviveStopped === false, R.reviveStopped);

    check("D1 群尸齐攻：实体单体【杀】令其他存活队友各使用 1 张同名虚拟【杀】",
      R.swarm.calls.length === 2 && R.swarm.calls.every(c => c.name === "杀（普攻）" && c.virtual)
      && /群尸齐攻触发/.test(R.swarm.log), R.swarm);
    check("D2 虚拟【杀】/ 群体【杀】不递归触发群尸齐攻",
      R.swarm.virtualNoRecurse === true && R.swarm.aoeNoTrigger === true, R.swarm);

    check("E1 尸鬼飞袭：真实准备阶段挂起、技能栏技能卡可发动（榨取精华式）",
      R.prompt === true && R.await === "f0" && R.targets.length === 1
      && R.targets[0].uid === "e0" && R.skillCard.card === true
      && R.skillCard.skillState?.usable === true,
      { prompt: R.prompt, await: R.await, targets: R.targets, card: R.skillCard });
    check("E2 点技能栏 → 点敌方目标 → 标准 useCard 结算，伤害 0/1/2 倍且播台词",
      R.selected.sel === true && R.selected.flag === true && R.selected.isSkill === true
      && R.chose.chose === true && R.chose.pending === "e0"
      && R.swoop.played === true && R.swoop.used === true
      && R.swoop.done === "f0"
      && [0, R.swoop.atk, R.swoop.atk * 2].includes(R.swoop.hp0 - R.swoop.hp1)
      && /尸鬼飞袭/.test(R.swoop.log), { sel: R.selected, chose: R.chose, swoop: R.swoop });
    check("E3 限一次登记表生效；发动后 settle 不写放弃战报",
      R.once === true && R.afterActivateSettle === true
      && R.afterActivateLog.finished === 1 && R.afterActivateLog.skipLog === false,
      { once: R.once, after: R.afterActivateLog });
    check("E4 跳过不发动：写放弃战报、三键全清、finishPrepare 收口",
      R.skip.ok === true && R.skip.finished === 1
      && /放弃发动尸鬼飞袭/.test(R.skip.log)
      && R.skip.keys.every(v => v == null), R.skip);
    check("E5 无敌方 / 时停期间不弹尸鬼飞袭",
      R.noFoes === false && R.stoppedPrompt === false,
      { noFoes: R.noFoes, stopped: R.stoppedPrompt });
    check("E6 尸鬼飞袭确实随机：0/1/2 各约 1/3、走 state 确定性随机流",
      R.rolls.table?.length === 3 && R.rolls.table[0] === 0
      && R.rolls.table[2] === 2 && R.rolls.counts.every(n => n > 50)
      && Math.max(...R.rolls.counts) - Math.min(...R.rolls.counts) < 90
      && R.rollDeterministic === true, { rolls: R.rolls, det: R.rollDeterministic });
    check("E7 60 次实跑伤害只落在 0 / 20 / 40 三档且 0 倍有战报",
      JSON.stringify(R.damageMatrix.distinct) === JSON.stringify([0, 20, 40])
      && R.damageMatrix.all === 60 && R.damageMatrix.zeroLog === true, R.damageMatrix);
    check("F1 管家手册魅魔名录与模板同源且含未解锁的合成少女占位",
      R.heroes === R.expectedHeroes && R.heroFused === true, { total: R.heroes, expected: R.expectedHeroes, hasFused: R.heroFused });
    check("F2 羁绊任务池：解锁后可生成合成少女任务、未解锁不入池、已接任务校验通过",
      R.bond.open?.type === "bond" && R.bond.open.charId === "fused_girl"
      && R.bond.open.charName === "合成少女" && R.bond.lockedHit === false
      && R.bond.unlockedBond === true, R.bond);
    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n453 合成少女真实实机 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
