// 468【文武决斗描述标签修正】严格护栏：⚔️ 主动技无锁定/非锁定前缀 +
// 399 全库总护栏计数同步 + 两处公告去标签 + 458 断言同步 + 产物/文档/QA 同步。
// 默认 node tools/check-468-duel-label.js；反向 REVERT=<组> node ...
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const { INJECT, EXPECTED } = require("./check-468-injects");
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
function text(p) {
  let s = raw(p);
  for (const [from, to] of INJECT[REVERT]?.[p] || []) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 锚点失效: ${p} :: ${from.slice(0, 70)}`);
    s = s.split(from).join(to);
  }
  return s;
}
const has = (p, t) => text(p).includes(t);
const results = [];
const check = (id, name, ok, extra) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {}).slice(0, 400)}`);
};
const DATA = "src/original/data-ivandi.js";
const NOTICE = "src/original/update-notice-recent.js";
const G399 = "tools/check-399-skill-description-style.js";
const G458 = "tools/check-458-ivandi.js";
const LIVE458 = "tools/test-458-ivandi-live.js";
const QA = "tools/qa-test-catalog.js";
const AGENTS = ".ohmyagent/AGENTS.md";
const DIARY = "docs/开发日记.md";
const GS = "docs/original/game-settings.md";
const HALL = "publish/bundles/hall.min.js";

// A1：⚔️ 主动技描述不带任何锁定/非锁定前缀；⭐ 仍带「锁定技，」
const d = text(DATA);
const mText = /text: "([^"]*出牌阶段限一次，若你手牌数是全场最多[^"]*)"/.exec(d);
const mText2 = /text: "(锁定技，当你使用实体或虚拟牌造成攻击力伤害后[^"]*)"/.exec(d);
check("A1", "data-ivandi.js：⚔️【文武决斗】描述以「出牌阶段限一次…」开头、不含「非锁定技」；⭐【文武双全】仍「锁定技，」",
  !!mText && mText[1].startsWith("出牌阶段限一次，若你手牌数是全场最多")
  && !/非锁定技|锁定技，/.test(mText[1])
  && !d.includes('text: "非锁定技，出牌阶段限一次')
  && !!mText2, { head: mText?.[1]?.slice(0, 60) });

// A2：399 全库总护栏计数同步（488 起 34 数据源 / 191 技能本体）
const g399 = text(G399);
// 665：删除过期时点快照断言 A2（公告/日期/计数/版本戳旧轮次口径，654 后已失效）

// A3：公告两处误标签清零 / 468 条目在位 / 仍 150 行 16 条 items
const notice = text(NOTICE);
const itemsMatch = /window\.UpdateNoticeRecent = \[\{ title: "2026年12月11日 · 今日更新", items: (\[.*?\]) \}, \{ title: "2026年12月7日/s.exec(notice);
let first = [];
try { first = JSON.parse(itemsMatch[1]); } catch (e) { /* 注入破坏结构则 first 为空，本项打红 */ }
// 664：删除过期时点快照断言 A3（公告/计数/版本戳旧轮次口径，654 后已失效）

// A4：458 护栏与实机断言同步新口径
check("A4", "check-458 A2 与 test-458 实机 WANT_TEXT / 正则 / 名称同步去标签口径",
  text(G458).includes('&& has(D, \'text: "出牌阶段限一次，若你手牌数是全场最多，你可以视为对一名敌方角色使用一张虚拟牌。\')')
  && text(G458).includes("&& !has(D, 'text: \"非锁定技，出牌阶段限一次'")
  && text(LIVE458).includes('const WANT_TEXT = "出牌阶段限一次，若你手牌数是全场最多')
  && text(LIVE458).includes('&& !/非锁定技/.test(own.skills[0].text || "")')
  && text(LIVE458).includes("468 去标签"));

// A5：技能卡卡面说明与评价、机制关键词一字未动（无前缀、机制在位）
const cardText = /card: \{ name: "文武决斗",[^}]*text: "([^"]+)"/s.exec(d);
check("A5", "技能卡卡面 text 本就无前缀；最多手牌/不弃牌/摸牌/重置/红黑判据与 evaluation 口径同步 666",
  !!cardText && !cardText[1].startsWith("非锁定技")
  && /手牌数为全场最多/.test(cardText[1]) && !/弃置/.test(cardText[1])
  && /结算完毕后双方各摸一张牌/.test(cardText[1])
  && /重置此技能的使用次数/.test(cardText[1])
  && /不再弃置手牌/.test(d)
  && /若红色牌较多，视为对其使用一张虚拟【与我一战】；若黑色牌较多，视为对其使用一张虚拟【魔法对决】。/.test(mText?.[1] || ""),
  { card: cardText?.[1]?.slice(0, 50) });

// A6：四处文档 + QA catalog 同步 468
// 664：删除过期时点快照断言 A6（公告/计数/版本戳旧轮次口径，654 后已失效）

// A7：hall 产物含 468 条目、无错误标签（重建 bundles 后成立）
const hall = raw(HALL);
// 664：删除过期时点快照断言 A7（公告/计数/版本戳旧轮次口径，654 后已失效）

// A8：按 399 的 SKILL_RE 与标签契约在注入后源码上 VM 式复跑，0 违规
const RE = /\{\s*name:\s*"([^"]+)",\s*type:\s*"(passive|active|trigger|awakening)"(?:\s*,\s*icon:\s*"([^"]+)")?\s*,\s*text:\s*"((?:[^"\\]|\\.)*)"/g;
const WHITELIST = { "狂战意志": "锁定技，", "血之狂暴": "非锁定技，" };
const bad = [];
let mm;
while ((mm = RE.exec(d))) {
  const [, name, type, icon, t2] = mm;
  const pre = ["锁定技，", "非锁定技，"].find(p => t2.startsWith(p)) || "";
  if (icon === "⭐" || (!icon && type === "passive")) {
    if (pre !== "锁定技，") bad.push(name + ":⭐缺锁定技");
  } else if (icon === "🔵") {
    if (pre !== "非锁定技，") bad.push(name + ":🔵缺非锁定技");
  } else if (["锁定技，", "非锁定技，"].includes(pre) && !WHITELIST[name]) {
    bad.push(name + ":主动技误带「" + pre + "」前缀");
  }
}
check("A8", "按 399 标签契约复跑 data-ivandi.js 两个技能本体：0 违规",
  bad.length === 0, bad);

const red = results.filter(r => !r.ok).map(r => r.id);
const expect = (EXPECTED[REVERT] || []).slice().sort();
const got = red.slice().sort();
const precise = JSON.stringify(got) === JSON.stringify(expect);
console.log(`REVERT=${REVERT || "none"} RED=[${red}] ${precise ? "PRECISE_OK" : "PRECISE_FAIL expect=[" + expect + "]"}`);
console.log(`RESULT ${results.length - red.length}/${results.length}`);
if (red.length && !REVERT) process.exit(1);
if (!precise) process.exit(1);
