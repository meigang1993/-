// 643 严格复查：上一轮 16 组克隆消重后有无 BUG / 副作用。
// 结论：产品运行时零 BUG（真实 publish 全 bundle 装配零 JS 错误、89 项语义等价矩阵全绿），
// 但消重漏同步 QA 夹具装配，暴露 1 处 core 门禁崩溃 + 26 个逻辑用例 TypeError +
// 394 护栏 3 项静态契约与 2 个 REVERT 注入失效；均已修复并固化为本护栏。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const REVERT = process.env.REVERT || "";
const INJECTS = require("./check-643-injects.js");
const f = {
  helpers: read(S + "battle-common-helpers.js"), hooks: read(S + "battle-play-phase-hooks.js"),
  ledger: read(S + "ledger-hash.js"), registry: read(S + "tenri-content-registry.js"),
  view: read(S + "unlock-event-view.js"), bundles: read("tools/publish-bundles.json"),
  shared: read("tools/publish-bundle-shared.js"), preload: read("tools/dedup-shared-preload.js"),
  bootstrap: read("tools/dedup-shared-bootstrap.js"), runner: read("tools/run-qa.js"),
  coverage: read("tools/skill-coverage-fixtures.js"), split: read("tools/split-source-view.js"),
  relations: read("tools/relation-validation-helpers.js"), validateRel: read("tools/validate-relations.js"),
  guard394: read("tools/check-394-ghoul-swarm-share.js"), fixtures: read("tools/pursue-kill-fixtures.js"),
  catalog: read("tools/qa-test-catalog.js"), audit475: read("tools/check-475-memory-test-audit.js"),
  recent: read(S + "update-notice-recent.js"), agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"), english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
if (REVERT) { if (!INJECTS.injects[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS.injects[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const buildVersionMatches = ({ html, pkg }) => {
  const build = Number((html.match(/game-build" content="\d{8}-(\d+)"/) || [])[1]);
  const ver = Number((pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1]);
  return Number.isSafeInteger(build) && build > 0 && build === ver;
};

// ---- A 装配与夹具统一引导（消重副作用的核心修复点） ----
const manifest = JSON.parse(f.bundles);
const MODS = ["battle-common-helpers.js", "battle-play-phase-hooks.js", "ledger-hash.js",
  "tenri-content-registry.js", "unlock-event-view.js"];
const CONSUMERS = [...(f.shared.match(/"([\w-]+\.js)"/g) || [])];
check("A1 5 个共享模块各在正确 bundle 且 idx=0，双包 helper 自给自足",
  MODS.every(m => Object.values(manifest).some(a => Array.isArray(a) && a[0] === m))
  && manifest["battle-rules"][0] === "battle-common-helpers.js"
  && manifest["battle-skills"][0] === "battle-common-helpers.js"
  && has(f.shared, 'file: "battle-common-helpers.js"')
  && has(f.shared, 'file: "unlock-event-view.js"'));
check("A2 runner 预加载 + 3 个公共夹具钩子 + validate-relations 清单补齐",
  has(f.runner, '"--require", PRELOAD') && has(f.preload, 'require("./dedup-shared-bootstrap").install()')
  && has(f.bootstrap, 'Object.freeze([') && has(f.coverage, 'require("./dedup-shared-bootstrap").install()')
  && has(f.split, 'if (global.window) install(global.window)')
  && has(f.relations, 'if (!context.LedgerHash) install(context)')
  && has(f.validateRel, '"ledger-hash.js"'));
check("A3 394 静态契约与 REVERT 注入改到共享 helper 口径（不假绿）",
  has(f.guard394, 'helpers: read("battle-common-helpers.js")')
  && has(f.guard394, 'files.helpers = files.helpers.replace(')
  && has(f.guard394, '&& /scheduleShare\\?\\.\\(state\\)/.test(h) && !/activateShare/.test(h)')
  && has(f.guard394, '/,scheduleDeferredShares\\([a-z],[a-z]\\)/g')
  && has(f.fixtures, '"battle-card-playability-cost.js"')
  && has(f.fixtures, '"battle-response-rule.js"'));

// ---- B 语义等价 VM 矩阵：原实现 vs 共享实现 ----
function ctx() {
  const c = { console, window: null }; c.window = c;
  c.BattleLog = { add: (s, t) => (s.log ||= []).push(t) };
  c.BattleCards = { put: (b, u, card, pile, o) => (b.puts ||= []).push([u?.name, card?.name, pile, !!o?.forcedDiscard]) };
  c.GameRandom = { sample: a => a[0] };
  c.CardUtils = { isKillCard: c => c?.type === "slash" || /杀/.test(c?.name || "") };
  c.RelicSystem = { hasEquipped: (s, u, r) => (u?.relics || []).includes(r) };
  c.BattleSystem = { pushFloat: (b, u, k, v) => (b.floats ||= []).push([u, k, v]), draw: () => {} };
  c.BattleStats = { heal: (b, u, v) => (b.heals ||= []).push([u?.name, v]) };
  c.EnemySkills = { clearHolyScar: s => (s.hooks ||= []).push("clear"), onHeal: s => (s.hooks ||= []).push("onHeal") };
  c.ElranaAceNanaliSkills = { afterHeal: (s, u, a) => (s.hooks ||= []).push("ace:" + JSON.stringify(a)) };
  c.HitwellSkills = { afterHeal: (s, u, v, o) => (s.hooks ||= []).push("hitwell:" + v + ":" + typeof o.pushFloat) };
  c.BertisGerlotSkills = { refreshArrogance: s => (s.hooks ||= []).push("bertis") };
  c.MieryulaTimeStop = { isSkillDisabled: u => !!u?._stopped };
  c.HoshinoKaiichiShareQueue = () => ({ scheduleShare: s => (s.hooks ||= []).push("share") });
  c.AdvDialogue = { cast: (s, ids) => ids, render: o => o };
  vm.createContext(c); return c;
}
const C = ctx();
// VM 装配必须读注入后的 f.* 视图，否则 REVERT 改内存而 VM 读磁盘 → 反向验证假绿。
const MOD_SRC = { "battle-common-helpers.js": f.helpers, "battle-play-phase-hooks.js": f.hooks,
  "ledger-hash.js": f.ledger, "tenri-content-registry.js": f.registry, "unlock-event-view.js": f.view };
MODS.forEach(m => vm.runInContext(MOD_SRC[m], C));
const H = C.BattleCommonHelpers, L = C.LedgerHash, V = C.UnlockEventView, R = C.TenriContentRegistry;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let vmPass = 0, vmFail = [];
const t = (n, ok) => { if (ok) vmPass += 1; else vmFail.push(n); };
// 原实现逐字复刻（消重前）
vm.runInContext(`window.OLD=(()=>{
const visible=u=>(u?.hand||[]).filter(c=>!c._pendingDraw);
function discardRandom(state,unit){const cards=visible(unit);if(!cards.length)return null;const card=window.GameRandom.sample(cards,state);unit.hand.splice(unit.hand.indexOf(card),1);window.BattleCards?.put(state.battle,unit,card,"discard",{forcedDiscard:true});return card;}
function takeUsedCard(actor,card){if(card.virtual||card._skipHandMove||card.void||card.copiedByEdis||card.temporary)return null;const entity=card._entitySourceCard||card;const zone=actor.pileStats||actor;for(const pile of ["discard","consumed"]){const index=zone?.[pile]?.indexOf(entity)??-1;if(index>=0)return zone[pile].splice(index,1)[0];}return null;}
function discardOne(state,actor,target){const index=target.hand.findIndex(card=>!card._pendingDraw);if(index<0)return;const discarded=target.hand.splice(index,1)[0];window.BattleCards?.put(state.battle,target,discarded,"discard",{forcedDiscard:true});window.BattleLog.add(state,\`\${actor.name} 的刺杀弃置\${target.name}一张\${discarded.name}。\`);}
function pool(state,type){const byName=new Map();const codex=window.GameData?.cardCodex||[];const sources=codex.length?codex:[...(state?.deck||[]),...(state?.explore?.earned?.cards||[])];sources.filter(c=>c.type===type&&!c._skill&&!c.virtual&&!c.temporary).forEach(c=>{if(!byName.has(c.name))byName.set(c.name,c);});return [...byName.values()].sort((a,b)=>a.name.localeCompare(b.name,"zh-Hans-CN"));}
const visibleHand=u=>(u?.hand||[]).filter(c=>c&&!c._pendingDraw),intentMax=u=>Math.min(99,Math.max(1,(u?.stats?.bloodlust||1)+(u?.intentMaxBonus||0))),isRoman=u=>!!u&&u.ref==="roman"&&u.hp>0;
function scheduleDeferredShares(state,battle){if(!battle?.kaiichiShareQueue?.length)return;const deps={alive:u=>!!u&&u.hp>0,allUnits:f=>(f?.allies||[]).concat(f?.enemies||[])};window.HoshinoKaiichiShareQueue?.(deps)?.scheduleShare?.(state);}
function hash(text,seed){let v=seed>>>0;for(let i=0;i<text.length;i+=1){v^=text.charCodeAt(i);v=Math.imul(v,16777619);}return (v>>>0).toString(36);}
function legacyKey(id){const s=String(id||"");return \`\${hash(s,2166136261)}.\${hash(s,3339675911)}\`;}
const isLegacyKey=k=>typeof k==="string"&&/^[0-9a-z]{1,7}\\.[0-9a-z]{1,7}$/.test(k);
function eventView(key,state,title,ids,lines,note,button,action){return window.AdvDialogue.render({key,title,cast:window.AdvDialogue.cast(state,ids),lines,note,buttonAttribute:\`data-\${action}\`,buttonText:button});}
return {discardRandom,takeUsedCard,discardOne,pool,visibleHand,intentMax,isRoman,scheduleDeferredShares,hash,legacyKey,isLegacyKey,eventView};})();`, C);
const O = C.OLD;
for (const hand of [[], [{ name: "杀" }], [{ name: "闪", _pendingDraw: true }, { name: "杀2" }]]) {
  const s1 = { battle: {} }, s2 = { battle: {} }, u1 = { name: "U", hand: JSON.parse(JSON.stringify(hand)) }, u2 = { name: "U", hand: JSON.parse(JSON.stringify(hand)) };
  t("discardRandom", eq(O.discardRandom(s1, u1), H.discardRandom(s2, u2)) && eq(s1, s2) && eq(u1.hand, u2.hand));
  const d1 = { battle: {} }, d2 = { battle: {} }, t1 = { name: "T", hand: JSON.parse(JSON.stringify(hand)) }, t2 = { name: "T", hand: JSON.parse(JSON.stringify(hand)) };
  O.discardOne(d1, { name: "A" }, t1); H.discardOne(d2, { name: "A" }, t2);
  t("discardOne", eq(d1, d2) && eq(t1.hand, t2.hand));
}
for (const card of [{ name: "X" }, { name: "X", virtual: true }, { name: "X", _entitySourceCard: { name: "E" } }]) {
  const mk = () => ({ actor: { discard: [{ name: "E" }, { name: "X" }], consumed: [] } });
  const a = mk(), b = mk(); t("takeUsedCard", eq(O.takeUsedCard(a.actor, card), H.takeUsedCard(b.actor, card)) && eq(a, b));
}
C.GameData = { cardCodex: [{ name: "甲", type: "slash" }, { name: "乙", type: "tactic" }, { name: "丙", type: "slash", virtual: true }] };
for (const type of ["slash", "tactic"]) t("pool", eq(O.pool({}, type), H.uniqueCardPool({}, type)));
C.GameData = { cardCodex: [] };
t("pool-fallback", eq(O.pool({ deck: [{ name: "丁", type: "slash" }] }, "slash"), H.uniqueCardPool({ deck: [{ name: "丁", type: "slash" }] }, "slash")));
for (const u of [undefined, {}, { ref: "roman", hp: 0 }, { ref: "roman", hp: 5, stats: { bloodlust: 3 }, intentMaxBonus: 2 }])
  t("roman", eq(H.visibleHand(u), O.visibleHand(u)) && H.intentMax(u) === O.intentMax(u) && H.isRoman(u) === O.isRoman(u));
for (const q of [undefined, [], ["x"]]) { const s1 = { hooks: [] }, s2 = { hooks: [] };
  O.scheduleDeferredShares(s1, { kaiichiShareQueue: q }); H.scheduleDeferredShares(s2, { kaiichiShareQueue: q }); t("schedule", eq(s1, s2)); }
for (const s of ["", "abc", "bounty:123", "中文"]) t("ledger", L.hash(s, 2166136261) === O.hash(s, 2166136261) && L.legacyKey(s) === O.legacyKey(s));
for (const k of ["a.b", "1234567.7654321", "A.b", null]) t("legacyKey", L.isLegacyKey(k) === O.isLegacyKey(k));
t("eventView", eq(V.eventView("k", {}, "T", ["a"], ["L"], "N", "B", "act"), O.eventView("k", {}, "T", ["a"], ["L"], "N", "B", "act")));
const J = H.jamin;
t("jamin", J.MAX_CHARGE === 4 && J.isJamin({ ai: "tenri_jamin" }) && J.stopped({ _stopped: true })
  && J.stat({ stats: { attack: 5 }, tempAttack: 7 }, "attack") === 12 && J.topHp([{ hp: 1 }, { hp: 9 }]).hp === 9);
check("B1 语义等价 VM 矩阵：消重前后逐函数零行为漂移", vmPass >= 25 && vmFail.length === 0, { vmPass, vmFail });

// ---- C 挂点与门禁 ----
check("C1 关键挂点文本保留（不因薄封装漂移）",
  ["NoaCharmSkills?.enterPlayPhase", "RomanSkills?.playPhaseStart", "DemonCastleBestaSkills?.playPhaseStart"]
    .every(x => has(read(S + "battle-share-flow.js"), x) || has(read(S + "battle-turn-input.js"), x))
  && has(f.hooks, "window.SakuraRisaSkills?.playPhaseStart?.(state, unit);")
  && has(f.helpers, "window.HoshinoKaiichiShareQueue?.(deps)?.scheduleShare?.(state);")
  && !has(f.helpers, "activateShare"));
// 663 旧时点删除：643/644/645 公告标题与 475 计数 955 都是过期时点快照
// （654 已清空公告正文），改公告结构与计数/版本戳的轮次无关动态同源口径。
check("C2 公告 1 期 1 条 / 三处记忆 / catalog / 475 计数与 catalog 同源 / 版本戳互校（轮次无关）",
  has(f.recent, "window.UpdateNoticeRecent = [{ title:")
  && (f.recent.match(/title:/g) || []).length === 1
  && has(f.agents, "643 克隆消重副作用")
  && has(f.diary, "## §643") && has(f.english, "643 dedup side-effects")
  && has(f.catalog, '"check-643-dedup-side-effects.js"')
  && (() => {
    const C = require("./qa-test-catalog.js");
    const m = f.audit475.match(/C\.tests\.length === (\d+)/);
    return m && Number(m[1]) === C.tests.length && Number(m[1]) >= 955;
  })()
  && buildVersionMatches(f));

console.log(`\n643 克隆消重副作用复查护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
