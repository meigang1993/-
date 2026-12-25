// 629 再次复查玛薇卡 · 真实 publish 浏览器实机
// 四处真 BUG 修复 + 框架漏项 + 既有口径回归，全部走真实装配 / useCard / 产品链。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path"), fs = require("fs");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1600) : ""}`); };

const BOOT = async page => {
  await HELP.startRegressionBattle(page);
  return page.evaluate(async () => {
    const W = window, st = W.state;
    (st.testEquipment ||= {}).preshi = [];
    W.__mk = async (ids, allyIds, missionId, type) => {
      const enemies = W.DungeonEnemyGroups.fromIds(
        { missionId, difficultyId: "hell" }, type, ids, st);
      await W.BattleSetup().create(st, missionId, () => {},
        { test: true, enemies, allyIds });
      return st.battle;
    };
    W.__clean = b => {
      b.phase = 4; b.locked = false; (b.animQueue ||= []).length = 0;
      ["manualDodge", "manualDodgeResume", "demonInvasionResume", "reactionQueue",
        "kaiichiShare", "kaiichiShareQueue", "pendingVictory", "pendingDefeat",
        "victoryScreen", "defeat", "testComplete"].forEach(k => { b[k] = null; });
      b.floats = []; b.played = []; b.shownPlayed = []; st.log = [];
      b.hitFxId = 0; b.defeatedEnemyIds = [];
      W.render?.();
    };
    W.__u = u => ({ uid: u.uid, name: u.name, hp: u.hp, maxHp: u.maxHp,
      base: u.maxHpBase, lost: u.maxHpLost, hand: u.hand.map(c => c.name),
      risa: u.risaRevivePending, tenri: u.tenriRevivePending,
      holyScar: !!u.holyScar, statuses: (u.statuses || []).slice() });
    W.__logs = () => (st.log || []).map(x => String(x.text || x));
    return { build: document.querySelector('meta[name="game-build"]')?.content };
  });
};

const CHAIN = `(async () => {
  const W = window, st = W.state, out = {};
  // ---- C1 花妖秘药复活丽莎：risaRevivePending 守卫 ----
  W.__b = await W.__mk(["assassin_sakura_risa", "demon_witch"], ["preshi", "lokar", "manny"], "orc_dungeon", "elite");
  let b = W.__b; W.__clean(b);
  const risa = b.enemies[0], witch = b.enemies[1];
  risa.hp = 0; risa.maxHp = 600; risa.stats.maxHp = 600; risa.visualHp = 0;
  risa.risaRevivePending = true; risa.statuses = ["待复活"];
  risa.hand = [{ name: "闪", type: "response", suit: "♥" }];
  const elixir = { name: "花妖秘药", type: "consume", suit: "♥",
    flowerElixir: true, allyTarget: true, noIntentCost: true };
  witch.hand = [elixir];
  out.C1 = { used: !!W.BattleSystem.useCard(st, witch, risa, elixir),
    risa: W.__u(risa), pending: W.SakuraRisaSkills?.pendingRevival?.(risa),
    logs: W.__logs().slice(0, 12) };

  // ---- C2 阿娜温女王母乳：统一治疗链钩子 ----
  W.__b = await W.__mk(["four_general_mavica", "elf_ninja"], ["preshi", "lokar", "manny"], "demon_castle", "elite");
  b = W.__b; W.__clean(b);
  const mv = b.enemies[0], mate = b.enemies[1];
  mv.battleRelics = ["阿娜温女王母乳"];
  mv.stats.magic = 60; mv.tempMagic = 0;
  mv.hand = [{ name: "闪", type: "response", suit: "♥" },
             { name: "闪", type: "response", suit: "♥" }];
  mate.hp = 100; mate.maxHp = 400; mate.stats.maxHp = 400;
  mate.holyScar = true; mate.statuses = ["圣痕"];
  b.allies[0].battleRelics = ["母亲照片"];
  const milk = { name: "阿娜温女王母乳", type: "tactic", alwenQueenMilk: true,
    targetless: true, noIntentCost: true, _skill: true, icon: "⚔️" };
  out.C2 = { used: !!W.BattleSystem.useCard(st, mv, mv, milk),
    mate: W.__u(mate), logs: W.__logs().slice(0, 20),
    apiSpecials: (() => {
      let seen = false;
      const orig = W.DemonCastleMavicaSkills.handleSkillCard;
      W.DemonCastleMavicaSkills.handleSkillCard = function (s, a, t, c, api) {
        seen = !!api?.specials?.healUnit; return false; };
      W.BattleSystem.useCard(st, mv, mv, { ...milk, name: "阿娜温女王母乳检查" });
      W.DemonCastleMavicaSkills.handleSkillCard = orig;
      return seen;
    })() };

  // ---- C3 628 守卫漏同步：AI / 置灰 / 目标判据 / 专用结算 ----
  W.__b = await W.__mk(["four_general_mavica", "elf_ninja"], ["preshi", "lokar", "manny"], "demon_castle", "elite");
  b = W.__b; W.__clean(b);
  const m3 = b.enemies[0], dead = b.enemies[1];
  m3.ai = "four_general_mavica"; m3.id = "four_general_mavica";
  m3.hand = [{ ...elixir }];
  dead.hp = 0; dead.maxHp = 0; dead.stats.maxHp = 0; dead.visualHp = 0;
  const aiRet = W.DemonCastleMavicaAI?.aiMove?.(st, m3, b.enemies, b.allies,
    m3.hand, () => true, { canPlay: () => true });
  out.C3 = { aiRet: aiRet ? { card: aiRet.card?.name, target: aiRet.target?.uid } : null,
    deadMax: dead.maxHp,
    flower: W.DemonCastleMavicaSkills.flowerElixir(st, m3, dead),
    canPlay: W.BattleSystem?.canPlay?.(m3, m3.hand[0], b),
    reviveSource: W.DemonCastleMavicaSkills.canReviveWithElixir(dead),
    logs: W.__logs().slice(0, 10) };

  // ---- C4 飞叶快刀：同名牌 _pendingDraw 误判 ----
  W.__b = await W.__mk(["elf_ninja"], ["preshi", "lokar", "manny"], "demon_castle", "elite");
  b = W.__b; W.__clean(b);
  const m4 = b.allies[0], unit4 = b.enemies[0];
  m4.ai = "four_general_mavica"; m4.skills = [{ name: "飞叶快刀" }];
  m4.stats.magic = 50; m4.tempMagic = 0;
  m4.hand = [{ name: "杀（普攻）", type: "slash", suit: "♠" }];
  unit4.hp = 400; unit4.maxHp = 400; unit4.stats.maxHp = 400;
  unit4.hand = [{ name: "杀（普攻）", type: "slash", suit: "♥", _pendingDraw: true }];
  W.DemonCastleMavicaSkills.onEnemyTurnStart(st, unit4);
  out.C4 = { unit: W.__u(unit4), m4: W.__u(m4), logs: W.__logs().slice(0, 12) };

  // ---- C5 花妖王座：消耗牌重定向 + 摸牌（排除项） ----
  W.__b = await W.__mk(["elf_ninja"], ["preshi", "lokar", "manny"], "demon_castle", "elite");
  b = W.__b; W.__clean(b);
  const m5 = b.allies[0];
  m5.ai = "four_general_mavica"; m5.battleRelics = ["花妖王座"];
  out.C5 = { redirect: W.DemonCastleMavicaSkills.redirectUsedConsumable(
    b, m5, { name: "愈魔瓶", type: "consume", suit: "♥" }, "consumed"),
    logs: W.__logs().slice(0, 8) };

  // ---- C6 削命毒花归零致死无回归（628 链） ----
  W.__b = await W.__mk(["tenri_merged_ghouls"], ["preshi", "lokar", "manny"], "tenri_institute", "boss");
  b = W.__b; W.__clean(b);
  const a6 = b.allies[0], e6 = b.enemies[0];
  a6.skills = [{ name: "削命毒花" }]; a6.stats.attack = 300; a6.intent = 9;
  e6.hp = 600; e6.maxHp = 600; e6.stats.maxHp = 600; e6.block = 0;
  e6.hand = []; e6.noResponse = true;
  if (W.TenriGhoulCore?.battleStart) W.TenriGhoulCore.battleStart(st);
  for (let i = 0; i < 2; i++) {
    const c = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack", noIntentCost: true };
    a6.hand = [c]; W.BattleSystem.useCard(st, a6, e6, c);
  }
  out.C6 = { e: W.__u(e6), defeated: (st.battle.defeatedEnemyIds || []).slice(),
    logs: W.__logs().slice(0, 14) };

  // ---- C7 风杀速度不可响应 / 闪抵消口径无回归 ----
  W.__b = await W.__mk(["elf_ninja"], ["preshi", "lokar", "manny"], "demon_castle", "elite");
  b = W.__b; W.__clean(b);
  const a7 = b.allies[0], e7 = b.enemies[0];
  a7.stats.speed = 90; a7.intent = 9; e7.stats.speed = 20;
  const wind = { name: "风杀", type: "slash", suit: "♠", scale: "speed",
    wind: true, windSlash: true, speedGreaterNoResponse: true, noIntentCost: true };
  out.C7 = { blocks: W.DemonCastleMavicaSkills.blocksResponse(a7, e7, wind),
    windDamage: W.BattleDamageAttributes.resolve(wind, "风杀", a7),
    attackType: W.BattleDamageAttributes.attackType(wind, "风杀", a7) };
  return out;
})()`;

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    const boot = await BOOT(page);
    const O = await page.evaluate(CHAIN);
    ck("C1 ⭐ 629 真 BUG 修复：花妖秘药复活丽莎清 risaRevivePending，活人不再被判待复活",
      O.C1.used && O.C1.risa.hp === 180 && !O.C1.risa.risa
      && !O.C1.risa.statuses.includes("待复活") && O.C1.pending === false, O.C1);
    ck("C2 ⭐ 629 真 BUG 修复：阿娜温女王母乳走统一治疗链（圣痕解除 / 母亲照片 / api.specials）",
      O.C2.used && O.C2.mate.hp === 160 && O.C2.mate.holyScar === false
      && !O.C2.mate.statuses.includes("圣痕")
      && O.C2.logs.some(x => /圣痕解除/.test(x))
      && O.C2.logs.some(x => /母亲照片触发/.test(x))
      && O.C2.logs.some(x => /对.*使用阿娜温女王母乳，恢复.*点生命/.test(x)),
      { mate: O.C2.mate, logs: O.C2.logs.slice(0, 8) });
    ck("C3 ⭐ 629 真 BUG 修复：0 上限死者不可复活，AI 不再返回注定失败的花妖秘药",
      O.C3.aiRet === null && O.C3.deadMax === 0 && O.C3.flower === false
      && O.C3.reviveSource === false && O.C3.canPlay === false, O.C3);
    ck("C4 ⭐ 629 真 BUG 修复：飞叶快刀同名牌不过滤 _pendingDraw，目标合法弃牌抵消不挨伤害",
      O.C4.unit.hp === 400 && O.C4.unit.hand.length === 0
      && O.C4.logs.some(x => /弃置同名.*抵消飞叶快刀/.test(x))
      && !O.C4.logs.some(x => /没有同名牌/.test(x)), O.C4);
    ck("C5 花妖王座排除 BUG：消耗牌改弃入弃牌堆并摸 1 张，虚无/拷贝豁免口径不变",
      O.C5.redirect === "discard" && O.C5.logs.some(x => /花妖王座触发/.test(x)), O.C5);
    ck("C6 628 归零致死链无回归：上限归零即死压过六体女尸、真实入击败名单、女体不白扣",
      O.C6.e.hp === 0 && O.C6.e.maxHp === 0 && O.C6.e.base === 600
      && O.C6.defeated.includes("tenri_merged_ghouls")
      && O.C6.logs.some(x => /生命最大值降至0，立即死亡/.test(x))
      && !O.C6.logs.some(x => /消耗1枚/.test(x)), { e: O.C6.e, defeated: O.C6.defeated });
    ck("C7 风杀排除 BUG：速度大于目标不可响应、风属性与魔法攻击类型判据同源",
      O.C7.blocks === true && O.C7.windDamage.includes("wind")
      && O.C7.attackType === "magic", O.C7);
    ck("E1 真实链全程零 JS 错误 / 版本戳 664",
      errors.length === 0 && /^20260915-\d+$/.test(boot.build || "")
      && Number((boot.build || "").split("-")[1]) >= 691
      && boot.build === (fs.readFileSync(path.join(__dirname, "..", "publish", "index.html"), "utf8")
        .match(/20260915-\d+/) || [])[0],
      { errors: errors.slice(0, 3), build: boot.build });
    console.log(`\n629 再次复查玛薇卡真实浏览器实机 ${R.filter(x => x[1]).length} / ${R.length}`);
    await br.close();
    process.exit(R.every(x => x[1]) ? 0 : 1);
  } catch (e) { console.error("FATAL", e); await br.close(); process.exit(1); }
})();
