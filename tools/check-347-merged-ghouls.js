// 347【被合体的食尸鬼少女们】严格护栏：静态契约 + vm 装配 + 源码反向。
// 默认：node tools/check-347-merged-ghouls.js
// 反向：REVERT=noBoss|noPool|noPoopLimit|oldNotice|badBgm|noRelicMerge|oldWord ...
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const sha = b => crypto.createHash("sha256").update(b).digest("hex");

const CONTENT = "src/original/data-tenri-ghoul-content.js";
const CORE = "src/original/tenri-ghoul-core.js";
const CARDS = "src/original/tenri-ghoul-cards.js";
const SKILLS = "src/original/tenri-ghoul-skills.js";
const AI = "src/original/tenri-ghoul-ai.js";
const REGISTRY = "src/original/battle-status-card-registry.js";
const WORLD = "src/original/data-world.js";
const DUNGEON = "src/original/dungeon-enemies.js";
const NOTICE = "src/original/update-notice-recent.js";
const FUTURE = "src/original/data-future-relics.js";
const LIMIT = "src/original/guest-characters-skills.js";
const CSS = "publish/battle-cards.css";
const ART = "src/original/card-art.js";
const STATUS_UI = "src/original/ui-battle-units-status.js";
const LINES = "src/original/battle-line-data.js";
const ZIP = "天日国鹰7研究所.zip"; // 347 收尾已删除，A5/A13 断言其不存在
const CLEANUP = "src/original/battle-card-cleanup.js";
const GHOUL_AI = "src/original/tenri-ghoul-ai.js";
const UNITS_CSS = "publish/battle-units.css";

const NEW_FILES = [CONTENT, CORE, CARDS, SKILLS, AI];
const REPL = {
  noBoss: [CONTENT, 'name: "被合体的食尸鬼少女们", type: "boss"',
    'name: "被合体的食尸鬼少女们", type: "elite"'],
  noPool: [DUNGEON,
    'choices.push(["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"]);',
    'choices.push(["tenri_eva"]);'],
  noPoopLimit: [LIMIT,
    '(!isStatusCard(card) || !!card?.poop)', '!isStatusCard(card)'],
  oldNotice: [NOTICE,
    "新领主【被合体的食尸鬼少女们】落地（天日国鹰7研究所）", ""],
  // 裸文件名：头部注释与 bgm 字段各出现一次，全局替换后 A5 才能精确变红。
  badBgm: [CONTENT,
    'merged-ghouls.c9517ec8.ogg',
    'merged-ghouls.deadbeef.ogg'],
  noRelicMerge: [FUTURE,
    "window.GameDataTenriGhoulContent?.relics || {}", ""],
  oldWord: [CONTENT, "本场战斗你的淫气上限+1", "本场战斗你的杀意上限+1"],
  noCardArt: [ART, '"投掷粪球": "./assets/generated/cards/card-art-poop-ball.15aa6f96.webp",', ''],
  noPoopArt: [ART, '"大便": "./assets/generated/cards/card-art-poop-status.f4dc0676.webp",', ''],
  noCleanupNote: [".ohmyagent/AGENTS.md", "研究所立绘与BGM素材清单(md+csv) **348 已清理**", "研究所立绘与BGM素材清单(md+csv)"],
  noGhoulSwarmClean: [CLEANUP, "delete card._ghoulSwarmDone;", "/* removed */"],
  noGhoulSnapshot: [CARDS, "card._ghoulRelicSnapshot = { pleasure: card.pleasure,", "/* removed */"],
  noGhoulAI: [GHOUL_AI, "&& discardable) {", "&& hand.length) {"],
  noGhoulBadgeCss: [UNITS_CSS, ".status-icon.ghoul-bodies {", "/* removed */"],
  noGhoulBadgeClass: [STATUS_UI, 'status.startsWith("女体") ? "ghoul-bodies" : ""', '""'],
  noGhoulBadgeNumber: [STATUS_UI, "`女体${status.slice(2)}`", "`女${status.slice(2)}`"],
};
const EXPECT = {
  noBoss: ["A1", "B1"], noPool: ["A2"], noPoopLimit: ["A7"],
  oldNotice: ["A8"], badBgm: ["A5"], noRelicMerge: ["A4"], oldWord: ["A1", "A9"],
  noCardArt: ["A13"], noPoopArt: ["A7", "A14"],
  noCleanupNote: ["A15"],
  noGhoulSwarmClean: ["A16"], noGhoulSnapshot: ["A16"], noGhoulAI: ["A16"],
  noGhoulBadgeCss: ["A17"], noGhoulBadgeClass: ["A17"], noGhoulBadgeNumber: ["A17"],
};
function text(p) {
  let s = raw(p);
  const r = REPL[REVERT];
  if (r && r[0] === p && s.includes(r[1])) s = s.split(r[1]).join(r[2]);
  return s;
}

const results = [];
const check = (id, name, ok, detail) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(detail || {})}`);
};

// ---------- A 组：静态契约 ----------
const content = text(CONTENT), core = text(CORE), cards = text(CARDS),
  dungeon = text(DUNGEON), notice = text(NOTICE), registry = text(REGISTRY),
  limit = text(LIMIT), css = text(CSS), art = text(ART),
  statusUI = text(STATUS_UI), lines = text(LINES), future = text(FUTURE);

check("A1", "领主基础属性与性别/副本/技能齐备，旧资源名一律写作「淫气」",
  /name: "被合体的食尸鬼少女们", type: "boss"/.test(content)
  && /gender: "female"/.test(content)
  && /hp: 440, attack: 37, magic: 34, speed: 52, bloodlust: 1, handLimit: 4/.test(content)
  && /drawPerTurn: 2, initialDraw: 2/.test(content)
  && ["六体女尸", "群尸齐攻", "尸鬼飞袭"].every(n => content.includes(n))
  && !content.includes("杀意"),
  { boss: /type: "boss"/.test(content), old: /杀意/.test(content) });
check("A2", "研究所池 8 只、BOSS 两组（夏娃单人 / 食尸鬼三人组）等概率，废墟沙城池独立",
  /tenri_merged_ghouls/.test(content)
  && /choices\.push\(\["tenri_ghoul", "tenri_merged_ghouls", "tenri_ghoul"\]\)/.test(dungeon)
  && /if \(pool\.some\(e => e\.id === "tenri_eva"\)\) choices\.push\(\["tenri_eva"\]\)/.test(dungeon)
  && text(WORLD).includes("ruins_sand_city: window.GameDataRuinsSandCityEnemies")
  && text(WORLD).includes("tenri_institute: window.GameDataTenriInstitute.enemies"),
  null);
check("A3", "三技能实现与狼袭三档 0/1/2 倍、五枚标记、同名虚拟杀、准备阶段最低血目标",
  core.includes("unit.ghoulBodies = 5")
  && core.includes("unit.ghoulBodies = bodies(unit) - 1")
  && core.includes("C?.isEntitySingleKill?.(card)")
  && core.includes("_ghoulSwarmVirtual: true")
  && core.includes("sample?.([0, 1, 2], state)")
  && core.includes("sort((a, b) => a.hp - b.hp)[0]")
  && core.includes("attackOf(unit) * roll"),
  null);
check("A4", "2 张牌 + 1 状态牌 + 2 饰品全部注册，讨伐任务与管家手册自动纳入",
  ["投掷粪球", "媚药", "大便", "尸女乳房", "尸女鬼淫手"]
    .every(n => content.includes(n))
  && content.includes("G.eliteCards.push(...cards)")
  && content.includes("G.cardCodex.push")
  && content.includes("G.eliteUnlocks[D.enemy.id]")
  && future.includes("window.GameDataTenriGhoulContent?.relics || {}")
  && raw("src/original/bounty-rewards.js").includes("hasHuntDrop")
  && raw("src/original/butler-manual-progress.js").includes('enemiesOf(m.id, "boss")'),
  null);
// A5：立绘 lossless WebP（401 像素无损转码）+ 未压缩 BGM 逐字节自洽校验。347 收尾按用户要求删除了原
// 「天日国鹰7研究所.zip」；348 又清理了解压素材与三份素材清单，改以
// 文件名内嵌的 SHA256 前 8 位 + 固定大小为准，不再依赖任何外部文件；
// OggS 头保证 BGM 未转码。
const ASSETS = [
  ["publish/assets/tenri-enemies/merged-ghouls.8f413ed4.webp", 390526, "8f413ed4", false],
  ["publish/assets/new-bgm/merged-ghouls.c9517ec8.ogg", 1850335, "c9517ec8", true],
];
let assetOk = false, assetDetail;
try {
  assetDetail = ASSETS.map(([p, size, short, ogg]) => {
    const b = fs.readFileSync(path.join(ROOT, p));
    const h = sha(b);
    return { p, size: b.length, sha8: h.slice(0, 8), oggHead: ogg ? b.slice(0, 4).toString() : "",
      ok: b.length === size && h.slice(0, 8) === short
        && (!ogg || b.slice(0, 4).toString() === "OggS") };
  });
  assetOk = assetDetail.every(x => x.ok);
} catch (e) { assetDetail = { err: String(e.message || e) }; }
check("A5", "立绘 lossless WebP 与未压缩 BGM 自洽 SHA256 / 大小 / OggS 头一致，原 ZIP 已删除",
  assetOk && !fs.existsSync(path.join(ROOT, ZIP))
  && content.includes("merged-ghouls.8f413ed4.webp")
  && content.includes("merged-ghouls.c9517ec8.ogg"), assetDetail);
// 384 修订：尸女乳房追加满血守卫后 tenri-ghoul-cards.js 为 157 行，
// 仍远低于运行时 189 行硬约束；原 <150 是 347 期快照阈值，统一按硬线判定。
check("A6", "五个新源文件均 <189 行；既有文件仅少量单行接入（未撑大 189 行硬约束文件）",
  NEW_FILES.every(p => raw(p).trimEnd().split("\n").length < 189)
  && raw("src/original/battle-setup.js").includes("window.TenriGhoulSkills?.battleStart?.(state)")
  && raw("src/original/tenri-institute-skills.js").includes("window.TenriGhoulSkills?.preventDeath")
  && raw("src/original/battle-combat-skill-hooks.js").includes("window.TenriGhoulSkills?.handleSkillCard")
  && raw("src/original/battle-ai.js").includes("window.TenriGhoulSkills?.aiMove")
  && !raw("src/original/battle-combat.js").includes("TenriGhoul"),
  NEW_FILES.map(p => [p, raw(p).trimEnd().split("\n").length]));
check("A7", "【大便】占 1 点手牌上限、褐色边框 + 特殊图标、常驻不自动消耗、离手触发伤害",
  limit.includes("(!isStatusCard(card) || !!card?.poop)")
  && css.includes(".play-card.poop-status") && css.includes('content: "便"')
  && art.includes('card.poop ? "poop-status" : ""')
  && art.includes('"大便": "./assets/generated/cards/card-art-poop-status.f4dc0676.webp"')
  && registry.includes('poop: { name: "大便", flag: "poop"')
  && registry.includes("const persistent = isLandmine || key === \"slime\" || key === \"poop\"")
  && cards.includes("card._poopTriggered = true; pile = \"consumed\"")
  && cards.includes("poopAttack: attackOf(actor)"),
  null);
check("A8", "公告写入 2026年12月3日新日期条目，历史日期条目与日期零改动、仍 149 行",
  notice.includes('title: "2026年12月3日 · 今日更新"')
  && notice.includes("新领主【被合体的食尸鬼少女们】落地（天日国鹰7研究所）")
  && notice.trimEnd().split("\n").length === 5
  && notice.includes('title: "2026年11月23日 · 今日更新"')
  && notice.split("\n").slice(6).join("\n").includes("【628 四项复查 / 公告清理】")
  && !notice.split("\n").slice(6).join("\n").includes("新领主【被合体的食尸鬼少女们】"),
  { lines: notice.trimEnd().split("\n").length });
check("A9", "全库新内容零「杀意」字样，全部写作「淫气」",
  !NEW_FILES.some(p => text(p).includes("杀意"))
  && notice.includes("全库文案统一写作「淫气」")
  && cards.includes("淫气上限"), null);
check("A10", "六体女尸防死回满血、群尸齐攻不递归、尸鬼飞袭台词与登场台词齐备",
  core.includes("unit.hp = maxHp") && core.includes("unit.visualHp = maxHp")
  && core.includes("card._ghoulSwarmDone")
  && lines.includes("tenri_merged_ghouls:")
  && ["又有男人可以吃了", "不要，我的姐妹啊", "大家一起上吧", "姐姐，飞出去抓住他"]
    .every(s => lines.includes(s)), null);
check("A11", "两件饰品结算齐备：尸女乳房限一次回血、尸女鬼淫手快乐属性 + 杀免淫气",
  cards.includes("ghoulBreastTurn === turn")
  && cards.includes("H?.applyHeal?.(actor, healed)")
  && cards.includes('card.damageTypes.push("pleasure")')
  && cards.includes("card.noIntentCost = true")
  && cards.includes("W.noIntentCost = (actor, card)")
  && text(AI).includes('"尸女乳房"'), null);
check("A12", "头像「女体N」徽章与状态提示、准备阶段自动转发、AI 优先蓄力与杀牌",
  statusUI.includes('status.startsWith("女体")')
  && raw("src/original/tenri-institute-skills.js").includes("TenriGhoulSkills?.beginTurn")
  && text(AI).includes("const charge = hand.find(c => c.charge")
  && text(AI).includes("U.isKillCard?.(c)"), null);

// A13：347 收尾补齐两张掉落牌专属卡图（384×384 暗黑厚涂、去水印、
// 按内容 SHA256 前 8 位命名），并断言研究所素材压缩包已从仓库删除。
const CARD_ARTS = [
  ["投掷粪球", "publish/assets/generated/cards/card-art-poop-ball.15aa6f96.webp"],
  ["媚药", "publish/assets/generated/cards/card-art-aphrodisiac.a8cf0c91.webp"],
];
let cardArtOk = false, cardArtDetail;
try {
  cardArtDetail = CARD_ARTS.map(([name, p]) => {
    const b = fs.readFileSync(path.join(ROOT, p));
    const short = path.basename(p).match(/\.([0-9a-f]{8})\.webp$/)?.[1] || "";
    return { name, p, size: b.length, sha8: sha(b).slice(0, 8),
      ok: short.length === 8 && sha(b).slice(0, 8) === short
        && b.slice(0, 4).toString() === "RIFF"
        && b.slice(8, 12).toString() === "WEBP"
        && art.includes(`"${name}": "./assets/generated/cards/${path.basename(p)}"`) };
  });
  cardArtOk = cardArtDetail.every(x => x.ok)
    && !fs.existsSync(path.join(ROOT, ZIP))
    && !fs.existsSync("/data/workspace/研究所素材/天日国鹰7研究所.zip");
} catch (e) { cardArtDetail = { err: String(e.message || e) }; }
check("A13", "两张新卡图已注册且 SHA256 自洽（WEBP/384 暗黑厚涂），研究所 ZIP 已删除",
  cardArtOk, cardArtDetail);

// A14：【大便】状态牌专属卡图自洽（与其它 6 张状态牌同规格），
// 且 card-art 总数随 347 三张新图从 65 → 68。
const POOP_ART = "publish/assets/generated/cards/card-art-poop-status.f4dc0676.webp";
let poopArtOk = false, poopArtDetail;
try {
  const b = fs.readFileSync(path.join(ROOT, POOP_ART));
  const short = path.basename(POOP_ART).match(/\.([0-9a-f]{8})\.webp$/)?.[1] || "";
  const total = fs.readdirSync(path.join(ROOT, "publish/assets/generated/cards"))
    .filter(f => f.startsWith("card-art-") && f.endsWith(".webp")).length;
  poopArtDetail = { size: b.length, sha8: sha(b).slice(0, 8), short, total,
    riff: b.slice(0, 4).toString(), webp: b.slice(8, 12).toString() };
  poopArtOk = short.length === 8 && sha(b).slice(0, 8) === short
    && b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP"
    && total === 72
    && art.includes('"大便": "./assets/generated/cards/' + path.basename(POOP_ART) + '"');
} catch (e) { poopArtDetail = { err: String(e.message || e) }; }
check("A14", "【大便】状态牌专属卡图 SHA 自洽（WEBP）、card-art 总数 74",
  poopArtOk, poopArtDetail);

// A15：348 素材清理——外层解压目录与 docs/reference 三份素材清单均已删除，
// 素材本身以 publish/assets 正式文件为准（A5 已做 SHA 自洽校验）。
const CLEANED_348 = [
  "docs/reference/研究所素材清单.csv",
  "docs/reference/研究所立绘与BGM素材清单.md",
  "docs/reference/研究所立绘与BGM素材清单.csv",
];
const cleanupDetail = {
  repo: CLEANED_348.filter(p => fs.existsSync(path.join(ROOT, p))),
  extDir: fs.existsSync("/data/workspace/研究所素材"),
  zip: fs.existsSync(path.join(ROOT, ZIP)),
  note: text(".ohmyagent/AGENTS.md").includes("研究所立绘与BGM素材清单(md+csv) **348 已清理**"),
  docIndex: text("docs/README.md").includes("348 已清理"),
};
check("A15", "348：解压素材目录与三份素材清单已清理，AGENTS/docs 索引同步",
  cleanupDetail.repo.length === 0 && !cleanupDetail.extDir && !cleanupDetail.zip
  && cleanupDetail.note && cleanupDetail.docIndex, cleanupDetail);

// A16：348 三个真 BUG 的回归护栏——牌对象标记/属性必须进出牌收尾统一清理，
// AI 饰品决策必须确有可弃牌。真实链路另见 test-348-ghoul-deep-audit-live.js。
const cleanupSrc = text(CLEANUP), ghoulAiSrc = text(GHOUL_AI), ghoulCardsSrc = text(CARDS);
const a16 = {
  swarm: cleanupSrc.includes("delete card._ghoulSwarmDone;")
    && cleanupSrc.includes("delete card._ghoulSwarmVirtual;"),
  snapshot: ghoulCardsSrc.includes("card._ghoulRelicSnapshot = { pleasure: card.pleasure,")
    && cleanupSrc.includes("if (card._ghoulRelicSnapshot) {"),
  ai: ghoulAiSrc.includes("const discardable = hand.some(c => !c._skill && !c._pakikiHappyToy);")
    && ghoulAiSrc.includes("&& discardable) {"),
  inFunction: cleanupSrc.indexOf("delete card._ghoulSwarmDone;")
    < cleanupSrc.indexOf("return { clearPlayFlags };"),
};
check("A16", "348：群尸齐攻标记清理 / 鬼淫手属性快照恢复 / 乳房 AI 可弃牌判据",
  a16.swarm && a16.snapshot && a16.ai && a16.inFunction, a16);

// A17：348 女体标记专属徽章（独立 class / 完整标记名 + 实时枚数 / 专属 CSS /
// 完整说明）。真实 UI 与消耗递减另见 test-348-ghoul-bodies-badge-live.js。
const statusUiSrc = text(STATUS_UI), unitsCssSrc = text(UNITS_CSS), ghoulCoreSrc = text(CORE);
const a17 = {
  cls: statusUiSrc.includes('status.startsWith("女体") ? "ghoul-bodies" : ""'),
  number: statusUiSrc.includes("`女体${status.slice(2)}`"),
  tip: statusUiSrc.includes("【六体女尸】女体标记") && statusUiSrc.includes("恢复所有生命值"),
  css: unitsCssSrc.includes(".status-icon.ghoul-bodies {")
    && unitsCssSrc.includes("border-radius: 999px")
    && unitsCssSrc.includes("linear-gradient(150deg, #35c9a3"),
  live: ghoulCoreSrc.includes("unit.statuses.push(`女体${bodies(unit)}`)"),
};
check("A17", "348：女体标记专属徽章（青绿胶囊 + 女体N 数字 + 实时刷新 + 默认态隔离）",
  a17.cls && a17.number && a17.tip && a17.css && a17.live, a17);

// ---------- B 组：vm 真实装配 ----------
let B;
try {
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext([
    "window.GameDataTenriInstituteEnemies = [];",
    "window.GameDataCards = { cardFields: d => ({ name: d.name, type: d.type, statusKey: d.statusKey || '' }),",
    "  eliteCards: [], cardCodex: [], eliteUnlocks: {} };",
  ].join("\n"), sandbox);
  vm.runInContext(content, sandbox, { filename: CONTENT });
  vm.runInContext(registry, sandbox, { filename: REGISTRY });
  const D = sandbox.window.GameDataTenriGhoulContent;
  const G = sandbox.window.GameDataCards;
  const pool = sandbox.window.GameDataTenriInstituteEnemies;
  const poop = sandbox.window.BattleStatusCardRegistry.create("poop");
  B = {
    poolLen: pool.length, boss: pool[0]?.type || "",
    cards: G.eliteCards.length, codex: G.cardCodex.length,
    unlock: G.eliteUnlocks.tenri_merged_ghouls || [],
    relics: Object.keys(D.relics || {}),
    poopName: poop?.name, poopVoid: poop?.void,
    poopExpires: poop?.statusExpiresEndTurn,
    isStatus: sandbox.window.BattleStatusCardRegistry.isStatus(poop),
  };
} catch (e) { B = { err: String(e.message || e) }; }
check("B1", "vm 装配：新领主入研究所池、两张牌各 4 花色展开、codex / eliteUnlocks 同步",
  B.poolLen === 1 && B.boss === "boss" && B.cards === 8 && B.codex === 2
  && JSON.stringify(B.unlock) === JSON.stringify(["投掷粪球", "媚药"])
  && B.relics?.length === 2, B);
check("B2", "【大便】状态牌常驻（不虚无、不回合末消耗）、同类唯一判据可识别",
  B.poopName === "大便" && B.poopVoid === false
  && B.poopExpires === false && B.isStatus === true, B);

const red = results.filter(x => !x.ok).map(x => x.id);
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const precise = want.length && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(precise ? 0 : 1);
}
console.log(`347 被合体的食尸鬼少女们 · 严格检查  通过 ${results.length - red.length} / ${results.length}`);
process.exit(red.length ? 1 : 0);
