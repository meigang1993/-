// 745 实机：模仿之音「只有实体牌造成伤害，伤害来源才视为被模仿者」+
// 四大将普雷希名字下的角色行改为技能效果（参考其他怪物）。
// 真实 publish 浏览器：NonokaLokiSkills.sourceActor/sourceLabel 直接矩阵、
// BattleSystem.damage / damage.directDamage 真实伤害链（实体 / 虚拟 / 技能载荷）、
// 萌虎跑跑交牌在实体 / 虚拟下的来源归属、选怪卡 .role-line 真实 DOM 文本。
// 出包保持停止，产物仅本地。
process.env.PLAYWRIGHT_BROWSERS_PATH = "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const sleep = ms => new Promise(r => setTimeout(r, ms));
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
      const W = window, st = W.state;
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
      const mk = (n, suit, extra = {}) => ({ name: n, suit, type: "tactic", power: 0, text: "",
        uid: "t745_" + (sq++) + "_" + Math.random().toString(36).slice(2), ...extra });
      const pool = W.GameData.enemies.ruins_sand_city || [];
      const tpl = pool.find(e => e.id === "noble_soldier") || W.GameData.testEnemies[0];
      const fresh = async () => {
        await W.BattleSetup().create(st, "ruins_sand_city", () => {},
          { test: true, allyIds: ["nonoka", "loki"], enemies: [tpl, tpl] });
        const b = st.battle;
        b.animQueue = []; b.played = []; b.shownPlayed = [];
        st.battleLog = []; st.log = []; logs = [];
        b.locked = false; b.judgement = null; b.fateEyePrompt = null;
        b.phase = 4; b.turn = 141; b.roundNo = 9; b.roundIndex = 0;
        b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
        b.pendingTargetUids = null; b.comboPartnerUid = null; b.combo = 0; b.mimicLinks = [];
        W.BattleEffects.animating = false; W.BattleEffects.draining = false;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.block = 0; u.noResponse = false; u.battleRelics = []; u.charge = 0;
          u.ai = "machine_grunt"; u.mimicUid = null; u.mimicName = null; u.usedMimic = false;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
          u.consumed = u.pileStats?.consumed || [];
        });
        b.activeUid = b.allies[0].uid;
        b.roundOrder = b.allies.concat(b.enemies).map(u => u.uid);
        return { b, A: b.allies[0], P: b.allies[1], E: b.enemies };
      };
      const mimicCard = { name: "模仿之音", type: "tactic", mimicVoice: true, _skill: true };
      const tell = (b, A, target) => W.NonokaLokiSkills.handleSpecialCard(st, A, target, mimicCard, {});
      const cards = {
        实体杀: () => W.CardUtils.cloneEntity("杀（普攻）", { suit: "♠" }),
        虚拟杀: () => W.CardUtils.cloneEntity("杀（普攻）", {
          suit: "♠", virtual: true, _skill: true, generatedBySkill: "测试生成" }),
        技能载荷: () => ({ name: "测试技能伤害", type: "skill", _skill: true, skipDamageModify: true }),
        空载荷: () => null,
      };

      // ── A 单一真相源判据矩阵 ──
      const { b, A, P } = await fresh();
      tell(b, A, P);
      const judgeRows = Object.entries(cards).map(([k, make]) => {
        const card = make();
        return { k, actor: W.NonokaLokiSkills.sourceActor(b, A, card)?.name || null,
          label: W.NonokaLokiSkills.sourceLabel(b, A, "测试伤害", card),
          isEntity: !!W.CardUtils.isEntityCard(card) };
      });

      // ── B 真实伤害链：damage / damage.directDamage × 实体 / 虚拟 / 技能载荷 ──
      const damageRows = [];
      for (const chain of ["damage", "directDamage"]) {
        for (const kind of ["实体杀", "虚拟杀", "技能载荷"]) {
          const g = await fresh();
          tell(g.b, g.A, g.P);
          const card = cards[kind]();
          const foe = g.E[1];
          if (chain === "damage") W.BattleSystem.damage(st, foe, 7, "测试伤害", g.A, card);
          else W.BattleSystem.damage.directDamage(st, foe, 7, "测试伤害", g.A, 0, card);
          damageRows.push({ chain, kind, hpLoss: foe.maxHp - foe.hp,
            mimic: logs.filter(t => /洛基（|洛基的/.test(t)).length,
            own: logs.filter(t => /诺诺卡的|诺诺卡的测试/.test(t)).length,
            log: logs.slice(-2) });
        }
      }

      // ── C 萌虎跑跑交牌：实体牌按生效后来源，虚拟牌仍按原出牌者 ──
      const gerdaRows = [];
      for (const kind of ["实体杀", "虚拟杀"]) {
        const g = await fresh();
        g.E[0].ref = "gerda"; g.E[0].id = "gerda";
        g.E[0].skills = [{ name: "萌虎跑跑", type: "passive" }];
        g.P.hand = [mk("洛基的牌", "♣")]; g.A.hand = [mk("诺诺卡的牌", "♦")];
        tell(g.b, g.A, g.P);
        const slash = cards[kind](); g.A.hand.push(slash);
        W.BattleSystem.useCard(st, g.A, g.E[0], slash);
        await new Promise(r => setTimeout(r, 20));
        gerdaRows.push({ kind, gerdaHand: g.E[0].hand.map(c => c.name),
          lokiHand: g.P.hand.map(c => c.name), nonokaHand: g.A.hand.map(c => c.name),
          foeHp: g.E[0].hp });
      }

      // ── D 描述同源：技能描述 / 卡面文案 ──
      const desc = (() => {
        const c = W.GameDataCharacters.find(x => x.id === "nonoka");
        const s = (c?.skills || []).find(x => x.name === "模仿之音");
        return { text: s?.text || "", cardText: s?.card?.text || "",
          evaluation: c?.evaluation || "" };
      })();
      return { judgeRows, damageRows, gerdaRows, desc };
    });

    // 选怪卡真实 DOM：普雷希名字下的角色行
    const rolePage = await br.newPage({ viewport: { width: 1600, height: 1000 } });
    allErrors.push(HELP.collectErrors(rolePage));
    await rolePage.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await rolePage.locator("#view").waitFor({ state: "visible" });
    await sleep(1800);
    await rolePage.locator("[data-start-game]").click();
    await HELP.dismissOpeningStory(rolePage);
    await rolePage.locator(".villa-hall").waitFor({ state: "visible" });
    await rolePage.evaluate(() => Promise.all([
      window.GameBundles.load("battle"), window.GameBundles.load("dungeon"), window.GameBundles.load("hall"),
    ]));
    await rolePage.locator('[data-open-modal="team"]').click();
    await rolePage.locator('[data-open-modal="testBattle"]').click();
    await rolePage.locator("[data-start-test-battle]").waitFor({ state: "visible" });
    const roleOut = await rolePage.evaluate(() => {
      const cards = [...document.querySelectorAll("[data-test-enemy]")];
      const hit = cards.find(c => /四大将普雷希/.test(c.textContent));
      return { n: cards.length, line: hit?.querySelector(".role-line")?.textContent || null,
        text: hit?.textContent || null,
        dataRole: window.GameData.enemies.demon_castle?.four_general_preshi?.role
          || window.GameDataDemonCastleElite?.[0]?.role || null,
        others: cards.slice(0, 6).map(c => c.querySelector(".role-line")?.textContent || "") };
    });
    await rolePage.close();

    const { judgeRows, damageRows, gerdaRows, desc } = out;
    ck("A 单一真相源：sourceActor/sourceLabel 只在实体牌时返回被模仿者（虚拟 / 技能 / 空载荷均回退原出牌者）",
      judgeRows.length === 4 && judgeRows[0].actor === "洛基" && judgeRows[0].isEntity
      && judgeRows[0].label === "洛基（测试伤害）"
      && judgeRows.slice(1).every(r => r.actor === null && !r.isEntity && r.label === "测试伤害"),
      judgeRows);
    ck("B 真实伤害链：damage / directDamage 两条链 × 实体牌才显示洛基来源，虚拟牌与技能载荷仍显示诺诺卡的",
      damageRows.length === 6 && damageRows.every(r => r.hpLoss > 0)
      && damageRows.filter(r => r.kind === "实体杀").every(r => r.mimic > 0 && r.own === 0)
      && damageRows.filter(r => r.kind !== "实体杀").every(r => r.mimic === 0 && r.own > 0),
      damageRows);
    ck("C 萌虎跑跑交牌同源：实体牌由洛基（生效后来源）交牌，虚拟牌仍由原出牌者诺诺卡交牌",
      gerdaRows.length === 2
      && gerdaRows[0].gerdaHand.includes("洛基的牌") && !gerdaRows[0].lokiHand.length
      && gerdaRows[0].nonokaHand.includes("诺诺卡的牌")
      && gerdaRows[1].gerdaHand.includes("诺诺卡的牌") && gerdaRows[1].lokiHand.includes("洛基的牌"),
      gerdaRows);
    ck("D 描述修正同源：技能描述与卡面都写「实体牌造成伤害 / 技能伤害与虚拟牌伤害不替换」，补牌口径仍是实体牌",
      /使用实体牌造成伤害时，伤害来源视为该角色/.test(desc.text)
      && /技能伤害与虚拟牌伤害不替换/.test(desc.text)
      && /使用实体牌造成伤害时，伤害来源视为该角色/.test(desc.cardText)
      && /技能伤害与虚拟牌伤害不替换/.test(desc.cardText)
      && /1张实体牌后/.test(desc.text), desc);
    ck("E 选怪卡真实 DOM：普雷希名字下角色行是技能效果概括，不再是技能名字，且与数据源 / 其他怪物同口径",
      roleOut.n >= 50 && roleOut.line === "手牌压制与杀牌追击"
      && !/女王|调教|淫杀|母乳/.test(roleOut.line || "")
      && roleOut.dataRole === "手牌压制与杀牌追击"
      && roleOut.others.every(x => x && x !== roleOut.line), roleOut);
    ck("F 零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 5));
    require("fs").writeFileSync("/tmp/745-rows.json", JSON.stringify({ ...out, roleOut }));
    console.log(`\n745 实体牌伤害来源 + 普雷希角色行实机  ${pass} 通过 / ${red.length} 失败`);
    if (red.length) console.log("RED", red.join(" | "));
    await pg.close();
  } catch (e) { console.log("FATAL " + (e && e.stack || e)); red.push("FATAL"); }
  finally { await br.close(); }
  process.exit(red.length ? 1 : 0);
})();
