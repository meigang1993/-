// 【影眼组幻梦师帕琦琦】312 严格静态护栏：数据表 / 怪物池 / 素材 / 装配 / 挂点 /
// 属性 / 徽章 / 台词 / 描述副本 / 两处真 BUG 修复点，附源码级 REVERT 反向验证。
// 用法：node tools/check-tenri-pakiki-strict.js
//      REVERT=<group> node tools/check-tenri-pakiki-strict.js   # 期望只精准打红本组
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const raw = rel => fs.readFileSync(path.join(ROOT, rel), "utf8");

const REVERT = process.env.REVERT || "";
const REPL = {
  enemy: ["src/original/data-tenri-institute-enemies.js",
    '  { id: "tenri_pakiki", name: "影眼组幻梦师帕琦琦"',
    '  // removed'],
  pool: ["src/original/dungeon-enemies.js",
    'choices.push(["tenri_guard", "tenri_pakiki", "tenri_assault"]);',
    'choices.push(["tenri_pakiki"]);'],
  relicMerge: ["src/original/data-future-relics.js",
    'Object.assign(window.GameDataFutureRelics, window.GameDataTenriPakikiContent?.relics || {});',
    ''],
  cardArt: ["src/original/card-art.js",
    '"淫杀": "./assets/generated/cards/card-art-pleasure-kill.',
    '"淫杀-X": "./assets/generated/cards/card-art-pleasure-kill.'],
  pleasure: ["src/original/battle-damage-attributes.js",
    '"holy", "dark", "ice", "pleasure"]',
    '"holy", "dark", "ice"]'],
  floatCss: ["publish/battle-damage-fx.css",
    '.float-num.damage-type-pleasure::before { content: "♥ "',
    '.float-num.damage-type-pleasure::before { content: "X "'],
  badge: ["src/original/ui-battle-units-status.js",
    'status === "梦" ? "梦：',
    'status === "梦X" ? "梦：'],
  lines: ["src/original/battle-line-data.js",
    '    tenri_pakiki: {',
    '    tenri_pakiki_off: {'],
  profitAI: ["src/original/tenri-pakiki-cards.js",
    '      actor.hand ||= []; actor.discard ||= [];\n      shown.forEach(card => {',
    '      return resolvePakikiProfit(state, shown.indexOf(best));'],
  raidPre: ["src/original/tenri-pakiki-combat.js",
    '  function interceptConsume(state, actor, target, card, api = {}) {',
    '  function interceptConsume_off(state, actor, target, card, api = {}) {'],
  intercept: ["src/original/battle-combat.js",
    '    if (window.BattleCombatPakikiHooks?.intercept?.(state, actor, target, card,',
    '    if (false) {'],
  prepare: ["src/original/battle-prepare-sequence.js",
    '        window.TenriPakikiSkills?.prepare?.(state, unit, combat.damage);',
    '        // removed prepare'],
  endPhase: ["src/original/battle-end-phase.js",
    '      () => window.TenriPakikiSkills?.endTurn?.(state, unit),',
    '      () => { window.TenriPakikiSkills?.endTurn?.(state, unit); return true; },'],
  battleStart: ["src/original/battle-setup.js",
    '    window.TenriPakikiSkills?.battleStart?.(state);',
    '    // removed battleStart'],
  // 317：aiMove 已从 characterMoves 提到通用 relicSkill 之前、改用 aiState 兜底。
  ai: ["src/original/battle-ai.js",
    '    const pakikiMove = window.TenriPakikiSkills?.aiMove?.(\n      aiState, actor, team, foes, rawHand, canPlay, context);',
    '    const pakikiMove = null;'],
  tactics: ["src/original/battle-ai-tactics.js",
    '    if (card.smallProfit) return 74 + 6 * Math.max(0, handLimit(actor) - visible(actor));',
    '    if (card.smallProfit) return 0;'],
  promptLock: ["src/original/battle-counter-triggers.js",
    '      || battle.pakikiProfitPicker || battle.pakikiGluttonyPicker',
    '      || false'],
  pickers: ["src/original/ui-battle-pickers.js",
    '  function pakikiProfitPicker(battle) {',
    '  function pakikiProfitPicker_off(battle) {'],
  overlays: ["src/original/ui-battle-overlays.js",
    '${P.pakikiProfitPicker(battle)}${P.pakikiGluttonyPicker(battle)}',
    ''],
  bindings: ["src/original/app-battle-bindings.js",
    '  document.querySelectorAll("[data-pakiki-profit]")',
    '  document.querySelectorAll("[data-pakiki-profit-off]")'],
  resolution: ["src/original/battle-resolution-actions.js",
    '    resolvePakikiProfit,\n    resolvePakikiGluttony,',
    '    // removed'],
  raidPleasure: ["src/original/tenri-pakiki-combat.js",
    '    const virtual = { name: "淫杀", type: "slash", virtual: true, noIntentCost: true,',
    '    const virtual = { name: "杀（普攻）", type: "slash", virtual: true, noIntentCost: true,'],
  raidFlag: ["src/original/tenri-pakiki-combat.js",
    '      pleasureKill: true, scale: "magic", damageTypes: ["pleasure"], magicDamage: true,',
    '      scale: "magic", damageTypes: ["pleasure"], magicDamage: true,'],
  hooksAssembly2: ["src/original/battle-combat-pakiki-hooks.js",
    '  function intercept(state, actor, target, card, api) {',
    '  function intercept_off(state, actor, target, card, api) {'],
  defeatRevert: ["src/original/battle-combat-defeat.js",
    '        cards.forEach(card => window.TenriPakikiSkills?.revertHappyToy?.(card));',
    '        // removed'],
  // 326：AI 响应模块插入 cards 与 combat 之间，锚点同步为新顺序。
  bundleOrder: ["tools/publish-bundles.json",
    '"tenri-pakiki-cards.js",\n    "tenri-pakiki-ai-response.js",\n    "tenri-pakiki-combat.js",\n    "tenri-pakiki-skills.js"',
    '"tenri-pakiki-skills.js",\n    "tenri-pakiki-combat.js",\n    "tenri-pakiki-ai-response.js",\n    "tenri-pakiki-cards.js"'],
  hooksAssembly: ["tools/publish-bundles.json",
    '"battle-combat-pakiki-hooks.js",',
    '"battle-combat-pakiki-hooks-off.js",'],
  docs: ["docs/05-怪物与怪物技能与饰品.txt",
    '神甘宁【劫营】',
    '神甘宁X'],
};
const EXPECT = {
  enemy: ["A"], pool: ["A"], relicMerge: ["B"], cardArt: ["B"],
  pleasure: ["C"], floatCss: ["C"], badge: ["C"], lines: ["D"],
  profitAI: ["E"], raidPre: ["E"], intercept: ["F"], prepare: ["F"],
  endPhase: ["F"], battleStart: ["F"], ai: ["G"], tactics: ["G"],
  promptLock: ["H"], pickers: ["H"], overlays: ["H"], bindings: ["H"],
  resolution: ["H"], defeatRevert: ["E"], bundleOrder: ["I"], docs: ["J"],
  hooksAssembly: ["I"], hooksAssembly2: ["F"],
  raidPleasure: ["E"], raidFlag: ["E"],
};
const patched = rel => {
  let s = raw(rel);
  const r = REPL[REVERT];
  if (r && r[0] === rel) {
    if (!s.includes(r[1])) throw new Error(`REVERT=${REVERT} 目标未命中：${r[1].slice(0, 70)}`);
    s = s.replace(r[1], r[2]);
  }
  return s;
};

const results = [];
const check = (group, name, ok, detail = "") => results.push({ group, name, ok: !!ok, detail });

const enemies = patched("src/original/data-tenri-institute-enemies.js");
const poolSrc = patched("src/original/dungeon-enemies.js");
const content = patched("src/original/data-tenri-pakiki-content.js");
const future = patched("src/original/data-future-relics.js");
const art = patched("src/original/card-art.js");
const attrs = patched("src/original/battle-damage-attributes.js");
const fx = patched("publish/battle-damage-fx.css");
const badge = patched("src/original/ui-battle-units-status.js");
const badgeCss = raw("publish/battle-units.css");
const lines = patched("src/original/battle-line-data.js");
const cards = patched("src/original/tenri-pakiki-cards.js");
const core = raw("src/original/tenri-pakiki-core.js");
const combat = patched("src/original/tenri-pakiki-combat.js");
const mainCombat = patched("src/original/battle-combat.js");
const hooks = patched("src/original/battle-combat-pakiki-hooks.js");
const prepare = patched("src/original/battle-prepare-sequence.js");
const endPhase = patched("src/original/battle-end-phase.js");
const setup = patched("src/original/battle-setup.js");
const ai = patched("src/original/battle-ai.js");
const tactics = patched("src/original/battle-ai-tactics.js");
const counter = patched("src/original/battle-counter-triggers.js");
const pickers = patched("src/original/ui-battle-pickers.js");
const overlays = patched("src/original/ui-battle-overlays.js");
const bindings = patched("src/original/app-battle-bindings.js");
const resolution = patched("src/original/battle-resolution-actions.js");
const defeat = patched("src/original/battle-combat-defeat.js");
const bundles = patched("tools/publish-bundles.json");
const globals = raw("src/original/runtime-globals.js");
const d05 = patched("docs/05-怪物与怪物技能与饰品.txt");
const d12 = raw("docs/12-新副本素材-废墟沙城.txt");
const en = raw("docs/original/game-settings.md");
const notice = raw("src/original/update-notice-recent.js");
const index = raw("publish/index.html");
// 348：外层解压素材与 docs/reference 下三份素材清单已清理。SHA 自洽改为
// 直接读 publish 内正式素材算 SHA256，不再依赖任何外部清单文件。
const ASSET_SHA = (rel) =>
  crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, rel))).digest("hex");
const CLEANED = [
  "docs/reference/研究所素材清单.csv",
  "docs/reference/研究所立绘与BGM素材清单.md",
  "docs/reference/研究所立绘与BGM素材清单.csv",
];

// ---------- A 数据表 / 怪物池 ----------
check("A", "A1 研究所现有 7 只怪 = 4 普通 + 2 精英 + 1 领主（337 夏娃），帕琦琦为第 2 个精英",
  (enemies.match(/\{ id: "tenri_/g) || []).length === 7
  && /id: "tenri_pakiki", name: "影眼组幻梦师帕琦琦", type: "elite"/.test(enemies)
  && /id: "tenri_eva", name: "夏娃重刃", type: "boss"/.test(enemies)
  && /gender: "female"/.test(enemies));
check("A", "A2 帕琦琦普通级基础值 540/36/44/50、淫气2、手牌3、摸牌加成3/2（实摸5/6）",
  /hp: 540, attack: 36, magic: 44, speed: 50, bloodlust: 2, handLimit: 3, drawPerTurn: 3, initialDraw: 2/.test(enemies));
check("A", "A3 三技能描述与图标（⚔️快乐梦境 / 🔵贪食之梦 / ⭐梦穴突袭）齐全",
  /\{ name: "快乐梦境", type: "active", icon: "⚔️"/.test(enemies)
  && /\{ name: "贪食之梦", type: "passive", icon: "🔵"/.test(enemies)
  && /\{ name: "梦穴突袭", type: "passive", icon: "⭐"/.test(enemies)
  && /判定阶段进行判定：若为红色牌/.test(enemies)
  && /将“食能”转移给该角色/.test(enemies)
  && /1张虚拟【淫杀】/.test(enemies));
check("A", "A4 精英节点二选一：杰明单挑 / 防爆队+帕琦琦+突击队，不再写死 elite[0]",
  /choices\.push\(\["tenri_jamin"\]\)/.test(poolSrc)
  && /choices\.push\(\["tenri_guard", "tenri_pakiki", "tenri_assault"\]\)/.test(poolSrc)
  && !/elite\[0\]/.test(poolSrc));
check("A", "A5 立绘 lossless WebP（像素逐字节一致）与 BGM 逐字节接入、SHA256 自洽（348 起清单已清理）",
  /art: "\.\/assets\/tenri-enemies\/pakiki\.34df257b\.webp"/.test(enemies)
  && /bgm: "\.\/assets\/new-bgm\/pakiki\.fc9e11ec\.ogg"/.test(enemies)
  && ASSET_SHA("publish/assets/tenri-enemies/pakiki.34df257b.webp")
     === "34df257b446dd3af214249f9c45332da1b116449e77f6135ddfcc7a6f7be2f9e"
  && ASSET_SHA("publish/assets/new-bgm/pakiki.fc9e11ec.ogg")
     === "fc9e11ecfb87bc6836301b7ca94dae516bc586762d31aeec217756e7cc7b1b6f"
  && fs.statSync(path.join(ROOT, "publish/assets/new-bgm/pakiki.fc9e11ec.ogg")).size === 2460325
  && CLEANED.every(p => !fs.existsSync(path.join(ROOT, p))));

// ---------- B 掉落内容 / 饰品 / 卡图 ----------
check("B", "B1 2 张掉落牌（淫杀 2000 / 零头小利 1300）与描述、专属卡字段",
  /name: "淫杀", enemy: "tenri_pakiki", price: 2000, type: "slash", pleasureKill: true/.test(content)
  && /name: "零头小利", enemy: "tenri_pakiki", price: 1300, type: "tactic", smallProfit: true/.test(content)
  && /快乐属性伤害翻倍/.test(content) && /展示摸牌堆顶3张牌/.test(content));
check("B", "B2 2 件饰品 + 背景原稿 + enemy 字段（讨伐/管家手册自动纳入）",
  /"淫技技师手套": \{[\s\S]{0,200}skillType: "active"/.test(content)
  && /"快乐玩具": \{/.test(content)
  && /帕琦琦是猫耳族与魅魔族混血儿/.test(content)
  && /鬼舞辻无零/.test(content)
  && (content.match(/enemy: "tenri_pakiki"/g) || []).length === 4
  && /eliteUnlocks\.tenri_pakiki/.test(content));
check("B", "B3 饰品并入 GameDataFutureRelics（hasHuntDrop / 管家手册生效）",
  /Object\.assign\(window\.GameDataFutureRelics, window\.GameDataTenriPakikiContent\?\.relics \|\| \{\}\)/.test(future));
check("B", "B4 两张 384×384 专属卡图已登记且文件在位、去水印后按内容 SHA256 命名",
  /"淫杀": "\.\/assets\/generated\/cards\/card-art-pleasure-kill\.[0-9a-f]{8}\.webp"/.test(art)
  && /"零头小利": "\.\/assets\/generated\/cards\/card-art-small-profit\.[0-9a-f]{8}\.webp"/.test(art)
  && (() => {
    const m = [...art.matchAll(/card-art-(?:pleasure-kill|small-profit)\.([0-9a-f]{8})\.webp/g)];
    return m.length === 2 && m.every(x => {
      const f = path.join(ROOT, "publish/assets/generated/cards", x[0]);
      if (!fs.existsSync(f)) return false;
      const crypto = require("crypto");
      return crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex").slice(0, 8) === x[1];
    });
  })());

// ---------- C 属性 / 飘字 / 徽章 ----------
check("C", "C1 快乐属性注册 order + names + 牌名兜底",
  /"ice", "pleasure"\]/.test(attrs) && /pleasure: "快乐"/.test(attrs)
  && /\(\?:淫杀\|快乐梦境\|梦穴突袭\|快乐\)/.test(attrs));
check("C", "C2 粉色爱心浮动数字 CSS（::before 爱心 + 暴击双心）",
  /\.float-num\.damage-type-pleasure \{ color: #ff87c8/.test(fx)
  && /\.float-num\.damage-type-pleasure::before \{ content: "♥ "/.test(fx)
  && /\.float-num\.damage-type-pleasure\.critical::before \{ content: "♥♥ "/.test(fx));
check("C", "C3 梦/食能/敏感三枚徽章：tip / text / class 三处齐备 + CSS 三色",
  /status === "梦" \? "梦：/.test(badge) && /status === "食能" \? "食能：/.test(badge)
  && /status === "敏感" \? `敏感：/.test(badge)
  && /status === "梦" \? "梦"/.test(badge) && /status === "食能" \? "食"/.test(badge)
  && /status === "敏感" \? `敏\$\{/.test(badge)
  && /dream-mark/.test(badge) && /food-mark/.test(badge) && /sensitive-mark/.test(badge)
  && /\.status-icon\.dream-mark/.test(badgeCss)
  && /\.status-icon\.food-mark/.test(badgeCss)
  && /\.status-icon\.sensitive-mark/.test(badgeCss));

// ---------- D 台词 ----------
check("D", "D1 7 条台词：登场 + 发动 + 无效 + 红 + 黑 + 贪食 + 梦穴",
  /tenri_pakiki: \{/.test(lines)
  && ["怎么不是杰明哥哥", "来吧，喵喵快乐服务开始", "我在梦境里是无敌的",
    "喵喵的穴穴服务舒服吗", "居然反抗！喵喵的穴穴你能忍耐多久",
    "可以通过梦吸食你的身体能量", "不要休息嘛，继续享受喵喵的穴穴服务"]
    .every(t => lines.includes(t)));

// ---------- E 两处真 BUG 修复点 ----------
check("E", "E1 AI 用【零头小利】自行结算，不再调 player-only picker resolver（展示牌不再凭空消失）",
  /AI 直接取价值最高的一张/.test(cards)
  && /shown\.forEach\(card => \{/.test(cards)
  && !/return resolvePakikiProfit\(state, shown\.indexOf\(best\)\)/.test(cards));
check("E", "E2 梦穴突袭改为 interceptConsume 前置拦截、虚拟【淫杀】同步、造成伤害才无效化",
  /function interceptConsume\(state, actor, target, card, api = \{\}\)/.test(combat)
  && /必须在消耗牌\*\*效果结算之前\*\*拦截/.test(combat)
  && /forceAutoResponse: true/.test(combat)
  && !/ignoreResponse: true, skipAfterCardPlayed/.test(combat)
  && /card\._pakikiVoided = true/.test(combat)
  && !/return \{ prepare, interceptCard, afterCardPlayed/.test(combat));
check("E", "E4 用户更正：梦穴突袭的虚拟牌是【淫杀】且复用淫杀结算，全库无旧牌名残留",
  /name: "淫杀", type: "slash", virtual: true/.test(combat)
  && /pleasureKill: true/.test(combat)
  && /对\$\{actor\.name\}使用1张虚拟【淫杀】/.test(combat)
  && /1张虚拟【淫杀】/.test(enemies)
  && !/欲/.test(combat.split("function interceptConsume")[1] || "")
  && (() => {
    const needle = "欲" + "杀";
    const files = [...fs.readdirSync(path.join(ROOT, "src/original"))
      .map(f => path.join(ROOT, "src/original", f)),
      ...["docs/05-怪物与怪物技能与饰品.txt", "docs/12-新副本素材-废墟沙城.txt",
        "docs/original/game-settings.md", "docs/开发日记.md",
        ".ohmyagent/AGENTS.md", "src/original/update-notice-recent.js"]
        .map(f => path.join(ROOT, f))];
    return files.filter(f => f.endsWith(".js") || f.endsWith(".txt")
      || f.endsWith(".md")).every(f => !fs.existsSync(f)
      || !raw(path.relative(ROOT, f).split(path.sep).join("/")).includes(needle));
  })());
check("E", "E3 快乐玩具转换牌在 useCard finally 与阵亡弃牌前还原（牌库不污染）",
  /window\.BattleCombatPakikiHooks\?\.revert\?\.\(state, actor, target, card\)/.test(mainCombat)
  && /cards\.forEach\(card => window\.TenriPakikiSkills\?\.revertHappyToy\?\.\(card\)\)/.test(defeat)
  && /function revertHappyToy/.test(cards));

// ---------- F 战斗挂点 ----------
// 337：两个技能卡分发块整体搬进 battle-combat-skill-hooks.js（严格转发聚合层），
// 主文件改为单点调用；pakiki 的 intercept / beforeCardPlayed / revert 三处挂点不变。
check("F", "F1 resolveCard 四处挂点经 hooks 模块接入（技能卡分发走 337 聚合层，主文件 ≤189 行）",
  /window\.BattleCombatPakikiHooks\?\.intercept\?\.\(state, actor, target, card,/.test(mainCombat)
  && /window\.BattleCombatSkillHooks\?\.handleSkillCard\?\.\(/.test(mainCombat)
  && /BattleCombatPakikiHooks\.handleSkillCard/.test(raw("src/original/battle-combat-skill-hooks.js"))
  && /BattleCombatEvaHooks\?\.handleSkillCard/.test(raw("src/original/battle-combat-skill-hooks.js"))
  && mainCombat.split("\n").length <= 189
  && /window\.BattleCombatPakikiHooks\?\.beforeCardPlayed\?\./.test(mainCombat)
  && /window\.BattleCombatPakikiHooks\?\.revert\?\./.test(mainCombat)
  && /s\.interceptCard\?\.\(state, actor, target, card\)/.test(hooks)
  && /s\.interceptConsume\?\./.test(hooks)
  && /function intercept\(state, actor, target, card, api\)/.test(hooks));
check("F", "F2 准备阶段梦判定 / 结束阶段食能（透传 false 挂起）/ 战斗开始食能",
  /window\.TenriPakikiSkills\?\.prepare\?\.\(state, unit, combat\.damage\)/.test(prepare)
  && /\(\) => window\.TenriPakikiSkills\?\.endTurn\?\.\(state, unit\),/.test(endPhase)
  && /window\.TenriPakikiSkills\?\.battleStart\?\.\(state\)/.test(setup));
check("F", "F3 “梦”无效化不要求牌仍在手牌（重放牌/转换牌/虚拟牌都拦）",
  /不要求牌仍在手牌/.test(combat)
  && !/\(actor\.hand \|\| \[\]\)\.includes\(card\) && !card\.virtual/.test(combat));
check("F", "F4 登场台词只由 BattleLineIntro 播一次，battleStart 不重复写战报",
  /登场台词由 BattleLineIntro/.test(core)
  && !/log\(state, `\$\{pakiki\.name\}：“入侵者/.test(core));

// ---------- G AI ----------
// 317 英雄级修复：aiMove 从 characterMoves 提到通用 relicSkill 之前
// （否则自带的【淫技技师手套】饰品技能会把快乐梦境全挤掉），并用 aiState 兜底。
check("G", "G1 帕琦琦专属 aiMove 抢在通用 relicSkill 之前、只出现一次、aiState 兜底",
  /const pakikiMove = window\.TenriPakikiSkills\?\.aiMove\?\.\(/.test(ai)
  && /window\.state\?\.battle === battle \? window\.state : \{ battle \}/.test(ai)
  && ai.indexOf("const pakikiMove") < ai.indexOf("const relicSkill = skillMove")
  && (ai.match(/TenriPakikiSkills\?\.aiMove/g) || []).length === 1
  && /dreamPick\(actor\)\.length >= 4/.test(core) && /pakikiHappyDream: true/.test(core));
check("G", "G2 零头小利/淫技技师手套补评分分支且跨过 70 门槛、targetless 指向自己",
  /if \(card\.smallProfit\) return 74 \+/.test(tactics)
  && /if \(card\.pakikiGlove\) \{/.test(tactics)
  && /if \(card\.smallProfit\) return actor;/.test(tactics)
  && /if \(card\.pakikiGlove\) return ctx\.targetByPolicy\(foes\) \|\| ctx\.alive\(foes\)\.slice\(0, 1\)\[0\]/.test(tactics)
  && !/\|\| aliveFoes\[0\]/.test(tactics));

// ---------- H 弹窗 / 恢复链 ----------
check("H", "H1 两个 picker 进 hasPromptLock + 两个 UI 函数 + overlays + 绑定 + resolution",
  /battle\.pakikiProfitPicker \|\| battle\.pakikiGluttonyPicker/.test(counter)
  && /function pakikiProfitPicker\(battle\)/.test(pickers)
  && /function pakikiGluttonyPicker\(battle\)/.test(pickers)
  && /pakikiProfitPicker, pakikiGluttonyPicker/.test(pickers)
  && /\$\{P\.pakikiProfitPicker\(battle\)\}\$\{P\.pakikiGluttonyPicker\(battle\)\}/.test(overlays)
  && /data-pakiki-profit\]/.test(bindings)
  && /data-pakiki-gluttony\]/.test(bindings)
  && /data-pakiki-gluttony-skip/.test(bindings)
  && /resolvePakikiProfit,\n    resolvePakikiGluttony,/.test(resolution));
check("H", "H2 贪食之梦解决后走 continueAfterInterruptedActions 重入 endPhase（310 火箭筒同口径）",
  /await manualFlow\.continueAfterInterruptedActions\(state, onStep, current\)/.test(resolution)
  && /state\.battle\.pakikiGluttonyPicker = \{/.test(core)
  && /return false;/.test(core));

// ---------- I 装配 / 版本 ----------
check("I", "I1 bundles.json 顺序 core→cards→combat→skills；326 AI 响应模块排在 combat/skills 之前",
  ["tenri-pakiki-core.js", "tenri-pakiki-cards.js", "tenri-pakiki-combat.js",
    "tenri-pakiki-skills.js"].every((f, i, arr) => i === 0
      || bundles.indexOf(`"${f}"`) > bundles.indexOf(`"${arr[i - 1]}"`))
  && bundles.indexOf('"tenri-pakiki-ai-response.js"') > bundles.indexOf('"tenri-pakiki-cards.js"')
  && bundles.indexOf('"tenri-pakiki-ai-response.js"') < bundles.indexOf('"tenri-pakiki-combat.js"')
  && /"data-tenri-pakiki-content\.js"/.test(bundles));
check("I", "I3 hooks 模块登记 bundles / runtime-globals，且排在 battle-combat.js 之前",
  /"battle-combat-pakiki-hooks\.js"/.test(bundles)
  && /BattleCombatPakikiHooks/.test(globals)
  && bundles.indexOf('"battle-combat-pakiki-hooks.js"') < bundles.indexOf('"battle-combat.js"')
  && /window\.BattleCombatPakikiHooks/.test(hooks));

check("I", "I2 runtime-globals 登记 5 个全局名；版本戳 >=312；公告仍 149 行",
  ["TenriPakikiCore", "TenriPakikiCards", "TenriPakikiCombat",
    "TenriPakikiSkills", "GameDataTenriPakikiContent"].every(k => globals.includes(k))
  && (() => { const m = index.match(/20260915-(\d{3})/); return !!m && Number(m[1]) >= 312; })()
  && !index.includes("20260915-311")
  && notice.trimEnd().split("\n").length === 149
  && notice.includes("312 新增研究所第二个精英"));

// ---------- J 描述副本 ----------
check("J", "J1 docs/05 / docs/12 / game-settings 英文副本四处同步",
  /影眼组幻梦师帕琦琦/.test(d05) && /影眼组幻梦师帕琦琦/.test(d12)
  && /Shadow-Eye Dreamweaver Pakiki/.test(en)
  && /神甘宁【劫营】/.test(d05) && /神甘宁/.test(en)
  && /粉色爱心/.test(d05) && /pink heart floating numbers/.test(en));

const failed = results.filter(r => !r.ok);
const title = "影眼组幻梦师帕琦琦 · 312 严格检查";
console.log(`${title}  通过 ${results.length - failed.length} / ${results.length}（${new Set(results.map(r => r.group)).size} 组）`);
failed.forEach(r => console.log(`  ❌ ${r.group} ${r.name}${r.detail ? " — " + r.detail : ""}`));
if (REVERT) {
  const expected = new Set(EXPECT[REVERT] || []);
  const own = failed.filter(r => expected.has(r.group)).length;
  const other = failed.filter(r => !expected.has(r.group)).length;
  const ok = expected.size ? (own >= 1 && other === 0) : false;
  console.log(`REVERT=${REVERT} ${ok ? "OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(ok ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
