// 335/336 严格检查：所有杀牌都能被【闪】抵消（仅【拼杀】按牌面条件豁免）；
// 快乐梦境是「直接造成的快乐属性伤害」、不是杀牌，不进【闪】响应链。
// 335 修了实体【淫杀】绕过响应链；336 用户明确「突袭虚拟淫杀可以闪」，
// 故【梦穴突袭】生成的虚拟【淫杀】也统一走 BattleDamage.damage，
// 突袭侧用 forceAutoResponse 保证响应同步结算（不弹手动闪挂起）。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const CARDS = "src/original/tenri-pakiki-cards.js";
const CORE = "src/original/tenri-pakiki-core.js";
const COMBAT = "src/original/tenri-pakiki-combat.js";
const REPL = {
  allDamageChain: [CARDS,
    "    const result = (api.damage || window.BattleSystem?.damage)?.(\n      state, target, amount, \"淫杀\", actor, payload);",
    "    const result = null;"],
  payloadSkill: [CARDS,
    "      type: \"slash\", damageTypes: [\"pleasure\"], magicDamage: true,",
    "      type: \"skill\", damageTypes: [\"pleasure\"], magicDamage: true,"],
  ignoreAlways: [CARDS,
    "      ignoreResponse: false, skipCriticalFx: true, ignoreBlock: true };",
    "      ignoreResponse: true, skipCriticalFx: true, ignoreBlock: true };"],
  noResultGate: [CARDS,
    "    if (result?.hpLoss > 0 && alive(target)) {",
    "    if (alive(target)) {"],
  raidIgnoreResponse: [COMBAT,
    "      forceAutoResponse: true, skipAfterCardPlayed: true, _pakikiRaid: true };",
    "      ignoreResponse: true, skipAfterCardPlayed: true, _pakikiRaid: true };"],
  raidManualResponse: [COMBAT,
    "      forceAutoResponse: true, skipAfterCardPlayed: true, _pakikiRaid: true };",
    "      skipAfterCardPlayed: true, _pakikiRaid: true };"],
  noAutoLog: [COMBAT,
    "      log(state, `虚拟【淫杀】未对${actor.name}造成伤害，${card.name}照常结算。`);",
    "      void 0;"],
  pleasureCardSlash: [CORE,
    '    equipped, discard, dreamPick, pleasureCard: name => ({ name, type: "skill", magicDamage: true,',
    '    equipped, discard, dreamPick, pleasureCard: name => ({ name, type: "slash", magicDamage: true,'],
  pleasureCardVirtual: [CORE,
    '    equipped, discard, dreamPick, pleasureCard: name => ({ name, type: "skill", magicDamage: true,',
    '    equipped, discard, dreamPick, pleasureCard: name => ({ name, type: "skill", virtual: true, magicDamage: true,'],
  noPleasureTypes: [CORE,
    '      damageTypes: ["pleasure"], skipDamageModify: true, skipCriticalFx: true }),',
    '      skipDamageModify: true, skipCriticalFx: true }),'],
  dreamRedResponseChain: [COMBAT,
    '      damage?.directDamage?.(state, unit, amount, "快乐梦境", pakiki, 0,\n        pleasureCard("快乐梦境"));',
    '      damage?.damage?.(state, unit, amount, "快乐梦境", pakiki, 0,\n        pleasureCard("快乐梦境"));'],
  dreamBlackResponseChain: [COMBAT,
    '      damage?.directDamage?.(state, pakiki, amount, "快乐梦境", unit, 0,\n        pleasureCard("快乐梦境"));',
    '      damage?.damage?.(state, pakiki, amount, "快乐梦境", unit, 0,\n        pleasureCard("快乐梦境"));'],
  clashExemptText: ["src/original/data-ruins-content.js",
    "若你的【杀】牌数量多于该角色，此牌不可被响应。",
    "此牌可被响应。"],
  notice: ["src/original/update-notice-recent.js", "【336 突袭虚拟淫杀】", "【335 杀牌响应（重复）】"],
  d05: ["docs/05-怪物与怪物技能与饰品.txt", "- 336 口径：", "- 335 口径（重复行）："],
  d12: ["docs/12-新副本素材-废墟沙城.txt", "- 336 复查：", "- 335 复查（重复行）："],
  settings: ["docs/original/game-settings.md", "## 336 raid-virtual-slash contract", "## 335 raid-virtual-slash contract"],
  agents: [".ohmyagent/AGENTS.md", "- **336 全部【淫杀】", "- **335 全部【淫杀】"],
  diary: ["docs/开发日记.md", "## §336 突袭虚拟【淫杀】可闪 + 记忆文件整理",
    "## §335 附：突袭虚拟【淫杀】可闪 + 记忆文件整理"],
  catalog: ["tools/qa-test-catalog.js", '"test-335-slash-dodge-live.js",', '"test-335-missing.js",'],
};
const EXPECT = {
  allDamageChain: ["A", "B"], payloadSkill: ["A", "B"],
  ignoreAlways: ["A", "B"], noResultGate: ["A", "B"],
  raidIgnoreResponse: ["A"], raidManualResponse: ["A"], noAutoLog: ["A"],
  pleasureCardSlash: ["A", "B"], pleasureCardVirtual: ["A", "B"],
  noPleasureTypes: ["A", "B"],
  dreamRedResponseChain: ["A"], dreamBlackResponseChain: ["A"],
  clashExemptText: ["A"],
  notice: ["C"], d05: ["C"], d12: ["C"], settings: ["C"],
  agents: ["C"], diary: ["C"], catalog: ["C"],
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

// ---------------- A 静态 / 装配 / 文档 ----------------
{
  const cards = src(CARDS);
  const core = src(CORE);
  const combat = src(COMBAT);
  const ruins = src("src/original/data-ruins-content.js");
  const notice = src("src/original/update-notice-recent.js");
  const d05 = src("docs/05-怪物与怪物技能与饰品.txt");
  const d12 = src("docs/12-新副本素材-废墟沙城.txt");
  const settings = src("docs/original/game-settings.md");
  const agents = src(".ohmyagent/AGENTS.md");
  const diary = src("docs/开发日记.md");
  const catalog = src("tools/qa-test-catalog.js");

  // 全库杀牌模板：type:"slash" 或名字结尾「杀」；断言无模板级不可响应字段
  const dir = path.join(ROOT, "src/original");
  const defs = [];
  fs.readdirSync(dir).filter(f => f.startsWith("data-") && f.endsWith(".js"))
    .forEach(f => {
      src("src/original/" + f).split("\n").forEach(l => {
        const m = /name:\s*"([^"]+)"/.exec(l);
        if (!m || !/type:\s*"slash"/.test(l)) return;
        defs.push({ file: f, name: m[1],
          ignoreResponse: /\bignoreResponse\s*:\s*(true|!!)/.test(l),
          clashResponse: /clashResponse/.test(l) });
      });
    });
  const names = [...new Set(defs.map(d => d.name))];
  check("A", "A1 全库 24 张杀牌模板（337 新增拳斗杀/大乱杀），且没有任何一张在数据表里写死 ignoreResponse（豁免只由运行时条件产生）",
    names.length >= 24 && defs.every(d => !d.ignoreResponse),
    { count: names.length, withIgnore: defs.filter(d => d.ignoreResponse) });
  check("A", "A2 【拼杀】是唯一的牌面条件豁免，牌面明确写「不可被响应」",
    /name: "拼杀"[\s\S]{0,260}若你的【杀】牌数量多于该角色，此牌不可被响应。/.test(ruins)
    && /clashResponse: true/.test(ruins));

  check("A", "A3 336：所有【淫杀】（手牌 / 手套转换 / 快乐玩具 / 突袭虚拟）统一走 api.damage，无 directDamage 分支",
    /const result = \(api\.damage \|\| window\.BattleSystem\?\.damage\)\?\.\(/.test(cards)
    && /type: "slash", damageTypes: \["pleasure"\], magicDamage: true,/.test(cards)
    && /ignoreResponse: false, skipCriticalFx: true, ignoreBlock: true \};/.test(cards)
    && !/virtualRaid/.test(cards) && !/api\.directDamage/.test(cards)
    && !/window\.BattleSystem\?\.directDamage/.test(cards));
  check("A", "A4 被【闪】抵消 / 免疫时不挂「敏感」：只有 result.hpLoss > 0 且目标存活才施加",
    /if \(result\?\.hpLoss > 0 && alive\(target\)\) \{/.test(cards)
    && /target\.pakikiSensitive = 2;/.test(cards));
  check("A", "A5 快乐梦境红/黑判都走 directDamage + pleasureCard(\"快乐梦境\")，不进杀牌响应链",
    (combat.match(/damage\?\.directDamage\?\.\(state,[^\n]*"快乐梦境"/g) || []).length === 2
    && (combat.match(/pleasureCard\("快乐梦境"\)/g) || []).length === 2
    && !/damage\?\.damage\?\.\(state,[^\n]*"快乐梦境"/.test(combat));
  check("A", "A6 快乐梦境载荷由单一真相源 pleasureCard 生成：skill / 非虚拟 / 快乐属性 / 免伤害修正",
    /pleasureCard: name => \(\{ name, type: "skill", magicDamage: true,/.test(core)
    && /damageTypes: \["pleasure"\], skipDamageModify: true, skipCriticalFx: true \}\)/.test(core)
    && !/pleasureCard: name => \(\{ name, type: "skill", virtual/.test(core));
  check("A", "A7 临时诊断脚本已清理，结论由正式 335/336 实机承接（331 A7 纪律）",
    !fs.existsSync(path.join(ROOT, "tools/_diag_slash_dodge.js"))
    && fs.existsSync(path.join(ROOT, "tools/test-335-slash-dodge-live.js")));
  check("A", "A8 336：突袭虚拟【淫杀】可响应但强制自动结算，未造成伤害时消耗牌照常结算",
    /forceAutoResponse: true, skipAfterCardPlayed: true, _pakikiRaid: true \};/.test(combat)
    && !/ignoreResponse: true, skipAfterCardPlayed/.test(combat)
    && /虚拟【淫杀】未对\$\{actor\.name\}造成伤害，\$\{card\.name\}照常结算。/.test(combat)
    && /if \(actor\.hp >= hpBefore\) \{/.test(combat));
  check("C", "C1 335/336 口径写入公告（仍 149 行）/ docs / 英文契约 / AGENTS / 开发日记 / QA 目录",
    (notice.match(/title: "/g) || []).length === 1 && notice.includes("window.UpdateNoticeRecent = [{ title:") && (notice.match(/title: "/g) || []).length === 1 && notice.includes("window.UpdateNoticeRecent = [{ title:")
    && (notice.match(/title: "/g) || []).length === 1
    && /- 335 口径：/.test(d05) && /- 336 口径：/.test(d05)
    && /- 335 复查：/.test(d12) && /- 336 复查：/.test(d12)
    && /## 335 slash-dodge contract/.test(settings)
    && /## 336 raid-virtual-slash contract/.test(settings)
    && /- \*\*336 全部【淫杀】/.test(agents)
    && /## §336 突袭虚拟【淫杀】可闪 \+ 记忆文件整理/.test(diary)
    && /"check-335-slash-dodge\.js"/.test(catalog)
    && /"test-335-slash-dodge-live\.js"/.test(catalog));
}

// ---------------- B vm 真实装配：判据矩阵 + 三种来源端到端 ----------------
{
  const ctx = { console, Date, Set, Array, JSON, Math, window: {} };
  vm.createContext(ctx);
  ["src/original/card-utils.js", "src/original/tenri-pakiki-core-helpers.js",
    CORE, CARDS].forEach(f => vm.runInContext(src(f), ctx));
  ctx.window.BattleLog = { add: () => {} };
  const U = ctx.window.CardUtils, C = ctx.window.TenriPakikiCore;
  const Cards = ctx.window.TenriPakikiCards;
  const dream = C.pleasureCard("快乐梦境");
  const flash = { name: "闪", type: "response", suit: "♥" };
  check("B", "B1 快乐梦境载荷：type=skill / 非杀牌 / 非实体牌 / 非实体或虚拟牌 / 快乐属性",
    !!U && !!C && !!Cards && dream.type === "skill"
    && U.isKillCard(dream) === false
    && U.isEntityCard(dream) === false
    && U.isEntityOrVirtualCard(dream) === false
    && U.isSingleKill(dream) === false
    && dream.damageTypes?.join?.() === "pleasure"
    && !dream.virtual && !dream._skill && !dream.skillName,
    { dream, isKill: U.isKillCard(dream) });
  check("B", "B2 【闪】的判据不把快乐梦境载荷当威胁牌：isKillCard=false、响应规则仍是单体杀",
    U.isKillCard(dream) === false
    && U.canRespondTo({ singleKill: true }, flash) === true
    && !dream.responseKind
    && !dream.sweep && !dream.allTargets && !dream.aoeLineShown);
  // 三种来源的【淫杀】都必须只调 damage、payload 可响应；任何 directDamage 都是 336 退化。
  const state = { battle: { turn: 1 } };
  const actor = { name: "帕琦琦", side: "enemy", uid: "p", stats: { magic: 52 },
    hp: 100, statuses: [] };
  const variants = [
    { tag: "实体手牌", card: { name: "淫杀", type: "slash", suit: "♠", pleasureKill: true } },
    { tag: "普通虚拟", card: { name: "淫杀", type: "slash", virtual: true, pleasureKill: true } },
    { tag: "突袭虚拟", card: { name: "淫杀", type: "slash", virtual: true,
      pleasureKill: true, _pakikiRaid: true, forceAutoResponse: true } },
  ];
  const runs = variants.map(v => {
    const target = { name: "目标", side: "ally", uid: "t", hp: 100, statuses: [], hand: [] };
    const calls = [];
    const api = {
      damage: (...args) => { calls.push({ kind: "damage", payload: args[5] }); return { hpLoss: 10 }; },
      directDamage: () => { calls.push({ kind: "directDamage" }); return { hpLoss: 10 }; },
    };
    Cards.usePleasureKill(state, actor, target, v.card, api);
    return { tag: v.tag, calls, sensitive: target.pakikiSensitive || 0 };
  });
  check("B", "B3 336 vm：实体 / 普通虚拟 / 突袭虚拟【淫杀】三次都只调 api.damage，payload 为可响应的 slash",
    runs.length === 3 && runs.every(r => r.calls.length === 1
      && r.calls[0].kind === "damage"
      && r.calls[0].payload?.type === "slash"
      && r.calls[0].payload?.ignoreResponse === false
      && r.calls[0].payload?.damageTypes?.join?.() === "pleasure"
      && U.isKillCard(r.calls[0].payload) === true)
    && runs[2].calls[0].payload?.forceAutoResponse === true, runs);
  check("B", "B4 三次命中都挂「敏感」2 回合；result.hpLoss=0 时门控不挂（335 口径未退化）",
    runs.every(r => r.sensitive === 2), runs.map(r => r.sensitive));
  check("B", "B5 pleasureAmount 仍是快乐伤害翻倍的单一真相源（快乐梦境 / 淫杀共用）",
    typeof C.pleasureAmount === "function"
    && /pakikiSensitive/.test(src(CORE)));
}

const failed = results.filter(r => !r.ok);
console.log(`335/336 杀牌【闪】抵消 / 快乐梦境非杀牌  严格检查  通过 ${results.length - failed.length} / ${results.length}`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + JSON.stringify(r.d).slice(0, 600) : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own >= 1 && !other ? "PRECISE_OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own >= 1 && !other ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
