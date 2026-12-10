// 450【鬼舞辻无零】「技能描述 ↔ 实际效果」逐句对照实机。
// 真实浏览器：解锁 → 编队 → 测试战斗（真实参战单位），逐条把 skills[].text 拆成
// 可观测断言，用真实伤害链 / 准备阶段 / DOM 按钮 / 阵亡链验收；并截下游戏内
// 「尸鬼进化」技能图标（角色详情技能页 + 战斗单位技能栏）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const OUT = {
  skills: "/data/workspace/无零三技能图标-技能页.png",
  one: "/data/workspace/尸鬼进化技能图标-单条.png",
  battle: "/data/workspace/尸鬼进化技能图标-战斗技能栏.png",
};
let pass = 0, fail = 0;
const check = (name, ok, extra) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { fail += 1; console.log(`❌ ${name}${extra !== undefined ? "  ← " + JSON.stringify(extra) : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  let desc = [];
  try {
    await HELP.openGame(page);
    await HELP.startFreshGame(page);
    await HELP.dismissOpeningStory(page);
    await HELP.openTestBattle(page);
    await page.evaluate(() => {
      const st = window.state;
      const m = (st.chars || []).find(c => c.id === "muzan");
      if (m) m.locked = false;
      st.party = ["muzan"]; st.testAllies = ["muzan"]; st.testEnemies = [0];
      window.GameAssets.preloadBattle = async () => {};
      st.settings.battleSpeed = 2;
      window.BattleFX.playBattleStart = cb => cb?.();
      window.BattleLines.intro = () => 0;
      window.render?.();
    });
    await page.locator("[data-start-test-battle]").click();
    await page.locator(".battle-screen").waitFor({ state: "visible" });
    await page.waitForTimeout(300);

    desc = await page.evaluate(() => window.GameDataMuzan.characters[0].skills.map(s => ({
      name: s.name, type: s.type, icon: s.icon, text: s.text,
    })));
    check("描述读取：3 条技能文本与 type/icon 单一真相源可取",
      desc.length === 3 && desc.every(d => d.text && d.icon), desc.map(d => d.name));

    // ── 截图：真实游戏内「↑」图标（先截，避免之后的诊断注入污染 UI）──
    // render() 在战斗动画 drain / renderFrozen 期间会被整体跳过，DOM 会停留在
    // 敌方回合的技能栏。先等动画链真正空闲，再锁战斗并强制重绘。
    await page.waitForFunction(() => {
      const W = window, b = W.state?.battle;
      return !W.BattleEffects?.animating && !W.BattleEffects?.draining
        && !W.BattleEffects?.renderFrozen && !(b?.animQueue?.length);
    }, { timeout: 20000 });
    const activeName = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const m = (b.allies || []).find(u => u.ref === "muzan");
      // 敌方 AI 是异步回合链：锁住战斗避免它把 activeUid 抢回敌人。
      b.locked = true; b.thinkingUid = null; b.phase = 4;
      b.activeUid = m?.uid || b.allies?.[0]?.uid;
      st.infoUnit = null; st.infoTab = "stats";
      W.render?.();
      if (![...document.querySelectorAll(".active-info button.skill em")]
        .some(e => e.textContent?.includes("尸鬼进化"))) W.renderViewOnly?.();
      return { active: W.BattleSystem.active(b)?.name,
        dom: [...document.querySelectorAll(".active-info button.skill em")].map(e => e.textContent?.trim()) };
    });
    await page.waitForTimeout(120);
    const battleBar = await page.evaluate(() => {
      const bar = document.querySelector(".active-info .skill-list.active-skills");
      const btns = [...(bar?.querySelectorAll("button.skill") || [])]
        .map(b => ({ icon: b.querySelector("span")?.textContent?.trim(), name: b.querySelector("em")?.textContent?.trim() }));
      return { exists: !!bar, btns };
    });
    check("图标实机：战斗单位技能栏渲染出 ⭐ / 🔵 / ↑ 三个技能图标",
      activeName.active === "鬼舞辻无零" && battleBar.exists
      && ["⭐", "🔵", "↑"].every(i => battleBar.btns.some(b => b.icon === i))
      && ["尸鬼术血刺", "尸鬼术血墙", "尸鬼进化"].every(n => battleBar.btns.some(b => b.name === n)),
      { activeName, ...battleBar });
    if (battleBar.exists) {
      await page.locator(".active-info .skill-list.active-skills")
        .screenshot({ path: OUT.battle });
    }
    await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      const m = (b.allies || []).find(u => u.ref === "muzan");
      st.infoUnit = m?.uid || b.allies?.[0]?.uid;
      st.infoTab = "skills";
      W.render?.();
    });
    await page.waitForTimeout(350);
    const panel = await page.evaluate(() => {
      const rows = [...document.querySelectorAll(".info-popup .skill-detail")]
        .map(el => ({ icon: el.querySelector("button.skill span")?.textContent?.trim(),
          name: el.querySelector("button.skill em")?.textContent?.trim(),
          text: el.querySelector("p")?.textContent?.trim() }));
      return { popup: !!document.querySelector(".info-popup"), rows };
    });
    check("图标实机：角色详情「技能」页签逐条显示 ↑ 尸鬼进化与描述原文",
      panel.popup && panel.rows.some(r => r.icon === "↑" && r.name === "尸鬼进化"
        && r.text === desc[2].text), panel);
    if (panel.popup) {
      // 只截技能列表区（图标 + 名称 + 描述），不把角色立绘带进交付图。
      await page.locator(".info-popup section").screenshot({ path: OUT.skills });
      const one = page.locator(".info-popup .skill-detail").filter({ hasText: "尸鬼进化" });
      if (await one.count()) await one.first().screenshot({ path: OUT.one });
    }

    // ── 逐句对照实机 ──
    const R = await page.evaluate(async () => {
      // 整个诊断在同一同步 evaluate 内跑完：reset 解锁战斗后，异步敌方 AI
      // 没有机会插入，不会把 activeUid 抢回去干扰真实伤害链。
      const W = window, st = W.state, b = st.battle, dmg = W.BattleSystem.damage;
      const KILL = n => ({ name: n || "杀（普攻）", type: "slash", suit: "♠", scale: "attack" });
      const TACTIC = n => ({ name: n || "枪林弹雨", type: "tactic", suit: "♠", hybridAttack: true });
      const skills = ["尸鬼术血刺", "尸鬼术血墙", "尸鬼进化"].map(name => ({ name }));
      const shape = (arr, uid, data) => {
        const u = arr[0] || (arr.push({}), arr[0]);
        for (const k of ["_muzanDeathCounted", "muzanEvolutionStacks", "_muzanGrowthBase",
          "tempAttack", "tempMagic", "deathDiscarded", "ref", "name", "side", "uid",
          "hp", "maxHp", "block", "hand", "discard", "consumed", "statuses",
          "battleRelics", "skills", "stats", "deck"]) delete u[k];
        Object.assign(u, { uid }, data); arr.splice(1); return u;
      };
      const reset = (opt = {}) => {
        b.locked = false; b.animQueue = []; b._damageDepth = 0; b.phase = 4;
        b.reactionQueue = null; b.pendingVictory = false; b.pendingDefeat = false;
        b.victoryScreen = false; b.defeat = false; b.testComplete = false;
        b.failedTriggered = false; b.awaitingBloodWallUid = null;
        b.bloodWallPromptedUid = null; b.bloodWallActivatedUid = null;
        b.activeUid = "m0"; st.battleLog = []; st.log = []; st.infoUnit = null;
        const M = shape(b.allies ||= [], "m0", {
          name: "鬼舞辻无零", ref: "muzan", side: "ally", skills,
          stats: opt.stats || { attack: 20, magic: 30, speed: 10, handLimit: 99 },
          hp: opt.hp || 500, maxHp: opt.hp || 500, block: opt.block || 0,
          hand: opt.kills || [], discard: [], consumed: [], statuses: [],
          battleRelics: [], deck: Array.from({ length: 30 },
            () => ({ name: "判定", type: "slash", suit: opt.suit || "♥" })),
        });
        const E = shape(b.enemies ||= [], "e0", {
          name: "敌A", side: "enemy", hp: 500, maxHp: 500, block: 0,
          hand: opt.enemyHand || [], discard: [], consumed: [], statuses: [],
          battleRelics: [], skills: [], stats: { attack: 10, magic: 10, speed: 10, handLimit: 99 },
          deck: Array.from({ length: 30 }, () => ({ ...KILL("牌库牌"), suit: "♠" })),
        });
        b.allies.splice(1); b.enemies.splice(1);
        b.roundOrder = ["m0", "e0"]; b.roundIndex = 0;
        return { M, E };
      };
      const logText = () => (st.battleLog || []).join(" | ");
      const thorns = () => (st.battleLog || []).filter(t => /发动尸鬼术血刺/.test(String(t))).length;
      const res = {};

      // ── 血刺：文本逐句 ──
      res.thornType = { type: W.GameDataMuzan.characters[0].skills[0].type,
        noManualButton: !document.querySelector("[data-muzan-thorn-use]") };
      res.trigger = [];
      for (const [label, card, want] of [
        ["实体杀", KILL(), true], ["虚拟杀", { ...KILL(), virtual: true }, true],
        ["实体战术牌", TACTIC(), true], ["虚拟战术牌", { ...TACTIC(), virtual: true }, true],
        ["技能载荷", { name: "燃烧", type: "skill", burningTick: true }, false],
        ["状态DOT", { name: "中毒结算", type: "skill", poisonTick: true }, false],
      ]) {
        reset({ suit: "♠", enemyHand: [KILL("牌1"), KILL("牌2")] });
        dmg(st, b.allies[0], 10, "描述诊断", b.enemies[0], card);
        res.trigger.push({ label, want, got: thorns() > 0 });
      }
      {
        const { M, E } = reset({ suit: "♥" });
        const hp0 = E.hp, deck0 = M.deck.length;
        dmg(st, M, 10, "描述诊断", E, KILL());
        const judge = (b.animQueue || []).some(e => e?.type === "judgement" && e?.skill === "尸鬼术血刺");
        res.judge = { judge, deck0, deck1: M.deck.length, discard: M.discard.length };
        res.red = { magic: M.stats.magic, hp0, hp1: E.hp, hits: thorns(), log: logText().slice(0, 200) };
      }
      {
        const { M, E } = reset({ suit: "♠", block: 60 });
        dmg(st, M, 10, "描述诊断", E, KILL());
        res.armorOnly = { hp: M.hp, block: M.block, hits: thorns() };
      }
      res.black = [];
      for (const n of [2, 1, 0]) {
        const { M, E } = reset({ suit: "♠", enemyHand: Array.from({ length: n }, (_, i) => KILL("敌牌" + (i + 1))) });
        const selfHand0 = M.hand.length, enemyBefore = E.hand.length;
        dmg(st, M, 10, "描述诊断", E, KILL());
        res.black.push({ n, enemyBefore, enemyAfter: E.hand.length,
          selfDraw: M.hand.length - selfHand0, log: logText().slice(0, 160) });
      }

      // ── 血墙：文本逐句 ──
      const twoKills = [KILL("杀1"), KILL("杀2"), { name: "战术牌", type: "tactic", suit: "♥" }];
      res.wallType = { type: W.GameDataMuzan.characters[0].skills[1].type,
        skipLabel: (await (async () => {
          const { M } = reset({ kills: twoKills }); b.phase = 1;
          W.MuzanSkills.openBloodWall(st, M, b); W.render?.();
          const skip = document.querySelector("[data-muzan-wall-skip]")?.textContent?.trim();
          const use = document.querySelector("[data-muzan-wall-use]")?.textContent?.trim();
          st.infoUnit = null; return { skip, use };
        })()) };
      {
        const { M } = reset({ kills: twoKills });
        b.phase = 4;
        res.wallPhase = { promptAtPlay: W.MuzanSkills.shouldPromptBloodWall(M, b) };
        b.phase = 1;
        const p = W.MuzanSkills.previewBloodWall(M);
        b.allies.push({ uid: "m1", name: "队友", side: "ally", hp: 300, maxHp: 300,
          block: 0, hand: [], discard: [], statuses: [], skills: [],
          stats: { attack: 1, magic: 1 } });
        b.allies.push({ uid: "m2", name: "阵亡队友", side: "ally", hp: 0, maxHp: 300,
          block: 0, hand: [], discard: [], statuses: [], skills: [], stats: { attack: 1, magic: 1 } });
        W.MuzanSkills.openBloodWall(st, M, b);
        const hp0 = M.hp, blocks0 = b.allies.map(u => u.block || 0);
        const ok = W.MuzanSkills.activateBloodWall(st);
        res.wall = { ok, loss: p.loss, hp0, hp1: M.hp,
          handKills: (M.hand || []).filter(c => W.CardUtils.isKillCard(c)).length,
          handOther: (M.hand || []).filter(c => !W.CardUtils.isKillCard(c)).length,
          blocks0, blocks1: b.allies.map(u => u.block || 0), log: logText().slice(0, 240) };
      }
      {
        const { M } = reset({ kills: [] }); b.phase = 1;
        res.noKill = { can: W.MuzanSkills.previewBloodWall(M).canActivate,
          prompt: W.MuzanSkills.shouldPromptBloodWall(M, b) };
      }
      {
        const { M } = reset({ kills: [KILL()], hp: 7,
          stats: { attack: 3, magic: 4, speed: 10, handLimit: 99 } });
        b.phase = 1;
        res.lethal = { loss: W.MuzanSkills.previewBloodWall(M).loss,
          can: W.MuzanSkills.previewBloodWall(M).canActivate };
      }

      // ── 进化：文本逐句 ──
      res.evoType = { type: W.GameDataMuzan.characters[0].skills[2].type,
        icon: W.GameDataMuzan.characters[0].skills[2].icon };
      const tpl0 = JSON.stringify(st.chars.find(c => c.id === "muzan")?.stats || {});
      {
        const { M, E } = reset({ suit: "♠" });
        const a0 = M.stats.attack, m0 = M.stats.magic;
        dmg(st, E, 9999, "描述诊断", M, KILL("终结杀")); // 敌方死亡（真实伤害链）
        const afterEnemy = { a: M.stats.attack, m: M.stats.magic };
        W.MuzanSkills.afterAnyDeath(st); // 同一尸体二次调用
        const dedup = { a: M.stats.attack, m: M.stats.magic };
        b.allies.push({ uid: "m1", name: "阵亡队友", side: "ally", hp: 0, maxHp: 100,
          hand: [], discard: [], statuses: [], skills: [], stats: { attack: 1, magic: 1 } });
        W.MuzanSkills.afterAnyDeath(st); // 我方角色死亡同样计数
        res.evo = { a0, m0, afterEnemy, dedup,
          afterAlly: { a: M.stats.attack, m: M.stats.magic },
          tpl0, tpl1: JSON.stringify(st.chars.find(c => c.id === "muzan")?.stats || {}),
          separateObject: M !== st.chars.find(c => c.id === "muzan") };
      }
      {
        const { M } = reset({ suit: "♠", stats: { attack: 3, magic: 4, speed: 10, handLimit: 99 } });
        const a0 = M.stats.attack, m0 = M.stats.magic;
        W.MuzanSkills.applyGrowth(M, 1);
        res.integerBase = { a0, m0, a1: M.stats.attack, m1: M.stats.magic };
      }
      return res;
    });

    const T = desc[0], W = desc[1], G = desc[2];
    // 血刺
    check(`血刺「锁定技」：type=${T.type}、无手动发动按钮、受击自动判定`,
      T.type === "passive" && R.thornType.noManualButton && R.trigger[0].got,
      R.thornType);
    check("血刺「受到实体牌或虚拟牌造成的生命值或护甲值伤害后」：6 类载荷矩阵 + 护甲全额吸收",
      R.trigger.every(x => x.got === x.want)
      && R.armorOnly.hits === 1 && R.armorOnly.block === 50 && R.armorOnly.hp === 500,
      { trigger: R.trigger, armor: R.armorOnly });
    check("血刺「你进行判定」：真实 judgement 动画事件 + 判定牌从牌堆回收进弃牌堆",
      R.judge.judge && R.judge.deck1 === R.judge.deck0 - 1 && R.judge.discard >= 1,
      R.judge);
    check("血刺「红判对伤害来源造成等同于你魔力值的伤害」",
      R.red.hp0 - R.red.hp1 === R.red.magic && R.red.hits === 1, R.red);
    check("血刺「黑判弃置伤害来源2张牌」：2 张弃 2、1 张弃 1",
      R.black[0].enemyBefore - R.black[0].enemyAfter === 2
      && R.black[1].enemyBefore - R.black[1].enemyAfter === 1, R.black.slice(0, 2));
    check("血刺「若其没有牌，则改为你摸2张牌」",
      R.black[2].selfDraw === 2 && R.black[2].log.includes("改为摸2张牌"), R.black[2]);
    // 血墙
    check(`血墙「非锁定技」：type=${W.type}、有「跳过（不发动）」入口`,
      W.type === "active" && R.wallType.skipLabel.skip?.includes("跳过")
      && R.wallType.skipLabel.use === "发动", R.wallType);
    check("血墙「准备阶段」：仅 phase 1 弹提示，出牌阶段不弹",
      R.wallPhase.promptAtPlay === false, R.wallPhase);
    check("血墙「弃置所有【杀】牌」：2 张杀全弃、非杀手牌保留",
      R.wall.handKills === 0 && R.wall.handOther === 1, R.wall);
    check("血墙「失去等同于攻击力+魔力值的生命值」",
      R.wall.ok && R.wall.hp0 - R.wall.hp1 === R.wall.loss && R.wall.loss === 50, R.wall);
    check("血墙「我方全体角色获得等量护甲值」：存活队友各 +50、阵亡队友不加",
      R.wall.blocks1[0] - R.wall.blocks0[0] === 50
      && R.wall.blocks1[1] - R.wall.blocks0[1] === 50
      && R.wall.blocks1[2] === R.wall.blocks0[2], R.wall.blocks1);
    check("血墙「若你没有【杀】牌，此技能无法发动」",
      !R.noKill.can && !R.noKill.prompt, R.noKill);
    check("额外安全边界（描述未写）：自损会致死时拒绝发动，不制造 0 血半成品",
      R.lethal.loss === 7 && !R.lethal.can, R.lethal);
    // 进化
    check(`进化「成长技」：type=${G.type}、icon=${G.icon} 且游戏内渲染为 ↑`,
      G.type === "growth" && G.icon === "↑" && R.evoType.icon === "↑", R.evoType);
    check("进化「当场上有角色死亡后」：敌方阵亡触发、同一尸体不重复、我方阵亡同样触发",
      R.evo.afterEnemy.a === 22 && R.evo.afterEnemy.m === 33
      && R.evo.dedup.a === 22 && R.evo.dedup.m === 33
      && R.evo.afterAlly.a === 24 && R.evo.afterAlly.m === 36, R.evo);
    check("进化「攻击力和魔力基础值各+10%」：20/30 → 22/33，复利 → 24/36",
      R.evo.afterEnemy.a === 22 && R.evo.afterAlly.a === 24
      && R.evo.afterAlly.m === 36, R.evo);
    check("进化「持续本局游戏（离开副本后属性恢复原值）」：角色模板 stats 一字未动、战斗单位独立",
      R.evo.tpl0 === R.evo.tpl1 && R.evo.separateObject, R.evo);
    check("口径注记：0 级 3/4 属性下 +10% 取整后数值不变（整数属性口径的必然结果）",
      R.integerBase.a0 === 3 && R.integerBase.m0 === 4
      && R.integerBase.a1 === 3 && R.integerBase.m1 === 4, R.integerBase);

    for (const [k, p] of Object.entries(OUT)) {
      check(`截图产物 ${k}：${p.split("/").pop()}`,
        fs.existsSync(p) && fs.statSync(p).size > 1000,
        { exists: fs.existsSync(p), size: fs.existsSync(p) ? fs.statSync(p).size : 0 });
    }
    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n450 技能描述一致性实机 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
