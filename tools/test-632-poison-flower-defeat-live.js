// 632 削命毒花 × 最后一名玩家角色 / 测试战斗 / 生命最大值持久化 · 真实 publish 浏览器实机
// 用户「毒花在测试战斗里，被毒花杀死无法复活。检查毒花在副本能不能杀死最后一名
// 玩家角色。好像在测试战斗里，罗卡尔杀不死。毒花击杀角色会不会永久减少生命最大值
// BUG（战斗结束没有恢复原生命最大值）」。全部走真实装配 + useCard + 胜负收口。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1400) : ""}`); };

const CHAIN = `(async () => {
  const W = window, st = W.state, out = {};
  const mk = async (test, atk) => {
    const enemies = W.DungeonEnemyGroups.fromIds(
      { missionId: "demon_castle", difficultyId: "hell" }, "elite",
      ["four_general_mavica", "elf_ninja"], st);
    const lok = st.chars.find(c => c.id === "lokar");
    lok.hp = lok.stats.maxHp; st.party = ["lokar"];
    await W.BattleSetup().create(st, "demon_castle", () => {},
      test ? { test: true, enemies, allyIds: ["lokar"] }
        : { test: false, enemies, exploration: true });
    const b = st.battle;
    b.phase = 4; b.locked = false; b.animQueue = []; st.log = [];
    const m = b.enemies.find(u => u.id === "four_general_mavica") || b.enemies[0];
    const a = b.allies[0];
    m.stats.attack = atk; m.intent = 9;
    a.noResponse = true; a.hand = []; a.block = 0; W.render?.();
    return { b, m, a };
  };
  const hit = (m, a) => { const c = { name: "杀（普攻）", type: "slash", suit: "♠",
    scale: "attack", noIntentCost: true }; m.hand = [c];
    W.BattleSystem.useCard(st, m, a, c); W.render?.(); };
  const snap = (b, a) => ({ hp: a.hp, maxHp: a.maxHp, statsMaxHp: a.stats?.maxHp,
    lost: a.maxHpLost, base: a.maxHpBase,
    charMaxHp: st.chars.find(c => c.id === "lokar").stats.maxHp,
    charHp: st.chars.find(c => c.id === "lokar").hp,
    pendingDefeat: !!b.pendingDefeat, defeat: !!b.defeat,
    failed: !!b.failedTriggered, locked: b.locked, testRecovery: !!b.testRecovery,
    animQueue: b.animQueue?.length,
    logs: (st.log || []).map(x => String(x.text || x)).slice(0, 12) });
  const drain = b => { b.animQueue.length = 0; return W.BattleSystem.settlePending(st); };

  // A 测试战斗：毒花一刀把上限削到 0，测试模式「生命恢复」按削减后上限救不回
  {
    const { b, m, a } = await mk(true, 1000);
    out.A0 = snap(b, a); hit(m, a); out.A1 = snap(b, a);
    out.A1drain = drain(b); out.A2 = snap(b, a);
    hit(m, a); out.A3 = snap(b, a);
    out.A_mavica = { skills: (m.skills || []).map(s => s.name), name: m.name };
  }
  // B 副本：分三刀削到 0，动画收口后正常判负（最后一名玩家角色被杀死）
  {
    const { b, m, a } = await mk(false, 60);
    out.B0 = snap(b, a); hit(m, a); out.B1 = snap(b, a);
    hit(m, a); out.B2 = snap(b, a); hit(m, a); out.B3 = snap(b, a);
    out.B_settle = drain(b); out.B4 = snap(b, a);
    try { await W.BattleSystem.returnHall(st); } catch (e) { out.B_retErr = String(e); }
    out.B_hall = { view: st.view, battle: !!st.battle,
      chars: st.chars.slice(0, 3).map(c => ({ id: c.id, hp: c.hp,
        statsMaxHp: c.stats.maxHp, lost: c.maxHpLost, base: c.maxHpBase })) };
  }
  // C 测试战斗：上限未归零被恢复、退出再进重建为原上限、无标记残留
  {
    const { b, m, a } = await mk(true, 60);
    hit(m, a); out.C1 = snap(b, a);
    b.animQueue.length = 0; W.BattleSystem.checkDefeat(st); out.C2 = snap(b, a);
    await W.BattleSystem.retreat(st);
    const { b: b2, a: a2 } = await mk(true, 60);
    out.C3 = snap(b2, a2);
  }
  return out;
})()`;

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const boot = await page.evaluate(() => ({
      build: document.querySelector('meta[name="game-build"]')?.content || "",
      cap: window.CharacterProgression?.maxLevel,
    }));
    const O = await page.evaluate(CHAIN);

    ck("A1 测试战斗：毒花一刀把罗卡尔生命最大值削到 0、hp=0、写「立即死亡」、state.chars 上限原值",
      O.A0.maxHp === 124 && O.A1.maxHp === 0 && O.A1.hp === 0
      && O.A1.statsMaxHp === 0 && O.A1.lost === 124 && O.A1.base === 124
      && O.A1.charMaxHp === 124 && O.A1.charHp === 124
      && O.A1.logs.some(x => x.includes("生命最大值降至0，立即死亡")), O.A1);
    ck("A2 测试战斗：归零即死压过「测试模式·生命恢复」，救不回、不判负（628 口径）",
      O.A2.hp === 0 && O.A2.maxHp === 0 && !O.A2.pendingDefeat
      && !O.A2.defeat && !O.A2.failed && O.A_mavica.skills.includes("削命毒花"), O.A2);
    ck("A3 测试战斗：被打的是罗卡尔（最后一名/唯一玩家角色），死透后仍不进胜负结算",
      O.A3.hp === 0 && !O.A3.pendingDefeat && !O.A3.defeat
      && O.A3.charMaxHp === 124, O.A3);

    ck("B1 副本：毒花分刀真实削上限 124→64→4→0，hp 同步收敛",
      O.B0.maxHp === 124 && O.B1.maxHp === 64 && O.B1.hp === 64
      && O.B2.maxHp === 4 && O.B2.hp === 4
      && O.B3.maxHp === 0 && O.B3.hp === 0
      && O.B3.lost === 124 && O.B3.base === 124, O.B3);
    ck("B2 副本：死亡浮字播完后 settlePending 置 defeat=true、写「全军覆没」，能杀死最后一名玩家角色",
      O.B_settle === true && O.B4.defeat === true && O.B4.failed === true
      && O.B4.locked === true
      && O.B4.logs.some(x => x.includes("全军覆没")), O.B4);
    ck("B3 副本失败回大厅：state.chars 生命最大值全为原值、hp 回满、无 lost/base 残留",
      O.B_hall.view === "hall" && !O.B_hall.battle
      && O.B_hall.chars.every(c => c.lost === undefined && c.base === undefined)
      && O.B_hall.chars.find(c => c.id === "lokar").statsMaxHp === 124
      && O.B_hall.chars.find(c => c.id === "lokar").hp === 124, O.B_hall);

    ck("C1 测试战斗：上限未归零时恢复为削减后上限、不回写 maxHpBase（本场战斗无法恢复）",
      O.C1.maxHp === 64 && O.C1.base === 124 && O.C1.charMaxHp === 124
      && O.C2.maxHp === 64, { C1: O.C1, C2: O.C2 });
    ck("C2 测试战斗：撤退回大厅再开新战斗，ally 重建为 124 且无削减标记（不永久减少）",
      O.C3.maxHp === 124 && O.C3.statsMaxHp === 124
      && O.C3.lost === undefined && O.C3.base === undefined
      && O.C3.charMaxHp === 124, O.C3);

    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("E1 真实链零 JS 错误 / 版本戳 670",
      bad.length === 0 && boot.build === "20260915-685", { errors: bad.slice(0, 4), build: boot.build, cap: boot.cap });

    console.log(`\n632 削命毒花击败与上限持久化真实浏览器实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
