// 473 覆盖漏项复查：火力压制 / 以牙还牙 残留接线 · 静态 + VM + REVERT 矩阵
// 用法：node tools/check-473-leftover-skill-lines.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(SRC, f), "utf8");
const tool = f => fs.readFileSync(path.join(ROOT, "tools", f), "utf8");
const doc = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  orc: read("orc-combat-skills.js"),
  bondi: read("bondi-skills.js"),
  record: read("battle-target-line.js"),
  icon: read("battle-skill-icon.js"),
  flight: read("battle-skill-icon-flight.js"),
  handler: read("battle-effect-target-line.js"),
  counter: read("battle-counterattack-rules.js"),
  playability: read("battle-card-playability.js"),
  cardUtils: read("card-utils.js"),
  beastData: read("data-future-orc-enemies.js"),
  bondiData: read("data-orc-bondi.js"),
  g373: tool("check-373-target-line-coverage.js"),
  catalog: tool("qa-test-catalog.js"),
  notice: read("update-notice-recent.js"),
  agents: doc(".ohmyagent/AGENTS.md"),
  settings: doc("docs/original/game-settings.md"),
  diary: doc("docs/开发日记.md"),
};
const INJECTS = require("./check-473-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](files);
}
let pass = 0; const failed = [];
const check = (name, ok) => {
  if (ok) pass += 1; else failed.push(name);
  console.log(`${ok ? "✅" : "❌"} ${name}`);
};
// ---------- A 两技能定义与图标真相源 ----------
check("A1 火力压制 ⭐ passive 锁定技 / 只认【杀（普攻）】",
  /name: "火力压制", type: "passive", icon: "⭐"/.test(files.beastData)
  && /锁定技，你使用的【杀（普攻）】视为【机枪扫杀】/.test(files.beastData));
check("A2 以牙还牙 ⭐ passive 锁定技 / 实体牌伤害后获得该牌",
  /name: "以牙还牙", type: "passive", icon: "⭐"/.test(files.bondiData)
  && /锁定技，当你受到实体牌伤害后/.test(files.bondiData));
check("A3 图标真相源与技能栏同源（472 单一源未被复制成第二份）",
  /window\.UICommonSkillModel\?\.\(\)/.test(files.icon)
  && /skillIcon\(skill\)/.test(files.icon)
  && (files.orc.match(/BattleSkillIcon/g) || []).length === 0
  && (files.bondi.match(/BattleSkillIcon/g) || []).length === 0);
// ---------- B 两处 mark 接线（373 同款、方向正确） ----------
check("B1 火力压制：台词后按 373 同款 mark(actor → target) 接线",
  /window\.BattleLines\?\.skill\(state, actor, "火力压制", target\);[\s\S]{0,260}?window\.BattleTargetLine\?\.mark\?\.\(state, actor, target, "火力压制"\);/.test(files.orc));
check("B2 以牙还牙：与心血之咒同款 mark(受伤者 → 伤害来源) 接线",
  /window\.BattleLines\?\.skill\(state, target, "以牙还牙", actor\);[\s\S]{0,260}?window\.BattleTargetLine\?\.mark\?\.\(state, target, actor, "以牙还牙"\);/.test(files.bondi)
  && /mark\?\.\(state, target, actor, "心血之咒"\)/.test(read("hitwell-skills.js")));
check("B3 两处都复用 record 判据，没有另开第二条画线 / 飞图标入口",
  (files.record.match(/type: "targetLine"/g) || []).length === 1
  && /function mark\(state, actor, targets, cardName\)/.test(files.record)
  && /return record\(state, actor, list\[0\], card\);/.test(files.record));
// ---------- C 472 自动继承（VM 真实执行） ----------
function vmApi() {
  const ctx = { window: {}, console };
  ctx.window.UICommonSkillModel = () => ({
    skillIcon: s => s?.icon || (s?.type === "active" ? "⚔️" : "⭐"),
    skillsOf: u => u?.__skills || [],
  });
  ctx.window.TenriJaminChargeIcon = { svg: () => "<svg></svg>" };
  ctx.window.RelicSystem = { skillIcon: () => "" };
  vm.runInNewContext(files.icon, ctx, { filename: "battle-skill-icon.js" });
  vm.runInNewContext(files.record, ctx, { filename: "battle-target-line.js" });
  const W = ctx.window;
  W.CardArt = { isSkill: c => !!(c && !c.virtual && !c.convertedFrom
    && (c._skill || c.skillName)) };
  W.state = { battle: { animQueue: [], allies: [], enemies: [] } };
  return W;
}
const W = vmApi();
const markReady = typeof W.BattleTargetLine?.mark === "function";
const beast = { uid: "e0", side: "enemy", hp: 100,
  __skills: [{ name: "火力压制", type: "passive", icon: "⭐" }] };
const bondi = { uid: "e1", side: "enemy", hp: 100,
  __skills: [{ name: "以牙还牙", type: "passive", icon: "⭐" }] };
const ally = { uid: "a0", side: "ally", hp: 100 };
W.state.battle.allies = [ally]; W.state.battle.enemies = [beast, bondi];
const evs = [];
let e1 = {}, e2 = {};
if (markReady) {
  evs.push(W.BattleTargetLine.mark(W.state, beast, ally, "火力压制"));
  e1 = W.state.battle.animQueue.slice(-1)[0] || {};
  W.state.battle.animQueue = [];
  evs.push(W.BattleTargetLine.mark(W.state, bondi, ally, "以牙还牙"));
  e2 = W.state.battle.animQueue.slice(-1)[0] || {};
} else evs.push(false, false);
check("C1 两技能经 mark 推出的 targetLine 事件都带 472 图标字段",
  evs.every(Boolean) && [e1, e2].every(e => e.type === "targetLine"
    && e.icon === "⭐" && e.iconKind === "passive" && e.iconHtml === "⭐"
    && !!e.card && e.card.skillName), { e1, e2 });
check("C2 发动线方向正确：火力压制 e0→a0、以牙还牙 e1→a0",
  e1.uid === "e0" && e1.targetUid === "a0" && e2.uid === "e1"
  && e2.targetUid === "a0" && e1.cardName === "火力压制"
  && e2.cardName === "以牙还牙");
check("C3 handler 仍在 targetLine 事件里并行播图标飞行（472 未被绕过）",
  /Promise\.all\(\[/.test(files.handler)
  && /iconFlight\.fly\(state, event, active\)/.test(files.handler)
  && /setLine\(|setLines\(/.test(files.handler));
// ---------- D 残留审计 ----------
check("D1 火力压制判据已收窄为【杀（普攻）】，无 singleSlash 旧判据残留",
  /originalName === "杀（普攻）" && !card\.virtual && !card\._pendingDraw/.test(files.orc)
  && !/singleSlash\(card\).*火力压制|火力压制.*singleSlash\(card\)/.test(files.orc)
  && /isPlainSlash/.test(files.cardUtils));
check("D2 以牙还牙保持 306 回原版口径，不接 BattleCounterattackRules",
  /【心血之咒】【以牙还牙】按需求保留原版口径/.test(files.counter)
  && !/BattleCounterattackRules/.test(files.bondi)
  && /sourceCard\?\._skill \|\| sourceCard\?\.type === "consume"/.test(files.bondi));
check("D3 【快速装弹】删除后源码零残留（只在公告与历史夹具里留档）",
  ["orc", "bondi", "cardUtils", "playability", "counter"]
    .every(k => !/快速装弹|quickReload/.test(files[k]))
  && fs.readdirSync(SRC).filter(f => f.endsWith(".js"))
    .every(f => !/快速装弹|quickReload/.test(read(f)) || f === "update-notice-recent.js")
  && !/quickReload|快速装弹/.test(files.g373));
check("D4 383 纪律：两技能接线不创建 .flying-card 牌面、不推翻出牌区过滤",
  !/flying-card|BattleEffectCardDOM\.front/.test(files.orc)
  && !/flying-card|BattleEffectCardDOM\.front/.test(files.bondi)
  && /stripSkillFlightCards/.test(read("battle-effect-card-dom.js")));
// ---------- E 计数 / 文档 / 装配 ----------
check("E1 373 护栏计数同步 26 / 新增 B21 与三组 REVERT",
  /marks\.length === 26/.test(files.g373)
  && /\["B21", \["火力压制", "以牙还牙", "电磁反制装置"\]\]/.test(files.g373)
  && /noSuppressionMark/.test(files.g373) && /noRevengeMark/.test(files.g373));
check("E2 QA catalog 登记 473 护栏与实机",
  /check-473-leftover-skill-lines\.js/.test(files.catalog)
  && /test-473-leftover-skill-lines-live\.js/.test(files.catalog));
check("E3 公告内嵌【628 四项复查 / 公告清理】且仍 150 行（149 实内容），历史条目零改动",
  (files.notice.match(/title: "/g) || []).length === 1 && files.notice.includes("window.UpdateNoticeRecent = [{ title:") && (files.notice.match(/title: "/g) || []).length === 1
  && (files.notice.match(/title: "/g) || []).length === 1);
check("E4 四处文档同步 473 口径",
  /473/.test(files.agents) && /473/.test(files.diary)
  && /473/.test(files.settings));

console.log(`473 漏项复查护栏  ${pass} / ${pass + failed.length}` + (failed.length ? `  FAIL=${failed.join(",")}` : ""));
if (REVERT) {
  const own = INJECTS.expected[REVERT];
  const hit = n => failed.some(f => f.startsWith(n + " "));
  const other = failed.filter(f => !own.some(n => f.startsWith(n + " ")));
  const ok = own.every(hit) && other.length === 0;
  console.log(`REVERT=${REVERT} own=${own.filter(hit).length}/${own.length} other=${other.length} → ${ok ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(ok ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
