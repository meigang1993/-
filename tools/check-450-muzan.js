// 450【鬼舞辻无零】解锁流程 / 完成按钮静态 + VM 护栏（含 400 罗曼回归）。
// 链路：击败领主 → 回大厅触发 → ADV 逐句 → 结尾按钮 → 点击 → flag/进度 → 孕育殿堂兑换。
// REVERT=<组名> 只改内存文本，对应断言必须精准打红（反向验证）。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const INJECT = {
  noMuzanButton: { "src/original/app-hall-bindings.js": [['    bind("[data-muzan-ghoul-unlock-complete]", window.completeMuzanGhoulUnlockEvent);\n', ""]] },
  noRomanButton: { "src/original/app-hall-bindings.js": [['    bind("[data-roman-nursery-unlock-complete]", window.completeRomanNurseryUnlockEvent);\n', ""]] },
  noMuzanModal: { "src/original/villa.js": [['      muzanGhoulUnlock: state => window.MuzanUnlockEvents?.muzanUnlock?.(state) || "",\n', ""]] },
  noEventBranch: { "src/original/local-core-events.js": [['    else if (id === "muzan_ghoul" && core.defeatedElites?.includes("tenri_merged_ghouls") && character(core, "muzan")) { setFlag("muzanGhoulUnlockSeen"); setFlag("muzanGhoulUnlocked"); }\n', ""]] },
  noProgress: { "src/original/unlock-event-progress.js": [['"roman_nursery", "muzan_ghoul",', '"roman_nursery",']] },
  noNursery: { "src/original/local-core-character.js": [['    if (id === "muzan" && !core.flags.muzanGhoulUnlocked) return outcomes.rejected;\n', ""]] },
  noTrigger: { "src/original/new-character-unlock-events.js": [['    if (window.MuzanUnlockEvents?.triggerPending?.(state)) return true;\n', ""]] },
  noAdvButton: { "src/original/adv-dialogue.js": [['<button ${U().esc(buttonAttribute)}="1">', "<button>"]] },
  noLines: { "src/original/data-muzan.js": [['"尸鬼术血刺": "血刺反攻！被囚禁百年，我的力量变弱了。"', '"尸鬼术血刺": "台词被改"']] },
  noGrowth: { "src/original/character-progression.js": [['    muzan: { maxHp: 327, attack: 52, magic: 65, speed: 44 },\n', ""]] },
  noRunGrowthSync: { "src/original/muzan-evolution.js": [[
    '    if (b.exploration && state.explore && muzans.length) {\n', '    if (false) {\n']] },
  noBattleStart: { "src/original/muzan-evolution.js": [[
    '  return { afterAnyDeath, applyGrowth, base, battleStart };',
    '  return { afterAnyDeath, applyGrowth, base };']] },
  noEvoEntry: { "src/original/muzan-skills.js": [[
    '    MuzanEvolution: ["afterAnyDeath", "applyGrowth", "base", "battleStart"],',
    '    MuzanEvolution: ["afterAnyDeath", "applyGrowth", "base"],']] },
  noBattleStartHook: { "src/original/battle-setup.js": [[
    '    window.MuzanSkills?.battleStart?.(state);\n', '']] },
  noCompactWallKeys: { "src/original/store-compact.js": [[
    '    "awaitingBloodWallUid", "bloodWallPromptedUid", "bloodWallActivatedUid",\n', '']] },
  noCheckpointWallKeys: { "src/original/battle-save-checkpoint-validation.js": [[
    '    "awaitingBloodWallUid", "bloodWallPromptedUid", "bloodWallActivatedUid",\n', '']] },
  noRuntimeWallKey: { "src/original/app-runtime-recovery.js": [[
    '    "awaitingBloodWallUid",\n', '']] },
  noTurnStateWallCleanup: { "src/original/battle-turn-state.js": [[
    '    b.awaitingBloodWallUid = null; b.bloodWallPromptedUid = null;\n    b.bloodWallActivatedUid = null;\n', '']] },
  noRunGrowthSpec: { "tools/qa-test-catalog.js": [[
    '  "test-450-muzan-run-growth-live.js",\n', '']] },
  noWallButtonText: { "src/original/ui-hand-controls.js": [[
    '${p.canActivate ? "" : "disabled"} title="${tip}">发动</button>',
    '${p.canActivate ? "" : "disabled"} title="${tip}">确定发动血墙</button>']] },
  noWallRealtimeTitle: { "src/original/ui-hand-controls.js": [[
    '      const tip = `损失${loss}点生命值，弃置${kills}张【杀】牌；`\n'
    + '        + `我方全体存活角色各获得${loss}点护甲`\n'
    + '        + (p.canActivate ? "" : "（当前无【杀】牌或自损会致死，不可发动）");',
    '      const tip = "代价：攻击力+魔力值生命值";']] },
  noWallSkipTitle: { "src/original/ui-hand-controls.js": [[
    '      const skipTip = "不发动尸鬼术血墙：保留全部手牌、不损失生命值，直接进入出牌阶段";',
    '      const skipTip = "";']] },
  noWallDimCss: { "publish/battle-cards.css": [[
    '[data-muzan-wall-use]:disabled { opacity: .38; filter: grayscale(.85); cursor: not-allowed; box-shadow: none; }\n', '']] },
  noWallQueue: { "src/original/battle-action-prompt-bindings.js": [[
    '    if (!battle?.awaitingBloodWallUid) return false;\n    return BattleActionGuard.runWhenIdle(label, task, {\n',
    '    if (!battle?.awaitingBloodWallUid) return false;\n    if (state.battle?.locked || BattleEffects.animating) return false;\n    return BattleActionGuard.runWhenIdle(label, task, {\n']] },
  noWallButtonsSpec: { "tools/qa-test-catalog.js": [[
    '  "test-450-muzan-wall-buttons-live.js",\n', '']] },
  noCommonSafeDiscard: { "src/original/muzan-common.js": [[
    '    return window.CardUtils?.clean?.(reverted) ?? reverted;\n',
    '    return reverted;\n']] },
  noWallSafeDiscard: { "src/original/muzan-blood-wall.js": [[
    'removed.map(c.safeDiscard),', 'removed,']] },
  noThornSafeDiscard: { "src/original/muzan-blood-thorn.js": [[
    'cards.map(c.safeDiscard),', 'cards,']] },
  noWallSyncMagic: { "src/original/muzan-blood-wall.js": [[
    '    c.syncMagic(state, unit);\n', ""]] },
  noRuntimeClean: { "src/original/card-utils.js": [[
    ', "battleCourageDone"]);', ']);']] },
  noEndingsSync: { "tools/qa-test-catalog.js": [[
    '  "test-450-muzan-endings-live.js",\n', ""]] },
  noBlackHandRebuild: { "src/original/muzan-blood-thorn.js": [[
    '        actor.hand = (actor.hand || []).filter(card => !removed.has(card));\n', ""]] },
  noDeathHook: { "src/original/battle-combat-defeat.js": [[
    '    window.MuzanSkills?.afterAnyDeath?.(state);\n', ""]] },
  noWallFailSafe: { "src/original/muzan-blood-wall.js": [[
    '    if (!p.canActivate) { c.log(state, `${unit.name} 无法发动尸鬼术血墙。`); return false; }',
    '    if (!p.canActivate) { c.log(state, `${unit.name} 无法发动尸鬼术血墙。`); clear(b); return false; }']] },
  noWallSettle: { "src/original/battle-action-prompt-bindings.js": [[
    '            await BattleSystem.skipPrepareSkill(actionState, render);\n            if (!isCurrent()) return false;\n            render();\n            return false;',
    '            return false;']] },
  noDrawFeedback: { "src/original/muzan-blood-thorn.js": [[
    '        const result = window.BattleDrawFeedback?.action?.(target, 2, drawn) || "摸2张牌";\n        c.log(state, `黑判：${actor.name} 没有牌，${target.name} 改为${result}。`);',
    '        c.log(state, `黑判：${actor.name} 没有牌，${target.name} 改为摸2张牌。`);']] },
  noStatCleanup: { "src/original/muzan-common.js": [[
    '  const stat = (unit, key) => (unit?.stats?.[key] || 0)\n',
    '  const stat = (unit, key) => window.BattleRuntimeHelpers?.stat?.(unit, key)\n    ?? ((unit?.stats?.[key] || 0)\n']] },
  noThornHook: { "src/original/battle-damage-triggers.js": [[
    '    window.MuzanSkills?.afterDamage?.(state, actor, target, card, hpLoss, blockLoss,\n', ""]] },
  noWallBind: { "src/original/battle-action-prompt-bindings.js": [[
    '          const ok = window.MuzanSkills?.activateBloodWall?.(actionState);\n', '          const ok = false;\n']] },
};
function read(rel) {
  let s = fs.readFileSync(path.join(ROOT, rel), "utf8");
  for (const [a, b] of (INJECT[REVERT] || {})[rel] || []) {
    if (!s.includes(a)) throw new Error(`REVERT ${REVERT} 未命中 ${rel}: ${a.slice(0, 60)}`);
    s = s.replace(a, b);
  }
  return s;
}
let pass = 0, total = 0;
const red = [];
const check = (id, name, ok, extra) => {
  total++; if (ok) pass++; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {})}`);
};
const has = (rel, str) => read(rel).includes(str);

// ── A. 角色数据 ──
const dm = read("src/original/data-muzan.js");
check("A1", "0 级属性 / 摸牌加成 / 解锁门槛按用户稿落库",
  /attack: 3, magic: 4, speed: 3, maxHp: 72, bloodlust: 1/.test(dm)
  && /handLimit: 4, drawPerTurn: 1, initialDraw: 2/.test(dm)
  && /unlockCost: 120/.test(dm) && /unlockFlag: "muzanGhoulUnlocked"/.test(dm));
check("A2", "三技能名 / 图标 / 标签齐全（⭐锁定 🔵非锁定 ↑成长）",
  /name: "尸鬼术血刺", type: "passive", icon: "⭐"/.test(dm)
  && /name: "尸鬼术血墙", type: "active", icon: "🔵"/.test(dm)
  && /name: "尸鬼进化", type: "growth", icon: "↑"/.test(dm)
  && /text: "非锁定技，准备阶段/.test(dm) && /text: "成长技，当场上有角色死亡后/.test(dm));
check("A3", "三条台词与 BOSS_ID 单一真相源",
  dm.includes("血刺反攻！被囚禁百年，我的力量变弱了。")
  && dm.includes("我的墙能暂时保护你们。") && dm.includes("我的力量正在恢复。")
  && dm.includes('BOSS_ID: "tenri_merged_ghouls"'));

// ── B. 无零事件模块（源码 + VM 真实执行）──
const ev = read("src/original/muzan-unlock-events.js");
check("B1", "事件 key / 标题 / 按钮属性 / 说明与 14 行剧情",
  ev.includes('key: "muzanGhoulUnlock"') && ev.includes("最初食尸鬼")
  && ev.includes('buttonAttribute: "data-muzan-ghoul-unlock-complete"')
  && ev.includes("120精华宝珠") && /LINES = \[/.test(ev));
check("B2", "触发条件：击败领主 + 角色仍锁定 + 双防重 flag",
  ev.includes('(state.defeatedElites || []).includes("tenri_merged_ghouls")')
  && ev.includes("!muzan?.locked") && ev.includes("muzanGhoulUnlockSeen")
  && ev.includes("muzanGhoulUnlocked"));
check("B3", "complete 走 ServerCore.unlockEvent 且导出全局完成函数",
  ev.includes('"unlockEvent", { id: "muzan_ghoul" }')
  && ev.includes("window.completeMuzanGhoulUnlockEvent = complete"));
function eventVM(rel, charId) {
  const st = { chars: [{ id: charId, locked: true }], defeatedElites: [], flags: {},
    view: "hall", hallModal: null, log: [], resources: {}, adv: null };
  const ctx = { console, Math, JSON, state: st, render: () => {},
    persist: async () => true, ServerCore: { call: async () => ({ ok: true, stale: false }) },
    AdvDialogue: { cast: () => [], render: o => {
      ctx.__adv = o;
      return `<div class="actions"><button ${o.buttonAttribute}="1">${o.buttonText}</button></div>`;
    } } };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(read("src/original/data-muzan.js"), ctx);
  vm.runInContext(read(rel), ctx);
  return { ctx, st };
}
{
  const { ctx, st } = eventVM("src/original/muzan-unlock-events.js", "muzan");
  const M = ctx.MuzanUnlockEvents;
  const noBoss = M.triggerPending(st);
  st.defeatedElites.push("tenri_merged_ghouls");
  const hit = M.triggerPending(st);
  st.flags.muzanGhoulUnlockSeen = true;
  const seen = M.triggerPending(st);
  check("B4", "VM：未击败不弹 / 击败后挂起弹窗 / 防重不重复弹",
    noBoss === false && hit === true && seen === false
    && st.hallModal === "muzanGhoulUnlock" && st.view === "hall");
  check("B5", "VM：14 行台词逐句、结尾按钮属性由 ADV 渲染输出",
    M.LINES.length === 14 && M.LINES[0][1] === "全部打倒了吗？"
    && M.LINES[13][1] === "那就谢谢了，小哥哥，我会满足你的。"
    && M.muzanUnlock(st).includes('data-muzan-ghoul-unlock-complete="1"')
    && ctx.__adv.key === "muzanGhoulUnlock" && ctx.__adv.buttonText === "开放无零兑换");
  st.hallModal = "muzanGhoulUnlock";
  ctx.completeMuzanGhoulUnlockEvent().then(() => {
    check("B6", "VM：点击完成写入 flag / 关弹窗 / 登记进度 / 战报",
      st.flags.muzanGhoulUnlockSeen === true && st.hallModal === null
      && st.codexFlashId === "muzan" && (st.log || []).join("").includes("开放兑换"));
  }).catch(e => check("B6", "VM：点击完成", false, { error: String(e) }));
}

// ── C. 罗曼回归（用户点名「包括罗曼」）──
const rm = read("src/original/roman-unlock-events.js");
check("C1", "400 罗曼仍按 tenri_eva 触发、按钮属性不变、完成函数仍导出",
  rm.includes('defeatedElites || []).includes("tenri_eva")')
  && rm.includes('buttonAttribute: "data-roman-nursery-unlock-complete"')
  && rm.includes("window.completeRomanNurseryUnlockEvent = complete"));
{
  const { ctx, st } = eventVM("src/original/roman-unlock-events.js", "roman");
  st.defeatedElites.push("tenri_eva");
  check("C2", "VM：罗曼触发链与结尾按钮未被 450 改动破坏",
    ctx.RomanUnlockEvents.triggerPending(st) === true
    && st.hallModal === "romanNurseryUnlock"
    && ctx.RomanUnlockEvents.romanUnlock(st).includes('data-roman-nursery-unlock-complete="1"'));
}

// ── D. 完成按钮绑定 / 弹窗映射 ──
const binds = read("src/original/app-hall-bindings.js");
check("D1", "无零完成按钮已绑定（漏绑=点了没反应）",
  binds.includes('bind("[data-muzan-ghoul-unlock-complete]", window.completeMuzanGhoulUnlockEvent)')
  && binds.includes("bindUnlockCompletes();"));
check("D2", "罗曼完成按钮绑定仍在（400 回归）",
  binds.includes('bind("[data-roman-nursery-unlock-complete]", window.completeRomanNurseryUnlockEvent)'));
const villa = read("src/original/villa.js");
check("D3", "两个事件都有 hallModal 映射且归入 event-modal",
  villa.includes("muzanGhoulUnlock: state => window.MuzanUnlockEvents?.muzanUnlock?.(state)")
  && villa.includes("romanNurseryUnlock: state => window.RomanUnlockEvents?.romanUnlock?.(state)")
  && /romanNurseryUnlock", "muzanGhoulUnlock"/.test(villa));
check("D4", "ADV 推进点击不会吞掉结尾按钮",
  binds.includes("bindAdvDialogue()")
  && binds.includes('if (e.target.closest("button")) return;'));

// ── E. 服务端 / 进度 / 兑换 / 触发链 ──
check("E1", "local-core-events：isSatisfied 与击败分支使用同一 boss id",
  has("src/original/local-core-events.js", 'muzan_ghoul: () => !!flags.muzanGhoulUnlocked')
  && has("src/original/local-core-events.js", 'else if (id === "muzan_ghoul" && core.defeatedElites?.includes("tenri_merged_ghouls")')
  && has("src/original/local-core-events.js", 'setFlag("muzanGhoulUnlocked")'));
check("E2", "解锁进度：knownEvents + durableEvidence 双登记",
  has("src/original/unlock-event-progress.js", '"roman_nursery", "muzan_ghoul",')
  && has("src/original/unlock-event-progress.js", 'muzan_ghoul: state => !!state.flags?.muzanGhoulUnlocked'));
check("E3", "孕育兑换门槛 + 大厅未开放提示",
  has("src/original/local-core-character.js", 'id === "muzan" && !core.flags.muzanGhoulUnlocked')
  && has("src/original/app-render-pages.js", 'c.unlockFlag === "muzanGhoulUnlocked" ? "首次击败被合体的食尸鬼少女们并完成剧情后开放兑换"'));
check("E4", "两条大厅触发链都调用 MuzanUnlockEvents.triggerPending",
  has("src/original/new-character-unlock-events.js", "window.MuzanUnlockEvents?.triggerPending?.(state)")
  && has("src/original/hall-unlock-events.js", "window.MuzanUnlockEvents?.triggerPending?.(state)"));

// ── F. ADV 结尾按钮 VM（真实源码）──
{
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ctx = { console, Math, JSON, UICommon: { esc },
    state: { adv: { key: "muzanGhoulUnlock", index: 1, total: 2 } } };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(read("src/original/adv-dialogue.js"), ctx);
  const opts = { key: "muzanGhoulUnlock", title: "T", cast: [], lines: [["甲", "第一句"], ["乙", "第二句"]],
    note: "N", buttonAttribute: "data-muzan-ghoul-unlock-complete", buttonText: "开放无零兑换" };
  const last = ctx.AdvDialogue.render(opts);
  ctx.state.adv.index = 0;
  const first = ctx.AdvDialogue.render(opts);
  check("F1", "最后一句才渲染完成按钮，且按钮位于 adv-box 之外",
    last.includes('data-muzan-ghoul-unlock-complete="1"') && last.includes("开放无零兑换")
    && last.indexOf('class="actions"') > last.indexOf("</p></div>")
    && !first.includes("data-muzan-ghoul-unlock-complete"));
}

// ── G. 装配 / 台词 / 成长表 / 夹具同步 ──
const bundles = JSON.parse(read("tools/publish-bundles.json"));
check("G1", "装配清单：startup 数据表、hall 两个事件模块与绑定齐全",
  bundles.startup.includes("data-muzan.js") && bundles.hall.includes("muzan-unlock-events.js")
  && bundles.hall.includes("roman-unlock-events.js") && bundles.hall.includes("app-hall-bindings.js")
  && bundles.hall.includes("adv-dialogue.js"));
check("G2", "战斗台词表引用 LINES 单一真相源",
  has("src/original/battle-line-data.js", "muzan: window.GameDataMuzan?.LINES?.muzan"));
check("G3", "第 36 张专属成长表 + 400 实机计数同步",
  has("src/original/character-progression.js", "muzan: { maxHp: 327, attack: 52, magic: 65, speed: 44 }")
  && has("tools/test-400-roman-unlock-click-live.js", "growth.growthCount === 36"));
check("G4", "两个解锁夹具与通用按钮实机已纳入新角色 / 新事件",
  has("tools/progression-test-harness.js", '"data-roman.js", "data-muzan.js"')
  && has("tools/test-unlock-chain-consistency.js", 'muzan_ghoul: "muzan"')
  && has("tools/test-unlock-complete-button-live.js", "鬼舞辻无零兑换（450）"));

// ── H. 黑判弃牌修复（实机查出的真 BUG）与三技能接线 ──
const thorn = read("src/original/muzan-blood-thorn.js");
check("H1", "黑判先重建来源手牌再入堆，且按 403 口径飞入出牌区",
  thorn.includes("const removed = new Set(cards);")
  && thorn.includes("actor.hand = (actor.hand || []).filter(card => !removed.has(card));")
  && thorn.includes('putMany?.(state.battle, actor, cards.map(c.safeDiscard),')
  && thorn.includes('"discard", { showDiscard: true })')
  && thorn.indexOf("actor.hand = ") < thorn.indexOf("putMany?.(state.battle, actor, cards"));
check("H2", "重建后清掉当前行动者失效的选牌索引",
  thorn.includes("state.battle?.activeUid === actor.uid")
  && thorn.includes("b.selectedCardIndex = null"));
check("H3", "血刺/进化接在真实伤害链，血墙接在准备阶段与 UI 按钮",
  has("src/original/battle-damage-triggers.js", "window.MuzanSkills?.afterDamage?.(")
  && has("src/original/battle-damage-triggers.js", "window.MuzanSkills?.afterAnyDeath?.(state)")
  && has("src/original/battle-prepare-prompts.js", "window.MuzanPrepareHooks?.queue?.(state, unit, b)")
  && has("src/original/battle-prepare-prompts.js", "window.MuzanPrepareHooks?.settle?.(")
  && has("src/original/battle-turn-start.js", "window.MuzanPrepareHooks?.reset?.(battle)")
  && has("src/original/ui-hand-controls.js", "data-muzan-wall-use")
  && has("src/original/battle-action-prompt-bindings.js", "window.MuzanSkills?.activateBloodWall?.(actionState)"));
check("H4", "技能专项实机与 QA 登记同步",
  has("tools/qa-test-catalog.js", "test-450-muzan-skills-live.js")
  && has("src/original/update-notice-recent.js", "黑判弃牌"));

// ── I. 边界复查修掉的三个真 BUG + 口径清理 ──
const defeat = read("src/original/battle-combat-defeat.js");
check("I1", "统一死亡结算入口补尸鬼进化兜底（生命流失/自损/DOT 致死不漏成长）",
  /function checkDefeat\(state\) \{[\s\S]{0,320}?window\.MuzanSkills\?\.afterAnyDeath\?\.\(state\)/.test(defeat)
  && defeat.indexOf("window.MuzanSkills?.afterAnyDeath?.(state)") < defeat.indexOf("pendingFatalAnim(b)"));
const wall = read("src/original/muzan-blood-wall.js");
const wallBind = read("src/original/battle-action-prompt-bindings.js");
const wallFailLine = wall.split("\n").find(l => l.includes("if (!p.canActivate)")) || "";
const okLines = wallBind.split("\n");
const okStart = okLines.findIndex(l => l.includes("if (!ok) {"));
const okEnd = okLines.findIndex((l, i) => i > okStart && l.trim() === "}");
const okBlock = okStart < 0 ? ""
  : okLines.slice(okStart, okEnd < 0 ? okStart + 10 : okEnd + 1).join("\n");
check("I2", "血墙发动失败保留挂起 + 按钮失败路径主动收口（不卡 phase 1）",
  !wallFailLine.includes("clear(b)") && okBlock.includes("skipPrepareSkill")
  && wallBind.includes("bloodWallActivatedUid = actionState.battle.awaitingBloodWallUid"));
check("I3", "黑判无牌自摸按 draw 实际到手数写战报，牌堆空不虚报 2 张",
  has("src/original/muzan-blood-thorn.js", "const drawn = api.draw?.(target, 2, state.battle);")
  && has("src/original/muzan-blood-thorn.js", "BattleDrawFeedback?.action?.(target, 2, drawn)"));
check("I4", "属性口径与 battle-combat.js statOf 一致，不再引用不存在的接口",
  !has("src/original/muzan-common.js", "BattleRuntimeHelpers?.stat")
  && has("src/original/muzan-common.js", "(unit?.stats?.[key] || 0)")
  && has("src/original/battle-combat.js", "const statOf = (u, k) => (u.stats?.[k] || 0)"));
check("J1", "描述一致性实机 + 三张技能图标截图 + QA 登记同步",
  has("tools/test-450-muzan-description-live.js", "技能描述 ↔ 实际效果")
  && has("tools/qa-test-catalog.js", "test-450-muzan-description-live.js")
  && has("src/original/data-muzan.js", 'icon: "↑"'));
// ── K. 402 弃牌纪律 / 结局专项 / 描述一致性 ──
const common = read("src/original/muzan-common.js");
const cardUtils = read("src/original/card-utils.js");
const thornSrc = read("src/original/muzan-blood-thorn.js");
const wallSrc = read("src/original/muzan-blood-wall.js");
check("K1", "MuzanCommon 提供 safeDiscard（先还原转换态再 clean）与 syncMagic",
  /const safeDiscard = card => \{[\s\S]{0,300}?revertConvertedCopy\?\.\(card\)[\s\S]{0,200}?clean\?\.\(reverted\)/.test(common)
  && common.includes("const syncMagic = (state, unit) =>")
  && common.includes("CatherineSkills?.syncMagic"));
check("K2", "血墙 / 黑判两处弃牌都走 safeDiscard 且重建手牌后同步魔力增幅",
  wallSrc.includes("removed.map(c.safeDiscard)") && wallSrc.includes("c.syncMagic(state, unit)")
  && thornSrc.includes("cards.map(c.safeDiscard)") && thornSrc.includes("c.syncMagic(state, actor)"));
check("K3", "全库 CardUtils.clean 的 runtimeKeys 补进 battleCourageDone",
  /runtimeKeys = new Set\([\s\S]*?battleCourageDone/.test(cardUtils));
check("K4", "描述一致性 25/25、边界 12/12、结局 21/21 三套实机与 QA 登记同步",
  has("tools/qa-test-catalog.js", "test-450-muzan-description-live.js")
  && has("tools/qa-test-catalog.js", "test-450-muzan-skills-edge2-live.js")
  && has("tools/qa-test-catalog.js", "test-450-muzan-endings-live.js")
  && has("tools/test-450-muzan-endings-live.js", "击败 BOSS")
  && has("tools/test-450-muzan-endings-live.js", "全军覆没")
  && has("tools/test-450-muzan-endings-live.js", "撤退"));
check("K5", "结局专项覆盖：胜利/败北/撤退后模板零污染 + 新战斗重置 + 中途存档",
  has("tools/test-450-muzan-endings-live.js", "restartAndCheck")
  && has("tools/test-450-muzan-endings-live.js", "prepareSaveSnapshot")
  && has("src/original/update-notice-recent.js", "击败BOSS胜利"));

// ── L. 「持续本局 = 整个副本 run」+ 血墙挂起键四处登记 ──
const evo = read("src/original/muzan-evolution.js");
const agg = read("src/original/muzan-skills.js");
const setupSrc = read("src/original/battle-setup.js");
const compact = read("src/original/store-compact.js");
const checkpoint = read("src/original/battle-save-checkpoint-validation.js");
const recovery = read("src/original/app-runtime-recovery.js");
const turnState = read("src/original/battle-turn-state.js");
const wallKeys = '"awaitingBloodWallUid", "bloodWallPromptedUid", "bloodWallActivatedUid"';
check("L1", "每次阵亡把最新成长层数同步进 state.explore（整个 run 持续）",
  evo.includes("state.explore.muzanEvolutionStacks = Math.max(")
  && evo.includes("b.exploration && state.explore && muzans.length"));
check("L2", "副本新战斗开局从 state.explore 重放成长（battleStart）",
  evo.includes("function battleStart(state)")
  && evo.includes("b.exploration") && evo.includes("applyGrowth(u, stacks)")
  && evo.includes("return { afterAnyDeath, applyGrowth, base, battleStart }"));
check("L3", "聚合层按 405 纪律校验并转发 battleStart",
  agg.includes('MuzanEvolution: ["afterAnyDeath", "applyGrowth", "base", "battleStart"]')
  && agg.includes("battleStart: state => evolution.battleStart(state)"));
check("L4", "BattleSetup.create 在开战时调用 MuzanSkills.battleStart",
  setupSrc.includes("window.MuzanSkills?.battleStart?.(state)"));
check("L5", "存档压缩 transientStateKeys 登记血墙三键",
  compact.includes(wallKeys));
check("L6", "稳定检查点 blockingKeys 登记血墙三键",
  checkpoint.includes(wallKeys));
check("L7", "报错恢复 preparePromptKeys 认血墙挂起为可恢复提示",
  recovery.includes('"awaitingBloodWallUid",'));
check("L8", "回合流转 cleanupPrompts 清血墙三键并兜底解锁",
  turnState.includes("hadBloodWall") && turnState.includes("b.awaitingBloodWallUid = null")
  && turnState.includes("b.bloodWallActivatedUid = null"));
check("L9", "副本 run 持续 + 残留专项实机 19/19、QA/公告/英文契约/AGENTS/日记同步",
  has("tools/qa-test-catalog.js", "test-450-muzan-run-growth-live.js")
  && has("tools/test-450-muzan-run-growth-live.js", "整个副本 run")
  && has("src/original/update-notice-recent.js", "整个副本 run 持续")
  && has("docs/original/game-settings.md", "whole dungeon run")
  && has(".ohmyagent/AGENTS.md", "整个副本 run")
  && has("docs/开发日记.md", "§450 复查四"));
check("L10", "口径：离开副本三处 state.explore=null，技能描述仍写「持续本局游戏」",
  has("src/original/dungeon-run-rewards.js", "state.explore = null")
  && has("src/original/data-muzan.js", "持续本局游戏（离开副本后属性恢复原值）")
  && !has("src/original/muzan-evolution.js", "战斗单位随副本结束销毁"));

// ── M. 🔵 非锁定技「发动 / 不发动」按键对齐全库范式（402/386/403/404）──
const controls = read("src/original/ui-hand-controls.js");
const wallBtnBind = read("src/original/battle-action-prompt-bindings.js");
const cardsCss = read("publish/battle-cards.css");
check("M1", "血墙两个按键：发动 / 跳过（不发动）+ ghost 放弃键",
  /data-muzan-wall-use="1"[^>]*>发动<\/button>/.test(controls)
  && controls.includes('data-muzan-wall-skip="1"')
  && controls.includes('>跳过（不发动）</button>'));
check("M2", "404：发动按钮 title 按当前 hp / 手牌实时算，不是静态说明",
  controls.includes("损失${loss}点生命值，弃置${kills}张【杀】牌")
  && controls.includes("各获得${loss}点护甲")
  && controls.includes("不可发动")
  && !controls.includes('title="代价：攻击力+魔力值生命值"'));
check("M3", "386：「不发动」按钮 title 写明放弃后的后果",
  controls.includes("不发动尸鬼术血墙：保留全部手牌、不损失生命值"));
check("M4", "403：专属 :disabled 置灰规则与 402 同口径（.38 + grayscale）",
  /\[data-muzan-wall-use\]:disabled \{ opacity: \.38; filter: grayscale\(\.85\)/.test(cardsCss)
  && cardsCss.includes("[data-roman-rage]:disabled"));
const qStart = wallBtnBind.indexOf("function queueWallPrompt");
const qEnd = wallBtnBind.indexOf("function bindGerdaComfortActions");
const queueFn = wallBtnBind.slice(qStart, qEnd);
const wallBindings = wallBtnBind.slice(
  wallBtnBind.indexOf('document.querySelector("[data-muzan-wall-use]")'),
  wallBtnBind.indexOf('document.querySelector("[data-skip-extract]")'));
check("M5", "两个按键走 queueWallPrompt → runWhenIdle 排队，不静默吞点击",
  qStart >= 0 && queueFn.includes("BattleActionGuard.runWhenIdle(label, task")
  && !queueFn.includes("if (state.battle?.locked || BattleEffects.animating)")
  && (wallBtnBind.match(/queueWallPrompt\(event/g) || []).length === 3
  && wallBindings.includes('document.querySelector("[data-muzan-wall-skip]")')
  && !wallBindings.includes("BattleActionGuard.run("));
check("M6", "402 同款：结算入口再复核当前状态，置灰按钮无法绕过",
  has("src/original/muzan-blood-wall.js", "if (!p.canActivate) { c.log(state")
  && has("src/original/muzan-blood-wall.js", "return false; }"));
check("M7", "按键专项实机 20/20 + QA / 公告 / AGENTS / 日记 / 英文契约同步",
  has("tools/qa-test-catalog.js", "test-450-muzan-wall-buttons-live.js")
  && has("tools/test-450-muzan-wall-buttons-live.js", "由玩家决定发动")
  && has("src/original/update-notice-recent.js", "非锁定技按键")
  && has(".ohmyagent/AGENTS.md", "非锁定技")
  && has("docs/开发日记.md", "§450 复查五")
  && has("docs/original/game-settings.md", "follow-up 5"));

check("I5", "边界复查实机 + 公告 + QA 登记同步",
  has("tools/qa-test-catalog.js", "test-450-muzan-skills-edge-live.js")
  && has("src/original/update-notice-recent.js", "直接扣血致死")
  && has("src/original/update-notice-recent.js", "改为摸"));

setImmediate(() => {
  console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
  console.log(`RESULT ${pass}/${total}`);
  if (!REVERT) { if (red.length) process.exit(1); return; }
  // 源码级 REVERT：注入后必须「恰好」打红下表对应断言，多打 / 少打都算失准。
  const EXPECT = {
    noMuzanButton: ["D1"], noRomanButton: ["D2"], noMuzanModal: ["D3"],
    noEventBranch: ["E1"], noProgress: ["E2"], noNursery: ["E3"], noTrigger: ["E4"],
    noAdvButton: ["F1"], noLines: ["A3"], noGrowth: ["G3"],
    noCommonSafeDiscard: ["K1"], noWallSafeDiscard: ["K2"],
    noThornSafeDiscard: ["H1", "K2"], noWallSyncMagic: ["K2"],
    noRuntimeClean: ["K3"], noEndingsSync: ["K4"],
    noBlackHandRebuild: ["H1"], noDeathHook: ["I1"],
    noWallFailSafe: ["I2"], noWallSettle: ["I2"], noDrawFeedback: ["I3"],
    noStatCleanup: ["I4"], noThornHook: ["H3"], noWallBind: ["H3"],
    noRunGrowthSync: ["L1"], noBattleStart: ["L2"], noEvoEntry: ["L3"],
    noBattleStartHook: ["L4"], noCompactWallKeys: ["L5"],
    noCheckpointWallKeys: ["L6"], noRuntimeWallKey: ["L7"],
    noTurnStateWallCleanup: ["L8"], noRunGrowthSpec: ["L9"],
    noWallButtonText: ["M1"], noWallRealtimeTitle: ["M2"],
    noWallSkipTitle: ["M3"], noWallDimCss: ["M4"],
    noWallQueue: ["M5"], noWallButtonsSpec: ["M7"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
});
