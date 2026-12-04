// 382 【装甲运输车·增援部队】10% 血复活 3 名队友 → 结算卡关，真实浏览器回归。
//   A 10% 血只复活付得起的 1 名，车正规阵亡结算，胜利界面可点；
//   B 满血复活全部死者、按 10%/名扣血（正常路径不退化）；
//   C 车死亡后不误报胜利（还有存活敌人时）；
//   D 零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle, collectErrors } =
  require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, total = 0;
const T = (name, cond, extra) => {
  total += 1; if (cond) pass += 1;
  console.log(`${cond ? "✅" : "❌"} ${name}` + (cond ? "" : `  ← ${JSON.stringify(extra || {})}`));
  return !!cond;
};

function addDeadFoes(count) {
  return `(count => {
    const st = window.state, b = st.battle, e = b.enemies[0];
    b.animQueue = []; b.locked = false;
    b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
    e.ai = "ruins_carrier"; e.name = "装甲运输车";
    e.hp = 50; e.maxHp = 500; e.block = 0;
    e.stats = { attack: 44, magic: 30, speed: 30, handLimit: 4 };
    e.hand = [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }];
    e.deck = []; e.discard = [];
    const base = b.enemies[1] || e;
    base.ai = ""; base.hp = 100; base.maxHp = 100;
    for (let i = 0; i < count; i += 1) {
      const u = JSON.parse(JSON.stringify(base));
      u.uid = "dead-" + i; u.name = "援军" + (i + 1);
      u.hp = 0; u.maxHp = 100; u.side = "enemy";
      u.hand = []; u.deck = []; u.discard = [];
      u.ai = ""; u.skills = [];
      b.enemies.push(u);
    }
    b.activeUid = e.uid; b.phase = 1;
    st.log = [];
    // 测试战斗（b.test）按既有设计不走 discardDeadHands，故用 spy 直接证明
    // reinforce 确实调用了正规阵亡 / 结束判定，而不是把 hp 夹到 0 就丢下。
    window.__382spy = { defeat: 0, end: 0 };
    const d0 = window.BattleSystem.checkDefeat, e0 = window.BattleSystem.checkEnd;
    window.BattleSystem.checkDefeat = function (...a) {
      window.__382spy.defeat += 1; return d0.apply(this, a);
    };
    window.BattleSystem.checkEnd = function (...a) {
      window.__382spy.end += 1; return e0.apply(this, a);
    };
    window.render?.();
    return { carrierHp: e.hp, dead: b.enemies.filter(u => u.hp <= 0 && u !== e).length };
  })(${count})`;
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  try {
    await startRegressionBattle(page);
    const setup = await page.evaluate(addDeadFoes(3));
    T("A0 场景：车 50/500 血、3 名阵亡友军", setup.carrierHp === 50 && setup.dead === 3, setup);

    const rein = await page.evaluate(() => {
      const st = window.state, b = st.battle, e = b.enemies[0];
      window.RuinsEliteSkills.prepare(st, e, null);
      return {
        carrierHp: e.hp,
        revived: b.enemies.filter(u => u.uid.startsWith("dead-") && u.hp > 0).length,
        stillDead: b.enemies.filter(u => u.uid.startsWith("dead-") && u.hp <= 0).length,
        hand: e.hand.length,
        spy: { ...window.__382spy },
        pendingVictory: !!b.pendingVictory,
        logs: (st.log || []).slice(0, 4).map(String),
      };
    });
    T("A1 只剩 10% 血时只复活 1 名（不再一次复活 3 名）",
      rein.revived === 1 && rein.stillDead === 2, rein);
    T("A2 车被自己的代价扣到 0 血，日志写明剩余未复活",
      rein.carrierHp === 0 && rein.logs.some(s => s.includes("剩余2名")), rein);
    T("A3 车死亡显式调用 checkDefeat + checkEnd 正规结算（spy 各 ≥1）",
      rein.spy.defeat >= 1 && rein.spy.end >= 1, rein);
    T("C1 还有存活敌人时不误报胜利", !rein.pendingVictory, rein);

    // 全灭 → 胜利界面必须可点、点击后真的离开战斗
    const win = await page.evaluate(async () => {
      const st = window.state, b = st.battle;
      b.animQueue = [];
      b.enemies.forEach(u => { u.hp = 0; });
      window.BattleSystem.checkEnd(st);
      await new Promise(r => setTimeout(r, 1100));
      return {
        victoryScreen: !!b.victoryScreen,
        ready: !!document.querySelector(".victory-screen.ready"),
        buttons: [...document.querySelectorAll(".victory-screen button")].map(el => ({
          text: el.textContent.trim(), disabled: el.disabled,
        })),
      };
    });
    T("A4 全灭后胜利结算界面出现且有可点按钮",
      win.victoryScreen && win.ready
      && win.buttons.length === 1 && win.buttons[0].disabled === false, win);
    const btn = page.locator(".victory-screen.ready button").first();
    if (await btn.count()) {
      await btn.evaluate(el => el.click());
      await page.waitForTimeout(1100);
    }
    const after = await page.evaluate(() => ({
      view: window.state.view, battle: !!window.state.battle,
    }));
    T("A5 真实点击「继续」能离开战斗，不再卡关",
      after.view === "hall" && !after.battle, after);

    // 正常路径：满血车复活全部 3 名，按每名 10% 扣血，车不死
    const page2 = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors2 = collectErrors(page2);
    await startRegressionBattle(page2);
    const normal = await page2.evaluate(addDeadFoes(3));
    const full = await page2.evaluate(() => {
      const st = window.state, b = st.battle, e = b.enemies[0];
      e.hp = 500; e.maxHp = 500;
      window.RuinsEliteSkills.prepare(st, e, null);
      return {
        carrierHp: e.hp,
        revived: b.enemies.filter(u => u.uid.startsWith("dead-") && u.hp > 0).length,
        logs: (st.log || []).slice(0, 3).map(String),
      };
    });
    T("B1 满血时仍复活全部 3 名、每名扣 50 点（350 血）",
      full.revived === 3 && full.carrierHp === 350, full);
    T("B2 满血路径日志不写「剩余」", !full.logs.some(s => s.includes("剩余")), full);
    T("D1 两张页面全程零 JS 错误",
      errors.length === 0 && errors2.length === 0,
      { a: errors.slice(0, 2), b: errors2.slice(0, 2) });
    await page2.close();
  } catch (e) {
    console.error("382 装甲车实机异常", e.stack);
    T("FATAL 未抛异常", false, { message: e.message });
  } finally {
    await browser.close();
  }
  console.log(`382 装甲运输车增援结算 · 实机  通过 ${pass} / ${total}`);
  if (pass !== total) process.exit(1);
})();
