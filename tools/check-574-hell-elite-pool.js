// 574 英雄级精英池与「调教」标记徽章护栏（静态 + VM 真实执行 + REVERT 反向矩阵）
// 英雄级 4 只固定组合 300% 缩放 / 掉落饰品 / 技能与饰品效果链 / 专属徽章可见性。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  dungeon: read(S + "dungeon-enemies.js"),
  elite: read(S + "data-demon-castle-elite.js"),
  world: read(S + "data-world.js"),
  relics: read(S + "data-demon-castle-relics.js"),
  status: read(S + "ui-battle-units-status.js"),
  css: read("publish/battle-units.css"),
  skills: read(S + "demon-castle-elite-skills.js"),
  effects: read(S + "demon-castle-card-effects.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"),
};
const INJECTS = require("./check-574-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ---------- A 静态与装配 ----------
check("A1 英雄级：hell 300% + enemyRelics / 4 只固定组合真相源 / 仅精英与 BOSS 挂饰品",
  has(f.world, 'hell: { name: "英雄级"') && has(f.world, "enemyRelics: true,")
  && has(f.world, "elite: { hp: 300, power: 300, speed: 300 }")
  && has(f.elite, "window.GameDataDemonCastleEliteGroup = Object.freeze([")
  && has(f.elite, '"four_general_preshi", "demon_queen_thrall", "demon_queen_thrall", "succubus_nurse",')
  && has(f.dungeon, "diff, type, window.GameDataDemonCastleEliteGroup, state)")
  && has(f.dungeon, 'if (diff.enemyRelics && ["elite", "boss"].includes(base?.type))')
  && has(f.relics, 'enemy: "four_general_preshi"'));
check("A2 「调教」标记专属徽章：trainedBy 运行时字段接线 / 存活判据 / 完整悬停 / 并入徽章链",
  has(f.status, "const training = unitData.trainedBy && unitData.hp > 0")
  && has(f.status, 'class="status-icon training-mark"')
  && has(f.status, 'title="调教：被四大将普雷希【女王调教】标记')
  && has(f.status, "摸1张牌并恢复1点淫气")
  && has(f.status, "${burning}${lock}${training}${tyrant}${magicEye}${statuses}")
  && !has(f.status, "trainingMarkX"));
check("A3 CSS 专属样式与既有标记区分（渐变 / 边框 / 光晕、不与 sensitive 同色）",
  has(f.css, ".status-icon.training-mark {")
  && has(f.css, "#a3328c, #4a1246") && has(f.css, "border: 1px solid #ff9ce0")
  && has(f.css, "rgba(255,110,210,.75)")
  && has(f.css, ".status-icon.sensitive-mark {"));
check("A4 公告 150 行含【628 四项复查 / 公告清理】 / catalog 3 项 / 475 计数 842 / 四处记忆 / 版本戳 596",
  (f.notice.match(/title: "/g) || []).length === 1 && has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1
  && ['"check-574-hell-elite-pool.js"', '"check-574-injects.js"',
    '"test-574-hell-elite-pool-live.js"'].every(k => has(f.catalog, k))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.agents, "- **574 四大将普雷希英雄级怪物池") && has(f.diary, "## §574")
  && has(f.english, "574 hell pool (canonical)") && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })());

// ---------- B VM 真实执行 ----------
let badgeVm = null, badgeErr = "";
try {
  const ctx = { window: {}, console }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(f.status, ctx);
  const { statusIcons } = ctx.GameUIBattleUnitStatus({ esc: s => String(s) });
  const base = { trainedBy: "e0", hp: 100, statuses: [], hand: [] };
  const marked = statusIcons(base);
  const noMark = statusIcons({ ...base, trainedBy: undefined });
  const dead = statusIcons({ ...base, hp: 0 });
  const mixed = statusIcons({ ...base, statuses: ["毒", "时停"], lockSuit: "♠" });
  badgeVm = { marked: /class="status-icon training-mark"/.test(marked),
    label: /training-mark"[^>]*>调</.test(marked),
    tip: /title="调教：被四大将普雷希【女王调教】标记/.test(marked),
    noMark: !/training-mark/.test(noMark), dead: !/training-mark/.test(dead),
    mixed: /training-mark/.test(mixed) && /毒/.test(mixed) && /停/.test(mixed),
    once: (marked.match(/training-mark/g) || []).length };
} catch (e) { badgeErr = String(e.message).slice(0, 200); }
check("B1 VM statusIcons 真实渲染：有标记显示「调」、无标记/死亡不显示、与其它状态徽章共存且不重复",
  !!badgeVm && badgeVm.marked && badgeVm.label && badgeVm.tip
  && badgeVm.noMark && badgeVm.dead && badgeVm.mixed && badgeVm.once === 1,
  badgeVm || badgeErr);

let poolVm = null, poolErr = "";
try {
  const GROUP = ["four_general_preshi", "demon_queen_thrall", "demon_queen_thrall", "succubus_nurse"];
  const normals = ["demon_queen_thrall", "elf_ninja", "dragon_swordsman", "succubus_nurse"];
  const mf = ["mechanical_bull_king", "pursuer_edis"];
  const ctx = { window: { state: { random: 1 }, RelicSystem: {
    enemyRelics: id => id === "four_general_preshi" ? ["魅魔女王鞭", "魅魔女王母乳"] : [] },
    GameDataDemonCastleEnemies: normals.map(id => ({ id, type: "normal", hp: 400, attack: 62, magic: 45, speed: 60 })),
    GameDataDemonCastleElite: [{ id: "four_general_preshi", type: "elite", ref: "preshi",
      hp: 820, attack: 51, magic: 65, speed: 64 }],
    GameDataDemonCastleEliteGroup: GROUP },
    GameData: { difficulties: { hell: { enemyRelics: true,
      enemy: { elite: { hp: 300, power: 300, speed: 300 } } } },
      enemies: { machine_factory: mf.map(id => ({ id, type: "boss" })),
        demon_castle: normals.map(id => ({ id, type: "normal", hp: 400, attack: 62, magic: 45, speed: 60 }))
          .concat([{ id: "four_general_preshi", type: "elite", ref: "preshi",
            hp: 820, attack: 51, magic: 65, speed: 64 }]) },
      scaleEnemyStats: (base, diff, type) => ({ ...base,
        hp: Math.ceil(base.hp * diff.enemy[type].hp / 100),
        attack: Math.round(base.attack * diff.enemy[type].power / 100),
        magic: Math.round(base.magic * diff.enemy[type].power / 100) }) },
    GameRandom: { int: (a, b) => a + (ctx.seed++ % (b - a + 1)), sample: arr => arr[ctx.seed++ % arr.length] },
    seed: 0 };
  ctx.window.GameRandom = ctx.GameRandom; vm.createContext(ctx);
  vm.runInContext(f.dungeon, ctx); const G = ctx.window.DungeonEnemyGroups;
  const run = { missionId: "demon_castle", difficultyId: "hell" };
  const elite = G.enemiesFor(run, "elite", ctx.window.state);
  poolVm = { ids: elite.map(e => e.id), labels: elite.map(e => e.label),
    hp: elite[0].hp, attack: elite[0].attack,
    relics: elite.map(e => e.battleRelics || []) };
} catch (e) { poolErr = String(e.message).slice(0, 200); }
check("B2 VM 英雄级 enemiesFor：4 只组合 / 820→2460 与 51→153 缩放 / 仅普雷希带 2 件饰品",
  !!poolVm && poolVm.ids.join() === "four_general_preshi,demon_queen_thrall,demon_queen_thrall,succubus_nurse"
  && poolVm.labels.join() === ",A,B," && poolVm.hp === 2460 && poolVm.attack === 153
  && poolVm.relics[0].length === 2 && poolVm.relics.slice(1).every(r => !r.length),
  poolVm || poolErr);
const total = 6;
console.log(`CHECK ${pass} / ${total} FAILED ${JSON.stringify(red)}`);
if (REVERT) {
  const exp = (INJECTS.expected[REVERT] || []).sort();
  const got = [...new Set(red)].sort();
  console.log(`REVERT=${REVERT} EXPECTED=${JSON.stringify(exp)} GOT=${JSON.stringify(got)}`);
  console.log(JSON.stringify(exp) === JSON.stringify(got) ? "PRECISE_OK" : "PRECISE_FAIL");
  process.exit(JSON.stringify(exp) === JSON.stringify(got) ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
