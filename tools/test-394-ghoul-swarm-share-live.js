// 394 实机回归：【群尸齐攻】2 / 3 / 4 名队友 × 【半魅魔血】/【心血之咒】
//
// 用户口径：检查群尸齐攻 2-4 人对半魅魔血和心血之咒有没有 BUG。
// 缺陷（394 修复前）：群尸齐攻的虚拟杀挂在 prepareSlash（主杀伤害之前）同步结算，
// 第一段命中带【半魅魔血】的目标立刻置 battle.locked，主杀被攻击流程的
// `if (checkDefeat || battle.locked) return` 整段吞掉，385 续算链只补剩余队友、
// 不补主杀 —— 2/3/4 人各少 1 段伤害（12/18/24，应为 18/24/30）。
// 【心血之咒】不置锁，修复前即全绿，本脚本作为对照一并守住不退化。
//
// 环境：真实浏览器 + 真实 useCard / useVirtualKill + 真实动画 drain +
// 真实点击「不交」按钮（渲染时机未到时用产品 API 兜底并记录）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const {
  openGame, startFreshGame, dismissOpeningStory, collectErrors,
} = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

const ALLY_IDS = ["lokar", "besta_doll", "manny", "elrana"];
const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail !== undefined ? " — " + JSON.stringify(detail) : ""}`);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function enterBattle(page, nEnemies) {
  await startFreshGame(page);
  await dismissOpeningStory(page);
  await page.evaluate(({ ids, n }) => {
    window.state.hallModal = "testBattle";
    window.state.testAllies = ids;
    window.state.testEnemies = Array.from({ length: n }, (_, i) => i);
    window.render();
  }, { ids: ALLY_IDS, n: nEnemies });
  await page.locator("[data-start-test-battle]").waitFor({ state: "visible" });
  await page.evaluate(() => {
    window.GameAssets.preloadBattle = async () => {};
    window.state.settings.battleSpeed = 2;
    window.BattleFX.playBattleStart = cb => cb?.();
    window.BattleLines.intro = () => 0;
    window.render();
  });
  await page.locator("[data-start-test-battle]").click();
  await page.locator(".battle-screen").waitFor({ state: "visible" });
  await page.evaluate(() => {
    const b = window.state.battle;
    window.state.settings.battleSpeed = 1;
    b.animQueue = []; b.locked = false; b.phase = 4;
    b.activeUid = b.allies[0].uid;
    b.allies.concat(b.enemies).forEach(u => (u.hand || []).forEach(c => delete c._pendingDraw));
    window.render(); window.BattleEffects.recover(window.state);
  });
}

const SETUP = (mode, mates) => `(() => {
  const W = window, st = W.state, b = st.battle;
  const t = b.allies[0];
  t.name = ${JSON.stringify(mode === "halfblood" ? "星野海一" : "希特威")};
  t.ref = ${JSON.stringify(mode === "halfblood" ? "hoshino_kaiichi" : "hitwell")};
  t.id = ${JSON.stringify(mode === "halfblood" ? "hoshino_kaiichi" : "hitwell")};
  t.skills = [{ name: ${JSON.stringify(mode === "halfblood" ? "半魅魔血" : "心血之咒")},
    type: "trigger", icon: "🔵", text: "受击测试" }];
  t.hand = []; t.block = 0; t.hp = 300; t.maxHp = 300;
  t.stats = { ...(t.stats || {}), handLimit: 99, attack: 10, magic: 10 };
  // 摸牌堆固定为纯杀牌：半魅魔血摸到的牌不会自动打出【闪】
  t.deck = Array.from({ length: 40 }, () => ({
    name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }));
  t.discard = [];
  b.allies.slice(1).forEach(u => {
    u.skills = []; u.ref = ""; u.id = ""; u.hand = [];
    u.hp = 300; u.maxHp = 300; u.block = 0;
    u.stats = { ...(u.stats || {}), handLimit: 99 };
  });
  const base = b.enemies[0];
  const boss = {
    ...base, uid: "boss394", name: "被合体的食尸鬼少女们", side: "enemy",
    ai: "tenri_merged_ghouls", id: "tenri_merged_ghouls",
    hp: 500, maxHp: 500, block: 0,
    stats: { ...(base.stats || {}), attack: 6, magic: 6, speed: 99, handLimit: 4 },
    hand: [], deck: [], discard: [], skills: [], statuses: [],
  };
  const mate = i => ({
    ...base, uid: "mate394_" + i, name: "队友" + i, side: "enemy", ai: "", id: "",
    hp: 500, maxHp: 500, block: 0,
    stats: { ...(base.stats || {}), attack: 6, magic: 6, speed: 50, handLimit: 4 },
    hand: [], deck: [], discard: [], skills: [], statuses: [],
  });
  b.enemies = [boss];
  for (let i = 1; i <= ${mates}; i++) b.enemies.push(mate(i));
  b.locked = false; b.animQueue = []; b.played = [];
  b.kaiichiShare = null; b.kaiichiShareQueue = null; b.kaiichiShareScheduled = false;
  b.ghoulSwarmResume = null; b.reactionQueue = null; b.demonInvasionResume = null;
  b.manualDodge = null; b.manualDodgeResume = null; b.counterTrigger = null;
  b.counterTriggerQueue = null; b.thunderHammer = null;
  b.pendingVictory = false; b.victoryScreen = false; b.defeat = false;
  b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
  b.phase = 4; b.activeUid = b.allies[0].uid; b.turn = 7;
  st.log = []; st.battleLog = [];
  window.__394logs = [];
  const orig = W.BattleLog?.add;
  if (orig) W.BattleLog.add = function (...a) {
    window.__394logs.push(String(a[1] ?? a[0])); return orig.apply(this, a);
  };
  W.render?.();
  return { allies: b.allies.length, enemies: b.enemies.length, hp: t.hp };
})()`;

const PLAY = `(() => {
  const W = window, st = W.state, b = st.battle, boss = b.enemies[0];
  const card = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack",
    _playedFromHand: true, noIntentCost: true };
  boss.hand = [card];
  window.__hpBefore = b.allies[0].hp;
  W.BattleSystem.useCard(st, boss, b.allies[0], card);
  return { hpSync: b.allies[0].hp, locked: !!b.locked,
    share: !!(b.kaiichiShare || b.kaiichiShareQueue?.length),
    resume: !!b.ghoulSwarmResume, animQueue: (b.animQueue || []).length };
})()`;

const SNAP = `(() => {
  const W = window, st = W.state, b = st.battle;
  if (!b) return { battle: false };
  return {
    hp: b.allies[0].hp, locked: !!b.locked,
    share: !!(b.kaiichiShare || b.kaiichiShareQueue?.length),
    activeShare: !!b.kaiichiShare, queueLen: (b.kaiichiShareQueue || []).length,
    resume: !!b.ghoulSwarmResume, reactionQueue: (b.reactionQueue || []).length,
    animQueue: (b.animQueue || []).length,
    animating: !!W.BattleEffects?.animating, draining: !!W.BattleEffects?.draining,
    logs: (window.__394logs || []).slice(),
  };
})()`;

// 驱动真实动画 drain：render() 会调 BattleEffects.drain，逐个消费 animQueue。
// 交牌提示条由 shareVisible 判据把守：必须 animQueue 空且 animating/draining
// 都落回 false 才渲染，故 drain 结束后要再等一小段并重绘一次。
async function driveDrain(page, rounds = 60) {
  await page.evaluate(async n => {
    const W = window, b = W.state.battle;
    for (let i = 0; i < n && (b.animQueue || []).length; i++) {
      W.render?.(); await new Promise(r => setTimeout(r, 100));
    }
    await new Promise(r => setTimeout(r, 650));
    W.render?.();
  }, rounds);
  await sleep(300);
}

async function solveShares(page) {
  let realClicks = 0, apiFallbacks = 0, resolved = 0;
  for (let i = 0; i < 20; i++) {
    const s = await page.evaluate(SNAP);
    if (s.battle === false) break;
    if (!s.share && !s.locked && !s.resume && !s.reactionQueue && !s.animQueue) break;
    await driveDrain(page);
    // 只有队列、尚未激活提示时先激活（finishShare 会逐个 scheduleShare）
    await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      if (!b.kaiichiShare && (b.kaiichiShareQueue || []).length) {
        W.HoshinoSkills?.activateShare?.(st);
        W.render?.();
      }
    });
    const cur = await page.evaluate(SNAP);
    if (!cur.activeShare) { await sleep(200); continue; }
    const skip = page.locator("[data-kaiichi-share-skip]").first();
    if (await skip.count() && await skip.isVisible().catch(() => false)) {
      await skip.click(); realClicks += 1;
    } else {
      // 提示条渲染时机未到：走按钮背后的同一个产品 API，不跳过这次结算
      await page.evaluate(async () => {
        const W = window, st = W.state;
        await W.BattleSystem?.resolveKaiichiShare?.(st, null, () => W.render?.());
      });
      apiFallbacks += 1;
    }
    resolved += 1;
    await sleep(300);
  }
  await driveDrain(page);
  return { realClicks, apiFallbacks, resolved };
}

async function runOne(browser, mode, mates) {
  const tag = `[${mode === "halfblood" ? "半魅魔血" : "心血之咒"}/${mates}人]`;
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  await openGame(page);
  await enterBattle(page, Math.min(4, mates + 1));
  const setup = await page.evaluate(SETUP(mode, mates));
  check(`${tag} A0 4 名真实友方 + ${mates} 名队友的群尸齐攻场景`,
    setup.allies === 4 && setup.enemies === mates + 1 && setup.hp === 300, setup);
  const play = await page.evaluate(PLAY);
  const solved = await solveShares(page);
  await sleep(300);
  await driveDrain(page);
  const fin = await page.evaluate(SNAP);
  const logs = fin.logs || [];
  const virtual = logs.filter(t => /视为使用一张虚拟/.test(t)).length;
  const blood = logs.filter(t => /半魅魔血令其/.test(t)).length;
  const curse = logs.filter(t => /触发心血之咒/.test(t)).length;
  const damageSegments = logs.filter(t => /的杀（普攻）对.*造成\d+伤害/.test(t)).length;
  const took = (await page.evaluate("window.__hpBefore || 0")) - fin.hp;
  const expect = (mates + 1) * 6;

  check(`${tag} A1 主杀 + ${mates} 段虚拟杀全部落地（${expect} 点）`,
    took === expect && damageSegments === mates + 1,
    { took, expect, damageSegments, play });
  check(`${tag} A2 虚拟杀战报 ${mates} 段，不多不少`, virtual === mates, { virtual });
  check(`${tag} A3 ${mode === "halfblood" ? "半魅魔血" : "心血之咒"}逐段触发 ${mates + 1} 次`,
    mode === "halfblood" ? blood === mates + 1 && curse === 0
      : curse === mates + 1 && blood === 0,
    { blood, curse });
  check(`${tag} A4 交牌弹窗全部解决、锁定解除`,
    !fin.share && !fin.locked, { share: fin.share, locked: fin.locked, solved });
  check(`${tag} A5 无残留续算 / 反应队列 / 动画`,
    !fin.resume && !fin.reactionQueue && !fin.animQueue,
    { resume: fin.resume, reactionQueue: fin.reactionQueue, animQueue: fin.animQueue });
  check(`${tag} A6 全程零 JS 错误`, errors.length === 0, errors.slice(0, 2));
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    for (const mode of ["halfblood", "curse"]) {
      for (const mates of [2, 3, 4]) await runOne(browser, mode, mates);
    }
  } finally { await browser.close(); }
  const fail = results.filter(r => !r.ok);
  console.log(`394 群尸齐攻 × 半魅魔血 / 心血之咒 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
