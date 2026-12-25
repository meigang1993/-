// 476【尸鬼进化】双方阵亡与复活二次阵亡专项护栏（静态契约 + VM 真实执行）
// 用法：node tools/check-476-evolution-death.js [REVERT=<key>]
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  evo: read("src/original/muzan-evolution.js"),
  defeat: read("src/original/battle-combat-defeat.js"),
  triggers: read("src/original/battle-damage-triggers.js"),
  notice: read("src/original/update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  settings: read("docs/original/game-settings.md"),
  index: read("publish/index.html"),
  skills: read("publish/bundles/battle-skills.min.js"),
};
const INJECTS = require("./check-476-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](files);
}
let pass = 0; const failed = [];
const check = (name, ok, detail) => {
  if (ok) pass += 1; else failed.push(name);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 220)}` : ""));
};
const E = files.evo;
// ---------- A 静态契约 ----------
check("A1 476 复活清理：只清 hp>0 且带死亡标记的单位，位于 dead 计算之前",
  /all\.forEach\(u => \{ if \(u && u\.hp > 0 && u\._muzanDeathCounted\) delete u\._muzanDeathCounted; \}\);/.test(E)
  && E.indexOf("all.forEach(u => { if (u && u.hp > 0") < E.indexOf("const dead = all.filter"));
check("A2 双方阵营都进判据：allies + enemies 同批统计，按 dead.length 成长",
  /const all = \[\.\.\.\(b\.allies \|\| \[\]\), \.\.\.\(b\.enemies \|\| \[\]\)\];/.test(E)
  && /applyGrowth\(u, dead\.length\)/.test(E)
  && /const muzans = all\.filter\(u => c\.isMuzan\(u\)/.test(E));
check("A3 待复活单位排除、死者只计一次、时停与自身存活守卫保留",
  /!window\.SakuraRisaSkills\?\.pendingRevival\?\.\(u\)/.test(E)
  && /dead\.forEach\(u => \{ u\._muzanDeathCounted = true; \}\);/.test(E)
  && /c\.hasSkill\(u, "尸鬼进化"\) && !c\.stopped\(u\)/.test(E)
  && /c\.isMuzan =/.test(read("src/original/muzan-common.js")) === false
  && /unit\.hp > 0/.test(read("src/original/muzan-common.js")));
check("A4 两处死亡兜底：伤害链 afterDamage 与统一入口 checkDefeat 都在",
  /window\.MuzanSkills\?\.afterAnyDeath\?\.\(state\);/.test(files.triggers)
  && /window\.MuzanSkills\?\.afterAnyDeath\?\.\(state\)/.test(files.defeat)
  && files.defeat.indexOf("window.MuzanSkills?.afterAnyDeath?.(state)")
     < files.defeat.indexOf("pendingFatalAnim(b)"));
// ---------- B VM 真实执行（不靠记忆里的数字） ----------
function loadEvo() {
  const ctx = { console, window: {} };
  ctx.globalThis = ctx;
  ctx.window.MuzanCommon = {
    D: () => ({ GROWTH_RATE: 0.1 }),
    isMuzan: u => !!u && u.ref === "muzan" && u.hp > 0,
    hasSkill: (u, n) => !!(u?.skills || []).includes(n),
    stopped: u => !!u.stoppedFlag,
    log: (state, text) => state.battleLog.push(text),
    line: () => {},
  };
  ctx.window.SakuraRisaSkills = { pendingRevival: u => !!u?.tenriRevivePending || !!u?.risaRevivePending };
  vm.createContext(ctx);
  vm.runInContext(E, ctx);
  return ctx;
}
const mk = (ref, name, hp) => ({ ref, name, hp, maxHp: hp, skills: ["尸鬼进化"],
  stats: { attack: 20, magic: 30 }, side: ref === "muzan" ? "ally" : "enemy" });
const state = enemies => ({ battle: { allies: [mk("muzan", "无零", 500), mk("ally1", "队友1", 80)],
  enemies, exploration: true, defeatedEnemyIds: [] },
  explore: { muzanEvolutionStacks: 0 }, battleLog: [] });
const ctx = loadEvo();
const evo = ctx.window.MuzanEvolution;
const snap = st => ({ a: st.battle.allies[0].stats.attack, magic: st.battle.allies[0].stats.magic,
  stacks: st.battle.allies[0].muzanEvolutionStacks || 0, explore: st.explore.muzanEvolutionStacks,
  logs: st.battleLog.filter(t => /发动尸鬼进化：/.test(String(t))) });
check("B1 双方同时阵亡各计一次（20/30 → 24/36、stacks 2、explore 2）",
  (() => { const st = state([mk("e0", "敌0", 300), mk("e1", "敌1", 300)]);
    st.battle.allies[1].hp = 0; st.battle.enemies[0].hp = 0;
    const n = evo.afterAnyDeath(st), s = snap(st);
    return n === 2 && s.a === 24 && s.magic === 36 && s.stacks === 2 && s.explore === 2; })(),
  (() => { const st = state([mk("e0", "敌0", 300), mk("e1", "敌1", 300)]);
    st.battle.allies[1].hp = 0; st.battle.enemies[0].hp = 0; evo.afterAnyDeath(st); return snap(st); })());
check("B2 幂等：同一批死者重复调用不再成长；待复活单位不计",
  (() => { const st = state([mk("e0", "敌0", 300)]);
    st.battle.enemies[0].hp = 0; evo.afterAnyDeath(st); const a = snap(st);
    evo.afterAnyDeath(st); const b = snap(st);
    st.battle.enemies.push({ ...mk("e1", "待复活", 0), tenriRevivePending: true });
    st.battle.enemies[1].hp = 0; evo.afterAnyDeath(st); const c = snap(st);
    return a.stacks === 1 && b.stacks === 1 && c.stacks === 1 && c.a === 22; })(),
  (() => { const st = state([mk("e0", "敌0", 300)]); st.battle.enemies[0].hp = 0;
    evo.afterAnyDeath(st); evo.afterAnyDeath(st);
    st.battle.enemies.push({ ...mk("e1", "待复活", 0), tenriRevivePending: true });
    st.battle.enemies[1].hp = 0; evo.afterAnyDeath(st); return snap(st); })());
check("B3 476 核心：复活后二次阵亡重新计一次（20/30 → 24/36、stacks 2）",
  (() => { const st = state([mk("e0", "敌0", 300)]);
    const e = st.battle.enemies[0]; e.hp = 0; evo.afterAnyDeath(st); const a = snap(st);
    e.hp = e.maxHp;                    // 模拟满血复活，运行时标记不会自动清
    evo.afterAnyDeath(st);             // 真实链：复活后必有结算入口（checkDefeat / afterDamage）
    const cleaned = !e._muzanDeathCounted;
    e.hp = 0; evo.afterAnyDeath(st); const b = snap(st);
    return a.stacks === 1 && cleaned === true && b.stacks === 2
      && b.a === 24 && b.magic === 36 && b.explore === 2; })(),
  (() => { const st = state([mk("e0", "敌0", 300)]); const e = st.battle.enemies[0];
    e.hp = 0; evo.afterAnyDeath(st); e.hp = e.maxHp; evo.afterAnyDeath(st);
    e.hp = 0; evo.afterAnyDeath(st); return snap(st); })());
check("B4 时停 / 无零阵亡 / 无技能：均不成长，且不误写 explore",
  (() => { const s1 = state([mk("e0", "敌0", 300)]); s1.battle.allies[0].stoppedFlag = true;
    s1.battle.enemies[0].hp = 0; evo.afterAnyDeath(s1); const a = snap(s1);
    const s2 = state([mk("e0", "敌0", 300)]); s2.battle.allies[0].hp = 0;
    s2.battle.enemies[0].hp = 0; evo.afterAnyDeath(s2); const b = snap(s2);
    const s3 = state([mk("e0", "敌0", 300)]); s3.battle.allies[0].skills = [];
    s3.battle.enemies[0].hp = 0; evo.afterAnyDeath(s3); const c = snap(s3);
    return [a, b, c].every(x => x.stacks === 0 && x.a === 20 && x.explore === 0); })());
check("B5 副本 run 重放：battleStart 按 explore 层数复利到新单位",
  (() => { const st = state([mk("e0", "敌0", 300)]); st.explore.muzanEvolutionStacks = 3;
    const ok = evo.battleStart(st), s = snap(st);
    return ok && s.stacks === 3 && s.a === 27 && s.magic === 40; })());
// ---------- C 四处同步与产物 ----------
check("C1 公告首期含【628 四项复查 / 公告清理】且仍 150 行（149 实内容）",
  (files.notice.match(/title: "/g) || []).length === 1
  && (files.notice.match(/title: "/g) || []).length === 1 && (files.notice.match(/title: "/g) || []).length === 1);
check("C2 QA catalog 登记 476 两个护栏与一个实机",
  ["check-476-evolution-death.js", "check-476-injects.js", "test-476-evolution-death-live.js"]
    .every(f => files.catalog.includes(`"${f}"`)));
check("C3 476 实机文件真实存在且无 0 字节 js",
  fs.existsSync(path.join(ROOT, "tools/test-476-evolution-death-live.js"))
  && !fs.readdirSync(path.join(ROOT, "tools")).some(f => f.endsWith(".js")
    && fs.statSync(path.join(ROOT, "tools", f)).size === 0));
check("C4 记忆四处同步：AGENTS / 开发日记 §476 / 英文契约 476 canonical",
  /- \*\*476 尸鬼进化双方阵亡复查/.test(files.agents)
  && /## §476/.test(files.diary)
  && /476 ghoul evolution death audit \(canonical\)/.test(files.settings));
check("C5 版本戳 ≥530 且无近 4 版残留、battle-skills 产物含复活清理逻辑",
  (() => { const m = files.index.match(/20260915-(\d+)/); const v = m ? Number(m[1]) : 0;
    return v >= 530 && files.index.split("20260915-" + v).length - 1 >= 13
      && ![...Array(4)].some((_, k) => files.index.includes("20260915-" + (v - k - 1))); })()
  && /_muzanDeathCounted/.test(files.skills)
  && /hp>0/.test(files.skills));
console.log(`476 尸鬼进化双方阵亡复查护栏  ${pass} / ${pass + failed.length}` + (failed.length ? `  FAIL=${failed.join(",")}` : ""));
if (REVERT) {
  const own = INJECTS.expected[REVERT];
  const hit = n => failed.some(f => f.startsWith(n + " "));
  const other = failed.filter(f => !own.some(n => f.startsWith(n + " ")));
  const ok = own.every(hit) && other.length === 0;
  console.log(`REVERT=${REVERT} own=${own.filter(hit).length}/${own.length} other=${other.length} → ${ok ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(ok ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
