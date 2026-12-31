// 396 萌虎跑跑「只交给你任意一张牌」· 静态护栏 + REVERT 反向验证
// 605 同步：萌虎跑跑按半魅魔血同款「一次攻击交一张」逐段触发，判据挂本次结算牌面
// card._gerdaRunPaid（603 的出牌根牌 _entitySourceCard 修复属误判，已撤销）；
// 496 起跨阵营归属守卫为 !stolenFromUid && !originSide；静态/压缩产物/REVERT 全部对齐当前口径。
// 用法：node tools/check-396-gerda-run-any-card.js
//   REVERT=noVisibleHand|noTransfer|noOwner|noHooks|noAnim|noPaid|noBundle|
//          noNotice|noCatalog|noAgents|noDiary|noSettings|noTests|noDiscipline
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const files = {
  gerda: read("src/original/gerda-skills.js"),
  chars: read("src/original/data-new-characters.js"),
  notice: read("src/original/update-notice-recent.js"),
  settings: read("docs/original/game-settings.md"),
  doc03: read("docs/03-角色与角色技能.txt"),
  rebuild: read("docs/deepseek-rebuild/02-characters.md"),
  bundle: read("publish/bundles/battle-rules.min.js"),
  hall: read("publish/bundles/hall.min.js"),
  catalog: read("tools/qa-test-catalog.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  runtimeTests: read("tools/battle-runtime-card-tests.js"),
};
const revert = {
  noVisibleHand: () => {
    files.gerda = files.gerda.replace(
      "const visibleHand = unit => (unit?.hand || []).filter(card => !card._pendingDraw);",
      'const visibleHand = unit => (unit?.hand || []).filter(card => card.type === "response" && !card._pendingDraw);');
    files.bundle = files.bundle.replace("filter(e=>!e._pendingDraw))[0]", 'filter(e=>"response"===e.type&&!e._pendingDraw))[0]');
  },
  noTransfer: () => {
    files.gerda = files.gerda.replace("    target.hand.push(given);\n", "");
    files.bundle = files.bundle.replace("t.hand.push(r),", "");
  },
  noOwner: () => {
    files.gerda = files.gerda.replace("    if (!given.stolenFromUid && !given.originSide) given.stolenFromUid = actor.uid;\n", "");
    files.bundle = files.bundle.replace("r.stolenFromUid||r.originSide||(r.stolenFromUid=a.uid),", "");
  },
  noHooks: () => {
    files.gerda = files.gerda.replace("    window.BattleCards?.syncStatusCards?.(target);\n", "");
    files.bundle = files.bundle.replace("window.BattleCards?.syncStatusCards?.(t),", "");
  },
  noAnim: () => {
    files.gerda = files.gerda.replace('      type: "stealCard", fromUid: actor.uid, fromSide: actor.side,\n', "");
    files.bundle = files.bundle.replace('type:"stealCard",', 'type:"giveCards",');
  },
  noPaid: () => {
    files.gerda = files.gerda.replace("    const paid = card._gerdaRunPaid ||= {};\n    if (Object.hasOwn(paid, target.uid)) return paid[target.uid];\n", "");
    files.bundle = files.bundle.replace("const n=i._gerdaRunPaid||={};if(Object.hasOwn(n,t.uid))return n[t.uid];", "");
  },
  noBundle: () => {
    files.bundle = files.bundle.replace("没有可交给", "没有可额外弃置的响应牌");
  },
  noNotice: () => { files.notice = files.notice.replace("【新角色·埃米尔】", "【已撤销】"); },
  noCatalog: () => {
    files.catalog = files.catalog
      .replace('  "check-396-gerda-run-any-card.js",\n', "")
      .replace('  "test-396-gerda-run-live.js",\n', "");
  },
  noAgents: () => { files.agents = files.agents.replace("- **396 萌虎跑跑口径", "- **已撤销"); },
  noDiary: () => { files.diary = files.diary.split("## 2026-12-06 · §396").join("## 已撤销"); },
  noSettings: () => { files.settings = files.settings.replace("(396 revision)", "(revoked)"); },
  noTests: () => {
    files.runtimeTests = files.runtimeTests.replace(
      "Gerda Run must accept a kill after giving any one hand card",
      "Gerda Run payment must appear in the public trail");
  },
  noDiscipline: () => {
    files.agents = files.agents.replace("**推送时不要出包**", "**已撤销**");
    files.diary = files.diary.replace("记账完成后才推送", "已撤销");
  },
};
if (REVERT) {
  if (!revert[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  revert[REVERT]();
}

let pass = 0, total = 0;
const T = (name, ok) => {
  total += 1; if (ok) pass += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}`);
};
const g = files.gerda, b = files.bundle;

// ---------- 源码：任意手牌 / 交牌 / 跨阵营链路 ----------
T("A01 可见手牌判据不再限定响应牌",
  g.includes("const visibleHand = unit => (unit?.hand || []).filter(card => !card._pendingDraw);")
  && !g.includes("visibleResponses") && !g.includes('card.type === "response"'));
T("A02 取第一张可见手牌交给格尔达",
  g.includes("const given = visibleHand(actor)[0];") && g.includes("target.hand.push(given);"));
T("A03 不再走弃置堆 / 公共出牌区",
  !g.includes('BattleCards?.put') && !g.includes('"discard"') && !g.includes("showDiscard"));
T("A04 标明原主，跨阵营牌弃置回原主牌堆",
  g.includes("if (!given.stolenFromUid && !given.originSide) given.stolenFromUid = actor.uid;") && g.includes("given.stolenFromUid"));
T("A05 待摸牌标记 + 获得手牌钩子 + 状态牌同步 + 失去手牌钩子",
  g.includes("if (battle?.animQueue) given._pendingDraw = true;")
  && g.includes("window.NoaCharmSkills?.onHandGained?.(state, target, actor, [given]);")
  && g.includes("window.BattleCards?.syncStatusCards?.(target);")
  && g.includes("window.BattleCards?.afterHandLost?.(battle, actor);"));
T("A06 一条 stealCard 跨阵营移牌动画，字段齐备",
  g.includes('type: "stealCard", fromUid: actor.uid, fromSide: actor.side,')
  && g.includes("toUid: target.uid, toSide: target.side, count: 1, cards: [given],"));
T("A07 一个牌面实例对同一格尔达最多付一次（605：逐段口径，群体杀每段新牌面各自判一次）",
  !g.includes("const root = card?._entitySourceCard || card;")
  && g.includes("const paid = card._gerdaRunPaid ||= {};")
  && g.includes("if (Object.hasOwn(paid, target.uid)) return paid[target.uid];"));
T("A08 来源无可见手牌 → 杀无效，日志改新口径",
  g.includes("没有可交给${target.name}的手牌") && g.includes("return false;")
  && !g.includes("没有可额外弃置的响应牌"));
T("A09 交牌日志写明「交给格尔达一张…」",
  g.includes("交给${target.name}了一张${given.suit || \"\"}${given.name}"));
T("A10 判定条件仍为格尔达 / 萌虎跑跑 / 杀牌 / 非自伤",
  g.includes('target.ref !== "gerda"') && g.includes('hasSkill(target, "萌虎跑跑")')
  && g.includes("actor?.uid === target.uid") && g.includes("const isKill = card =>"));

// ---------- 压缩产物同源 ----------
T("A11 battle-rules 压缩产物含新交牌链（任意手牌 / 原主 / 移牌 / 钩子）",
  b.includes("filter(e=>!e._pendingDraw))[0]")
  && b.includes("const n=i._gerdaRunPaid||={};")
  && b.includes("r.stolenFromUid||r.originSide||(r.stolenFromUid=a.uid),")
  && b.includes("t.hand.push(r),")
  && b.includes('type:"stealCard"')
  && b.includes("window.BattleCards?.syncStatusCards?.(t),")
  && b.includes("window.BattleCards?.afterHandLost?.(l,a),"));
T("A12 压缩产物日志与计数同源，旧弃置响应牌文案 0 残留",
  b.includes("没有可交给") && b.includes("交给${t.name}了一张")
  && b.includes("_gerdaRunPaid")
  && !b.includes("没有可额外弃置的响应牌"));
// 665：删除过期时点快照断言 A13（公告旧内容口径，654 后已失效）

// ---------- 文档 / 目录 / 纪律 ----------
T("A14 角色数据表技能描述与评价改新口径",
  files.chars.includes("交给你任意1张手牌") && files.chars.includes("交给她任意1张手牌")
  && !files.chars.includes("额外弃置1张响应牌"));
T("A15 英文契约含 396 revision 与交牌链细节",
  files.settings.includes("(396 revision)")
  && files.settings.includes("give exactly one visible hand card of any type")
  && files.settings.includes("stolenFromUid"));
T("A16 docs/03 与 deepseek 重建稿同步改口径",
  files.doc03.includes("伤害来源需交给你任意1张手牌") && files.doc03.includes("396 修订")
  && files.rebuild.includes("交给她任意 1 张手牌"));
T("A17 公告 691 重写后单期单条 4 新角色条目（13 行、含【新角色·埃米尔】）",
  (files.notice.match(/title: "/g) || []).length === 1
  && (files.notice.match(/【新角色·/g) || []).length === 4
  && files.notice.includes("【新角色·埃米尔】")
  && files.notice.replace(/\n$/, "").split("\n").length === 13);
T("A18 QA 目录登记两个 396 脚本",
  files.catalog.includes('"check-396-gerda-run-any-card.js"')
  && files.catalog.includes('"test-396-gerda-run-live.js"'));
T("A19 运行时测试改新断言、旧弃置断言 0 残留",
  files.runtimeTests.includes("Gerda Run must accept a kill after giving any one hand card")
  && files.runtimeTests.includes("Gerda Run transfer must keep the original owner")
  && !files.runtimeTests.includes("Gerda Run payment must appear in the public trail"));
T("A20 AGENTS 含 396 纪律与两条长期推送口径",
  files.agents.includes("- **396 萌虎跑跑口径") && files.agents.includes("**推送时不要出包**")
  && files.agents.includes("**记账完成后才推送**"));
T("A21 开发日记含 §396 且标注本地待推、未出包",
  files.diary.includes("## 2026-12-06 · §396")
  && files.diary.includes("本地落地，待用户决定推送")
  && files.diary.includes("**未出包**"));

console.log(`CHECK ${pass}/${total}`);
if (pass !== total) process.exit(1);
