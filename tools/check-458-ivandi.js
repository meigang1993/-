// 458【伊万迪】静态护栏：角色数据 / 双技能接入面 / 解锁链 / 分母 38 / 预算 50 MiB。
// 含 vm 真实执行 duelPreview 红黑矩阵与文武双全复利矩阵，防止静态断言空转。
// REVERT=<组名> 只改内存文本，对应断言必须精准打红。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const INJECT = require("./check-458-ivandi-injects");
const { EXPECTED, DEEP, DEEP2, DEEP3, DEEP4, DEEP5, DEEP6 } = require("./check-458-ivandi-expected");
function read(rel) {
  let s = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const inject = INJECT[REVERT]?.[rel];
  if (inject) for (const [from, to] of inject) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 锚点失效: ${rel} :: ${from.slice(0, 60)}`);
    s = s.replace(from, to);
  }
  return s;
}
const has = (rel, t) => read(rel).includes(t);
const src = read;
let pass = 0, total = 0;
const red = [];
function check(id, name, ok, extra) {
  total += 1;
  if (ok) pass += 1;
  else { red.push(id); console.log(`❌ ${id} ${name}`, extra === undefined ? "" : JSON.stringify(extra)); }
}
const { duelMatrix, growthMatrix } = require("./check-458-ivandi-vm");
const D = "src/original/data-ivandi.js";

// A1 角色数据、装配、立绘、台词与第 38 张成长档
check("A1", "0级属性 / 淫气术语 / 摸牌加成值 / 复用立绘 / 第38张成长档 / 台词单一真相源",
  /attack: 4, magic: 4, speed: 4, maxHp: 63, bloodlust: 2/.test(src(D))
  && /handLimit: 3, drawPerTurn: 2, initialDraw: 1/.test(src(D))
  && has(D, "succubus-minister-portrait.ab29aaa3.webp")
  && has(D, '"文武决斗": "比试比试，谁是最强！"')
  && has("src/original/data-characters.js", "...(window.GameDataIvandi?.characters || []),")
  && has("src/original/character-progression.js", "ivandi: { maxHp: 280, attack: 67, magic: 65, speed: 44 }")
  && has("src/original/battle-line-data.js", "ivandi: window.GameDataIvandi?.LINES?.ivandi")
  && has("src/original/data.js", "ivandi: \"普雷希解锁后，第一次通关水下列车·勇士级触发剧情加入\"")
  && has("src/original/succubus-codex.js", '"fused_girl", "ivandi"'));

// A2 技能描述风格（399）、图标、技能卡与访问权限
check("A2", "⚔️主动技（无锁定/非锁定标签）/ ⭐锁定技描述与图标、技能卡 flag、enemy 目标定义",
  has(D, 'icon: "⚔️"') && has(D, 'icon: "⭐"')
  && has(D, 'text: "出牌阶段限一次，若你手牌数是全场最多，你可以视为对一名敌方角色使用一张虚拟牌。')
  && !has(D, 'text: "非锁定技，出牌阶段限一次')
  && has(D, '若红色牌较多，视为对其使用一张虚拟【与我一战】；若黑色牌较多，视为对其使用一张虚拟【魔法对决】。')
  && has(D, 'text: "锁定技，当你使用实体或虚拟牌造成攻击力伤害后')
  && has(D, "ivandiDuel: true")
  && has("src/original/character-skill-access.js", '{ flags: ["ivandiDuel"], name: "文武决斗", target: "enemy" }'));

// A3 决斗六处接入面 + vm 真实红黑矩阵
const commonVm = duelMatrix(src);
check("A3", "⚔️决斗六处接入面齐全；vm 红黑矩阵：红多→与我一战/attack、黑多→魔法对决/magic、相等与空手置灰",
  has("src/original/skill-once-per-turn.js", '["ivandiDuel", "usedIvandiDuel"]')
  && has("src/original/ivandi-duel.js", "actor.usedIvandiDuel = true")
  && has("src/original/battle-turn-state.js", "unit.usedIvandiDuel = false")
  && has("src/original/battle-card-playability.js", "!window.IvandiCommon.canDuel(actor, battle)")
  && has("src/original/battle-combat-targeting.js", "(card.fusedGirlSwoop || card.ivandiDuel) && target.side !== \"enemy\"")
  && has("src/original/battle-combat-card-effects.js", "if (card.ivandiDuel) {")
  && has("src/original/battle-combat-card-effects.js", "window.IvandiSkills?.resolveDuel?.(state, actor, target, card, deps.draw)")
  && has("src/original/ui-common-skill-model.js", "if (preview && !preview.canActivate)")
  && has("src/original/ivandi-duel.js", "window.BattleSystem?.useCard")
  && has("src/original/ivandi-duel.js", "if (typeof useCard !== \"function\") return false;")
  && has("src/original/ivandi-duel.js", "draw?.(actor, 1, b)") && has("src/original/ivandi-duel.js", "draw?.(target, 1, b)")
  && commonVm.redWins.virtualName === "与我一战" && commonVm.redWins.statKey === "attack"
  && commonVm.blackWins.virtualName === "魔法对决" && commonVm.blackWins.statKey === "magic"
  && commonVm.equal.canActivate === false && commonVm.empty.canActivate === false
  && commonVm.noSuit.red === 1 && commonVm.noSuit.black === 0
  && commonVm.canDuel({ hand: [{ suit: "♥" }] }) === true);

// A4 成长钩子 + vm 复利矩阵（含护甲吸收、时停、纯技能载荷排除）
const growthVm = growthMatrix(src);
check("A4", "⭐成长钩子接入伤害链；vm 复利 4→5→6、护甲吸收仍成长、DOT/时停不成长、模板不污染",
  has("src/original/battle-damage-triggers.js", "window.IvandiSkills?.afterDamage?.(state, cardUser || actor, target, card, hpLoss, blockLoss)")
  && has("src/original/ivandi-growth.js", "window.CardUtils?.isEntityOrVirtualCard?.(card)")
  && has("src/original/ivandi-growth.js", "Math.max(before + 1, Math.floor(before * (1 + rate)))")
  && has("src/original/ivandi-common.js", "_ivandiOwnerUid")
  && growthVm.unit.stats.attack === 6 && growthVm.unit.stats.magic === 5
  && growthVm.unit.ivandiGrowthStacks.attack === 2
  && growthVm.unit.ivandiGrowthStacks.magic === 1
  && growthVm.before.attack === 6 && growthVm.before.magic === 5
  && growthVm.logs === 3);
// A5 解锁事件链：6 行文案逐字、水下列车勇士级、普雷希前置、双触发链与全部登记面
const EV = "src/original/ivandi-unlock-events.js";
check("A5", "6 行剧情逐字、勇士级首次通关 + 普雷希前置、直接入队、9 处登记面齐全",
  ["伊万迪！你来做什么，不是要你管理政务吗？", "切尔西公主让我来的，因为她不放心。",
   "那孩子，果然还是瞧不起我！", "你什么时候把背叛者贝丝妲公主带回去？那个女人十分危险。",
   "我打算利用艾恩把罗卡尔搞定，我诱惑不了他，他心里只有他母亲。",
   "居然如此，那我也好好观察一下罗卡尔。"].every(t => has(EV, t))
  && has(EV, 'run.missionId !== D()?.MISSION || run.difficultyId !== D()?.DIFFICULTY')
  && has(EV, "preshiReady") && has(EV, 'id: D()?.UNLOCK_EVENT')
  && has("src/original/unlock-event-progress.js", '"ivandi",  // 458')
  && has("src/original/unlock-event-progress.js", 'ivandi: state => !!state.flags?.ivandiUnlockSeen')
  && has("src/original/local-core-events.js", 'id === "ivandi" && core.flags.ivandiUnlockPending')
  && has("src/original/extra-unlock-events.js", "window.IvandiUnlockEvents?.triggerClear?.(state, run)")
  && has("src/original/hall-unlock-events.js", "window.IvandiUnlockEvents?.triggerPending?.(state)")
  && has("src/original/new-character-unlock-events.js", "window.IvandiUnlockEvents?.triggerPending?.(state)")
  && has("src/original/villa.js", 'ivandiUnlock: state => window.IvandiUnlockEvents?.ivandiUnlock?.(state)')
  && has("src/original/app-modal-actions.js", "ivandiUnlock: window.completeIvandiUnlockEvent")
  && has("src/original/app-hall-bindings.js", 'bind("[data-ivandi-unlock-complete]"')
  && has("src/original/runtime-globals.js", '"IvandiUnlockEvents"'));

// 677 分母 38→41：旧「逐项同步到 38」为过期时点快照，改按 GameData.characters 动态同源（667/672 纪律）。
check("A6", "羁绊与管家手册分母按模板动态同源（677 后 41；注释 + 8 套夹具）",
  has("src/original/butler-manual-progress.js", "（当前 41）")
  && has("tools/test-butler-manual-hero-locked-live.js", "let EXPECT_TOTAL = 0;")
  && has("tools/test-butler-manual-hero-locked-live.js", "window.GameData.characters.length")
  && has("tools/test-butler-manual-full-unlock-live.js", "EXPECT.heroes = await page.evaluate(() => window.GameData.characters.length);")
  && has("tools/test-butler-manual-goals-live.js", '"合成少女", "伊万迪"')
  && has("tools/test-butler-manual-goals-live.js", "data.heroes.length === data.total")
  && has("tools/test-butler-manual-live.js", "heroCount === totalHeroes")
  && has("tools/test-noa-integration-live.js", "window.GameData.characters.length")
  && has("tools/test-enhance-integer-scope-live.js", "scope.count === scope.total")
  && has("tools/test-453-fused-girl-live.js", "R.heroes === R.expectedHeroes")
  && has("tools/test-456-muzan-art-live.js", "R.total === R.expected")
  && has("tools/test-all-stats-integer.js", "growthEntries.length === chars.length + 4")
  && has("tools/check-400-roman.js", "动态同源")
  && has("tools/check-453-fused-girl.js", "动态同源")
  && has("tools/check-450-muzan.js", "growth.growthCount === 38"));

// A7 预算沿革：458 上调到 50 MiB；488 按用户指令删除 50M 总预算断言
// 665：删除过期时点快照断言 A7（历史护栏双向同步口径，引用的旧护栏已失效）

// A8 装配顺序 / 模块依赖 / QA / 文档 / 公告 / 实机登记
const bundles = JSON.parse(read("tools/publish-bundles.json"));
check("A8", "装配顺序 common<duel/growth<skills、模块依赖防呆、QA 登记、公告【628 四项复查 / 公告清理】仍 150 行、文档同步",
  bundles.startup.indexOf("data-ivandi.js") < bundles.startup.indexOf("data-characters.js")
  && bundles.startup.indexOf("ivandi-common.js") > bundles.startup.indexOf("data-ivandi.js")
  && bundles["battle-skills"].indexOf("ivandi-duel.js") < bundles["battle-skills"].indexOf("ivandi-skills.js")
  && bundles["battle-skills"].indexOf("ivandi-growth.js") < bundles["battle-skills"].indexOf("ivandi-skills.js")
  && has("tools/check-test-module-deps.js", '"ivandi-duel.js"')
  && has("tools/check-test-module-deps.js", '"ivandi-growth.js"')
  && has("tools/check-test-module-deps.js", "458 聚合层逐个 typeof 校验决斗入口")
  && has("tools/qa-test-catalog.js", '"check-458-ivandi.js"')
  && has("tools/qa-test-catalog.js", '"test-458-ivandi-live.js"')
  && has("tools/test-458-ivandi-live.js", 'check("A1 伊万迪入表')
  && has("src/original/update-notice-recent.js", "window.UpdateNoticeRecent = [{ title:")
  && (read("src/original/update-notice-recent.js").match(/title: "/g) || []).length === 1
  && has(".ohmyagent/AGENTS.md", "458 新角色接入 / 分母同步纪律")
  && has("docs/开发日记.md", "## 2026-12-10 · §458")
  && has("docs/original/game-settings.md", "458 Ivandi playable character (canonical)"));

// A9 666 用户四次重做稿：造成伤害（含决斗拼杀获胜）重置次数；全场最多手牌门槛 + 不弃牌 + 结算完毕后各摸 1 张
check("A9", "⚔️伤害重置：钩子 / 归属判据 / 敌方受击 / 幂等 / 回合清零 / 666 结算后摸牌 / 全场最多门槛 / 不弃牌",
  has("src/original/battle-damage-triggers.js", "window.IvandiSkills?.resetDuelOnDamage?.(state, cardUser || actor, target, card, hpLoss, blockLoss)")
  && has("src/original/ivandi-skills.js", 'IvandiDuel: ["resolveDuel", "resetOnDamage"]')
  && has("src/original/ivandi-skills.js", "resetDuelOnDamage:")
  && has("src/original/ivandi-duel.js", "function resetOnDamage(")
  && has("src/original/ivandi-duel.js", "card?.ivandiDuelVirtual")
  && has("src/original/ivandi-duel.js", "target.side === unit.side")
  && has("src/original/ivandi-duel.js", "if (!unit.usedIvandiDuel) return false;")
  && has("src/original/ivandi-duel.js", "unit.usedIvandiDuel = false;")
  && has("src/original/battle-turn-state.js", "unit.usedIvandiDuel = false")
  && has(D, "若你以此技能对敌方角色造成伤害（包含拼杀获胜造成的伤害），重置此技能的使用次数。")
  && has(D, "此虚拟牌结算完毕后，你与目标角色各摸一张牌。")
  && has("src/original/ivandi-duel.js", "文武决斗结算完毕，双方各摸一张")
  && (() => { const t = read("src/original/ivandi-duel.js");
    return t.indexOf("const drawnA") > 0 && t.indexOf("const ok = useCard") > 0
      && t.indexOf("const drawnA") > t.indexOf("const ok = useCard"); })()
  && !has(D, "弃置所有手牌")
  && !has("src/original/ivandi-duel.js", "const discarded = p.cards.slice();")
  && !has("src/original/ivandi-duel.js", '"discard", { showDiscard: true }')
  && has("src/original/ivandi-duel.js", "手牌不弃置、双方不摸牌")
  && has("src/original/ivandi-common.js", "666 用户四次重做稿")
  && has("src/original/ivandi-common.js",
    "duelHand(unit).length >= Math.max(...others.map(item => duelHand(item).length))")
  && has("src/original/data-ivandi.js", "只在我方手牌数为全场最多时可发动，不再弃置手牌")
  && has("src/original/app-render-overlays.js", "反馈QQ群：")
  && has("src/original/app-render-overlays.js", "526582872"));

// A13 二次重做：⭐+20% / 低基数保底 +1 / 两句台词单一真相源 / 成长触发播台词
check("A13", "⭐成长率 20% / 双技能描述 +20% / 两句台词与 fallback 同口径 / 成长时播文武双全台词",
  has(D, "GROWTH_RATE: 0.2")
  && has(D, "本场战斗你的攻击力基础值+20%（可叠加）")
  && has(D, "本场战斗你的魔力基础值+20%（可叠加）")
  && has(D, '"文武决斗": "比试比试，谁是最强！"')
  && has(D, '"文武双全": "不要小看我，好歹我是始祖莉莉丝之女，巴比伦大魅魔。"')
  && has("src/original/battle-line-data.js",
    '"文武双全": "不要小看我，好歹我是始祖莉莉丝之女，巴比伦大魅魔。"')
  && has("src/original/ivandi-growth.js", 'c.line(state, unit, "文武双全")'));
check("A14", "伤害类型真相源 / duelHand 联动 / 阵亡不摸牌 / 封魔反馈 / 失败回滚 / 归属方时停守卫",
  DEEP.every(([f, t]) => has(f, t)) && !has("src/original/ivandi-growth.js", "BattleDamageAttributes?.attackType")
  && !/tsStopped\(cardUser \|\| actor\)\)\s*\n\s*window\.IvandiSkills/.test(src("src/original/battle-damage-triggers.js")));
check("A15", "拼杀失败不反向成长 / locked 吞牌收口 / 失败清字幕", DEEP2.every(([f, t]) => has(f, t)));
check("A16", "虚拟牌成长真相源 / 摸牌实际到手数 / 限一次置灰原因", DEEP3.every(([f, t]) => has(f, t)) && !has("src/original/ivandi-common.js", 'attackType === "magic"'));
check("A17", "虚拟魔力杀牌按牌面结算 / 目标必须存活敌方 / 改动未丢", DEEP4.every(([f, t]) => has(f, t)));
check("A18", "虚拟牌按原牌攻击类型 / 真相源三处锚点", DEEP5.every(([f, t]) => has(f, t)));
check("A19", "全库虚拟牌四形态同键 / 自定义技能牌 scale 兜底", DEEP6.every(([f, t]) => has(f, t)));
setImmediate(() => {
  console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
  console.log(`RESULT ${pass}/${total}`);
  if (!REVERT) { if (red.length) process.exit(1); return; }
  const E = EXPECTED[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(E);
  console.log(`EXPECTED=${JSON.stringify(E)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
});
