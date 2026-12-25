// 334 严格检查：所有指定目标的技能 / 虚拟牌技能发动时都有目标线。
// 覆盖 3 条此前完全无线的路径：①技能牌被 BattleEffectPlay.playCard 的
// isSkillCard 直接 return commit() 跳过；②敌方 AI 自动发动技能没有选目标过程；
// ③【梦穴突袭】虚拟【淫杀】在 334 时走 directDamage、不经过 queueAttackAnim；
// 336 起改走统一伤害链，目标线仍由 BattleTargetLine.record 补 1 条（A5/F1 守护）。
// 统一入口 BattleTargetLine.record 挂在 useCard / directDamage，模块内去重。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const REPL = {
  manifestDropRecord: ["tools/publish-bundles.json",
    '    "battle-target-line.js",\n    "battle-damage-utils.js",',
    '    "battle-damage-utils.js",'],
  manifestDropFx: ["tools/publish-bundles.json",
    '    "battle-effect-target-line.js",\n    "battle-effect-handlers.js",',
    '    "battle-effect-handlers.js",'],
  manifestOrderFx: ["tools/publish-bundles.json",
    '    "battle-effect-target-line.js",\n    "battle-effect-handlers.js",',
    '    "battle-effect-handlers.js",\n    "battle-effect-target-line.js",'],
  useCardNoHook: ["src/original/battle-combat.js",
    "      if (resolved !== false) window.BattleTargetLine?.record?.(state, actor, target, card);",
    "      // hook removed"],
  useCardNoResolved: ["src/original/battle-combat.js",
    "    let resolved = true;\n    try { resolved = resolveCard(state, actor, target, card); return resolved; }",
    "    try { return resolveCard(state, actor, target, card); }"],
  directNoHook: ["src/original/battle-damage-utils.js",
    "    window.BattleTargetLine?.record?.(state, actor, target, card);",
    "    // hook removed"],
  runnerNoBranch: ["src/original/battle-effect-event-runner.js",
    '    } else if (event.type === "targetLine") {\n      await handlers.targetLine(state, event, renderStep, active);',
    '    } else if (false) {'],
  handlersNoExport: ["src/original/battle-effect-handlers.js",
    "  return { DEATH_ANIM_MS, ...cards, ...targetLineFx, clash,",
    "  return { DEATH_ANIM_MS, ...cards, clash,"],
  handlersNoThrow: ["src/original/battle-effect-handlers.js",
    '  if (!window.BattleEffectTargetLine)\n    throw new Error("[battle-effect-handlers] 子模块未装配：battle-effect-target-line.js 必须先加载");',
    "  // explicit throw removed"],
  noFxModule: ["src/original/battle-effect-target-line.js",
    "  async function targetLine(state, event, renderStep, active = () => true) {",
    "  async function unusedLine(state, event, renderStep, active = () => true) {"],
  skillLikeOff: ["src/original/battle-target-line.js",
    "    card._skill || card.skillName || card._relicSkill || card.virtual\n    || card._entityConversion || card._pakikiRaid));",
    "    card._skill));"],
  excludeOff: ["src/original/battle-target-line.js",
    "  const isExcluded = card => !!(card?.responseKind || card?.type === \"response\"\n    || card?.type === \"status\" || card?._noTargetLine);",
    "  const isExcluded = () => false;"],
  noSkillException: ["src/original/battle-target-line.js",
    "      && !window.CardArt?.isSkill?.(card) && !window.CardArt?.isSkill?.(root);",
    ";"],
  noDedup: ["src/original/battle-target-line.js",
    "    if (!valid.length || alreadyQueued(state, actor.uid, valid, card)) return false;",
    "    if (!valid.length) return false;"],
  noGroup: ["src/original/battle-target-line.js",
    "    const explicit = groupUids(card);\n    const uids = explicit.length ? explicit : [target.uid];",
    "    const uids = [target.uid];"],
  noLivingFilter: ["src/original/battle-target-line.js",
    "    const valid = [...new Set(uids)].filter(uid => living.has(uid));",
    "    const valid = [...new Set(uids)];"],
  notice: ["src/original/update-notice-recent.js", "【334 目标线】", "【333 目标线（未改）】"],
  d05: ["docs/05-怪物与怪物技能与饰品.txt", "- 334 口径：", "- 333 口径（重复行）："],
  d12: ["docs/12-新副本素材-废墟沙城.txt", "- 334 复查：", "- 333 复查（重复行）："],
  settings: ["docs/original/game-settings.md", "## 334 target-line contract", "## 333 target-line contract"],
  agents: [".ohmyagent/AGENTS.md", "- **334 发动目标线", "- **333 发动目标线"],
  diary: ["docs/开发日记.md", "## §334", "## §333 附"],
  catalog: ["tools/qa-test-catalog.js", '"check-334-target-line.js",', '"check-334-missing.js",'],
};
const EXPECT = {
  manifestDropRecord: ["A"], manifestDropFx: ["A"], manifestOrderFx: ["A"],
  useCardNoHook: ["A"], useCardNoResolved: ["A"], directNoHook: ["A"],
  runnerNoBranch: ["A"], handlersNoExport: ["A"], handlersNoThrow: ["A"],
  noFxModule: ["A"],
  skillLikeOff: ["B"], excludeOff: ["B"], noSkillException: ["B"],
  noDedup: ["B"], noGroup: ["B"], noLivingFilter: ["B"],
  notice: ["A"], d05: ["A"], d12: ["A"], settings: ["A"],
  agents: ["A"], diary: ["A"], catalog: ["A"],
};
function src(rel) {
  let s = raw(rel);
  if (REVERT && REPL[REVERT] && REPL[REVERT][0] === rel) {
    const [, from, to] = REPL[REVERT];
    if (!s.includes(from)) throw new Error(`REVERT 锚点未命中 ${rel}: ${from.slice(0, 70)}`);
    s = s.replace(from, to, 1);
  }
  return s;
}
const results = [];
const check = (g, n, ok, d) => results.push({ g, n, ok: !!ok, d });

// ---------------- A 静态 / 装配 / 文档 ----------------
{
  const manifest = JSON.parse(src("tools/publish-bundles.json"));
  const combat = src("src/original/battle-combat.js");
  const damage = src("src/original/battle-damage-utils.js");
  const runner = src("src/original/battle-effect-event-runner.js");
  const handlers = src("src/original/battle-effect-handlers.js");
  const fx = src("src/original/battle-effect-target-line.js");
  const notice = src("src/original/update-notice-recent.js");
  const d05 = src("docs/05-怪物与怪物技能与饰品.txt");
  const d12 = src("docs/12-新副本素材-废墟沙城.txt");
  const settings = src("docs/original/game-settings.md");
  const agents = src(".ohmyagent/AGENTS.md");
  const diary = src("docs/开发日记.md");
  const catalog = src("tools/qa-test-catalog.js");
  const owner = name => Object.entries(manifest)
    .filter(([, list]) => list.includes(name));
  const idx = (bundle, name) => manifest[bundle].indexOf(name);
  check("A", "A1 两个新模块各归属一个 bundle 且装配顺序正确（记录模块在 damage-utils 之前、处理器在 handlers 之前）",
    owner("battle-target-line.js").length === 1
    && owner("battle-effect-target-line.js").length === 1
    && idx("battle-rules", "battle-target-line.js") >= 0
    && idx("battle-rules", "battle-target-line.js") < idx("battle-rules", "battle-damage-utils.js")
    && idx("battle-rules", "battle-target-line.js") < idx("battle-rules", "battle-combat.js")
    && idx("battle-presentation", "battle-effect-target-line.js") >= 0
    && idx("battle-presentation", "battle-effect-target-line.js") < idx("battle-presentation", "battle-effect-handlers.js"));
  check("A", "A2 结算层两处挂点：useCard 成功才记、directDamage 直伤也记，均走可选链",
    /let resolved = true;/.test(combat)
    && /if \(resolved !== false\) window\.BattleTargetLine\?\.record\?\.\(state, actor, target, card\);/.test(combat)
    && /window\.BattleTargetLine\?\.record\?\.\(state, actor, target, card\);/.test(damage));
  check("A", "A3 动画链：event-runner 分发 targetLine，handlers 显式校验依赖并展开导出处理器",
    /event\.type === "targetLine"/.test(runner)
    && /await handlers\.targetLine\(state, event, renderStep, active\);/.test(runner)
    && /if \(!window\.BattleEffectTargetLine\)[\s\S]{0,140}throw new Error/.test(handlers)
    && /\.\.\.targetLineFx/.test(handlers)
    && /async function targetLine\(state, event, renderStep, active/.test(fx)
    && /setLine\(|setLines\(/.test(fx) && /hideLine\(\)/.test(fx));
  check("A", "A4 全库运行时源码 <=189 行；两个新模块行数合规",
    (() => {
      const dir = path.join(ROOT, "src/original");
      const over = fs.readdirSync(dir).filter(f => f.endsWith(".js")
        && raw("src/original/" + f).split("\n").length - 1 > 189);
      return over.length === 0
        && raw("src/original/battle-target-line.js").split("\n").length - 1 < 189
        && raw("src/original/battle-effect-target-line.js").split("\n").length - 1 < 189;
    })(), (() => {
      const dir = path.join(ROOT, "src/original");
      return fs.readdirSync(dir).filter(f => f.endsWith(".js")
        && raw("src/original/" + f).split("\n").length - 1 > 189);
    })());
  check("A", "A5 梦穴突袭虚拟【淫杀】是虚拟牌且经 useVirtualKill → useCard 结算（payload 带 virtual）",
    /virtual: true, noIntentCost: true,/.test(raw("src/original/tenri-pakiki-combat.js"))
    && /pleasureKill: true/.test(raw("src/original/tenri-pakiki-combat.js"))
    && /\(api\.useVirtualKill \|\| window\.BattleSystem\?\.useVirtualKill\)\?\./.test(raw("src/original/tenri-pakiki-combat.js"))
    && /\.\.\.pleasureCard\("淫杀"\), \.\.\.card,/.test(raw("src/original/tenri-pakiki-cards.js"))
    && /function useVirtualKill\(state, actor, target, card\)/.test(combat));
  check("A", "A6 334 口径写入公告（仍 149 行）/ docs / 英文契约 / AGENTS / 开发日记 / QA 目录",
    (notice.match(/title: "/g) || []).length === 1 && notice.includes("window.UpdateNoticeRecent = [{ title:") && (notice.match(/title: "/g) || []).length === 1
    && /- 334 口径：/.test(d05) && /- 334 复查：/.test(d12)
    && /## 334 target-line contract/.test(settings)
    && /- \*\*334 发动目标线/.test(agents) && /## §334/.test(diary)
    && /"check-334-target-line\.js"/.test(catalog)
    && /"test-334-target-line-live\.js"/.test(catalog)
    && fs.existsSync(path.join(ROOT, "tools/test-334-target-line-live.js")));
  check("A", "A7 覆盖审计临时诊断脚本已清理，结论由正式 334 实机承接",
    !fs.existsSync(path.join(ROOT, "tools/_diag_334_coverage.js"))
    && !fs.existsSync(path.join(ROOT, "tools/_diag_334_flight.js"))
    && !fs.existsSync(path.join(ROOT, "tools/_diag_334_real.js")));
}

// ---------------- B vm 真实装配：record 行为矩阵 ----------------
{
  const ctx = { console, Date, Set, Array, JSON, window: {} };
  ctx.window.CardArt = {
    isSkill: c => !!c && !c.virtual && !c.convertedFrom
      && !!(c._skill || c.skillName),
  };
  vm.createContext(ctx);
  vm.runInContext(src("src/original/battle-target-line.js"), ctx);
  const T = ctx.window.BattleTargetLine;
  const mk = (over = {}) => {
    const st = {
      battle: {
        animQueue: [],
        allies: [{ uid: "a1", hp: 100, side: "ally" }],
        enemies: [{ uid: "e1", hp: 100, side: "enemy" },
          { uid: "e2", hp: 100, side: "enemy" }],
        ...over,
      },
    };
    return { st, actor: st.battle.allies[0], target: st.battle.enemies[0] };
  };
  const lines = st => st.battle.animQueue.filter(e => e.type === "targetLine");
  const call = (card, opts = {}) => {
    const { st, actor, target } = mk(opts.state || {});
    const t = opts.self ? actor : target;
    const ok = T.record(st, actor, t, card);
    return { ok, ev: lines(st)[0] || null, n: lines(st).length, st };
  };
  check("B", "B1 指定目标的技能卡 / 饰品技能卡 / 虚拟牌（含突袭虚拟淫杀）/ 转换牌都记录目标线",
    T && typeof T.record === "function"
    && call({ name: "卫星射线", _skill: true }).ok
    && call({ name: "淫技技师手套", _relicSkill: true, skillName: "淫技技师手套" }).ok
    && call({ name: "淫杀", type: "slash", virtual: true, _pakikiRaid: true }).ok
    && call({ name: "淫杀", type: "slash", _entityConversion: true }).ok);
  check("B", "B2 单目标事件字段完整：uid / targetUid / enemyLine / holdMs，且普通实体牌不记",
    (() => {
      const r = call({ name: "卫星射线", _skill: true });
      return r.ev && r.ev.uid === "a1" && r.ev.targetUid === "e1"
        && r.ev.enemyLine === false && r.ev.holdMs > 0 && !!r.ev.id;
    })()
    && call({ name: "杀（普攻）", type: "slash" }).ok === false
    && call({ name: "杀（普攻）", type: "slash", _playedFlightDone: true,
      _playedTargetUid: "e1" }).ok === false);
  check("B", "B3 响应牌 / 状态牌 / 目标为自己 / 目标已阵亡 / 无 animQueue 均不画线",
    call({ name: "闪", type: "response", _skill: true }).ok === false
    && call({ name: "眩晕", type: "status", _skill: true }).ok === false
    && call({ name: "快乐梦境", _skill: true }, { self: true }).ok === false
    && (() => {
      const { st, actor, target } = mk();
      target.hp = 0;
      return !T.record(st, actor, target, { name: "卫星射线", _skill: true });
    })()
    && (() => {
      const { st, actor, target } = mk();
      st.battle.animQueue = null;
      return !T.record(st, actor, target, { name: "卫星射线", _skill: true });
    })());
  check("B", "B4 敌方 AI 技能卡即使被 autoEnemy 预置 _playedFlightDone 也补线（isSkillCard 不飞牌）",
    call({ name: "卫星射线", _skill: true, _playedFlightDone: true,
      _playedTargetUid: "e1", skillName: "卫星射线" }).ok === true);
  check("B", "B5 去重：同一次发动内已有 targetLine / virtualPlay / enemyPlay 同向事件不再补",
    (() => {
      const { st, actor, target } = mk();
      const card = { name: "淫杀", type: "slash", virtual: true, _pakikiRaid: true };
      const first = T.record(st, actor, target, card);
      const second = T.record(st, actor, target, card);
      return first && !second && lines(st).length === 1;
    })()
    && (() => {
      const { st, actor, target } = mk();
      const card = { name: "杀（普攻）", type: "slash", virtual: true };
      st.battle.animQueue.push({ type: "virtualPlay", uid: "a1",
        targetUid: "e1", card });
      return !T.record(st, actor, target, card);
    })());
  check("B", "B6 群体：allTargets / targetUids / _targetUids 画多条，且过滤已阵亡目标",
    (() => {
      const r = call({ name: "离子导弹", type: "skill", _skill: true,
        allTargets: ["e1", "e2"] });
      return r.ok && r.ev?.targetUids?.join() === "e1,e2";
    })()
    && (() => {
      const { st, actor, target } = mk();
      st.battle.enemies[1].hp = 0;
      T.record(st, actor, target, { name: "机枪扫杀", type: "slash",
        _skill: true, allTargets: ["e1", "e2"] });
      const ev = lines(st)[0];
      return ev && ev.targetUid === "e1"
        && (!ev.targetUids || !ev.targetUids.includes("e2"));
    })()
    && (() => {
      const r = call({ name: "灵魂锁链", _skill: true, _targetUids: ["e1", "e2"] });
      return r.ok && r.ev?.targetUids?.length === 2;
    })());
  check("B", "B7 敌方发动标 enemyLine；己方对友方目标（支援类）也能画线",
    (() => {
      const { st } = mk();
      const enemy = st.battle.enemies[0], ally = st.battle.allies[0];
      T.record(st, enemy, ally, { name: "支援", type: "tactic",
        _skill: true, allyTarget: true });
      const ev = lines(st)[0];
      return ev && ev.uid === "e1" && ev.targetUid === "a1" && ev.enemyLine === true;
    })());
}

const failed = results.filter(r => !r.ok);
console.log(`334 发动目标线（指定目标技能 / 虚拟牌技能）  严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + JSON.stringify(r.d).slice(0, 500) : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own >= 1 && !other ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own >= 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
