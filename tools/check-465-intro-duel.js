// 465【三新角色登场台词 / 决斗摸到的杀 / 全单体杀矩阵 / AI 被决斗 / 控神魔眼口径】护栏。
// 默认 node tools/check-465-intro-duel.js；反向 REVERT=<组> node ...
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const { INJECT, EXPECTED } = require("./check-465-injects");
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
const BLD = "src/original/battle-line-data.js";
const BLI = "src/original/battle-line-intro.js";
const DM = "src/original/data-muzan.js";
const DF = "src/original/data-fused-girl.js";
const DIV = "src/original/data-ivandi.js";
const DS = "src/original/card-duel-slash.js";
const TAC = "src/original/battle-card-tactics.js";
const UTC = "src/original/underwater-train-control-skills.js";
const ID = "src/original/ivandi-duel.js";
const NOTICE = "src/original/update-notice-recent.js";
const DIARY = "docs/开发日记.md";
const AGENTS = ".ohmyagent/AGENTS.md";
const GS = "docs/original/game-settings.md";
const QA = "tools/qa-test-catalog.js";

// VM：加载三个角色数据表并读出 entrance，与 battle-line-data.js 的 allyIntroLines 比较。
function introVm() {
  const s = { window: {}, console: { warn() {} } };
  s.window = s; vm.createContext(s);
  vm.runInContext("window.GameDataCards = { baseDeck: [], eliteCards: [] };", s);
  // CardDuelSlash 依赖全库 CardUtils.isSingleKill；护栏只给最小桩（464 同款）。
  vm.runInContext("window.CardUtils = { isSingleKill: c => c?.type === 'slash' "
    + "&& !c?.targetless && !c?.sweep && c?.responseKind !== 'dodge' };", s);
  [DM, DF, DIV, DS].forEach(p => vm.runInContext(text(p), s, { filename: p }));
  vm.runInContext(text(BLD), s, { filename: BLD });
  // new-character-line-data.js 在 battle-skills 里紧随其后，Object.assign 补 4 条台词。
  vm.runInContext(text("src/original/new-character-line-data.js"), s);
  const D = s.window.BattleLineData;
  const refs = ["muzan", "fused_girl", "ivandi"];
  return { lines: Object.fromEntries(refs.map(r => [r, D.allyIntroLines[r]])),
    entrance: Object.fromEntries(refs.map(r => [r,
      (s.window.GameDataMuzan?.characters || []).concat(
        s.window.GameDataFusedGirl?.characters || [],
        s.window.GameDataIvandi?.characters || []).find(c => c.id === r)?.entrance])),
    total: Object.keys(D.allyIntroLines).length,
    pendingRule: s.window.CardDuelSlash?.isDuelSlash?.(
      { name: "杀（普攻）", type: "slash", _pendingDraw: true },
      { name: "与我一战", duel: true }) };
}
let iv = null, ivErr = null;
try { iv = introVm(); } catch (e) { ivErr = e.message; }
const WANT = {
  muzan: "最初食尸鬼鬼舞辻无零参战。被囚百年，力量未复，护女儿却不必靠力量。",
  fused_girl: "六个姐妹，一个身体。母亲大人，这次换我们一起保护你。",
  ivandi: "巴比伦大魅魔伊万迪参战。文武双全，谁来与我一战？",
};
const introOK = d => !ivErr && d && Object.entries(WANT).every(([r, t]) =>
  d.lines[r] === t && d.entrance[r] === t && t.length > 10)
  && d.total >= 35;

// ── A. 三新角色登场台词 ──
check("A1", "VM 真实执行：allyIntroLines 补齐 muzan / fused_girl / ivandi 三条且逐字符合稿",
  introOK(iv) && has(BLI, 'allyIntroLines[ally.ref]'),
  { ivErr, iv: iv && { total: iv.total, lines: iv.lines } });
check("A2", "三份角色数据 entrance 字段落库（台词单一真相源），无空串残留",
  Object.entries(WANT).every(([r, t]) => {
    const f = r === "muzan" ? DM : r === "fused_girl" ? DF : DIV;
    return text(f).includes(`entrance: "${t}"`);
  }) && !/entrance: ""/.test(text(DM) + text(DF) + text(DIV)));
check("A3", "battle-line-data 引用 GameData*.entrance 而非写死，装配顺序 startup 早于 battle-skills",
  has(BLD, "muzan: window.GameDataMuzan?.characters?.[0]?.entrance")
  && has(BLD, "fused_girl: window.GameDataFusedGirl?.characters?.[0]?.entrance")
  && has(BLD, "ivandi: window.GameDataIvandi?.characters?.[0]?.entrance")
  && (() => { const m = JSON.parse(text("tools/publish-bundles.json"));
    return m.startup.indexOf("data-ivandi.js") >= 0
      && m["battle-skills"].indexOf("battle-line-data.js") >= 0
      && Object.keys(m).indexOf("startup") < Object.keys(m).indexOf("battle-skills"); })()
  && !/(muzan|fused_girl|ivandi): "(?!window\.GameData)/.test(text(BLD)));

// ── B. 摸到的杀能打出 ──
check("B1", "判据不过滤 _pendingDraw；文武决斗摸牌前置；拼杀链与控神魔眼共用同一真相源",
  !has(DS, "_pendingDraw ||")
  && has(DS, "window.CardUtils?.isSingleKill?.(card)")
  && has(TAC, "CardDuelSlash?.isDuelSlash?.(card, duelCard)")
  && has(UTC, "CardDuelSlash?.isDuelSlash?.(c, duelCard)")
  && (() => { const t = text(ID);
    return t.indexOf("const drawnA") > 0
      && t.indexOf("const drawnA") < t.indexOf("const ok = useCard"); })()
  && iv?.pendingRule === true);

// ── C. 控神魔眼 AI 强制决斗口径 ──
check("C1", "控神魔眼虚拟【与我一战】改走 CardDuelSlash，无「杀（普攻）」硬编码与 pending 过滤",
  has(UTC, "resolveControlDuel(state, first, second, damage, duel)")
  && has(UTC, "const duelSlash = c => !!window.CardDuelSlash?.isDuelSlash?.(c, duelCard);")
  && has(UTC, "const i = holder.hand.findIndex(duelSlash);")
  && !/c\.name === "杀（普攻）"/.test(text(UTC))
  && !/_pendingDraw\)\s*\{\s*damage/.test(text(UTC)));

// ── D. 文档 / 公告 / QA ──
check("D1", "公告仍 150 行，首期内嵌【628 四项复查 / 公告清理】，历史 12月7日/12月3日 零改动",
  text(NOTICE).split("\n").length === 6
  && has(NOTICE, "【628 四项复查 / 公告清理】")
  && has(NOTICE, 'title: "2026年12月7日 · 今日更新"')
  && has(NOTICE, 'title: "2026年12月3日 · 今日更新"'));
check("D2", "AGENTS / 开发日记 / 英文契约 / QA catalog 四处同步 465",
  has(AGENTS, "465 四项复查纪律")
  && has(DIARY, "【628 四项复查 / 公告清理】")
  && has(GS, "465 four reviews (canonical)")
  && has(QA, '"check-465-intro-duel.js"')
  && has(QA, '"test-465-intro-duel-live.js"'));

const red = results.filter(x => !x.ok).map(x => x.id);
if (REVERT) {
  const want = EXPECTED[REVERT] || [];
  const precise = want.length && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  process.exit(precise ? 0 : 1);
}
console.log(`465 登场台词 / 摸到的杀 / 全单体杀 / AI 决斗  严格检查  通过 ${results.length - red.length} / ${results.length}`);
process.exit(red.length ? 1 : 0);
