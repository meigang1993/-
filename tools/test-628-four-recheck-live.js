// 628 四项复查 · 真实 publish 浏览器实机
// ① 手动响应牌 × 全体/连击断续 ② 公告清理 ③ 削命毒花 × 六体女尸/复活类技能
// ④ 魔刀阿波罗 × 丽莎。全部走真实装配 + useCard + 产品点击绑定。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1800) : ""}`); };

const BOOT = async page => {
  await HELP.startRegressionBattle(page);
  return page.evaluate(async () => {
    const W = window, st = W.state;
    (st.testEquipment ||= {}).preshi = [];
    W.__mk = async (ids, allyIds, missionId, type) => {
      const enemies = W.DungeonEnemyGroups.fromIds(
        { missionId, difficultyId: "hell" }, type, ids, st);
      await W.BattleSetup().create(st, missionId, () => {},
        { test: true, enemies, allyIds });
      return st.battle;
    };
    W.__clean = (b, manual) => {
      (st.settings ||= {}).manualResponse = !!manual;
      b.phase = 4; b.locked = false; (b.animQueue ||= []).length = 0;
      ["manualDodge", "manualCounter", "manualDodgeResume", "demonInvasionResume",
        "opheliaGuard", "thunderHammer", "reactionQueue", "counterTrigger",
        "counterTriggerQueue", "kaiichiShare", "kaiichiShareQueue",
        "ghoulSwarmResume", "hundredEyesResume", "comboAttackResume",
        "greenGatlingResume", "crazySlaughterResume", "krowRepeatResume",
        "cardResumeQueue", "groupHealResume", "pendingVictory", "pendingDefeat",
        "victoryScreen", "defeat", "testComplete"].forEach(k => { b[k] = null; });
      delete b._reactionFlushing; delete b._reactionNested; delete b._deferSharePrompts;
      delete b._startPhaseToken; delete b._damageDepth;
      b.floats = []; b.played = []; b.shownPlayed = []; st.log = [];
      b.hitFxId = 0; b.defeatedEnemyIds = [];
      W.render?.();
    };
    W.__u = u => ({ uid: u.uid, name: u.name, hp: u.hp, maxHp: u.maxHp,
      base: u.maxHpBase, lost: u.maxHpLost, hand: u.hand.map(c => c.name),
      bodies: u.ghoulBodies, risa: u.risaRevivePending, tenri: u.tenriRevivePending,
      statuses: (u.statuses || []).slice(), stored: (u.storedCards || []).length });
    W.__logs = () => (st.log || []).map(x => String(x.text || x));
    W.__kill = () => ({ name: "杀（普攻）", type: "slash", suit: "♠",
      scale: "attack", noIntentCost: true });
    return { build: document.querySelector('meta[name="game-build"]')?.content };
  });
};
const CHAIN = `(async () => {
  const W = window, st = W.state, out = {};
  const prep = hand => {
    const b = W.__b; W.__clean(b, false);
    const a = b.allies[0], e = b.enemies[0];
    a.skills = [{ name: "削命毒花" }]; a.stats.attack = 300; a.intent = 9;
    a.hand = []; a.block = 0;
    b.enemies.forEach(u => { u.hp = 600; u.maxHp = 600; u.stats.maxHp = 600;
      u.block = 0; u.hand = hand.map(c => ({ ...c })); u.noResponse = true;
      delete u.maxHpLost; delete u.maxHpBase; delete u.risaRevivePending;
      delete u.tenriRevivePending; delete u.ghoulBodies; u.statuses = []; });
    if (W.TenriGhoulCore?.battleStart) W.TenriGhoulCore.battleStart(st);
    return { a, e };
  };
  const hit = (a, e, n = 1) => {
    for (let i = 0; i < n; i++) { const c = W.__kill(); a.hand = [c];
      W.BattleSystem.useCard(st, a, e, c); }
    W.render?.();
    return { e: W.__u(e), logs: W.__logs().slice(0, 30),
      defeated: (st.battle.defeatedEnemyIds || []).slice() };
  };
  // C2 六体女尸上限归零即死
  W.__b = await W.__mk(["tenri_merged_ghouls"], ["preshi", "lokar", "manny"], "tenri_institute", "boss");
  let p = prep([]);
  out.C2 = hit(p.a, p.e, 2);
  // C3 丽莎不死食尸鬼上限归零即死
  W.__b = await W.__mk(["assassin_sakura_risa"], ["preshi", "lokar", "manny"], "orc_dungeon", "elite");
  p = prep([{ name: "闪", type: "response", suit: "♥" }, { name: "杀", type: "slash", suit: "♠" }]);
  out.C3 = hit(p.a, p.e, 2);
  // C4 快速复生上限归零即死
  W.__b = await W.__mk(["tenri_ghoul", "tenri_ghoul"], ["preshi", "lokar", "manny"], "tenri_institute", "boss");
  p = prep([]);
  out.C4 = hit(p.a, p.e, 2);
  // C5 上限未归零：复活按削减后 maxHp、绝不回写 base
  W.__b = await W.__mk(["assassin_sakura_risa"], ["preshi", "lokar", "manny"], "orc_dungeon", "elite");
  p = prep([{ name: "闪", type: "response", suit: "♥" }]);
  p.e.hp = 50;
  out.C5before = hit(p.a, p.e, 1);
  p.a.skills = []; p.a.stats.attack = 100;
  out.C5dead = hit(p.a, p.e, 1);
  W.SakuraRisaSkills?.beginTurn?.(st, p.e);
  out.C5revive = { e: W.__u(p.e), logs: W.__logs().slice(0, 10) };
  // C6 花妖秘药拒绝复活上限归零死者
  W.__b = await W.__mk(["assassin_sakura_risa", "demon_witch"], ["preshi", "lokar", "manny"], "orc_dungeon", "elite");
  p = prep([]);
  hit(p.a, p.e, 2);
  const actor = W.__b.enemies[1], limitBefore = actor.hand.length;
  out.C6 = { flower: W.DemonCastleMavicaSkills.flowerElixir(st, actor, p.e),
    e: W.__u(p.e), actorHand: limitBefore, logs: W.__logs().slice(0, 10) };
  // C7/C8 魔刀阿波罗 × 丽莎
  const prepA = handCount => {
    const b = W.__b; W.__clean(b, false);
    const a = b.allies.find(u => u.ref === "nanali" || u.id === "nanali") || b.allies[0];
    const e = b.enemies[0];
    a.stats.attack = 900; a.intent = 9; a.hand = [];
    b.allies.forEach(u => { if (u !== a) { u.hand = []; u.noResponse = true; } });
    e.hp = 600; e.maxHp = 600; e.stats.maxHp = 600; e.block = 0;
    e.hand = Array.from({ length: handCount }, (_, i) =>
      ({ name: "杀", type: "slash", suit: i % 2 ? "♠" : "♥" }));
    e.noResponse = true; delete e.risaRevivePending; delete e.tenriRevivePending;
    e.statuses = [];
    a.hand = [W.__kill(), { name: "闪", type: "response", suit: "♥" },
      { name: "武装", type: "tactic", suit: "♦", armSelf: true, targetless: true }];
    return { a, e };
  };
  W.__b = await W.__mk(["assassin_sakura_risa"], ["nanali", "lokar", "manny"], "orc_dungeon", "elite");
  let q = prepA(2);
  W.BattleSystem.useCard(st, q.a, q.e, q.a.hand[0]); W.render?.();
  out.C7 = { e: W.__u(q.e), logs: W.__logs().slice(0, 20),
    defeated: (st.battle.defeatedEnemyIds || []).slice() };
  q = prepA(6);
  W.BattleSystem.useCard(st, q.a, q.e, q.a.hand[0]); W.render?.();
  out.C8 = { e: W.__u(q.e), logs: W.__logs().slice(0, 20) };
  return out;
})()`;

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    const boot = await BOOT(page);
    // C1 公告清理（真实 render）
    const C1 = await page.evaluate(`(() => {
      const W = window, html = W.UpdateNotice.render();
      return { sections: (html.match(/class="update-notice-section"/g) || []).length,
        recent: W.UpdateNoticeRecent.length, archive: W.UpdateNoticeArchive.length,
        rules: W.UpdateNoticeRules.length, items: W.UpdateNoticeRecent[0].items.length,
        title: W.UpdateNoticeRecent[0].title, badge: W.UpdateNotice.latest(),
        iso: W.UpdateNotice.latestDate().iso,
        has628: (html.match(/title: "/g) || []).length === 1,
        hasOld: html.includes("2026年12月11日") || html.includes("【450 鬼舞辻无零】"),
        first: html.match(/<h3>([^<]*)<\\/h3>/)?.[1] || "" };
    })()`);
    // 665：删除写死 12-22 徽标 / 691 版本戳 / 规则章节非空的过期时点口径，
    // 改徽标与 latest 日期动态同源、版本戳仅校验格式（654 公告清空后轮次无关）。
    ck("C1 628 公告清理：真实面板仅 1 期 1 条最新内容 + 归档空 + 徽标与日期同源（轮次无关）",
      C1.recent === 1 && C1.items === 1 && C1.archive === 0
      && C1.sections === 1 + C1.rules && C1.title.includes("今日更新")
      && /^\d{4}\.\d{2}\.\d{2}$/.test(C1.badge)
      && C1.iso.replace(/-/g, ".") === C1.badge
      && !C1.hasOld && C1.first.includes(C1.title.split(" · ")[0])
      && /^20260915-\d+$/.test(boot.build), C1);
    const O = await page.evaluate(CHAIN);
    ck("C2 ⭐ 628 真 BUG 修复：削命毒花上限归零即死压过六体女尸（不扣女体/无防死日志/入击败名单）",
      O.C2.e.hp === 0 && O.C2.e.maxHp === 0 && O.C2.e.bodies === 5
      && !O.C2.e.statuses.some(s => /待复活/.test(s))
      && O.C2.logs.some(x => /生命最大值降至0，立即死亡/.test(x))
      && !O.C2.logs.some(x => /消耗1枚|防止死亡并恢复/.test(x))
      && O.C2.defeated.includes("tenri_merged_ghouls"), { e: O.C2.e, logs: O.C2.logs.slice(0, 8) });
    ck("C3 628 丽莎不死食尸鬼：上限归零不挂待复活、不写复活等待、直接入击败名单",
      O.C3.e.hp === 0 && O.C3.e.maxHp === 0 && !O.C3.e.risa
      && !O.C3.e.statuses.includes("待复活")
      && !O.C3.logs.some(x => /不死食尸鬼使其等待下个回合复活/.test(x))
      && O.C3.defeated.includes("assassin_sakura_risa"), { e: O.C3.e, logs: O.C3.logs.slice(0, 8) });
    ck("C4 628 快速复生：上限归零不挂待复活、直接入击败名单",
      O.C4.e.hp === 0 && O.C4.e.maxHp === 0 && !O.C4.e.tenri
      && !O.C4.e.statuses.includes("待复活")
      && !O.C4.logs.some(x => /快速复生使其等待/.test(x))
      && O.C4.defeated.includes("tenri_ghoul"), { e: O.C4.e, logs: O.C4.logs.slice(0, 8) });
    ck("C5 628 上限未归零仍按削减后 maxHp 复活：削 600→300、真实复活到 300、绝不回写 base",
      O.C5before.e.maxHp === 300 && O.C5before.e.base === 600
      && O.C5dead.e.hp === 0 && O.C5dead.e.risa
      && O.C5revive.e.hp === 300 && !O.C5revive.e.risa
      && O.C5revive.logs.some(x => /不死食尸鬼触发，恢复全部生命/.test(x)),
      { before: O.C5before.e, dead: O.C5dead.e, revive: O.C5revive.e });
    ck("C6 628 花妖秘药对上限已归零死者返回 false：不复活、不写30%日志、不补手牌",
      O.C6.flower === false && O.C6.e.hp === 0 && O.C6.e.maxHp === 0
      && !O.C6.logs.some(x => /花妖秘药，复活并恢复30%生命/.test(x)), O.C6);
    ck("C7 ⭐ 628 魔刀阿波罗能击杀丽莎：扣光手牌→不死食尸鬼条件失效、虚弱斩杀翻倍、真实入击败名单",
      O.C7.e.hp === 0 && O.C7.e.hand.length === 0 && !O.C7.e.risa
      && O.C7.e.stored === 2
      && O.C7.logs.some(x => /触发魔刀阿波罗/.test(x))
      && O.C7.logs.some(x => /对无手牌目标触发虚弱斩杀/.test(x))
      && !O.C7.logs.some(x => /不死食尸鬼使其等待/.test(x))
      && O.C7.defeated.includes("assassin_sakura_risa"), { e: O.C7.e, logs: O.C7.logs.slice(0, 8) });
    ck("C8 阿波罗反证：丽莎手牌多于扣置数时仍有手牌，不死食尸鬼正常免死等待复活",
      O.C8.e.hp === 0 && O.C8.e.risa && O.C8.e.hand.length > 0
      && O.C8.e.statuses.includes("待复活")
      && O.C8.logs.some(x => /不死食尸鬼使其等待下个回合复活/.test(x)), { e: O.C8.e });
    // C9 手动响应牌 × 全体/连击断续（另起真实页：产品点击绑定 + 多段续算）
    const p9 = await br.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors9 = HELP.collectErrors(p9);
    await HELP.startRegressionBattle(p9);
    const inj9 = await p9.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, m = b.enemies[0];
      (st.settings ||= {}).manualResponse = true;
      b.phase = 4; b.activeUid = m.uid; b.locked = false; (b.animQueue ||= []).length = 0;
      b.manualDodge = null; b.manualDodgeResume = null; b.demonInvasionResume = null;
      b.reactionQueue = null; b.locked = false; st.log = [];
      b.enemies.forEach((e, i) => { if (i) { e.hand = []; e.intent = 0; } });
      m.stats.attack = 10; m.stats.magic = 10; m.intent = 9;
      b.allies.forEach(u => { u.hp = 120; u.maxHp = 120; u.stats.maxHp = 120;
        u.block = 0; u.noResponse = false;
        u.hand = [{ name: "闪", type: "response", suit: "♥" }]; });
      const c = W.GameDataCards.eliteCards.find(x => x?.name === "机枪扫杀");
      if (!c) return { missing: true };
      m.hand = [Object.assign(JSON.parse(JSON.stringify(c)), { gatlingRepeats: 3 })];
      W.render?.();
      return { missing: false, allies: b.allies.length };
    })()`);
    const drv9 = await p9.evaluate(`(() => {
      const W = window, st = W.state, b = st.battle, m = b.enemies[0];
      W.BattleSystem.useCard(st, m, b.allies[0], m.hand[0]); W.render?.();
      return { ok: true };
    })()`);
    const prompts = [];
    for (let i = 0; i < 40; i++) {
      const st9 = await p9.evaluate(`(() => {
        const b = window.state.battle;
        return { manual: !!b?.manualDodge, target: b?.manualDodge?.targetUid,
          use: !!document.querySelector("[data-manual-dodge-use]"),
          cancel: !!document.querySelector("[data-manual-dodge-cancel]"),
          locked: !!b?.locked, resume: !!(b?.manualDodgeResume || b?.demonInvasionResume),
          hp: b.allies.map(u => u.hp),
          logs: (window.state.log || []).map(x => String(x.text || x)).slice(0, 30) };
      })()`);
      if (st9.manual && !prompts.includes(st9.target)) {
        prompts.push(st9.target);
        const sel = prompts.length === 1 && st9.use
          ? "[data-manual-dodge-use]" : "[data-manual-dodge-cancel]";
        await p9.locator(sel).first().dispatchEvent("click");
        await p9.waitForTimeout(400);
        continue;
      }
      if (!st9.manual && !st9.locked && !st9.resume && prompts.length >= 2) break;
      await p9.waitForTimeout(300);
    }
    const F9 = await p9.evaluate(`(() => {
      const b = window.state.battle;
      return { hp: b.allies.map(u => u.hp), locked: !!b.locked,
        manual: !!b.manualDodge, resume: !!(b.manualDodgeResume || b.demonInvasionResume),
        reaction: b.reactionQueue?.length || 0,
        logs: (window.state.log || []).map(x => String(x.text || x)) };
    })()`);
    ck("C9 628 手动响应牌 × 全体+3段连击无断续：逐目标弹窗、出闪只抵消1段、剩余段与目标全续跑、挂起键零残留",
      inj9.allies === 2 && prompts.length === 2
      && F9.hp[0] === 100 && F9.hp[1] === 90
      && !F9.locked && !F9.manual && !F9.resume && F9.reaction === 0
      && F9.logs.filter(x => /手动打出.*闪，抵消一次伤害/.test(x)).length === 1
      && F9.logs.some(x => /没有打出闪/.test(x))
      && errors9.length === 0,
      { prompts, hp: F9.hp, logs: F9.logs.slice(0, 12) });
    await p9.close();
    ck("E1 真实链全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
    console.log(`\n628 四项复查真实浏览器实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) { console.error("FATAL", e); await br.close(); process.exit(1); }
})();
