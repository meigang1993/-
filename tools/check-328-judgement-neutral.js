// 328 严格检查：技能效果判定（鬼牌狂欢红/黑双模式、鬼王扑克随机转化）不显示「成功/失败」。
// 静态全量锚点 + vm 真实 CardUtils 判据 + 源码级 REVERT 反向验证。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const REPL = {
  cardUtilsDef: ["src/original/card-utils.js",
    "  const isNeutralJudgement = evt => !!evt?.neutral || NEUTRAL_JUDGEMENTS.has(evt?.skill);",
    "  const isNeutralJudgement = () => false;"],
  cardUtilsExport: ["src/original/card-utils.js",
    "    isSkillPlay, playVerb, isNeutralJudgement, NEUTRAL_JUDGEMENTS,",
    "    isSkillPlay, playVerb,"],
  overlayUI: ["src/original/ui-battle-overlays.js",
    // 329 起 judgement 弹窗多了 killSuit 对比行，锚点只取中性判据首行，
    // 回退后 A2 精确打红，不依赖整段 return 文本。
    "    const neutral = !!window.CardUtils?.isNeutralJudgement?.(result);",
    "    // (328 回退：无中性判据)"],
  handlerSfx: ["src/original/battle-effect-handlers-judgement.js",
    "    if (!window.CardUtils?.isNeutralJudgement?.(evt)) BattleFX.judgeResult(evt.success);",
    "    BattleFX.judgeResult(evt.success);"],
  jokerNeutral: ["src/original/underwater-train-prepare-skills.js",
    "    event.neutral = true;",
    "    // (328 回退：不标注中性)"],
  cssNeutral: ["publish/battle-overlays.css",
    ".judgement-popup.neutral .play-card { box-shadow: 0 0 22px rgba(220,235,255,.45), 0 0 40px rgba(160,200,255,.25); }",
    ""],
  d05: ["docs/05-怪物与怪物技能与饰品.txt",
    "- 328 口径：", "- 327 口径（重复行，328 缺失）："],
  d12: ["docs/12-新副本素材-废墟沙城.txt",
    "- 328 复查：", "- 327 复查（重复行，328 缺失）："],
  settings: ["docs/original/game-settings.md",
    "## 328 judgement neutral contract", "## 327 judgement neutral contract"],
  // 691 公告重写后旧锚点已删：破坏最新条目声明使 C1 打红。
  notice: ["src/original/update-notice-recent.js", "window.UpdateNoticeRecent = [{",
    "window.UpdateNoticeLegacy = [{"],
  agents: [".ohmyagent/AGENTS.md",
    "- **328 判定结果口径", "- **327 判定结果口径"],
  catalog: ["tools/qa-test-catalog.js",
    '    "check-328-judgement-neutral.js",', '    "check-327-neutral-missing.js",'],
  diary: ["docs/开发日记.md", "## §328", "## §327 附"],
};
const EXPECT = {
  cardUtilsDef: ["A", "B"], cardUtilsExport: ["A", "B"],
  overlayUI: ["A"], handlerSfx: ["A"], jokerNeutral: ["A"], cssNeutral: ["A"],
  d05: ["C"], d12: ["C"], settings: ["C"], notice: ["C"], agents: ["C"],
  catalog: ["C"], diary: ["C"],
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

// ---------------- A 静态锚点 ----------------
{
  const cu = src("src/original/card-utils.js");
  const ui = src("src/original/ui-battle-overlays.js");
  const h = src("src/original/battle-effect-handlers-judgement.js");
  const joker = src("src/original/underwater-train-prepare-skills.js");
  const css = src("publish/battle-overlays.css");
  const demon = raw("src/original/battle-card-active-relics-demon.js");
  const statuses = raw("src/original/battle-status-card-triggers.js");
  check("A", "A1 CardUtils.isNeutralJudgement 单一真相源（鬼牌狂欢/鬼王扑克 + evt.neutral）并导出",
    /const NEUTRAL_JUDGEMENTS = new Set\(\["鬼牌狂欢", "鬼王扑克"\]\)/.test(cu)
    && /const isNeutralJudgement = evt => !!evt\?\.neutral \|\| NEUTRAL_JUDGEMENTS\.has\(evt\?\.skill\)/.test(cu)
    && /isNeutralJudgement, NEUTRAL_JUDGEMENTS,/.test(cu));
  check("A", "A2 判定弹窗 UI：neutral 不渲染成功/失败 span，class 用 neutral；非中性保持 success/fail",
    /const neutral = !!window\.CardUtils\?\.isNeutralJudgement\?\.\(result\)/.test(ui)
    // 702：命运邪眼挂起预览态不显示成功/失败，改标「待命运邪眼确认」，
    // 但仍沿用 neutral 配色；非中性判定保持 success/fail 不变。
    && /const pending = !!result\.fateEyePending/.test(ui)
    && /const outcome = pending \? "<span>待命运邪眼确认<\/span>"\s*: neutral \? "" :/.test(ui)
    && /const tone = pending \|\| neutral \? "neutral" : result\.success \? "success" : "fail"/.test(ui)
    // 719 翻牌动画：弹窗类新增 fate-eye-revealed / fate-eye-replace-done 两段，
    // 锚点保持对 tone / pending / replacing 三段的严格断言。
    && /<div class="judgement-popup \$\{tone\}\$\{pending \? " fate-eye-pending" : ""\}[\s\S]{0,220}\$\{replacing \? " fate-eye-replace" : ""\}/.test(ui));
  check("A", "A3 判定 handler：中性事件不播 BattleFX.judgeResult 成败音",
    /if \(!window\.CardUtils\?\.isNeutralJudgement\?\.\(evt\)\) BattleFX\.judgeResult\(evt\.success\)/.test(h));
  check("A", "A4 鬼牌狂欢事件显式标注 neutral: true；CSS 有 .judgement-popup.neutral 中性样式",
    /event\.neutral = true;/.test(joker)
    && /\.judgement-popup\.neutral \.play-card/.test(css));
  check("A", "A5 状态牌等有成败语义的判定不被误标中性（判定源未塞入名单、状态牌判定无 neutral 标记）",
    !/NEUTRAL_JUDGEMENTS/.test(statuses)
    && !/event\.neutral/.test(statuses)
    && /result\.success \? "成功" : "失败"/.test(ui));
  check("A", "A6 鬼王扑克链路本身不推 judgement 事件（随机转化只走 GameRandom.sample），护栏锁死",
    !/type: "judgement"|battle\.judgement|\.judgement =/.test(demon)
    && /GameRandom\.sample\(pool, state\)/.test(demon));
}

// ---------------- B vm：真实 CardUtils 判据 ----------------
{
  const ctx = { console: { warn() {} }, setTimeout, clearTimeout };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(src("src/original/card-utils.js"), ctx, { filename: "card-utils.js" });
  const CU = ctx.window.CardUtils;
  const cases = {
    jokerRed: CU?.isNeutralJudgement?.({ skill: "鬼牌狂欢", success: true }),
    jokerBlack: CU?.isNeutralJudgement?.({ skill: "鬼牌狂欢", success: false }),
    demonPoker: CU?.isNeutralJudgement?.({ skill: "鬼王扑克", success: false }),
    paralysis: CU?.isNeutralJudgement?.({ skill: "麻痹", success: true }),
    paralysisFail: CU?.isNeutralJudgement?.({ skill: "麻痹", success: false }),
    explicit: CU?.isNeutralJudgement?.({ skill: "爆头一击", neutral: true }),
  };
  check("B", "B1 vm 真实 CardUtils：鬼牌狂欢红/黑、鬼王扑克、显式 neutral 都判中性；状态牌判定仍判成败",
    typeof CU?.isNeutralJudgement === "function"
    && cases.jokerRed === true && cases.jokerBlack === true
    && cases.demonPoker === true && cases.explicit === true
    && cases.paralysis === false && cases.paralysisFail === false
    && CU.NEUTRAL_JUDGEMENTS?.has("鬼牌狂欢")
    && CU.NEUTRAL_JUDGEMENTS?.has("鬼王扑克"), cases);
}

// ---------------- C 文档 / 公告 / QA 登记 ----------------
{
  const d05 = src("docs/05-怪物与怪物技能与饰品.txt");
  const d12 = src("docs/12-新副本素材-废墟沙城.txt");
  const settings = src("docs/original/game-settings.md");
  const notice = src("src/original/update-notice-recent.js");
  const agents = src(".ohmyagent/AGENTS.md");
  const diary = src("docs/开发日记.md");
  const catalog = src("tools/qa-test-catalog.js");
  check("C", "C1 328 口径写入 docs/05 / docs/12 / 英文契约 / 公告（仍 149 行）/ AGENTS / 开发日记",
    /- 328 口径：/.test(d05) && /- 328 复查：/.test(d12)
    && /## 328 judgement neutral contract/.test(settings)
    // 691 公告重写后声明跨行：只核「单一最新条目」语义。
    && /window\.UpdateNoticeRecent\s*=\s*\[/.test(notice)
    && (notice.match(/title: "/g) || []).length === 1
    && /- \*\*328 判定结果口径/.test(agents) && /## §328/.test(diary));
  check("C", "C2 QA 目录登记 328 护栏与实机",
    /"check-328-judgement-neutral\.js"/.test(catalog)
    && /"test-328-judgement-neutral-live\.js"/.test(catalog));
}

const failed = results.filter(r => !r.ok);
console.log(`328 判定弹窗中性化  严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + JSON.stringify(r.d).slice(0, 400) : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own >= 1 && !other ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own >= 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
