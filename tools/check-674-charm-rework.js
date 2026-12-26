// 674 ⭐【淫气改造】重做稿护栏：技能名（675 校正回淫气改造）/ 淫气上限+X /
// 删除杀牌免淫气 / 伤害台词挂点 / 旧档迁移。旧护栏按 412 起纪律不复用、不改写。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const S = path.join(ROOT, "src", "original");
const read = f => fs.readFileSync(f, "utf8");
const has = (s, x) => s.includes(x);
const REVERT = process.env.REVERT || "";
const INJECTS = require("./check-674-injects.js");
const f = {
  chars: read(path.join(S, "data-new-characters.js")),
  lineData: read(path.join(S, "new-character-line-data.js")),
  docs: read(path.join(ROOT, "docs", "03-角色与角色技能.txt")),
  playability: read(path.join(S, "battle-card-playability.js")),
  charm: read(path.join(S, "noa-charm-skills.js")),
  noa: read(path.join(S, "noa-side-effect-skills.js")),
  triggers: read(path.join(S, "battle-damage-triggers.js")),
  repair: read(path.join(S, "store-merged-skills-repair.js")),
  runtime: read(path.join(S, "battle-runtime-helpers.js")),
  uiHand: read(path.join(S, "ui-hand-view.js")),
  uiUnits: read(path.join(S, "ui-battle-units.js")),
  tactics: read(path.join(S, "battle-ai-tactics.js")),
  evaCore: read(path.join(S, "tenri-eva-core.js")),
  dcSkills: read(path.join(S, "demon-castle-skills.js")),
  catalog: read(path.join(ROOT, "tools", "qa-test-catalog.js")),
  audit475: read(path.join(ROOT, "tools", "check-475-memory-test-audit.js")),
  html: read(path.join(ROOT, "publish", "index.html")),
  pkg: read(path.join(ROOT, "electron-entry", "package.json")),
  notice: read(path.join(S, "update-notice-recent.js")),
};
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, note) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { red.push(name.slice(0, 2)); console.log(`❌ ${name}${note !== undefined ? "  ← " + JSON.stringify(note).slice(0, 400) : ""}`); }
};

// ---------- A1 重做稿：技能名 / 文案 / 台词说明 ----------
check("A1 技能名保持【淫气改造】、text 换「淫气上限额外+X」且删除杀牌免淫气、docs/03 标「对男性角色造成伤害台词」",
  has(f.chars, 'name: "淫气改造", type: "passive", icon: "⭐"')
  && has(f.chars, "你淫气上限额外+X（X为你手牌上限）。")
  && !has(f.chars, "你使用【杀】牌不消耗淫气")
  && has(f.chars, "手牌恒等与淫气上限成长核心")
  && has(f.docs, "1. 淫气改造（锁定技）")
  && has(f.docs, "你淫气上限额外+X（X为你手牌上限）。")
  && has(f.docs, "对男性角色造成伤害台词：全部！全部进来！！")
  && has(f.lineData, '"淫气改造": "全部！全部进来！！"')
  && has(f.lineData, '"使用杀": "杀！杀杀杀杀！！！"'));
// ---------- A2 删除「使用【杀】牌不消耗淫气」 ----------
check("A2 免淫气挂点真删除：playability 无 NoaCharmSkills.noIntentCost、charm 模块无该函数/导出，使用杀台词保留",
  !has(f.playability, "NoaCharmSkills?.noIntentCost")
  && !has(f.charm, "function noIntentCost")
  && !has(f.charm, "return { noIntentCost,")
  && has(f.charm, 'window.BattleLines?.skill?.(state, actor, "使用杀");')
  && has(f.charm, "return { playKillLine, balanceHand, enterPlayPhase, onHandGained, PLAY_PHASE };"));
// ---------- A3 淫气上限额外 +X（X 为当前手牌上限） ----------
const BONUS = "NoaSideEffectSkills?.intentMaxBonus?.(";
check("A3 intentMaxBonus 与 handLimit 同源、不写回字段、8 个 intentMax 计算点全部叠加",
  has(f.noa, "function intentMaxBonus(unit)")
  && has(f.noa, 'return isNoa(unit) && hasSkill(unit, "淫气改造") ? (handLimit(unit) || 0) : 0;')
  && has(f.noa, "不写回 unit.intentMaxBonus")
  && [f.runtime, f.uiHand, f.uiUnits, f.tactics, f.evaCore, f.dcSkills]
    .reduce((n, s) => n + ((s.match(/NoaSideEffectSkills\?\.intentMaxBonus\?\.\(/g) || []).length), 0) === 8
  && (f.tactics.match(/NoaSideEffectSkills\?\.intentMaxBonus\?\.\(/g) || []).length === 3);
// ---------- A4 台词改到「造成伤害」挂点 ----------
check("A4 台词时机：endTurn 只留指向线/战报、payload 带 noaMaleHit、afterDamage 钩子接通用伤害链",
  has(f.noa, "noaMaleHit: true")
  && has(f.noa, 'window.BattleLines?.skill?.(state, actor, "淫气改造", target);')
  && !/BattleLines\?\.skill\?\.\(state, unit, "淫气改造"\)/.test(f.noa)
  && /window\.BattleTargetLine\?\.mark\?\.\(state, unit, males, "淫气改造"\)/.test(f.noa)
  && has(f.noa, "function afterDamage(state, actor, target, card, hpLoss, blockLoss)")
  && has(f.noa, 'return { handLimit, intentMaxBonus, afterDamage, endTurn, beginPlayPhase };')
  && has(f.triggers, "window.NoaSideEffectSkills?.afterDamage?.(state, actor, target, card, hpLoss, blockLoss);"));
// ---------- A5 旧档迁移：旧技能名不残留幽灵条目 ----------
check("A5 旧档迁移：675 名字改回后无 LEGACY_CHARM_NAME、正式技能不被当旧名剔除，跳过原因/牌来源用正式名",
  !has(f.repair, "LEGACY_CHARM_NAME")
  && has(f.repair, 's?.name === "淫气改造" && !/结束阶段/.test(s.text || "")')
  && has(f.repair, 'unit.skipPlayReason = "淫气改造";')
  && has(f.repair, 'card[key] === "猩红暴走" ? "狂战意志" : "淫气改造"'));
// ---------- A6 版本戳 / 公告 / 登记 ----------
check("A6 版本戳两处互校且 ≥752（轮次无关）/ 公告 1 期 1 条 / catalog 674 三项 / 475 计数同源",
  (() => { const a = (f.html.match(/20260915-(\d+)/) || [])[1] || "", b = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!a && a === b && Number(a) >= 752; })()
  && (f.notice.match(/title: "/g) || []).length === 1 && has(f.notice, "【新副本内容】")
  && has(f.catalog, '"check-674-charm-rework.js",')
  && has(f.catalog, '"check-674-injects.js",')
  && has(f.catalog, '"test-674-charm-rework-live.js",')
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && require("./qa-test-catalog.js").tests.length >= 1003);
// ---------- A7 VM 真实执行 + 旧名残留白名单 ----------
const vmRes = (() => {
  try {
    const calls = [];
    const box = { console, Object, Array, Math, Set, Map, JSON,
      window: { BattleLines: { skill: (s, u, n, t) => calls.push({ n, target: t?.name }) },
        BattleLog: { add: (s, t) => (s.log ||= []).push(t) },
        BattleTargetLine: { mark: () => {} },
        RelicSystem: { hasEquipped: () => false, isKnown: () => false },
        BattleCardActiveRelics: () => ({}), BattleCardInteractions: () => ({}),
        BattleCardTactics: () => ({}), NoaCharmDiscard: () => ({
          discardableCards: () => [], startCharmDiscard: () => false, autoDiscard: () => 0 }),
        GameData: { characters: [{ id: "noa", stats: { handLimit: 4 } }] } } };
    box.window.window = box.window;
    vm.createContext(box);
    vm.runInContext(f.noa, box, { filename: "noa-side-effect-skills.js" });
    vm.runInContext(f.charm, box, { filename: "noa-charm-skills.js" });
    const N = box.window.NoaSideEffectSkills, C = box.window.NoaCharmSkills;
    const mk = (uid, ref, gender, side, skills) => ({ uid, ref, gender, side, hp: 100,
      hand: [], stats: { bloodlust: 1, handLimit: 4 }, skills });
    const charm = [{ name: "淫气改造", type: "passive" }];
    const noa = mk("n", "noa", "female", "ally", charm);
    const male = mk("m", "x", "male", "ally", []);
    const foe = mk("e", "x", "male", "enemy", []);
    const st = { battle: { allies: [noa, male], enemies: [foe], turn: 1, phase: 4 }, log: [] };
    box.window.state = st;
    const x = N.intentMaxBonus(noa), limit = N.handLimit(noa);
    st.battle.allies = [noa];
    const x0 = N.intentMaxBonus(noa), limit0 = N.handLimit(noa);
    st.battle.allies = [noa, male];
    const nonNoa = N.intentMaxBonus(male), noSkill = N.intentMaxBonus(mk("z", "noa", "female", "ally", []));
    const line = (card, target, hp, bl) =>
      N.afterDamage(st, noa, target, card, hp, bl);
    const payload = { name: "淫气改造", type: "skill", noaMaleHit: true };
    const hit = line(payload, male, 20, 0);
    const armored = line(payload, male, 0, 12);
    const noMark = line({ ...payload, noaMaleHit: false }, male, 20, 0);
    const noDmg = line(payload, male, 0, 0);
    const female = line(payload, mk("f", "x", "female", "ally", []), 20, 0);
    const enemy = line(payload, foe, 20, 0);
    return { x, limit, x0, limit0, nonNoa, noSkill, hasFree: typeof C.noIntentCost,
      hasLine: typeof C.playKillLine, hit, armored, noMark, noDmg, female, enemy,
      calls: calls.slice(), wroteField: noa.intentMaxBonus !== undefined };
  } catch (e) { return { err: String(e.message || e) }; }
})();
const legacy = (() => {
  // 675：技能名改回【淫气改造】，全库不得再有上一轮误写的【魅力改造】。
  const hits = fs.readdirSync(S).filter(n => n.endsWith(".js") && read(path.join(S, n)).includes("魅力改造"));
  return { hits, outside: hits,
    count: hits.reduce((n, file) => n + (read(path.join(S, file)).match(/魅力改造/g) || []).length, 0) };
})();
check("A7 VM 真实执行：X 随男性队友数动态、非诺亚/无技能为 0、免淫气入口已删、台词只在男性伤害成立时播且全库无魅力改造残留",
  vmRes.x === 5 && vmRes.limit === 5 && vmRes.x0 === 4 && vmRes.limit0 === 4
  && vmRes.nonNoa === 0 && vmRes.noSkill === 0 && vmRes.hasFree === "undefined"
  && vmRes.hasLine === "function" && !vmRes.wroteField
  && vmRes.hit === true && vmRes.armored === true && vmRes.noMark === false
  && vmRes.noDmg === false && vmRes.female === false && vmRes.enemy === false
  && vmRes.calls.length === 2 && vmRes.calls.every(c => c.n === "淫气改造")
  && legacy.outside.length === 0 && legacy.count === 0,
  { vmRes, legacy });
// ---------- A8 源码红线 ----------
check("A8 改动/接入模块守 189 行硬约束、673/671/669 既有护栏在位",
  [f.charm, f.noa, f.triggers, f.repair, f.runtime, f.tactics, f.uiHand, f.uiUnits]
    .every(x => x.split(/\r?\n/).length <= 189)
  && fs.existsSync(path.join(ROOT, "tools", "check-673-duel-clash-and-support-resume.js"))
  && fs.existsSync(path.join(ROOT, "tools", "check-671-demon-castle-card-art.js"))
  && fs.existsSync(path.join(ROOT, "tools", "check-669-duel-danger.js")));

console.log(`\n674 ⭐淫气改造重做稿护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
