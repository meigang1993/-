const fs = require("fs");
const vm = require("vm");
const {
  assert, card, unitFromCharacter, installGlobals, loadRuntime,
} = require("./skill-coverage-fixtures");

installGlobals();
loadRuntime();
vm.runInThisContext(fs.readFileSync("./src/original/battle-card-cleanup.js", "utf8"), { filename: "battle-card-cleanup.js" });
vm.runInThisContext(fs.readFileSync("./src/original/skill-once-per-turn.js", "utf8"), { filename: "skill-once-per-turn.js" });
vm.runInThisContext(fs.readFileSync("./src/original/mieryula-time-stop.js", "utf8"), { filename: "mieryula-time-stop.js" });
vm.runInThisContext(fs.readFileSync("./src/original/mieryula-tactic-immunity.js", "utf8"), { filename: "mieryula-tactic-immunity.js" });
vm.runInThisContext(fs.readFileSync("./src/original/mieryula-skills.js", "utf8"), { filename: "mieryula-skills.js" });
vm.runInThisContext(fs.readFileSync("./src/original/battle-playability-registries.js", "utf8"), { filename: "battle-playability-registries.js" });
// 378 安全拆分后的两个子模块必须先于主工厂装配（与 publish-bundles.json 同序）。
vm.runInThisContext(fs.readFileSync("./src/original/battle-card-playability-cost.js", "utf8"), { filename: "battle-card-playability-cost.js" });
vm.runInThisContext(fs.readFileSync("./src/original/battle-card-playability-hand.js", "utf8"), { filename: "battle-card-playability-hand.js" });
vm.runInThisContext(fs.readFileSync("./src/original/battle-card-playability.js", "utf8"), { filename: "battle-card-playability.js" });
vm.runInThisContext(fs.readFileSync("./src/original/battle-combat-targeting.js", "utf8"), { filename: "battle-combat-targeting.js" });
vm.runInThisContext(fs.readFileSync("./src/original/battle-turn-state.js", "utf8"), { filename: "battle-turn-state.js" });
vm.runInThisContext(fs.readFileSync("./src/original/battle-discard-flow.js", "utf8"), { filename: "battle-discard-flow.js" });
vm.runInThisContext(fs.readFileSync("./src/original/battle-end-phase.js", "utf8"), { filename: "battle-end-phase.js" });
const character = id => GameData.characters.find(item => item.id === id);
const gerdaData = character("gerda");
const yiData = character("hoshino_yi");
const kaiichiData = character("hoshino_kaiichi");
const comfortSkill = gerdaData.skills.find(skill => skill.name === "萌虎慰劳");
const milkSkill = kaiichiData.skills.find(skill => skill.name === "半魅魔精华");
const idolSkill = yiData.skills.find(skill => skill.name === "偶像之星");
const truthSkill = yiData.skills.find(skill => skill.name === "梦想真理");

assert(JSON.stringify(gerdaData.stats) === JSON.stringify({ attack: 10, magic: 10, speed: 13, maxHp: 138, bloodlust: 1, handLimit: 4, drawPerTurn: 1, initialDraw: 1 }), "Gerda stats mismatch");
assert(JSON.stringify(yiData.stats) === JSON.stringify({ attack: 10, magic: 10, speed: 11, maxHp: 118, bloodlust: 1, handLimit: 4, drawPerTurn: 3, initialDraw: 2 }), "Hoshino Yi stats mismatch");
assert(JSON.stringify(kaiichiData.stats) === JSON.stringify({ attack: 5, magic: 10, speed: 9, maxHp: 158, bloodlust: 1, handLimit: 4, drawPerTurn: 2, initialDraw: 2 }), "Hoshino Kaiichi stats mismatch");
assert(gerdaData.grandfather === "兽人王邦迪" && yiData.mother === "混沌女神" && kaiichiData.father === "艾伦格", "New character family metadata mismatch");
assert(yiData.role === "XX型凋零者" && yiData.combatRoles[0] === "输出", "Hoshino Yi role positioning mismatch");
assert(yiData.entrance === "晚上好，我是A小町，星野依，天才般偶像，今天演唱新曲。", "Hoshino Yi entrance line mismatch");
assert(idolSkill?.text === "锁定技，当你使用的实体牌与上一次使用的实体牌颜色不同时，你摸一张牌。", "Idol Star wording mismatch");
assert(yiData.skills.find(skill => skill.name === "巨蛋演出")?.text === "锁定技，你每使用四种不同花色的实体牌，你对所有敌方角色造成等同于你攻击力+魔力数值的物理魔法复合伤害。", "Dome Performance wording mismatch");
assert(truthSkill?.text.startsWith("使命技。3回合内你使用的实体牌达到20张成功，3回合后未达到20张失败。"), "Dream Truth wording mismatch");
assert(truthSkill?.text.includes("成功：当你使用的实体牌与上一次使用的实体牌花色不同时，你本回合内攻击力和魔力各+10%（按当前属性四舍五入，单次至少1点）。"), "Dream Truth wording must explain the success suit growth");
assert(truthSkill?.text.includes("失败：你每使用四种不同花色的实体牌，弃置所有敌方角色各一张牌。"), "Dream Truth wording must explain the failure suit discard");
assert(comfortSkill?.type === "trigger" && !comfortSkill.card
  && comfortSkill.text.includes("其他友方角色") && !comfortSkill.text.includes("男性"),
"Gerda Comfort must be an unrestricted end-phase ally trigger");
assert(milkSkill?.card?.kaiichiMilk && milkSkill.text.includes("“绿帽”") && !kaiichiData.skills.some(skill => skill.name === "半魅魔牛奶"), "Kaiichi must use Half-Succubus Essence and the shared Green Hat marker");
assert(!/显示并更新|花色记录/.test(idolSkill?.text || ""), "Idol Star wording must omit suit display/update records");
assert(truthSkill?.text.includes("切换立绘为凋零者形态"), "Dream Truth wording must explain the form switch");

const gerda = unitFromCharacter(gerdaData, "gerda");
const attacker = { uid: "enemy", side: "enemy", name: "敌人", hp: 20, hand: [], discard: [], consumed: [] };
const gerdaState = { battle: { allies: [gerda], enemies: [attacker], animQueue: [] } };
const slashA = card("杀（普攻）", "slash");
assert(!GerdaSkills.allowKill(gerdaState, attacker, gerda, slashA), "Gerda must invalidate a kill when its source cannot discard a response");
const response = card("闪", "response");
attacker.hand = [response];
const slashB = card("杀（普攻）", "slash");
assert(GerdaSkills.allowKill(gerdaState, attacker, gerda, slashB), "Gerda must allow a kill after the source pays a response card");
assert(attacker.hand.length === 0, "Gerda response tax must remove exactly one response card");
attacker.hand = [card("看破", "response")];
assert(GerdaSkills.allowKill(gerdaState, attacker, gerda, slashB) && attacker.hand.length === 1, "One kill card must pay Gerda's tax only once per target");
BattleCardCleanup.clearPlayFlags(slashB);
assert(GerdaSkills.allowKill(gerdaState, attacker, gerda, slashB) && attacker.hand.length === 0, "Reusing a resolved kill card must pay Gerda's tax again");
attacker.hand = [card("闪", "response")];
BattleCardCleanup.clearPlayFlags(slashA);
assert(GerdaSkills.allowKill(gerdaState, attacker, gerda, slashA) && attacker.hand.length === 0, "A previously invalid kill must be able to pay Gerda's tax when reused");
const comfortTarget = unitFromCharacter(character("nonoka"), "comfort-target");
assert(comfortTarget.gender === "female",
  "Gerda Comfort regression must exercise a female ally target");
gerdaState.battle.allies.push(comfortTarget);
gerdaState.battle.activeUid = gerda.uid;
gerdaState.battle.phase = 5;
gerdaState.battle.turn = 0;
gerdaState.battle.played = [];
gerdaState.battle.shownPlayed = [];
gerdaState.battle.mimicLinks = [];
gerda.stats.handLimit = gerda.hand.length - 1;
const originalHooks = {
  SakuraRisaSkills, NonokaLokiSkills, GuestCharacterSkills, HoshinoSkills,
  BertisGerlotSkills, CharacterSkinFX: window.CharacterSkinFX,
  EnemySkills, UnderwaterTrainSkills, ElranaAceNanaliSkills,
  BattleCharacterCardStorage: window.BattleCharacterCardStorage,
};
let beforeComfortCalls = 0, afterComfortCalls = 0, storageEndTurnCalls = 0;
window.SakuraRisaSkills = { endTurn() { beforeComfortCalls += 1; } };
window.NonokaLokiSkills = { endTurn() { beforeComfortCalls += 1; return true; } };
window.GuestCharacterSkills = { endTurn() { beforeComfortCalls += 1; } };
window.HoshinoSkills = { endTurn() { beforeComfortCalls += 1; } };
window.BertisGerlotSkills = { endTurn() { afterComfortCalls += 1; } };
window.CharacterSkinFX = { endTurn() { afterComfortCalls += 1; } };
window.EnemySkills = { endTurn() { afterComfortCalls += 1; } };
window.UnderwaterTrainSkills = { endTurn() { afterComfortCalls += 1; } };
// 293 起「任意角色回合结束返还存储牌」不再挂在 steps 里的转发层，
// 而是所有结束步骤跑完后由 BattleCharacterCardStorage.endTurn 无条件调用一次。
// 夹具仍按「第 5 个 after 钩子」计数，必须包住新入口而不是旧转发层，
// 否则期望 5 的断言会恒为 4（改动前即存在的红项）。
const storageEndTurn = window.BattleCharacterCardStorage.endTurn;
window.BattleCharacterCardStorage = {
  ...window.BattleCharacterCardStorage,
  endTurn(state) {
    storageEndTurnCalls += 1;
    afterComfortCalls += 1;
    return storageEndTurn(state);
  },
};
window.ElranaAceNanaliSkills = { endTurn() { afterComfortCalls += 1; } };
const endPhase = BattleEndPhase({
  allUnits: battle => battle.allies.concat(battle.enemies),
  combat: { damage() {}, pushFloat() {} },
  draw,
});
const discardNeed = unit => Math.max(0, unit.hand.length - unit.stats.handLimit);
const discardFlow = BattleDiscardFlow({
  active: battle => battle.allies.find(unit => unit.uid === battle.activeUid),
  visibleHand: unit => unit.hand.length,
  handLimit: unit => unit.stats.handLimit,
  canDiscardCard: () => true,
  canDiscardAny: () => true,
  discardNeed,
  discardOverflow() {},
  enterEndPhase: endPhase.run,
  draw,
  combat: { pushFloat() {} },
  record() {},
  advanceToInput() {},
  manualFlow: {},
});
assert(discardFlow.enterDiscardOrEnd(gerdaState, gerda) === false && !gerdaState.battle.gerdaComfort && beforeComfortCalls === 0, "Gerda Comfort must not trigger before discard finishes");
gerda.hand.pop();
const gerdaHandBefore = gerda.hand.length, comfortHandBefore = comfortTarget.hand.length;
assert(discardFlow.completeDiscardPhase(gerdaState, gerda) === false && gerdaState.battle.phase === 6 && gerdaState.battle.gerdaComfort && gerdaState.battle.locked, "Gerda Comfort must trigger after discard finishes");
assert(beforeComfortCalls === 3 && afterComfortCalls === 0, "End-phase hooks before Gerda must run exactly once before the picker");
assert(GerdaSkills.resolveComfort(gerdaState, comfortTarget.uid, { draw }), "Gerda Comfort must accept another living ally regardless of gender");
assert(endPhase.run(gerdaState, gerda), "Gerda Comfort resolution must resume and finish the same end phase");
assert(beforeComfortCalls === 3 && afterComfortCalls === 5 && storageEndTurnCalls === 1, "Resuming Gerda Comfort must not repeat earlier end-phase hooks or the card-storage return");
assert(gerda.hand.length === gerdaHandBefore + 2 && comfortTarget.hand.length === comfortHandBefore + 2, "Gerda Comfort must draw two cards for both units");
assert(gerda.hand.length > gerda.stats.handLimit && gerdaState.battle.turn === 1 && gerdaState.battle.phase === 6, "End-phase draws must not create a second discard phase");
Object.assign(window, originalHooks);

function draw(unit, count) {
  unit.hand.push(...Array.from({ length: count }, (_, index) => card(`测试摸牌${index}`, "tactic")));
}
const yi = unitFromCharacter(yiData, "yi");
const nonoka = unitFromCharacter(character("nonoka"), "nonoka");
const enemy = { uid: "enemy-a", side: "enemy", name: "木桩", hp: 100, maxHp: 100, hand: [], stats: {}, statuses: [] };
const yiState = { battle: { allies: [yi, nonoka], enemies: [enemy], animQueue: [] } };
const yiHandBefore = yi.hand.length, nonokaHandBefore = nonoka.hand.length;
HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("红牌", "tactic", { suit: "♥" }), { draw, damage() {} });
assert(yi.hoshinoLastSuit === "♥", "Idol Star must display the first standard suit used");
HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("黑牌", "tactic", { suit: "♠" }), { draw, damage() {} });
assert(yi.hoshinoLastSuit === "♠", "Idol Star must update its displayed suit after the second standard-suit card");
assert(yi.hand.length === yiHandBefore + 1, "Idol Star must draw for Yi after a color switch");
assert(nonoka.hand.length === nonokaHandBefore, "Idol Star must no longer draw for Nonoka");
HoshinoSkills.endTurn(yiState, yi);
assert(yi.hoshinoLastColor == null && yi.hoshinoLastSuit == null, "Idol Star must clear its previous card at Yi's turn end");
assert(yi.hoshinoSuitSet.length === 0, "Dome Performance must clear its suit set at Yi's turn end");
const yiHandAfterIdolEnd = yi.hand.length, nonokaHandAfterIdolEnd = nonoka.hand.length;
HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("方片", "tactic", { suit: "♦" }), { draw, damage() {} });
assert(yi.hand.length === yiHandAfterIdolEnd && nonoka.hand.length === nonokaHandAfterIdolEnd, "The first standard-suit card of a new turn must not compare with the previous turn");
HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("梅花", "tactic", { suit: "♣" }), { draw, damage() {} });
assert(yi.hoshinoSuitSet.length === 2 && yi.hand.length === yiHandAfterIdolEnd + 1, "Dome Performance must start a new suit set after Yi's turn cleanup");
HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("红桃", "tactic", { suit: "♥" }), { draw, damage() {} });
HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("黑桃", "tactic", { suit: "♠" }), { draw, damage() {} });
assert(yi.hoshinoSuitSet.length === 0 && yi.hand.length === yiHandAfterIdolEnd + 3, "Dome Performance must trigger after four suits in the same turn");
assert(nonoka.hand.length === nonokaHandAfterIdolEnd, "Idol Star must stay off Nonoka across later color switches");
const missionCardsBeforeRepeat = yi.hoshinoMissionCards;
const suitsBeforeRepeat = [...yi.hoshinoSuitSet];
HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("克罗研究记录重复牌", "tactic", { suit: "♥", _repeat: true }), { draw, damage() {} });
assert(yi.hoshinoMissionCards === missionCardsBeforeRepeat && JSON.stringify(yi.hoshinoSuitSet) === JSON.stringify(suitsBeforeRepeat), "Repeated cards must not count as another Hoshino Yi card use or suit record");
const repeatDamage = [];
["♣", "♥", "♦", "♠"].forEach(suit => HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("第二轮花色牌", "tactic", { suit }), {
  draw,
  damage(_state, target, amount, source, actor, damageCard) {
    repeatDamage.push({ target, amount, source, actor, damageCard });
  },
}));
assert(yi.hoshinoSuitSet.length === 0 && repeatDamage.length === 1, "Dome Performance must trigger again on a later four-suit cycle");
const chainedYi = unitFromCharacter(yiData, "chained-yi");
const chainedEnemies = [
  { uid: "chain-enemy-a", side: "enemy", name: "连锁目标甲", hp: 20, maxHp: 20, hand: [], stats: {}, statuses: [] },
  { uid: "chain-enemy-b", side: "enemy", name: "连锁目标乙", hp: 20, maxHp: 20, hand: [], stats: {}, statuses: [] },
];
const chainedState = { battle: { allies: [chainedYi], enemies: chainedEnemies, animQueue: [] } };
const chainedDamage = [];
["♥", "♦", "♠", "♣"].forEach(suit => HoshinoSkills.afterCardPlayed(chainedState, chainedYi, chainedEnemies[0], card("连锁花色牌", "tactic", { suit }), {
  draw,
  damage(_state, target) {
    chainedDamage.push(target.uid);
    if (target === chainedEnemies[0]) chainedEnemies[1].hp = 0;
  },
}));
assert(JSON.stringify(chainedDamage) === JSON.stringify(["chain-enemy-a"]),
  "Dome Performance must skip a later target defeated by an earlier damage reaction");

yi.hoshinoMissionCards = 18;
HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("使命牌", "tactic", { suit: "♥" }), { draw, damage() {} });
assert(!yi.hoshinoMissionResult && yi.hoshinoMissionCards === 19, "Hoshino Yi mission must remain pending at 19 cards");
HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("第二十张牌", "tactic", { suit: "♦" }), { draw, damage() {} });
const witheredPortrait = /hoshino-yi-witherer\.[0-9a-f]{8}\.webp$/;
assert(yi.hoshinoMissionResult === "success" && witheredPortrait.test(yi.art) && witheredPortrait.test(yi.avatar), "Hoshino Yi mission must succeed at 20 cards and switch portrait and avatar");
HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("成功后花色变化", "tactic", { suit: "♠" }), { draw, damage() {} });
assert(yi.tempAttack === 1 && yi.tempMagic === 1, "Dream Truth success must grant Yi temporary attack and magic on a suit change");
BattleTurnState.cleanupTurn(yiState.battle, yi, false, [yi]);
assert(yi.tempAttack === 0 && yi.tempMagic === 0, "Dream Truth temporary stats must clear through normal turn cleanup");
HoshinoSkills.endTurn(yiState, yi);
assert(yi.hoshinoLastColor == null && yi.hoshinoLastSuit == null && yi.hoshinoSuitSet.length === 0,
  "Dream Truth success must clear all Hoshino Yi skill state at turn end");
assert(!yiState.log?.some(line => line.includes("切换为凋零者形态")), "Dream Truth resolution log must omit the form-switch explanation");
assert(yi.hoshinoMissionCards == null, "Hoshino Yi mission card count must clear after resolution");
HoshinoSkills.afterCardPlayed(yiState, yi, enemy, card("使命后出牌", "tactic", { suit: "♦" }), { draw, damage() {} });
assert(yi.hoshinoMissionCards == null, "Hoshino Yi mission card count must stay cleared after later card uses");

const failedYi = unitFromCharacter(yiData, "failed-yi");
const failureEnemies = [
  { uid: "failure-enemy-a", side: "enemy", name: "敌人甲", hp: 100, maxHp: 100, hand: [card("待摸牌", "tactic", { _pendingDraw: true }), card("敌牌甲", "tactic", { suit: "♥" })], stats: {}, statuses: [] },
  { uid: "failure-enemy-b", side: "enemy", name: "敌人乙", hp: 100, maxHp: 100, hand: [card("敌牌乙", "tactic", { suit: "♠" })], stats: {}, statuses: [] },
  { uid: "failure-enemy-dead", side: "enemy", name: "已阵亡", hp: 0, maxHp: 100, hand: [card("不应弃置", "tactic", { suit: "♣" })], stats: {}, statuses: [] },
];
const failureState = { battle: { allies: [failedYi], enemies: failureEnemies, animQueue: [] } };
failedYi.hoshinoMissionCards = 19;
HoshinoSkills.endTurn(failureState, failedYi);
assert(!failedYi.hoshinoMissionResult, "Hoshino Yi mission must remain pending after the first turn");
failedYi.hoshinoLastColor = "red";
failedYi.hoshinoLastSuit = "♥";
failedYi.hoshinoSuitSet = ["♥", "♠"];
HoshinoSkills.endTurn(failureState, failedYi);
assert(!failedYi.hoshinoMissionResult, "Hoshino Yi mission must remain pending after the second turn");
failedYi.hoshinoLastColor = "black";
failedYi.hoshinoLastSuit = "♠";
failedYi.hoshinoSuitSet = ["♦", "♣"];
HoshinoSkills.endTurn(failureState, failedYi);
assert(failedYi.hoshinoMissionResult === "failure", "Hoshino Yi mission must fail after her third turn below 20 cards");
assert(failedYi.hoshinoLastColor == null && failedYi.hoshinoLastSuit == null && failedYi.hoshinoSuitSet.length === 0,
  "Dream Truth failure must clear all Hoshino Yi skill state at turn end");
const originalBattleCards = window.BattleCards;
const discarded = [];
window.BattleCards = {
  ...originalBattleCards,
  put(_battle, holder, discardedCard, pile) {
    discarded.push({ holder, card: discardedCard, pile });
    (holder[pile] ||= []).push(discardedCard);
  },
};
const failureDamage = [];
["♥", "♦", "♠", "♣"].forEach(suit => HoshinoSkills.afterCardPlayed(failureState, failedYi, failureEnemies[0], card("花色牌", "tactic", { suit }), {
  draw,
  damage(_state, target, amount, source, actor, damageCard) { failureDamage.push({ target, amount, source, actor, damageCard }); },
}));
window.BattleCards = originalBattleCards;
assert(failureDamage.length === 2 && failureDamage.every(hit => hit.amount === failedYi.stats.attack + failedYi.stats.magic
  && hit.source === "巨蛋演出" && hit.damageCard.attackType === "magic"
  && hit.damageCard.magicDamage && hit.damageCard.hybridAttack),
"Dome Performance must deal attack-plus-magic composite damage to every living enemy");
assert(discarded.length === 2 && discarded.every(entry => entry.pile === "discard")
  && discarded[0].holder.hand.length === 1 && discarded[0].holder.hand[0]._pendingDraw
  && discarded[1].holder.hand.length === 0,
"Dream Truth failure must discard one non-pending card from every living enemy");

require("./new-character-kaiichi-ui-tests")({
  assert, card, character, draw, unitFromCharacter, yiData, kaiichiData,
});


// ---------- Artina & Maria ----------
vm.runInThisContext(fs.readFileSync("./src/original/maria-honor-blessing.js", "utf8"), { filename: "maria-honor-blessing.js" });
vm.runInThisContext(fs.readFileSync("./src/original/artina-maria-skills.js", "utf8"), { filename: "artina-maria-skills.js" });
vm.runInThisContext(fs.readFileSync("./src/original/battle-line-data.js", "utf8"), { filename: "battle-line-data.js" });

const artinaData = character("artina");
const mariaData = character("maria");
assert(JSON.stringify(artinaData.stats) === JSON.stringify({ attack: 10, magic: 7, speed: 13, maxHp: 124, bloodlust: 1, handLimit: 4, drawPerTurn: 2, initialDraw: 2 }), "Artina stats mismatch");
assert(JSON.stringify(mariaData.stats) === JSON.stringify({ attack: 10, magic: 10, speed: 13, maxHp: 130, bloodlust: 2, handLimit: 3, drawPerTurn: 3, initialDraw: 1 }), "Maria stats mismatch");
assert(artinaData.unlockFlag === "ruinsSandCityUnlocked" && mariaData.unlockFlag === "ruinsSandCityUnlocked", "Artina/Maria must unlock with Ruins Sand City");
assert(artinaData.role === "魅影突击队狙击手" && mariaData.role === "魅影突击队支援兵", "Artina/Maria role mismatch");

const artinaLines = window.BattleLineData.skillLines.artina;
const mariaLines = window.BattleLineData.skillLines.maria;
assert(artinaLines["狙击目标"] === "让我看看敌人在哪。", "Artina Sniper Target line missing");
assert(artinaLines["蓄力子弹"] === "耶，打中了要害。", "Artina Charged Bullet line missing");
assert(mariaLines["神数咒语"] === "盖亚妮丝女神请你祝福我。", "Maria Number Spell line missing");
assert(mariaLines["荣誉祝福"] === "神圣的祝福增强我们斗志。", "Maria Honor Blessing line missing");

const foe = { uid: "e9", side: "enemy", name: "靶机", hp: 60, maxHp: 60, block: 0, hand: [card("闪", "response", { suit: "♦" })], discard: [], consumed: [], stats: { attack: 5, magic: 5, speed: 5, maxHp: 60 } };
const artina = unitFromCharacter(artinaData, "artina9");
const artinaState = { battle: { allies: [artina], enemies: [foe], animQueue: [] } };

// Charged Bullet is independent of Sniper Target
artina.artinaSuits = {};
ArtinaMariaSkills.beforeCardPlayed(artinaState, artina, card("杀（普攻）", "slash", { suit: "♥" }), {});
assert(artina.artinaSuits["♥"] === true, "Artina must record the first suit used each turn");
const chargedCard = card("杀（普攻）", "slash", { suit: "♠" });
const chargedDamage = ArtinaMariaSkills.modifySlashDamage(artinaState, artina, foe, 10, chargedCard);
assert(chargedDamage === 20, `Charged Bullet must double damage with one suit recorded, got ${chargedDamage}`);
assert(!chargedCard.ignoreResponse, "Charged Bullet alone must not block responses");
assert(Object.keys(artina.artinaSuits).length === 0, "Charged Bullet must clear recorded suits");

// 蓄力子弹是「下一张」杀才加成：本张杀自己记录的花色不给自己加成
artina.artinaSuits = {};
const selfSlash = card("杀（普攻）", "slash", { suit: "♥" });
ArtinaMariaSkills.beforeCardPlayed(artinaState, artina, selfSlash, {});
assert(artina.artinaSuits["♥"] === true, "A slash must record its own suit");
assert(ArtinaMariaSkills.modifySlashDamage(artinaState, artina, foe, 10, selfSlash) === 10,
  "A slash must not benefit from the suit it just recorded itself");
const nextSlash = card("杀（普攻）", "slash", { suit: "♦" });
ArtinaMariaSkills.beforeCardPlayed(artinaState, artina, nextSlash, {});
assert(ArtinaMariaSkills.modifySlashDamage(artinaState, artina, foe, 10, nextSlash) === 20,
  "The next slash must be doubled with one previously recorded suit");
// 多种花色必须能累加（否则「每记录一种+1倍」永远只能到 1 种）
artina.artinaSuits = {};
ArtinaMariaSkills.beforeCardPlayed(artinaState, artina, card("甲", "tactic", { suit: "♠" }), {});
ArtinaMariaSkills.beforeCardPlayed(artinaState, artina, card("乙", "tactic", { suit: "♦" }), {});
const bigSlash = card("杀（普攻）", "slash", { suit: "♣" });
ArtinaMariaSkills.beforeCardPlayed(artinaState, artina, bigSlash, {});
assert(ArtinaMariaSkills.modifySlashDamage(artinaState, artina, foe, 10, bigSlash) === 30,
  "Two recorded suits must triple the next slash");

// Sniper Target blocks responses when Artina holds more of the shown suit
artina.hand = [card("闪", "response", { suit: "♦" }), card("看破", "response", { suit: "♦" })];
const snipeCard = { name: "狙击目标", type: "tactic", artinaSniper: true, enemyTarget: true };
assert(ArtinaMariaSkills.handleSpecialCard(artinaState, artina, foe, snipeCard, {}) === true, "Sniper Target must resolve");
assert(artina.artinaChargedTargetUid === foe.uid, "Sniper Target must mark the target when Artina holds more of the suit");
assert(artina.usedArtinaSniper === true, "Sniper Target must be once per turn");
const snipedSlash = card("杀（普攻）", "slash", { suit: "♣" });
ArtinaMariaSkills.modifySlashDamage(artinaState, artina, foe, 10, snipedSlash);
assert(snipedSlash.ignoreResponse === true, "A sniped target must not respond to the kill");
assert(ArtinaMariaSkills.handleSpecialCard(artinaState, artina, foe, { ...snipeCard }, {}) === false, "Sniper Target must be limited to once per turn");
ArtinaMariaSkills.endTurn(artinaState, artina);
assert(artina.artinaChargedTargetUid === null && Object.keys(artina.artinaSuits).length === 0, "Artina must clear marks at turn end");

// Maria Number Spell
const maria = unitFromCharacter(mariaData, "maria9");
const mariaState = { battle: { allies: [maria], enemies: [foe], animQueue: [] } };
let drawnCount = 0;
const mariaDeps = { draw: (unit, count) => { drawnCount += count; return new Array(count).fill(0).map(() => card("临时牌", "tactic")); } };
ArtinaMariaSkills.beforeCardPlayed(mariaState, maria, card("杀（普攻）", "slash"), mariaDeps);
// 目标数初始为1：首张牌即达成目标，摸1张后重新计数，目标数升为2
assert(drawnCount === 1, "The first play must reach the target of 1 and draw one card");
// 达成目标数后神数标记清零（标记同时是攻魔加成与计数来源）
assert(maria.mariaMarks === 0 && maria.mariaUseCount === 0, `Maria mark state mismatch: ${maria.mariaMarks}/${maria.mariaUseCount}`);
assert(maria.tempAttack === 0 && maria.tempMagic === 0, "Marks must be cleared after reaching the target");
ArtinaMariaSkills.beforeCardPlayed(mariaState, maria, card("闪", "response"), mariaDeps);
assert(drawnCount === 1 && maria.mariaUseCount === 1, "The second play must not reach the next target of 2 yet");
assert(maria.mariaMarks === 1 && maria.tempAttack === 1 && maria.tempMagic === 1, "Each Number mark must grant +1 attack and +1 magic");
ArtinaMariaSkills.beforeCardPlayed(mariaState, maria, card("闪", "response"), mariaDeps);
assert(drawnCount === 3 && maria.mariaMarks === 0, "The third play must reach the target of 2 and draw two cards");

// 神数咒语完整序列：每使用一张牌获得1枚标记；达到目标数时摸等量牌、重新计数且目标数+1（1、2、3 张分别摸 1、2、3 张）
const mariaSeq = unitFromCharacter(mariaData, "mariaSeq");
const seqState = { battle: { allies: [mariaSeq], enemies: [foe], animQueue: [] } };
const seqDrawn = [];
const seqDeps = { draw: (unit, count) => { seqDrawn.push(count); return new Array(count).fill(0).map(() => card("临时牌", "tactic")); } };
const seqTemp = [];
for (let i = 0; i < 6; i += 1) {
  ArtinaMariaSkills.beforeCardPlayed(seqState, mariaSeq, card("牌", "tactic", { suit: "♠" }), seqDeps);
  seqTemp.push(mariaSeq.tempAttack);
}
// 标记在每次达成目标数后清零，故攻魔加成呈「累积→清零」锯齿：0,1,0,1,2,0
assert(seqTemp.join(",") === "0,1,0,1,2,0",
  `Number marks must reset at each target: 0,1,0,1,2,0 got ${seqTemp.join(",")}`);
assert(seqDrawn.join(",") === "1,2,3",
  `Number Spell must draw 1,2,3 got ${seqDrawn.join(",")}`);

// Maria Honor Blessing
const blessed = unitFromCharacter(character("lokar"), "blessed9");
maria.hand = [card("甲", "tactic", { suit: "♥" }), card("乙", "tactic", { suit: "♦" })];
const blessState = { battle: { allies: [maria, blessed], enemies: [foe], animQueue: [] } };
const blessCard = { name: "荣誉祝福", type: "tactic", mariaHonorBlessing: true, _bagIndexes: [0, 1] };
const blessBefore = { attack: blessed.stats.attack, magic: blessed.stats.magic, speed: blessed.stats.speed };
const mariaBefore = { attack: maria.stats.attack, magic: maria.stats.magic, speed: maria.stats.speed };
assert(ArtinaMariaSkills.handleSpecialCard(blessState, maria, maria, blessCard, {}) === true, "Honor Blessing must resolve");
assert(blessed.stats.attack === blessBefore.attack + mariaBefore.attack
  && blessed.stats.magic === blessBefore.magic + mariaBefore.magic
  && blessed.stats.speed === blessBefore.speed + mariaBefore.speed,
"Honor Blessing must grant Maria's attack/magic/speed to every ally");
const castSuits = [...(maria.mariaBlessingSuits || [])];
assert(blessed.mariaBlessingSuits.length === 2 && maria.mariaBlessingSuits.length === 2,
  "Every ally must display the discarded suits");
assert(maria.hand.length === 0, "Honor Blessing must discard the chosen cards");
assert(ArtinaMariaSkills.handleSpecialCard(blessState, maria, maria, { ...blessCard, _bagIndexes: [] }, {}) === false, "Honor Blessing must be limited to once per turn");
// 花色衰减由玛利亚的回合结束统一驱动，全队同步消失一个
ArtinaMariaSkills.endTurn(blessState, maria);
assert(blessed.mariaBlessingSuits.length === 1 && maria.mariaBlessingSuits.length === 1,
  "One discarded suit must fade at each turn end, for the whole team");
assert(ArtinaMariaSkills.handleSpecialCard(blessState, maria, maria, { ...blessCard, _bagIndexes: [0] }, {}) === false,
  "Honor Blessing must stay locked while suits remain");
ArtinaMariaSkills.endTurn(blessState, maria);
assert(maria.mariaBlessingSuits.length === 0 && blessed.mariaBlessingSuits.length === 0,
  "All suits must fade after enough turns");
assert(!blessed.mariaBlessing && !maria.mariaBlessing, "Blessing must expire with the last suit");
// 角色属性调整后含小数（如 magic 3.7），加/减同一数值存在浮点抵消误差
// （3.7 + 5 - 5 === 3.6999999999999993），因此用容差而非严格相等。
const near = (a, b) => Math.abs((a || 0) - (b || 0)) < 1e-9;
assert(near(blessed.stats.attack, blessBefore.attack) && near(blessed.stats.magic, blessBefore.magic)
  && near(blessed.stats.speed, blessBefore.speed), "Expired blessing must remove its bonus");

// 弃置花色：记录本次弃置的花色，并作为跨回合冷却（全部消失后才能再次发动）
assert(castSuits.length === 2 && castSuits.includes("♥") && castSuits.includes("♦"),
`Honor Blessing must record the discarded suits, got ${JSON.stringify(castSuits)}`);
maria.hand = [card("丙", "tactic", { suit: "♠" })];
assert(ArtinaMariaSkills.handleSpecialCard(blessState, maria, maria, { ...blessCard, _bagIndexes: [0] }, {}) === true,
  "Honor Blessing must be usable again once every suit faded");

// 荣誉祝福连续两回合施放不得叠加膨胀：加成必须基于玛利亚的基础属性
const repMaria = unitFromCharacter(mariaData, "mariaRep");
const repAlly = unitFromCharacter(character("lokar"), "allyRep");
const repState = { battle: { allies: [repMaria, repAlly], enemies: [foe], animQueue: [] } };
const repBase = repMaria.stats.attack, repAllyBase = repAlly.stats.attack;
const refill = () => { repMaria.hand = [card("甲", "tactic", { suit: "♥" }), card("乙", "tactic", { suit: "♦" })]; };
const castBlessing = () => {
  refill();
  return ArtinaMariaSkills.handleSpecialCard(repState, repMaria, repMaria,
    { name: "荣誉祝福", type: "tactic", mariaHonorBlessing: true, _bagIndexes: [0, 1] }, {});
};
assert(castBlessing() === true, "Honor Blessing must resolve");
const firstSelf = repMaria.stats.attack, firstMate = repAlly.stats.attack;
assert(firstSelf === repBase * 2 && firstMate === repAllyBase + repBase,
  "First blessing must grant Maria's base stats");
// 荣誉祝福的再施放门槛已由「每回合限一次」改为「弃置花色全部消失」
repMaria.usedMariaHonorBlessing = false;
repMaria.mariaBlessingSuits = [];
assert(castBlessing() === true, "Honor Blessing must be recastable once every suit faded");
assert(repMaria.stats.attack === firstSelf && repAlly.stats.attack === firstMate,
  `Repeated blessing must not compound, got ${repMaria.stats.attack}/${repAlly.stats.attack} expected ${firstSelf}/${firstMate}`);

// Suit restriction while choosing Honor Blessing costs
maria.hand = [card("甲", "tactic", { suit: "♥" }), card("丙", "tactic", { suit: "♥" })];
const playability = window.BattleCardPlayability({
  isKillCard: testCard => window.CardUtils.isKillCard(testCard),
});
assert(playability.needsHandChoice({ mariaHonorBlessing: true }) === true, "Honor Blessing must require a hand choice");
assert(playability.canSelectHandCost(maria, { mariaHonorBlessing: true }, maria.hand[0], { selectedBagIndexes: [] }, 0) === true, "First suit must be selectable");
assert(playability.canSelectHandCost(maria, { mariaHonorBlessing: true }, maria.hand[1], { selectedBagIndexes: [0] }, 1) === false, "A second card of the same suit must be locked");
assert(playability.canSelectHandCost(maria, { mariaHonorBlessing: true }, maria.hand[1], { selectedBagIndexes: [0, 1] }, 1) === true, "A picked card must stay deselectable");

ArtinaMariaSkills.endTurn(mariaState, maria);
assert(maria.mariaMarks === 0 && maria.mariaUseCount === 0, "Maria must clear marks at turn end");
BattleTurnState.resetBeginTurn(maria, mariaState.battle, 2);
assert(maria.usedMariaHonorBlessing === false, "Honor Blessing must be rearmed next turn");

console.log("New character skill and unlock tests passed");
