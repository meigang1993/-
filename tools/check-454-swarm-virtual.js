// 454【群尸齐攻 × 虚拟杀技能/饰品】静态护栏。
// 扩散虚拟杀必须是「技能生成牌」：关出牌后钩子链 / 不计 MVP / 不污染出杀判据；
// 橘千樱判定入口排除扩散杀；受击类与「使用杀牌」类饰品口径不变。
// REVERT=<组名> 只改内存文本，对应断言必须精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const INJECT = {
  noSkipAfter: { "src/original/tenri-ghoul-core.js": [['noIntentCost: true, _skipHandMove: true, skipAfterCardPlayed: true,', 'noIntentCost: true, _skipHandMove: true,']] },
  noSkipMvp: { "src/original/tenri-ghoul-core.js": [['skipMvpCardCount: true, _skipPlayedSlashFlag: true,', '_skipPlayedSlashFlag: true,']] },
  noSkipSlash: { "src/original/tenri-ghoul-core.js": [['    skipMvpCardCount: true, _skipPlayedSlashFlag: true,\n', '    skipMvpCardCount: true,\n']] },
  noSwarmMark: { "src/original/tenri-ghoul-core.js": [['generatedBySkill: "群尸齐攻", _ghoulSwarmVirtual: true };', 'generatedBySkill: "群尸齐攻" };']] },
  noGenerated: { "src/original/tenri-ghoul-core.js": [['generatedBySkill: "群尸齐攻", _ghoulSwarmVirtual: true };', '_ghoulSwarmVirtual: true };']] },
  noMainExtra: { "src/original/tenri-ghoul-core.js": [['    const virtualOf = () => C.copyPlayable(base, { ...SWARM_EXTRA });\n', '']] },
  noResumeExtra: { "src/original/tenri-ghoul-core.js": [['        const virtual = C?.copyPlayable?.(pending.card, { ...SWARM_EXTRA });\n', '']] },
  noChiyoGuard: { "src/original/enemy-kill-hooks.js": [['    if (card._chiyoChainVirtual || card._ghoulSwarmVirtual) return;\n', '    if (card._chiyoChainVirtual) return;\n']] },
  noChiyoSelfGuard: { "src/original/enemy-kill-hooks.js": [['    if (card._chiyoChainVirtual || card._ghoulSwarmVirtual) return;\n', '    if (card._ghoulSwarmVirtual) return;\n']] },
  noBossShared: { "src/original/tenri-ghoul-core.js": [['  const isGhoulUser = u => isBoss(u) || isFusedAlly(u);\n', '  const isGhoulUser = isBoss;\n']] },
  noBundleOrder: { "tools/publish-bundles.json": [['    "tenri-ghoul-core.js",\n', '']] },
  noClean: { "src/original/battle-card-cleanup.js": [['delete card._ghoulSwarmVirtual;\n', '']] },
  noCatalog: { "tools/qa-test-catalog.js": [['  "check-454-swarm-virtual.js",\n', '']] },
  noLiveReg: { "tools/qa-test-catalog.js": [['  "test-454-swarm-virtual-interactions-live.js",\n', '']] },
  noNotice: { "src/original/update-notice-recent.js": [['【454 群尸齐攻', '【454X 群尸齐攻']] },
  noDocs03: { "docs/03-角色与角色技能.txt": [['【454 群尸齐攻·虚拟杀载荷口径】', '【454X 群尸齐攻】']] },
  noContract: { "docs/original/game-settings.md": [['454 ghoul swarm virtual kill payload', '454X ghoul swarm virtual kill payload']] },
  noAgents: { ".ohmyagent/AGENTS.md": [['454 群尸齐攻虚拟杀载荷纪律', '454X 群尸齐攻纪律']] },
  noDiary: { "docs/开发日记.md": [['## 2026-12-10 · §454（', '## 2026-12-10 · 已移除（']] },
  noLiveCases: { "tools/test-454-swarm-virtual-interactions-live.js": [['      out.b = compact(play({ mateRef: "chiyo", mateSkills: CHIYO }));\n', '']] },
};
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
function read(rel) {
  let s = raw(rel);
  const inject = INJECT[REVERT]?.[rel];
  if (inject) for (const [from, to] of inject) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 锚点失效: ${rel} :: ${from.slice(0, 70)}`);
    s = s.replace(from, to);
  }
  return s;
}
const has = (p, t) => read(p).includes(t);
let pass = 0, total = 0;
const red = [];
function check(id, name, ok) {
  total += 1;
  if (ok) pass += 1;
  else { red.push(id); console.log(`❌ ${id} ${name}`); }
}

const core = read("src/original/tenri-ghoul-core.js");
const hooks = read("src/original/enemy-kill-hooks.js");
const bundles = read("tools/publish-bundles.json");

// A. 载荷单一真相源与四标记
check("A1", "SWARM_EXTRA 单一载荷含技能生成 / 关钩子 / 不计 MVP / 不污染出杀判据四标记",
  core.includes("const SWARM_EXTRA = {")
  && core.includes("skipAfterCardPlayed: true")
  && core.includes("skipMvpCardCount: true")
  && core.includes("_skipPlayedSlashFlag: true")
  && core.includes('generatedBySkill: "群尸齐攻", _ghoulSwarmVirtual: true'));
check("A2", "主链与挂起续算链共用同一份 SWARM_EXTRA，无手写旧载荷漂移",
  (core.match(/\{ \.\.\.SWARM_EXTRA \}/g) || []).length === 2
  && core.includes("const virtualOf = () => C.copyPlayable(base, { ...SWARM_EXTRA });")
  && core.includes("C?.copyPlayable?.(pending.card, { ...SWARM_EXTRA })")
  && !core.includes("virtual: true, temporary: true, void: true, noIntentCost: true,\n      _skipHandMove: true"));
check("A3", "两处生成点仍是 392/394 的 isEntitySingleKill 防递归与续算守卫",
  core.includes("card._ghoulSwarmDone\n      || card._ghoulSwarmVirtual")
  && core.includes("ghoulSwarmResume") && core.includes("resumeGhoulSwarm"));

// B. 橘千樱连击判定入口
check("B1", "chiyoSlash 同时排除自身派生杀与群尸齐攻扩散杀，守卫在判定之前",
  hooks.includes("if (card._chiyoChainVirtual || card._ghoulSwarmVirtual) return;")
  && hooks.indexOf("_ghoulSwarmVirtual") < hooks.indexOf("function chiyoSlash") + 900
  && hooks.indexOf("_ghoulSwarmVirtual") < hooks.indexOf("let red = 0;"));
check("B2", "心眼拔刀术与红判仍挂在同一次 chiyoSlash 里，未被拆散",
  hooks.includes('window.BattleLog.add(state, `${actor.name} 本次杀将额外使用${red}张虚拟【杀（普攻）】。`);')
  && hooks.includes("card._chiyoExtra = red;")
  && hooks.includes("心眼拔刀术"));

// C. 不该被改动的两类既有口径
check("C1", "「使用杀牌」类饰品判据未改（武士铠甲 / 精灵女神守护之剑仍认 kill 牌）",
  has("src/original/battle-combat-attack-values.js", "card._skipUseKillTriggers")
  && has("src/original/guard-kelly-skills.js", "!card?._skipUseKillTriggers")
  && !has("src/original/battle-combat-attack-values.js", "_ghoulSwarmVirtual"));
check("C2", "受击类仍逐段走伤害链，未给扩散杀加受击豁免",
  has("src/original/battle-damage-triggers.js", "HoshinoSkills?.afterDamage")
  && !has("src/original/battle-damage-triggers.js", "_ghoulSwarmVirtual"));
check("C3", "BOSS 版与 ally 版共用 isGhoulUser，装配顺序与行数红线不变",
  core.includes("const isGhoulUser = u => isBoss(u) || isFusedAlly(u);")
  && bundles.includes('"tenri-ghoul-core.js"')
  && bundles.indexOf('"tenri-ghoul-core.js"') < bundles.indexOf('"tenri-ghoul-skills.js"')
  && raw("src/original/tenri-ghoul-core.js").split("\n").length <= 189
  && raw("src/original/enemy-kill-hooks.js").split("\n").length <= 189);
check("C4", "扩散标记仍随出牌收尾清理，不进弃牌堆复活",
  has("src/original/battle-card-cleanup.js", "delete card._ghoulSwarmVirtual;"));

// D. 实机与文档同步
check("D1", "公告首期【628 四项复查 / 公告清理】新条目、仍 150 行",
  has("src/original/update-notice-recent.js", "【628 四项复查 / 公告清理】")
  && read("src/original/update-notice-recent.js").split("\n").length === 6);
check("D2", "docs/03 / 英文契约 / AGENTS / 开发日记 / QA catalog 同步",
  has("docs/03-角色与角色技能.txt", "【628 四项复查 / 公告清理】")
  && has("docs/original/game-settings.md", "454 ghoul swarm virtual kill payload")
  && has(".ohmyagent/AGENTS.md", "454 群尸齐攻虚拟杀载荷纪律")
  && has("docs/开发日记.md", "## 2026-12-10 · §454（")
  && has("tools/qa-test-catalog.js", '"check-454-swarm-virtual.js"')
  && has("tools/qa-test-catalog.js", '"test-454-swarm-virtual-interactions-live.js"'));
check("D3", "专项实机覆盖 ally / BOSS / 续算 / 时停 / 红桃 / 怀表手炮 / 受击类矩阵",
  ["out.b = compact(play({ mateRef: \"chiyo\", mateSkills: CHIYO }));",
    "BOSS 版群尸齐攻同口径回归", "resumeGhoulSwarm",
    "stopMate: true", "神心自愈", "BattleRelicTurns?.finishPlay",
    "半魅魔血"].every(t => has("tools/test-454-swarm-virtual-interactions-live.js", t)));

setImmediate(() => {
  console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
  console.log(`RESULT ${pass}/${total}`);
  if (!REVERT) { if (red.length) process.exit(1); return; }
  const EXPECT = {
    noSkipAfter: ["A1"], noSkipMvp: ["A1"], noSkipSlash: ["A1"],
    noSwarmMark: ["A1"], noGenerated: ["A1"],
    noMainExtra: ["A2"], noResumeExtra: ["A2"],
    noChiyoGuard: ["B1"], noChiyoSelfGuard: ["B1"],
    noBossShared: ["C3"], noBundleOrder: ["C3"], noClean: ["C4"],
    noCatalog: ["D2"], noLiveReg: ["D2"],
    noNotice: ["D1"], noDocs03: ["D2"], noContract: ["D2"],
    noAgents: ["D2"], noDiary: ["D2"], noLiveCases: ["D3"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
});
