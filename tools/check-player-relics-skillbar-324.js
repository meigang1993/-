// 324 严格检查：
//  A 离子导弹头像旁徽章已取消，杰明三技能在玩家侧统一走技能栏点击
//  B 研究所四件饰品玩家角色佩戴生效，主动技能（淫技技师手套）能点击
// 静态契约 + vm 真实装配 charge-icon / relics / 数据表 / 技能图标视图。
// 实机全链路见 test-player-relics-324-live.js。
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const REPL = {
  badgeBack: ["src/original/tenri-jamin-charge-icon.js",
    "return { MAX, PATH, svg };",
    'return { MAX, PATH, svg, badge: () => "<span class=jamin-charge-skill>" };'],
  cardBack: ["src/original/data-tenri-institute-enemies.js",
    'card: { name: "潜能爆发"',
    'cardRemoved: { name: "潜能爆发"'],
  gateBack: ["src/original/battle-card-playability.js",
    "if (card.jaminSatellite && actor.usedSatellite) return false;",
    "if (false && card.jaminSatellite && actor.usedSatellite) return false;"],
  gloveBack: ["src/original/data-tenri-pakiki-content.js",
    'activeCard: { name: "淫技技师手套"',
    'activeCardRemoved: { name: "淫技技师手套"'],
  relicRenderBack: ["src/original/ui-hand-view.js",
    'if (skill.source !== "relic" && skill.source !== "derived") return "";',
    'if (false) return "";'],
  meritHookBack: ["src/original/battle-damage-triggers.js",
    "window.TenriJaminSkills?.afterDamage?.(state, actor, target, card, hpLoss);",
    "void 0;"],
};
const EXPECT = {
  badgeBack: ["A"], cardBack: ["A"], gateBack: ["A"],
  gloveBack: ["B"], relicRenderBack: ["B"], meritHookBack: ["B"],
};

function text(p) {
  let s = raw(p);
  if (REVERT && REPL[REVERT] && REPL[REVERT][0] === p) {
    const [, from, to] = REPL[REVERT];
    if (!s.includes(from)) throw new Error(`REVERT 锚点未命中 ${p}`);
    s = s.replace(from, to);
  }
  return s;
}

const results = [];
const check = (g, n, ok, d) => results.push({ g, n, ok: !!ok, d });

const icon = text("src/original/tenri-jamin-charge-icon.js");
const skills = text("src/original/tenri-jamin-skills.js");
const status = text("src/original/ui-battle-units-status.js");
const binds = text("src/original/battle-action-hand-bindings.js");
const unitsCss = text("publish/battle-units.css");
const cardsCss = text("publish/battle-cards.css");
const data = text("src/original/data-tenri-institute-enemies.js");
const play = text("src/original/battle-card-playability.js");
const view = text("src/original/ui-common-skill-view.js");
const handView = text("src/original/ui-hand-view.js");
const jaminContent = raw("src/original/data-tenri-jamin-content.js");
const pakikiContent = text("src/original/data-tenri-pakiki-content.js");
const relics = raw("src/original/relics.js");
const endPhase = raw("src/original/battle-end-phase.js");
const dmgTriggers = text("src/original/battle-damage-triggers.js");
const pakikiSkills = raw("src/original/tenri-pakiki-skills.js");
const manifest = raw("tools/publish-bundles.json");

// ---------- A 技能栏唯一入口 ----------
check("A", "A1 勾玉模块只导出 svg/MAX/PATH，不再有头像旁 badge",
  /return \{ MAX, PATH, svg \};/.test(icon)
  && /function svg\(\)/.test(icon)
  && !/function badge|data-jamin-charge-fire|jamin-charge-skill/.test(icon));
check("A", "A2 头像旁挂点/绑定/CSS 全部移除，无残留全局",
  !/chargeBadge/.test(skills) && !/TenriJaminSkills\?\.chargeBadge/.test(status)
  && !/BattleActionJaminCharge|data-jamin-charge-fire/.test(binds)
  && !/jamin-charge-skill/.test(unitsCss)
  && !/battle-action-jamin-charge\.js/.test(manifest)
  && !/BattleActionJaminCharge/.test(raw("src/original/runtime-globals.js")));
check("A", "A3 杰明三技能数据表都带技能卡，玩家侧技能栏可点",
  (data.match(/card: \{ name: "(潜能爆发|离子导弹|卫星射线)"/g) || []).length === 3
  && /card: \{ name: "潜能爆发"[^\n]*jaminPotential: true[^\n]*targetless: true/.test(data)
  && /card: \{ name: "离子导弹"[^\n]*jaminMissile: true/.test(data)
  && /card: \{ name: "卫星射线"[^\n]*jaminSatellite: true/.test(data));
check("A", "A4 canPlay 三条守门：满点 / 有杀 / 限定技未用",
  /if \(card\.jaminMissile && \(Number\(actor\.jaminCharge\) \|\| 0\)/.test(play)
  && /TenriJaminSkills\?\.MAX_CHARGE \?\? 4/.test(play)
  && /if \(card\.jaminPotential && !\(actor\.hand \|\| \[\]\)/.test(play)
  && /if \(card\.jaminSatellite && actor\.usedSatellite\) return false;/.test(play));
check("A", "A5 勾玉 SVG 只在技能按钮里渲染，CSS 尺寸/孔色/置灰齐备",
  /icon === "勾玉"/.test(view)
  && /window\.TenriJaminChargeIcon\?\.svg\?\.\(\)/.test(view)
  && /\.skill \.jamin-magatama \{ width: 20px; height: 20px; display: block; \}/.test(cardsCss)
  && /\.jamin-magatama-hole \{ fill: #1a202c; \}/.test(cardsCss)
  && /\.skill\.dim:not\(\.disabled\) \.jamin-magatama/.test(cardsCss));
check("A", "A6 敌方 AI 仍走 aiMove 自动结算，不受技能栏改动影响",
  />= MAX_CHARGE/.test(skills)
  && /jaminMissile: true[^\n]*target: actor/.test(skills));
// vm：技能图标模块真实装配，svg() 可用、badge 不存在
{
  const ctx = { window: {}, console };
  ctx.window.window = ctx.window; vm.createContext(ctx);
  vm.runInContext(icon, ctx, { filename: "tenri-jamin-charge-icon.js" });
  const M = ctx.window.TenriJaminChargeIcon;
  check("A", "A7 vm 实测：svg() 返回完整勾玉、MAX=4、无 badge",
    /^<svg class="jamin-magatama"/.test(M.svg())
    && /jamin-magatama-hole/.test(M.svg()) && M.MAX === 4
    && typeof M.badge === "undefined");
}

// ---------- B 四饰品玩家侧 ----------
check("B", "B1 四件研究所饰品定义齐全（2 主动/触发 + 2 被动）",
  /"火龙火箭筒": \{[\s\S]{0,200}skillType: "trigger"/.test(jaminContent)
  && /"战地功勋": \{/.test(jaminContent)
  && /"淫技技师手套": \{[\s\S]{0,160}skillType: "active"/.test(pakikiContent)
  && /activeCard: \{ name: "淫技技师手套"/.test(pakikiContent)
  && /"快乐玩具": \{/.test(pakikiContent));
check("B", "B2 RelicSystem.skillsForNames 按 activeCard/skillType 生成 4 条技能",
  /const type = d\.skillType \|\| \(d\.activeCard \? "active" : "passive"\)/.test(relics)
  && /card: d\.activeCard \? \{ \.\.\.d\.activeCard, icon, text: d\.effect \} : null/.test(relics)
  && /source: "relic"/.test(relics));
check("B", "B3 主动饰品技能渲染在手牌区左侧、带 data-skill-index；角色技能栏过滤 relic",
  /if \(skill\.source !== "relic" && skill\.source !== "derived"\) return "";/.test(handView)
  && /U\.skillName\(\s*skill, index, state\.usable/.test(handView)
  && /filter\(skill => skill\.source !== "relic" && skill\.source !== "derived"\)/.test(
    raw("src/original/ui-battle-units.js")));
check("B", "B4 手套选牌守门：只允许红色牌作为费用，无红牌整卡置灰",
  /if \(skillCard\?\.pakikiGlove\) return \["♥", "♦"\]\.includes\(candidate\.suit\);/.test(
    raw("src/original/battle-card-playability-cost.js"))
  && /if \(card\.pakikiGlove && !actor\.hand\.some\(item => \["♥", "♦"\]\.includes\(item\.suit\)/.test(
    raw("src/original/battle-card-playability-hand.js"))
  && /needsSingleHand = card =>[\s\S]{0,400}pakikiGlove/.test(
    raw("src/original/battle-card-playability-cost.js")));
check("B", "B5 四饰品运行时挂点按「装备」判定，玩家角色佩戴同样生效",
  /equipped\(state, unit, "火龙火箭筒"\)/.test(raw("src/original/tenri-jamin-core.js"))
  && /TenriJaminSkills\?\.endTurn\?\.\(state, unit\)/.test(endPhase)
  && /TenriJaminSkills\?\.afterDamage\?\.\(state, actor, target, card, hpLoss\)/.test(dmgTriggers)
  && /actor\.stats\.attack = base\.attack \* times/.test(raw("src/original/tenri-jamin-combat.js"))
  && /equipped\(state, actor, "快乐玩具"\)/.test(raw("src/original/tenri-pakiki-cards.js")));
check("B", "B6 快乐玩具转换/还原、手套结算都从聚合层导出，玩家侧链路完整",
  /convertHappyToy: Cards\.convertHappyToy/.test(pakikiSkills)
  && /revertHappyToy: Cards\.revertHappyToy/.test(pakikiSkills)
  && /useGlove: Cards\.useGlove/.test(pakikiSkills)
  && /function convertHappyToy\(state, actor, card\)/.test(
    raw("src/original/tenri-pakiki-cards.js"))
  && /revertCard: B\.revertCard/.test(pakikiSkills));
// vm：真实装配 relics.js，跑 skillsForNames 生成四件饰品技能
{
  const ctx = { window: {}, console };
  ctx.window.window = ctx.window; vm.createContext(ctx);
  // relics.js 依赖 GameDataRelics；用最小桩注入四件饰品定义
  vm.runInContext(`
    window.GameData = { relics: {
      "火龙火箭筒": { skillType: "trigger", effect: "非锁定技" },
      "战地功勋": { effect: "锁定技" },
      "淫技技师手套": { skillType: "active", activeCard: { name: "淫技技师手套", type: "tactic", pakikiGlove: true }, effect: "出牌阶段限一次" },
      "快乐玩具": { effect: "锁定技" }
    } };
    window.GameDataRelics = window.GameData.relics;
  `, ctx);
  let ok = false, detail;
  try {
    vm.runInContext(relics, ctx, { filename: "relics.js" });
    const list = ctx.window.RelicSystem.skillsForNames(
      ["火龙火箭筒", "战地功勋", "淫技技师手套", "快乐玩具"]);
    ok = list.length === 4
      && list.every(s => s.source === "relic")
      && list.find(s => s.name === "淫技技师手套").type === "active"
      && !!list.find(s => s.name === "淫技技师手套").card?.pakikiGlove
      && list.find(s => s.name === "火龙火箭筒").type === "trigger"
      && list.filter(s => s.type === "passive").length === 2;
    detail = JSON.stringify(list.map(s => s.name + ":" + s.type));
  } catch (e) { detail = String(e && e.message || e); }
  check("B", "B7 vm 实测 skillsForNames：4 条 / 手套 active+card / 火箭筒 trigger / 2 passive",
    ok, detail);
}

const failed = results.filter(r => !r.ok);
const flat = results.reduce((m, r) => (m[r.g] = (m[r.g] || 0) + 1, m), {});
console.log(`324 技能栏唯一入口 / 玩家饰品 严格检查  通过 ${results.length - failed.length} / ${results.length}（${Object.keys(flat).length} 组）`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + r.d : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own > 0 && other === 0 ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own > 0 && other === 0 ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
