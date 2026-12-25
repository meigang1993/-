// 630 调整玛薇卡 AI 母乳发动口径 · 静态 + VM + REVERT 反向矩阵
// 用户「调整玛薇卡AI逻辑，只有我方任意角色不满血才会使用阿娜温女王母乳」。
// 结论：必要条件抽成 S().hasHurtAlly 单一真相源（BattleHpValue clean/maxHp，
// 同阵营存活角色），修掉内联 u.hp < (u.maxHp || u.stats?.maxHp || 0) 的
// IEEE754 尾巴误判（全员满血仍白弃两张同花色牌）；通用技能位屏蔽链保持全屏蔽。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  skills: read(S + "demon-castle-mavica-skills.js"),
  ai: read(S + "demon-castle-mavica-ai.js"),
  data: read(S + "data-demon-castle-mavica.js"),
  relics: read(S + "data-demon-castle-mavica-relics.js"),
  battleAI: read(S + "battle-ai.js"),
  effects: read(S + "demon-castle-mavica-card-effects.js"),
  playability: read(S + "battle-card-playability.js"),
  targeting: read(S + "battle-combat-targeting.js"),
  hit: read(S + "battle-damage-hit.js"),
  recent: read(S + "update-notice-recent.js"),
  notice: read(S + "update-notice.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  lineCount: read("tools/line-count.js"), safeSplit: read("tools/check-safe-split.js"),
  live: read("tools/test-630-mavica-ai-milk-live.js"),
  g629: read("tools/check-629-mavica-recheck.js"),
  g628: read("tools/check-628-four-recheck.js"),
  g623: read("tools/check-623-mavica-recheck.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-630-injects.js");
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

check("A1 630 AI 口径落地：hasHurtAlly 单一真相源 / 专属 AI 去掉内联漂移 / 两处 aiLogic 文案同源",
  has(f.skills, "function hasHurtAlly(state, actor)")
  && has(f.skills, 'const b = state?.battle || window.state?.battle, h = H();')
  && has(f.skills, "h.hp(u) > 0 && h.hp(u) < h.maxHp(u)")
  && has(f.skills, "milkPair, hasHurtAlly, canReviveWithElixir };")
  && has(f.ai, "630 用户口径「只有我方任意角色不满血才会使用」")
  && has(f.ai, "S()?.hasHurtAlly?.(s, actor)")
  && !has(f.ai, "u.hp < (u.maxHp || u.stats?.maxHp || 0)")
  && has(f.data, "只有我方任意角色不满血才弃两张同花色牌为全队恢复")
  && has(f.relics, '"只有我方任意角色不满血时才弃两张同花色牌为全队恢复。"')
  && has(f.battleAI, "630：母乳全权归专属 AI")
  && has(f.battleAI, "const mavicaMilk = skill => window.DemonCastleMavicaSkills?.isMavica?.(actor)")
  && (f.battleAI.match(/!mavicaMilk\(/g) || []).length === 2);
check("A2 VM 真实模块：全员满血 false / 自己或队友不满血 true / 死者不算 / IEEE754 尾巴按 clean 判满血",
  (() => { try {
    const ctx = { console, window: { window: null } };
    ctx.window.window = ctx.window; vm.createContext(ctx);
    vm.runInContext(`
      window.BattleHpValue = { clean: v => Number((Number(v)||0).toFixed(2)),
        maxHp: u => Number((Number(u?.maxHp ?? u?.stats?.maxHp ?? 0) || 0).toFixed(2)),
        hp: u => Number((Number(u?.hp ?? 0) || 0).toFixed(2)),
        healCap: (u, v) => 0, applyHeal: (u, v) => u.hp, currentStat: () => 0 };
      window.BattleLog = { add() {} }; window.BattleLines = { skill() {} };
      window.CardUtils = { isSingleKill: () => false };
      window.BattleCards = { put() {}, putMany() {} };
      window.BattleSystem = { draw: () => [], pushFloat() {}, damage() {} };
      window.RelicSystem = { hasEquipped: () => false };
      window.MieryulaTimeStop = { isSkillDisabled: () => false };
    `, ctx);
    vm.runInContext(f.skills, ctx, { filename: "demon-castle-mavica-skills.js" });
    const r = vm.runInContext(`(() => {
      const S = window.DemonCastleMavicaSkills, h = window.BattleHpValue;
      const mv = { uid: "e0", side: "enemy", hp: 400, maxHp: 400,
        stats: { maxHp: 400 }, hand: [], skills: [] };
      const mate = { uid: "e1", side: "enemy", hp: 400, maxHp: 400,
        stats: { maxHp: 400 }, hand: [], skills: [] };
      const foe = { uid: "a0", side: "ally", hp: 1, maxHp: 400,
        stats: { maxHp: 400 }, hand: [], skills: [] };
      const st = { battle: { allies: [foe], enemies: [mv, mate], turn: 1 }, log: [] };
      const call = () => S.hasHurtAlly(st, mv);
      const out = { full: call(), foeOnly: (() => { foe.hp = 1; return call(); })() };
      mv.hp = 399; out.selfHurt = call();
      mv.hp = 400; mate.hp = 100; out.mateHurt = call();
      mate.hp = 0; out.deadOnly = call();
      mate.hp = 399.99999999999994; out.tail = call();
      mv.maxHp = 200; mv.hp = 200; mate.maxHp = 400; mate.hp = 400;
      out.clampedFull = call();
      mv.hp = 199; out.clampedHurt = call();
      return out;
    })()`, ctx);
    return r.full === false && r.foeOnly === false && r.selfHurt === true
      && r.mateHurt === true && r.deadOnly === false && r.tail === false
      && r.clampedFull === false && r.clampedHurt === true;
  } catch (e) { console.error("A2 VM", e.message); return false; } })());
check("A3 630 公告结构 / 三处记忆 / catalog 登记 / 475 计数动态同步 / 版本戳互校 / 实机清单",
  snap.noticeShapeOK && snap.noticeCleanOK
  && (() => { const m = f.notice.match(/const latest = \{ iso: "(\d{4}-\d{2}-\d{2})", label: "([^"]+)", badge: "([\d.]+)" \}/); return !!m && f.recent.includes(`title: "${m[2]} · 今日更新`) && m[3] === m[1].replace(/-/g, "."); })()
  && has(f.agents, "630 调整玛薇卡AI") && has(f.diary, "## §630")
  && has(f.english, "630 canon")
  && ["check-630-mavica-ai-milk.js", "check-630-injects.js",
    "test-630-mavica-ai-milk-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, snap.auditTests) && has(f.audit475, snap.auditLives)
  && snap.verOK
  && ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "E1"]
    .every(x => has(f.live, `ck("${x}`))
  && has(f.live, "630 调整玛薇卡AI真实浏览器实机"));
check("A4 既有口径无回归：623 屏蔽链 / 628 归零即死 / 629 复活守卫 / 母乳统一治疗链",
  has(f.battleAI, "!einRapier(relicSkill) && !bestaRaid(relicSkill)")
  && has(f.battleAI, "!einRapier(normalSkill) && !bestaRaid(normalSkill)")
  && has(f.battleAI, "&& !mavicaMilk(relicSkill) && !window.DemonCastleKasimCommon?.activeSkill?.(actor, relicSkill?.card)")
  && has(f.battleAI, "&& !mavicaMilk(normalSkill) && !window.DemonCastleKasimCommon?.activeSkill?.(actor, normalSkill?.card)")
  && has(f.hit, 'if (slashCap !== "zero")')
  && has(f.skills, 'return "zero";')
  && has(f.skills, "function canReviveWithElixir(unit)")
  && has(f.effects, "if (!S.canReviveWithElixir?.(target)) return false;")
  && has(f.effects, "api?.specials?.healUnit")
  && has(f.playability, "window.DemonCastleMavicaSkills?.canReviveWithElixir?.(unit)")
  && has(f.targeting, "window.DemonCastleMavicaSkills?.canReviveWithElixir?.(u) !== false")
  && has(f.g629, "629 再次复查玛薇卡护栏") && has(f.g628, "628 四项复查护栏")
  && has(f.g623, "623 玛薇卡复查"));
check("A5 长期纪律不变：189 行硬约束 / 316 安全拆分 / 公告仅 1 期 1 条",
  has(f.lineCount, "const HARD = 189;")
  && has(f.safeSplit, "316/317 严格检查")
  && (f.recent.match(/title: "/g) || []).length === 1
  && f.recent.split("\n").length <= 189);

console.log(`\n630 调整玛薇卡AI护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
