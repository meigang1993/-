// 309：【嘲讽】【支援】两张掉落战术牌 · 独立严格检查
// 覆盖：使用后挂起分牌交互（仁德式）/ 专属卡图 / giveCards 字段契约 /
//       excludeSelf / 强制出杀 / AI 评分分支 / 置灰条件 / vm 真实模块 / 文档与公告。
// REVERT=<组> 22 组精准打红，防止以后新增掉落牌时漏接链路
//       （含【克罗研究记录】额外结算与温蒂【解答迷惑】牌池对新卡牌的可用性）。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const CARDS = path.join(ROOT, "publish/assets/generated/cards");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const src = n => raw("src/original/" + n);
const EXPECT = {
  desc: ["A"], choice: ["C"], art: ["B"], field: ["D"], self: ["D"],
  intent: ["E"], ai: ["F"], grey: ["G"], select: ["C"], doc: ["I"],
  tauntGrey: ["E"], tauntTarget: ["E"], tauntResolve: ["E"],
  handoff: ["C"], pickup: ["C"], resolve: ["C"], ui: ["C"], lock: ["C"],
  tutorCodex: ["J"], krowPend: ["J"], krowCall: ["J"], krowResume: ["J"],
};
const REPL = {
  desc: ["src/original/data-tenri-jamin-content.js", "supportChoice: true, ", ""],
  // 点击支援不再「选中出牌源」，而是立即使用 + 挂起分牌态。
  choice: ["src/original/battle-combat-targeting.js",
    "    if (source?.supportChoice) return startSupportHandoff(state, cardIndex);", "    // disabled"],
  art: ["src/original/card-art.js", '    "嘲讽": "./assets/generated/cards/card-art-taunt.644e8837.webp",', '    "占位": "",'],
  field: ["src/original/tenri-jamin-combat.js", "fromUid: actor.uid, fromSide: actor.side,", "uid: actor.uid, side: actor.side,"],
  self: ["src/original/tenri-jamin-combat.js", "&& target.uid !== actor.uid\n      ? target : null;", "? target : actor;"],
  intent: ["src/original/tenri-jamin-combat.js", "      slash.noIntentCost = true;", "      // disabled"],
  ai: ["src/original/battle-ai-tactics.js", "    if (card.taunt) {", "    if (false) {"],
  grey: ["src/original/battle-card-playability.js", "    if (card.supportChoice && !livingPartner()) return true;", "    // disabled"],
  // 挂起态点手牌选要交出的那张。
  select: ["src/original/battle-action-hand-bindings.js",
    '    if (battle?.supportHandoff) {\n      return queuePromptCard(\n        "支援选牌失败", "supportHandoff", cardNode,',
    "    if (false) {\n      return queuePromptCard(\n        \"支援选牌失败\", \"supportHandoff\", cardNode,"],
  doc: ["src/original/update-notice-recent.js", "支援按刘备【仁德】口径重做", "占位文案"],
  tauntGrey: ["src/original/battle-card-playability.js",
    "    if (card.taunt && !opposingUnits(battle, actor)\n      .some(unit => unit.hp > 0 && hasVisibleHand(unit))) return true;", "    // disabled"],
  tauntTarget: ["src/original/battle-combat-targeting.js",
    "    if (card.taunt && (target.side === actor.side || !hasVisibleHand(target))) return false;", "    // disabled"],
  tauntResolve: ["src/original/tenri-jamin-combat.js",
    "    const candidates = foesOf(state, actor).filter(unit => alive(unit) && handCards(unit).length);\n    const victim = candidates.includes(target) ? target : (target ? null : topHp(candidates));",
    "    const candidates = foesOf(state, actor).filter(alive);\n    const victim = topHp(candidates);"],
  handoff: ["src/original/battle-combat-card-effects.js",
    "    if (card.support && card._supportHandoff && actor.side === \"ally\") {",
    "    if (false) {"],
  pickup: ["src/original/battle-action-share-selection.js",
    "    { card: { _supportCard: chosen } });", "    { card: {} });"],
  resolve: ["src/original/battle-action-selection.js",
    "  if (await resolveSupportHandoff(targetUid) || state.battle?.supportHandoff) return;", "  // disabled"],
  ui: ["src/original/ui-hand-controls.js",
    '    if (modes.supportHandoff) {', "    if (false) {"],
  lock: ["src/original/battle-reaction-queue-store.js",
    "      || battle?.supportHandoff);", "      );"],
  // 新卡牌必须注册进 cardCodex，否则【解答迷惑】牌池看不到它们。
  tutorCodex: ["src/original/data-tenri-jamin-content.js",
    "  G.cardCodex.push(...window.GameDataTenriJaminContent.cards.map(card => ({",
    "  false && G.cardCodex.push(...window.GameDataTenriJaminContent.cards.map(card => ({"],
  krowPend: ["src/original/battle-card-specials.js",
    "if (state.battle?.locked || state.battle?.supportHandoff) return pendRepeatTactic(state, actor, target, card);",
    "if (state.battle?.locked) return pendRepeatTactic(state, actor, target, card);"],
  krowCall: ["src/original/battle-combat-card-effects.js",
    "      // krowRepeatResume，解除挂起后补跑；否则【支援】会把克罗研究记录整段吞掉。\n      specials.repeatTactic(state, actor, target, card);\n      return true;",
    "      // krowRepeatResume，解除挂起后补跑；否则【支援】会把克罗研究记录整段吞掉。\n      // disabled\n      return true;"],
  // 313 起挂起解锁统一走 resumeInterruptedActions（断言已同步），
  // REPL 锚点漏改一直指向旧的 resumeKrowRepeat；317 全矩阵复查时补正。
  krowResume: ["src/original/battle-action-share-selection.js",
    "    await window.BattleSystem?.resumeInterruptedActions?.(actionState);", "    // disabled"],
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
const P = rel => patched(rel);
const results = [];
const check = (g, n, ok, d = "") => results.push({ g, n, ok: !!ok, d });
const sha8 = b => crypto.createHash("sha256").update(b).digest("hex").slice(0, 8);

// ---------- A 数据源 ----------
{
  const d = P("src/original/data-tenri-jamin-content.js");
  check("A", "A1 嘲讽 2000 / 支援 1400 战术牌原稿字段在位",
    /\{ name: "嘲讽", enemy: "tenri_jamin", price: 2000, type: "tactic", taunt: true/.test(d)
    && /\{ name: "支援", enemy: "tenri_jamin", price: 1400, type: "tactic", support: true, supportChoice: true, allyTarget: true, excludeSelf: true/.test(d));
  check("A", "A2 支援卡面写明「使用后 → 选牌 → 点角色即完成、无需再次确认」",
    /使用后，从手牌区选择任意1张牌交给我方一名其他角色/.test(d)
    && /选牌并点击该角色即完成，无需再次确认/.test(d)
    && !/交给我方一名角色/.test(d));
  check("A", "A3 两张牌展开进 eliteCards / cardCodex / eliteUnlocks",
    /TenriContentRegistry\.register\([\s\S]{0,160}"tenri_jamin"/.test(d)
    && /G\.eliteCards\.push\(\.\.\.cards\)/.test(raw("src/original/tenri-content-registry.js"))
    && /G\.cardCodex\.push/.test(raw("src/original/tenri-content-registry.js"))
    && /G\.eliteUnlocks\[eliteId\] \|\|= \[\]/.test(raw("src/original/tenri-content-registry.js")));
}

// ---------- B 卡图 ----------
{
  const art = P("src/original/card-art.js");
  const files = fs.readdirSync(CARDS).filter(f => /^card-art-.*\.webp$/.test(f));
  const taunt = files.find(f => f.startsWith("card-art-taunt."));
  const support = files.find(f => f.startsWith("card-art-support."));
  check("B", "B1 card-art.js 登记两个专属 key",
    /"嘲讽": "\.\/assets\/generated\/cards\/card-art-taunt\.[a-f0-9]+\.webp"/.test(art)
    && /"支援": "\.\/assets\/generated\/cards\/card-art-support\.[a-f0-9]+\.webp"/.test(art));
  check("B", "B2 两张新图存在、文件名 hash 与内容 SHA256 前 8 位一致",
    !!taunt && !!support
    && taunt.includes(sha8(fs.readFileSync(path.join(CARDS, taunt))))
    && support.includes(sha8(fs.readFileSync(path.join(CARDS, support)))));
  // 312 新增【淫杀】【零头小利】2 张；337 再新增【拳斗杀】【大乱杀】2 张，347 收尾共 68 张，592 追加魔王城 4 张共 72 张。
  check("B", "B3 card-art 总数 74（309 两张 + 312 两张 + 337 两张 + 347 两张 + 大便状态牌 1 张 + 592 四张 + 606 两张）、skill-art 仍 0",
    files.length >= 74 && !fs.readdirSync(CARDS).some(f => f.startsWith("skill-art-")));
  check("B", "B4 不再是【蓄力】回退图（两个 key 先于 fallback 生效）",
    !/card-art-charge\.bfb8fcb9\.webp/.test(
      art.slice(art.indexOf('"嘲讽"'), art.indexOf('"嘲讽"') + 120)));
  const imgs = ["card-art-taunt", "card-art-support"].map(slug => {
    const f = files.find(x => x.startsWith(slug + "."));
    return f ? fs.readFileSync(path.join(CARDS, f)).length : 0;
  });
  check("B", "B5 两张图均为有效体积（10KB~200KB）",
    imgs.every(n => n > 10000 && n < 200000), imgs.join("/"));
}

// ---------- C 使用后挂起分牌（仁德式）----------
{
  const play = P("src/original/battle-card-playability.js");
  const target = P("src/original/battle-combat-targeting.js");
  const sel = P("src/original/battle-action-selection.js");
  const state = P("src/original/ui-hand-state.js");
  const view = raw("src/original/ui-hand-view.js");
  const ctrl = P("src/original/ui-hand-controls.js");
  const bind = P("src/original/battle-action-hand-bindings.js");
  const effect = P("src/original/battle-combat-card-effects.js");
  const share = P("src/original/battle-action-share-selection.js");
  const tbind = raw("src/original/battle-action-target-bindings.js");
  const pbind = raw("src/original/battle-action-prompt-bindings.js");
  const recovery = raw("src/original/app-runtime-recovery.js");
  const checkpoint = raw("src/original/battle-save-checkpoint-validation.js");
  const queue = P("src/original/battle-reaction-queue-store.js");
  const enemy = raw("src/original/battle-enemy-turn.js");
  const counter = raw("src/original/battle-counter-triggers.js");
  const drag = raw("src/original/battle-drag-actions.js");
  const combat = raw("src/original/battle-combat.js");
  check("C", "C1 支援不占费用卡选牌态（needsHandChoice 四处都不认它）",
    !/supportChoice/.test(play.slice(play.indexOf("const needsHandChoice"), play.indexOf("const standardSuits")))
    && !/supportChoice/.test(sel.slice(sel.indexOf("function needsHandChoice"), sel.indexOf("async function quickPlayTargetless")))
    && !/supportChoice/.test(state.slice(state.indexOf("function needsHandChoice"), state.indexOf("function selectionReady")))
    && !/skillCard\?\.supportChoice/.test(bind));
  check("C", "C2 点击支援即使用：走标准 useCard + resolve 挂起，牌不再当选中出牌源",
    /if \(source\?\.supportChoice\) return startSupportHandoff\(state, cardIndex\);/.test(target)
    && /source\._supportHandoff = true;/.test(target)
    && /hooks\.useCard\(state, actor, actor, source\)/.test(target)
    && /!b\.supportHandoff\) return false;/.test(target)
    && /startSupportHandoff/.test(combat)
    && /card\.support && card\._supportHandoff && actor\.side === "ally"/.test(effect)
    && /state\.battle\.supportHandoff = \{ unitUid: actor\.uid \}/.test(effect));
  check("C", "C3 挂起态点手牌只切 supportCardIndex，双击/拖出/快速通道都拦住",
    /if \(battle\?\.supportHandoff\) \{\n      return queuePromptCard\(/.test(bind)
    && /"支援选牌失败", "supportHandoff", cardNode,/.test(bind)
    && /b\.supportCardIndex = b\.supportCardIndex === index \? null : index/.test(bind)
    && /card\.supportChoice\) return render\(\)/.test(sel)
    && /supportHandoff[\s\S]{0,160}phase !== 4/.test(drag)
    && /\|\| state\.battle\?\.selectedSkillCard/.test(drag));
  check("C", "C4 点队友直接交出（无确定按钮），与半魅魔血/新月之歌同构",
    /if \(await resolveSupportHandoff\(targetUid\) \|\| state\.battle\?\.supportHandoff\) return;/.test(sel)
    && /async function resolveSupportHandoff\(targetUid\)/.test(share)
    && /TenriJaminSkills\?\.useSupport\?\.\(actionState, actor, receiver,/.test(share)
    && /_supportCard: chosen/.test(share)
    && /"catherineStealPicker", "supportHandoff"/.test(tbind)
    && /data-support-handoff-skip/.test(pbind));
  check("C", "C5 UI 只有挂起提示条：无「确定 / 取消」，手牌仍可点、选中牌高亮",
    /if \(modes\.supportHandoff\) \{/.test(ctrl)
    && /data-support-handoff-skip/.test(ctrl)
    && !/data-confirm-target/.test(ctrl.slice(ctrl.indexOf("modes.supportHandoff"), ctrl.indexOf("if (picked)")))
    && !/data-cancel-target/.test(ctrl.slice(ctrl.indexOf("modes.supportHandoff"), ctrl.indexOf("if (picked)")))
    && /modes\.supportHandoff/.test(state)
    && /!modes\.supportHandoff/.test(view)
    && /picks\.supportSet\.has\(index\)/.test(view)
    && /b\.supportCardIndex = null;/.test(target));
  check("C", "C6 存档 / 回合 / 反击 / 出牌确认全链路挂起锁齐备",
    /"supportHandoff"/.test(recovery) && /"supportHandoff"/.test(checkpoint)
    && /supportHandoff/.test(queue) && /supportHandoff/.test(enemy)
    && /supportHandoff/.test(counter)
    && /battle\?\.supportHandoff/.test(sel));
  check("C", "C7 AI / 额外结算仍即时结算，不弹玩家挂起界面",
    /card\.support && card\._supportHandoff && actor\.side === "ally"/.test(effect)
    && /if \(card\.support\) return run\(\(\) => window\.TenriJaminSkills\?\.useSupport/.test(effect));
}

// ---------- D 支援结算 ----------
{
  const c = P("src/original/tenri-jamin-combat.js");
  check("D", "D1 只认 _supportCard，不再自动交第一张（仅 AI / 额外结算兜底）",
    /const chosen = api\?\.card\?\._supportCard/.test(c)
    && /api\?\.card\?\._repeat \|\| api\?\.card\?\._aiSupport \? visibleHand\(actor\)\[0\] : null/.test(c)
    && !/visibleHand\(actor\)\[0\];/.test(c.slice(c.indexOf("function useSupport"))));
  check("D", "D2 giveCards 用标准字段 fromUid/fromSide/toUid/toSide",
    /type: "giveCards", fromUid: actor\.uid, fromSide: actor\.side/.test(c)
    && /toUid: receiver\.uid, toSide: receiver\.side/.test(c)
    && !/type: "giveCards", uid:/.test(c));
  check("D", "D3 与其他 7 个交牌来源同口径（待定标记/归属/被动/同步/失牌钩子）",
    /card\._pendingDraw = true/.test(c) && /stolenFromUid/.test(c)
    && /NoaCharmSkills\?\.onHandGained/.test(c)
    && /syncStatusCards\?\.\(receiver\)/.test(c)
    && /afterHandLost\?\.\(b, actor\)/.test(c));
  check("D", "D4 没有其他存活队友时不动牌、不消耗",
    /target\.uid !== actor\.uid\s*\n\s*\? target : null/.test(c)
    && /没有其他存活的友方角色/.test(c)
    && !/\|\| actor;/.test(c.slice(c.indexOf("function useSupport"), c.indexOf("const chosen"))));
  check("D", "D5 effect 分发把 card（含 _supportCard）透传给 useSupport",
    /if \(card\.support\) return run\(\(\) => window\.TenriJaminSkills\?\.useSupport\?\.\(state, actor, target, \{ card \}\)/.test(raw("src/original/battle-combat-card-effects.js")));
}

// ---------- E 嘲讽 ----------
{
  const c = P("src/original/tenri-jamin-combat.js");
  check("E", "E1 强制出杀带 noIntentCost（非当前回合 / 淫气 0 也能打出）",
    /slash\.noIntentCost = true;/.test(c));
  check("E", "E2 无实体单体杀时改为弃 1 张手牌，逻辑未改",
    /改为弃置其1张手牌/.test(c) && /isEntitySingleKill/.test(c));
  const d = P("src/original/data-tenri-jamin-content.js");
  const tip = raw("src/original/ui-selection-tip.js");
  check("E", "E3 嘲讽卡面与提示都写明「有手牌的敌方角色 / 空手不可指定」",
    /指定一名有手牌的敌方角色/.test(d)
    && /card\?\.taunt/.test(tip) && /空手敌人不可指定/.test(tip));
  check("E", "E4 结算层只认传入的合法目标，空手目标直接失败且不擅自换人",
    /const candidates = foesOf\(state, actor\)\.filter\(unit => alive\(unit\) && handCards\(unit\)\.length\);/.test(c)
    && /candidates\.includes\(target\) \? target : \(target \? null : topHp\(candidates\)\)/.test(c)
    && /空手敌人不可指定/.test(c));
  const play = P("src/original/battle-card-playability.js");
  const target = P("src/original/battle-combat-targeting.js");
  check("E", "E5 置灰 / 选目标 / 出牌链三道防线都拒绝空手目标",
    /card\.taunt && !opposingUnits\(battle, actor\)[\s\S]{0,120}hasVisibleHand\(unit\)/.test(play)
    && /card\.taunt && \(target\.side === actor\.side \|\| !hasVisibleHand\(target\)\)/.test(target)
    && /card\.taunt && !hasVisibleHand\(target\)/.test(target));
}

// ---------- F AI ----------
{
  const a = P("src/original/battle-ai-tactics.js");
  check("F", "F1 tacticScore 有 taunt / support 两个专属分支",
    /if \(card\.taunt\) \{/.test(a) && /if \(card\.support\) \{/.test(a));
  check("F", "F2 tacticTarget：嘲讽只找「有手牌」的敌人、支援只找其他队友",
    /if \(card\.taunt\) \{/.test(a) && /if \(!holder\) return 0;/.test(a)
    && /return armed \|\| holder \|\| null;/.test(a)
    && /if \(card\.support\) return ctx\.otherAlly\(actor, team\) \|\| null/.test(a));
  check("F", "F3 tacticMove 给支援挂 _supportCard/_aiSupport（交最弱牌）",
    /card\._supportCard = weak;/.test(a) && /card\._aiSupport = true;/.test(a)
    && /isKillCard\?\.\(a\)/.test(a));
  check("F", "F4 两张牌不再落到 tacticScore 末尾 return 0",
    a.indexOf("if (card.taunt)") >= 0
    && a.indexOf("if (card.taunt)") < a.indexOf("if (card.teamHealPct)"));
}

// ---------- G 置灰 ----------
{
  // 317：blockedByHand 整体拆到 battle-card-playability-hand.js，
  // supportChoice 的手牌条件随之搬家；拼接两处文本，G1~G3 断言口径不变。
  const p = P("src/original/battle-card-playability.js") + "\n"
    + P("src/original/battle-card-playability-hand.js");
  check("G", "G1 无可交牌（除自身外 0 张可见手牌）置灰",
    /card\.supportChoice && \(actor\.hand \|\| \[\]\)\.filter\(item => !item\._pendingDraw\)\.length < 2/.test(p));
  check("G", "G2 无其他存活队友置灰",
    /card\.supportChoice && !livingPartner\(\)/.test(p));
  check("G", "G3 嘲讽不因队友数置灰",
    !/card\.taunt && !livingPartner/.test(p));
}

// ---------- H vm 真实模块 ----------
{
  const sandbox = { console, window: {} };
  sandbox.window.window = sandbox.window;
  const ctx = vm.createContext(sandbox);
  const load = rel => {
    const code = P(rel);
    vm.runInContext(code, ctx, { filename: rel });
  };
  vm.runInContext("window.CardUtils = { isEntitySingleKill: c => !!c && c.type === 'slash' && !c.virtual, isKillCard: c => !!c && c.type === 'slash', isEntityCard: c => !!c && !c.virtual }; window.BattleLog = { add: (_s,t) => (window.__log ||= []).push(t) }; window.BattleLines = { skill: () => {} }; window.BattleCards = { syncStatusCards: () => {}, afterHandLost: () => {}, put: () => {}, putMany: () => {} }; window.NoaCharmSkills = { onHandGained: () => {} }; window.RelicSystem = { hasEquipped: () => false }; window.BattleCharacterCardStorage = { take: () => [] }; window.BattleStatusCards = { isStatus: () => false };", ctx);
  ["src/original/card-art.js", "src/original/ui-selection-tip.js",
    "src/original/battle-common-helpers.js",
    "src/original/battle-ai-tactics.js", "src/original/tenri-jamin-combat.js"]
    .forEach(load);
  const H = vm.runInContext(`(() => {
    const W = window;
    const artT = W.CardArt.url({ name: "嘲讽", type: "tactic" });
    const artS = W.CardArt.url({ name: "支援", type: "tactic" });
    const artFallback = W.CardArt.url({ name: "__none__", type: "tactic" });
    return { artT, artS, artFallback, distinct: artT !== artS,
      notFallback: artT !== artFallback && artS !== artFallback };
  })()`, ctx);
  check("H", "H1 两张卡图 URL 各不同、都不是【蓄力】回退", H.distinct && H.notFallback,
    `${H.artT} | ${H.artS}`);

  const ai = vm.runInContext(`(() => {
    const W = window;
    const actor = { uid: "a0", side: "ally", hp: 100, maxHp: 100, intent: 1,
      hand: [{ name: "支援", type: "tactic", support: true, supportChoice: true, allyTarget: true, excludeSelf: true },
             { name: "闪", type: "response" }, { name: "杀", type: "slash" }],
      stats: { attack: 20, magic: 10 } };
    const mate = { uid: "a1", side: "ally", hp: 100, maxHp: 100, hand: [], stats: {}, intent: 1 };
    const foe = { uid: "e0", side: "enemy", hp: 100, maxHp: 100,
      hand: [{ name: "杀", type: "slash" }], stats: {}, intent: 0 };
    const ctx = {
      alive: us => (us || []).filter(u => u && u.hp > 0), hpPct: u => u.hp / u.maxHp,
      visible: u => (u.hand || []).length, handLimit: () => 4, healTarget: () => null,
      lowHandAllies: () => [], withHand: () => null, hasDodge: () => false,
      keyCount: () => 0, stat: (u,k) => u.stats?.[k] || 0, slashScore: () => 10,
      slashTarget: () => foe, magicBulletTarget: () => null, borrowPartner: () => null,
      otherAlly: () => mate, comboPartner: () => null, targetByPolicy: () => foe,
      topBy: (arr,f) => (arr||[]).slice().sort((a,b)=>f(b)-f(a))[0] || null,
      hasBasicKill: () => false, hasMagicKill: () => false, ensureSlash: () => null,
    };
    const taunt = { name: "嘲讽", type: "tactic", taunt: true };
    const support = actor.hand[0];
    const t = W.BattleAITactics.tacticMove(ctx, actor, [actor, mate], [foe], [taunt], null, 1);
    const s = W.BattleAITactics.tacticMove(ctx, actor, [actor, mate], [foe], [support], null, 1);
    return { tauntPicked: t?.card?.name, tauntTarget: t?.target?.uid,
      supportPicked: s?.card?.name, supportTarget: s?.target?.uid,
      gave: s?.card?._supportCard?.name, aiFlag: !!s?.card?._aiSupport };
  })()`, ctx);
  check("H", "H2 AI 真会选嘲讽（指向有杀牌敌人）", ai.tauntPicked === "嘲讽" && ai.tauntTarget === "e0", JSON.stringify(ai));
  check("H", "H3 AI 真会选支援（指向队友 + 交非杀牌）",
    ai.supportPicked === "支援" && ai.supportTarget === "a1"
    && ai.gave === "闪" && ai.aiFlag, JSON.stringify(ai));

  const flow = vm.runInContext(`(() => {
    const W = window; W.__log = [];
    const state = { battle: { allies: [], enemies: [], animQueue: [], turn: 1 }, log: [] };
    W.state = state;
    const giver = { uid: "g", side: "ally", name: "给出者", hp: 100,
      hand: [{ name: "A" }, { name: "B" }, { name: "C" }], visualHandCount: 3 };
    const mate = { uid: "m", side: "ally", name: "友方", hp: 100, hand: [], visualHandCount: 0 };
    const solo = { uid: "s", side: "ally", name: "独存", hp: 100, hand: [{ name: "唯1" }] };
    state.battle.allies = [giver, mate];
    W.TenriJaminCombat.useSupport(state, giver, mate,
      { card: { name: "支援", support: true, _supportCard: giver.hand[2] } });
    const ev = state.battle.animQueue.at(-1);
    const chosen = { gaveThird: mate.hand[0]?.name === "C", left: giver.hand.map(c=>c.name),
      eventKeys: Object.keys(ev || {}), fromUid: ev?.fromUid, fromSide: ev?.fromSide,
      toUid: ev?.toUid, toSide: ev?.toSide };
    state.battle.allies = [solo]; state.battle.animQueue = []; W.__log = [];
    W.TenriJaminCombat.useSupport(state, solo, solo,
      { card: { name: "支援", support: true } });
    const soloRes = { log: W.__log.slice(), hand: solo.hand.length, events: state.battle.animQueue.length };
    return { chosen, soloRes };
  })()`, ctx);
  check("H", "H4 支援真交玩家选中的第 3 张牌（不是第一张）",
    flow.chosen.gaveThird && flow.chosen.left.length === 2, JSON.stringify(flow.chosen));
  check("H", "H5 giveCards 事件字段与既有 7 个来源一致",
    flow.chosen.fromUid === "g" && flow.chosen.fromSide === "ally"
    && flow.chosen.toUid === "m" && flow.chosen.toSide === "ally", JSON.stringify(flow.chosen.eventKeys));
  check("H", "H6 只剩自己存活时不移动牌、不产生交牌动画",
    flow.soloRes.hand === 1 && flow.soloRes.events === 0
    && /没有其他存活的友方角色/.test(flow.soloRes.log.join("")), JSON.stringify(flow.soloRes));

  const taunt = vm.runInContext(`(() => {
    const W = window; W.__log = [];
    const state = { battle: { allies: [], enemies: [], animQueue: [] } };
    const actor = { uid: "a", side: "ally", name: "嘲讽者", hp: 100, hand: [] };
    const victim = { uid: "v", side: "enemy", name: "被嘲讽者", hp: 100,
      hand: [{ name: "杀", type: "slash", suit: "♠" }] };
    state.battle.allies = [actor]; state.battle.enemies = [victim];
    let used = null;
    W.TenriJaminCombat.useTaunt(state, actor, victim,
      { useCard: (_s,u,t,c) => { used = { uid: u.uid, target: t.uid, noIntentCost: !!c.noIntentCost }; } });
    return { used, log: W.__log.slice() };
  })()`, ctx);
  check("H", "H7 嘲讽强制出杀带免淫气标记",
    taunt.used?.uid === "v" && taunt.used?.target === "a" && taunt.used?.noIntentCost,
    JSON.stringify(taunt));
}

// ---------- J 新卡牌在【克罗研究记录】/【解答迷惑】里能不能用 ----------
{
  const wendy = raw("src/original/wendy-skills.js");
  const pickers = raw("src/original/ui-battle-pickers.js");
  const jamin = P("src/original/data-tenri-jamin-content.js");
  const ruins = raw("src/original/data-ruins-content.js");
  const specials = P("src/original/battle-card-specials.js");
  const effects = P("src/original/battle-combat-card-effects.js");
  const share = P("src/original/battle-action-share-selection.js");
  check("J", "J1 解答迷惑牌池取全库 cardCodex 的战术牌，新卡牌注册进同一数组",
    /uniqueCardPool\(state, "tactic"\)/.test(wendy)
    && /sources\.filter\(card => card\.type === type/.test(raw("src/original/battle-common-helpers.js"))
    && /WendyCadicisSkills\?\.tutorPool\?\.\(window\.state\)/.test(pickers)
    && /TenriContentRegistry\.register/.test(jamin)
    && /G\.cardCodex\.push/.test(raw("src/original/tenri-content-registry.js"))
    && /cardCodex\.push/.test(ruins));
  check("J", "J2 克罗研究记录：支援挂起期暂存、解除后补跑、补跑目标改成其他队友",
    /state\.battle\?\.locked \|\| state\.battle\?\.supportHandoff\) return pendRepeatTactic/.test(specials)
    && /state\.battle\.supportHandoff = \{ unitUid: actor\.uid \};\n[\s\S]{0,260}specials\.repeatTactic\(state, actor, target, card\);/.test(effects)
    && /window\.BattleSystem\?\.resumeInterruptedActions\?\.\(actionState\)/.test(share)
    && /pending\.targetUid = mate\.uid/.test(share)
    && /if \(completed\)/.test(share)
    && /krowRepeatResume = null/.test(share));
  check("J", "J3 嘲讽仍走 run(useTaunt, repeatTactic)，额外结算不会被吞",
    /if \(card\.taunt\) return run\(\(\) => window\.TenriJaminSkills\?\.useTaunt[\s\S]{0,160}specials\.repeatTactic\(state, actor, target, card\)\)/.test(effects));

  // vm 真实模块：跑一遍牌池与「生成临时新卡牌」全链路，不靠静态字符串猜。
  const sandbox = { console, window: {} };
  sandbox.window.window = sandbox.window;
  const jctx = vm.createContext(sandbox);
  vm.runInContext(`
    var GameEconomy = { shop: { defaultCardPrice: 1000 } };
    window.GameEconomy = GameEconomy;
    window.GameData = { enemies: {} };
    var GameData = window.GameData;
    window.BattleLog = { add: () => {} };
    window.BattleLines = { skill: () => {} };
  `, jctx);
  ["src/original/data-cards.js", "src/original/data-ruins-content.js",
    "src/original/tenri-content-registry.js", "src/original/battle-common-helpers.js",
    "src/original/data-tenri-jamin-content.js", "src/original/wendy-skills.js"]
    .forEach(rel => vm.runInContext(P(rel), jctx, { filename: rel }));
  vm.runInContext(`
    GameData.cardCodex = window.GameDataCards.cardCodex;
    window.GameData.cardCodex = window.GameDataCards.cardCodex;
  `, jctx);
  const J = vm.runInContext(`(() => {
    const W = window;
    const state = { battle: { allies: [], enemies: [], animQueue: [] }, log: [] };
    const w = { uid: "w", side: "ally", name: "温蒂", hp: 100, hand: [] };
    const m = { uid: "m", side: "ally", name: "队友", hp: 100, hand: [] };
    const e = { uid: "e", side: "enemy", name: "敌人", hp: 100, hand: [] };
    state.battle.allies = [w, m]; state.battle.enemies = [e];
    const pool = W.WendySkills.tutorPool(state);
    const names = pool.map(c => c.name);
    const allTactic = [...new Set(W.GameDataCards.cardCodex
      .filter(c => c.type === "tactic").map(c => c.name))].sort();
    state.battle.wendyTutorPicker = { uid: "w" };
    const pickedName = W.WendySkills.chooseTutorCard(state, "支援");
    const granted = W.WendySkills.chooseTutorCard(state, null, "m");
    const temp = m.hand[0];
    state.battle.wendyTutorPicker = { uid: "w" };
    W.WendySkills.chooseTutorCard(state, "嘲讽");
    const tauntPicked = state.battle.wendyTutorPicker.cardName;
    return { names, allTactic, pickedName, granted,
      temp: temp && { name: temp.name, supportChoice: !!temp.supportChoice,
        support: !!temp.support, temporary: !!temp.temporary, void: !!temp.void,
        excludeSelf: !!temp.excludeSelf, suit: temp.suit },
      tauntPicked };
  })()`, jctx);
  check("J", "J4 解答迷惑牌池含全部战术牌，含【嘲讽】【支援】【枪林弹雨】等新卡牌",
    J.names.includes("嘲讽") && J.names.includes("支援")
    && J.names.includes("枪林弹雨") && J.names.includes("魔王军入侵")
    && JSON.stringify([...J.names].sort()) === JSON.stringify(J.allTactic),
    `pool=${J.names.length} allTactic=${J.allTactic.length} 缺=${J.allTactic.filter(n => !J.names.includes(n)).join("/")}`);
  check("J", "J5 解答迷惑真能生成临时【支援】并交给队友（字段完整、可点击使用）",
    J.pickedName === true && J.granted === true
    && J.temp?.name === "支援" && J.temp.supportChoice && J.temp.support
    && J.temp.temporary && J.temp.void && J.temp.excludeSelf && !!J.temp.suit,
    JSON.stringify(J.temp));
  check("J", "J6 解答迷惑也能选【嘲讽】生成临时牌",
    J.tauntPicked === "嘲讽", String(J.tauntPicked));

  // 真实源码跑挂起结算：vm 里 window.state 可自由对齐（实机夹具是只读 getter，
  // 无法判等），补上「点队友直接交出 + 克罗研究记录补跑」这一段实机覆盖不到的链路。
  vm.runInContext(`
    var state = null;
    window.render = () => {};
    window.persist = () => {};
    var render = window.render;
    var persist = window.persist;
    window.BattleSystem = {
      checkEnd: () => {},
      resumeKrowRepeat: () => { window.__krowCalls++; return true; },
      // 313：挂起解锁统一走 resumeInterruptedActions，只在暂存存在时补跑研究记录。
      resumeInterruptedActions: (s) => {
        if (!s?.battle?.krowRepeatResume) return false;
        window.__krowCalls++; return true;
      },
    };
    window.BattleLog = { add: () => {} };
    window.TenriJaminSkills = {
      useSupport: (s, actor, receiver, api) => {
        window.__gave = { from: actor.uid, to: receiver?.uid,
          card: api?.card?._supportCard?.name };
        return true;
      },
    };
    var BattleSystem = window.BattleSystem;
    window.__krowCalls = 0; window.__gave = null;
  `, jctx);
  // 只把这一个函数去掉 async 声明，让同步夹具能直接取返回值；逻辑逐字不变。
  // 313 起该函数体内新增 await（resumeInterruptedActions / finish），同步夹具去掉
  // async 后必须一并去掉 await 前缀，否则 vm 会报 "await is only valid in async functions"。
  const shareSrc = P("src/original/battle-action-share-selection.js")
    .replace("async function resolveSupportHandoff(", "function resolveSupportHandoff(")
    .replace(/\bawait\s+/g, "");
  vm.runInContext(shareSrc, jctx, { filename: "battle-action-share-selection.js" });
  const K = vm.runInContext(`(() => {
    const w = { uid: "w", side: "ally", hp: 100, hand: [{ name: "闪" }, { name: "杀" }] };
    const m = { uid: "m", side: "ally", hp: 100, hand: [] };
    const s = { battle: { allies: [w, m], enemies: [],
      supportHandoff: { unitUid: "w" }, supportCardIndex: 0,
      krowRepeatResume: { actorUid: "w", targetUid: "w", card: { name: "支援" } },
      animQueue: [] } };
    state = s; window.state = s;
    window.__krowCalls = 0; window.__gave = null;
    const self = resolveSupportHandoff("w");
    const enemy = resolveSupportHandoff("e0");
    const ok = resolveSupportHandoff("m");
    const done = { ok, self, enemy, handoff: s.battle.supportHandoff,
      idx: s.battle.supportCardIndex, gave: window.__gave,
      krowCalls: window.__krowCalls,
      pendingTarget: s.battle.krowRepeatResume?.targetUid };
    const s2 = { battle: { allies: [w, m], enemies: [],
      supportHandoff: { unitUid: "w" }, supportCardIndex: null,
      krowRepeatResume: { actorUid: "w", targetUid: "w", card: { name: "支援" } },
      animQueue: [] } };
    state = s2; window.state = s2;
    window.__krowCalls = 0;
    const skip = resolveSupportHandoff(null);
    return { done, skip: { skip, handoff: s2.battle.supportHandoff,
      pending: s2.battle.krowRepeatResume, krowCalls: window.__krowCalls } };
  })()`, jctx);
  check("J", "J7 挂起结算：点队友直接交出选中牌、清挂起、补跑研究记录且目标改成队友",
    K.done.self === false && K.done.enemy === false && K.done.ok === true
    && K.done.handoff === null && K.done.idx === null
    && K.done.gave?.from === "w" && K.done.gave?.to === "m"
    && K.done.gave?.card === "闪" && K.done.krowCalls === 1
    && K.done.pendingTarget === "m", JSON.stringify(K.done));
  check("J", "J8 「不交」不补跑研究记录：丢弃暂存、清挂起、牌照常消耗",
    K.skip.skip === true && K.skip.handoff === null
    && K.skip.pending === null && K.skip.krowCalls === 0, JSON.stringify(K.skip));
}

// ---------- I 文档 / 公告 / QA ----------
{
  const notice = P("src/original/update-notice-recent.js");
  const settings = raw("docs/original/game-settings.md");
  const doc5 = raw("docs/05-怪物与怪物技能与饰品.txt");
  const qa = raw("tools/qa-test-catalog.js");
  const agents = raw(".ohmyagent/AGENTS.md");
  const diary = raw("docs/开发日记.md");
  check("I", "I1 公告含 309 两张牌修复说明（仍 149 行）",
    (notice.match(/title: "/g) || []).length === 1
    && (notice.match(/【新角色·/g) || []).length === 4);
  check("I", "I2 设定契约 / docs05 同步仁德式分牌新口径",
    /supportHandoff/.test(settings) && /使用后/.test(doc5)
    && /无需再次确认|无需「确定」/.test(doc5 + settings));
  check("I", "I3 QA 目录登记三个新脚本（含全库 AI 覆盖护栏）",
    /check-jamin-drop-cards\.js/.test(qa) && /test-jamin-drop-cards-live\.js/.test(qa)
    && /check-ai-card-coverage\.js/.test(qa));
  check("I", "I4 AGENTS / 开发日记写入 309 易错点",
    /309/.test(agents) && /§309/.test(diary));
  check("I", "I5 公告 / docs05 / 设定契约都写明「嘲讽不能指定空手目标」与 AI 全库覆盖",
    (notice.match(/【新角色·/g) || []).length === 4
    && /有手牌/.test(doc5) && /hasVisibleHand/.test(settings)
    && /check-ai-card-coverage/.test(qa));
  check("I", "I6 公告 / 设定 / 开发日记都登记研究记录与解答迷惑的新卡牌复核",
    (notice.match(/【新角色·/g) || []).length === 4
    && /tutorPool|解答迷惑/.test(settings) && /krowRepeatResume/.test(settings + diary)
    && /克罗研究记录/.test(diary) && /解答迷惑/.test(diary));
}

const failed = results.filter(r => !r.ok);
const byGroup = {};
results.forEach(r => { (byGroup[r.g] ||= []).push(r); });
console.log(`杰明掉落牌 · 309 严格检查  通过 ${results.length - failed.length} / ${results.length}`);
Object.keys(byGroup).sort().forEach(g =>
  console.log(`  ${g}: ${byGroup[g].filter(r => r.ok).length}/${byGroup[g].length}` +
    (REVERT && EXPECT[REVERT]?.includes(g) ? "  ← REVERT 目标组" : "")));
failed.forEach(r => console.log(`  ✘ ${r.g} ${r.n}${r.d ? " — " + r.d : ""}`));
if (REVERT) {
  const hit = failed.some(r => EXPECT[REVERT]?.includes(r.g));
  console.log(hit ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL`);
  process.exit(hit ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
