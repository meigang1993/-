// 680 三新角色技能复查护栏：偷牌「选择手牌」、异次元搬运限次 / 任意张 / 整批飞牌。
// 用户「偷牌是不是选择手牌，参考偷窃，异次元搬运是不是没有次数。继续复查3个角色有没有其他BUG」。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const INJ = R ? require("./check-680-injects.js") : null;
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const F = {
  chelsea: read(S + "chelsea-skills.js"), dargalis: read(S + "dargalis-skills.js"),
  core677: read(S + "new-character-677-core.js"),
  responses: read(S + "battle-combat-responses.js"), revealUI: read(S + "battle-response-ui.js"),
  once: read(S + "skill-once-per-turn.js"), turnState: read(S + "battle-turn-state.js"),
  access: read(S + "character-skill-access.js"), cost: read(S + "battle-card-playability-cost.js"),
  targeting: read(S + "battle-combat-targeting.js"), tip: read(S + "ui-selection-tip.js"),
  aiMoves: read(S + "battle-ai-skill-moves.js"), aiEval: read(S + "battle-ai-skill-evaluation.js"),
  uiTarget: read(S + "ui-battle-targeting.js"), handState: read(S + "ui-hand-state.js"),
  handBindings: read(S + "battle-action-hand-bindings.js"),
  compact: read(S + "store-compact.js"), checkpoint: read(S + "battle-save-checkpoint-validation.js"),
  recovery: read(S + "app-runtime-recovery.js"),
  catalog: read("tools/qa-test-catalog.js"), live: read("tools/test-679-new-character-skills-effects-live.js"),
  live680: read("tools/test-680-select-and-limit-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
if (R && INJ[R]) INJ[R](F);
const has = (s, x) => !!s && s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };

check("A1 偷牌走【偷窃】同款手牌展示：openPick 挂起 / responses 分发 / 敌方手牌背面",
  has(F.chelsea, 'mode: "chelseaPhantom"') && has(F.chelsea, "b.locked = true")
  && has(F.chelsea, 'return openPick(state, unit, victim);')
  && has(F.responses, 'if (p.mode === "chelseaPhantom")')
  && has(F.responses, "ChelseaSkills?.resolvePhantomPick")
  && has(F.revealUI, '|| p.mode === "chelseaPhantom"'));
check("A2 偷牌结算与【偷窃】同口径：状态牌消耗 / 归属守卫 / stealCard 飞牌 / 盗贼灵巧单一挂点",
  has(F.chelsea, "if (!card.stolenFromUid && !card.originSide) card.stolenFromUid = victim.uid;")
  && has(F.chelsea, 'type: "stealCard"') && has(F.chelsea, '"consumed", { forcedDiscard: true }')
  && has(F.chelsea, "afterGainCard(state, unit, victim, card)")
  && has(F.chelsea, "window.BattleCards?.afterHandLost?.(b, victim)")
  && !has(F.chelsea, 'if (has(unit, "盗贼灵巧")) core.line'));
check("A3 异次元搬运出牌阶段限一次：登记表 / 发动写标记 / 回合开始清 / 纵深拒绝",
  has(F.once, '["dargalisCarry", "usedDargalisCarry"]')
  && has(F.dargalis, "actor.usedDargalisCarry = true")
  && has(F.dargalis, "|| actor.usedDargalisCarry) return false")
  && has(F.turnState, "unit.usedDargalisCarry = false")
  // 680 第二轮复查：怪盗神影手挂起态补进存档三张清单（677 漏登），
  // 与 catherineStealPicker 等瞬时挂起态同口径，落盘不残留、报错恢复不误清。
  && has(F.compact, '"chelseaPhantomHand"')
  && has(F.checkpoint, '"chelseaPhantomHand"')
  && has(F.recovery, '"chelseaPhantomHand"'));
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
  && has(F.dargalis, "window.NoaCharmSkills?.onHandGained?.(state, receiver)")
  && has(F.dargalis, "window.BattleCards?.afterHandLost?.(b, actor)")
  && has(F.dargalis, "if (b?.animQueue) c._pendingDraw = true"));
check("A6 VM 真实装配：限次登记表阻断 + 三技能模块导出齐备",
  (() => {
    const c = vm.createContext({ window: {}, console, Math, Object, Set, Number, Array });
    [F.once, F.core677, F.dargalis, F.chelsea].forEach(src => vm.runInContext(src, c));
    return vm.runInContext(`!!(window.SkillOncePerTurn?.blocked
      && window.ChelseaSkills?.resolvePhantomPick && window.ChelseaSkills?.openPick
      && window.DargalisSkills?.carry && window.NewCharacter677Core?.gainCard)
      && window.SkillOncePerTurn.blocked({ usedDargalisCarry: true },
        { _skill: true, dargalisCarry: true }, {}) === true`, c);
  })());
check("A7 实机与登记：679 实机覆盖选牌链 / 限次 / 归属守卫，catalog 登记本轮文件",
  has(F.live, 'ck("S9 选择手牌真实点击链') && has(F.live, "A.carry4.blocked")
  && has(F.live, "stolenFromUid") && has(F.catalog, "check-680-new-character-skills-recheck.js")
  && has(F.catalog, "test-679-new-character-skills-effects-live.js")
  && has(F.catalog, "test-680-select-and-limit-live.js")
  && has(F.live680, 'ck("S8 UI 目标可选态')
  && has(F.live680, 'ck("S10 点队友后确定按钮启用'));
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
  console.log(`680 三新角色技能复查护栏  ${pass} / 8`);
  if (red.length) process.exit(1);
}
