// 393 严格检查：所有 AOE 牌的「虚拟牌形态」打到带【半魅魔血】的星野海一时，
// 交牌弹窗挂起后后续目标会不会被吞（断续 BUG）。
//
// 夹具与 test-aoe-halfblood-continuation-live.js（26/26）完全一致：4 名真实
// 友方、真实 useCard / useVirtualKill 链路、真实点击「不交」按钮，不手写
// b.locked，不改 activeUid / phase（交牌 UI 只在玩家侧渲染）。
// 静态卡池 5 张实体 AOE 牌已由 26/26 覆盖；本脚本把同样的牌以虚拟牌形态
// （virtual:true + _skipHandMove，或走 BattleSystem.useVirtualKill）再跑一遍。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { openGame, startFreshGame, dismissOpeningStory } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

const ALLY_IDS = ["lokar", "besta_doll", "manny", "elrana"];
const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "OK" : "FAIL"} ${name}${detail !== undefined ? " — " + JSON.stringify(detail) : ""}`);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function enterBattle4(page) {
  await startFreshGame(page);
  await dismissOpeningStory(page);
  await page.evaluate(ids => {
    window.state.hallModal = "testBattle";
    window.state.testAllies = ids;
    window.render();
  }, ALLY_IDS);
  await page.locator("[data-start-test-battle]").waitFor({ state: "visible" });
  await page.evaluate(() => {
    window.state.testEnemies = [0, 1];
    window.GameAssets.preloadBattle = async () => {};
    window.state.settings.battleSpeed = 2;
    window.BattleFX.playBattleStart = callback => callback?.();
    window.BattleLines.intro = () => 0;
    window.render();
  });
  await page.locator("[data-start-test-battle]").click();
  await page.locator(".battle-screen").waitFor({ state: "visible" });
  await page.evaluate(() => {
    const battle = window.state.battle;
    window.state.settings.battleSpeed = 1;
    battle.animQueue = [];
    battle.locked = false;
    battle.phase = 4;
    battle.activeUid = battle.allies[0].uid;
    window.render();
    window.BattleEffects.recover(window.state);
  });
}

const ENUM_AOE = `(() => {
  const out = [], seen = new Set();
  const push = c => {
    if (!c || !c.name || seen.has(c.name)) return;
    seen.add(c.name);
    const group = !!(c.sweep || c.allTargets || c.aoeLineShown || c.demonInvasion);
    if (group) out.push(c.name);
  };
  ["marketCards", "eliteCards", "baseDeck", "cardCodex"].forEach(k => {
    const arr = window.GameData?.[k];
    if (Array.isArray(arr)) arr.forEach(push);
  });
  return out;
})()`;

const setupTpl = `(() => {
  const st = window.state, b = st.battle;
  const kaiichi = b.allies[0];
  kaiichi.name = "星野海一";
  kaiichi.ref = "hoshino_kaiichi";
  kaiichi.skills = [{ name: "半魅魔血", type: "trigger", icon: "🔵",
    text: "当你受到生命值伤害后，你摸3张牌，然后可以选择至多3张手牌并将这些牌交给一名其他友方角色。" }];
  b.allies.forEach(u => {
    u.hand = [];
    u.hp = 300; u.maxHp = 300;
    u.stats = Object.assign({}, u.stats, { handLimit: 99 });
  });
  const caster = b.enemies[0];
  caster.name = "AOE施法者";
  caster.hp = 999; caster.maxHp = 999;
  caster.stats = Object.assign({}, caster.stats, { attack: 6, magic: 6 });
  caster.hand = [];
  b.locked = false;
  b.kaiichiShare = null; b.kaiichiShareQueue = null; b.kaiichiShareScheduled = false;
  b.demonInvasionResume = null; b.reactionQueue = null;
  b.manualDodge = null; b.manualDodgeResume = null;
  b.animQueue = [];
  if (window.BattleLog && window.BattleLog.clear) window.BattleLog.clear(st);
  window.render();
  return { allies: b.allies.map(u => u.name), enemies: b.enemies.map(u => u.name) };
})()`;

const playTpl = (cardName, viaVirtualKill) => `(() => {
  const st = window.state, b = st.battle;
  const pool = ["marketCards", "eliteCards", "baseDeck", "cardCodex"]
    .reduce((acc, k) => acc.concat(Array.isArray(window.GameData?.[k]) ? window.GameData[k] : []), []);
  const src = pool.find(c => c.name === ${JSON.stringify(cardName)});
  if (!src) return { error: "card not found: " + ${JSON.stringify(cardName)} };
  const card = Object.assign({}, src, {
    noIntentCost: true, _playedFromHand: true,
    virtual: true, _skipHandMove: true, generatedBySkill: "393虚拟AOE审计",
  });
  const caster = b.enemies[0];
  window.__hpBefore = b.allies.map(u => ({ name: u.name, hp: u.hp }));
  if (${JSON.stringify(!!viaVirtualKill)}) {
    window.BattleSystem.useVirtualKill(st, caster, b.allies[0], card);
  } else {
    window.BattleSystem.useCard(st, caster, b.allies[0], card);
  }
  return { ok: true };
})()`;

const snapTpl = `(() => {
  const b = window.state && window.state.battle;
  if (!b) return null;
  return {
    locked: !!b.locked,
    share: !!(b.kaiichiShare || (b.kaiichiShareQueue && b.kaiichiShareQueue.length)),
    animating: !!window.BattleEffects?.animating,
    queue: (b.animQueue || []).length,
    resuming: !!(b.demonInvasionResume || (b.reactionQueue && b.reactionQueue.length)
      || b.manualDodgeResume || b.ghoulSwarmResume),
    hp: b.allies.map(u => ({ name: u.name, hp: u.hp })),
  };
})()`;

async function waitIdle(page, ms = 15000) {
  await page.waitForFunction(() => {
    const b = window.state && window.state.battle;
    if (!b) return true;
    return !window.BattleEffects?.animating && !(b.animQueue || []).length
      && !b.demonInvasionResume && !(b.reactionQueue || []).length;
  }, null, { timeout: ms }).catch(() => {});
}

async function runCard(page, name, viaVirtualKill) {
  const tag = `[${name}${viaVirtualKill ? "/useVirtualKill" : "/虚拟牌"}]`;
  const names = await page.evaluate(setupTpl);
  if (names.allies.length < 4) { check(`${tag} 4 名真实友方`, false, names); return; }
  const played = await page.evaluate(playTpl(name, viaVirtualKill));
  if (played.error) { check(`${tag} 找到卡牌`, false, played); return; }

  let sawShare = false;
  for (let i = 0; i < 40; i++) {
    const s = await page.evaluate(snapTpl);
    if (s && s.share) { sawShare = true; break; }
    await sleep(120);
  }
  await waitIdle(page, 8000);
  const afterPlay = await page.evaluate(snapTpl);
  check(`${tag} A1 半魅魔血触发（交牌挂起）`, sawShare,
    { share: afterPlay?.share, locked: afterPlay?.locked });

  let clicked = false;
  if (afterPlay?.share) {
    const skip = page.locator("[data-kaiichi-share-skip]").first();
    if (await skip.count() && await skip.isVisible().catch(() => false)) {
      await skip.click(); clicked = true;
    }
  }
  check(`${tag} A2 真实点击「不交」`, clicked, { clicked });

  for (let i = 0; i < 60; i++) {
    const s = await page.evaluate(snapTpl);
    if (s && !s.share && !s.locked && !s.animating && !s.queue && !s.resuming) break;
    await sleep(150);
  }
  await waitIdle(page, 8000);
  await sleep(600);
  await waitIdle(page, 8000);
  const final = await page.evaluate(snapTpl);
  const before = await page.evaluate("window.__hpBefore || []");
  const damaged = (final?.hp || []).map((h, i) => ({
    name: h.name, took: before[i] ? before[i].hp - h.hp : null,
  }));
  check(`${tag} A3 交牌后解除锁定且无残留队列`,
    final && !final.share && !final.locked && !final.animating && !final.queue,
    { share: final?.share, locked: final?.locked, queue: final?.queue });
  const rest = damaged.slice(1);
  check(`${tag} A4 后续 3 个目标全部结算（未被吞）`,
    rest.length === 3 && rest.every(d => d.took > 0), { rest });
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const errors = [];
  const p0 = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await openGame(p0);
  await enterBattle4(p0);
  const aoe = await p0.evaluate(ENUM_AOE);
  await p0.close();
  console.log("枚举 AOE 牌:", JSON.stringify(aoe));
  check("枚举到 5 张 AOE 牌", aoe.length === 5, { count: aoe.length });

  for (const name of aoe) {
    for (const via of [false, true]) {
      const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
      page.on("pageerror", e => errors.push(e.message));
      page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
      await openGame(page);
      await enterBattle4(page);
      await runCard(page, name, via);
      await page.close();
    }
  }
  const bad = errors.filter(t => !/favicon|ResizeObserver/.test(t));
  check("全程零 JS 错误", bad.length === 0, bad.slice(0, 3));
  await browser.close();
  const fail = results.filter(r => !r.ok);
  console.log(`393 虚拟 AOE × 半魅魔血  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
