// 632 削命毒花 × 最后一名玩家角色 / 测试战斗 / 生命最大值持久化 · 静态 + VM + REVERT
// 结论：三项均符合既有设计，无产品代码改动。测试战斗归零即死压过「测试模式·生命
// 恢复」是 628 口径；副本 checkDefeat 正常判负；削减上限只落战斗单位副本，不写回存档。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  skills: read(S + "demon-castle-mavica-skills.js"),
  hit: read(S + "battle-damage-hit.js"),
  defeat: read(S + "battle-combat-defeat.js"),
  setup: read(S + "battle-setup.js"),
  outcomes: read(S + "battle-outcomes.js"),
  nodeRewards: read(S + "dungeon-node-rewards.js"),
  drain: read(S + "battle-effect-drain.js"),
  recent: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  g628: read("tools/check-628-four-recheck.js"),
  g629: read("tools/check-629-mavica-recheck.js"),
  g631: read("tools/check-631-level-cap-30.js"),
  live: read("tools/test-632-poison-flower-defeat-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  lineCount: read("tools/line-count.js"), safeSplit: read("tools/check-safe-split.js"),
};
const INJECTS = require("./check-632-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 500)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

check("A1 毒花归零即死单一真相源：convertSlashDamage 写 maxHpBase/maxHpLost、返回 zero、命中出口跳过 preventDeath",
  has(f.skills, "target.maxHpBase ??= before;")
  && has(f.skills, "target.maxHpLost = h.clean")
  && has(f.skills, 'return "zero";')
  && has(f.skills, "628：归零致死是「上限消失」而非「生命流失」，不触发复活类技能")
  && has(f.hit, 'if (slashCap !== "zero")')
  && has(f.hit, "window.SakuraRisaSkills?.preventDeath?.(state, target)")
  && has(f.hit, "window.DemonCastleMavicaSkills?.convertSlashDamage?.(")
  && has(f.hit, "state, effectiveActor, target, card, hpLoss, blocked);"));

check("A2 胜负链：测试模式恢复按削减后 maxHp（归零救不回）且不判负；副本全员阵亡置 pendingDefeat；动画收口调 settlePending",
  has(f.defeat, 'if (b.test) { const fallen = b.allies.filter(a => a.hp <= 0')
  && has(f.defeat, "a.hp = a.maxHp; a.block = 0;")
  && has(f.defeat, 'return false; }')
  && has(f.defeat, "b.failedTriggered = true; b.pendingDefeat = true; b.locked = true;")
  && has(f.defeat, 'if (pendingFatalAnim(b)) return false;')
  && has(f.drain, "window.BattleSystem?.settlePending?.(state)")
  && has(f.outcomes, 'if (b.pendingDefeat) { b.pendingDefeat = false; b.defeat = true;'));

check("A3 持久化边界：hero stats 为拷贝、毒花只写战斗单位、healParty / syncHp 一律读 state.chars 原 stats.maxHp",
  has(f.setup, "const bonus = relicStats(state, c.id), stats = withLimits({ ...(fullHp ? (c.testStats || c.stats) : c.stats) });")
  && has(f.setup, "maxHp: stats.maxHp, block: 0")
  && has(f.outcomes, "function healParty(state) { state.party.slice(0, 4).forEach(id => { const c = state.chars.find(x => x.id === id); if (c) c.hp = c.stats.maxHp; }); }")
  && has(f.nodeRewards, "Math.round(character.stats.maxHp * ratio)")
  && has(f.nodeRewards, "if (character) character.hp = character.stats.maxHp;")
  && !has(f.skills, "state.chars")
  && !has(f.nodeRewards, "character.stats.maxHp ="));

check("A4 VM 真实毒花模块：削减到 0 返回 zero、base/lost 留存、stats.maxHp 同步；未归零返回 true 且不回写 base",
  (() => { try {
    const ctx = { console, Math, Number, Object, Array, String, JSON };
    ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
    vm.runInContext(`
      window.BattleHpValue = { clean: v => Number((Number(v)||0).toFixed(2)),
        maxHp: u => Number((Number(u?.maxHp ?? u?.stats?.maxHp ?? 0) || 0).toFixed(2)),
        hp: u => Number((Number(u?.hp ?? 0) || 0).toFixed(2)) };
      window.BattleLog = { add() {} }; window.BattleLines = { skill() {} };
      window.CardUtils = { isSingleKill: () => true };
      window.MieryulaTimeStop = { isSkillDisabled: () => false };
    `, ctx);
    vm.runInContext(f.skills, ctx, { filename: "demon-castle-mavica-skills.js" });
    const r = vm.runInContext(`(() => {
      const S = window.DemonCastleMavicaSkills;
      const actor = { side: "enemy", name: "四大将玛薇卡",
        skills: [{ name: "削命毒花" }], stats: { magic: 186 } };
      const target = { side: "ally", name: "罗卡尔", hp: 124, maxHp: 124,
        stats: { maxHp: 124 }, hand: [], skills: [] };
      const call = loss => S.convertSlashDamage({ battle: { allies: [target], enemies: [actor] } },
        actor, target, { name: "杀（普攻）", type: "slash" }, loss, 0);
      const out = { first: call(60), mid: { hp: target.hp, maxHp: target.maxHp,
        statsMaxHp: target.stats.maxHp, lost: target.maxHpLost, base: target.maxHpBase } };
      out.second = call(60);
      out.third = call(60);
      out.final = { hp: target.hp, maxHp: target.maxHp,
        statsMaxHp: target.stats.maxHp, lost: target.maxHpLost, base: target.maxHpBase };
      return out;
    })()`, ctx);
    return r.first === true && r.mid.maxHp === 64 && r.mid.hp === 64
      && r.mid.statsMaxHp === 64 && r.mid.lost === 60 && r.mid.base === 124
      && r.second === true && r.third === "zero"
      && r.final.hp === 0 && r.final.maxHp === 0 && r.final.statsMaxHp === 0
      && r.final.lost === 124 && r.final.base === 124;
  } catch (e) { console.error("A4 VM", e.message); return false; } })());

// 665：删除过期时点快照断言 A5（公告/日期/计数/版本戳旧轮次口径，654 后已失效）
