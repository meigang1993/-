// 400【罗曼】全链路静态护栏 + 真实 VM 行为验证。
// 用法：node tools/check-400-roman.js
//   REVERT=noData|noBundles|noRageHook|noDrinkHook|noDamageHook|noResponseHook|
//          noKillHook|noUnlock|noArt|noNotice|noCatalog|noBond|
//          noRageHandSharing|noSlaughterReuse|noCardCleanup|
//          noFeatsAssembly|noFeatsExport|noCodexMother|noButler35|noFixture35|
//          noRomanBind|noRomanGrowth|noRomanGlobal|
//          noRomanPickerCleanup|noRomanIntentClamp|noRomanEndPhaseClear|noRomanDirectDrink
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const results = [];
const check = (id, name, ok, extra) => { results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {})}`); };
const INJECT = {
  noData: { "src/original/data-characters.js": [['  ...(window.GameDataRoman?.characters || []),\n', '']] },
  noBundles: { "tools/publish-bundles.json": [['"roman-skills.js"', '"roman-skills-MISSING.js"']] },
  noRageHook: { "src/original/battle-turn-input.js": [['    window.RomanSkills?.playPhaseStart?.(state, unit);\n', '']] },
  noDrinkHook: { "src/original/battle-combat-attack-flow.js": [['    if (!actorStopped) window.RomanSkills?.markBloodDrink?.(state, actor, target, card);\n', '']] },
  noDamageHook: { "src/original/battle-combat-attack-values.js": [['    amount = window.RomanSkills?.modifySlashDamage?.(\n      state, actor, target, amount, card) ?? amount;\n', '']] },
  noResponseHook: { "src/original/battle-damage-resolution.js": [[' || romanNoResponse)) {', ')) {']] },
  noKillHook: { "src/original/battle-damage-triggers.js": [['    window.RomanSkills?.afterDamage?.(state, actor, target, card, hpLoss);\n', '']] },
  noUnlock: { "src/original/villa.js": [['      romanNurseryUnlock: state => window.RomanUnlockEvents?.romanUnlock?.(state) || "",\n', '']] },
  noArt: { "src/original/data-roman.js": [['roman-slaughter.dbb6e90f.webp', 'roman-slaughter.MISSING.webp']] },
  noNotice: { "src/original/update-notice-recent.js": [['【400 罗曼】', '【400 描述】']] },
  noCatalog: { "tools/qa-test-catalog.js": [['  "check-400-roman.js",\n', '']] },
  noBond: { "src/original/data.js": [['    roman: "首次击败夏娃重刃后触发剧情，消耗精华宝珠 ×120",\n', '']] },
  noRageHandSharing: { "src/original/ui-battle-scene.js": [[' || !!battle.romanRagePicker;', ';']] },
  noSlaughterReuse: { "src/original/angelica-luka-skills.js": [[' || hasSkill(actor, "嗜血杀戮")', '']] },
  noCardCleanup: { "src/original/battle-card-cleanup.js": [['  delete card._romanBloodDrink;\n', '']] },
  noFeatsAssembly: { "src/original/butler-manual-progress.js": [[
    'if (!F || typeof F.feats !== "function") {', 'if (false) {']] },
  noFeatsExport: { "src/original/butler-manual-feats.js": [[
    'return { DIFFS, KINDS, feats, valid, key, has, record, legacy, doneDiffs };',
    'return { DIFFS, KINDS, valid, key, legacy, doneDiffs };']] },
  noCodexMother: { "src/original/succubus-codex.js": [['roman: "普雷希"', 'roman: ""']] },
  noButler35: { "src/original/butler-manual-progress.js": [['（当前 35）', '（当前 34）']] },
  noFixture35: { "tools/test-butler-manual-hero-locked-live.js": [[
    'const EXPECT_TOTAL = 35;', 'const EXPECT_TOTAL = 34;']] },
  noRomanBind: { "src/original/app-hall-bindings.js": [[
    '    // 400：罗曼剧情结尾按钮。漏绑时对话能渲染、按钮能点但无响应，\n'
    + '    // romanNurseryUnlocked 永远不写 → 孕育殿堂永不开放兑换（400 复查补）。\n'
    + '    bind("[data-roman-nursery-unlock-complete]", window.completeRomanNurseryUnlockEvent);\n', '']] },
  noRomanGrowth: { "src/original/character-progression.js": [[
    '    roman: { maxHp: 280, attack: 82, magic: 16, speed: 51 },\n', '']] },
  noRomanGlobal: { "src/original/runtime-globals.js": [[
    ', "completeRomanNurseryUnlockEvent"', '']] },
  noRomanPickerCleanup: {
    "src/original/store-compact.js": [[
      '"mieryulaBloodthirstPicker", "romanRagePicker",', '"mieryulaBloodthirstPicker",']],
    "src/original/battle-turn-state.js": [['    b.romanRagePicker = null;\n', '']],
    "src/original/battle-save-checkpoint-validation.js": [[
      '"mieryulaBloodthirstPicker", "romanRagePicker",', '"mieryulaBloodthirstPicker",']],
  },
  noRomanIntentClamp: { "src/original/battle-turn-state.js": [[
    '    if (unit?.ref === "roman") {\n'
    + '      intent = Math.min(intent, Math.min(99, Math.max(1, unit.stats?.bloodlust || 1)));\n'
    + '    }\n', '']] },
  noRomanEndPhaseClear: { "src/original/battle-end-phase.js": [[
    '    window.RomanSkills?.clearRageBonus?.(unit);\n', '']] },
  noRomanDirectDrink: { "src/original/battle-damage-resolution.js": [[
    '    amount = window.RomanSkills?.resolveDirectDrink?.(\n'
    + '      state, actor, target, effectiveCard, amount) ?? amount;\n', '']] },
  noRomanRecoveryKey: { "src/original/app-runtime-recovery.js": [[
    ', "romanRagePicker"', '']] },
  noRomanPromptLock: { "src/original/battle-counter-triggers.js": [[
    '      || battle.romanRagePicker);', ');'],
    ['open, resolve, activatePending: activateNext, hasPromptLock,',
     'open, resolve, activatePending: activateNext,']] },
  noRomanDirectCourage: { "src/original/battle-combat.js": [[
    ' if (!card.virtual && !window.MieryulaTimeStop?.isSkillDisabled?.(actor))'
    + ' specials.queueDirectCourage(state, actor, target, card);', '']] },
  noRomanMultiHit: { "src/original/roman-skills.js": [[
    '    if (card._romanBloodDrink) return amount * 2;',
    '    if (card._romanBloodDrink) return amount;']] },
  noRomanFlowCleanup: { "src/original/battle-card-cleanup.js": [[
    '  delete card._romanFlowDoubled;\n', '']] },
  noRomanKillEdge: { "src/original/roman-skills.js": [[
    '    if (!(hpLoss > 0)) return false;\n', '']] },
  noBCCleanup: { "src/original/battle-card-cleanup.js": [[
    '  delete card.battleCourageDone;\n', '']] },
  noRomanAwakenStop: { "src/original/roman-skills.js": [[
    '    if (stopped(unit)) return false;\n', '']] },
  noRomanBattleStartStop: { "src/original/roman-skills.js": [[
    '    (b.allies || []).filter(u => isRoman(u) && !stopped(u))\n'
    + '      .forEach(u => awaken(state, u, true));',
    '    (b.allies || []).filter(isRoman).forEach(u => awaken(state, u, true));']] },
  noRomanChooseRageStop: { "src/original/roman-skills.js": [[
    '    if (unit && stopped(unit)) {\n'
    + '      b.romanRagePicker = null;\n'
    + '      b.locked = false;\n'
    + '      log(state, `${unit.name} 被时停，无法发动血之狂暴。`);\n'
    + '      return true;\n'
    + '    }\n', '']] },
  noNoticeNewDate: { "src/original/update-notice-recent.js": [[
    'title: "2026年12月7日 · 今日更新"', 'title: "2026年11月23日 · 今日更新"']],
    "src/original/update-notice.js": [[
      'iso: "2026-12-07", label: "2026年12月7日", badge: "2026.12.07"',
      'iso: "2026-12-03", label: "2026年12月3日", badge: "2026.12.03"']] },
};
const read = rel => { let t = fs.readFileSync(path.join(ROOT, rel), "utf8");
  for (const [a, b] of (INJECT[REVERT] || {})[rel] || []) t = t.replace(a, b); return t; };
const src = p => read(p);
const has = (p, s) => src(p).includes(s);
const exists = p => fs.existsSync(path.join(ROOT, p));

// ── A. 数据源 / 三国杀式描述 / 立绘 / 皮肤 ──
const data = src("src/original/data-roman.js");
const ARTS = ["./assets/new-portraits/roman.30d1548a.webp",
  "./assets/new-portraits/roman-special.41cbc31d.webp",
  "./assets/new-portraits/roman-slaughter.dbb6e90f.webp",
  "./assets/new-portraits/roman-slaughter-special.18d4a21d.webp"];
check("A1", "4 张罗曼立绘落盘且路径与数据表一致",
  ARTS.every(a => data.includes(a) && exists("publish/" + a.replace("./", ""))),
  ARTS.filter(a => !exists("publish/" + a.replace("./", ""))));
check("A2", "0 级属性 / 摸牌加成值 / 120 宝珠 / 解锁标记",
  /attack: 5, magic: 1, speed: 4, maxHp: 75, bloodlust: 1/.test(data)
  && /handLimit: 4, drawPerTurn: 3, initialDraw: 2/.test(data)
  && /unlockCost: 120, unlockFlag: "romanNurseryUnlocked"/.test(data));
check("A3", "三技能图标与三国杀式标签：⚔️ 无前缀 / ⭐ 锁定技 / 💰 觉醒技",
  /name: "血之狂暴", type: "active", icon: "⚔️",\s*text: "出牌阶段开始时，你可以选择一项/.test(data)
  && /name: "饮欲而战", type: "passive", icon: "⭐",\s*text: "锁定技，/.test(data)
  && /name: "准备杀戮", type: "awakening", icon: "💰",\s*text: "觉醒技，/.test(data)
  && !/杀意/.test(data));
check("A4", "两句台词与普雷希开局台词、四档系数齐备",
  /一想到母亲身体，我的血就在燃烧/.test(src("src/original/battle-line-data.js"))
  && /为了和母亲天天结合/.test(src("src/original/battle-line-data.js"))
  && /哈哈哈哈！战斗爽！！/.test(src("src/original/battle-line-data.js"))
  && /我等不及想和母亲大人亲密相处了/.test(src("src/original/battle-line-data.js"))
  && /pct: 20, bonus: 2/.test(data) && /pct: 80, bonus: 8/.test(data));

// ── B. 装配 / 钩子 / 解锁链 / 羁绊 / 管家手册 ──
const bundles = JSON.parse(src("tools/publish-bundles.json"));
check("B1", "3 个新模块进了 startup / battle-skills / hall",
  bundles.startup.includes("data-roman.js")
  && bundles["battle-skills"].includes("roman-skills.js")
  && bundles.hall.includes("roman-unlock-events.js"));
check("B2", "角色池 / 皮肤 / runtime globals / 解锁提示同步",
  has("src/original/data-characters.js", "GameDataRoman?.characters")
  && has("src/original/data-skins.js", 'charId: "roman"')
  && has("src/original/runtime-globals.js", '"RomanUnlockEvents"')
  && has("src/original/data.js", 'roman: "首次击败夏娃重刃后触发剧情'));
check("B3", "出牌阶段 4 条旁路都挂 playPhaseStart",
  ["battle-turn-input.js", "battle-prepare-prompts.js", "battle-share-flow.js",
   "battle-manual-continuation.js"].every(f => has("src/original/" + f,
    "window.RomanSkills?.playPhaseStart?.(state, unit);")));
check("B4", "指定目标 / 伤害翻倍 / 不可响应 / 击杀觉醒 / 回合清理钩子齐备",
  has("src/original/battle-combat-attack-flow.js", "markBloodDrink")
  && has("src/original/battle-combat-attack-values.js", "RomanSkills?.modifySlashDamage")
  && (src("src/original/battle-damage-resolution.js").match(/romanNoResponse/g) || []).length === 4
  && has("src/original/battle-damage-triggers.js", "RomanSkills?.afterDamage")
  && has("src/original/battle-end-phase.js", "RomanSkills?.clearRageBonus")
  && has("src/original/battle-turn-state.js", 'unit?.ref === "roman") unit.intentMaxBonus = 0'));
check("B5", "UI 四档按钮（含置灰）/ 放弃入口 / 绑定",
  has("src/original/ui-hand-controls.js", "data-roman-rage=")
  && has("src/original/ui-hand-controls.js", "data-roman-rage-skip")
  && has("src/original/ui-hand-state.js", "romanRage:")
  && has("src/original/battle-action-prompt-bindings.js", "data-roman-rage"));
check("B6", "解锁事件：villa / triggerPending / ServerCore 白名单 / 兑换门槛",
  has("src/original/villa.js", "romanNurseryUnlock")
  && has("src/original/new-character-unlock-events.js", "RomanUnlockEvents?.triggerPending")
  && has("src/original/local-core-events.js", 'id === "roman_nursery"')
  && has("src/original/unlock-event-progress.js", '"roman_nursery"')
  && has("src/original/local-core-character.js", 'id === "roman"')
  && has("src/original/roman-unlock-events.js", "tenri_eva"));
const evt = src("src/original/roman-unlock-events.js");
check("B7", "解锁对话 10 行逐字含用户稿 + 只开放兑换不直接入队",
  (evt.match(/\["(普雷希|罗卡尔)"/g) || []).length === 10
  && /10000个魅魔中只有1个男魅魔出生/.test(evt)
  && /你把你母亲弄怀孕了还好意思说/.test(evt)
  && /价格120精华宝珠/.test(evt) && !/unlock\("roman"\)/.test(evt));
check("B10", "嗜血杀戮按技能本体判定（罗曼觉醒后复用生效，不再只认 luka）",
  has("src/original/angelica-luka-skills.js", 'hasSkill(actor, "嗜血杀戮")')
  && has("src/original/battle-card-specials.js", 'ctx.hasSkill(actor, "战斗之勇")'));
check("B11", "饮欲而战牌标记随 clearPlayFlags 收尾清除（防重洗残留）",
  has("src/original/battle-card-cleanup.js", "delete card._romanBloodDrink"));
check("B9", "血之狂暴挂起时 handSharing 放行底部提示条按钮（battle-locked 不拦截）",
  has("src/original/ui-battle-scene.js", "|| !!battle.romanRagePicker;"));
check("B8", "羁绊任务 / 管家手册自动池（角色进 GameData.characters 即纳入）",
  has("src/original/bounty-task-generator.js", "state.chars")
  && has("src/original/butler-manual-progress.js", "GameData?.characters")
  && has("src/original/data-characters.js", "GameDataRoman?.characters"));

// ── C. 真实 VM 行为 ──
const ctx = { console };
ctx.window = ctx;
ctx.BattleLog = { add: (s, t) => { (s.log ||= []).push(String(t)); } };
ctx.BattleLines = { skill: (s, u, n) => { (s.lines ||= []).push(String(n)); } };
ctx.BattleEffects = { pushFloat: () => {} };
ctx.SkinSystem = { byId: id => id === "roman_level_10_special" ? { specialIllustration: true } : null };
ctx.MieryulaTimeStop = { isSkillDisabled: u => !!u?._stopped };
ctx.CardUtils = { isKillCard: c => c?.type === "slash" };
ctx.BattleRuntimeHelpers = { handLimit: u => u?.stats?.handLimit || 5 };
ctx.SakuraRisaSkills = { pendingRevival: u => !!u?._pendingRevival };
vm.createContext(ctx);
vm.runInContext(src("src/original/data-roman.js"), ctx);
vm.runInContext(src("src/original/roman-skills.js"), ctx);
const R = ctx.RomanSkills, D = ctx.GameDataRoman;
const mkUnit = (over = {}) => ({ uid: "a0", ref: "roman", name: "罗曼", side: "ally",
  hp: 75, maxHp: 75, stats: { bloodlust: 1, handLimit: 4 }, hand: [],
  skills: D.characters[0].skills.map(s => ({ ...s })), ...over });
const mkState = (unit, allies = [unit]) => ({ battle: { roundNo: 1, locked: false,
  allies, enemies: [{ uid: "e0", side: "enemy", hp: 50 }] }, lines: [], log: [],
  equippedSkins: {} });
let u = mkUnit(), st = mkState(u);
check("C1", "血之狂暴四档系数与置灰判据（hp=75 全可选，hp=1 高档置灰）",
  [0, 1, 2, 3].every(i => !R.rageOptionState(u, i).disabled)
  && R.rageOptionState(mkUnit({ hp: 1 }), 0).disabled
  && R.rageOptionState(u, 0).loss === 15 && R.rageOptionState(u, 3).loss === 60);
R.playPhaseStart(st, u);
check("C2", "出牌阶段开始挂起 picker + locked，每回合仅一次",
  !!st.battle.romanRagePicker && st.battle.locked === true
  && (R.playPhaseStart(st, u), (st.battle.romanRagePicker?.uid === "a0")));
const ok = R.chooseRage(st, 2);
check("C3", "选 60% 档：扣 45 血、上限 +6、淫气重置为 7、解锁",
  ok && u.hp === 30 && u.intentMaxBonus === 6 && u.intent === 7
  && !st.battle.romanRagePicker && st.battle.locked === false
  && st.lines.includes("血之狂暴"));
R.clearRageBonus(u);
check("C4", "回合清理只清本回合上限加成，不动其他字段",
  u.intentMaxBonus === 0 && u.hp === 30 && !!u.romanAwakened === false);
u = mkUnit(); st = mkState(u);
R.playPhaseStart(st, u);
check("C5", "放弃发动：picker 清空、不扣血、不加成",
  R.chooseRage(st, null) && u.hp === 75 && !u.intentMaxBonus
  && st.battle.locked === false && st.log.some(t => t.includes("放弃发动")));
u = mkUnit({ hp: 1 }); st = mkState(u);
R.playPhaseStart(st, u);
check("C6", "生命值不足的档位拒绝选择且 picker 保留",
  R.chooseRage(st, 3) === false && !!st.battle.romanRagePicker && u.hp === 1);
// 饮欲而战
u = mkUnit({ hand: [{ name: "杀" }] }); st = mkState(u);
const card = { name: "杀（普攻）", type: "slash" };
R.markBloodDrink(st, u, { uid: "e0" }, card);
check("C7", "实体杀 + 手牌 1<4 → 标记 / 翻倍 / 不可响应",
  card._romanBloodDrink === true && R.modifySlashDamage(st, u, null, 10, card) === 20
  && R.suppressesResponse(st, u, null, card) === true);
const virtual = { name: "杀", type: "slash", virtual: true };
R.markBloodDrink(st, u, null, virtual);
check("C8", "虚拟杀 / 手牌满 / 时停 / 非罗曼 一律不标记",
  !virtual._romanBloodDrink
  && (() => { const c = { type: "slash" }; R.markBloodDrink(st,
      mkUnit({ hand: [1, 2, 3, 4] }), null, c); return !c._romanBloodDrink; })()
  && (() => { const c = { type: "slash" }; R.markBloodDrink(st,
      mkUnit({ _stopped: true, hand: [] }), null, c); return !c._romanBloodDrink; })()
  && (() => { const c = { type: "slash" }; R.markBloodDrink(st,
      mkUnit({ ref: "lokar", hand: [] }), null, c); return !c._romanBloodDrink; })());
// 觉醒
u = mkUnit(); st = mkState(u);
check("C9", "击杀敌方真死 → 觉醒：两技能 + 默认觉醒立绘 + 台词",
  R.afterDamage(st, u, { side: "enemy", hp: 0 }, card, 10)
  && u.romanAwakened && u.skills.some(s => s.name === "战斗之勇")
  && u.skills.some(s => s.name === "嗜血杀戮")
  && u.art === D.ARTS.awakened && st.lines.includes("准备杀戮"));
u = mkUnit(); st = mkState(u); st.equippedSkins.roman = "roman_level_10_special";
R.awaken(st, u, true);
check("C10", "特殊皮肤 → 专属觉醒立绘 + 普雷希开局台词",
  u.art === D.ARTS.awakenedSpecial && st.lines.includes("准备杀戮·普雷希"));
u = mkUnit(); st = mkState(u, [u, { uid: "a1", ref: "preshi", hp: 100 }]);
R.battleStart(st);
check("C11", "普雷希在队 → 战斗开始直接觉醒", u.romanAwakened === true);
u = mkUnit(); st = mkState(u);
R.afterDamage(st, u, { side: "enemy", hp: 0, _pendingRevival: true }, card, 10);
check("C12", "待复活敌人 / 友方阵亡不触发觉醒",
  !u.romanAwakened
  && (R.afterDamage(st, u, { side: "ally", hp: 0 }, card, 10), !u.romanAwakened));
// 角色模板不被污染（286 教训）
check("C13", "觉醒只改战斗单位，不改 GameDataRoman 模板",
  D.characters[0].skills.length === 3
  && !D.characters[0].skills.some(s => s.name === "战斗之勇"));

// ── D. 公告 / 文档 / QA 同步 ──
check("D1", "公告 400 条目且仍 149 行",
  src("src/original/update-notice-recent.js").includes("【400 罗曼】")
  && src("src/original/update-notice-recent.js").split("\n").length === 150);
check("D2", "docs/03 / 英文契约 / 开发日记 / AGENTS / QA catalog 同步",
  has("docs/03-角色与角色技能.txt", "【27. roman - 罗曼】")
  && has("docs/original/game-settings.md", "400 Roman")
  && has("docs/开发日记.md", "§400")
  && has(".ohmyagent/AGENTS.md", "400 罗曼")
  && has("tools/qa-test-catalog.js", '"check-400-roman.js"')
  && has("tools/qa-test-catalog.js", '"test-400-butler-bond-live.js"'));

// ── E. 400 复查：管家手册安全拆分 / 图鉴 / 既有夹具同步 ──
const butlerMain = src("src/original/butler-manual-progress.js");
const butlerSub = src("src/original/butler-manual-feats.js");
check("E1", "316 安全拆分：成果记录底座显式抛错 + bundle 顺序 + 全局注册",
  has("src/original/butler-manual-progress.js", "window.ButlerManualFeats")
  && /if \(!F \|\| typeof F\.feats !== "function"\)[\s\S]{0,140}throw new Error/.test(butlerMain)
  && !/const F = window\.ButlerManualFeats\s*\|\|\s*\{/.test(butlerMain)
  && bundles.hall.indexOf("butler-manual-feats.js") >= 0
  && bundles.hall.indexOf("butler-manual-feats.js") < bundles.hall.indexOf("butler-manual-progress.js")
  && has("src/original/runtime-globals.js", '"ButlerManualFeats"')
  && butlerMain.split("\n").length <= 150 && butlerSub.split("\n").length <= 189);
check("E2", "魅魔图鉴：罗曼进固定谱系且母亲为普雷希（数据层 + 渲染层双保险）",
  has("src/original/data-roman.js", 'mother: "普雷希"')
  && /const order = \[[^\]]*"roman"\]/.test(src("src/original/succubus-codex.js"))
  && /roman: "普雷希"/.test(src("src/original/succubus-codex.js")));
check("E3", "管家分母注释与 7 个既有夹具同步到 35 / 26（400 与 338 遗留红项收口）",
  has("src/original/butler-manual-progress.js", "（当前 35）")
  && has("tools/test-butler-manual-hero-locked-live.js", "const EXPECT_TOTAL = 35;")
  && has("tools/test-butler-manual-goals-live.js", '"罗曼",')
  && has("tools/test-butler-manual-full-unlock-live.js", "heroes: 35")
  && has("tools/test-butler-manual-tutorial-goal-live.js", "5 副本 ×5 + 1 = 26")
  && has("tools/test-noa-integration-live.js", "共 35 名")
  && has("tools/test-enhance-integer-scope-live.js", "scope.count === 35"));

// 真实 vm 等价性：子模块 + 主模块按 bundle 顺序装配，导出接口与语义与拆分前一致。
let butlerVm = { ok: false, err: "", keys: 0, feats: null, done: null, heroes: null };
try {
  const c2 = { console, Object, Array, JSON, String, Number, Math, Set, Map };
  c2.window = c2;
  c2.GameData = {
    characters: Array.from({ length: 35 }, (_, i) => ({ id: "c" + i, name: "角色" + i, face: "?" })),
    missions: [{ id: "m1", name: "副本", kind: "dungeon" }],
    enemies: { m1: [{ id: "b1", name: "首领", type: "boss" }] },
    difficulties: { normal: { name: "普通级" }, adventure: { name: "冒险级" },
      warrior: { name: "勇士级" }, king: { name: "王者级" }, hell: { name: "英雄级" } },
  };
  c2.CharacterProgression = { maxLevel: 25 };
  vm.createContext(c2);
  vm.runInContext(src("src/original/butler-manual-feats.js"), c2, { filename: "butler-manual-feats.js" });
  vm.runInContext(src("src/original/butler-manual-progress.js"), c2, { filename: "butler-manual-progress.js" });
  const P = c2.ButlerManualProgress;
  const KEYS = ["BUTLER_NAME", "MAX_LEVEL", "DIFFS", "feats", "has", "record",
    "recordBattle", "recordClear", "doneDiffs", "missions", "enemiesOf", "difficulties",
    "bossGroups", "eliteGroups", "heroList", "exploreList", "tutorialDone",
    "overall", "line", "comment"];
  const st = { butlerFeats: ["boss:x@normal", "boss:x@normal", "bad", "boss:x@hell"],
    defeatedElites: [], chars: [], flags: {} };
  const keysOk = KEYS.every(k => typeof P[k] !== "undefined" || k === "MAX_LEVEL")
    && Object.keys(P).length === KEYS.length;
  const featsOk = P.feats(st).length === 2 && P.has(st, "boss", "x", "normal") === true
    && P.record(st, "clear", "m1", "adventure") === true
    && P.record(st, "clear", "m1", "adventure") === false
    && P.doneDiffs(st, "boss", "x").join(",") === "normal,hell"
    && P.doneDiffs({ defeatedElites: ["old"] }, "boss", "old").join(",") === "normal";
  const heroesOk = P.heroList({ chars: [] }).length === 35
    && P.overall({ chars: [], flags: {}, butlerFeats: [] }).heroes.total === 35
    && P.MAX_LEVEL === 25 && P.DIFFS.length === 5
    && typeof P.line({ chars: [], flags: {}, butlerFeats: [] }) === "string";
  butlerVm = { ok: !!(keysOk && featsOk && heroesOk), err: "",
    keys: Object.keys(P).length,
    keysOk, featsOk, heroesOk,
    feats: P.feats(st), done: P.doneDiffs(st, "boss", "x"),
    heroes: P.heroList({ chars: [] }).length };
} catch (e) { butlerVm.err = String(e); }
check("E4", "拆分等价性 vm：20 个导出键齐全 + 去重/幂等/老档回填/难度档/分母 35",
  butlerVm.ok, butlerVm);

// ── F. 400 复查：解锁按钮绑定 / 罗曼专属成长表 ──
const bindSrc = src("src/original/app-hall-bindings.js");
const selectors = new Set();
for (const f of fs.readdirSync(path.join(ROOT, "src/original")).filter(x => x.endsWith(".js"))) {
  const s = src("src/original/" + f);
  for (const m of s.matchAll(/buttonAttribute:\s*"([^"]+)"/g))
    selectors.add(m[1].startsWith("data-") ? m[1] : "data-" + m[1]);
  for (const m of s.matchAll(/"([a-z][a-z0-9-]+-complete)"/g))
    selectors.add(m[1].startsWith("data-") ? m[1] : "data-" + m[1]);
}
const missingBinds = [...selectors].filter(sel => !bindSrc.includes(`bind("[${sel}]"`));
check("F1", `全库 ${selectors.size} 个剧情按钮选择器全部有 bind（防新增事件漏绑）`,
  selectors.size >= 26 && missingBinds.length === 0, missingBinds);
check("F2", "罗曼绑定行 + runtime-globals 全局名登记",
  bindSrc.includes('bind("[data-roman-nursery-unlock-complete]", window.completeRomanNurseryUnlockEvent)')
  && has("src/original/runtime-globals.js", '"completeRomanNurseryUnlockEvent"'));
const prog = src("src/original/character-progression.js");
check("F3", "罗曼专属成长表落地（280/82/16/51，不再走 fallback）",
  /roman:\s*\{ maxHp: 280, attack: 82, magic: 16, speed: 51 \}/.test(prog)
  && (prog.match(/^\s{4}[a-z_]+:\s*\{ maxHp: \d+, attack: \d+, magic: \d+, speed: \d+ \},/gm) || []).length === 35);
check("F4", "既有成长夹具同步：B1 动态 + B1b 专属表 + C6 满级插值",
  has("tools/test-all-stats-integer.js", "growthEntries.length === chars.length + 1")
  && has("tools/test-all-stats-integer.js", '"B1b 罗曼有专属成长表')
  && has("tools/test-all-stats-integer.js", '"C6 罗曼 25 级插值'));
check("F5", "docs/03 罗曼段写入专属成长与 25 级属性",
  has("docs/03-角色与角色技能.txt", "25 级成长（专属）")
  && has("docs/03-角色与角色技能.txt", "攻击力 112"));
check("F6", "公告 / 日记 / AGENTS / QA catalog 同步 400 复查",
  has("src/original/update-notice-recent.js", "400 复查补两项")
  && has("src/original/update-notice-recent.js", "漏写点击绑定")
  && has("docs/开发日记.md", "§400 复查（解锁按钮 / 成长表）")
  && has(".ohmyagent/AGENTS.md", "400 复查：剧情按钮绑定")
  && has("tools/qa-test-catalog.js", '"test-400-roman-unlock-click-live.js"'));

// ── G. 400 复查 2：挂起面板清理 / 回合加成钳制 / 直伤实体杀补判定 ──
const compactSrc = src("src/original/store-compact.js");
const turnStateSrc = src("src/original/battle-turn-state.js");
const checkpointSrc = src("src/original/battle-save-checkpoint-validation.js");
const endPhaseSrc = src("src/original/battle-end-phase.js");
const resolutionSrc = src("src/original/battle-damage-resolution.js");
const romanSrc = src("src/original/roman-skills.js");
check("G1", "romanRagePicker 三处清理判据全登记（存档压缩 / 回合流转 / 稳定检查点）",
  /"romanRagePicker"/.test(compactSrc.match(/const transientStateKeys = \[([\s\S]*?)\];/)[1])
  && /b\.romanRagePicker = null;/.test(turnStateSrc)
  && /"romanRagePicker"/.test(checkpointSrc.match(/const blockingKeys = \[([\s\S]*?)\];/)[1])
  && /hadRomanRage/.test(turnStateSrc),
  { compact: compactSrc.includes('"romanRagePicker"'),
    cleanup: turnStateSrc.includes("b.romanRagePicker = null;"),
    blocking: checkpointSrc.includes('"romanRagePicker"') });
check("G2", "回合开始清加成后按基础上限钳制 intent（时停跳结束阶段不残留 9/1）",
  /unit\.intentMaxBonus = 0;[\s\S]{0,420}intent = Math\.min\(intent, Math\.min\(99, Math\.max\(1, unit\.stats\?\.bloodlust \|\| 1\)\)\);/.test(turnStateSrc));
const stepsBlock = endPhaseSrc.match(/const steps = \[([\s\S]*?)\n    \];/)[1];
check("G3", "血之狂暴加成清理在 steps 之外无条件执行（时停清空 steps 也照清）",
  !stepsBlock.includes("clearRageBonus")
  && /delete b\.endPhaseUnitUid;[\s\S]{0,700}window\.RomanSkills\?\.clearRageBonus\?\.\(unit\);/.test(endPhaseSrc)
  && /if \(timeStopped\) steps\.length = 0;/.test(endPhaseSrc));
check("G4", "直伤实体杀在统一伤害链补判定、两条路径翻倍责任分明、多段不漏乘",
  /window\.RomanSkills\?\.resolveDirectDrink\?\.\(\s*state, actor, target, effectiveCard, amount\) \?\? amount;/.test(resolutionSrc)
  && /function resolveDirectDrink\(/.test(romanSrc)
  && /if \(!card \|\| !isRoman\(actor\)\) return amount;/.test(romanSrc)
  && /if \(card\._romanFlowDoubled\) return amount;/.test(romanSrc)
  && /if \(card\._romanBloodDrink\) return amount \* 2;/.test(romanSrc)
  && /card\._romanFlowDoubled = true;/.test(romanSrc)
  && /resolveDirectDrink, modifySlashDamage/.test(romanSrc)
  && /isEntityKillCard\?\.\(card\)/.test(romanSrc)
  && has("src/original/roman-skills.js", "if (card?._romanBloodDrink) return true;"));
check("G5", "公告 / 日记 / AGENTS / 英文契约 / QA catalog 同步 400 复查 2",
  has("src/original/update-notice-recent.js", "400 复查二")
  && has("docs/开发日记.md", "§400 复查二")
  && has(".ohmyagent/AGENTS.md", "400 复查二")
  && has("docs/original/game-settings.md", "400 follow-up 2")
  && has("tools/qa-test-catalog.js", '"test-400-roman-skill-fixes-live.js"'));

// ── H. 400 复查三：挂起面板判据补全 / 战斗之勇直伤 / 多段翻倍 / 觉醒边界 ──
const recoverySrc = src("src/original/app-runtime-recovery.js");
const triggersSrc = src("src/original/battle-counter-triggers.js");
const combatSrc = src("src/original/battle-combat.js");
const cleanupSrc = src("src/original/battle-card-cleanup.js");
const noticeSrc = src("src/original/update-notice-recent.js");
check("H1", "romanRagePicker 补齐运行时恢复 + hasPromptLock 两处判据表",
  /"romanRagePicker"/.test(recoverySrc)
  && /\|\| battle\.romanRagePicker\)/.test(triggersSrc),
  { recovery: /"romanRagePicker"/.test(recoverySrc),
    triggers: /\|\| battle\.romanRagePicker\)/.test(triggersSrc) });
check("H2", "hasPromptLock 显式导出（此前两处外部 ?.hasPromptLock?.() 恒 undefined）",
  /open, resolve, activatePending: activateNext, hasPromptLock,/.test(triggersSrc)
  && (src("src/original/tenri-pakiki-cards.js")
    .match(/hasPromptLock\?\.\(state\.battle\)/g) || []).length === 2);
const specialsSrc = src("src/original/battle-card-specials.js");
check("H3", "【战斗之勇】收敛到 useCard 成功出口按原 card 挂一次（多目标不重复）",
  /specials\.queueDirectCourage\(state, actor, target, card\)/.test(combatSrc)
  && /card\._countAsPlayed = true; if \(!card\.virtual/.test(combatSrc)
  && /function queueDirectCourage\(/.test(specialsSrc)
  && /queueBattleCourage, queueDirectCourage, triggerBattleCourage,/.test(specialsSrc)
  && !/deps\.queueBattleCourage\?\.\(/.test(resolutionSrc)
  && !/queueBattleCourage: specials\.queueBattleCourage/.test(combatSrc));
check("H4", "直伤多段每段都翻倍 + 攻击流程标记 + 觉醒只对真击杀",
  /if \(card\._romanFlowDoubled\) return amount;/.test(romanSrc)
  && /if \(card\._romanBloodDrink\) return amount \* 2;/.test(romanSrc)
  && /card\._romanFlowDoubled = true;/.test(romanSrc)
  && /if \(!\(hpLoss > 0\)\) return false;/.test(romanSrc));
check("H5", "_romanFlowDoubled 随 clearPlayFlags 收尾清除（洗牌不残留）",
  /delete card\._romanFlowDoubled;/.test(cleanupSrc)
  && /delete card\._romanBloodDrink;/.test(cleanupSrc));
check("H6", "公告 / 日记 / AGENTS / 英文契约 / QA catalog 同步 400 复查三",
  has("src/original/update-notice-recent.js", "400 复查三")
  && has("docs/开发日记.md", "§400 复查三")
  && has(".ohmyagent/AGENTS.md", "400 复查三")
  && has("docs/original/game-settings.md", "400 follow-up 3")
  && has("tools/qa-test-catalog.js", '"test-400-roman-skill-fixes2-live.js"')
  && has("tools/qa-test-catalog.js", '"test-400-queen-decree-residue-live.js"')
  && /复查三/.test(noticeSrc));
check("H7", "战斗之勇覆盖【与我一战】且 battleCourageDone 随出牌收尾清零（洗牌不失效）",
  /card\.name !== "与我一战"/.test(specialsSrc)
  && /delete card\.battleCourageDone;/.test(cleanupSrc)
  && /queueDirectCourage\(state, actor, target, card\)/.test(combatSrc)
  && !/deps\.queueBattleCourage/.test(resolutionSrc));
check("H8", "公告 / 日记 / AGENTS / 英文契约 / QA catalog 同步 400 复查四",
  has("src/original/update-notice-recent.js", "400 复查四")
  && has("docs/开发日记.md", "§400 复查四")
  && has(".ohmyagent/AGENTS.md", "400 复查四")
  && has("docs/original/game-settings.md", "400 follow-up 4")
  && has("tools/qa-test-catalog.js", '"test-400-battle-courage-all-kills-live.js"'));

// ── I. 400 复查五：时停守卫 + 新日期公告条目 ──
check("I1", "【准备杀戮】觉醒入口补时停守卫（普雷希在队开局不绕过）",
  /if \(!isRoman\(unit\) \|\| unit\.romanAwakened \|\| !hasSkill\(unit, "准备杀戮"\)\) return false;\n    \/\/ 400 复查五/.test(romanSrc)
  && /if \(stopped\(unit\)\) return false;/.test(romanSrc)
  && /filter\(u => isRoman\(u\) && !stopped\(u\)\)/.test(romanSrc));
check("I2", "【血之狂暴】弹窗已挂起后才被时停时 chooseRage 拒绝并清挂起/锁定",
  /if \(unit && stopped\(unit\)\) \{/.test(romanSrc)
  && /b\.romanRagePicker = null;\s*b\.locked = false;/.test(romanSrc)
  && /被时停，无法发动血之狂暴/.test(romanSrc)
  && /return true;/.test(romanSrc));
check("I3", "公告新建 2026年12月7日 日期条目且罗曼新角色写进新条目、不写进旧条目",
  /window\.UpdateNoticeRecent = \[\{ title: "2026年12月7日 · 今日更新"/.test(noticeSrc)
  && /title: "2026年12月3日 · 今日更新"/.test(noticeSrc)
  && noticeSrc.indexOf('title: "2026年12月7日') < noticeSrc.indexOf('title: "2026年12月3日')
  && (() => { const i = noticeSrc.indexOf('title: "2026年12月3日');
    const j = noticeSrc.indexOf('] }, {', i);
    return j > 0 && !noticeSrc.slice(i, j).includes("【400 罗曼】"); })()
  && noticeSrc.split("\n").length === 150);
check("I4", "单一日期源 latest 与大厅徽标同步到 2026.12.07",
  has("src/original/update-notice.js", 'iso: "2026-12-07", label: "2026年12月7日", badge: "2026.12.07"')
  && has("src/original/villa.js", "window.UpdateNotice?.latest?.()"));
check("I5", "公告 / 日记 / AGENTS / 英文契约 / QA catalog 同步 400 复查五",
  has("src/original/update-notice-recent.js", "400 复查五")
  && has("docs/开发日记.md", "§400 复查五")
  && has(".ohmyagent/AGENTS.md", "400 复查五")
  && has("docs/original/game-settings.md", "400 follow-up 5")
  && has("tools/qa-test-catalog.js", '"test-400-roman-timestop-guard-live.js"'));

const red = results.filter(r => !r.ok).map(r => r.id);
console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
if (!REVERT) {
  console.log(`RESULT ${results.length - red.length}/${results.length}`);
  if (red.length) process.exit(1);
} else {
  const EXPECT = {
    noData: ["B2", "B8"], noBundles: ["B1"], noRageHook: ["B3"],
    noDrinkHook: ["B4"], noDamageHook: ["B4"], noResponseHook: ["B4"],
    noKillHook: ["B4"], noUnlock: ["B6"], noArt: ["A1"],
    noNotice: ["D1"], noCatalog: ["D2"], noBond: ["B2"],
    noRageHandSharing: ["B9"], noSlaughterReuse: ["B10"], noCardCleanup: ["B11", "H5"],
    noFeatsAssembly: ["E1"], noFeatsExport: ["E4"], noCodexMother: ["E2"],
    noButler35: ["E3"], noFixture35: ["E3"],
    noRomanBind: ["F1", "F2"], noRomanGrowth: ["F3"], noRomanGlobal: ["F2"],
    noRomanPickerCleanup: ["G1"], noRomanIntentClamp: ["G2"],
    noRomanEndPhaseClear: ["B4", "G3"], noRomanDirectDrink: ["G4"],
    noRomanRecoveryKey: ["H1"], noRomanPromptLock: ["H1", "H2"],
    noRomanDirectCourage: ["H3", "H7"], noRomanMultiHit: ["G4", "H4"],
    noRomanFlowCleanup: ["H5"], noRomanKillEdge: ["H4"],
    noBCCleanup: ["H7"],
    noRomanAwakenStop: ["I1"], noRomanBattleStartStop: ["I1"],
    noRomanChooseRageStop: ["I2"], noNoticeNewDate: ["I3", "I4"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
}
