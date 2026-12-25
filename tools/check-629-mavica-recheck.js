// 629 再次复查玛薇卡（技能 / 卡牌 / 饰品）· 静态 + VM + REVERT 反向矩阵
// 用户「再次复查玛薇卡，技能，卡牌，饰品有没有其他BUG」。
// 结论：查出并修掉 4 处真 BUG（飞叶快刀同名牌 / 花妖秘药待复活残留 /
// 阿娜温女王母乳绕过统一治疗链 / 628 归零即死守卫漏同步到 AI·置灰·目标判据），
// 并补 1 处框架漏项（api.specials 未透传，489 打针真实链随之落地）；
// 花妖王座 / 风杀 / 削命毒花 / 植物共体按既有口径排除 BUG。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  skills: read(S + "demon-castle-mavica-skills.js"),
  helpers: read(S + "battle-common-helpers.js"),
  effects: read(S + "demon-castle-mavica-card-effects.js"),
  ai: read(S + "demon-castle-mavica-ai.js"),
  data: read(S + "data-demon-castle-mavica.js"),
  cards: read(S + "data-demon-castle-mavica-cards.js"),
  relics: read(S + "data-demon-castle-mavica-relics.js"),
  combat: read(S + "battle-combat.js"),
  hooks: read(S + "battle-combat-skill-hooks.js"),
  playability: read(S + "battle-card-playability.js"),
  targeting: read(S + "battle-combat-targeting.js"),
  hit: read(S + "battle-damage-hit.js"),
  attributes: read(S + "battle-damage-attributes.js"),
  recent: read(S + "update-notice-recent.js"),
  notice: read(S + "update-notice.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  lineCount: read("tools/line-count.js"), safeSplit: read("tools/check-safe-split.js"),
  live: read("tools/test-629-mavica-recheck-live.js"),
  g628: read("tools/check-628-four-recheck.js"),
  g623: read("tools/check-623-mavica-recheck.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-629-injects.js");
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

check("A1 629 四处真 BUG 修复链：复活判据单一真相源 / 同名牌不过滤待播牌 / 统一治疗链 / api.specials",
  has(f.skills, "function canReviveWithElixir(unit)")
  && has(f.skills, "canReviveWithElixir };")
  && has(f.skills, "const same = (unit.hand || []).find(c => c && c.name === cost.name);")
  && has(f.skills, "629：同名牌判据不过滤 _pendingDraw 动画待播牌")
  && has(f.effects, "function unifiedHeal(state, actor, unit, amount, api)")
  && has(f.effects, "api?.specials?.healUnit")
  && has(f.effects, "window.BattleCommonHelpers.applyHealAmount(state, actor, unit, healed, api, h)")
  && has(f.helpers, "window.EnemySkills?.clearHolyScar?.(state, unit)")
  && has(f.helpers, "window.EnemySkills?.onHeal?.(state, window.BattleSystem?.draw)")
  && has(f.effects, "delete target.risaRevivePending;")
  && has(f.effects, "delete target._muzanDeathCounted;")
  && has(f.effects, "if (!S.canReviveWithElixir?.(target)) return false;")
  && has(f.combat, "{ ...deps, specials, damage, directDamage, useCard, selectedHand, moveHand,")
  && has(f.effects, "function handleSkillCard(state, actor, target, card, api = {})"));
check("A2 629 归零即死守卫同源：AI / 置灰 / 目标判据 / 专用结算四处都认 0 上限不可复活",
  has(f.ai, "S()?.canReviveWithElixir?.(u)")
  && has(f.playability, "window.DemonCastleMavicaSkills?.canReviveWithElixir?.(unit)")
  && has(f.targeting, "window.DemonCastleMavicaSkills?.canReviveWithElixir?.(u) !== false")
  && has(f.effects, "if (!S.canReviveWithElixir?.(target)) return false;")
  && !has(f.ai, ".find(u => u && u.hp <= 0 && u.uid !== actor.uid);"));
check("A3 629 公告结构 / 三处记忆 / catalog 登记 / 475 计数动态同步 / 版本戳互校 / 实机清单",
  snap.noticeShapeOK && snap.noticeCleanOK
  && (() => { const m = f.notice.match(/const latest = \{ iso: "(\d{4}-\d{2}-\d{2})", label: "([^"]+)", badge: "([\d.]+)" \}/); return !!m && f.recent.includes(`title: "${m[2]} · 今日更新`) && m[3] === m[1].replace(/-/g, "."); })()
  && has(f.agents, "629 再次复查玛薇卡") && has(f.diary, "## §629")
  && has(f.english, "629 canon")
  && ["check-629-mavica-recheck.js", "check-629-injects.js",
    "test-629-mavica-recheck-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, snap.auditTests) && has(f.audit475, snap.auditLives)
  && snap.verOK
  && ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "E1"]
    .every(x => has(f.live, `ck("${x}`))
  && has(f.live, "629 再次复查玛薇卡真实浏览器实机"));
check("A4 VM 真实模块：canReviveWithElixir 0 上限 false / 正常死者 true / 花妖秘药拒绝 0 上限死者",
  (() => { try {
    const ctx = { console, window: { window: null } };
    ctx.window.window = ctx.window; vm.createContext(ctx);
    vm.runInContext(`
      window.BattleHpValue = { clean: v => Number((Number(v)||0).toFixed(2)),
        maxHp: u => Number(u?.maxHp ?? u?.stats?.maxHp ?? 0), hp: u => Number(u?.hp ?? 0),
        healCap: (u, v) => Math.max(0, Math.min(v, Number(u?.maxHp ?? 0) - Number(u?.hp ?? 0))),
        applyHeal: (u, v) => { u.hp = Math.min(u.maxHp, u.hp + v); }, healPctStacks: () => 0 };
      window.BattleLog = { add: (s, t) => { (s.log ||= []).push(t); } };
      window.BattleLines = { skill() {} };
      window.CardUtils = { isSingleKill: c => c?.type === "slash" && !c?.sweep };
      window.BattleCards = { put() {}, putMany() {} };
      window.BattleSystem = { draw: () => [], pushFloat() {}, damage() {} };
      window.BattleRuntimeHelpers = () => ({ handLimit: () => 4 });
      window.RelicSystem = { hasEquipped: () => false };
      window.MieryulaTimeStop = { isSkillDisabled: () => false };
      window.GameDataCards = { eliteCards: [], marketCards: [], cardCodex: [], eliteUnlocks: {} };
    `, ctx);
    vm.runInContext(f.skills, ctx, { filename: "demon-castle-mavica-skills.js" });
    vm.runInContext(f.effects, ctx, { filename: "demon-castle-mavica-card-effects.js" });
    const r = vm.runInContext(`(() => {
      const S = window.DemonCastleMavicaSkills;
      const zero = { uid: "u1", hp: 0, maxHp: 0, stats: { maxHp: 0 }, hand: [], side: "ally" };
      const dead = { uid: "u2", hp: 0, maxHp: 600, stats: { maxHp: 600 }, hand: [], side: "ally" };
      const alive = { uid: "u3", hp: 300, maxHp: 600, stats: { maxHp: 600 }, hand: [], side: "ally" };
      const st = { battle: { allies: [zero, dead, alive], enemies: [], turn: 1 }, log: [] };
      const actor = { uid: "u9", side: "ally", name: "队友" };
      return { zero: S.canReviveWithElixir(zero), dead: S.canReviveWithElixir(dead),
        alive: S.canReviveWithElixir(alive),
        flowerZero: S.flowerElixir(st, actor, zero),
        flowerDead: S.flowerElixir(st, actor, dead),
        deadHp: dead.hp, logs: st.log.slice(0, 6) };
    })()`, ctx);
    return r.zero === false && r.dead === true && r.alive === false
      && r.flowerZero === false && r.flowerDead === true && r.deadHp === 180;
  } catch (e) { console.error("A4 VM", e.message); return false; } })());
check("A5 629 既有口径无回归：削命毒花 zero / 风杀速度判据 / 花妖王座 / 628 与 623 护栏链",
  has(f.hit, 'if (slashCap !== "zero")')
  && has(f.skills, 'return "zero";')
  && has(f.skills, 'window.BattleHpValue?.currentStat?.(u, "speed")')
  && has(f.skills, "function redirectUsedConsumable(b, holder, card, pile)")
  && has(f.attributes, 'if (card.wind || /(?:风杀|飞叶快刀|阿娜温女王)/.test(label)) found.add("wind");')
  && has(f.data, '"削命毒花"') && has(f.cards, '"风杀"')
  && has(f.cards, '"花妖秘药"') && has(f.relics, '"花妖王座"')
  && has(f.relics, '"阿娜温女王母乳"')
  && has(f.g628, "628 四项复查护栏") && has(f.g623, "623 玛薇卡复查")
  && has(f.g628, 'has(f.skills, \'return "zero";\')'));
check("A6 长期纪律不变：189 行硬约束 / 316 安全拆分 / 公告仅 1 期 1 条",
  has(f.lineCount, "const HARD = 189;")
  && has(f.safeSplit, "316/317 严格检查")
  && (f.recent.match(/title: "/g) || []).length === 1
  && f.recent.split("\n").length <= 189);

console.log(`\n629 再次复查玛薇卡护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
