// 452 护栏：⭐【尸鬼术血刺】连击 / 全体攻击断续修复 + 全库实体牌判据回正。
// REVERT=<组名> 只改内存文本，对应断言必须精准打红（反向验证）。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const INJECT = {
  noRepeatExemption: { "src/original/card-utils.js": [[' || !!card._repeat);', ');']] },
  noActorDeadGuard: { "src/original/muzan-blood-thorn.js": [['    if (!actor || actor.uid === target.uid) return false;\n', '    if (!actor || actor.uid === target.uid || actor.hp <= 0) return false;\n']] },
  noActorDeadVar: { "src/original/muzan-blood-thorn.js": [['    const actorDead = actor.hp <= 0;', '    const actorDead = false;']] },
  noRedDeadLog: { "src/original/muzan-blood-thorn.js": [['      if (!actorDead) {', '      if (true) {']] },
  noEntityVirtualGate: { "src/original/muzan-blood-thorn.js": [['    if (!window.CardUtils?.isEntityOrVirtualCard?.(card)) return false;\n', '']] },
  noThornSafeDiscard: { "src/original/muzan-blood-thorn.js": [['cards.map(c.safeDiscard),', 'cards,']] },
  noThornSyncMagic: { "src/original/muzan-blood-thorn.js": [['        c.syncMagic(state, actor);\n', '']] },
  no452Spec: { "tools/qa-test-catalog.js": [['  "test-452-blood-thorn-chain-live.js",\n', '']] },
  no452Notice: { "src/original/update-notice-recent.js": [['【452 血刺连击/全体/全库来源复查】', '【452X】']] },
  no452Agents: { ".ohmyagent/AGENTS.md": [['452 血刺连击', '452X 血刺']] },
  no452Diary: { "docs/开发日记.md": [['## 2026-12-10 · §452（血刺连击', '## 2026-12-10 · 已移除（血刺连击']] },
  no452Contract: { "docs/original/game-settings.md": [['452 follow-up 7', '452X follow-up']] },
  no452LiveActorDead: { "tools/test-452-blood-thorn-chain-live.js": [['      res.actorDead = { judges: hits(), reds: redHits(), per, locked: b.locked };', '      res.actorDead = { judges: 3, reds: 3, per: [{ delta: 1 }], locked: false };']] },
};
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
function read(rel) {
  let s = raw(rel);
  const inject = INJECT[REVERT]?.[rel];
  if (inject) for (const [from, to] of inject) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 注入锚点失效: ${rel} :: ${from.slice(0, 70)}`);
    s = s.replace(from, to);
  }
  return s;
}
const has = (p, t) => read(p).includes(t);
let pass = 0, total = 0;
const red = [];
function check(id, name, ok) {
  total += 1;
  if (ok) pass += 1;
  else { red.push(id); console.log(`❌ ${id} ${name}`); }
}

// ── A. 全库实体牌判据：_repeat 与 isCounterableTactic 三例外对齐 ──
const cu = read("src/original/card-utils.js");
check("A1", "isEntityCard 三个 _skill 例外齐备（virtual / _entityConversion / _repeat）",
  /\(!card\._skill \|\| !!card\._entityConversion \|\| !!card\._repeat\)/.test(cu)
  && cu.includes("452：【克罗研究记录】"));
check("A2", "isEntityOrVirtualCard 仍由 isEntityCard || virtual 组成，未另起口径",
  /isEntityOrVirtualCard = card =>\s*\n?\s*!!card && \(!!card\.virtual \|\| isEntityCard\(card\)\)/.test(cu));
check("A3", "isCounterableTactic 三例外注释与 A1 逐字呼应（_repeat 是真实战术牌使用）",
  cu.includes("_repeat       —— 【克罗研究记录】的额外结算")
  && cu.includes("实质仍是一次真实的战术牌使用"));

// ── B. 血刺：伤害来源阵亡仍逐段判定，只跳过红判反打 ──
const thorn = read("src/original/muzan-blood-thorn.js");
check("B1", "afterDamage 不再因 actor.hp<=0 整体 return（连击不丢段）",
  thorn.includes("if (!actor || actor.uid === target.uid) return false;")
  && !/actor\.uid === target\.uid \|\| actor\.hp <= 0/.test(thorn)
  && thorn.includes("const actorDead = actor.hp <= 0;"));
check("B2", "红判分支按 actorDead 条件化：存活才反打、阵亡写「反打无效」不虚报",
  thorn.includes("if (!actorDead) {")
  && thorn.includes("已阵亡，反打无效")
  && /红判：\$\{target\.name\} 对\$\{actor\.name\}造成\$\{amount\}点伤害/.test(thorn));
check("B3", "黑判分支不依赖 actor 存活（来源手牌/自摸照常结算）",
  thorn.includes("const cards = c.visibleHand(actor).slice(0, 2);")
  && thorn.includes("api.draw?.(target, 2, state.battle)"));

// ── C. 血刺既有判据与 402 收尾纪律保持 ──
check("C1", "仍走 CardUtils.isEntityOrVirtualCard（技能载荷 / DOT 不触发）",
  thorn.includes("if (!window.CardUtils?.isEntityOrVirtualCard?.(card)) return false;"));
check("C2", "黑判弃牌仍先 safeDiscard 再入堆，并 syncMagic",
  thorn.includes("cards.map(c.safeDiscard)")
  && thorn.includes("c.syncMagic(state, actor)"));
check("C3", "护甲全额吸收 / 时停 / 防自激 / 判定牌回收四项保持",
  thorn.includes("hpLoss > 0 || blockLoss > 0")
  && thorn.includes("c.stopped(target)")
  && thorn.includes('type: "skill"')
  && /drawJudge\(\s*state, target, "尸鬼术血刺"/.test(thorn));

// ── D. 专项实机与 QA 登记 ──
const live = read("tools/test-452-blood-thorn-chain-live.js");
check("D1", "452 专项实机 + QA catalog 登记",
  has("tools/qa-test-catalog.js", "test-452-blood-thorn-chain-live.js")
  && fs.existsSync(path.join(ROOT, "tools/test-452-blood-thorn-chain-live.js"))
  && live.includes("全库「连击 / 全体 / 多段」来源清单"));
check("D2", "实机覆盖 14 组断言：连击/AOE/挂起/actorDead/弃牌堆/牌堆耗尽/时停/护甲/22 项来源",
  ["comboRed", "comboBlack", "aoeDirect", "aoeUseCard", "realPrompt", "lockedInject",
    "actorDead", "safeDiscard", "judgeExhaust", "stopped", "blockAbsorb", "sources"]
    .every(k => live.includes(k)) && (live.match(/res\.sources\.push/g) || []).length === 1);
check("D3", "实机 actorDead 断言用真实 hits() 计数，未被硬编码绕过",
  live.includes("res.actorDead = { judges: hits(), reds: redHits(), per, locked: b.locked }"));

// ── E. 文档同步 ──
check("E1", "公告【628 四项复查 / 公告清理】当期条目（仍 150 行）",
  has("src/original/update-notice-recent.js", "window.UpdateNoticeRecent = [{ title:")
  && (read("src/original/update-notice-recent.js").match(/title: "/g) || []).length === 1);
check("E2", "AGENTS 追加 452 两条纪律",
  has(".ohmyagent/AGENTS.md", "452 血刺连击")
  && has(".ohmyagent/AGENTS.md", "_repeat"));
check("E3", "开发日记 §452 完整标题",
  has("docs/开发日记.md", "## 2026-12-10 · §452（血刺连击"));
check("E4", "英文契约 follow-up 7",
  has("docs/original/game-settings.md", "452 follow-up 7"));

setImmediate(() => {
  console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
  console.log(`RESULT ${pass}/${total}`);
  if (!REVERT) { if (red.length) process.exit(1); return; }
  const EXPECT = {
    noRepeatExemption: ["A1"], noActorDeadGuard: ["B1"], noActorDeadVar: ["B1"],
    noRedDeadLog: ["B2"], noEntityVirtualGate: ["C1"],
    noThornSafeDiscard: ["C2"], noThornSyncMagic: ["C2"],
    no452Spec: ["D1"], no452Notice: ["E1"], no452Agents: ["E2"],
    no452Diary: ["E3"], no452Contract: ["E4"],
    no452LiveActorDead: ["D3"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
});
