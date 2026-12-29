// 677 三位新角色落地护栏：数据/立绘/皮肤/台词/解锁四处登记/技能挂点/羁绊手册。
// 支持 REVERT 注入（check-677-injects.js），按 101+48 矩阵同口径精准打红。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const INJ = R ? require("./check-677-injects.js") : null;
const F = {};
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const files = {
  dargalis: "src/original/data-dargalis.js",
  sword: "src/original/data-virtual-dragon-sword.js",
  chelsea: "src/original/data-chelsea.js",
  skins: "src/original/data-skins.js",
  chars: "src/original/data-characters.js",
  hints: "src/original/data.js",
  villa: "src/original/villa.js",
  modal: "src/original/app-modal-actions.js",
  binds: "src/original/app-hall-bindings.js",
  core: "src/original/local-core-events.js",
  progress: "src/original/unlock-event-progress.js",
  hall: "src/original/hall-unlock-events.js",
  newEvents: "src/original/new-character-unlock-events.js",
  xEvents: "src/original/dargalis-unlock-events.js",
  cEvents: "src/original/chelsea-unlock-events.js",
  battleHooks: "src/original/battle-end-phase.js",
  play: "src/original/battle-card-playability.js",
  helpers: "src/original/battle-runtime-helpers.js",
  skillHooks: "src/original/battle-combat-skill-hooks.js",
  resume: "src/original/battle-card-resume-hooks.js",
  flow: "src/original/battle-combat-attack-flow.js",
  dmg: "src/original/battle-damage-triggers.js",
  turn: "src/original/battle-turn-start-draw-phase.js",
  butler: "src/original/butler-manual-progress.js",
  lines: "src/original/new-character-677-lines.js",
  core677: "src/original/new-character-677-core.js",
  dSkills: "src/original/dargalis-skills.js",
  vSkills: "src/original/virtual-dragon-sword-skills.js",
  cSkills: "src/original/chelsea-skills.js",
  catalog: "tools/qa-test-catalog.js",
};
Object.entries(files).forEach(([k, v]) => F[k] = read(v));
if (R && INJ[R]) INJ[R](F);
const has = (s, x) => s.includes(x);
let pass = 0, red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };
check("A1 三角色模板入表且属性/台词/技能文本与用户稿一致",
  has(F.chars, "GameDataDargalis?.characters") && has(F.chars, "GameDataVirtualDragonSword?.characters")
  && has(F.chars, "GameDataChelsea?.characters")
  && has(F.dargalis, "安洁莉卡姐姐叫我来的。") && has(F.dargalis, "异次元搬运")
  && has(F.dargalis, "四次元背包") && has(F.sword, "虚龙连斩")
  && has(F.sword, "虚龙闪") && has(F.sword, "迅猛龙姬")
  && has(F.chelsea, "怪盗神影手") && has(F.chelsea, "盗贼灵巧")
  && has(F.sword, "unlockCost: 160") && has(F.chelsea, "handLimit: 4"));
check("A2 5 张立绘按内容 SHA8 命名并注册 3 默认 + 2 特殊皮肤",
  ["dargalis.89260b6f.webp", "virtual-dragon-sword.2029f325.webp",
    "chelsea.f72d1014.webp", "dargalis-special.834fc647.webp",
    "chelsea-special.66ffc6b9.webp"].every(f => has(F.skins, f))
  && has(F.skins, "dargalis_level_10_special") && has(F.skins, "chelsea_level_10_special")
  && has(F.skins, "specialIllustration: true"));
check("A3 台词单一真相源挂接 BattleLineData",
  has(F.lines, "BattleLineData.skillLines") && has(F.lines, "allyIntroLines")
  && has(F.lines, "GameDataDargalis") && has(F.lines, "GameDataChelsea"));
// 656 四处登记纪律 + progress/local-core
check("A4 解锁事件四处登记 + progress ids + local-core + 触发链",
  has(F.villa, "dargalisCaravanUnlock") && has(F.villa, "chelseaArrivalUnlock")
  && has(F.modal, "window.completeDargalisCaravanUnlockEvent")
  && has(F.modal, "window.completeChelseaArrivalUnlockEvent")
  && has(F.binds, "data-dargalis-caravan-unlock-complete")
  && has(F.binds, "data-chelsea-arrival-unlock-complete")
  && has(F.progress, '"dargalis_caravan"') && has(F.progress, '"chelsea_arrival"')
  && has(F.core, 'id === "dargalis_caravan"') && has(F.core, 'id === "chelsea_arrival"')
  && has(F.hall, "DargalisUnlockEvents?.triggerPending")
  && has(F.hall, "ChelseaUnlockEvents?.triggerPending")
  && has(F.newEvents, "DargalisUnlockEvents?.triggerPending"));
check("A5 解锁条件与对话逐句与用户稿一致",
  has(F.dargalis, 'DEFEAT_TARGET: "four_general_guy"') && has(F.xEvents, "angelica")
  && has(F.xEvents, "这是炼金合成的活武器，能打还能拿来当伴侣。")
  && has(F.dargalis, "SWORD_FLAG")
  && has(F.chelsea, 'DEFEAT_TARGET: "breaker_besta"')
  && has(F.cEvents, "我这就去，我要跟大姨妈好好算账。"));
// VM 真实执行三个技能模块，验挂点与结算口径
const ctx = vm.createContext({ window: {}, console, Math, Object, Set, Number, Array });
[F.core677, F.dSkills, F.vSkills, F.cSkills].forEach(src =>
  vm.runInContext(src, ctx));
const vmOk = vm.runInContext(`!!(window.DargalisSkills?.endTurn && window.VirtualDragonSwordSkills?.noIntentCost
  && window.ChelseaSkills?.takeFrom && window.NewCharacter677Core?.beginTurn)`, ctx);
check("A6 三技能模块真实 VM 装配、挂点函数齐备", vmOk);
check("A7 引擎挂点六处同源转发",
  has(F.battleHooks, "DargalisSkills?.endTurn") && has(F.battleHooks, "VirtualDragonSwordSkills?.endTurn")
  && has(F.play, "VirtualDragonSwordSkills?.noIntentCost")
  && has(F.skillHooks, "DargalisSkills?.handleSkillCard")
  && has(F.resume, "VirtualDragonSwordSkills?.afterCardPlayed")
  && has(F.dmg, "VirtualDragonSwordSkills?.afterDamage")
  && has(F.flow, "VirtualDragonSwordSkills?.noResponse")
  && has(F.turn, "NewCharacter677Core?.beginTurn")
  && has(F.helpers, "ChelseaSkills?.drawHalf")
  && has(F.helpers, "dargalisBackpackBonus"));
check("A8 羁绊/管家手册分母同步、catalog 登记本轮文件",
  has(F.butler, "当前 41") && has(F.hints, "dargalis:")
  && has(F.hints, "virtual_dragon_sword:") && has(F.hints, "chelsea:")
  && has(F.catalog, "check-677-new-characters.js")
  && has(F.catalog, "test-677-new-characters-live.js"));
const EXPECTED = R && INJ.expected[R];
if (R) {
  const got = red.slice();
  const ok = EXPECTED && got.length === EXPECTED.length
    && EXPECTED.every((x, i) => got[i] === x);
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${EXPECTED}] got=[${got}]`);
  if (!ok) process.exit(1);
} else {
  red.forEach(x => console.log("❌ " + x));
  console.log(`677 新角色落地护栏  ${pass} / 8`);
  if (red.length) process.exit(1);
}
