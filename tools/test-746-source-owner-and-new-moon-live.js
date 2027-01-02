// 746 实机：① 全怪物 role 全量核对（技能效果型，不是技能名字）；
// ② 模仿之音 × 伤害来源类技能：实体牌伤害下触发效果归被模仿者（而非模仿之音拥有者），
//    虚拟牌 / 技能载荷不替换，744 两个饰品例外保持；
// ③ 新月之歌追加效果：交出去的【杀】牌不消耗淫气、离开接收者手里即清除资格、
//    描述只写效果不写机制说明。
// 真实 publish 浏览器 + 真实全局函数：BattleSetup / BattleSystem.useCard /
// BattleSystem.damage / NonokaNewMoonSkills / NonokaLokiSkills / BattleCards.put。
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
      const mk = (n, suit, extra = {}) => ({ name: n, suit, type: "tactic", power: 0, text: "",
        uid: "t746_" + (sq++) + "_" + Math.random().toString(36).slice(2), ...extra });
      const tpl = W.GameData.testEnemies.find(e => e.id === "noble_soldier") || W.GameData.testEnemies[0];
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
        b.newMoonShare = null; b.newMoonFreeSlash = [];
        W.BattleEffects.animating = false; W.BattleEffects.draining = false;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9;
          u.block = 0; u.noResponse = false; u.battleRelics = []; u.charge = 0;
          u.ai = "machine_grunt"; u.mimicUid = null; u.mimicName = null; u.usedMimic = false;
          u.newMoonActive = false; u.newMoonSuits = [];
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; }
          u.deck = u.pileStats?.deck || []; u.discard = u.pileStats?.discard || [];
          u.consumed = u.pileStats?.consumed || [];
        });
        b.allies.concat(b.enemies).forEach(u => {
          u.pileStats.deck = Array.from({ length: 12 }, (_, i) => mk("牌库" + i, "♠"));
          u.deck = u.pileStats.deck;
          u.hand = [];
        });
        b.activeUid = b.allies[0].uid;
        b.roundOrder = b.allies.concat(b.enemies).map(u => u.uid);
        return { b, A: b.allies[0], P: b.allies[1], E: b.enemies };
      };
      const mimicCard = { name: "模仿之音", type: "tactic", mimicVoice: true, _skill: true };
      const tell = (b, A, target) => W.NonokaLokiSkills.handleSpecialCard(st, A, target, mimicCard, {});
      const logHas = s => logs.some(t => t.includes(s));
      // 真实牌由摸牌/发牌链带 uid；夹具同口径补一个稳定 uid，免淫气名单按 uid 匹配。
      const entitySlash = (suit = "♠") => W.CardUtils.cloneEntity("杀（普攻）",
        { suit, uid: "t746e_" + (sq++) });
      const virtualSlash = (suit = "♠") => W.CardUtils.cloneEntity("杀（普攻）", {
        suit, virtual: true, _skill: true, generatedBySkill: "测试生成",
        uid: "t746v_" + (sq++) });
      const skillPayload = () => ({ name: "测试技能伤害", type: "skill", _skill: true, skipDamageModify: true });

      // ── A 全怪物 role 全量核对 ──
      const enemies = W.GameData.testEnemies;
      const roleRows = enemies.map(e => {
        const names = (e.skills || []).map(s => s.name).filter(Boolean);
        const role = e.role || "";
        const parts = role.split(/[与·\/、]/).map(x => x.trim()).filter(Boolean);
        const hit = parts.filter(p => names.includes(p));
        const nameRow = names.includes(role) || (parts.length > 1 && hit.length >= 2)
          || (parts.length === 1 && hit.length === 1);
        return { id: e.id, name: e.name, role, skills: names, hit,
          nameRow, partial: hit.filter(p => p && !nameRow) };
      });
      const roleBad = roleRows.filter(r => r.nameRow);

      // ── B 伤害来源类技能矩阵 ──
      const sourceRows = [];
      const runHit = async (kind, setup, cardKind = "实体杀") => {
        const g = await fresh();
        tell(g.b, g.A, g.P);
        setup(g);
        const card = cardKind === "虚拟杀" ? virtualSlash()
          : cardKind === "技能载荷" ? skillPayload() : entitySlash();
        g.A.hand.push(card);
        if (cardKind === "技能载荷") W.BattleSystem.damage.directDamage(st, g.E[0], 7, "测试伤害", g.A, 0, card);
        else {
          W.BattleSystem.useCard(st, g.A, g.E[0], card);
          await sleep(60);
          // 夹具不播动画：手动驱动挂在本段受击浮字上的 onSettled（心血之咒 /
          // 外神之眼等延后结算钩子），与真实动画播完同口径，不改产品函数。
          (g.b.animQueue || []).forEach(e => {
            if (typeof e.onSettled === "function") {
              const fn = e.onSettled; e.onSettled = null; fn();
            }
          });
          await sleep(20);
        }
        sourceRows.push({ kind, cardKind,
          nonokaHand: g.A.hand.map(c => c.name), lokiHand: g.P.hand.map(c => c.name),
          lokiHp: g.P.hp, lokiIntent: g.P.intent, nonokaIntent: g.A.intent,
          lokiUid: g.P.uid, nonokaUid: g.A.uid,
          nonokaBlock: g.A.block, lokiBlock: g.P.block,
          tyrantBy: g.E[0].tyrantBy || null, gemHits: g.b.einGemHits || null,
          logs: logs.slice() });
        return g;
      };
      // 心血之咒：希特威向伤害来源索♥ → 应拿洛基的牌（不是诺诺卡的）
      await runHit("心血之咒", g => {
        g.E[0].ref = "hitwell"; g.E[0].id = "hitwell";
        g.E[0].skills = [{ name: "心血之咒", type: "passive" }];
        g.P.hand = [entitySlash("♥")]; g.A.hand = [entitySlash("♥")];
      });
      // 刺刀AK47：曼妮受击后对伤害来源虚拟杀 → 洛基掉血
      await runHit("刺刀AK47", g => {
        g.E[0].ref = "manny"; g.E[0].id = "manny"; g.E[0].mannyWeapon = "ak47";
        g.E[0].skills = [{ name: "刺刀AK47", type: "trigger" }];
      });
      // 外神之眼：使伤害来源对其他敌方视为使用虚拟杀 → 战报应点名洛基
      await runHit("外神之眼", g => {
        g.E[0].ref = "witherer_1312"; g.E[0].id = "witherer_1312";
        g.E[0].ai = "ruins_witherer";
        g.E[0].skills = [{ name: "外神之眼", type: "passive" }];
      });
      // 尸鬼术血刺：红判反打伤害来源 → 洛基掉血、诺诺卡不掉血
      await runHit("尸鬼术血刺", g => {
        g.E[0].ref = "muzan"; g.E[0].id = "muzan";
        g.E[0].skills = [{ name: "尸鬼术血刺", type: "passive" }];
        const orig = W.BattleStatusCardTriggers.drawJudge;
        W.BattleStatusCardTriggers.drawJudge = (s, u, skill, ok, resume) =>
          ({ card: { suit: "♥", name: "判定" }, success: true });
        g._restoreJudge = () => { W.BattleStatusCardTriggers.drawJudge = orig; };
      }).then(g => g._restoreJudge?.());
      // 锁魂镰刀：被模仿者持有才触发（afterDamage actor = 生效后来源）
      await runHit("锁魂镰刀", g => {
        g.P.skills = [{ name: "锁魂镰刀", type: "passive" }];
      });
      // 女王调教（746 归属修正）：洛基施加标记，诺诺卡实体单体杀命中 → 洛基摸牌回淫气
      await runHit("女王调教", g => {
        g.P.skills = [{ name: "女王调教", type: "active" }];
        g.E[0].trainedBy = g.P.uid;
        g.P.intent = 0;
      });
      // 拉米亚暴虐（746 归属修正）：洛基持有，诺诺卡实体单体杀 → 暴虐标记归洛基
      await runHit("拉米亚暴虐", g => {
        g.P.skills = [{ name: "拉米亚暴虐", type: "passive" }];
      });
      // 魅魔女王鞭（746 归属修正）：洛基佩戴，诺诺卡实体单体杀 → 洛基鞭追加虚拟淫杀
      await runHit("魅魔女王鞭", g => {
        g.P.battleRelics = ["魅魔女王鞭"];
      });
      // 负例：虚拟杀 / 技能载荷下归属不替换（仍是诺诺卡），上述三技能一律不触发
      for (const kind of ["虚拟杀", "技能载荷"]) {
        await runHit("女王调教", g => {
          g.P.skills = [{ name: "女王调教", type: "active" }];
          g.E[0].trainedBy = g.P.uid;
          g.P.intent = 0;
        }, kind);
        await runHit("拉米亚暴虐", g => {
          g.P.skills = [{ name: "拉米亚暴虐", type: "passive" }];
        }, kind);
      }
      // 744 饰品例外：精灵女神守护之剑仍认原出牌者，女勇者鲁妮的戒指不转移
      await runHit("精灵女神守护之剑", g => { g.A.battleRelics = ["精灵女神守护之剑"]; });
      await runHit("女勇者鲁妮的戒指", g => { g.A.battleRelics = ["女勇者鲁妮的戒指"]; });

      // ── C 新月之歌交出的杀牌免淫气 ──
      const newMoonRows = [];
      const share = async () => {
        const g = await fresh();
        const slash = entitySlash("♠");
        g.A.hand.push(slash);
        g.b.newMoonShare = { unitUid: g.A.uid, count: 1, indexes: [g.A.hand.length - 1] };
        W.NonokaNewMoonSkills.resolveShare(st, g.P.uid);
        return { g, slash };
      };
      {
        const { g, slash } = await share();
        const inHand = g.P.hand.includes(slash);
        const qualified = W.NonokaNewMoonSkills.noIntentCost(g.P, slash);
        const before = g.P.intent;
        g.b.activeUid = g.P.uid;
        W.BattleSystem.useCard(st, g.P, g.E[1], slash);
        await sleep(20);
        newMoonRows.push({ case: "交出的杀牌打出", inHand, qualified,
          intentBefore: before, intentAfter: g.P.intent,
          listAfter: (g.b.newMoonFreeSlash || []).length,
          logs: logs.slice() });
      }
      {
        // 对照：普通实体杀扣 1 点淫气
        const g = await fresh();
        const slash = entitySlash("♠"); g.P.hand.push(slash); g.b.activeUid = g.P.uid;
        const before = g.P.intent;
        W.BattleSystem.useCard(st, g.P, g.E[1], slash);
        await sleep(20);
        newMoonRows.push({ case: "普通实体杀对照", intentBefore: before, intentAfter: g.P.intent });
      }
      {
        // 离手清除：交出的杀牌被弃置入堆后，名单清空且聚合判据不再认这张牌
        const { g, slash } = await share();
        const beforeList = (g.b.newMoonFreeSlash || []).length;
        const beforeQ = W.NonokaNewMoonSkills.noIntentCost(g.P, slash);
        g.P.hand.splice(g.P.hand.indexOf(slash), 1);
        W.BattleCards.put(g.b, g.P, slash, "discard", { skipAnim: true });
        const afterList = (g.b.newMoonFreeSlash || []).length;
        const afterQ = W.NonokaNewMoonSkills.noIntentCost(g.P, slash);
        // 第三方拿到这张牌也不白嫖
        g.E[0].hand.push(slash);
        const otherQ = W.NonokaNewMoonSkills.noIntentCost(g.E[0], slash);
        newMoonRows.push({ case: "离手清除", beforeList, beforeQ, afterList, afterQ, otherQ });
      }
      {
        // 转交他人：接收者离手（afterHandLost）即撤销资格
        const { g, slash } = await share();
        const beforeList = (g.b.newMoonFreeSlash || []).length;
        g.P.hand.splice(g.P.hand.indexOf(slash), 1);
        g.E[0].hand.push(slash);
        W.NoaCharmSkills.onHandGained(st, g.E[0], g.P, [slash]);
        newMoonRows.push({ case: "转交离手清除", beforeList,
          afterList: (g.b.newMoonFreeSlash || []).length,
          otherQ: W.NonokaNewMoonSkills.noIntentCost(g.E[0], slash) });
      }
      const desc = (() => {
        const c = W.GameDataCharacters.find(x => x.id === "nonoka");
        const s = (c?.skills || []).find(x => x.name === "新月之歌");
        return { text: s?.text || "" };
      })();
      const roleDom = await (async () => {
        return null;
      })();
      return { roleRows, roleBad, sourceRows, newMoonRows, desc };
    });

    // 选怪卡真实 DOM：普雷希名字下的角色行（技能效果而非技能名字）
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
        others: cards.slice(0, 6).map(c => c.querySelector(".role-line")?.textContent || "") };
    });
    await rolePage.close();

    const { roleRows, roleBad, sourceRows, newMoonRows, desc } = out;
    const row = (kind, cardKind = "实体杀") => sourceRows.find(r => r.kind === kind && r.cardKind === cardKind);
    const has = (r, s) => !!r && r.logs.some(t => t.includes(s));

    ck("A 全怪物 role 全量核对：54 只怪名字下方都是技能效果概括，无一只写成技能名字（含拆分片段与子串）",
      roleRows.length >= 50 && roleBad.length === 0
      && roleRows.every(r => r.partial.length <= 1)
      && roleRows.every(r => r.role && r.role.length >= 2)
      && roleOut.line === "手牌压制与杀牌追击"
      && !/女王|调教|淫杀|母乳/.test(roleOut.line || "")
      && roleOut.others.every(x => x && x !== roleOut.line)
      && roleRows.find(r => r.id === "four_general_preshi")?.role === "手牌压制与杀牌追击",
      { n: roleRows.length, bad: roleBad, dom: roleOut });

    ck("B1 受击类来源技能：心血之咒向洛基索♥、刺刀AK47/尸鬼术血刺反打洛基、外神之眼指使洛基、锁魂镰刀按洛基持有触发，均不落到诺诺卡",
      has(row("心血之咒"), "洛基交出一张♥")
      && row("心血之咒").lokiHand.length === 0
      && row("心血之咒").nonokaHand.includes("杀（普攻）")
      && row("刺刀AK47").lokiHp < 5000 && has(row("刺刀AK47"), "刺刀AK47对洛基")
      && has(row("外神之眼"), "外神之眼触发，使洛基")
      && row("尸鬼术血刺").lokiHp < 5000 && has(row("尸鬼术血刺"), "对洛基造成")
      && row("尸鬼术血刺").logs.every(t => !/对诺诺卡造成/.test(t))
      && has(row("锁魂镰刀"), "洛基") && !has(row("锁魂镰刀"), "诺诺卡 的锁魂镰刀"),
      { b1: sourceRows.slice(0, 5).map(r => ({ kind: r.kind, lokiHp: r.lokiHp,
        lokiHand: r.lokiHand, nonokaHand: r.nonokaHand, logs: r.logs.slice(-3) })) });

    ck("B2 746 归属修正：女王调教 / 拉米亚暴虐 / 魅魔女王鞭在实体牌伤害下归被模仿者洛基，而非模仿之音拥有者诺诺卡",
      has(row("女王调教"), "洛基 的调教标记生效")
      && row("女王调教").lokiIntent === 1
      && row("拉米亚暴虐").tyrantBy === row("拉米亚暴虐").lokiUid
      && has(row("拉米亚暴虐"), "洛基")
      && has(row("魅魔女王鞭"), "洛基 的魅魔女王鞭触发"),
      { q: row("女王调教")?.logs.slice(-3), t: row("拉米亚暴虐")?.tyrantBy,
        w: row("魅魔女王鞭")?.logs.slice(-3) });

    ck("B3 负例：虚拟牌 / 技能载荷伤害不替换归属，三技能仍归原出牌者诺诺卡因而不触发",
      ["虚拟杀", "技能载荷"].every(k =>
        !has(row("女王调教", k), "调教标记生效")
        && row("拉米亚暴虐", k).tyrantBy === null),
      { neg: sourceRows.filter(r => ["虚拟杀", "技能载荷"].includes(r.cardKind))
        .map(r => ({ kind: r.kind, cardKind: r.cardKind, tyrantBy: r.tyrantBy,
          q: has(r, "调教标记生效") })) });

    ck("B4 744 饰品例外不变：精灵女神守护之剑认原出牌者诺诺卡、女勇者鲁妮的戒指不转移",
      row("精灵女神守护之剑").nonokaBlock > 0
      && row("精灵女神守护之剑").lokiBlock === 0
      && !has(row("女勇者鲁妮的戒指"), "女勇者鲁妮的戒指触发"),
      { sword: row("精灵女神守护之剑")?.logs.slice(-3), ring: row("女勇者鲁妮的戒指")?.logs.slice(-3) });

    const nm = k => newMoonRows.find(r => r.case === k);
    ck("C1 新月之歌追加效果：交出的【杀】牌在接收者手里不消耗淫气，普通实体杀仍扣 1 点",
      nm("交出的杀牌打出").inHand && nm("交出的杀牌打出").qualified
      && nm("交出的杀牌打出").intentAfter === nm("交出的杀牌打出").intentBefore
      && nm("交出的杀牌打出").listAfter === 0
      && nm("普通实体杀对照").intentAfter === nm("普通实体杀对照").intentBefore - 1,
      newMoonRows.slice(0, 2));
    ck("C2 离手清除：交出的杀牌离开接收者手里（弃置入堆 / 转交他人）立即撤销免淫气效果，第三方不再白嫖",
      nm("离手清除").beforeList === 1 && nm("离手清除").beforeQ
      && nm("离手清除").afterList === 0 && !nm("离手清除").afterQ
      && !nm("离手清除").otherQ
      && nm("转交离手清除").beforeList === 1
      && nm("转交离手清除").afterList === 0 && !nm("转交离手清除").otherQ,
      newMoonRows.slice(2));
    ck("C3 描述只写效果、不写机制说明：技能描述含交出的杀牌免淫气，且不含离手/清除类说明文字",
      /以此法交出去的【杀】牌不消耗淫气/.test(desc.text)
      && !/离开|清除|离手|名单|入堆|持有者/.test(desc.text), desc);
    ck("D 零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 5));
    require("fs").writeFileSync("/tmp/746-rows.json", JSON.stringify({ ...out, roleOut }));
    console.log(`\n746 全怪物 role / 来源归属 / 新月之歌实机  ${pass} 通过 / ${red.length} 失败`);
    if (red.length) console.log("RED", red.join(" | "));
    await pg.close();
  } catch (e) { console.log("FATAL " + (e && e.stack || e)); red.push("FATAL"); }
  finally { await br.close(); }
  process.exit(red.length ? 1 : 0);
})();
