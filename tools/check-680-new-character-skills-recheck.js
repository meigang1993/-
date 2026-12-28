// 680 三新角色技能复查护栏：偷牌「选择手牌」、异次元搬运限次 / 任意张 / 整批飞牌。
// 用户「偷牌是不是选择手牌，参考偷窃，异次元搬运是不是没有次数。继续复查3个角色有没有其他BUG」。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const INJ = R ? require("./check-680-injects.js") : null;
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const F = {
  chelsea: read(S + "chelsea-skills.js"), picker: read(S + "chelsea-phantom-picker.js"),
  dargalis: read(S + "dargalis-skills.js"),
  core677: read(S + "new-character-677-core.js"),
  responses: read(S + "battle-combat-responses.js"), revealUI: read(S + "battle-response-ui.js"),
  once: read(S + "skill-once-per-turn.js"), turnState: read(S + "battle-turn-state.js"),
  access: read(S + "character-skill-access.js"), cost: read(S + "battle-card-playability-cost.js"),
  targeting: read(S + "battle-combat-targeting.js"), tip: read(S + "ui-selection-tip.js"),
  aiMoves: read(S + "battle-ai-skill-moves.js"), aiEval: read(S + "battle-ai-skill-evaluation.js"),
  uiTarget: read(S + "ui-battle-targeting.js"), handState: read(S + "ui-hand-state.js"),
  handBindings: read(S + "battle-action-hand-bindings.js"),
  compact: read(S + "store-compact.js"), snapshot: read(S + "store-main-snapshot.js"),
  checkpoint: read(S + "battle-save-checkpoint-validation.js"),
  recovery: read(S + "app-runtime-recovery.js"),
  catalog: read("tools/qa-test-catalog.js"), live: read("tools/test-679-new-character-skills-effects-live.js"),
  live680: read("tools/test-680-select-and-limit-live.js"),
  live681: read("tools/test-681-ownership-recheck-live.js"),
  live682: read("tools/test-682-enemy-convert-player-card-live.js"),
  live683: read("tools/test-683-new-character-skills-recheck-live.js"),
  cardUtils: read(S + "card-utils.js"),
  sword: read(S + "virtual-dragon-sword-skills.js"),
  live685: read("tools/test-685-unlimited-carry-raptor-live.js"),
  noaCharm: read(S + "noa-charm-skills.js"),
  cardsSystem: read(S + "battle-cards-system.js"),
  diary: read("docs/开发日记.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
if (R && INJ[R]) INJ[R](F);
const has = (s, x) => !!s && s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };

check("A1 偷牌走【偷窃】同款手牌展示：多选统一发动 / 逐敌 openPick / responses 分发 / 敌方手牌背面",
  has(F.chelsea, 'mode: "chelseaPhantom"') && has(F.chelsea, "b.locked = true")
  && has(F.picker, "function activate(state)")
  && has(F.picker, 'S()?.openPick?.(state, unit, victim);')
  && has(F.responses, 'if (p.mode === "chelseaPhantom")')
  && has(F.responses, "ChelseaSkills?.resolvePhantomPick")
  && has(F.revealUI, '|| p.mode === "chelseaPhantom"'));
check("A2 偷牌结算与【偷窃】同口径：状态牌消耗 / 归属守卫 / stealCard 飞牌 / 盗贼灵巧单一挂点",
  has(F.chelsea, "if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = victim.uid;")
  && has(F.chelsea, 'type: "stealCard"') && has(F.chelsea, '"consumed", { forcedDiscard: true }')
  && has(F.chelsea, "afterGainCard(state, unit, victim, card)")
  && has(F.chelsea, "window.BattleCards?.afterHandLost?.(b, victim)")
  && !has(F.chelsea, 'if (has(unit, "盗贼灵巧")) core.line'));
check("A3 异次元搬运限一次（687 调整）：登记表 / 标记 / 纵深拒绝 / 回合清零 + 存档三张清单",
  has(F.once, '["dargalisCarry", "usedDargalisCarry"]')
  && has(F.dargalis, "actor.usedDargalisCarry = true")
  && has(F.dargalis, "|| actor.usedDargalisCarry) return false")
  && has(F.turnState, "unit.usedDargalisCarry = false")
  // 680 第二轮复查：怪盗神影手挂起态补进存档三张清单（677 漏登），
  // 与 catherineStealPicker 等瞬时挂起态同口径，落盘不残留、报错恢复不误清。
  && has(F.compact, '"chelseaPhantomHand"')
  && has(F.checkpoint, '"chelseaPhantomHand"')
  && has(F.recovery, '"chelseaPhantomHand"')
  // 681 归属复查：压缩存档剥除 stolenFromUid 前统一固化 originSide，
  // 覆盖「偷取/转交后还在手牌里、从未入堆」的敌方来源牌，读档不丢阵营。
  && has(F.compact, "fixBattleOwnership(data);\n    stripTransientUiState(data);")
  && has(F.compact, "b.checkpointPiles?.ally")
  && has(F.snapshot, "fixBattleOwnership(data)")
  && has(F.compact, "window.CardOwnership.fix(b, card)"));
check("A4 任意张手牌接回全库多选牌链：cost / needsHandChoice / 点牌分支 / 确定判据 / 提示条 / AI",
  has(F.access, 'name: "异次元搬运", target: "friendlyOther", cost: "cards"')
  && has(F.cost, "!!card?.dargalisCarry")
  && has(F.targeting, "b.selectedSkillCard?.dargalisCarry")
  && has(F.targeting, "card?.dargalisCarry) && !(card._bagIndexes || b.selectedBagIndexes || []).length")
  && has(F.tip, "选择任意张手牌交给一名其他队友")
  && has(F.aiMoves, "if (skill?.dargalisCarry)")
  && has(F.aiEval, "if (card.dargalisCarry)")
  // 680 第二轮复查：点队友守卫 / UI 目标可选态 / 确定按钮 / 双击手牌四处同源修复。
  && has(F.targeting, "if (card.dargalisCarry && target.uid === actor.uid) return false")
  && has(F.targeting, "!card.dargalisCarry && !card.demonPoker")
  && has(F.uiTarget, "if (card?.dargalisCarry) allowed = unitData.side === actorSide(battle)")
  && has(F.uiTarget, "? unitData.uid !== battle.activeUid && unitData.hp > 0")
  && has(F.handState, "card?.allyTarget && !card?.dargalisCarry")
  && has(F.handBindings, "!skillCard?.dargalisCarry"));
check("A5 同阵营交牌整批飞牌：一条 giveCards 带 stagger:0 / onHandGained / afterHandLost",
  has(F.dargalis, 'type: "giveCards"') && has(F.dargalis, "stagger: 0")
  && has(F.dargalis, "window.NoaCharmSkills?.onHandGained?.(state, receiver, actor, unique)")
  && has(F.dargalis, "window.BattleCards?.afterHandLost?.(b, actor)")
  && has(F.dargalis, "if (b?.animQueue) c._pendingDraw = true"));
check("A6 VM 真实装配：限一次登记表确实阻断 + 三技能模块导出齐备",
  (() => {
    const c = vm.createContext({ window: {}, console, Math, Object, Set, Number, Array });
    [F.once, F.core677, F.dargalis, F.chelsea].forEach(src => vm.runInContext(src, c));
    return vm.runInContext(`!!(window.SkillOncePerTurn?.blocked
      && window.ChelseaSkills?.resolvePhantomPick && window.ChelseaSkills?.openPick
      && window.DargalisSkills?.carry && window.NewCharacter677Core?.gainCard)
      && window.SkillOncePerTurn.FLAGS.some(([f, k]) => f === "dargalisCarry"
        && k === "usedDargalisCarry")
      && window.SkillOncePerTurn.blocked({ usedDargalisCarry: true },
        { _skill: true, dargalisCarry: true }, {}) === true`, c);
  })());
check("A7 实机与登记：679 实机覆盖选牌链 / 限一次 / 归属守卫，catalog 登记本轮文件",
  has(F.live, 'ck("S9 神影手真实点击链') && has(F.live, "A.carry4.second")
  && has(F.live, "stolenFromUid") && has(F.catalog, "check-680-new-character-skills-recheck.js")
  && has(F.catalog, "test-679-new-character-skills-effects-live.js")
  && has(F.catalog, "test-680-select-and-limit-live.js")
  && has(F.live680, 'ck("S8 UI 目标可选态')
  && has(F.live680, 'ck("S10 点队友后确定按钮启用')
  && has(F.catalog, "test-681-ownership-recheck-live.js")
  && has(F.live681, 'ck("S10 读档压缩后归属不丢'))
  && has(F.live681, 'ck("S14 checkpoint 落盘形态');
check("A9 敌方转换玩家牌：convertAs 归属继承单一真相源 + 682 实机登记",
  has(F.cardUtils, "window.CardOwnership?.inheritOwnership?.(costCard)")
  && has(F.catalog, "test-682-enemy-convert-player-card-live.js")
  && has(F.live682, 'ck("S1 敌方持已固化玩家牌做 convertAs')
  && has(F.live682, 'ck("S5 681 压缩链')
  && has(F.live682, 'ck("S6 反向风险对照'));
check("A10 683 盗贼灵巧统一挂点：全库转交链转发 / 牌级去重 / 入堆剥除 / 实机登记",
  has(F.noaCharm, "window.ChelseaSkills?.onHandGained?.(state, unit, from, cards)")
  && has(F.chelsea, "function onHandGained(state, unit, from, cards)")
  && has(F.chelsea, "card._chelseaDexDone = true")
  && has(F.cardsSystem, "delete landed._chelseaDexDone")
  && has(F.catalog, "test-683-new-character-skills-recheck-live.js")
  && has(F.live683, 'ck("S6 683 真缺口修复')
  && has(F.live683, 'ck("S7 去重标记入堆剥除'));
check("A11 685/687 登记：迅猛龙姬非先手判据 / 限一次搬运实机 / catalog / 日记",
  has(F.sword, "unit.raptorPrincessActive = firstAlly === unit.uid")
  && has(F.sword, "!!actor?.raptorPrincessActive")
  && has(F.catalog, "test-685-unlimited-carry-raptor-live.js")
  && has(F.live685, 'ck("S1 异次元搬运出牌阶段限一次')
  && has(F.live685, 'ck("S3 迅猛龙姬不是最先行动')
  && has(F.diary, "## §685") && has(F.diary, "## §687"));
check("A8 版本戳 html / electron 同源且高于 678 轮次",
  (() => {
    const h = Number((F.html.match(/20260915-(\d+)/) || [])[1] || 0);
    const p = Number((F.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || 0);
    return h > 760 && h === p;
  })());
const EXPECTED = R && INJ.expected[R];
if (R) {
  const got = red.slice();
  const ok = EXPECTED && got.length === EXPECTED.length
    && EXPECTED.every((x, i) => got[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${EXPECTED}] got=[${got}]`);
  if (!ok) process.exit(1);
} else {
  red.forEach(x => console.log("❌ " + x));
  console.log(`680 三新角色技能复查护栏  ${pass} / 11`);
  if (red.length) process.exit(1);
}
