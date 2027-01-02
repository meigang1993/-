// 749 实机：【魔之连杀】改为随机杀（既非单体杀也非全体杀），避开两类专属技能；
// 不限定单体/全体的杀牌技能照常；连锁载荷同口径；魔刀阿波罗括号描述已删。
// 真实 publish 浏览器 + 真实全局函数：CardUtils / BattleSystem.useCard /
// RuinsCardSkills.chainExtraTargets / RelicSystem / DemonCastleBossSkills /
// BattleCardSpecials.queueBattleCourage。出包保持停止，产物仅本地。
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
      const W = window, st = W.state, C = W.CardUtils;
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      let logs = [];
      const origAdd = W.BattleLog.add;
      W.BattleLog.add = function (s, t) { try { logs.push(String(t)); } catch (e) {} return origAdd.call(this, s, t); };
      W.BattleEffects.play = async (s, commit) => { try { return commit?.(); } catch (e) { return false; } };
      W.BattleEffects.whenIdle = () => Promise.resolve(true);
      W.BattleEffects.recover = () => {};
      W.GameAssets = Object.assign({}, W.GameAssets, { preloadBattle: () => Promise.resolve([]) });
      let sq = 0;
      const mk = (n, suit) => ({ name: n, suit, type: "tactic", power: 0, text: "", uid: "t749_" + sq++ });
      const tpl = W.GameData.testEnemies.find(e => e.id === "noble_soldier") || W.GameData.testEnemies[0];
      const src = n => ({ ...W.GameData.cardCodex.find(c => c.name === n), suit: "♦", uid: "t749c_" + sq++ });
      const kill = () => C.cloneEntity("杀（普攻）", { suit: "♠", uid: "t749k_" + sq++ });
      const fresh = async (opt = {}) => {
        await W.BattleSetup().create(st, "ruins_sand_city", () => {}, { test: true,
          allyIds: opt.allies || ["lokar", "manny"],
          enemies: Array.from({ length: opt.nEnemy || 4 }, () => tpl) });
        const b = st.battle;
        b.animQueue = []; b.played = []; b.shownPlayed = []; st.battleLog = []; st.log = []; logs = [];
        b.locked = false; b.judgement = null; b.fateEyePrompt = null;
        b.phase = 4; b.turn = 141; b.roundNo = 9; b.roundIndex = 0;
        b.selectedCardIndex = null; b.selectedSkillCard = null; b.reactionQueue = null;
        b.allies.concat(b.enemies).forEach(u => {
          u.hp = u.maxHp = 5000; u.hand = []; u.statuses = []; u.intent = 9; u.block = 0;
          u.noResponse = false; u.battleRelics = []; u.charge = 0; u.skills = [];
          u.ai = "machine_grunt"; u.ref = ""; u.id = ""; u.storedCards = [];
          u.deck = u.pileStats.deck = Array.from({ length: 30 }, (_, i) => mk("牌库" + i, "♠"));
          u.discard = u.pileStats.discard = []; u.consumed = u.pileStats.consumed = [];
        });
        b.activeUid = b.allies[0].uid;
        b.roundOrder = b.allies.concat(b.enemies).map(u => u.uid);
        W.GameRandom.sample = list => list[0];
        return { b, A: b.allies[0], E: b.enemies };
      };
      const classify = card => ({ random: C.isRandomTargetCard(card), scope: C.targetScope(card),
        single: C.isSingleTargetCard(card), group: C.isGroupTargetCard(card), kill: C.isKillCard(card),
        singleKill: C.isSingleKill(card), groupKill: C.isGroupKillCard(card),
        entitySingleKill: C.isEntitySingleKill(card), physicalSingleKill: C.isPhysicalSingleKill({}, card),
        soulScythe: C.isSoulScytheTriggerCard(card), singleKillCard: C.isSingleKillCard(card) });
      const R = {};

      // ── A 分类矩阵：实体牌 / 连锁载荷 / 对照单体杀与全体杀 ──
      R.A_cards = ["魔之连杀", "杀（普攻）", "机枪扫杀", "大乱杀"].map(n =>
        ({ name: n, ...classify(W.GameData.cardCodex.find(c => c.name === n) || C.cloneEntity(n)) }));
      let chainPayload = null;
      {
        const g = await fresh();
        W.RuinsCardSkills.chainExtraTargets(st, g.A, g.E[0],
          { ...src("魔之连杀"), _playedFromHand: true },
          (_s, _t, _amt, _label, _actor, card) => { chainPayload = card; return { hpLoss: 0 }; });
        R.A_chain = { name: chainPayload?.name, virtual: !!chainPayload?.virtual,
          ...classify(chainPayload) };
      }

      // ── B 单体杀专属技能：魔刀阿波罗 / 虚弱斩杀（娜娜莉），对照普通单体杀 ──
      R.B_nanali = {};
      for (const name of ["魔之连杀", "杀（普攻）"]) {
        const g = await fresh({ allies: ["nanali", "manny"] });
        g.A.id = g.A.ref = "nanali";
        g.A.skills = [{ name: "魔刀阿波罗" }, { name: "虚弱斩杀" }];
        g.E[0].hand = [mk("敌牌1", "♥"), mk("敌牌2", "♠")];
        const card = name === "杀（普攻）" ? kill() : src("魔之连杀");
        g.A.hand = [kill(), kill(), card];
        W.BattleSystem.useCard(st, g.A, g.E[0], card);
        await sleep(60);
        R.B_nanali[name] = { apollo: logs.filter(t => t.includes("触发魔刀阿波罗")).length,
          slay: logs.filter(t => t.includes("虚弱斩杀")).length,
          stored: (g.E[0].storedCards || []).length,
          chainHits: logs.filter(t => /魔之连杀.*造成\d+伤害/.test(t)).length,
          logs: logs.slice() };
      }

      // ── B2 单体杀专属饰品：迅捷螳螂刀 / 格林机枪 / 霹雳之锤，对照普通单体杀 ──
      R.B_relics = {};
      for (const name of ["魔之连杀", "杀（普攻）"]) {
        const g = await fresh();
        g.A.battleRelics = ["迅捷螳螂刀", "格林机枪", "霹雳之锤"];
        const card = name === "杀（普攻）" ? kill() : src("魔之连杀");
        g.A.hand = [kill(), kill(), card];
        W.BattleSystem.useCard(st, g.A, g.E[0], card);
        await sleep(60);
        R.B_relics[name] = {
          mantis: logs.filter(t => t.includes("迅捷螳螂刀触发")).length,
          gatling: logs.filter(t => t.includes("格林机枪触发")).length,
          hammer: logs.filter(t => t.includes("霹雳之锤")).length,
          chainHits: logs.filter(t => /魔之连杀.*造成\d+伤害/.test(t)).length,
          logs: logs.slice() };
      }

      // ── C 全体杀专属技能：魔天剑制（groupKill）/ 拉米亚暴虐（singleKill）──
      // 真实 onSlashResolve：魔之连杀两条分支都不进；对照全体杀 / 单体杀各自触发。
      {
        const g = await fresh();
        g.A.skills = [{ name: "魔天剑制" }, { name: "拉米亚暴虐" }];
        g.A.hand = [mk("黑桃1", "♠"), mk("黑桃2", "♠")];
        g.E[0].tyrantBy = g.A.uid; g.E[0].tyrantMarks = 2;
        const probe = n => {
          const card = src(n);
          const rep = W.DemonCastleBossSkills.onSlashResolve(st, g.A, g.E[0], card);
          return { name: n, repeats: rep || 0, applied: !!card._einRepeatApplied };
        };
        R.C_group = [probe("魔之连杀"), probe("机枪扫杀"), probe("杀（普攻）")];
        R.C_logs = logs.slice();
      }

      // ── D 不限定单体/全体的杀牌技能照常：战斗之勇 + 连锁攻击次数 ──
      {
        const g = await fresh();
        g.A.skills = [{ name: "战斗之勇" }];
        const card = src("魔之连杀");
        g.A.hand = [kill(), kill(), card];
        W.BattleSystem.useCard(st, g.A, g.E[0], card);
        await sleep(60);
        const courageEvents = (g.b.animQueue || []).filter(e => e.type === "battleCourage");
        R.D_general = {
          courage: courageEvents.length,
          courageCard: courageEvents[0]?.card?.name || null,
          chainHits: logs.filter(t => /魔之连杀.*造成\d+伤害/.test(t)).length,
          chainLog: logs.filter(t => t.includes("魔之连杀触发")).length };
      }

      // ── E 魔刀阿波罗括号描述删除 + 全库其他技能同类括号排查 ──
      R.E_desc = (() => {
        const nanali = W.GameData.characters.find(c => c.id === "nanali");
        const text = nanali?.skills?.find(s => s.name === "魔刀阿波罗")?.text || "";
        // 遍历真实全局 GameData* 下所有技能/饰品/卡牌描述字段：
        // 「存储牌：移出游戏」这类把通用机制说明塞进单条描述的括号必须为零，
        // 而「（X为…）」这类 X 怎么算的定义按用户口径必须保留。
        let texts = 0, xdef = 0, mechBracket = 0;
        const walk = v => {
          if (!v || typeof v !== "object" || texts > 20000) return;
          for (const [k, x] of Object.entries(v)) {
            if (typeof x === "string" && (k === "text" || k === "effect" || k === "evaluation")) {
              texts += 1;
              if (/（X\s*为/.test(x)) xdef += 1;
              if (x.includes("存储牌：移出游戏")) mechBracket += 1;
            } else if (typeof x === "object") walk(x);
          }
        };
        Object.keys(W).filter(k => /^Game(Data|Assets|Random)/.test(k)).forEach(k => walk(W[k]));
        return { text, hasBracket: /（[^）]*）/.test(text),
          hasOldParenthetical: text.includes("存储牌：移出游戏"),
          hasX: text.includes("X为你使用此【杀】前的手牌数"),
          texts, xdef, mechBracket };
      })();
      return R;
    });

    // ── 断言 ──
    const chain = out.A_chain, cards = out.A_cards;
    const L = n => cards.find(c => c.name === n);
    ck("A1 魔之连杀实体牌归为 random：既非单体也非全体，仍是【杀】牌，单体/全体专属判据全 false",
      L("魔之连杀").scope === "random" && L("魔之连杀").random === true
      && L("魔之连杀").single === false && L("魔之连杀").group === false
      && L("魔之连杀").kill === true && L("魔之连杀").singleKill === false
      && L("魔之连杀").groupKill === false && L("魔之连杀").entitySingleKill === false
      && L("魔之连杀").physicalSingleKill === false && L("魔之连杀").soulScythe === false
      && L("魔之连杀").singleKillCard === false, L("魔之连杀"));
    ck("A2 连锁载荷（虚拟随机杀）同口径：random、非单体非全体、仍 isKillCard",
      chain.name === "魔之连杀" && chain.virtual === true && chain.scope === "random"
      && chain.random === true && chain.single === false && chain.group === false
      && chain.kill === true && chain.singleKill === false && chain.entitySingleKill === false, chain);
    ck("A3 对照口径不变：【杀（普攻）】仍 single、机枪扫杀 / 大乱杀仍 group，无一被误标 random",
      L("杀（普攻）").scope === "single" && L("杀（普攻）").single === true
      && L("机枪扫杀").scope === "group" && L("大乱杀").scope === "group"
      && cards.every(c => c.name === "魔之连杀" || c.random === false), cards);
    ck("B1 单体杀专属技能避开：娜娜莉出【魔之连杀】零次魔刀阿波罗 / 虚弱斩杀、目标零存储牌；对照【杀（普攻）】两项照常触发",
      out.B_nanali["魔之连杀"].apollo === 0 && out.B_nanali["魔之连杀"].slay === 0
      && out.B_nanali["魔之连杀"].stored === 0
      && out.B_nanali["杀（普攻）"].apollo === 1
      && out.B_nanali["杀（普攻）"].slay === 1
      && out.B_nanali["杀（普攻）"].stored === 2, out.B_nanali);
    ck("B2 单体杀专属饰品避开：【魔之连杀】不触发迅捷螳螂刀 / 格林机枪 / 霹雳之锤；对照【杀（普攻）】前两项照常触发",
      out.B_relics["魔之连杀"].mantis === 0 && out.B_relics["魔之连杀"].gatling === 0
      && out.B_relics["魔之连杀"].hammer === 0
      && out.B_relics["杀（普攻）"].mantis > 0 && out.B_relics["杀（普攻）"].gatling > 0,
      out.B_relics);
    ck("B3 避开专属技能不等于丢效果：随机杀自身 1 主段 + 3 连锁段全部落地",
      out.B_nanali["魔之连杀"].chainHits === 4 && out.B_relics["魔之连杀"].chainHits === 4,
      { nanali: out.B_nanali["魔之连杀"].chainHits, relics: out.B_relics["魔之连杀"].chainHits });
    ck("C1 全体杀 / 单体杀专属技能（魔天剑制 / 拉米亚暴虐）都不认随机杀；对照全体杀与单体杀各自仍能触发",
      out.C_group[0].repeats === 0 && !out.C_group[0].applied
      && out.C_group[1].repeats > 0 && out.C_group[2].repeats > 0
      && out.C_logs.filter(t => t.includes("魔天剑制触发")).length === 1
      && out.C_logs.filter(t => t.includes("拉米亚暴虐触发")).length === 1,
      { group: out.C_group, logs: out.C_logs });
    ck("D1 不限定单体/全体的杀牌技能照常：战斗之勇仍挂 1 个魔之连杀事件（不重复摸牌）、连锁 3 次攻击与触发战报不丢",
      out.D_general.courage === 1 && out.D_general.courageCard === "魔之连杀"
      && out.D_general.chainHits === 4 && out.D_general.chainLog === 1, out.D_general);
    ck("E1 魔刀阿波罗括号描述已删：技能描述里无任何括号内容、旧「存储牌：移出游戏」清零，X 定义以无括号短句保留",
      !out.E_desc.hasBracket && !out.E_desc.hasOldParenthetical && out.E_desc.hasX, out.E_desc);
    ck("E2 全库其他技能同类括号排查：真实 GameData* 描述里「存储牌：移出游戏」通用机制括号 0 处，而「X 怎么算」定义仍在（≥100 处，一字未删）",
      out.E_desc.texts > 1000 && out.E_desc.mechBracket === 0 && out.E_desc.xdef >= 100,
      out.E_desc);
    ck("Z 全程零 JS 错误",
      allErrors.flat().filter(e => !/favicon|net::ERR_FILE_NOT_FOUND/.test(e)).length === 0,
      allErrors.flat().slice(0, 5));
    console.log(`\n749 魔之连杀改随机杀 · 避开单体/全体专属技能实机  ${pass} 通过 / ${red.length} 失败`);
    if (red.length) console.log("RED", red.join(" | "));
    await pg.close();
  } catch (e) { console.log("FATAL " + (e && e.stack || e)); red.push("FATAL"); }
  finally { await br.close(); }
  process.exit(red.length ? 1 : 0);
})();
