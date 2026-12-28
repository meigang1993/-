// 699 实机：迅猛龙姬额外回合不再静默失效 / 艾琳觉醒态读档不半回滚 /
// 旧半回滚存档自愈 / 罗曼觉醒与离开战斗恢复 / 埃米尔三技能回归 / 命运邪眼弹窗 DOM。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " <- " + JSON.stringify(d).slice(0, 1800) : "")); } };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const O = await p.evaluate(async () => {
      const W = window, st = W.state, out = {};
      const enemies = (W.GameData.enemies.machine_factory || []).filter(e => e.type === "normal").slice(0, 3);
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "virtual_dragon_sword", "roman", "aileng", "lokar"], enemies });
      const b = st.battle;
      b.phase = 4; b.locked = false; b.animQueue = []; b.reactionQueue = null; b.played = [];
      const U = ref => b.allies.find(u => u.ref === ref);
      const E = U("emil"), S = U("virtual_dragon_sword"), R = U("roman"), A = U("aileng"), F = b.enemies;
      const names = u => (u.skills || []).map(s => s.name);
      const mk = (n, x = {}) => ({ name: n, suit: "♠", type: "tactic", uid: "n" + Math.random().toString(36).slice(2), ...x });
      const all = () => b.allies.concat(b.enemies);
      const clear = () => {
        b.animQueue = []; b.played = []; st.battleLog = []; b.locked = false; b.fateEyePrompt = null;
        b.selectedCardIndex = null; b.selectedSkillCard = null; b.pendingTargetUid = null;
        all().forEach(u => { u.hp = u.maxHp = 5000; u.hand = []; u.deck = []; u.discard = [];
          u.consumed = []; u.statuses = []; u.intent = 9; u.block = 0; u.noResponse = false;
          delete u.skipPlayPhase; delete u.usedEmilTentacleTrap;
          if (u.pileStats) { u.pileStats.deck = []; u.pileStats.discard = []; u.pileStats.consumed = []; } });
      };
      // 存档压缩 → 读档迁移的完整链路
      const reload = () => {
        const snap = JSON.parse(JSON.stringify({ battle: b, chars: st.chars, deck: st.deck }));
        W.GameStoreCompact.compactSaveData(snap);
        const migrated = { battle: snap.battle, chars: st.chars };
        const changed = W.StoreRepairs.normalizeMergedSkills(migrated);
        return { snap, migrated, changed,
          get: ref => names(migrated.battle.allies.find(u => u.ref === ref)),
          unit: ref => migrated.battle.allies.find(u => u.ref === ref) };
      };

      // ── A 迅猛龙姬：额外回合（不改 roundNo、只推进 b.turn）仍不可响应 ──
      clear(); b.roundNo = 1; b.roundOrder = [S.uid, E.uid, A.uid, F[0].uid];
      const slash = mk("杀（普攻）", { type: "slash" });
      W.BattleTurnState.resetBeginTurn(S, b, 1);
      const beforeBegin = !!S.raptorPrincessActive;
      W.NewCharacter677Core.beginTurn(st, S, false);
      const first = { active: !!S.raptorPrincessActive, round: S.raptorPrincessRound,
        turn: S.raptorPrincessTurn, noResp: W.VirtualDragonSwordSkills.noResponse(S, slash) };
      // cleanupTurn 推进 b.turn：插入式额外回合的实际情况
      b.turn = (b.turn || 0) + 1;
      W.BattleTurnState.resetBeginTurn(S, b, 1);
      const afterReset = !!S.raptorPrincessActive;
      W.NewCharacter677Core.beginTurn(st, S, false);
      const extra = { active: !!S.raptorPrincessActive, round: S.raptorPrincessRound,
        turn: S.raptorPrincessTurn, noResp: W.VirtualDragonSwordSkills.noResponse(S, slash) };
      // 同回合重入仍幂等（战报不重复）
      const logsBefore = (st.battleLog || []).map(String).filter(x => /迅猛龙姬/.test(x)).length;
      W.NewCharacter677Core.beginTurn(st, S, false);
      const idempotent = (st.battleLog || []).map(String).filter(x => /迅猛龙姬/.test(x)).length === logsBefore;
      // 次轮非先手
      b.turn += 1; b.roundNo = 2; b.roundOrder = [E.uid, S.uid, F[0].uid];
      W.BattleTurnState.resetBeginTurn(S, b, 1);
      W.NewCharacter677Core.beginTurn(st, S, false);
      const second = { active: !!S.raptorPrincessActive,
        noResp: W.VirtualDragonSwordSkills.noResponse(S, slash) };
      // 存档读档保留本回合态
      b.turn += 1; b.roundNo = 3; b.roundOrder = [S.uid, E.uid, F[0].uid];
      W.BattleTurnState.resetBeginTurn(S, b, 1);
      W.NewCharacter677Core.beginTurn(st, S, false);
      const rSave = reload();
      const rSaved = { active: !!rSave.unit("virtual_dragon_sword").raptorPrincessActive,
        round: rSave.unit("virtual_dragon_sword").raptorPrincessRound,
        turn: rSave.unit("virtual_dragon_sword").raptorPrincessTurn,
        noResp: W.VirtualDragonSwordSkills.noResponse(rSave.unit("virtual_dragon_sword"), slash) };
      out.raptor = { beforeBegin, first, afterReset, extra, idempotent, second, rSaved };

      // ── B 艾琳觉醒成功态读档：不得补回【征服欲望】 ──
      clear();
      A.skills = (W.GameData.characters.find(c => c.id === "aileng")?.skills || []).map(s => ({ ...s }));
      delete A.ailengAwakened; A.ailengDamageHits = 0;
      for (let i = 0; i < 8; i++) W.GuestAilengSkills.afterDamage(st, A, 1);
      out.success = { before: names(A), mark: A.ailengAwakened };
      const sSave = reload();
      out.success.after = sSave.get("aileng");
      out.success.changed = sSave.changed;
      out.success.markAfter = sSave.unit("aileng").ailengAwakened;

      // ── C 艾琳觉醒失败态读档：不得补回【征服欲望】【计算下注】 ──
      A.skills = (W.GameData.characters.find(c => c.id === "aileng")?.skills || []).map(s => ({ ...s }));
      delete A.ailengAwakened;
      W.GuestAilengSkills.onDeath(st);
      out.fail = { before: names(A), mark: A.ailengAwakened };
      const fSave = reload();
      out.fail.after = fSave.get("aileng");
      out.fail.changed = fSave.changed;

      // ── D 699 之前读档半回滚的旧存档自愈 ──
      A.skills = (W.GameData.characters.find(c => c.id === "aileng")?.skills || []).map(s => ({ ...s }));
      A.skills.push(W.GuestAilengSkills.normalizeSkills(A, [W.GuestAilengSkills.chargeSkill()])[0]);
      delete A.ailengAwakened;
      out.stale = { before: names(A) };
      const dSave = reload();
      out.stale.after = dSave.get("aileng");
      out.stale.changed = dSave.changed;
      out.stale.markAfter = dSave.unit("aileng").ailengAwakened;

      // ── E 罗曼觉醒态读档保持 + 离开战斗全部恢复 ──
      R.skills = (W.GameData.characters.find(c => c.id === "roman")?.skills || []).map(s => ({ ...s }));
      delete R.romanAwakened;
      W.RomanSkills.awaken(st, R, false);
      const rRoman = reload();
      out.roman = { before: names(R), after: rRoman.get("roman"),
        awakened: !!rRoman.unit("roman").romanAwakened,
        art: rRoman.unit("roman").art };
      st.battle = null;
      await W.BattleSetup().create(st, "machine_factory", () => {}, { test: true,
        allyIds: ["emil", "virtual_dragon_sword", "roman", "aileng", "lokar"], enemies });
      const b2 = st.battle, R2 = b2.allies.find(u => u.ref === "roman"), A2 = b2.allies.find(u => u.ref === "aileng");
      out.newBattle = { roman: names(R2), aileng: names(A2),
        awakened: !!R2.romanAwakened, mark: !!A2.ailengAwakened,
        art: R2.art, tplArt: (W.GameData.characters.find(c => c.id === "roman")?.art || "") };

      // ── F 埃米尔三技能回归 + 命运邪眼弹窗 DOM ──
      const b3 = st.battle, E3 = b3.allies.find(u => u.ref === "emil"), F3 = b3.enemies;
      b3.phase = 4; b3.locked = false; b3.animQueue = []; b3.played = [];
      b3.allies.concat(b3.enemies).forEach(u => { u.hp = u.maxHp = 5000; u.hand = [];
        u.deck = []; u.discard = []; u.consumed = []; u.statuses = []; u.intent = 9; });
      E3.stats.attack = 3; E3.stats.magic = 4;
      F3[0].hand = [{ name: "眩晕", type: "status", statusKey: "stun", stun: true, suit: "", uid: "stN", void: true }];
      F3[0].deck = [mk("黑判定", { suit: "♠" })];
      E3.hand = [mk("红手牌", { suit: "♥" }), mk("蓝手牌", { suit: "♣" })];
      W.BattleStatusCards.judgement(st, F3[0]);
      out.eye = { prompt: !!b3.fateEyePrompt, locked: b3.locked };
      await W.render?.();
      out.eye.dom = [...document.querySelectorAll(".active-hand .fate-eye-pickable .card-title b")].map(x => x.textContent);
      out.eye.skip = !!document.querySelector("[data-fate-eye-skip]");
      out.eye.title = document.querySelector(".hand-panel .discard-prompt")?.textContent || "";
      out.eye.overlay = document.querySelectorAll(".manual-dodge-overlay").length;
      return out;
    });
    const { raptor, success, fail: failOut, stale, roman, newBattle, eye } = O;
    ck("S1 迅猛龙姬额外回合：b.turn 推进后重判先手，【杀】仍不可响应（699 修复点）",
      !raptor.beforeBegin && raptor.first.active && raptor.first.noResp
      && !raptor.afterReset && raptor.extra.active && raptor.extra.noResp
      && raptor.extra.turn === raptor.first.turn + 1 && raptor.extra.round === raptor.first.round,
      raptor);
    ck("S2 迅猛龙姬同回合重入幂等 / 次轮非先手 / 存档读档态完整保留",
      raptor.idempotent && !raptor.second.active && !raptor.second.noResp
      && raptor.rSaved.active && raptor.rSaved.noResp
      && raptor.rSaved.round === 3 && raptor.rSaved.turn != null, raptor.rSaved);
    ck("S3 艾琳觉醒成功态读档：衍生技能【战斗之勇】保留、【征服欲望】不补回",
      success.mark === "success" && !success.before.includes("征服欲望")
      && success.before.includes("战斗之勇")
      && success.after.join() === "计算下注,战斗演练,战斗之勇"
      && success.changed === false && success.markAfter === "success", success);
    ck("S4 艾琳觉醒失败态读档：【充能精华】保留、【征服欲望】【计算下注】不补回",
      failOut.mark === "fail" && failOut.before.join() === "战斗演练,充能精华"
      && failOut.after.join() === "战斗演练,充能精华" && failOut.changed === false, failOut);
    ck("S5 699 前半回滚旧存档自愈：按失败态重建并补标记，不再反复抖动",
      stale.before.includes("征服欲望") && stale.before.includes("充能精华")
      && stale.after.join() === "战斗演练,充能精华"
      && stale.changed === true && stale.markAfter === "fail", stale);
    ck("S6 罗曼觉醒态读档保持（回归）：技能组 / 觉醒标记 / 立绘不丢",
      roman.before.includes("战斗之勇") && roman.after.join() === roman.before.join()
      && roman.awakened && /slaughter/.test(roman.art), roman);
    ck("S7 离开战斗全部恢复：模板技能组干净、无觉醒标记、立绘回原图",
      newBattle.roman.join() === "血之狂暴,饮欲而战,准备杀戮"
      && newBattle.aileng.join() === "计算下注,战斗演练,征服欲望"
      && !newBattle.awakened && !newBattle.mark && !/slaughter/.test(newBattle.art), newBattle);
    ck("S8 埃米尔回归：命运邪眼 700 手牌区选牌（无遮罩弹窗）/ 跳过按钮 / 锁定界面",
      eye.prompt && eye.locked && eye.dom.join() === "红手牌,蓝手牌"
      && eye.skip && eye.overlay === 0 && /命运邪眼/.test(eye.title), eye);
    const bad = HELP.relevantErrors(errors).filter(e => !/favicon|404|ERR_FILE_NOT_FOUND/.test(e));
    ck("S9 全程零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 3000)); fail++; }
  finally { await br.close(); }
  console.log("\n699 觉醒态读档 / 迅猛龙姬额外回合 / 埃米尔回归实机  " + pass + " 通过 / " + fail + " 失败");
  if (fail) process.exit(1);
})();
