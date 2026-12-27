// 329 严格检查：① 全量审计所有判定类技能（哪些显示成功/失败、哪些中性）；
// ②【爆头一击】成败显示与「使用杀牌颜色」同步，且成功必须真的 ×2。
// 静态全量扫描 + vm 真实 GerlotRevengeSkills 装配 + 源码级 REVERT 反向验证。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

// ---------------- REVERT 反向验证表 ----------------
const REPL = {
  killSuit: ["src/original/gerlot-revenge-skills.js",
    "    const killSuit = card?.suit || root?.suit || null;",
    "    const killSuit = root?.suit || null;"],
  sameColorUse: ["src/original/gerlot-revenge-skills.js",
    "    const success = !!judge?.suit && !!killSuit && sameColor(judge.suit, killSuit);",
    "    const success = !!judge?.suit && !!killSuit && sameColor(judge.suit, root.suit);"],
  multiplier: ["src/original/gerlot-revenge-skills.js",
    "    const multiplier = success ? 2 : 1;",
    "    const multiplier = 1;"],
  commitRestore: ["src/original/gerlot-revenge-skills.js",
    "        root.headshotMultiplier = multiplier;\n        resume?.();\n        delete root.headshotMultiplier;",
    "        resume?.();"],
  eventMeta: ["src/original/gerlot-revenge-skills.js",
    "      success, killSuit, multiplier, uid: actor.uid, runtimeRecovery: \"restart\",",
    "      success, uid: actor.uid, runtimeRecovery: \"restart\","],
  logSuit: ["src/original/gerlot-revenge-skills.js",
    "（杀牌${killSuit || \"无花色\"}）", "（判定）"],
  uiCompare: ["src/original/ui-battle-overlays.js",
    '    const compare = result.killSuit !== undefined\n      ? `<div class="judge-color-compare">杀牌 ${U.esc(result.killSuit || "无花色")} · 判定 ${U.esc(result.suit || "?")} · ${result.success ? "同色" : "异色"}</div>`\n      : "";',
    '    const compare = "";'],
  uiRenderCompare: ["src/original/ui-battle-overlays.js",
    "\${U.card(card, false)}${fly}</div>${compare}</div>`;",
    "\${U.card(card, false)}\${fly}</div></div>`;"],
  cssCompare: ["publish/battle-overlays.css",
    ".judgement-popup .judge-color-compare { font-size: 12px; letter-spacing: .5px; color: #ffe9c2; background: rgba(20,12,30,.55); border: 1px solid rgba(255,212,140,.35); border-radius: 999px; padding: 3px 12px; white-space: nowrap; }",
    ""],
  cleanupNote: ["src/original/battle-card-cleanup.js",
    "    // headshotDone/headshotMultiplier 必须在这里清掉，否则牌洗回牌库后会被别的\n    // 角色（或格洛特下一张杀）读到旧的 ×2。329 起爆头一击判定动画的 commit\n    // 会在 resume 前重挂一次 multiplier、resume 后即清，保证「成功」真加倍又不残留。",
    "    // (329 回退：无注释)"],
  d05: ["docs/05-怪物与怪物技能与饰品.txt", "- 329 口径：", "- 328 口径（重复行，329 缺失）："],
  d12: ["docs/12-新副本素材-废墟沙城.txt", "- 329 复查：", "- 328 复查（重复行，329 缺失）："],
  settings: ["docs/original/game-settings.md",
    "## 329 judgement audit contract", "## 328 judgement audit contract"],
  // 691 公告重写后旧「【329 调整】」锚点已不存在：改为破坏最新条目声明，
  // C1 的单一最新条目语义即打红，注入仍精准。
  notice: ["src/original/update-notice-recent.js", "window.UpdateNoticeRecent = [{",
    "window.UpdateNoticeLegacy = [{"],
  agents: [".ohmyagent/AGENTS.md",
    "- **329 爆头一击", "- **328 爆头一击"],
  catalog: ["tools/qa-test-catalog.js",
    '    "check-329-judgement-audit.js",', '    "check-329-missing.js",'],
  diary: ["docs/开发日记.md", "## §329", "## §328 附"],
};
const EXPECT = {
  killSuit: ["A", "B"], sameColorUse: ["A", "B"], multiplier: ["B"],
  commitRestore: ["A", "B"], eventMeta: ["A", "B"], logSuit: ["A"],
  uiCompare: ["A"], uiRenderCompare: ["A"], cssCompare: ["A"],
  cleanupNote: ["A"], d05: ["C"], d12: ["C"], settings: ["C"],
  notice: ["C"], agents: ["C"], catalog: ["C"], diary: ["C"],
};
function src(rel) {
  let s = raw(rel);
  if (REVERT && REPL[REVERT] && REPL[REVERT][0] === rel) {
    const [, from, to] = REPL[REVERT];
    if (!s.includes(from)) throw new Error(`REVERT 锚点未命中 ${rel}: ${from.slice(0, 70)}`);
    s = s.replace(from, to, 1);
  }
  return s;
}
const results = [];
const check = (g, n, ok, d) => results.push({ g, n, ok: !!ok, d });

// ---------------- A 全量判定类技能清单 ----------------
// 唯一显示成败的弹窗：ui-battle-overlays.js 的 judgement-popup（328 起中性名单豁免）。
// 以下 10 个产生点逐一登记；新增未登记的产生点会让 A1 直接打红。
const AUDIT = [
  { file: "battle-status-card-triggers.js", skill: "状态牌（混乱/封魔/冰冻/麻痹/眩晕）",
    outcome: true, note: "success=judgeOf；成功才触发状态效果" },
  { file: "enemy-kill-hooks.js", skill: "铁甲红怒·铁甲 / 铁甲红怒·红怒 / 红缨连鬼斩",
    outcome: true, note: "drawJudge 黑/红判；成功追加效果" },
  { file: "enemy-skills.js", skill: "drawJudge 通用工厂（敌方判定）",
    outcome: true, note: "success=successOf(card)，被铁甲红怒/红缨连鬼斩/电磁反制调用" },
  { file: "machine-factory-skills.js", skill: "电磁反制装置",
    outcome: true, note: "black(card) 成功反制" },
  { file: "gerlot-revenge-skills.js", skill: "爆头一击",
    outcome: true, note: "判定牌与杀牌同色→成功→伤害×2（329 修同步）" },
  // 695 安全拆分：巴特雷判定事件已从 manny-skills.js 移入本文件。
  { file: "manny-barrett-judge.js", skill: "巴特雷",
    outcome: true, note: "固定 success:true，记录花色；无失败分支" },
  // 695 全量覆盖新增/登记的产生点：改判后动画、两条复用统一源的 fallback 工厂。
  { file: "emil-fate-eye.js", skill: "命运邪眼改判后判定动画（pushAnim）",
    outcome: true, note: "success=judgeOf(statusKey)(改判牌)；挂起前不揭原牌" },
  { file: "muzan-blood-thorn.js", skill: "尸鬼术血刺（drawJudge 缺失时 fallback 工厂）",
    outcome: true, note: "success=successOf(card)，真实链走统一判定源" },
  { file: "demon-castle-kasim-common.js", skill: "人鱼悲歌（统一源缺失时 fallback 工厂）",
    outcome: true, note: "success=successOf(card)，真实链走统一判定源" },
  { file: "ruins-elite-prepare-skills.js", skill: "影舞步",
    outcome: true, note: "black(card) 连续成功，红牌停止" },
  { file: "underwater-train-prepare-skills.js", skill: "吞食",
    outcome: true, note: "♥ 成功→目标即死" },
  { file: "underwater-train-prepare-skills.js", skill: "鬼牌狂欢",
    outcome: false, note: "红/黑双模式都生效；328 起中性（不显示成败）" },
  { file: "underwater-train-skills.js", skill: "drawJudgeAny 通用工厂",
    outcome: true, note: "只被上述水下判定调用，success=successOf(card)" },
  { file: "battle-card-active-relics-demon.js", skill: "鬼王扑克",
    outcome: null, note: "不产生 judgement 事件（随机转化只走 GameRandom.sample）" },
];
{
  const dir = path.join(ROOT, "src/original");
  const producers = [];
  for (const name of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) {
    const s = raw("src/original/" + name);
    if (/type:\s*"judgement"/.test(s)) producers.push(name);
  }
  const known = [...new Set(AUDIT.map(x => x.file))];
  const unknown = producers.filter(f => !known.includes(f));
  check("A", "A1 全量审计：所有 judgement 事件产生点都已登记（无漏网新判定）",
    unknown.length === 0, { producers, unknown });
  const withOutcome = AUDIT.filter(x => x.outcome === true);
  // 直接构造事件的文件看 judgement 里的 success；通过 drawJudge/drawJudgeAny
  // 工厂产生的文件（enemy-kill-hooks / machine-factory-skills / underwater-train-prepare）
  // 看工厂调用里传的判据（black / item=>!black / ♥ 等）。
  const hasOutcome = s =>
    /type:\s*"judgement"[\s\S]{0,400}?success/.test(s)
    || /drawJudge(?:Any)?\([^;]*?(?:=>|black|successOf)/.test(s);
  const missingSuccess = withOutcome.filter(({ file }) =>
    !hasOutcome(raw("src/original/" + file)));
  check("A", "A2 所有「有成败语义」的判定产生点都带 success 判据（弹窗会显示成功/失败）",
    missingSuccess.length === 0, missingSuccess.map(x => x.file));
  const cu = src("src/original/card-utils.js");
  const joker = src("src/original/underwater-train-prepare-skills.js");
  check("A", "A3 只有鬼牌狂欢（+鬼王扑克兜底）是中性：中性名单不含任何有成败语义的判定",
    /NEUTRAL_JUDGEMENTS = new Set\(\["鬼牌狂欢", "鬼王扑克"\]\)/.test(cu)
    && /event\.neutral = true;/.test(joker)
    && !/NEUTRAL_JUDGEMENTS = new Set\(\[[^\]]*"爆头|"麻痹|"巴特雷|"影舞步|"吞食/.test(cu));
  const g = src("src/original/gerlot-revenge-skills.js");
  const ui = src("src/original/ui-battle-overlays.js");
  const css = src("publish/battle-overlays.css");
  const cleanup = src("src/original/battle-card-cleanup.js");
  check("A", "A4 爆头一击：判据取本次杀牌显示花色、事件带 killSuit/multiplier、日志写明杀牌花色",
    /const killSuit = card\?\.suit \|\| root\?\.suit \|\| null;/.test(g)
    && /sameColor\(judge\.suit, killSuit\)/.test(g)
    && /success, killSuit, multiplier, uid: actor\.uid/.test(g)
    && /（杀牌\$\{killSuit \|\| "无花色"\}）/.test(g));
  check("A", "A5 爆头一击：commit 重挂 multiplier 对抗 cleanup，resume 用完即清；cleanup 仍删除防残留",
    /root\.headshotMultiplier = multiplier;\s*resume\?\.\(\);\s*delete root\.headshotMultiplier;/.test(g)
    && /delete card\.headshotMultiplier;/.test(cleanup)
    && /329 起爆头一击判定动画的 commit/.test(cleanup));
  check("A", "A6 弹窗并排显示「杀牌花色 × 判定花色 × 同色/异色」，其它判定不受影响",
    /const compare = result\.killSuit !== undefined/.test(ui)
    && /judge-color-compare/.test(ui) && /\$\{compare\}/.test(ui)
    && /\.judgement-popup \.judge-color-compare/.test(css)
    && /result\.success \? "成功" : "失败"/.test(ui));
  const demon = raw("src/original/battle-card-active-relics-demon.js");
  check("A", "A7 鬼王扑克仍不产生 judgement 事件（328 护栏锁死，329 复核）",
    !/type: "judgement"|battle\.judgement|\.judgement =/.test(demon)
    && /GameRandom\.sample\(pool, state\)/.test(demon));
}

// ---------------- B vm：真实 GerlotRevengeSkills ----------------
{
  const mkCtx = () => {
    const ctx = { console: { warn() {} }, setTimeout, clearTimeout };
    ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
    ctx.GameRandom = { id: () => "gh1" };
    ctx.BattlePileStats = { reshuffle: () => {} };
    ctx.BattleLog = { add: () => {} };
    ctx.BattleLines = { skill: () => {} };
    ctx.CardUtils = { fromEntity: (n, e) => ({ name: n, virtual: true, ...e }) };
    ctx.BattleReactionQueue = { enqueue: () => false, damageAction: () => null };
    vm.runInContext(src("src/original/gerlot-revenge-skills.js"), ctx,
      { filename: "gerlot-revenge-skills.js" });
    return ctx;
  };
  const run = (killSuit, judgeSuit, extra = {}) => {
    const ctx = mkCtx();
    const headshotCard = c => c?._entitySourceCard || c;
    const G = ctx.window.GerlotRevengeSkills({
      stat: () => 10, virtualCard: (n, e) => ({ name: n, virtual: true, ...e }),
      alive: () => true, line: () => {},
      isKill: c => c?.type === "slash" || /杀(?:（[^）]*）)?$/.test(c?.name || ""),
      headshotCard,
    });
    const actor = { uid: "a", ref: "gerlot", name: "格洛特",
      deck: [{ suit: judgeSuit, name: "判定牌" }], discard: [], hand: [] };
    const card = { name: "杀（普攻）", type: "slash", ...extra };
    if (killSuit !== null) card.suit = killSuit;
    const state = { battle: { animQueue: [], locked: false } };
    let resumed = 0, modified = null;
    const ok = G.queueHeadshot(state, actor, { uid: "t" }, 10, "杀", card, () => {
      resumed += 1;
      // 模拟 resume 的 hitWithoutDodge 出口：读 multiplier 决定是否 ×2
      modified = G.modifyIncomingDamage(state, actor, 10, card);
    });
    const ev = state.battle.animQueue.find(x => x.type === "judgement");
    // 模拟 useCard 收尾的 BattleCardCleanup.clearPlayFlags（删除牌上的倍数）
    delete card.headshotDone; delete card.headshotMultiplier;
    if (extra._entitySourceCard) {
      delete extra._entitySourceCard.headshotDone;
      delete extra._entitySourceCard.headshotMultiplier;
    }
    ev?.commit?.();
    return { ok, ev, resumed, modified,
      success: ev?.success, killSuit: ev?.killSuit, multiplier: ev?.multiplier,
      leftover: card.headshotMultiplier };
  };
  const suits = ["♥", "♦", "♠", "♣"];
  const matrix = [];
  for (const k of suits) for (const j of suits) matrix.push({ k, j, r: run(k, j) });
  const expect = (k, j) => ["♥", "♦"].includes(k) === ["♥", "♦"].includes(j);
  const wrong = matrix.filter(({ k, j, r }) =>
    r.success !== expect(k, j) || r.multiplier !== (expect(k, j) ? 2 : 1)
    || r.modified !== (expect(k, j) ? 20 : 10) || r.success !== (r.ev.success));
  check("B", "B1 4×4 花色矩阵：成功⇔杀牌与判定牌同色；成功=×2(20) / 失败=×1(10)，弹窗 success 与结算同步",
    wrong.length === 0, wrong.map(x => ({ k: x.k, j: x.j, ...x.r })).slice(0, 3));
  check("B", "B2 cleanup 删掉牌上 multiplier 后，commit 重挂仍让成功真的 ×2 且用完即清（无残留）",
    matrix.every(({ r }) => r.resumed === 1 && r.leftover === undefined));
  const conv = run("♠", "♠", { _entitySourceCard: { name: "杀（普攻）", type: "slash", suit: "♥" } });
  check("B", "B3 转换杀：按「转换后牌面花色♠」判定，不再按原牌♥ → ♠杀+♠判定=成功×2（修复前误判失败）",
    conv.success === true && conv.killSuit === "♠"
    && conv.multiplier === 2 && conv.modified === 20, conv);
  const virt = run(null, "♠", { virtual: true });
  check("B", "B4 虚拟杀无花色：killSuit=null 明示、判失败×1，不误标成功",
    virt.success === false && virt.killSuit === null
    && virt.multiplier === 1 && virt.modified === 10, virt);
}

// ---------------- C 文档 / 公告 / QA ----------------
{
  const d05 = src("docs/05-怪物与怪物技能与饰品.txt");
  const d12 = src("docs/12-新副本素材-废墟沙城.txt");
  const settings = src("docs/original/game-settings.md");
  const notice = src("src/original/update-notice-recent.js");
  const agents = src(".ohmyagent/AGENTS.md");
  const diary = src("docs/开发日记.md");
  const catalog = src("tools/qa-test-catalog.js");
  check("C", "C1 329 口径写入 docs/05 / docs/12 / 英文契约 / 公告（仍 149 行）/ AGENTS / 开发日记",
    /- 329 口径：/.test(d05) && /- 329 复查：/.test(d12)
    && /## 329 judgement audit contract/.test(settings)
    // 691 公告重写后声明跨行：只核「单一最新条目」语义，不再锁死行内格式。
    && /window\.UpdateNoticeRecent\s*=\s*\[/.test(notice)
    && (notice.match(/title: "/g) || []).length === 1
    && /- \*\*329 爆头一击/.test(agents) && /## §329/.test(diary));
  check("C", "C2 QA 目录登记 329 护栏与实机",
    /"check-329-judgement-audit\.js"/.test(catalog)
    && /"test-329-judgement-audit-live\.js"/.test(catalog));
}

const failed = results.filter(r => !r.ok);
console.log(`329 判定类技能全量审计 / 爆头一击同步  严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + JSON.stringify(r.d).slice(0, 500) : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own >= 1 && !other ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own >= 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
