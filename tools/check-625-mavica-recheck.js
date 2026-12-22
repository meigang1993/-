// 625 再次复查玛薇卡技能/卡牌/饰品 · 静态 + VM + REVERT 反向矩阵
// 用户「再次复查玛薇卡，技能，卡牌，饰品有没有其他BUG」。
// 624 终轮之后按真实 publish 链换角度再深查，查出 1 处真 BUG：
//   620【风杀】的「速度大于目标不可响应」直接置 card.ignoreResponse，而
//   battle-damage-resolution 的响应候选被 ignoreResponse 整段清空，连卡面 /
//   数据表 / 620 记忆承诺的「可以被【闪】抵消」一起封死；目标手里有闪也白挨
//   348 点伤害并触发削命毒花削上限。620/624 实机都只验了函数存在与 CSS、没验
//   真实抵消链（598/599/624 同款盲区）。
// 修复：改置 speedNoResponse 临时标记 → BattleDamage.responseRule 把响应候选
//   收窄到【闪】（singleKill:false 排除弹反等其它响应牌），战报与 clearPlayFlags
//   清理同源；blocksResponse 速度真相源收敛到 BattleHpValue.currentStat。
// 其余面逐项留证无其它真 BUG；长期纪律「行数到达 190 就安全拆分不要压缩」不变。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  attackFlow: read(S + "battle-combat-attack-flow.js"),
  damage: read(S + "battle-damage.js"),
  rule: read(S + "battle-response-rule.js"),
  resolution: read(S + "battle-damage-resolution.js"),
  cleanup: read(S + "battle-card-cleanup.js"),
  skills: read(S + "demon-castle-mavica-skills.js"),
  effects: read(S + "demon-castle-mavica-card-effects.js"),
  ai: read(S + "demon-castle-mavica-ai.js"),
  data: read(S + "data-demon-castle-mavica.js"),
  cards: read(S + "data-demon-castle-mavica-cards.js"),
  relics: read(S + "data-demon-castle-mavica-relics.js"),
  attributes: read(S + "battle-damage-attributes.js"),
  fx: read(S + "battle-damage-fx.js"), audio: read(S + "battle-damage-audio.js"),
  hit: read(S + "battle-damage-hit.js"), playability: read(S + "battle-card-playability.js"),
  targeting: read(S + "battle-combat-targeting.js"), choose: read(S + "battle-ai.js"),
  once: read(S + "skill-once-per-turn.js"), turnState: read(S + "battle-turn-state.js"),
  art: read(S + "card-art.js"), notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  lineCount: read("tools/line-count.js"), safeSplit: read("tools/check-safe-split.js"),
  g616: read("tools/check-616-besta-ai-resource-first.js"),
  g623: read("tools/check-623-mavica-recheck.js"),
  g624: read("tools/check-624-mavica-final-recheck.js"),
  live: read("tools/test-625-mavica-recheck-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-625-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 500)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const lines = p => read(p).split("\n").length;

check("A1 625 风杀闪抵消修复链五处齐备：speedNoResponse 临时标记 / responseRule 收窄 / 战报同源 / 清理同源 / 速度真相源",
  has(f.attackFlow, "card._tempSpeedNoResponse = true;")
  && has(f.attackFlow, "card.speedNoResponse = true;")
  && !has(f.attackFlow, "if (!card.ignoreResponse && window.DemonCastleMavicaSkills?.blocksResponse?.(actor, target, card)) {\n      card._tempIgnoreResponse = true;")
  && has(f.rule, 'card?.speedNoResponse ? { singleKill: false }')
  && has(f.damage, "const responseRule = window.BattleResponseRule;")
  && has(f.resolution, "effectiveCard?.ignoreResponse || effectiveCard?.speedNoResponse || preshiNoResponse")
  && has(f.cleanup, "if (card._tempSpeedNoResponse) delete card.speedNoResponse;")
  && has(f.cleanup, '"_tempIgnoreResponse", "_tempSpeedNoResponse", "_tempIgnoreBlock"')
  && has(f.skills, 'window.BattleHpValue?.currentStat?.(u, "speed")')
  && !has(f.skills, "u?.tempSpeed"));
check("A2 620 数据表/两牌/两饰品、623 六处修复链、624 风属性音效接线一字未动",
  ["削命毒花", "飞叶快刀", "植物共体"].every(x => has(f.data, x))
  && has(f.cards, '"风杀"') && has(f.cards, '"花妖秘药"')
  && has(f.cards, "可以被【闪】抵消")
  && has(f.relics, '"花妖王座"') && has(f.relics, '"阿娜温女王母乳"')
  && has(f.skills, "function milkPair(actor)")
  && has(f.skills, "const loss = h_clean(hpLoss) + h_clean(blocked);")
  && has(f.hit, "if (slashCap !== \"zero\")")
  && has(f.effects, "window.BattleRuntimeHelpers?.().handLimit?.(target)")
  && has(f.targeting, "&& (u.hp > 0 || (!!card?.flowerElixir")
  && has(f.playability, 'card?.alwenQueenMilk ? "阿娜温女王母乳"')
  && has(f.choose, "&& !mavicaMilk(normalSkill)) return normalSkill;")
  && has(f.once, '["alwenQueenMilk", "usedAlwenQueenMilk"]')
  && has(f.turnState, "unit.usedAlwenQueenMilk = false;")
  && has(f.fx, 'const windHit = (evt?.damageTypes || []).includes("wind");')
  && has(f.audio, 'else if (type === "wind") { noise(.26, .1, 2600);'));
check("A3 长期纪律重申：到达 190 行就按 316 安全拆分、绝不压缩；本轮 5 处改动文件均 < 190 行",
  has(f.lineCount, "const HARD = 189;")
  && has(f.agents, ">=190 一律拆分")
  && has(f.agents, "禁止靠精简注释、合并空行、压缩字符串长度凑行数")
  && has(f.agents, "624 重申：行数到达 190 就安全拆分不要压缩")
  && has(f.diary, "行数到达 190 就安全拆分不要压缩")
  && has(f.english, "split at 190, never compress")
  && [S + "battle-combat-attack-flow.js", S + "battle-damage.js",
    S + "battle-damage-resolution.js", S + "battle-card-cleanup.js",
    S + "demon-castle-mavica-skills.js"].every(p => lines(p) < 190));
check("A4 625 公告仅保留最新条目 / 三处记忆同步 / catalog 913 / lives 715 / 475 计数 / 版本戳 657",
  has(f.notice, "【628 四项复查 / 公告清理】")
  && f.notice.split("\n").length === 6
  && has(f.agents, "625 玛薇卡再次复查") && has(f.diary, "## §625")
  && has(f.english, "625 canon")
  && ["check-625-mavica-recheck.js", "check-625-injects.js",
    "test-625-mavica-recheck-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 931")
  && has(f.audit475, "lives.length === 721")
  && has(f.html, "20260915-691") && has(f.pkg, '"version": "26.0915.691"'));
check("A5 625 实机覆盖闪抵消修复/旧口径反证/响应收窄/清理/时停六项/置灰/载荷/音效/回归与零 JS 错误",
  ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10", "C11"]
    .every(x => has(f.live, `ck("${x}`))
  && has(f.live, "自动使用闪，抵消一次伤害") && has(f.live, "canRespondTo({ singleKill: false }")
  && has(f.live, "clearPlayFlags") && has(f.live, "fromIds("));
check("A6 VM 真实模块：responseRule 对 speedNoResponse 只放行【闪】、blocksResponse 走 currentStat 真相源",
  (() => { try {
    const ctx = { console, window: { window: null } };
    ctx.window.window = ctx.window; vm.createContext(ctx);
    vm.runInContext(`
      window.GameRandom = { id: () => "x", sample: (l) => l && l[0] };
      window.GameDataCards = { cardFields: d => ({ name: d.name, type: d.type,
        price: d.price, text: d.text, scale: d.scale }), eliteCards: [], marketCards: [],
        cardCodex: [], eliteUnlocks: {} };
      window.GameDataRelics = {}; window.GameDataDemonCastleElite = [];
      window.BattleHpValue = { currentStat: (u, k) => Math.max(0,
        Number((u?.stats || {})[k]) || 0) };
      window.BattleLog = { add: () => {} }; window.BattleLines = { skill: () => {} };
      window.RelicSystem = { hasEquipped: () => false };
      window.MieryulaTimeStop = { isSkillDisabled: () => false };
      window.CardUtils = {}; window.BattleDamageFX = null;
      window.BattleDamageAudio = { sound: () => {} };
      window.BattleAudio = { magicHit: () => {}, floatSfx: () => {} };
      window.BattleDamageAttributes = { order: ["physical", "dark", "wind"],
        names: {}, attackNames: {} };
      window.BattleEffectAnimation = null; window.state = { settings: {} };
      window.document = { querySelector: () => null, querySelectorAll: () => [],
        addEventListener() {}, body: { appendChild() {} },
        createElement: () => ({ style: { setProperty() {} }, classList: { add() {} } }) };
      window.setTimeout = () => 0; window.clearTimeout = () => {};
      window.performance = { now: () => 0 };
    `, ctx);
    vm.runInContext(`
      // 625：BattleDamage 是工厂，装配期只按依赖工厂构造闭包，stub 成最小真实例
      // 后用导出的 canDodge 验证 responseRule 的真实收窄行为。
      const noop = () => {};
      window.BattleDamageUtils = () => ({});
      window.BattleDamageLifecycle = () => ({ damage: noop, directDamage: noop,
        finalizeDamage: noop, scheduleAfterDamage: noop, delayUntilHitSettled: noop });
      window.BattleDamageHit = () => ({ hitWithoutDodge: noop });
      window.BattleDamageResolution = () => ({ resolveDamage: noop, triggerWhiteLolita: noop });
      window.BattleDamageTriggers = () => ({ afterDodged: noop });
      window.BattleDamageResponses = () => ({});
    `, ctx);
    vm.runInContext(f.rule, ctx, { filename: "battle-response-rule.js" });
    vm.runInContext(read(S + "card-utils.js"), ctx, { filename: "card-utils.js" });
    vm.runInContext(f.damage, ctx, { filename: "battle-damage.js" });
    vm.runInContext(f.skills, ctx, { filename: "demon-castle-mavica-skills.js" });
    const r = vm.runInContext(`(() => {
      const inst = window.BattleDamage({ isKillCard: c => c?.type === "slash" }, {});
      const flash = { name: "闪", type: "response", suit: "♥" };
      const deflect = { name: "弹反", type: "response", deflect: true };
      return {
        flash: !!inst.canDodge({ speedNoResponse: true }, flash),
        deflect: !!inst.canDodge({ speedNoResponse: true }, deflect),
        normalDeflect: !!inst.canDodge({}, deflect),
        fast: window.DemonCastleMavicaSkills.blocksResponse(
          { stats: { speed: 90 } }, { stats: { speed: 30 } },
          { speedGreaterNoResponse: true }),
        slow: window.DemonCastleMavicaSkills.blocksResponse(
          { stats: { speed: 30 } }, { stats: { speed: 90 } },
          { speedGreaterNoResponse: true }),
        ghost: window.DemonCastleMavicaSkills.blocksResponse(
          { stats: { speed: 30 }, tempSpeed: 100 }, { stats: { speed: 90 } },
          { speedGreaterNoResponse: true }) };
    })()`, ctx);
    return r.flash && !r.deflect && r.normalDeflect && r.fast && !r.slow && !r.ghost;
  } catch (e) { console.error("A6 VM", e.message); return false; } })());
check("A7 623/624/616 历史护栏与 REVERT 矩阵仍在、620 卡图 76 张/399 口径未退化",
  has(f.g623, "623 玛薇卡复查")
  && has(f.g624, "624 玛薇卡终轮复查")
  && has(f.g616, '&& !mavicaMilk(relicSkill)) return relicSkill;"')
  && has(f.catalog, '"check-624-mavica-final-recheck.js",')
  && has(f.art, '"风杀": "./assets/generated/cards/card-art-wind-slash.c65a3a8b.webp"')
  && fs.readdirSync(path.join(ROOT, "publish/assets/generated/cards"))
    .filter(x => x.includes("card-art-") && x.endsWith(".webp")).length === 76);

console.log(`\n625 玛薇卡再次复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
