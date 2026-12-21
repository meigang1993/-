// 624 玛薇卡技能/卡牌/饰品终轮复查 · 静态 + VM + REVERT 反向矩阵
// 用户「复查玛薇卡，技能，卡牌，饰品有没有其他BUG，还有行数到达190就安全拆分不要压缩，记住」。
// 623 六处真 BUG 修复后按真实 publish 链再深查一轮：
//   ① 620 承诺的「风属性专属音效」是死代码：attackType 把 wind 牌判成 magic，
//      impact 走 BattleAudio.magicHit，BattleDamageAudio.sound("wind") 从未被真实链调用；
//   ② 其余面（玩家真实出牌链 / 花妖王座 / 群体杀 / 护甲口径 / 母乳叠加 /
//      AI 时停 / 同名牌抵消 / clearPlayFlags）逐项留证无其它真 BUG；
//   ③ 620 遗留夹具滞后：616 noRaidGuard 注入目标未同步 620/623 新屏蔽位。
// 长期纪律重申：运行时源码行数到达 190 就按 316 安全拆分流程拆模块，
// 严禁精简注释 / 合并空行 / 压缩字符串凑行数（用户「不要压缩，记住」）。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  fx: read(S + "battle-damage-fx.js"), attributes: read(S + "battle-damage-attributes.js"),
  audio: read(S + "battle-damage-audio.js"), hit: read(S + "battle-damage-hit.js"),
  skills: read(S + "demon-castle-mavica-skills.js"),
  effects: read(S + "demon-castle-mavica-card-effects.js"),
  ai: read(S + "demon-castle-mavica-ai.js"),
  data: read(S + "data-demon-castle-mavica.js"),
  cards: read(S + "data-demon-castle-mavica-cards.js"),
  relics: read(S + "data-demon-castle-mavica-relics.js"),
  playability: read(S + "battle-card-playability.js"),
  targeting: read(S + "battle-combat-targeting.js"),
  choose: read(S + "battle-ai.js"), once: read(S + "skill-once-per-turn.js"),
  turnState: read(S + "battle-turn-state.js"),
  art: read(S + "card-art.js"), notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  lineCount: read("tools/line-count.js"), safeSplit: read("tools/check-safe-split.js"),
  g616: read("tools/check-616-besta-ai-resource-first.js"),
  g623: read("tools/check-623-mavica-recheck.js"),
  live: read("tools/test-624-mavica-final-recheck-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-624-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 500)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

check("A1 624 风属性专属音效真实接线：impact 按 damageTypes 优先播 wind，非 wind magic 口径一字未动",
  has(f.fx, 'const windHit = (evt?.damageTypes || []).includes("wind");')
  && has(f.fx, 'const type = windHit ? "wind" : isMagicAttack(evt) ? "magic" : typesOf(evt)[0];')
  && has(f.fx, 'else if (type === "magic" && window.BattleAudio?.magicHit) window.BattleAudio.magicHit();')
  && has(f.audio, 'else if (type === "wind") { noise(.26, .1, 2600);')
  && has(f.attributes, 'if (card.wind && (isSlash(card) || card.magicDamage)) return "magic";'));
check("A2 620 三技能/两牌/两饰品数据表、风属性真相源与 623 六处修复链一字未动",
  ["削命毒花", "飞叶快刀", "植物共体"].every(x => has(f.data, x))
  && has(f.cards, '"风杀"') && has(f.cards, '"花妖秘药"')
  && has(f.relics, '"花妖王座"') && has(f.relics, '"阿娜温女王母乳"')
  && has(f.skills, "function milkPair(actor)")
  && has(f.skills, "const loss = h_clean(hpLoss) + h_clean(blocked);")
  && has(f.hit, "state, effectiveActor, target, card, hpLoss, blocked))")
  && has(f.effects, "window.BattleRuntimeHelpers?.().handLimit?.(target)")
  && has(f.targeting, "&& (u.hp > 0 || !!card?.flowerElixir));")
  && has(f.playability, 'card?.alwenQueenMilk ? "阿娜温女王母乳"')
  && has(f.choose, "&& !mavicaMilk(normalSkill)) return normalSkill;")
  && has(f.once, '["alwenQueenMilk", "usedAlwenQueenMilk"]')
  && has(f.turnState, "unit.usedAlwenQueenMilk = false;"));
check("A3 长期纪律重申：到达 190 行就按 316 安全拆分、绝不压缩行数（用户「不要压缩，记住」）",
  has(f.lineCount, "const HARD = 189;") && has(f.lineCount, "const hard = files.filter(x => x.lines > HARD);")
  && has(f.safeSplit, "316 通用「安全拆分」检查")
  && has(f.agents, ">=190 一律拆分")
  && has(f.agents, "禁止靠精简注释、合并空行、压缩字符串长度凑行数")
  && has(f.agents, "624 重申：行数到达 190 就安全拆分不要压缩")
  && has(f.diary, "行数到达 190 就安全拆分不要压缩")
  && has(f.english, "split at 190, never compress"));
check("A4 620 遗留夹具滞后收口：616 noRaidGuard 注入目标同步 620/623 两处屏蔽位",
  has(f.g616, '"if (relicSkill && !einRapier(relicSkill) && !bestaRaid(relicSkill)\\n      && !mavicaMilk(relicSkill)) return relicSkill;"')
  && has(f.g616, "noRaidGuard: [\"A\"]"));
check("A5 624 公告内嵌仍 150 行 / 三处记忆同步 / catalog 910 / lives 714 / 475 计数 / 版本戳 655",
  has(f.notice, "【624 玛薇卡终轮复查 / 风属性专属音效接线】")
  && f.notice.split("\n").length === 150
  && has(f.agents, "624 玛薇卡终轮复查") && has(f.diary, "## §624")
  && has(f.english, "624 canon")
  && ["check-624-mavica-final-recheck.js", "check-624-injects.js",
    "test-624-mavica-final-recheck-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 910")
  && has(f.audit475, "lives.length === 714")
  && has(f.html, "20260915-659") && has(f.pkg, '"version": "26.0915.659"'));
check("A6 624 实机覆盖风音效真实链、玩家出牌链、花妖王座、群体杀、母乳叠加与零 JS 错误",
  ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10"]
    .every(x => has(f.live, `ck("${x}`))
  && has(f.live, "BattleDamageAudio.sound") && has(f.live, "playSelectedCard")
  && has(f.live, "fromIds("));
check("A7 VM 真实模块：impact 对 wind 伤害播 wind 音效、非 wind 魔法伤害仍走 magicHit、物理伤害走 floatSfx",
  (() => { try {
    const ctx = { console, setTimeout, clearTimeout, performance: { now: () => 0 },
      document: { querySelector: () => null, querySelectorAll: () => [], addEventListener() {},
        body: { appendChild() {} },
        createElement: () => ({ style: { setProperty() {} }, classList: { add() {} } }) },
      window: { window: null } };
    ctx.window.window = ctx.window; vm.createContext(ctx);
    vm.runInContext(`
      window.BattleDamageFX = null; window.BattleDamageAudio = { sound: () => {} };
      window.BattleAudio = { magicHit: () => {}, floatSfx: () => {} };
      window.BattleDamageAttributes = { order: ["physical", "dark", "wind"],
        names: {}, attackNames: {} };
      window.BattleEffectAnimation = null; window.state = { settings: {} };
    `, ctx);
    vm.runInContext(f.fx, ctx, { filename: "battle-damage-fx.js" });
    const r = vm.runInContext(`(() => {
      const calls = [];
      window.BattleDamageAudio.sound = t => calls.push("sound:" + t);
      window.BattleAudio.magicHit = () => calls.push("magicHit");
      window.BattleAudio.floatSfx = k => calls.push("floatSfx:" + k);
      const wind = { damageTypes: ["wind"], attackType: "magic", magicDamage: true };
      const magic = { damageTypes: ["dark"], attackType: "magic", magicDamage: true };
      const phys = { damageTypes: ["physical"], attackType: "physical" };
      [wind, magic, phys].forEach(e => window.BattleDamageFX.impact(e));
      return { calls, leadWind: window.BattleDamageFX.leadTime(wind) };
    })()`, ctx);
    return r.calls.join() === "sound:wind,magicHit,floatSfx:damage"
      && r.leadWind > 70;
  } catch (e) { return false; } })());
check("A8 623 护栏与 REVERT 矩阵仍在，620 卡图/76 张计数/399 口径未退化",
  has(f.g623, "623 玛薇卡复查")
  && has(f.art, '"风杀": "./assets/generated/cards/card-art-wind-slash.c65a3a8b.webp"')
  && fs.readdirSync(path.join(ROOT, "publish/assets/generated/cards"))
    .filter(x => x.includes("card-art-") && x.endsWith(".webp")).length === 76
  && has(f.catalog, '"check-623-mavica-recheck.js"'));

console.log(`\n624 玛薇卡终轮复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
