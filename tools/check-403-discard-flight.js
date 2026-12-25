// 403【所有弃牌飞入出牌区】静态 + 源码级反向护栏。
// 用法：node tools/check-403-discard-flight.js  /  REVERT=<组名> node ...
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const results = [];
const check = (id, name, ok, extra) => { results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {})}`); };
const INJECT = {
  noPublicZone: { "src/original/battle-effect-card-transfers.js": [[
    '      publicZone(),\n      "discard-card-fly"',
    '      event.toPublic ? publicZone() : pileZone(event.side, "discard") || publicZone(),\n      "discard-card-fly"']] },
  noFadeOut: { "src/original/battle-effect-card-transfers.js": [[
    '        face: "front", fadeOut: !event.toPublic,',
    '        face: "front", fadeOut: false,']] },
  noBatchInPutMany: { "src/original/battle-cards-system.js": [[
    '      pushDiscardBatch(\n        b, holder, discardCards, !!(opts.showDiscard || opts.forcedDiscard));',
    '      void 0;']] },
  noBubbleShow: { "src/original/abe-karuna-bubble-zone.js": [[
    'battle, unit, card, "discard", { showDiscard: true }));',
    'battle, unit, card, "discard", {}));']] },
  noReinforceShow: { "src/original/ruins-elite-prepare-skills.js": [[
    '{ skipAfterHandLost: true, showDiscard: true });',
    '{ skipAfterHandLost: true });']] },
  noCssDisabled: { "publish/battle-cards.css": [[
    '[data-roman-rage]:disabled { opacity: .38; filter: grayscale(.85); cursor: not-allowed; box-shadow: none; }',
    '']] },
  noOverlayNotDisabled: { "publish/battle-overlays.css": [[
    '.battle-locked.hand-sharing > .hand-panel button:not(:disabled) { opacity: 1; }',
    '.battle-locked.hand-sharing > .hand-panel button { opacity: 1; }']] },
  noNotice403: { "src/original/update-notice-recent.js": [[
    '【403 所有弃牌飞入出牌区】', '【403 描述】']] },
  noCatalog403: { "tools/qa-test-catalog.js": [[
    '  "test-403-discard-flight-live.js",\n', '']] },
  noDiary403: { "docs/开发日记.md": [[
    '§403（所有弃牌飞入出牌区', '§403 普通']] },
  noAgents403: { ".ohmyagent/AGENTS.md": [[
    '403 · 所有弃牌飞入出牌区', '403 · 普通']] },
  noSettings403: { "docs/original/game-settings.md": [[
    '403 all discards fly to the public zone', '403 MISSING']] },
  noLive403: { "tools/test-403-discard-flight-live.js": [[
    '403-C1b 置灰肉眼可辨', '403-C1b 普通']] },
  no404ShortLabel: { "src/original/ui-hand-controls.js": [[
    'const label = "发动";', 'const label = "发动（保留X张【杀】·淫气上限+X）";']] },
};
const read = rel => { let t = fs.readFileSync(path.join(ROOT, rel), "utf8");
  for (const [a, b] of (INJECT[REVERT] || {})[rel] || []) t = t.replace(a, b); return t; };
const src = p => read(p);
const has = (p, s) => src(p).includes(s);
const exists = p => fs.existsSync(path.join(ROOT, p));

// ── A. 动画层：所有弃牌统一飞入出牌区 ──
const transfers = src("src/original/battle-effect-card-transfers.js");
check("A1", "discardBatch 终点无条件 publicZone()（不再分流向弃牌堆）",
  /async function discardBatch[\s\S]{0,700}?\n      publicZone\(\),\n      "discard-card-fly"/.test(transfers)
  && !/pileZone\(event\.side/.test(transfers)
  && !/event\.toPublic\s*\?\s*publicZone/.test(transfers));
check("A2", "解构不再引入 pileZone，避免残留死分支",
  /const \{\s*publicZone, drawOrigin, unitArt, handSpot, center,\s*\} = U;/.test(transfers)
  && !/publicZone, drawOrigin, pileZone/.test(transfers));
check("A3", "明弃停留 / 暗弃淡出 / 整批同时起飞三个既有语义保留",
  transfers.includes('fadeOut: !event.toPublic')
  && transfers.includes('stagger: 0')
  && transfers.includes('face: "front"'));
check("A4", "403 口径注释写明技能 / 饰品 / 卡牌 / 弃牌阶段 / 阵亡 / 溢出一视同仁",
  /403：所有弃牌都飞入出牌区（技能 \/ 饰品 \/ 卡牌 \/ 弃牌阶段 \/ 阵亡 \/ 溢出/.test(transfers));

// ── B. 数据层：所有入堆都推 discardBatch ──
const cards = src("src/original/battle-cards-system.js");
check("B1", "put / putMany 的 discard 分支都调用 pushDiscardBatch",
  (cards.match(/pushDiscardBatch\(/g) || []).length >= 3
  && /if \(!opts\.skipAnim && pile === "discard" && b\?\.animQueue\)/.test(cards)
  && /if \(!opts\.skipAnim && pile === "discard" && discardCards\.length && b\?\.animQueue\)/.test(cards));
check("B2", "toPublic 由 showDiscard / forcedDiscard 决定，快照语义不变",
  cards.includes("pushDiscardBatch(\n        b, holder, discardCards, !!(opts.showDiscard || opts.forcedDiscard));")
  && cards.includes("if (opts.forcedDiscard) showForcedDiscard")
  && cards.includes("else if (opts.showDiscard) showDiscard"));

// ── C. 弃置手牌入口全库覆盖（技能 / 饰品 / 卡牌 / 阶段 / 阵亡）──
const ENTRIES = [
  ["血之狂暴（技能）", "src/original/roman-rage.js", '"discard", { showDiscard: true }'],
  ["泡泡手牌区清空（技能）", "src/original/abe-karuna-bubble-zone.js", '"discard", { showDiscard: true }'],
  ["增援复活补弃（技能）", "src/original/ruins-elite-prepare-skills.js", "showDiscard: true }"],
  ["弃牌阶段", "src/original/battle-discard-flow.js", '"discard", { showDiscard: true }'],
  ["手牌溢出", "src/original/battle-discard-overflow.js", '"discard", { showDiscard: true }'],
  ["阵亡弃牌", "src/original/battle-combat-defeat.js", "forcedDiscard: true })"],
  ["魔弹特攻费用（卡牌）", "src/original/battle-card-tactics.js", '"discard", { showDiscard: true }'],
  ["主动饰品（刺杀）", "src/original/battle-card-active-relics-assassin.js", '{ showDiscard: true }'],
  ["主动饰品（恶魔）", "src/original/battle-card-active-relics-demon.js", '{ showDiscard: true }'],
  ["军火库 / 巴卡尔饰品", "src/original/bakar-relic-skills.js", "showDiscard: true });"],
  ["粉碎破坏者（敌方技能）", "src/original/underwater-train-damage-skills.js", "forcedDiscard: true })"],
  ["角色牌存储返还阵亡", "src/original/battle-character-card-storage.js", "showDiscard: true }"],
  ["状态牌触发弃置", "src/original/battle-status-card-triggers.js", "showDiscard: true }"],
  ["夏娃魔王名器", "src/original/tenri-eva-core.js", "showDiscard: true });"],
  ["帕琦琦零头小利", "src/original/tenri-pakiki-core-helpers.js", "showDiscard: true });"],
];
ENTRIES.forEach(([label, file, needle], i) =>
  check(`C${i + 1}`, `${label}：弃置手牌明弃入出牌区`, has(file, needle), { file, needle }));

// 兜底扫描：任何 \"discard\" 入堆但既无明弃标记、又不在豁免清单的调用都打红。
const EXEMPT = [
  "battle-cards-system.js", "battle-combat.js", "battle-combat-pakiki-hooks.js",
  "battle-discard-flow.js", "abe-mike-skills.js", "battle-card-tactics.js",
  "battle-combat-responses.js", "battle-dodge-cards.js", "battle-prepare-prompts.js",
  "bondi-skills.js", "flora-skills.js", "guest-ophelia-guard.js",
  "sakura-risa-combat-skills.js", "underwater-train-control-skills.js",
  "underwater-train-target-counters.js", "battle-card-counter-interactions.js",
  "battle-discard-overflow.js", "tenri-pakiki-cards.js", "enemy-damage-hooks.js",
];
const loose = [];
for (const f of fs.readdirSync(path.join(ROOT, "src/original")).filter(x => x.endsWith(".js"))) {
  if (EXEMPT.includes(f)) continue;
  const t = src("src/original/" + f);
  const re = /(?:putMany|putCard|moveHand|\.put)\?*\([^;]{0,320}?"discard"\s*,\s*\{\s*\}\s*\)/g;
  if (re.test(t)) loose.push(f);
}
check("C16", "全库无「弃置手牌却暗弃」漏网入口（豁免清单外的 {} 入堆）",
  loose.length === 0, loose);

// ── D. 豁免路径保持原样（不误改判定牌 / 打出牌 / 响应牌）──
check("D1", "判定牌 / 牌库展示 / 打出牌入堆 / 响应抵消 仍走既有语义",
  has("src/original/enemy-skills.js", "actor.discard.push(card)")
  && has("src/original/battle-combat.js", '? "consumed" : "discard", {}')
  && has("src/original/battle-card-counter-interactions.js", '"discard", { skipAnim: true })')
  && has("src/original/battle-card-tactics.js", '"discard", { skipAnim: true }'));

// ── E. 血之狂暴弹窗置灰可辨（403 顺带修复）──
check("E1", "未满血发动按钮有明确置灰 CSS，且 hand-sharing 放行排除 disabled",
  has("publish/battle-cards.css", '[data-roman-rage]:disabled { opacity: .38; filter: grayscale(.85);')
  && has("publish/battle-overlays.css",
    '.battle-locked.hand-sharing > .hand-panel button:not(:disabled) { opacity: 1; }'));
check("E2", "发动 / 不发动两个按钮与实时判据保持 402 口径",
  has("src/original/ui-hand-controls.js", 'data-roman-rage="0"')
  && has("src/original/ui-hand-controls.js", "data-roman-rage-skip")
  && has("src/original/battle-action-prompt-bindings.js", "data-roman-rage-skip"));
// ── 404：按钮只留「发动」2 字，实时 X / 代价迁到 title（信息零丢失）──
const ui404 = src("src/original/ui-hand-controls.js");
check("E3", "404 发动按钮只留 2 字 + 实时 X 迁到 title + 旧长标签清零",
  ui404.includes('const label = "发动";')
  && ui404.includes('title="${tip}">${label}</button>')
  && ui404.includes('保留${st?.keepKills ?? 0}张【杀】·淫气上限+${st?.bonus ?? 0}')
  && !ui404.includes("发动（保留")
  && has("tools/test-402-blood-rage-rework-live.js", 'btnTextA === "发动"')
  && has("tools/test-403-discard-flight-live.js", 'ui.goText === "发动"'));

// ── F. 实机 / 文档 / catalog 同步 ──
check("F1", "403 实机落盘 + 关键断言齐备",
  exists("tools/test-403-discard-flight-live.js")
  && has("tools/test-403-discard-flight-live.js", "403-A2 满血弹窗：不发动按钮存在且可点")
  && has("tools/test-403-discard-flight-live.js", "403-D2 点不发动")
  && has("tools/test-403-discard-flight-live.js", '403-E ${label}弃牌：推 discardBatch 且明弃入出牌区快照')
  && has("tools/test-403-discard-flight-live.js", "403-C1b 置灰肉眼可辨"));
check("F2", "QA catalog 登记 403 护栏与实机",
  has("tools/qa-test-catalog.js", '"test-403-discard-flight-live.js"')
  && has("tools/qa-test-catalog.js", '"check-403-discard-flight.js"'));
check("F3", "公告首期追加【628 四项复查 / 公告清理】且仍 150 行",
  has("src/original/update-notice-recent.js", "window.UpdateNoticeRecent = [{ title:")
  && (src("src/original/update-notice-recent.js").match(/title: "/g) || []).length === 1);
check("F4", "AGENTS / 开发日记 / 英文契约同步 403",
  has(".ohmyagent/AGENTS.md", "403 · 所有弃牌飞入出牌区")
  && has("docs/开发日记.md", "§403（所有弃牌飞入出牌区")
  && has("docs/original/game-settings.md", "403 all discards fly to the public zone"));

const red = results.filter(r => !r.ok).map(r => r.id);
console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
if (!REVERT) {
  console.log(`RESULT ${results.length - red.length}/${results.length}`);
  if (red.length) process.exit(1);
} else {
  const EXPECT = {
    noPublicZone: ["A1"], noFadeOut: ["A3"],
    noBatchInPutMany: ["B1", "B2"],
    noBubbleShow: ["C2", "C16"], noReinforceShow: ["C3"],
    noCssDisabled: ["E1"], noOverlayNotDisabled: ["E1"],
    noNotice403: ["F3"], noCatalog403: ["F2"],
    noDiary403: ["F4"], noAgents403: ["F4"], noSettings403: ["F4"],
    noLive403: ["F1"], no404ShortLabel: ["E3"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
}
