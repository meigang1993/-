// 628 四项复查 · 静态 + VM + REVERT 反向矩阵
// 用户「检查手动响应牌受到全体或连击有没有断续BUG。删除公告里所有条目更新内容说明，
// 只保留最新条目内容。检查削命毒花对六体女尸或其他复活类技能。
// 检查魔刀阿波罗能不能击杀丽莎」。
// 结论：① 手动响应 × 全体/连击无断续；② 公告按指令只留 1 期 1 条；
// ③ 查出并修掉 1 处真 BUG（削命毒花上限归零即死未压过复活类技能）；
// ④ 魔刀阿波罗能击杀丽莎（扣光手牌），无 BUG。
// 长期纪律「行数到达 190 就安全拆分不要压缩」不变。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  skills: read(S + "demon-castle-mavica-skills.js"),
  hit: read(S + "battle-damage-hit.js"),
  effects: read(S + "demon-castle-mavica-card-effects.js"),
  lifecycle: read(S + "battle-damage-lifecycle.js"),
  rule: read(S + "battle-response-rule.js"),
  responseUI: read(S + "battle-response-ui.js"),
  dodgeResponse: read(S + "battle-dodge-response.js"),
  reactionQueue: read(S + "battle-reaction-queue.js"),
  hitResume: read(S + "battle-manual-hit-resume.js"),
  continuation: read(S + "battle-manual-continuation-resume.js"),
  recent: read(S + "update-notice-recent.js"),
  archive: read(S + "update-notice-archive.js"),
  notice: read(S + "update-notice.js"),
  rules: read(S + "update-notice-rules.js"),
  villa: read(S + "villa.js"),
  manifest: read("tools/publish-bundles.json"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  lineCount: read("tools/line-count.js"), safeSplit: read("tools/check-safe-split.js"),
  live: read("tools/test-628-four-recheck-live.js"),
  g627: read("tools/check-627-manual-response.js"),
  g626: read("tools/check-626-heroic-mavica.js"),
  g625: read("tools/check-625-mavica-recheck.js"),
  g346: read("tools/check-346-notice.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-628-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 500)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
// 651：时点快照改动态一致性口径（与 631 A7/A8 同源），注入仍作用于 f.*。
const snap = require("./notice-snapshot.js")(f);
const lines = p => read(p).split("\n").length;

check("A1 628 真 BUG 修复链：convertSlashDamage 返回 zero / 命中出口跳过 preventDeath / 花妖秘药拒绝 0 上限死者",
  has(f.skills, 'return "zero";')
  && has(f.skills, "628：上限归零即死压过一切复活/防死类技能")
  && has(f.hit, "const slashCap = window.DemonCastleMavicaSkills?.convertSlashDamage?.(")
  && has(f.hit, 'if (slashCap !== "zero")')
  && has(f.hit, "window.SakuraRisaSkills?.preventDeath?.(state, target)")
  && has(f.hit, "if (!slashCap) window.BattleHpValue.applyDamage(target, hpLoss)")
  && has(f.effects, "if (!S.canReviveWithElixir?.(target)) return false;")
  && has(f.lifecycle, "window.SakuraRisaSkills?.pendingRevival?.(target)")
  && !has(f.skills, "if (after <= 0) {\n      target.hp = 0;\n      log(state, `${target.name} 的生命最大值降至0，立即死亡。`);\n    }\n    return true;"));
check("A2 628 公告清理结构（651 轮次无关）：单期单条 / 628 纪律 / archive 空 / rules 保留 / 元信息 / 无历史期",
  /window\.UpdateNoticeRecent = \[\{ title: "[^"]+", items: \[/.test(f.recent)
  && snap.noticeShapeOK && snap.noticeCleanOK
  && /window\.UpdateNoticeArchive = \[\];/.test(f.archive)
  && has(f.rules, "window.UpdateNoticeRules")
  && (() => { const m = f.notice.match(/const latest = \{ iso: "(\d{4}-\d{2}-\d{2})", label: "([^"]+)", badge: "([\d.]+)" \}/);
    return !!m && f.recent.includes(`title: "${m[2]} · 今日更新`) && m[3] === m[1].replaceAll("-", "."); })()
  && has(f.notice, "628 起只保留最新条目内容")
  && has(f.villa, "window.UpdateNotice?.latest?.() || \"\"")
  && f.recent.trim().split("\n").length >= 5
  && !has(f.recent, "【450 鬼舞辻无零】")
  && !has(f.recent, 'title: "2026年12月7日'));
check("A3 628 实机 10 项：公告清理/归零致死三条复活链/削减后上限复活/阿波罗击杀与反证/全体连击断续/零错误",
  ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "E1"]
    .every(x => has(f.live, `ck("${x}`))
  && has(f.live, "生命最大值降至0，立即死亡")
  && has(f.live, "触发魔刀阿波罗")
  && has(f.live, "gatlingRepeats: 3")
  && has(f.live, "dispatchEvent(\"click\")")
  && has(f.live, "BattleSetup().create")
  && has(f.live, "628 四项复查真实浏览器实机"));
check("A4 628 三处记忆 / catalog 登记 / 475 计数动态同步 / 版本戳互校 / 公告结构",
  snap.noticeShapeOK
  && has(f.agents, "628 四项复查") && has(f.diary, "## §628")
  && has(f.english, "628 canon")
  && ["check-628-four-recheck.js", "check-628-injects.js",
    "test-628-four-recheck-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, snap.auditTests) && has(f.audit475, snap.auditLives)
  && snap.verOK);
check("A5 VM 真实模块：convertSlashDamage 归零返回 zero / 未归零返回 true / 花妖秘药 0 上限返回 false",
  (() => { try {
    const ctx = { console, window: { window: null } };
    ctx.window.window = ctx.window; vm.createContext(ctx);
    vm.runInContext(`
      window.BattleHpValue = { clean: v => Number((Number(v)||0).toFixed(2)),
        maxHp: u => Number(u?.maxHp ?? u?.stats?.maxHp ?? 0), hp: u => Number(u?.hp ?? 0) };
      window.BattleLog = { add: (s, t) => { (s.log ||= []).push(t); } };
      window.BattleLines = { skill() {} };
      window.CardUtils = { isSingleKill: c => c?.type === "slash" && !c?.sweep };
      window.BattleCards = { put() {}, putMany() {}, queueResponse() {}, afterHandLost() {} };
      window.RelicSystem = { hasEquipped: () => false };
      window.MieryulaTimeStop = { isSkillDisabled: () => false };
      window.BattleRuntimeHelpers = () => ({ handLimit: () => 4 });
      window.BattleSystem = { draw: () => [], pushFloat() {} };
      window.GameDataCards = { cardFields: d => d, eliteCards: [], marketCards: [],
        cardCodex: [], eliteUnlocks: {}, baseDeck: [] };
      window.BattleStatusCards = null; window.WithererSkills = null;
      window.UnderwaterTrainSkills = null;
    `, ctx);
    vm.runInContext(f.skills, ctx, { filename: "demon-castle-mavica-skills.js" });
    vm.runInContext(f.effects, ctx, { filename: "demon-castle-mavica-card-effects.js" });
    const r = vm.runInContext(`(() => {
      const S = window.DemonCastleMavicaSkills;
      const actor = { uid: "e0", name: "四大将玛薇卡", ai: "four_general_mavica",
        side: "enemy", hp: 900, maxHp: 900, skills: [{ name: "削命毒花" }] };
      const card = { name: "杀（普攻）", type: "slash" };
      const t1 = { uid: "a0", name: "六体女尸", side: "ally", hp: 600,
        maxHp: 600, stats: { maxHp: 600 }, hand: [] };
      const t2 = { ...t1, uid: "a1", name: "丽莎", hp: 100, maxHp: 100,
        stats: { maxHp: 100 } };
      const st = { battle: { allies: [t1, t2], enemies: [actor], turn: 1 }, log: [] };
      const zero = S.convertSlashDamage(st, actor, t1, card, 600, 0);
      const normal = S.convertSlashDamage(st, actor, t2, card, 40, 0);
      // 同阵营且非自身，确保真正走到 max>0 判据（不同阵营会被 side 守卫提前拦下）。
      const flower = S.flowerElixir(st, { ...actor, uid: "a9", side: "ally" }, t1);
      return { zero, normal, flower, t1: { hp: t1.hp, maxHp: t1.maxHp,
        base: t1.maxHpBase, lost: t1.maxHpLost },
        t2: { hp: t2.hp, maxHp: t2.maxHp }, logs: st.log.slice(0, 6) };
    })()`, ctx);
    return r.zero === "zero" && r.normal === true && r.flower === false
      && r.t1.hp === 0 && r.t1.maxHp === 0 && r.t1.base === 600
      && r.t2.maxHp === 60 && r.logs.some(x => /生命最大值降至0，立即死亡/.test(x))
      && !r.logs.some(x => /花妖秘药，复活并恢复30%生命/.test(x));
  } catch (e) { console.error("A5 VM", e.message); return false; } })());
check("A6 628 断续与历史护栏链仍在：captureHitContinuation / manualDodgeResume / demonInvasionResume / 627~626 / 346",
  has(f.reactionQueue, "battle.manualDodgeResume = base")
  && has(f.reactionQueue, "prompt.remainingHits = Math.max(0, remainingHits || 0)")
  && has(f.hitResume, "state.battle?.manualDodgeResume")
  && has(f.continuation, "battle.manualDodgeResume")
  && has(f.continuation, "battle.demonInvasionResume")
  && has(f.rule, "window.BattleResponseRule = card =>")
  && has(f.g627, "627 手动响应牌") && has(f.g627, "BattleResponseRule")
  && has(f.g626, "626 玛薇卡英雄级护栏")
  && has(f.g625, "625 玛薇卡再次复查")
  && has(f.g346, "628 清理后单一最新条目")
  && has(f.lineCount, "const HARD = 189;")
  && has(f.safeSplit, "316/317 严格检查"));

console.log(`\n628 四项复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
