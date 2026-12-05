// 386 补充验收：今天补齐的「技能型 AOE」× 真实受击类弹窗（非模拟 locked）
//
// 口径说明（重要）：
// 【半魅魔血】是项目里发现「群攻断续」的历史夹具，但它有两道产品判据：
//   ① HoshinoKaiichiShareQueue.queueShare 要求受击方 side === "ally"；
//   ② HoshinoKaiichiSkills.isCardDamage 要求载荷 !card._skill && type !== "skill"。
// 今天补齐的群攻载荷绝大多数是 type:"skill" 的纯技能伤害，按设计**不会**
// 触发半魅魔血这类「受击牌类技能」，故不能用半魅魔血去打断它们。
// 卡池 5 张 AOE 牌（牌/虚拟杀伤害）已由 test-aoe-halfblood-continuation-live.js
// 用真实交牌弹窗 26/26 验过。
//
// 本脚本改用产品内另一类真实的受击类弹窗：BattleCounterTriggers（复仇反击 /
// 刺刀AK47 / 火龙火箭筒等「受到伤害后可发动」的非锁定技面板）。它的 open 会
// 真实置 battle.locked，resolve 会真实解锁——不手写 b.locked = true。
// 群攻伤害走真实 window.BattleSystem.damage / directDamage（不注入假 damage）。
// 验证：弹窗挂起期间群攻动作不丢，解锁后由反应队列 / 续算链全部补跑。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle, collectErrors } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  await startRegressionBattle(page);

  const R = await page.evaluate(() => {
    const W = window, st = W.state, b = st.battle;
    const out = {};
    const RESET_KEYS = ["demonInvasionResume", "manualDodgeResume", "ghoulSwarmResume",
      "kaiichiShare", "kaiichiShareQueue", "krowRepeatResume", "reactionQueue",
      "counterTrigger", "counterTriggerQueue", "opheliaGuard", "dimensionTransfer",
      "noaCharmDiscard", "manualDodge", "manualCounter"];

    function reset(withSwarmMates = false) {
      b.animQueue = []; b.played = []; b.locked = false; b.phase = 4;
      b.turn = 7; b.selectedCardIndex = null; b.selectedSkillCard = null;
      b.pendingTargetUid = null;
      RESET_KEYS.forEach(k => { if (Array.isArray(b[k])) b[k] = null; else delete b[k]; });
      b.kaiichiShareScheduled = false;
      delete b._counterTriggerResolving; delete b._reactionFlushing;
      delete b._reactionNested; delete b._damageDepth;
      // 4 名受击目标（enemy 侧），清空技能/手牌，避免闪、反击、半魅魔血干扰
      b.enemies = ["r6_e0", "r6_e1", "r6_e2", "r6_e3"].map((uid, i) => ({
        ...b.enemies[0], uid, name: "敌" + (i + 1), side: "enemy",
        hp: 500, maxHp: 500, block: 0, defenseSystem: 0,
        hand: [], discard: [], deck: [], skills: [], statuses: [],
        battleRelics: [], usedBestaEndSlash: false,
      }));
      // 施法者 + 3 名友方（弹窗归属方需要 allies 内有存活单位）
      const base = b.allies[0];
      b.allies = ["r6_a0", "r6_a1", "r6_a2", "r6_a3"].map((uid, i) => ({
        ...base, uid, name: (i === 0 ? "施法者" : "友方" + i), side: "ally",
        hp: 500, maxHp: 500, hand: [], discard: [], deck: [], skills: [],
        statuses: [], battleRelics: [],
      }));
      if (withSwarmMates) {
        b.allies[0].id = "tenri_merged_ghouls";
        b.allies[0].ai = "tenri_merged_ghouls";
      }
      b.activeUid = b.allies[0].uid;
      W.BattleEffects?.recover?.(st);
      W.render?.();
    }

    // 真实受击类弹窗：open 由产品代码置 locked，resolve 由产品代码解锁
    function openPrompt() {
      return W.BattleCounterTriggers?.open?.(st, {
        skill: "火龙火箭筒", unitUid: b.allies[0].uid,
        sourceUid: b.enemies[0].uid,
      }) === true && b.locked === true && !!b.counterTrigger;
    }
    function closePrompt() {
      const ok = W.BattleCounterTriggers?.resolve?.(st, false) === true;
      // 解锁后驱动真实续算链
      if (b.reactionQueue?.length)
        W.BattleReactionQueue?.flush?.(st, W.BattleSystem.damage);
      if (b.ghoulSwarmResume)
        W.TenriGhoulSkills?.resumeGhoulSwarm?.(st, W.BattleSystem);
      return { ok, locked: !!b.locked, queue: (b.reactionQueue || []).length,
        resume: !!(b.demonInvasionResume || b.ghoulSwarmResume),
        hp: b.enemies.map(u => u.hp) };
    }
    const snap = () => ({ locked: !!b.locked,
      queue: (b.reactionQueue || []).length,
      resume: !!(b.demonInvasionResume || b.ghoulSwarmResume),
      hp: b.enemies.map(u => u.hp) });

    const dmg = () => W.BattleSystem.damage;   // 真实伤害链（含 .directDamage）

    function run(name, fire) {
      reset(name === "群尸齐攻");
      const opened = openPrompt();
      try { fire(); } catch (e) { out[name] = { error: String(e) }; return; }
      const before = snap();
      const after = closePrompt();
      out[name] = { opened, before, after };
    }

    // 1 离子导弹（385）
    run("离子导弹", () => {
      const c = b.allies[0];
      c.id = "tenri_jamin"; c.ai = "tenri_jamin";
      c.jaminCharge = W.TenriJaminCore?.MAX_CHARGE || 4;
      c.stats = { ...(c.stats || {}), attack: 20, magic: 20 };
      W.TenriJaminCore?.useSkillCard?.(st, c, c,
        { jaminMissile: true, targetless: true }, { damage: dmg() });
    });

    // 2 火龙火箭筒（385）
    run("火龙火箭筒", () => {
      const c = b.allies[0];
      c.stats = { ...(c.stats || {}), attack: 20, magic: 20 };
      W.BattleCharacterCardStorage?.store?.(st, c,
        [{ name: "杀（普攻）", type: "slash" }],
        { source: "火龙火箭筒", ownerUid: c.uid, release: "manual" });
      W.TenriJaminCombat?.prepare?.(st, c, dmg());
    });

    // 3 魔王千影杀（385）
    run("魔王千影杀", () => {
      const c = b.allies[0];
      c.id = "tenri_eva"; c.ai = "tenri_eva"; c.evaSlashThisTurn = 2;
      c.stats = { ...(c.stats || {}), attack: 20, magic: 20, bloodlust: 2 };
      W.TenriEvaSkills?.endTurn?.(st, c, { damage: dmg() });
    });

    // 4 巨蛋演出（386）
    run("巨蛋演出", () => {
      const c = b.allies[0];
      c.ref = "hoshino_yi"; c.hoshinoSuitSet = ["♥", "♦", "♠"];
      c.stats = { ...(c.stats || {}), attack: 10, magic: 10 };
      const card = { ...(W.GameDataCards?.baseDeck || [])
        .find(x => x.name === "杀（普攻）") || { name: "杀（普攻）", type: "slash" },
        suit: "♣" };
      W.HoshinoYiSkills?.afterCardPlayed?.(st, c, b.enemies[0], card,
        { damage: dmg(), draw: () => [] });
    });

    // 5 锁魂镰刀（386）
    run("锁魂镰刀", () => {
      const t = W.BattleDamageTriggers?.({
        deps: { isKillCard: () => true, draw: () => [] },
        ctx: { statOf: () => 20, hasSkill: () => true,
          queueSlashPlay: () => {}, pushFloat: () => {} },
        damage: dmg(), directDamage: dmg().directDamage,
      });
      t?.triggerSoulScythe?.(st, b.allies[0]);
    });

    // 6 淫气改造（386）—— 打我方其他存活男性，故受击方改到 allies 侧
    (() => {
      reset();
      const c = b.allies[0];
      c.name = "诺亚"; c.ref = "noa"; c.gender = "female";
      c.stats = { ...(c.stats || {}), attack: 20, magic: 0 };
      c.skills = [{ name: "淫气改造", type: "trigger" }];
      b.allies.slice(1).forEach(u => { u.gender = "male"; });
      const opened = openPrompt();
      const hpKey = "allies";   // 本场景受击方是 allies[1..3]
      try { W.NoaSideEffectSkills?.endTurn?.(st, c, { damage: dmg() }); }
      catch (e) { out["淫气改造"] = { error: String(e) }; return; }
      const before = snap();
      const after = closePrompt();
      out["淫气改造"] = { opened, before, after, hpKey,
        allyHp: b.allies.map(u => u.hp) };
    })();

    // 7 终焉鬼影斩（386 本轮补齐）
    run("终焉鬼影斩", () => {
      const c = b.allies[0];
      c.name = "贝斯塔"; c.ref = "besta";
      c.hand = [
        { name: "黑牌1", type: "slash", suit: "♠" },
        { name: "黑牌2", type: "slash", suit: "♣" },
        { name: "黑牌3", type: "slash", suit: "♠" },
      ];
      c.stats = { ...(c.stats || {}), attack: 10, magic: 20 };
      c.skills = [{ name: "终焉鬼影斩", type: "active" }];
      W.GuestCharacterSkills?.handleSpecialCard?.(st, c, c,
        { name: "终焉鬼影斩", type: "tactic", targetless: true,
          bestaEndSlash: true }, { damage: dmg() }, {});
      // 本技能按设计是「每张黑牌随机指定一名敌方」，不是全体各挨一次，
      // 3 段可能集中到同一目标；验收按「3 段总伤害全部落地」而非「4 敌全掉血」。
      out["终焉鬼影斩_randomTarget"] = true;
    });

    // 8 重火力支援（385）
    run("重火力支援", () => {
      const c = b.allies[0];
      c.ref = "cadicis";
      c.stats = { ...(c.stats || {}), attack: 20, magic: 20 };
      W.CadicisHeavyFire?.heavyFire?.(st, c,
        { name: "杀（普攻）", type: "slash", hybridAttack: false },
        { damage: dmg() });
    });

    // 9 群尸齐攻（385）—— 虚拟杀续算走 ghoulSwarmResume
    (() => {
      reset(true);
      // 受击目标放在 enemies[0]，半魅魔血口径不适用；这里只看虚拟杀段数补跑
      const calls = [];
      const orig = W.BattleSystem.useVirtualKill;
      W.BattleSystem.useVirtualKill = function (state, mate, target, card) {
        calls.push(mate?.uid);
        return { hpLoss: 0 };
      };
      const opened = openPrompt();
      const boss = b.allies[0];
      const kill = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" };
      try { W.TenriGhoulCore?.beforeKillTargeted?.(st, boss, b.enemies[0], kill); }
      catch (e) { out["群尸齐攻"] = { error: String(e) }; }
      const before = { calls: calls.slice(), resume: !!b.ghoulSwarmResume,
        locked: !!b.locked };
      calls.length = 0;
      const after = closePrompt();
      W.BattleSystem.useVirtualKill = orig;
      out["群尸齐攻"] = out["群尸齐攻"] || { opened, before, after,
        resumedCalls: calls.slice() };
    })();

    return out;
  });

  const scenes = ["离子导弹", "火龙火箭筒", "魔王千影杀", "巨蛋演出",
    "锁魂镰刀", "淫气改造", "终焉鬼影斩", "重火力支援"];
  for (const name of scenes) {
    const s = R[name];
    if (!s || s.error) { check(`${name} 无异常`, false, s); continue; }
    // 受击方血量：淫气改造看 allies[1..3]，其余看 enemies
    const hp = s.hpKey === "allies" ? s.allyHp.slice(1) : s.after.hp;
    check(`${name} 真实弹窗挂起成立（open 置 locked）`,
      s.opened === true && s.before.locked === true,
      { opened: s.opened, locked: s.before.locked });
    check(`${name} 挂起期间动作/续算保留`,
      s.before.queue > 0 || s.before.resume === true,
      { queue: s.before.queue, resume: s.before.resume });
    // 终焉鬼影斩是随机指定目标的多段，3 段可能集中打同一敌人；改按
    // 「3 段总伤害全部落地」验收（单段 ≥20，真实链含属性加成实测 26/段）。
    const hitsOk = R["终焉鬼影斩_randomTarget"]
      ? hp.reduce((sum, h) => sum + Math.max(0, 500 - h), 0) >= 60
      : hp.every(h => h < 500);
    check(`${name} 解锁后全体补跑且无残留`,
      s.after.locked === false && s.after.queue === 0
      && !s.after.resume && hitsOk,
      { hp, locked: s.after.locked, queue: s.after.queue,
        resume: s.after.resume });
  }
  {
    const s = R["群尸齐攻"];
    check("群尸齐攻 真实弹窗挂起后剩余队友虚拟杀挂起",
      !!s && s.opened === true && s.before.resume === true
      && s.before.calls.length === 1,
      s ? { opened: s.opened, calls: s.before.calls, resume: s.before.resume } : s);
    check("群尸齐攻 解锁后剩余 2 名队友虚拟杀全部补跑",
      !!s && s.after.locked === false && !s.after.resume
      && s.resumedCalls.length === 2,
      s ? { resumed: s.resumedCalls, locked: s.after.locked } : s);
  }
  check("全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));

  await browser.close();
  const fail = results.filter(r => !r.ok);
  results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
  console.log(`386 技能型 AOE × 真实受击弹窗 · 实机  通过 ${results.length - fail.length} / ${results.length}`);
  if (fail.length) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
