// 317 帕琦琦饰品 × 其他饰品冲突 + 英雄级浏览器实机矩阵（publish bundle 真实装配）。
// 由临时探针固化：英雄级数据层 / AI 优先级 / 限一次登记 / 玩家侧组合链路 /
// 10 组饰品组合 / 全库饰品面，共 18 项断言。
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.goto("file://" + path.join(ROOT, "publish/index.html"), { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData, null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"), window.GameBundles.load("hall"),
    window.GameBundles.load("dungeon"),
  ]));
  await page.waitForFunction(() => !!window.TenriPakikiSkills && !!window.BattleAI
    && !!window.RelicSystem && !!window.DungeonEnemyGroups && !!window.BattleSetup
    && !!window.UICommon && !!window.BattleSystem, null, { timeout: 30000 });
  const out = await page.evaluate(async () => {
    const W = window, S = W.TenriPakikiSkills, R = {}, logs = [];
    W.BattleLog = { add: (s, t) => logs.push(t) };
    W.BattleLines = { skill: (s, u, n) => logs.push(`[台词]${n}`) };
    // ---------- A 英雄级数据层 ----------
    {
      const diff = W.GameData.difficulties.hell;
      const tpl = W.GameDataTenriInstituteEnemies.find(e => e.id === "tenri_pakiki");
      const scaled = W.GameData.scaleEnemyStats(tpl, diff, "elite");
      const relics = W.RelicSystem.enemyRelics("tenri_pakiki");
      const run = { missionId: "tenri_institute", difficultyId: "hell" };
      const group = W.DungeonEnemyGroups.fromIds(run, "elite",
        ["tenri_guard", "tenri_pakiki", "tenri_assault"], W.state);
      const pak = (group || []).find(e => e.id === "tenri_pakiki");
      R.heroData = {
        diffName: diff?.name, enemyRelics: diff?.enemyRelics, attrText: diff?.attrText,
        scaled: { hp: scaled.hp, attack: scaled.attack, magic: scaled.magic,
          speed: scaled.speed, bloodlust: scaled.bloodlust, handLimit: scaled.handLimit },
        relics, groupIds: (group || []).map(e => e.id),
        groupRelics: (pak?.battleRelics || []),
      };
      // 英雄级战斗构造（battleRelics→stats / skillsOf 合并 / battleStart 食能）
      // 由 check-tenri-pakiki-relics.js A5~A7 静态契约覆盖；离线探针里
      // 素材预载会换 window.state，create 的 current() 守门会提前返回。
    }
    // ---------- B 英雄级 AI 决策链 ----------
    {
      const mk = (uid, side, extra = {}) => Object.assign({ uid, side, name: uid, ref: uid,
        hp: 1800, maxHp: 1800, block: 0, intent: 2, gender: "female",
        stats: { attack: 126, magic: 156, speed: 168, maxHp: 1800, bloodlust: 2,
          handLimit: 3, drawPerTurn: 3, initialDraw: 2 },
        hand: [], deck: [], discard: [], consumed: [], statuses: [], skills: [],
        battleRelics: [], pileStats: { deck: [], discard: [], consumed: [] } }, extra);
      const p = mk("p", "enemy", { ref: "tenri_pakiki", id: "tenri_pakiki",
        ai: "tenri_pakiki", name: "帕琦琦",
        battleRelics: ["淫技技师手套", "快乐玩具"],
        skills: W.GameDataTenriInstituteEnemies.find(e => e.id === "tenri_pakiki").skills });
      p.hand = ["♠", "♥", "♣", "♦"].map((s, i) =>
        ({ name: "牌" + i, suit: s, type: "tactic", text: "x" }));
      const a = mk("a", "ally");
      const state = { log: [], settings: {}, battle: {
        allies: [a], enemies: [p], turn: 1, phase: 4, activeUid: "p", locked: false,
        animQueue: [], played: [], combo: 0, missionId: "tenri_institute",
        enemies2: null } };
      W.state = state;
      // 真实引擎口径：SkillOncePerTurn.blocked + 基础可用性
      const realCanPlay = (actor, card) => {
        if (W.SkillOncePerTurn?.blocked?.(actor, card, state.battle)) return false;
        return true;
      };
      W.state = state;
      let move = null, err = null;
      try { move = W.BattleAI.choose(state.battle, p, realCanPlay); }
      catch (e) { err = String(e); }
      const activeSkills = W.UICommon.skillsOf(p).filter(s => s.type === "active");
      R.heroAI = {
        move: move && { card: move.card?.name, type: move.card?.type,
          glove: !!move.card?.pakikiGlove, dream: !!move.card?.pakikiHappyDream,
          skill: !!move.card?._skill, target: move.target?.uid },
        err, activeSkills: activeSkills.map(s => ({ name: s.name, source: s.source })),
      };
      // 手动把「手套限一次」按引擎字段置上（真实 canPlay 会自动置灰手套卡）
      p.usedPakikiGloveTurn = state.battle.turn;
      p.usedPakikiGlove = true;
      W.state = state;
      let move2 = null;
      try { move2 = W.BattleAI.choose(state.battle, p, realCanPlay); } catch (e) {}
      R.heroAIAfterGloveUsed = move2 && { card: move2.card?.name,
        glove: !!move2.card?.pakikiGlove, dream: !!move2.card?.pakikiHappyDream };
      // 非英雄级对照组：battleRelics 为空，AI 应正常走快乐梦境
      const pNormal = mk("pn", "enemy", { ref: "tenri_pakiki", id: "tenri_pakiki",
        ai: "tenri_pakiki", name: "帕琦琦", battleRelics: [],
        skills: W.GameDataTenriInstituteEnemies.find(e => e.id === "tenri_pakiki").skills });
      pNormal.hand = ["♠", "♥", "♣", "♦"].map((s2, i) =>
        ({ name: "牌N" + i, suit: s2, type: "tactic", text: "x" }));
      const stNormal = { log: [], settings: {}, battle: { allies: [a], enemies: [pNormal],
        turn: 1, phase: 4, activeUid: "pn", locked: false, animQueue: [],
        played: [], combo: 0, missionId: "tenri_institute" } };
      W.state = stNormal;
      let moveNormal = null;
      try { moveNormal = W.BattleAI.choose(stNormal.battle, pNormal, realCanPlay); } catch (e) {}
      R.normalAI = moveNormal && { card: moveNormal.card?.name,
        glove: !!moveNormal.card?.pakikiGlove, dream: !!moveNormal.card?.pakikiHappyDream };
      // SkillOncePerTurn 字段推导
      R.onceFields = {
        glove: W.SkillOncePerTurn?.fieldFor?.({ pakikiGlove: true, _skill: true }),
        dream: W.SkillOncePerTurn?.fieldFor?.({ pakikiHappyDream: true, _skill: true }),
        gloveBlockedAfterFlag: !!W.SkillOncePerTurn?.blocked?.(
          { usedPakikiGlove: true }, { pakikiGlove: true, _skill: true }, stNormal.battle),
        gloveBlockedAfterTurnFlag: !!W.SkillOncePerTurn?.blocked?.(
          { usedPakikiGloveTurn: 1 }, { pakikiGlove: true, _skill: true }, stNormal.battle),
      };
      // 引擎真实 useGlove 设置的字段
      p.usedPakikiGlove = false;
      const st2 = { log: [], battle: { allies: [a], enemies: [p], turn: 1,
        phase: 4, activeUid: "p", locked: false, animQueue: [], played: [], combo: 0 } };
      W.state = st2;
      const red = p.hand.find(c => ["♥", "♦"].includes(c.suit));
      S.useSkillCard(st2, p, a, { name: "淫技技师手套", type: "tactic",
        pakikiGlove: true, _skill: true }, { useCard: () => {} });
      R.gloveFlag = { usedPakikiGloveTurn: p.usedPakikiGloveTurn,
        usedPakikiGlove: !!p.usedPakikiGlove,
        onceBlocked: !!W.SkillOncePerTurn?.blocked?.(p,
          { pakikiGlove: true, _skill: true }, st2.battle) };
    }
    // ---------- C 组合饰品矩阵（真实 useCard 链路） ----------
    {
      const combos = [
        ["淫技技师手套", "快乐玩具"],
        ["快乐玩具", "鬼王扑克"],
        ["快乐玩具", "魅魔钢叉"],
        ["快乐玩具", "刺客胶衣"],
        ["快乐玩具", "军令状"],
        ["快乐玩具", "1124号长舌头"],
        ["快乐玩具", "武器库"],
        ["淫技技师手套", "鬼王扑克"],
        ["淫技技师手套", "魅魔钢叉"],
        ["淫技技师手套", "军令状"],
      ];
      const mkU = (uid, side, relics, extra = {}) => Object.assign({ uid, side,
        name: uid, ref: uid, hp: 300, maxHp: 300, block: 0, intent: 2,
        stats: { attack: 40, magic: 52, speed: 30, maxHp: 300, bloodlust: 2,
          handLimit: 5, drawPerTurn: 2, initialDraw: 1 },
        hand: [], deck: [], discard: [], consumed: [], statuses: [], skills: [],
        battleRelics: relics, pileStats: { deck: [], discard: [], consumed: [] } }, extra);
      const results = [];
      for (const relics of combos) {
        const u = mkU("u", "enemy", relics, { ai: "tenri_pakiki",
          ref: "tenri_pakiki", name: "帕琦琦" });
        const foe = mkU("f", "ally", []);
        const st = { log: [], settings: {}, battle: { allies: [foe], enemies: [u],
          turn: 1, phase: 4, activeUid: "u", locked: false, animQueue: [],
          played: [], combo: 0, missionId: "tenri_institute" } };
        W.state = st;
        // 手牌：红战术牌 / 黑战术牌 / 红杀 / 黑非战术
        u.hand = [
          { name: "红战术", suit: "♥", type: "tactic", smallProfit: true, text: "x" },
          { name: "黑战术", suit: "♠", type: "tactic", armyOrder: true, text: "x" },
          { name: "红杀", suit: "♦", type: "slash", text: "x" },
          { name: "黑闪", suit: "♣", type: "response", text: "x" },
        ];
        const before = u.hand.map(c => ({ name: c.name, type: c.type,
          hasOriginal: !!c._pakikiOriginal }));
        // 模拟「出牌前」：快乐玩具就地改写当前要打出的战术牌
        const play = u.hand[0];
        S.beforeCardPlayed(st, u, play);
        const afterBefore = { name: play.name, type: play.type,
          hasOriginal: !!play._pakikiOriginal, convertedFrom: play.convertedFrom };
        // 还原
        S.revertCard(st, u, foe, play);
        const afterRevert = { name: play.name, type: play.type,
          hasOriginal: !!play._pakikiOriginal, smallProfit: !!play.smallProfit };
        // 手套技能卡是否被快乐玩具误改写
        const gloveSkill = { name: "淫技技师手套", type: "tactic",
          pakikiGlove: true, _skill: true, _relicSkill: true };
        S.beforeCardPlayed(st, u, gloveSkill);
        const gloveSafe = gloveSkill.name === "淫技技师手套"
          && !!gloveSkill.pakikiGlove && !gloveSkill._pakikiOriginal;
        // 红色战术牌当手套 cost：是否把带 _pakikiOriginal 的牌直接入弃牌堆
        const cost = u.hand[0];
        const st2 = { log: [], battle: { allies: [foe], enemies: [u], turn: 2,
          phase: 4, activeUid: "u", locked: false, animQueue: [], played: [], combo: 0 } };
        W.state = st2;
        const usedCards = [];
        let gloveRes = null, gloveErr = null;
        if (relics.includes("淫技技师手套")) {
          try {
            gloveRes = S.useSkillCard(st2, u, foe,
              { name: "淫技技师手套", type: "tactic", pakikiGlove: true, _skill: true },
              { useCard: (s, a, t, c) => usedCards.push({ name: c.name,
                converted: !!c._entityConversion, convertedFrom: c.convertedFrom }) });
          } catch (e) { gloveErr = String(e); }
        }
        const discardNames = (u.discard || []).map(c => c.name);
        const polluted = (u.discard || []).filter(c =>
          c.name === "淫杀" || c._pakikiOriginal || c._pakikiHappyToy).length;
        results.push({ relics: relics.join("+"), before, afterBefore, afterRevert,
          gloveSafe, gloveRes, gloveErr, usedCards,
          handAfter: u.hand.map(c => c.name), discardNames, polluted });
      }
      R.combos = results;
    }
    // ---------- C2 玩家侧：手套 + 其他选牌饰品的技能栏链路 ----------
    {
      const mkP = (uid, side, extra = {}) => Object.assign({ uid, side, name: uid,
        ref: uid, hp: 300, maxHp: 300, block: 0, intent: 2,
        stats: { attack: 40, magic: 52, speed: 30, maxHp: 300, bloodlust: 2,
          handLimit: 5, drawPerTurn: 2, initialDraw: 1 },
        hand: [], deck: [], discard: [], consumed: [], statuses: [], skills: [],
        battleRelics: [], pileStats: { deck: [], discard: [], consumed: [] } }, extra);
      const u = mkP("u", "ally", { battleRelics: ["淫技技师手套", "魅魔钢叉"] });
      const foe = mkP("f", "enemy", {});
      u.hand = [
        { name: "红战术", suit: "♥", type: "tactic", text: "x" },
        { name: "黑杀", suit: "♠", type: "slash", text: "x" },
      ];
      const st = { log: [], settings: {}, battle: { allies: [u], enemies: [foe],
        turn: 1, phase: 4, activeUid: "u", locked: false, animQueue: [],
        played: [], combo: 0, missionId: "tenri_institute",
        selectedCardIndex: null, selectedSkillCard: null, pendingTargetUid: null } };
      W.state = st;
      const play = W.BattleCardPlayability({
        isKillCard: c => c?.type === "slash" || /杀$/.test(c?.name || ""),
      });
      const glove = { name: "淫技技师手套", type: "tactic", pakikiGlove: true,
        _skill: true, _relicSkill: true };
      const fork = { name: "魅魔钢叉", type: "tactic", succubusFork: true,
        _skill: true, _relicSkill: true };
      R.playerChain = {
        gloveNeedsHand: play.needsSingleHand(glove),
        forkNeedsHand: play.needsSingleHand(fork),
        redOk: play.canSelectHandCost(u, glove, u.hand[0], st.battle, 0),
        blackRejected: !play.canSelectHandCost(u, glove, u.hand[1], st.battle, 1),
        gloveCanPlay: play.canPlay(u, glove, st.battle),
        // 无红牌时应置灰
        gloveGreyNoRed: (() => {
          const u2 = mkP("u2", "ally", { battleRelics: ["淫技技师手套"] });
          u2.hand = [{ name: "黑杀", suit: "♠", type: "slash" }];
          return !play.canPlay(u2, glove, st.battle);
        })(),
        // 未装手套时 activeRelicUnavailable 应置灰
        gloveGreyNoRelic: (() => {
          const u3 = mkP("u3", "ally", { battleRelics: [] });
          u3.hand = [{ name: "红杀", suit: "♥", type: "slash" }];
          return !play.canPlay(u3, glove, st.battle);
        })(),
      };
    }
    // ---------- D 快乐玩具 × 其他就地转换饰品 ----------
    {
      const names = W.RelicSystem.all(W.state).map(d => d.name);
      R.allRelics = { count: names.length,
      ghoul: names.filter(n => /尸女/.test(n)),
        active: names.filter(n => W.RelicSystem.isActive(n)),
        pakiki: ["淫技技师手套", "快乐玩具"].filter(n => names.includes(n)) };
    }
    R.pageErrors = 0;
    return R;
  });
  await browser.close();
  const T = [], ck = (name, ok, detail) => T.push({ name, ok: !!ok, detail });
  const h = out.heroData || {};
  ck("01 英雄级难度名/文案/enemyRelics 开关", h.diffName === "英雄级"
    && h.enemyRelics === true && /300%/.test(h.attrText || ""), h);
  ck("02 帕琦琦英雄级缩放 1620/108/132/150", h.scaled && h.scaled.hp === 1620
    && h.scaled.attack === 108 && h.scaled.magic === 132 && h.scaled.speed === 150, h.scaled);
  ck("03 英雄级帕琦琦固定携带两件自身饰品",
    JSON.stringify(h.relics) === JSON.stringify(["淫技技师手套", "快乐玩具"])
    && JSON.stringify(h.groupRelics) === JSON.stringify(["淫技技师手套", "快乐玩具"]), h);
  ck("04 研究所英雄级精英组仍为「防爆队+帕琦琦+突击队」",
    JSON.stringify(h.groupIds) === JSON.stringify(["tenri_guard", "tenri_pakiki", "tenri_assault"]), h.groupIds);
  ck("05 英雄级帕琦琦 AI 首手是【快乐梦境】（不再被手套饰品挤掉）",
    out.heroAI?.move?.dream === true && out.heroAI?.move?.glove === false, out.heroAI?.move);
  ck("06 手套限一次后置灰，AI 仍推进到快乐梦境（不空转）",
    out.heroAIAfterGloveUsed?.dream === true, out.heroAIAfterGloveUsed);
  ck("07 非英雄级对照组 AI 同样是快乐梦境", out.normalAI?.dream === true, out.normalAI);
  ck("08 英雄级技能栏含「快乐梦境 + 淫技技师手套」两条主动技能",
    (out.heroAI?.activeSkills || []).length === 2
    && out.heroAI.activeSkills.some(x => x.name === "快乐梦境")
    && out.heroAI.activeSkills.some(x => x.name === "淫技技师手套" && x.source === "relic"),
    out.heroAI?.activeSkills);
  ck("09 SkillOncePerTurn 按 turn 号精确置灰两个帕琦琦技能",
    out.onceFields?.glove === "pakikiGlove" && out.onceFields?.dream === "pakikiHappyDream"
    && out.onceFields?.gloveBlockedAfterTurnFlag === true
    && out.onceFields?.gloveBlockedAfterFlag === false, out.onceFields);
  ck("10 useGlove 写 usedPakikiGloveTurn 且 canPlay 立刻置灰",
    out.gloveFlag?.usedPakikiGloveTurn === 1 && out.gloveFlag?.onceBlocked === true, out.gloveFlag);
  const pc = out.playerChain || {};
  ck("11 手套与魅魔钢叉同为「选手牌」饰品，红牌可选 / 黑牌拒绝",
    pc.gloveNeedsHand && pc.forkNeedsHand && pc.redOk && pc.blackRejected, pc);
  ck("12 装了手套且有红牌可发动；无红牌 / 未装手套均置灰",
    pc.gloveCanPlay && pc.gloveGreyNoRed && pc.gloveGreyNoRelic, pc);
  const cs = out.combos || [];
  ck("13 10 组饰品组合全部完成且手套技能卡不被快乐玩具误吞",
    cs.length === 10 && cs.every(c => c.gloveSafe === true), cs.map(c => c.relics));
  ck("14 快乐玩具组合：战术牌就地转淫杀且离手完整还原",
    cs.filter(c => c.relics.includes("快乐玩具")).every(c =>
      c.afterBefore.name === "淫杀" && c.afterBefore.hasOriginal
      && c.afterRevert.name === "红战术" && c.afterRevert.smallProfit
      && !c.afterRevert.hasOriginal));
  ck("15 任何组合都不污染弃牌堆（无淫杀残留 / 无 _pakikiOriginal 残留）",
    cs.every(c => c.polluted === 0), cs.filter(c => c.polluted).map(c => c.relics));
  ck("16 手套组合正常生成【淫杀】转换牌，convertedFrom 为原红牌",
    cs.filter(c => c.relics.includes("淫技技师手套")).every(c =>
      c.gloveRes === true && !c.gloveErr && (c.usedCards || []).length === 1
      && c.usedCards[0].name === "淫杀" && c.usedCards[0].converted === true
      && c.usedCards[0].convertedFrom === "红战术"));
  // 337/343 夏娃重刃 2 件后全库 46 / 主动 8；347【被合体的食尸鬼少女们】
  // 再补【尸女乳房】（主动）与【尸女鬼淫手】（被动）→ 48 件 / 主动 9 件。
  ck("17 全库 48 件饰品可见、9 件主动饰品、帕琦琦与合体食尸鬼两批均已注册",
    out.allRelics?.count === 48 && out.allRelics?.active?.length === 9
    && out.allRelics?.active?.includes("淫技技师手套")
    && out.allRelics?.active?.includes("魔王名器")
    && out.allRelics?.active?.includes("尸女乳房")
    && out.allRelics?.ghoul?.length === 2
    && out.allRelics?.pakiki?.length === 2, out.allRelics);
  ck("18 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));
  const failed = T.filter(x => !x.ok);
  console.log(`帕琦琦饰品冲突 / 英雄级 · 317 实机矩阵  通过 ${T.length - failed.length} / ${T.length}`);
  failed.forEach(x => console.log(`  ❌ ${x.name}${x.detail !== undefined ? " — " + JSON.stringify(x.detail) : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
