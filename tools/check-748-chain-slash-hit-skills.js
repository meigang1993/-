// 748 护栏：魔之连杀连锁载荷归位虚拟【杀】、X 次数在指定目标时快照、
// 745 诺诺卡来源口径不变、判定类受击 × 命运邪眼逐段收口实机与交付物齐全。
// 静态契约 + REVERT 反向矩阵（PRECISE_OK 要求每组只打红对应分组）。
// 749 基线同步：连锁载荷新增 randomTarget 随机杀标志，锚点/注入/bundle 串一并更新。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-748-chain-slash-hit-skills-live.js",
  "check-748-chain-slash-hit-skills.js", "qa-test-catalog.js",
  "check-747-chain-slash-attack-count.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F.diary = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F.agents = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F.settings = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F.skills = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-skills.min.js"), "utf8");
F.rules = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-rules.min.js"), "utf8");
F.diagList = fs.readdirSync(path.join(ROOT, "tools")).filter(x => /^_diag_748/.test(x)).join(",");
const rep = (f, name, a, b) => {
  if (!f[name].includes(a)) throw new Error("注入锚点缺失 " + name + " :: " + a.slice(0, 100));
  f[name] = f[name].replace(a, b);
};
const INJECTS = {
  noVirtualPayload: f => rep(f, "ruins-card-skills.js",
    "magicDamage: true, virtual: true, randomTarget: true, _chainExtra: true,",
    "magicDamage: true, _chainExtra: true, _skill: true,"),
  noEntitySource: f => rep(f, "ruins-card-skills.js",
    "      _entitySourceCard: card,", "      "),
  noSnapshot: f => rep(f, "ruins-card-skills.js",
    "    card._chainTimes = slashCountWithPlayed(actor, card);", "    void 0;"),
  noChainTimesRead: f => rep(f, "ruins-card-skills.js",
    "    const times = card._chainTimes ?? slashCountWithPlayed(actor, card);",
    "    const times = slashCountWithPlayed(actor, card);"),
  noSnapshotCall: f => rep(f, "battle-damage.js",
    "      window.RuinsCardSkills?.snapshotChainTimes?.(actor, card);", "      void 0;"),
  noSnapshotExport: f => rep(f, "ruins-card-skills.js",
    "beforeResponseCheck, snapshotChainTimes, chainExtraTargets,",
    "beforeResponseCheck, chainExtraTargets,"),
  noRuntimeClean: f => rep(f, "card-utils.js",
    '"battleCourageDone", "_chainTimes"]);', '"battleCourageDone"]);'),
  noClearPlayFlags: f => rep(f, "battle-card-cleanup.js",
    '"_evaNoResponseLogged", "_evaMantisLogged", "_chainTimes"].forEach',
    '"_evaNoResponseLogged", "_evaMantisLogged"].forEach'),
  noA1: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("A1 ', 'void 0; ck("XA1 '),
  noA2: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("A2 ', 'void 0; ck("XA2 '),
  noA3: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("A3 ', 'void 0; ck("XA3 '),
  noA4: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("A4 ', 'void 0; ck("XA4 '),
  noB1: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("B1 ', 'void 0; ck("XB1 '),
  noB2: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("B2 ', 'void 0; ck("XB2 '),
  noB3: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("B3 ', 'void 0; ck("XB3 '),
  noB4: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("B4 ', 'void 0; ck("XB4 '),
  noB5: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("B5 ', 'void 0; ck("XB5 '),
  noC1: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("C1 ', 'void 0; ck("XC1 '),
  noC2: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("C2 ', 'void 0; ck("XC2 '),
  noC3: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("C3 ', 'void 0; ck("XC3 '),
  noD: f => rep(f, "test-748-chain-slash-hit-skills-live.js", 'ck("D ', 'void 0; ck("XD '),
  noPayloadCapture: f => rep(f, "test-748-chain-slash-hit-skills-live.js",
    "        W.RuinsCardSkills.chainExtraTargets(st, A, E[0],\n          { ...entity, _playedFromHand: true },\n          (_s, _t, _amt, _label, _actor, card) => { chainPayload = card; return { hpLoss: 0 }; });",
    "        chainPayload = null;"),
  noFateScenes: f => rep(f, "test-748-chain-slash-hit-skills-live.js",
    'for (const path of ["改判", "不发动"]) {', 'for (const path of []) {'),
  noShareScene: f => rep(f, "test-748-chain-slash-hit-skills-live.js",
    "W.HoshinoSkills.resolveShare(", "W.HoshinoMissing.resolveShare("),
  noCatalog: f => rep(f, "qa-test-catalog.js",
    '"test-748-chain-slash-hit-skills-live.js": 1200,', '"test-748-x-live.js": 1200,'),
  noCheckCatalog: f => rep(f, "qa-test-catalog.js",
    '"check-748-chain-slash-hit-skills.js",', '"check-748-x.js",'),
  noDiary: f => rep(f, "diary", "## §748 调整后诺诺卡复查", "## §747 补记"),
  noAgents: f => rep(f, "agents", "748 魔之连杀连锁载荷", "747 魔之连杀"),
  noSettings: f => rep(f, "settings", "## 748 chain-slash", "## 747 addendum"),
  diagLeft: f => { f.diagList = "_diag_748_probe.js"; },
  noBundle: f => { f.skills = f.skills.replace("virtual:!0,randomTarget:!0,_chainExtra:!0", "_skill:!0,_chainExtra:!0"); },
  noBundleRules: f => { f.rules = f.rules.replace("snapshotChainTimes", "void748"); },
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => !!s && s.includes(x);
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass++; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 400)}` : ""));
};
const S = f => F[f] || "";
const L = S("test-748-chain-slash-hit-skills-live.js");
const C = S("ruins-card-skills.js");
const ASSERTIONS = ['ck("A1 ', 'ck("A2 ', 'ck("A3 ', 'ck("A4 ', 'ck("B1 ', 'ck("B2 ',
  'ck("B3 ', 'ck("B4 ', 'ck("B5 ', 'ck("C1 ', 'ck("C2 ', 'ck("C3 ', 'ck("D '];
check("A1 连锁载荷归位虚拟【杀】+ X 次数快照单点真相源：virtual/_entitySourceCard、snapshotChainTimes 导出与调用、times 读快照、_chainTimes 两处运行时清理、旧 _skill 载荷已撤",
  has(C, "magicDamage: true, virtual: true, randomTarget: true, _chainExtra: true,")
  && has(C, "      _entitySourceCard: card,")
  && has(C, "  function snapshotChainTimes(actor, card) {")
  && has(C, "card._chainTimes = slashCountWithPlayed(actor, card);")
  && has(C, "    const times = card._chainTimes ?? slashCountWithPlayed(actor, card);")
  && has(C, "beforeResponseCheck, snapshotChainTimes, chainExtraTargets,")
  && has(S("battle-damage.js"), "window.RuinsCardSkills?.snapshotChainTimes?.(actor, card);")
  && has(S("card-utils.js"), '"battleCourageDone", "_chainTimes"]);')
  && has(S("battle-card-cleanup.js"), '"_evaNoResponseLogged", "_evaMantisLogged", "_chainTimes"].forEach')
  && !has(C, "_chainExtra: true, _skill: true"),
  { virtual: has(C, "magicDamage: true, virtual: true, randomTarget: true, _chainExtra: true,"), snap: has(C, "  function snapshotChainTimes(actor, card) {") });
check("A2 745 诺诺卡契约未漂移：sourceActor 仍按 isEntityCard、effectOwner 单一真相源、描述口径保留",
  has(S("nonoka-loki-skills.js"), "    if (!isEntityCard(card)) return null;")
  && has(S("nonoka-loki-skills.js"), "return sourceActor(battle, cardUser || actor, card) || cardUser || actor;")
  && has(F.diary, "## §745 模仿之音实体牌伤害来源口径"),
  { entity: has(S("nonoka-loki-skills.js"), "    if (!isEntityCard(card)) return null;") });
check("A3 748 实机 13 条断言 + 关键场景齐全：真实载荷捕获、受击技能矩阵、半魅魔血弹窗循环、命运邪眼改判/不发动逐次收口、零 JS 错误",
  ASSERTIONS.every(x => has(L, x))
  && has(L, "W.BattleSystem.useCard(") && has(L, "W.EmilFateEye.pick(")
  && has(L, "W.HoshinoSkills.resolveShare(") && has(L, "W.BattleReactionQueue.flush(")
  && has(L, 'W.RuinsCardSkills.chainExtraTargets(st, A, E[0],')
  && has(L, 'for (const path of ["改判", "不发动"]) {')
  && has(L, "W.CardUtils.isEntityOrVirtualCard(chainPayload)")
  && has(L, "dmg.delayUntilHitSettled = (s2, fn)"),
  { assertions: ASSERTIONS.filter(x => !has(L, x)) });
check("A4 交付物：catalog 两项与 timeout、日记 §748、AGENTS 回执、英文契约 748 段、无诊断残留",
  has(S("qa-test-catalog.js"), '"test-748-chain-slash-hit-skills-live.js": 1200')
  && has(S("qa-test-catalog.js"), '"check-748-chain-slash-hit-skills.js",')
  && has(F.diary, "## §748 调整后诺诺卡复查")
  && has(F.agents, "748 魔之连杀连锁载荷")
  && has(F.settings, "## 748 chain-slash")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-748-chain-slash-hit-skills.js",'), diag: F.diagList });
check("D1 重建 bundle 含 748 虚拟载荷与次数快照（battle-skills / battle-rules）",
  has(F.skills, "virtual:!0,randomTarget:!0,_chainExtra:!0")
  && has(F.skills, "snapshotChainTimes")
  && has(F.rules, "snapshotChainTimes"),
  { skills: has(F.skills, "virtual:!0,randomTarget:!0,_chainExtra:!0"), rules: has(F.rules, "snapshotChainTimes") });
console.log(`\n748 魔之连杀 × 受击类技能 / 诺诺卡 / 命运邪眼 护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = {
    A1: ["noVirtualPayload", "noEntitySource", "noSnapshot", "noChainTimesRead",
      "noSnapshotCall", "noSnapshotExport", "noRuntimeClean", "noClearPlayFlags"],
    A3: ["noA1", "noA2", "noA3", "noA4", "noB1", "noB2", "noB3", "noB4",
      "noC1", "noC2", "noC3", "noD", "noB5", "noPayloadCapture", "noFateScenes", "noShareScene"],
    A4: ["noCatalog", "noCheckCatalog", "noDiary", "noAgents", "noSettings", "diagLeft"],
    D1: ["noBundle", "noBundleRules"],
  };
  const expect = Object.entries(want).find(([, ks]) => ks.includes(R))?.[0];
  const ok = red.length === 1 && red[0] === expect;
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=${expect}`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
