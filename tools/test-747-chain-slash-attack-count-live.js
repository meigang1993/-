// 747 实机：【魔之连杀】的 X（使用者【杀】牌数量）是「攻击次数」，每一击各自
// 随机指定一名存活敌方（主目标除外），可重复指定同一目标，不被存活敌人数截断；
// 虚拟【魔之连杀】（渴血杀戮 fromEntity 形态）同口径；卡牌描述四处同源。
// 真实 publish 浏览器 + 真实全局函数：BattleSetup / BattleSystem.useCard /
// CardUtils.fromEntity / GameRandom.sample / 卡面 cardCodex。
// 出包保持停止，产物仅本地。
process.env.PLAYWRIGHT_BROWSERS_PATH = "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { red.push(n); console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 8000) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const allErrors = [];
  try {
    const pg = await br.newPage({ viewport: { width: 1600, height: 1000 } });
    allErrors.push(HELP.collectErrors(pg));
    await HELP.startRegressionBattle(pg);
    const out = await pg.evaluate(async () => {
      const W = window, st = W.state, sleep = ms => new Promise(r => setTimeout(r, ms));
      let logs = [];
      const origAdd = W.BattleLog.add;
      W.BattleLog.add = function (s, t) { try { logs.push(String(t)); } catch (e) {} return origAdd.call(this, s, t); };
      W.BattleEffects.play = async (s, commit) => { try { return commit?.(); } catch (e) { return false; } };
      W.BattleEffects.whenIdle = () => Promise.resolve(true);
      W.BattleEffects.recover = () => {};
      W.GameAssets = Object.assign({}, W.GameAssets, { preloadBattle: () => Promise.resolve([]) });
      W.BattleLines = Object.assign({}, W.BattleLines, { intro: () => 0 });
      W.BattleFX = Object.assign({}, W.BattleFX, { playBattleStart: () => {} });
      W.GameBGM = Object.assign({}, W.GameBGM, { unlock: () => {}, update: () => {}, playCurrent: () => {} });
      let sq = 0;
      const mk = (n, suit) => ({ name: n, suit, type: "tactic", power: 0, text: "", uid: "t747d_" + (sq++) });
      const tpl = W.GameData.testEnemies.find(e => e.id === "noble_soldier") || W.GameData.testEnemies[0];
      const fresh = async (nEnemy = 4) => {
        await W.BattleSetup().create(st, "ruins_sand_city", () => {},
          { test: true, allyIds: ["lokar", "manny"], enemies: Array.from({ length: nEnemy }, () => tpl) });
        const b = st.battle;
        b.animQueue = []; b.played = []; b.shownPlayed = [];
        st.battleLog = []; st.log = []; logs = [];
        b.locked = false; b.judgement = null; b.fateEyePrompt = null;
        b.phase = 4; b.turn = 141; b.roundNo = 9; b.roundIndex = 0;
        b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
        b.pendingTargetUids = null; b.combo = 0; b.mimicLinks = [];
        W.BattleEffects.animating = false; W.BattleEffects.draining = false;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.block = 0; u.noResponse = false; u.battleRelics = []; u.charge = 0;
          u.ai = "machine_grunt";
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
          u.consumed = u.pileStats?.consumed || [];
        });
        b.allies.concat(b.enemies).forEach(u => {
          u.pileStats.deck = Array.from({ length: 12 }, (_, i) => mk("牌库" + i, "♠"));
          u.deck = u.pileStats.deck; u.hand = [];
        });
        b.activeUid = b.allies[0].uid;
        b.roundOrder = b.allies.concat(b.enemies).map(u => u.uid);
        return { b, A: b.allies[0], E: b.enemies };
      };
      // 固定随机：每次随机指定都返回候选池第一个，便于精确断言「重复指定 / 次数」。
      // 同时记录每次 sample 的候选池（验证逐次独立随机、不去重、不含主目标）。
      let calls = [];
      const origSample = W.GameRandom.sample;
      W.GameRandom.sample = (list, s) => {
        if (Array.isArray(list)) calls.push(list.slice());
        return origSample ? origSample(list, s) : (list || [])[0];
      };
      const fixedSample = (g, idx = 0) => {
        W.GameRandom.sample = (list) => {
          if (Array.isArray(list)) calls.push(list.slice());
          return list[idx] || list[0];
        };
      };
      const src = n => ({ ...W.GameData.cardCodex.find(c => c.name === n), suit: "♦", uid: "t747c_" + (sq++) });
      const kill = () => W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠", uid: "t747k_" + (sq++) });
      const BLOOD = { _skill: true, _skipHandMove: true, noIntentCost: true };
      const rows = [];
      const run = async (tag, { nEnemy = 4, held = 4, virtual = false, mainDodge = false } = {}) => {
        const g = await fresh(nEnemy);
        calls = []; fixedSample(g);
        const card = virtual ? W.CardUtils.fromEntity("魔之连杀", BLOOD) : src("魔之连杀");
        g.A.hand = Array.from({ length: held }, () => kill());
        if (!virtual) g.A.hand.push(card);
        if (mainDodge) { g.E[0].noResponse = false; g.E[0].hand = [W.CardUtils.cloneEntity("闪", { suit: "♠", uid: "t747f_" + (sq++) })]; }
        W.BattleSystem.useCard(st, g.A, g.E[0], card);
        await sleep(60);
        const poolCalls = calls.filter(list => list.length && list.every(u => g.E.includes(u)));
        rows.push({ tag, virtual: !!card.virtual, chainBySlash: !!card.chainBySlash,
          times: (logs.find(t => /魔之连杀触发/.test(t)) || "").match(/攻击(\d+)次/)?.[1],
          chainLines: logs.filter(t => /魔之连杀触发/.test(t)).length,
          dmgLines: logs.filter(t => /魔之连杀.*造成\d+伤害/.test(t)).length,
          mainLoss: 5000 - g.E[0].hp,
          losses: g.E.map(u => 5000 - u.hp),
          pools: poolCalls.map(list => list.map(u => g.E.indexOf(u))),
          poolN: poolCalls.length,
          mainInPool: poolCalls.some(list => list.includes(g.E[0])),
          logs: logs.slice() });
        return rows[rows.length - 1];
      };

      // A 实体：4 敌（额外池 3 个）、4 张手牌杀 + 本牌补偿 → X=5 次随机指定
      await run("实体-X5-池3-固定随机", { nEnemy: 4, held: 4 });
      // B 实体：X 随杀牌数变化（旧实现被池大小截断的对照组）
      await run("实体-X2-池3", { nEnemy: 4, held: 1 });
      await run("实体-X1-池3", { nEnemy: 4, held: 0 });
      // C 虚拟牌：2 敌（额外池仅 1 个）、2 张手牌杀 → X=2 次打同一目标
      await run("虚拟-X2-池1", { nEnemy: 2, held: 2, virtual: true });
      // D 虚拟牌无手牌杀：X=0（虚拟牌不在手牌，不补 +1），只打主目标
      await run("虚拟-X0-池1", { nEnemy: 2, held: 0, virtual: true });
      // E 主目标被【闪】抵消仍连锁（伤害出口触发口径不变）
      await run("实体-X2-主目标被闪", { nEnemy: 3, held: 1, mainDodge: true });
      W.GameRandom.sample = origSample;
      const text = W.GameData.cardCodex.find(c => c.name === "魔之连杀")?.text || "";
      return { rows, text };
    });
    const R = tag => out.rows.find(r => r.tag === tag);
    const a = R("实体-X5-池3-固定随机"), b = R("实体-X2-池3"),
      c = R("实体-X1-池3"), v = R("虚拟-X2-池1"), v0 = R("虚拟-X0-池1"),
      d = R("实体-X2-主目标被闪");
    ck("A 实体【魔之连杀】：X=5 次攻击不被存活敌人数（额外池 3）截断，主目标 5 + 额外 5×5 伤害全部落地",
      a.times === "5" && a.chainLines === 1 && a.dmgLines === 6
      && a.mainLoss === 5 && a.losses[1] === 25
      && a.losses.slice(2).every(x => x === 0), a);
    ck("A 每一次攻击各自独立随机指定目标：sample 恰好调用 5 次、候选池均为完整 3 人且不含主目标、允许重复指定同一目标",
      a.poolN === 5 && a.pools.length === 5
      && a.pools.every(p => p.length === 3 && !p.includes(0))
      && a.pools[0].every((x, i) => a.pools.every(q => q[i] === x))
      && !a.mainInPool && a.losses[1] === 25,
      { poolN: a.poolN, pools: a.pools });
    ck("B 攻击次数严格等于【杀】牌数量（实体牌离手补 +1）：4 张→5 次、1 张→2 次、0 张→1 次",
      b.times === "2" && b.dmgLines === 3 && b.losses[1] === 10
      && c.times === "1" && c.dmgLines === 2 && c.losses[1] === 5,
      { b: { times: b.times, losses: b.losses }, c: { times: c.times, losses: c.losses } });
    ck("C 虚拟【魔之连杀】（渴血杀戮 fromEntity）：带 chainBySlash 与 virtual，X=2 次攻击在只剩 1 个额外目标时打满 2 次同一目标",
      v.virtual && v.chainBySlash && v.times === "2" && v.chainLines === 1
      && v.dmgLines === 3 && v.mainLoss === 5 && v.losses[1] === 10
      && v.poolN === 2 && v.pools.every(p => p.length === 1 && !p.includes(0)), v);
    ck("C 虚拟牌从不在手牌、不补 +1：无手牌杀时 X=0，只结算主目标伤害、不连锁",
      v0.virtual && (v0.times === undefined) && v0.chainLines === 0
      && v0.dmgLines === 1 && v0.losses[1] === 0, v0);
    ck("D 主目标被【闪】抵消仍在伤害出口连锁，连锁载荷 _chainExtra 不二次连锁（各场景触发行恰好 1 条）",
      d.mainLoss === 0 && d.times === "2" && d.chainLines === 1
      && d.dmgLines === 2 && d.losses[1] === 10
      && out.rows.every(r => r.chainLines <= 1),
      { dodge: { mainLoss: d.mainLoss, times: d.times, losses: d.losses }, chains: out.rows.map(r => r.chainLines) });
    ck("E 卡牌描述同步：卡面写明「攻击等量次数」「每次独立随机，可重复指定同一目标」，旧「额外随机指定等量目标」措辞已撤",
      /额外随机指定目标攻击等量次数/.test(out.text)
      && /每次独立随机，可重复指定同一目标/.test(out.text)
      && !/额外随机指定等量目标/.test(out.text), out.text);
    ck("F 零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 5));
    require("fs").writeFileSync("/tmp/747-rows.json", JSON.stringify(out));
    console.log(`\n747 魔之连杀随机指定目标攻击次数实机  ${pass} 通过 / ${red.length} 失败`);
    if (red.length) console.log("RED", red.join(" | "));
    await pg.close();
  } catch (e) { console.log("FATAL " + (e && e.stack || e)); red.push("FATAL"); }
  finally { await br.close(); }
  process.exit(red.length ? 1 : 0);
})();
