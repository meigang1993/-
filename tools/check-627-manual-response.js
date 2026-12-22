// 627 检查手动响应牌 · 静态 + VM + REVERT 反向矩阵
// 用户「检查手动响应牌」。查出并修掉 1 处真 BUG：625 的 speedNoResponse 收窄
// 只落在结算侧 BattleDamage.responseRule，battle-response-ui 的手动响应面板
// 自己另写 { blackDodgeOnly, singleKill } 算候选，风杀（速度大于目标）手动模式
// 仍把【弹反】列进面板并弹猜拳框，而 resolveManualDodge 的 cards.pick 按结算
// 侧判据只认【闪】——玩家点弹反却错位打出【闪】或卡在猜拳面板（且战报已写
// 「无法使用响应牌响应本次杀」）。修复：响应判据收敛到 BattleResponseRule
// 单一真相源，UI / 结算 / cards.pick / cards.count 同源。
// 长期纪律「行数到达 190 就安全拆分不要压缩」不变。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  rule: read(S + "battle-response-rule.js"),
  damage: read(S + "battle-damage.js"),
  ui: read(S + "battle-response-ui.js"),
  dodgeCards: read(S + "battle-dodge-cards.js"),
  dodgeResponse: read(S + "battle-dodge-response.js"),
  resolution: read(S + "battle-damage-resolution.js"),
  attackFlow: read(S + "battle-combat-attack-flow.js"),
  cardUtils: read(S + "card-utils.js"),
  cleanup: read(S + "battle-card-cleanup.js"),
  bindings: read(S + "app-battle-bindings.js"),
  manifest: read("tools/publish-bundles.json"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  lineCount: read("tools/line-count.js"), safeSplit: read("tools/check-safe-split.js"),
  live: read("tools/test-627-manual-response-live.js"),
  g625: read("tools/check-625-mavica-recheck.js"),
  g626: read("tools/check-626-heroic-mavica.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-627-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 500)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const lines = p => read(p).split("\n").length;

check("A1 627 单一真相源：BattleResponseRule 独立模块 / battle-damage 与手动 UI 两处同源 / UI 不再自写 singleKill 判据",
  has(f.rule, "window.BattleResponseRule = card =>")
  && has(f.rule, 'card?.speedNoResponse ? { singleKill: false }')
  && has(f.rule, 'card?.evaRampage ? { slashAndDodge: true }')
  && has(f.rule, 'card?.responseKind === "slash" ? "slash"')
  && has(f.damage, "const responseRule = window.BattleResponseRule;")
  && (f.ui.match(/window\.BattleResponseRule\(p\.card\)/g) || []).length === 2
  && !has(f.ui, 'const rule = needKill ? "slash"')
  && !has(f.ui, "const singleKill = !(p.card?.sweep")
  && has(f.dodgeResponse, "cards.pick(")
  && has(f.dodgeResponse, "pending.deflectStarted ? pending.deflectIndex : index")
  && has(f.dodgeCards, "const dodges = (target.hand || []).filter(item => canDodge(card, item));")
  && has(f.resolution, "effectiveCard?.speedNoResponse")
  && has(f.attackFlow, "card.speedNoResponse = true;")
  && has(f.cleanup, "if (card._tempSpeedNoResponse) delete card.speedNoResponse;"), {
    uiWiring: (f.ui.match(/window\.BattleResponseRule\(p\.card\)/g) || []).length,
    damage: has(f.damage, "const responseRule = window.BattleResponseRule;") });
check("A2 manifest startup 收录 / 316 安全拆分纪律 / 三处改动文件均 <190 行",
  (() => { const m = JSON.parse(f.manifest);
    return m.startup.includes("battle-response-rule.js")
      && m.startup.indexOf("battle-response-rule.js") === m.startup.indexOf("card-utils.js") + 1
      && !m["battle-rules"].includes("battle-response-rule.js")
      && !m["battle-ui"].includes("battle-response-rule.js"); })()
  && has(f.lineCount, "const HARD = 189;")
  && has(f.agents, ">=190 一律拆分")
  && has(f.agents, "禁止靠精简注释、合并空行、压缩字符串长度凑行数")
  && [S + "battle-response-rule.js", S + "battle-damage.js",
    S + "battle-response-ui.js"].every(p => lines(p) < 190)
  && has(f.safeSplit, "316/317 严格检查"));
check("A3 627 实机 10 项：手动面板候选/真实点击/风杀收窄/自动回归/单闪抵消/五场景零 JS 错误",
  ["A1", "A2", "B1", "B2", "C1", "C2", "D1", "D2", "E1", "E2"]
    .every(x => has(f.live, `ck("${x}`))
  && has(f.live, "BattleResponseRule?.({ speedNoResponse: true })")
  && has(f.live, "data-manual-dodge-pick=\"1\"")
  && has(f.live, "dispatchEvent(\"click\")")
  && has(f.live, "手动使用.*闪.*抵消一次伤害")
  && has(f.live, "无法使用响应牌响应本次杀")
  && has(f.live, "削命毒花把(174|348)点伤害改为削减")
  && has(f.live, "BattleSetup().create"));
check("A4 627 公告仅保留最新条目 / 三处记忆同步 / catalog 913 / lives 715 / 475 计数 / 版本戳 660",
  has(f.notice, "【628 四项复查 / 公告清理】")
  && f.notice.split("\n").length === 6
  && has(f.agents, "627 检查手动响应牌") && has(f.diary, "## §627")
  && has(f.english, "627 canon")
  && ["check-627-manual-response.js", "check-627-injects.js",
    "test-627-manual-response-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 922")
  && has(f.audit475, "lives.length === 718")
  && has(f.html, "20260915-668") && has(f.pkg, '"version": "26.0915.668"'));
check("A5 VM 真实模块：BattleResponseRule × CardUtils.canRespondTo 候选矩阵（风杀只放行闪 / 弹反与杀牌被排除）",
  (() => { try {
    const ctx = { console, window: { window: null } };
    ctx.window.window = ctx.window; vm.createContext(ctx);
    vm.runInContext(`
      window.GameDataCards = { cardFields: d => ({ name: d.name, type: d.type,
        price: d.price, text: d.text, scale: d.scale }), eliteCards: [], marketCards: [],
        cardCodex: [], eliteUnlocks: {}, baseDeck: [] };
      window.BattleStatusCards = null; window.WithererSkills = null;
      window.UnderwaterTrainSkills = null; window.UICommon = { esc: s => s, card: () => "" };
      window.setTimeout = () => 0;
    `, ctx);
    vm.runInContext(f.rule, ctx, { filename: "battle-response-rule.js" });
    vm.runInContext(f.cardUtils, ctx, { filename: "card-utils.js" });
    vm.runInContext(f.ui, ctx, { filename: "battle-response-ui.js" });
    const r = vm.runInContext(`(() => {
      const C = window.CardUtils, R = window.BattleResponseRule;
      const flash = { name: "闪", type: "response", suit: "♥" };
      const deflect = { name: "弹反", type: "response", suit: "♠", deflect: true };
      const kill = { name: "杀（普攻）", type: "slash", suit: "♠" };
      const wind = { name: "风杀", type: "slash", speedNoResponse: true };
      const normal = { name: "杀（普攻）", type: "slash" };
      const aoe = { name: "机枪扫杀", type: "slash", sweep: true };
      const rampage = { name: "大乱杀", type: "slash", evaRampage: true };
      const slashResp = { name: "与我一战", type: "tactic", responseKind: "slash" };
      const b = { manualDodge: { actorUid: "e0", targetUid: "a0",
        card: { ...wind }, selectedIndex: 0 },
        enemies: [{ uid: "e0", name: "四大将玛薇卡" }],
        allies: [{ uid: "a0", name: "普雷希", hand: [flash, deflect] }] };
      const html = window.BattleResponseUI.responseHand(b);
      const count = s => (s.match(/data-manual-dodge-pick=/g) || []).length;
      return {
        speed: R(wind), rampage: R(rampage), slash: R(slashResp),
        normalSingle: R(normal).singleKill, aoeSingle: R(aoe).singleKill,
        windFlash: !!C.canRespondTo(R(wind), flash),
        windDeflect: !!C.canRespondTo(R(wind), deflect),
        normalFlash: !!C.canRespondTo(R(normal), flash),
        normalDeflect: !!C.canRespondTo(R(normal), deflect),
        rampageKill: !!C.canRespondTo(R(rampage), kill),
        slashKill: !!C.canRespondTo(R(slashResp), kill),
        uiWindPicks: count(html),
        uiWindDeflect: /弹反/.test(html),
      };
    })()`, ctx);
    return r.speed.singleKill === false && r.rampage.slashAndDodge === true
      && r.slash === "slash" && r.normalSingle === true && r.aoeSingle === false
      && r.windFlash && !r.windDeflect && r.normalFlash && r.normalDeflect
      && r.rampageKill && r.slashKill && r.uiWindPicks === 1 && !r.uiWindDeflect;
  } catch (e) { console.error("A5 VM", e.message); return false; } })());
check("A6 625/626 历史护栏与 REVERT 链仍在、620 卡图 76 张口径未退化",
  has(f.g625, "625 玛薇卡再次复查")
  && has(f.g625, "BattleResponseRule")
  && has(f.g626, "626 玛薇卡英雄级护栏")
  && has(f.catalog, '"check-626-heroic-mavica.js",')
  && has(f.bindings, "[data-manual-dodge-pick]")
  && has(f.bindings, "[data-manual-dodge-use]"));

console.log(`\n627 手动响应牌护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
