// 745 护栏：模仿之音实体牌伤害来源口径（单一真相源 + 四个伤害链调用点透传 +
// 描述/契约同步）与四大将普雷希角色行改为技能效果；实机断言、产品源码、
// 663/501 夹具同步、catalog 与三处回执齐全，REVERT 注入精准打红。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const F = {};
const SRC = path.join(ROOT, "src", "original");
for (const fn of fs.readdirSync(SRC).filter(x => x.endsWith(".js")))
  F[fn] = fs.readFileSync(path.join(SRC, fn), "utf8");
for (const fn of ["test-745-mimic-entity-damage-source-live.js",
  "check-745-mimic-entity-damage-source.js", "check-744-nonoka-skills.js",
  "check-663-role-hp-assets-heal-float.js", "test-501-demon-castle-bgm-role-live.js",
  "test-663-role-hp-assets-heal-float-live.js", "qa-test-catalog.js"])
  F[fn] = fs.readFileSync(path.join(ROOT, "tools", fn), "utf8");
F.diary = fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8");
F.agents = fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8");
F.settings = fs.readFileSync(path.join(ROOT, "docs", "original", "game-settings.md"), "utf8");
F.chars = fs.readFileSync(path.join(ROOT, "docs", "03-角色与角色技能.txt"), "utf8");
F.rebuild = fs.readFileSync(path.join(ROOT, "docs", "deepseek-rebuild", "02-characters.md"), "utf8");
F.battleRules = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-rules.min.js"), "utf8");
F.battleSkills = fs.readFileSync(path.join(ROOT, "publish", "bundles", "battle-skills.min.js"), "utf8");
F.startup = fs.readFileSync(path.join(ROOT, "publish", "bundles", "startup.min.js"), "utf8");
F.diagList = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(x => /^_diag_745/.test(x)).join(",");
const rep = (f, name, a, b) => {
  if (!f[name].includes(a)) throw new Error("注入锚点缺失 " + name + " :: " + a.slice(0, 90));
  f[name] = f[name].replace(a, b);
};
const INJECTS = {
  noGate: f => rep(f, "nonoka-loki-skills.js",
    "    if (!isEntityCard(card)) return null;\n", "    // 745 reverted\n"),
  noSourceLabelCard: f => rep(f, "nonoka-loki-skills.js",
    "    const mimic = sourceActor(battle, actor, card);",
    "    const mimic = sourceActor(battle, actor);"),
  noHit: f => rep(f, "battle-damage-hit.js",
    "sourceActor?.(state.battle, actor, card) || actor", "sourceActor?.(state.battle, actor) || actor"),
  noLifecycleActor: f => rep(f, "battle-damage-lifecycle.js",
    "sourceActor?.(state.battle, actor, card) || actor", "sourceActor?.(state.battle, actor) || actor"),
  noLifecycleLabel: f => rep(f, "battle-damage-lifecycle.js",
    "sourceLabel?.(state.battle, actor, source, card)", "sourceLabel?.(state.battle, actor, source)"),
  noModsActor: f => rep(f, "battle-damage-resolution-modifiers.js",
    "sourceActor?.(state.battle, actor, effectiveCard) || actor", "sourceActor?.(state.battle, actor) || actor"),
  noModsLabel: f => rep(f, "battle-damage-resolution-modifiers.js",
    "state.battle, actor, source, effectiveCard) || source;", "state.battle, actor, source) || source;"),
  noAllowKill: f => rep(f, "battle-damage-resolution.js",
    "sourceActor?.(state.battle, actor, card) || actor", "sourceActor?.(state.battle, actor) || actor"),
  noDesc: f => rep(f, "data-characters-core.js",
    "你使用实体牌造成伤害时，伤害来源视为该角色", "你造成伤害时的伤害来源视为该角色"),
  noCardDesc: f => rep(f, "data-characters-core.js",
    "；技能伤害与虚拟牌伤害不替换。\"", "。\""),
  noBattleLog: f => rep(f, "nonoka-loki-skills.js",
    "本回合实体牌造成的伤害来源视为", "本回合伤害来源视为"),
  noSettings: f => rep(f, "settings",
    "745：伤害来源视为被模仿者只在**实体牌造成伤害**时生效", "744：伤害来源视为被模仿者无条件生效"),
  noChars: f => rep(f, "chars", "（技能伤害与虚拟牌伤害不替换）", ""),
  noRole: f => rep(f, "data-demon-castle-elite.js",
    'role: "手牌压制与杀牌追击"', 'role: "女王威压与女王调教"'),
  noGuard663: f => rep(f, "check-663-role-hp-assets-heal-float.js",
    'roleLine === "手牌压制与杀牌追击"', 'roleLine === "女王威压与女王调教"'),
  noLive501: f => rep(f, "test-501-demon-castle-bgm-role-live.js",
    '"手牌压制与杀牌追击", "削命毒花与风属性压制"', '"女王威压与女王调教", "削命毒花与风属性压制"'),
  noLive663: f => rep(f, "test-663-role-hp-assets-heal-float-live.js",
    'A.line === "手牌压制与杀牌追击"', 'A.line === "女王威压与女王调教"'),
  noA1: f => rep(f, "test-745-mimic-entity-damage-source-live.js", 'ck("A 单一真相源', 'void 0; ck("XA1'),
  noA2: f => rep(f, "test-745-mimic-entity-damage-source-live.js", 'ck("B 真实伤害链', 'void 0; ck("XA2'),
  noA3: f => rep(f, "test-745-mimic-entity-damage-source-live.js", 'ck("C 萌虎跑跑交牌同源', 'void 0; ck("XA3'),
  noA4: f => rep(f, "test-745-mimic-entity-damage-source-live.js", 'ck("D 描述修正同源', 'void 0; ck("XA4'),
  noA5: f => rep(f, "test-745-mimic-entity-damage-source-live.js", 'ck("E 选怪卡真实 DOM', 'void 0; ck("XA5'),
  noA6: f => rep(f, "test-745-mimic-entity-damage-source-live.js", 'ck("F 零 JS 错误', 'void 0; ck("XA6'),
  noMatrix: f => rep(f, "test-745-mimic-entity-damage-source-live.js",
    "W.NonokaLokiSkills.sourceActor(b, A, card)?.name || null", "null"),
  noChain: f => rep(f, "test-745-mimic-entity-damage-source-live.js",
    "W.BattleSystem.damage.directDamage(st, foe, 7, \"测试伤害\", g.A, 0, card);", "void 0;"),
  noRoleDOM: f => rep(f, "test-745-mimic-entity-damage-source-live.js",
    "const hit = cards.find(c => /四大将普雷希/.test(c.textContent));", "const hit = cards[0];"),
  noCatalog: f => rep(f, "qa-test-catalog.js",
    '"test-745-mimic-entity-damage-source-live.js",', '"test-745-x-live.js",'),
  noCheckCatalog: f => rep(f, "qa-test-catalog.js",
    '"check-745-mimic-entity-damage-source.js",', '"check-745-x.js",'),
  noTimeout: f => rep(f, "qa-test-catalog.js",
    '"test-745-mimic-entity-damage-source-live.js": 1200,', '"test-745-x-live.js": 1200,'),
  noDiary: f => rep(f, "diary", "## §745 模仿之音", "## §744 补记"),
  noAgents: f => rep(f, "agents", "745 实体牌伤害来源", "744 诺诺卡技能"),
  diagLeft: f => { f.diagList = "_diag_745_probe.js"; },
  noBundle: f => { f.startup = f.startup.replace("使用实体牌造成伤害时", "造成伤害时"); },
};
if (R) { if (!INJECTS[R]) throw new Error("未知 REVERT=" + R); INJECTS[R](F); }
const has = (s, x) => s.includes(x);
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass++; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const S = f => F[f] || "";
const L = S("test-745-mimic-entity-damage-source-live.js");
const ASSERTIONS = ['ck("A 单一真相源', 'ck("B 真实伤害链', 'ck("C 萌虎跑跑交牌同源',
  'ck("D 描述修正同源', 'ck("E 选怪卡真实 DOM', 'ck("F 零 JS 错误'];
check("A1 745 实机为真实 publish 浏览器矩阵：判据矩阵 + damage/directDamage 双链 × 三类载荷 + 萌虎跑跑交牌对照 + 选怪卡 DOM + 6 条断言",
  ASSERTIONS.every(x => has(L, x))
  && has(L, "W.NonokaLokiSkills.sourceActor(b, A, card)?.name || null")
  && has(L, "W.BattleSystem.damage(st, foe, 7, \"测试伤害\", g.A, card)")
  && has(L, "W.BattleSystem.damage.directDamage(st, foe, 7, \"测试伤害\", g.A, 0, card)")
  && has(L, "W.BattleSystem.useCard(st, g.A, g.E[0], slash)")
  && has(L, "hit?.querySelector(\".role-line\")?.textContent")
  && has(L, "window.GameDataDemonCastleElite?.[0]?.role")
  && has(L, "const hit = cards.find(c => /四大将普雷希/.test(c.textContent));")
  && has(L, "技能伤害与虚拟牌伤害不替换"),
  { assertions: ASSERTIONS.filter(x => !has(L, x)) });
check("A2 产品源码锚点：sourceActor/sourceLabel 只认实体牌、四个伤害链调用点全部透传 card、描述与战报同步",
  has(S("nonoka-loki-skills.js"), "    if (!isEntityCard(card)) return null;")
  && has(S("nonoka-loki-skills.js"), "function sourceActor(battle, actor, card)")
  && has(S("nonoka-loki-skills.js"), "function sourceLabel(battle, actor, source, card)")
  && has(S("nonoka-loki-skills.js"), "const mimic = sourceActor(battle, actor, card);")
  && has(S("nonoka-loki-skills.js"), "本回合实体牌造成的伤害来源视为")
  && has(S("battle-damage-hit.js"), "sourceActor?.(state.battle, actor, card) || actor")
  && has(S("battle-damage-lifecycle.js"), "sourceActor?.(state.battle, actor, card) || actor")
  && has(S("battle-damage-lifecycle.js"), "sourceLabel?.(state.battle, actor, source, card)")
  && has(S("battle-damage-resolution-modifiers.js"), "sourceActor?.(state.battle, actor, effectiveCard) || actor")
  && has(S("battle-damage-resolution-modifiers.js"), "state.battle, actor, source, effectiveCard) || source;")
  && has(S("battle-damage-resolution.js"), "sourceActor?.(state.battle, actor, card) || actor")
  && (S("data-characters-core.js").split("你使用实体牌造成伤害时，伤害来源视为该角色").length - 1) === 2
  && has(S("data-characters-core.js"), "；技能伤害与虚拟牌伤害不替换。")
  && has(F.chars, "（技能伤害与虚拟牌伤害不替换）")
  && has(F.rebuild, "只有实体牌造成伤害时")
  && has(F.settings, "745：伤害来源视为被模仿者只在**实体牌造成伤害**时生效")
  && has(S("check-744-nonoka-skills.js"), "sourceActor?.(state.battle, actor, card) || actor, target, card)"),
  { gate: has(S("nonoka-loki-skills.js"), "    if (!isEntityCard(card)) return null;") });
check("A3 普雷希角色行改为技能效果：数据表 / 663 护栏 / 501 与 663 实机 / 英文契约同源，旧技能名不再出现在 role-line",
  has(S("data-demon-castle-elite.js"), 'role: "手牌压制与杀牌追击"')
  && has(S("data-demon-castle-elite.js"), "745 用户口径：名字下方应写技能效果而非")
  && has(S("check-663-role-hp-assets-heal-float.js"), 'roleLine === "手牌压制与杀牌追击"')
  && has(S("check-663-role-hp-assets-heal-float.js"), '\'role: "手牌压制与杀牌追击"\', \'role: "调教标记与淫杀连击"\'')
  && has(S("check-663-role-hp-assets-heal-float.js"), 'has(f.live501, \'"手牌压制与杀牌追击"\')')
  && has(S("test-501-demon-castle-bgm-role-live.js"), '"手牌压制与杀牌追击", "削命毒花与风属性压制"')
  && has(S("test-663-role-hp-assets-heal-float-live.js"), 'A.line === "手牌压制与杀牌追击"')
  && has(F.settings, "745 mimic voice entity-card damage source and Preshi role line")
  && has(F.settings, '"手牌压制与杀牌追击" — a **skill-effect** label'),
  { role: has(S("data-demon-castle-elite.js"), 'role: "手牌压制与杀牌追击"') });
check("A4 catalog 登记两项与 timeout、开发日记 §745、AGENTS 回执、无 745 临时诊断残留",
  has(S("qa-test-catalog.js"), '"test-745-mimic-entity-damage-source-live.js",')
  && has(S("qa-test-catalog.js"), '"check-745-mimic-entity-damage-source.js",')
  && has(S("qa-test-catalog.js"), '"test-745-mimic-entity-damage-source-live.js": 1200')
  && has(F.diary, "## §745 模仿之音")
  && has(F.agents, "745 实体牌伤害来源")
  && !F.diagList,
  { catalog: has(S("qa-test-catalog.js"), '"check-745-mimic-entity-damage-source.js",'),
    diary: has(F.diary, "## §745 模仿之音"), diag: F.diagList });
check("D1 重建 bundle 含 745 新文案（实体牌伤害来源 / 技能效果 role）",
  (F.startup.split("使用实体牌造成伤害时").length - 1) >= 2
  && has(F.startup, "手牌压制与杀牌追击")
  && has(F.battleRules, "实体牌造成的伤害来源视为")
  && has(F.battleRules, "isEntityCard"),
  { startup: has(F.startup, "使用实体牌造成伤害时"), role: has(F.startup, "手牌压制与杀牌追击") });
console.log(`\n745 实体牌伤害来源 + 普雷希角色行 护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (R) {
  const want = { A1: ["noA1", "noA2", "noA3", "noA4", "noA5", "noA6", "noMatrix", "noChain", "noRoleDOM"],
    A2: ["noGate", "noSourceLabelCard", "noHit", "noLifecycleActor", "noLifecycleLabel",
      "noModsActor", "noModsLabel", "noAllowKill", "noDesc", "noCardDesc", "noBattleLog", "noSettings", "noChars"],
    A3: ["noRole", "noGuard663", "noLive501", "noLive663"],
    A4: ["noCatalog", "noCheckCatalog", "noTimeout", "noDiary", "noAgents", "diagLeft"],
    D1: ["noBundle"] };
  const expect = Object.entries(want).find(([, ks]) => ks.includes(R))?.[0];
  const ok = red.length === 1 && red[0] === expect;
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=${expect}`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
