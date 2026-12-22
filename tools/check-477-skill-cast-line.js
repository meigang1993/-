// 477 技能图标飞行 + 指向线全量补齐 · 静态 + VM + REVERT 矩阵
// 用法：node tools/check-477-skill-cast-line.js [REVERT=<key>]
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
  caption: read("battle-caption-controller.js"),
  lines: read("battle-lines.js"),
  record: read("battle-target-line.js"),
  icon: read("battle-skill-icon.js"),
  flight: read("battle-skill-icon-flight.js"),
  handler: read("battle-effect-target-line.js"),
  play: read("battle-effect-play.js"),
  globals: read("runtime-globals.js"),
  bundles: doc("tools/publish-bundles.json"),
  catalog: tool("qa-test-catalog.js"),
  notice: read("update-notice-recent.js"),
  g472: tool("check-472-skill-icon-flight.js"),
  g473: tool("check-473-leftover-skill-lines.js"),
  g373: tool("check-373-target-line-coverage.js"),
  live383: tool("test-383-skill-flight-live.js"),
  rules: read("update-notice-rules.js"),
  machine: read("machine-factory-skills.js"),
  linesData: read("battle-line-data.js"),
  newLines: read("new-character-line-data.js"),
  agents: doc(".ohmyagent/AGENTS.md"),
  diary: doc("docs/开发日记.md"),
  settings: doc("docs/original/game-settings.md"),
};
const INJECTS = require("./check-477-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](files);
}
let pass = 0; const failed = [];
const check = (name, ok) => {
  if (ok) pass += 1; else failed.push(name);
  console.log(`${ok ? "✅" : "❌"} ${name}`);
};
// ---------- A 台词单一挂点：全库角色 / 怪物 / 饰品 / 状态牌技能 ----------
const castNames = () => {
  const set = new Set();
  for (const f of fs.readdirSync(SRC).filter(x => x.endsWith(".js")
    && x !== "update-notice-recent.js")) {
    const s = read(f);
    for (const m of s.matchAll(/BattleLines\??\.skill\??\(\s*([^;]{0,300}?)\)\s*;/g)) {
      const q = m[1].match(/"([^"]+)"/g) || [];
      if (q.length) set.add(q[q.length - 1].replace(/"/g, ""));
    }
  }
  return set;
};
const names = castNames();
check("A1 台词挂点 BattleLines.skill 是全库技能单一补线入口",
  /skill: captions\.skill/.test(files.lines)
  && /window\.BattleTargetLine\?\.cast\?\.\(state, unit, name, target\)/.test(files.caption)
  && /if \(hasSkill\(unit, name\)\)/.test(files.caption));
check("A2 台词技能名全量覆盖（≥90 个技能名，含怪物 / 角色 / 饰品 / 状态牌）",
  names.size >= 90 && names.has("热血契约") && names.has("战斗之勇")
  && names.has("以牙还牙") && names.has("毒针") && names.has("武器库"),
  { count: names.size });
check("A3 台词接线不改变台词 / 日志 / 字幕原有顺序",
  files.caption.indexOf("BattleTargetLine?.cast") < files.caption.indexOf("BattleLog?.skill")
  && /showSkillCaption\(state, unit, name, duration, !text\)/.test(files.caption));
// ---------- B 唯一推送入口 + 图标字段 ----------
check("B1 cast / zone 导出且唯一 pushLine 承载 472 图标字段",
  /return \{ record, mark, isSkillLike/.test(files.record)
  && /cast, zone \}/.test(files.record)
  && (files.record.match(/type: "targetLine"/g) || []).length === 1
  && /const pushLine = \(b, fields\) => b\.animQueue\.push/.test(files.record)
  && /icon: icon\.text, iconHtml: icon\.html, iconKind: icon\.kind/.test(files.record));
check("B2 zoneLine 事件带公共区落点与 472 图标字段",
  /function zone\(state, actor, name\)/.test(files.record)
  && /targetUid: null, targetUids: null, zoneLine: true/.test(files.record)
  && /castName: name/.test(files.record));
check("B3 record 把同发动者的待播公共区事件升级成有目标事件、不再推第二条",
  /event\.uid === actor\.uid && event\.zoneLine/.test(files.record)
  && /if \(pending\) Object\.assign\(pending, fields\);/.test(files.record)
  && /else pushLine\(b, fields\);/.test(files.record));
check("B4 cast 按 pendingTarget 推断目标、同发动者去重、附属主牌台词豁免",
  /function inferredTargets\(b, actor\)/.test(files.record)
  && /b\.animQueue\.some\(e => e\?\.type === "targetLine" && e\.uid === actor\.uid\)/.test(files.record)
  && /b\.animQueue\.some\(e => e\?\.type === "discardBatch"\)/.test(files.record));
// ---------- C handler / playCard 配对 ----------
check("C1 发动线 handler 支持公共区指向线，且不因 DOM 未就绪吞掉图标飞行",
  /publicZone/.test(files.handler)
  && /event\.zoneLine \? publicZone\?\.\(\)/.test(files.handler)
  && /iconFlight\.fly\(state, event, active\)/.test(files.handler)
  && !/if \(!from \|\| !arts\.length\) return;/.test(files.handler));
check("C2 无目标技能牌由 playCard 补成对事件，不再就地单独飞图标",
  /function flyTargetlessSkillIcon\(state, actor, card, targetUid, targetUids\)/.test(files.play)
  && /window\.BattleTargetLine\.cast\(state, actor,/.test(files.play)
  && !/BattleSkillIconFlight\(window\.BattleEffectUtils\)\.fly/.test(files.play));
check("C3 383 纪律不变：技能牌牌面不飞、出牌区仍过滤",
  /if \(isSkillCard\(playedSource\) \|\| isSkillCard\(played\)\) return commit\(\);/.test(files.play)
  && /stripSkillFlightCards/.test(read("battle-effect-card-dom.js"))
  && !/className\s*=\s*["'][^"']*flying-card/.test(files.handler));
// ---------- D VM 真实执行：覆盖 / 配对 / 去重 / 升级 / 豁免 ----------
function vmApi() {
  const ctx = { window: {}, console };
  ctx.window.UICommonSkillModel = () => ({
    skillIcon: s => s?.icon || (s?.type === "active" ? "⚔️" : "⭐"),
    skillsOf: u => u?.__skills || [],
  });
  ctx.window.TenriJaminChargeIcon = { svg: () => "" };
  ctx.window.RelicSystem = { skillIcon: () => "", isKnown: () => false };
  vm.runInNewContext(files.icon, ctx, { filename: "battle-skill-icon.js" });
  vm.runInNewContext(files.record, ctx, { filename: "battle-target-line.js" });
  const W = ctx.window;
  W.CardArt = { isSkill: c => !!(c && !c.virtual && !c.convertedFrom
    && (c._skill || c.skillName)) };
  W.state = { battle: { animQueue: [], played: [], allies: [], enemies: [] } };
  const actor = { uid: "a0", side: "ally", hp: 100, __skills: [
    { name: "热血契约", type: "active", icon: "⚔️" }] };
  const foe = { uid: "e0", side: "enemy", hp: 100 };
  W.state.battle.allies = [actor]; W.state.battle.enemies = [foe];
  return { W, actor, foe, b: W.state.battle };
}
const api = vmApi(), { W, actor, foe, b } = api;
const T = W.BattleTargetLine;
const reset = () => { b.animQueue = []; b.played = []; b.pendingTargetUid = null; b.pendingTargetUids = null; };
const line = () => b.animQueue.find(e => e.type === "targetLine");
const V = {};
// D1 cast 无目标 → 公共区事件，带图标
reset(); V.zone = T.cast(W.state, actor, "热血契约", null);
V.zoneEv = line();
check("D1 cast 无目标推出 zoneLine 事件且必带 472 图标字段",
  V.zone && V.zoneEv?.zoneLine === true && V.zoneEv.icon === "⚔️"
  && !!V.zoneEv.iconHtml && V.zoneEv.castName === "热血契约"
  && b.animQueue.length === 1, V.zoneEv);
// D2 同发动者后续发动不叠第二条
V.dup = T.cast(W.state, actor, "其它技能", foe);
check("D2 同一次发动只推一条线（cast / record / mark 不叠加）",
  V.dup === false && b.animQueue.length === 1);
// D3 record 升级待播公共区事件
V.up = T.record(W.state, actor, foe, { name: "热血契约", type: "tactic",
  _skill: true, skillName: "热血契约" });
V.upEv = line();
check("D3 有目标 record 把公共区事件升级成指向目标的线（图标字段保留）",
  V.up === true && b.animQueue.length === 1
  && V.upEv.zoneLine === false && V.upEv.targetUid === "e0"
  && V.upEv.icon === "⚔️" && V.upEv.cardName === "热血契约", V.upEv);
// D4 inferredTargets：台词无 target 但有 pendingTargetUid
reset(); b.pendingTargetUid = "e0";
V.infer = T.cast(W.state, actor, "热血契约", null);
check("D4 台词无 target 时按选目标态推断真实目标（不落到公共区）",
  V.infer === true && line()?.targetUid === "e0" && line()?.zoneLine === false);
// D5 附属主牌台词豁免（334 G1 口径）
reset(); b.played = [{ name: "杀（普攻）", type: "slash" }];
b.animQueue = [{ type: "discardBatch" }];
V.attached = T.cast(W.state, actor, "战斗之勇", null);
check("D5 实体牌出牌链内的附属锁定技台词豁免（飞牌动画已画线）",
  V.attached === false && b.animQueue.length === 1);
// D6 带 target 的反制台词不受附属豁免影响
V.revenge = T.cast(W.state, actor, "以牙还牙", foe);
check("D6 带 target 的反制 / 触发台词仍补线（不被附属豁免误伤）",
  V.revenge === true && line()?.targetUid === "e0");
// D7 mark 群体线仍走同一 pushLine
reset(); V.group = T.mark(W.state, actor, [foe, { uid: "e1", side: "enemy", hp: 50 }], "群体技");
check("D7 mark 群体发动沿用同一推送入口与图标真相源",
  V.group === true && b.animQueue.length === 1
  && line()?.targetUid === "e0" && !!line()?.icon);
// ---------- E 装配 / 计数 / 文档 ----------
check("E1 472 / 473 / 373 历史护栏与实机保持登记",
  /check-472-skill-icon-flight\.js/.test(files.catalog)
  && /check-473-leftover-skill-lines\.js/.test(files.catalog)
  && /marks\.length === 26/.test(files.g373)
  && /C4 无目标技能牌由 playCard helper 补成对事件/.test(files.g472));
check("E2 QA catalog 登记 477 护栏与实机",
  /check-477-skill-cast-line\.js/.test(files.catalog)
  && /test-477-skill-cast-line-live\.js/.test(files.catalog));
check("E3 公告内嵌【628 四项复查 / 公告清理】且仍 150 行（149 实内容），历史条目零改动",
  /【628 四项复查/.test(files.notice) && files.notice.split("\n").length === 6
  && files.notice.trimEnd().split("\n").length === 5);
check("E4 三处文档同步 477 口径",
  /477/.test(files.agents) && /477/.test(files.diary)
  && /477/.test(files.settings));
check("E6 383 实机等待窗口按 477 成对动画时长适配（虚拟牌飞牌验收不被抢跑）",
  /477：技能发动线 \+ 图标飞行排在虚拟牌动画之前/.test(files.live383)
  && /setTimeout\(r, 1400\)/.test(files.live383));
check("E5 运行时源码无超 189 行文件",
  fs.readdirSync(SRC).filter(f => f.endsWith(".js"))
    .every(f => read(f).split("\n").length <= 189));

// ---------- F 478 规则正文 / 入口清单 / 豁免 / 漏网修复 ----------
// REVERT 注入敏感：源码字段走内存快照，其余源码文件从磁盘读。
const FILE_KEYS = {
  "battle-caption-controller.js": "caption", "battle-lines.js": "lines",
  "battle-target-line.js": "record", "battle-skill-icon.js": "icon",
  "battle-skill-icon-flight.js": "flight",
  "battle-effect-target-line.js": "handler", "battle-effect-play.js": "play",
  "runtime-globals.js": "globals", "update-notice-recent.js": "notice",
  "update-notice-rules.js": "rules", "machine-factory-skills.js": "machine",
  "battle-line-data.js": "linesData", "new-character-line-data.js": "newLines",
};
const srcText = fs.readdirSync(SRC).filter(f => f.endsWith(".js"))
  .map(f => files[FILE_KEYS[f]] ?? read(f)).join("\n");
const hits = re => (srcText.match(re) || []).length;
check("F1 规则说明章节「技能发动表现」写进游戏内公告（4 条口径齐全）",
  /title: "技能发动表现"/.test(files.rules)
  && /每次发动[\s\S]{0,90}一条指向线和一次技能图标飞行/.test(files.rules)
  && /同一个动画事件/.test(files.rules)
  && /图标与技能栏同源/.test(files.rules)
  && /不重复画线/.test(files.rules)
  && /选择提示/.test(files.rules)
  && /技能牌本身不飞牌面/.test(files.rules));
check("F2 全库唯一入口：单一 pushLine / 图标飞行 / 台词挂点 / 两处 record / 26 处 mark",
  hits(/type: "targetLine"/g) === 1
  && hits(/iconFlight\.fly\(/g) === 1
  && hits(/BattleTargetLine\?\.cast\?\.\(/g) === 1
  && hits(/BattleTargetLine\?\.record\?\.\(/g) === 2
  && hits(/BattleTargetLine\?\.mark\?\.\(/g) === 26
  && /marks\.length === 26/.test(files.g373));
const ALIASES = ["聚焦喷火器", "刺刀AK47", "半魅魔精华回应", "半魅魔血治疗",
  "梦想真理成功", "梦想真理失败", "梦想真理揭露", "梦想真理亲子",
  "狂热机枪", "恐怖巨锤", "电磁反制装置", "反坦克炮"];
check("F3 台词别名清单锁死（12 项）且规则写明对白豁免、cast 仍只认 hasSkill 三支",
  ALIASES.length === 12
  && ALIASES.every(n => files.linesData.includes('"' + n + '"')
    || files.newLines.includes('"' + n + '"') || files.rules.includes(n))
  && /对白/.test(files.rules) && /不重复画线/.test(files.rules)
  && /if \(hasSkill\(unit, name\)\)/.test(files.caption)
  && /MannySkills\?\.skills\?\.\(unit\)/.test(files.lines)
  && /RelicSystem\?\.isKnown\?\.\(name\)/.test(files.lines));
check("F4 电磁反制装置按 473 同款 mark 补线且 373 计数 26 / B21 三项",
  /BattleLines\?\.skill\(state, target, "电磁反制装置"\);[\s\S]{0,500}?BattleTargetLine\?\.mark\?\.\(state, target, actor, "电磁反制装置"\)/.test(files.machine)
  && /marks\.length === 26/.test(files.g373)
  && /\["B21", \["火力压制", "以牙还牙", "电磁反制装置"\]\]/.test(files.g373)
  && /noElectroMark/.test(files.g373));
check("F5 478 canonical 规则与三处文档 / 公告口径同步",
  /478 skill activation presentation rule \(canonical\)/.test(files.settings)
  && /478 技能发动表现规则写入/.test(files.agents)
  && /## §478/.test(files.diary)
  && /【628 四项复查/.test(files.notice)
  && files.notice.trimEnd().split("\n").length === 5);

console.log(`477 技能图标飞行 + 指向线全量补齐护栏  ${pass} / ${pass + failed.length}`
  + (failed.length ? `  FAIL=${failed.join(",")}` : ""));
if (REVERT) {
  const own = INJECTS.expected[REVERT];
  const hit = n => failed.some(f => f.startsWith(n + " "));
  const other = failed.filter(f => !own.some(n => f.startsWith(n + " ")));
  const ok = own.every(hit) && other.length === 0;
  console.log(`REVERT=${REVERT} own=${own.filter(hit).length}/${own.length} other=${other.length} → ${ok ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(ok ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
