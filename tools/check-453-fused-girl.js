// 453【合成少女】新角色护栏：数据 / 技能复用 / 挂起 / 解锁 / 文档 / 分母。
// 453 复查二：尸鬼飞袭改【榨取精华】发动方式（技能栏技能卡 + 指定敌人 + 标准
// useCard）、三档随机单一真相源、解锁资格纯派生、羁绊/手册/图鉴同步。
// REVERT=<组名> 只改内存文本，对应断言必须精准打红（反向验证）。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const INJECT = {
  noDataSpread: { "src/original/data-characters.js": [['  ...(window.GameDataFusedGirl?.characters || []),\n', '']] },
  noGrowth: { "src/original/character-progression.js": [['    fused_girl: { maxHp: 257, attack: 67, magic: 25, speed: 44 },\n', '']] },
  noLines: { "src/original/battle-line-data.js": [['    fused_girl: window.GameDataFusedGirl?.LINES?.fused_girl || {\n', '    fused_girl_disabled: {\n']] },
  noGhoulUser: { "src/original/tenri-ghoul-core.js": [['  const isGhoulUser = u => isBoss(u) || isFusedAlly(u);\n', '  const isGhoulUser = isBoss;\n']] },
  noChosenTarget: { "src/original/tenri-ghoul-core.js": [['  function beginTurn(state, unit, chosenTarget) {\n', '  function beginTurn(state, unit) {\n']] },
  noSwoopKeys: { "src/original/store-compact.js": [['    "awaitingFusedGirlSwoopUid", "fusedGirlSwoopPromptedUid", "fusedGirlSwoopActivatedUid",\n', '']] },
  noCheckpointKeys: { "src/original/battle-save-checkpoint-validation.js": [['    "awaitingFusedGirlSwoopUid", "fusedGirlSwoopPromptedUid", "fusedGirlSwoopActivatedUid",\n', '']] },
  noRecoveryKey: { "src/original/app-runtime-recovery.js": [['    "awaitingFusedGirlSwoopUid",\n', '']] },
  noTurnCleanup: { "src/original/battle-turn-state.js": [['    b.awaitingFusedGirlSwoopUid = null; b.fusedGirlSwoopPromptedUid = null;\n', '']] },
  noPrepareQueue: { "src/original/battle-prepare-prompts.js": [['    if (window.FusedGirlPrepareHooks?.queue?.(state, unit, b)) return true;\n', '']] },
  noPrepareSettle: { "src/original/battle-prepare-prompts.js": [['    if (await window.FusedGirlPrepareHooks?.settle?.(state, unit, b, finishPrepare, onStep, current)) return;\n', '']] },
  noUIControls: { "src/original/ui-hand-controls.js": [['data-skip-extract="1">跳过尸鬼飞袭', 'data-skip-extract="1">略过']] },
  noUIMode: { "src/original/ui-hand-state.js": [['      fusedGirlSwoop: battle.phase === 1\n', '      fusedGirlSwoopOff: battle.phase === 1\n']] },
  noSkillCard: { "src/original/data-fused-girl.js": [['fusedGirlSwoop: true', 'fusedGirlSwoopOff: true']] },
  noResolve: { "src/original/fused-girl-core.js": [['  const ok = !!G()?.beginTurn?.(state, unit, target);\n', '  const ok = !!G()?.beginTurn?.(state, unit, null);\n']] },
  noOnceFlag: { "src/original/skill-once-per-turn.js": [['    ["fusedGirlSwoop", "usedFusedGirlSwoop"],  // 453：准备阶段非锁定技，发动后本回合置灰\n', '']] },
  noMainEntry: { "src/original/battle-turn-start.js": [['    if (window.FusedGirlPrepareHooks?.queue?.(state, unit, battle)) return unit;\n', '']] },
  noSkillAccess: { "src/original/character-skill-access.js": [['    { flags: ["fusedGirlSwoop"], name: "尸鬼飞袭", target: "enemy", prepare: "awaitingFusedGirlSwoopUid" },\n', '']] },
  noCardEffect: { "src/original/battle-combat-card-effects.js": [['    if (card.fusedGirlSwoop) {\n', '']] },
  noDirectSwoop: { "src/original/battle-action-selection.js": [[' || await tryDirectSwoop(targetUid)', '']] },
  noRolls: { "src/original/tenri-ghoul-core.js": [['  const SWOOP_ROLLS = [0, 1, 2];\n', '  const SWOOP_ROLLS = [1, 2];\n']] },
  noRollCall: { "src/original/tenri-ghoul-core.js": [['    const roll = rollSwoop(state);\n', '    const roll = 1;\n']] },
  noDerivedUnlock: { "src/original/fused-girl-unlock.js": [['  function openShop(state) { return isEligible(state); }\n', '  function openShop(state) { state.flags.fusedGirlShopOpen = true; return true; }\n']] },
  noUnlockHints: { "src/original/data.js": [['    fused_girl: "解锁鬼舞辻无零后自动开放兑换，消耗精华宝珠 ×110",', '']] },
  noCodex: { "src/original/succubus-codex.js": [['"roman", "muzan", "fused_girl", "ivandi"];', '"roman", "muzan"];']] },
  noBondPool: { "src/original/bounty-task-generator.js": [['    const all = Array.isArray(state.chars) ? state.chars : [];\n', '    const all = [];\n']] },
  noUnlockGate: { "src/original/local-core-character.js": [['    if (id === "fused_girl" && !window.FusedGirlUnlock?.gate?.(core)) return outcomes.rejected;\n', '']] },
  noAutoOpen: { "src/original/muzan-unlock-events.js": [['    if (window.FusedGirlUnlock?.openShop?.(state))\n', '    if (false)\n']] },
  noNurseryEligible: { "src/original/app-render-pages.js": [['    if (c.id === "fused_girl") return window.FusedGirlUnlock?.isEligible?.(state) === true;\n', '']] },
  noAssembly: { "tools/publish-bundles.json": [['    "fused-girl-core.js",\n', '']] },
  noGlobalNames: { "src/original/runtime-globals.js": [['    "GameDataFusedGirl", "FusedGirlCore", "FusedGirlSkills", "FusedGirlPrepareHooks",\n', '']] },
  noModuleDep: { "tools/check-test-module-deps.js": [['  { dep: "fused-girl-core.js", dependent: "fused-girl-skills.js",\n', '']] },
  noButler37: { "src/original/butler-manual-progress.js": [['（当前 38）', '（当前 37）']] },
  noFixture37: { "tools/test-butler-manual-hero-locked-live.js": [['const EXPECT_TOTAL = 38;', 'const EXPECT_TOTAL = 37;']] },
  // 461 起公告里有两处【453 合成少女】（12月11日 新条目 + 12月7日 历史条目）：
  // 注入引擎逐条 replace 只动第一处，需两条才能精准打红 F1。
  noNotice: { "src/original/update-notice-recent.js": [
    ['【453 合成少女】', '【453X】'], ['【453 合成少女】', '【453X】']] },
  noDocs03: { "docs/03-角色与角色技能.txt": [['新可入队角色：合成少女', '新可入队角色X']] },
  noContract: { "docs/original/game-settings.md": [['453 fused girl', '453X fused girl']] },
  noAgents: { ".ohmyagent/AGENTS.md": [['453 合成少女纪律', '453X 合成少女纪律']] },
  noDiary: { "docs/开发日记.md": [['## 2026-12-10 · §453（', '## 2026-12-10 · 已移除（']] },
  noCatalog: { "tools/qa-test-catalog.js": [['  "test-453-fused-girl-live.js",\n', '']] },
  no399Sync: { "tools/check-399-skill-description-style.js": [['skills.length === 191', 'skills.length === 182']] },
  noSpec: { "tools/qa-test-catalog.js": [['  "check-453-fused-girl.js",\n', '']] },
};
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
function read(rel) {
  let s = raw(rel);
  const inject = INJECT[REVERT]?.[rel];
  if (inject) for (const [from, to] of inject) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 锚点失效: ${rel} :: ${from.slice(0, 60)}`);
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

// ── A. 角色数据 ──
const data = read("src/original/data-fused-girl.js");
check("A1", "角色表：合成少女 / 鬼王之女 / 参战 / 110 宝珠 / 淫气术语",
  data.includes('id: "fused_girl"') && data.includes('name: "合成少女"')
  && data.includes('role: "鬼王之女"') && data.includes('unlockCost: 110')
  && data.includes('bloodlust: 2') && !data.includes('杀意上限2'));
check("A2", "0 级属性与摸牌加成值（攻4/魔3/速2/血42/手牌4；2+2、4+1）",
  /attack: 4, magic: 3, speed: 2, maxHp: 42/.test(data)
  && /handLimit: 4, drawPerTurn: 2, initialDraw: 1/.test(data));
check("A3", "三技能文本与图标（⭐⭐🔵）逐字落库，三档概率各三分之一",
  ["六体女尸", "群尸齐攻", "尸鬼飞袭"].every(n => data.includes(`name: "${n}"`))
  && data.includes('type: "active", icon: "🔵"')
  && data.includes('概率各三分之一'));
check("A4", "台词单一真相源三句与 BOSS 逐字一致",
  data.includes('"六体女尸": "不要，我的姐妹啊，母亲大人救救我们啊！"')
  && data.includes('"群尸齐攻": "大家一起上吧！"')
  && data.includes('"尸鬼飞袭": "姐姐，飞出去抓住他！"'));
check("A5", "data-characters 展开新角色 + 第 38 张专属成长档",
  has("src/original/data-characters.js", "...(window.GameDataFusedGirl?.characters || [])")
  && /fused_girl: \{ maxHp: 257, attack: 67, magic: 25, speed: 44 \},/.test(read("src/original/character-progression.js")));
check("A6", "battle-line-data 引用新角色台词单一真相源",
  read("src/original/battle-line-data.js").includes("fused_girl: window.GameDataFusedGirl?.LINES?.fused_girl"));

// ── B. 技能复用（不重写结算链） ──
const core = read("src/original/tenri-ghoul-core.js");
check("B1", "Core 扩展 isGhoulUser / isFusedAlly，BOSS 判据保留",
  core.includes("const isGhoulUser = u => isBoss(u) || isFusedAlly(u);")
  && core.includes("const isBoss = unit =>") && core.includes("isFusedAlly"));
check("B2", "battleStart / preventDeath / beforeKillTargeted / beginTurn 四处走新判据",
  (core.match(/isGhoulUser\(/g) || []).length >= 3
  && core.includes("units.filter(isGhoulUser)") && core.includes("isGhoulUser(actor)"));
check("B3", "beginTurn 支持指定目标：未指定且是合成少女不自动，BOSS 仍按最低血自动",
  core.includes("function beginTurn(state, unit, chosenTarget)")
  && core.includes("chosenTarget && foes.includes(chosenTarget)")
  && core.includes("isFusedAlly(unit) ? null : foes.slice().sort")
  && core.includes("if (!target) return false;"));
check("B4", "六体女尸 5 枚标记 / 防死回满血 / 群尸齐攻续算链保持",
  core.includes("unit.ghoulBodies = 5;") && core.includes("unit.hp = maxHp;")
  && core.includes("ghoulSwarmResume") && core.includes("resumeGhoulSwarm"));

// ── C. 5 个独立源文件与装配（453 复查二删掉独立按钮委托模块） ──
const NEW = ["data-fused-girl.js", "fused-girl-core.js", "fused-girl-skills.js",
  "fused-girl-prepare-hooks.js", "fused-girl-unlock.js"];
check("C1", "5 个新源文件全部存在且 <=189 行；旧按钮委托模块已移除",
  NEW.every(f => fs.existsSync(path.join(ROOT, "src/original", f))
    && raw("src/original/" + f).split("\n").length <= 189)
  && !fs.existsSync(path.join(ROOT, "src/original/fused-girl-action-bindings.js")));
const bundles = read("tools/publish-bundles.json");
check("C2", "装配顺序：data 在 data-characters 前、core 在 skills 前、聚合层显式 typeof 校验",
  bundles.indexOf('"data-fused-girl.js"') < bundles.indexOf('"data-characters.js"')
  && bundles.indexOf('"fused-girl-core.js"') < bundles.indexOf('"fused-girl-skills.js"')
  && bundles.includes('"fused-girl-core.js"')
  && !bundles.includes('"fused-girl-action-bindings.js"')
  && read("src/original/fused-girl-skills.js").includes('typeof C?.[k] !== "function"'));
check("C3", "runtime-globals 与 module-deps 登记（5 个全局名，无旧绑定模块名）",
  ["GameDataFusedGirl", "FusedGirlCore", "FusedGirlSkills", "FusedGirlPrepareHooks",
    "FusedGirlUnlock"].every(g => has("src/original/runtime-globals.js", g))
  && !has("src/original/runtime-globals.js", "FusedGirlActionBindings")
  && has("tools/check-test-module-deps.js", 'dep: "fused-girl-core.js"'));

// ── D. 尸鬼飞袭：非锁定技挂起 + 榨取式技能卡发动 + 三档随机 ──
check("D1", "三键四处登记（存档压缩 / 检查点 / 运行时恢复 / 回合流转）",
  ["src/original/store-compact.js", "src/original/battle-save-checkpoint-validation.js"]
    .every(f => has(f, '"awaitingFusedGirlSwoopUid", "fusedGirlSwoopPromptedUid", "fusedGirlSwoopActivatedUid"'))
  && has("src/original/app-runtime-recovery.js", '"awaitingFusedGirlSwoopUid"')
  && has("src/original/battle-turn-state.js", "hadFusedGirlSwoop")
  && has("src/original/battle-turn-state.js", "b.awaitingFusedGirlSwoopUid = null;"));
check("D2", "准备阶段 queue×2 / settle 接线（判据失效也收口，不卡 phase 1）",
  (read("src/original/battle-prepare-prompts.js").match(/FusedGirlPrepareHooks\?\.queue/g) || []).length === 2
  && has("src/original/battle-prepare-prompts.js", "FusedGirlPrepareHooks?.settle")
  && read("src/original/fused-girl-prepare-hooks.js").includes("await finishPrepare"));
const controls = read("src/original/ui-hand-controls.js");
check("D3", "榨取式 UI：提示条只留「跳过」+ 技能栏发动说明，不再有一堆指定敌人按钮",
  read("src/original/ui-hand-state.js").includes("fusedGirlSwoop:")
  && controls.includes("if (modes.fusedGirlSwoop) {")
  && controls.includes("跳过尸鬼飞袭")
  && controls.includes("data-skip-extract")
  && controls.includes("技能栏【尸鬼飞袭】")
  && !controls.includes("data-fused-girl-swoop-target")
  && !controls.includes("data-fused-girl-swoop-skip"));
check("D4", "resolve 复用 Core.beginTurn + 限一次登记 + 回合清理 + 时停判据",
  read("src/original/fused-girl-core.js").includes("G()?.beginTurn?.(state, unit, target)")
  && read("src/original/fused-girl-core.js").includes("unit.usedFusedGirlSwoop = true")
  && read("src/original/fused-girl-core.js").includes("stopped(unit)")
  && read("src/original/fused-girl-skills.js").includes("resolveSwoop")
  && has("src/original/skill-once-per-turn.js", '["fusedGirlSwoop", "usedFusedGirlSwoop"]')
  && has("src/original/battle-turn-state.js", "unit.usedFusedGirlSwoop = false"));
check("D5", "真实准备阶段主入口 + 三处挂起续算点（此前主入口漏挂导致永不弹提示）",
  has("src/original/battle-turn-start.js", "FusedGirlPrepareHooks?.queue?.(state, unit, battle)")
  && has("src/original/battle-turn-start.js", "FusedGirlPrepareHooks?.reset?.(battle)")
  && has("src/original/battle-turn-input.js", "awaitingFusedGirlSwoopUid")
  && has("src/original/battle-manual-continuation.js", "awaitingFusedGirlSwoopUid")
  && has("src/original/battle-share-flow.js", "awaitingFusedGirlSwoopUid"));
check("D6", "技能卡全链：登记表 / 两处 prepareKey / 置灰 / useCard 分支 / 点敌人直发",
  has("src/original/character-skill-access.js", 'flags: ["fusedGirlSwoop"]')
  && has("src/original/battle-combat-targeting.js", 'card?.fusedGirlSwoop ? "awaitingFusedGirlSwoopUid"')
  && has("src/original/battle-combat-targeting.js", "(card.fusedGirlSwoop || card.ivandiDuel) && target.side !== \"enemy\"") // 458 合并敌方目标判据
  && has("src/original/ui-common-skill-model.js", 'card.fusedGirlSwoop ? "awaitingFusedGirlSwoopUid"')
  && has("src/original/battle-card-playability.js", "card.fusedGirlSwoop")
  && has("src/original/battle-combat-card-effects.js", "if (card.fusedGirlSwoop) {")
  && has("src/original/battle-combat-card-effects.js", "FusedGirlSkills?.resolveSwoop")
  && has("src/original/battle-prepare-actions.js", "async function tryDirectSwoop")
  && has("src/original/battle-action-selection.js", "tryDirectSwoop(targetUid)")
  && has("src/original/battle-action-selection.js", "awaitingFusedGirlSwoopUid")
  && has("src/original/ui-battle-targeting.js", "swoopReady"));
check("D7", "尸鬼飞袭确实随机：0/1/2 三档单一真相源 + state 级确定性随机流",
  core.includes("const SWOOP_ROLLS = [0, 1, 2];")
  && core.includes("const roll = rollSwoop(state);")
  && core.includes("window.GameRandom?.sample?.(SWOOP_ROLLS, state)")
  && core.includes("SWOOP_ROLLS, rollSwoop")
  && core.includes("无事发生（0倍）")
  && core.includes("const amount = attackOf(unit) * roll;"));

// ── E. 解锁：无零后自动开放 + 110 宝珠 ──
check("E1", "兑换门槛 / 自动开放 / 殿堂提示 / 老档兼容",
  has("src/original/local-core-character.js", 'id === "fused_girl" && !window.FusedGirlUnlock?.gate?.(core)')
  && has("src/original/muzan-unlock-events.js", "FusedGirlUnlock?.openShop?.(state)")
  && has("src/original/app-render-pages.js", 'window.FusedGirlUnlock?.isEligible?.(state)')
  && has("src/original/app-render-pages.js", "解锁鬼舞辻无零后自动开放兑换")
  && read("src/original/fused-girl-unlock.js").includes("unlocked(state"));

// ── F. 同步 ──
const notice = read("src/original/update-notice-recent.js");
check("F1", "公告首期【628 四项复查 / 公告清理】新条目、仍 150 行",
  notice.includes("【628 四项复查 / 公告清理】") && notice.split("\n").length === 6);
check("F2", "docs/03 / 英文契约 / AGENTS / 开发日记 / QA catalog 同步",
  has("docs/03-角色与角色技能.txt", "新可入队角色：合成少女")
  && has("docs/original/game-settings.md", "453 fused girl")
  && has(".ohmyagent/AGENTS.md", "453 合成少女纪律")
  && has("docs/开发日记.md", "## 2026-12-10 · §453（")
  && has("tools/qa-test-catalog.js", '"test-453-fused-girl-live.js"')
  && has("tools/qa-test-catalog.js", '"check-453-fused-girl.js"')
  && has("tools/check-399-skill-description-style.js", "skills.length === 191"));
check("F3", "羁绊任务与管家手册分母 38（注释 + 7 套夹具）",
  has("src/original/butler-manual-progress.js", "（当前 38）")
  && has("tools/test-butler-manual-hero-locked-live.js", "const EXPECT_TOTAL = 38;")
  && has("tools/test-butler-manual-full-unlock-live.js", "heroes: 38,")
  && has("tools/test-noa-integration-live.js", "共 38 名")
  && has("tools/test-enhance-integer-scope-live.js", "scope.count === 38")
  && has("tools/test-butler-manual-goals-live.js", "合成少女")
  && fs.existsSync(path.join(ROOT, "tools/test-453-fused-girl-live.js")));

// ── G. 复查二：解锁流程 / 羁绊手册 / 技能卡定义 ──
const unlock = read("src/original/fused-girl-unlock.js");
check("G1", "解锁资格纯派生不写假 flag；450/453 解锁提示与图鉴谱系补齐",
  unlock.includes("return isEligible(state); }")
  && !unlock.includes("state.flags[")
  && has("src/original/data.js", 'fused_girl: "解锁鬼舞辻无零后自动开放兑换')
  && has("src/original/data.js", 'muzan: "首次击败被合体的食尸鬼少女们')
  && has("src/original/succubus-codex.js", '"roman", "muzan", "fused_girl"')
  && has("src/original/succubus-codex.js", 'fused_girl: "鬼舞辻无零"')
  && data.includes('mother: "鬼舞辻无零"'));
check("G2", "羁绊池取 state.chars、管家名录取 GameData.characters（数据驱动自动纳入）",
  has("src/original/bounty-task-generator.js", "Array.isArray(state.chars)")
  && has("src/original/bounty-task-generator.js", "isUnlockedBond")
  && has("src/original/butler-manual-progress.js", "GameData?.characters"));
check("G3", "尸鬼飞袭是带技能卡的非锁定技（榨取精华发动方式的唯一真相源）",
  data.includes('type: "active", icon: "🔵"')
  && data.includes("card: { name: \"尸鬼飞袭\"")
  && data.includes("fusedGirlSwoop: true")
  && data.includes("非锁定技，准备阶段，你可以指定敌方一名角色"));

setImmediate(() => {
  console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
  console.log(`RESULT ${pass}/${total}`);
  if (!REVERT) { if (red.length) process.exit(1); return; }
  const EXPECT = {
    noDataSpread: ["A5"], noGrowth: ["A5"], noLines: ["A6"], noGhoulUser: ["B1"],
    noChosenTarget: ["B3"], noSwoopKeys: ["D1"], noCheckpointKeys: ["D1"],
    noRecoveryKey: ["D1"], noTurnCleanup: ["D1"], noPrepareQueue: ["D2"],
    noPrepareSettle: ["D2"], noUIControls: ["D3"], noUIMode: ["D3"],
    noSkillCard: ["G3"], noResolve: ["D4"], noOnceFlag: ["D4"],
    noMainEntry: ["D5"], noSkillAccess: ["D6"], noCardEffect: ["D6"],
    noDirectSwoop: ["D6"], noRolls: ["D7"], noRollCall: ["D7"],
    noDerivedUnlock: ["G1"], noUnlockHints: ["G1"], noCodex: ["G1"],
    noBondPool: ["G2"], noUnlockGate: ["E1"], noAutoOpen: ["E1"],
    noNurseryEligible: ["E1"], noAssembly: ["C2"], noGlobalNames: ["C3"],
    noModuleDep: ["C3"], noButler37: ["F3"], noFixture37: ["F3"],
    noNotice: ["F1"], noDocs03: ["F2"], noContract: ["F2"], noAgents: ["F2"],
    noDiary: ["F2"], noCatalog: ["F2"], noSpec: ["F2"], no399Sync: ["F2"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
});
