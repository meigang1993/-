// 623 玛薇卡技能/卡牌/饰品复查 · 静态 + VM + REVERT 反向矩阵
// 用户「检查玛薇卡的技能，卡牌（有没有生成图）饰品等有没有BUG。再次测试破灭贝丝妲英雄级，看看会不会出牌」。
// 修复前真实 publish（651 包）留证：
//   ① usedAlwenQueenMilk 漏登 resetBeginTurn → 发动一次整场置灰（489 同款）；
//   ② normalSkill 抢回【阿娜温女王母乳】空卡 → autoEnemy 实测 48 次空转（597/606 同族）；
//   ③ activeRelicOf 不认母乳（317 同款）/ blockedByBattle 不判发动条件（331 同款）；
//   ④ 花妖秘药 handLimit 调错（工厂函数当实例、恒回退 4）→ handLimit=6 只补 4 张；
//   ⑤ chooseTarget 的 hp>0 拦下死亡目标 → 玩家侧花妖秘药点不中人；
//   ⑥ 削命毒花只按 hpLoss → 护甲全额吸收白打（581/594/600 真实命中口径）。
// 卡图结论：两张 384×384 专属卡图已生成、SHA8 命名、card-art.js 登记、76 张计数一致。
// 英雄级破灭者贝丝妲：652 包真实 fromIds+choose+autoEnemy+useCard 链出牌 3 张、伤害落地。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  skills: read(S + "demon-castle-mavica-skills.js"),
  effects: read(S + "demon-castle-mavica-card-effects.js"),
  ai: read(S + "demon-castle-mavica-ai.js"),
  data: read(S + "data-demon-castle-mavica.js"),
  cards: read(S + "data-demon-castle-mavica-cards.js"),
  relics: read(S + "data-demon-castle-mavica-relics.js"),
  turnState: read(S + "battle-turn-state.js"),
  once: read(S + "skill-once-per-turn.js"),
  choose: read(S + "battle-ai.js"),
  playability: read(S + "battle-card-playability.js"),
  targeting: read(S + "battle-combat-targeting.js"),
  damageHit: read(S + "battle-damage-hit.js"),
  art: read(S + "card-art.js"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  style399: read("tools/check-399-skill-description-style.js"),
  live: read("tools/test-623-mavica-recheck-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-623-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 500)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

check("A1 623 六处真 BUG 修复链：限一次清理 / 登记表 / 通用技能位屏蔽 / 饰品接入面 / 置灰判据 / 单一真相源",
  has(f.turnState, "unit.usedAlwenQueenMilk = false;")
  && has(f.once, '["alwenQueenMilk", "usedAlwenQueenMilk"]')
  && has(f.choose, "&& !mavicaMilk(normalSkill)) return normalSkill;")
  && has(f.playability, 'card?.alwenQueenMilk ? "阿娜温女王母乳"')
  && has(f.playability, "if (card.alwenQueenMilk && window.DemonCastleMavicaSkills?.milkPair")
  && has(f.playability, "if (card.flowerElixir && !sameSideUnits(battle, actor)")
  && has(f.skills, "function milkPair(actor)")
  && has(f.effects, "const pair = S.milkPair(actor);")
  && has(f.ai, "const hasPair = !!S().milkPair(actor);")
  && has(f.skills, "redirectUsedConsumable, blocksResponse, milkPair };"));
check("A2 623 护甲命中口径 / 补牌上限 / 死亡目标三处挂点逐字落地",
  has(f.skills, "function convertSlashDamage(state, actor, target, card, hpLoss, blocked = 0)")
  && has(f.skills, "const loss = h_clean(hpLoss) + h_clean(blocked);")
  && has(f.damageHit, "state, effectiveActor, target, card, hpLoss, blocked))")
  && has(f.effects, "window.BattleRuntimeHelpers?.().handLimit?.(target)")
  && !has(f.effects, "const limit = window.BattleRuntimeHelpers?.handLimit?.(b, target)")
  && has(f.targeting, "&& (u.hp > 0 || !!card?.flowerElixir));")
  && has(f.targeting, "card?.allyTarget && !card.flowerElixir && !card.supportChoice"));
check("A3 VM 真实模块：milkPair 单一真相源 / 护甲全额吸收削上限 / 花妖秘药按 handLimit=6 补牌",
  (() => { try {
    const ctx = { console, window: { window: null } };
    ctx.window.window = ctx.window; vm.createContext(ctx);
    vm.runInContext(`
      window.BattleHpValue = { clean: v => Number((Number(v)||0).toFixed(2)),
        maxHp: u => Number(u?.maxHp ?? u?.stats?.maxHp ?? 0), hp: u => Number(u?.hp ?? 0) };
      window.BattleLog = { add: (s, t) => { (s.log ||= []).push(t); } };
      window.BattleLines = { skill() {} };
      window.CardUtils = { isSingleKill: c => c?.type === "slash" && !c?.sweep };
      window.BattleCards = { put() {}, putMany() {} };
      window.BattleSystem = { draw: (u, n) => { u.drawN = (u.drawN||0) + n; return []; },
        pushFloat() {}, damage() {} };
      window.BattleRuntimeHelpers = () => ({ handLimit: u => Math.max(0, u?.stats?.handLimit || 0) });
      window.MieryulaTimeStop = { isSkillDisabled: () => false };
      window.RelicSystem = { hasEquipped: () => true };
      window.BattleStats = { heal() {} };
    `, ctx);
    for (const [src, name] of [[f.skills, "demon-castle-mavica-skills.js"],
      [f.effects, "demon-castle-mavica-card-effects.js"]])
      vm.runInContext(src, ctx, { filename: name });
    const r = vm.runInContext(`(() => {
      const W = window, S = W.DemonCastleMavicaSkills, st = { battle: {} };
      const m = { name: "玛薇卡", ai: "four_general_mavica", hp: 100, side: "enemy",
        stats: { magic: 186 }, hand: [], skills: [{ name: "削命毒花" },
          { name: "飞叶快刀" }, { name: "植物共体" }], battleRelics: [] };
      st.battle.allies = []; st.battle.enemies = [m];
      m.hand = [{name:"A",suit:"♥"},{name:"B",suit:"♠"},{name:"C",suit:"♥"}];
      const pair = S.milkPair(m);
      const noPair = S.milkPair({ ...m, hand: [{name:"A",suit:"♥"},{name:"B",suit:"♠"}] });
      const victim = { name: "v", side: "ally", hp: 50000, maxHp: 50000,
        stats: { maxHp: 50000 }, hand: [] };
      const fullArmor = S.convertSlashDamage(st, m, victim,
        { name: "杀（普攻）", type: "slash" }, 0, 240);
      const dead = { name: "d", uid: "a1", side: "ally", hp: 0, maxHp: 60000,
        stats: { maxHp: 60000, handLimit: 6 }, hand: [] };
      st.battle.allies.push(dead);
      const elixir = S.flowerElixir(st, { ...m, side: "ally", uid: "a0" }, dead);
      return { pair: pair?.map(c => c.name), noPair, fullArmor,
        lost: victim.maxHpLost, after: victim.maxHp,
        elixir, draw: dead.drawN, hand: dead.hand.length, hp: dead.hp };
    })()`, ctx);
    return r.pair?.join() === "A,C" && r.noPair === null && r.fullArmor === true
      && r.lost === 240 && r.after === 49760
      && r.elixir === true && r.draw === 6 && r.hand === 0 && r.hp === 18000;
  } catch (e) { return false; } })());
check("A4 卡图有生成：两张 384×384 专属卡图 SHA8 命名、card-art.js 登记、76 张计数与四处装配同源",
  fs.existsSync(path.join(ROOT, "publish/assets/generated/cards/card-art-wind-slash.c65a3a8b.webp"))
  && fs.existsSync(path.join(ROOT, "publish/assets/generated/cards/card-art-flower-elixir.7b632d47.webp"))
  && has(f.art, '"风杀": "./assets/generated/cards/card-art-wind-slash.c65a3a8b.webp"')
  && has(f.art, '"花妖秘药": "./assets/generated/cards/card-art-flower-elixir.7b632d47.webp"')
  && fs.readdirSync(path.join(ROOT, "publish/assets/generated/cards"))
    .filter(x => x.includes("card-art-") && x.endsWith(".webp")).length === 76
  && has(f.cards, 'C.eliteUnlocks.four_general_mavica = defs.map(d => d.name);')
  && has(f.data, "four_general_mavica")
  && has(f.relics, '"阿娜温女王母乳"')
  && has(f.relics, '"花妖王座"'));
check("A5 620 三技能/两牌/两饰品数据表与描述一字未动（623 只修 BUG 链）",
  ["削命毒花", "飞叶快刀", "植物共体"].every(x => has(f.data, x))
  && has(f.data, "锁定技，你使用单体【杀】牌造成的伤害改为减少目标角色的生命最大值。")
  && has(f.data, "非锁定技，当敌方一名角色的回合开始时")
  && has(f.data, "锁定技，每当一名其他角色恢复生命值时")
  && has(f.cards, '"风杀"') && has(f.cards, '"花妖秘药"')
  && has(f.cards, 'C.eliteCards.push(...cards);')
  && has(f.cards, 'C.marketCards.push(...cards);')
  && has(f.cards, 'C.cardCodex.push(...codex);')
  && has(f.relics, "Object.assign(window.GameDataRelics, relics);"));
check("A6 623 公告内嵌仍 150 行 / 三处记忆同步 / catalog 910 / lives 714 / 475 计数 / 版本戳 652",
  has(f.notice, "【623 玛薇卡技能卡牌饰品复查 / 英雄级贝丝妲出牌复测】")
  && f.notice.split("\n").length === 150
  && has(f.agents, "623 玛薇卡技能、卡牌") && has(f.diary, "## §623")
  && has(f.english, "623 canon")
  && ["check-623-mavica-recheck.js", "check-623-injects.js",
    "test-623-mavica-recheck-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 910")
  && has(f.audit475, "lives.length === 714")
  && has(f.html, "20260915-659") && has(f.pkg, '"version": "26.0915.659"'));
check("A7 623 实机覆盖六处修复、卡图与英雄级贝丝妲真实出牌链",
  ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9"].every(x => has(f.live, `ck("${x}`))
  && has(f.live, 'fromIds(') && has(f.live, '"breaker_besta"')
  && has(f.live, "W.BattleAutoEnemy(") && has(f.live, "W.BattleSystem.canPlay")
  && has(f.live, "card-art-wind-slash.c65a3a8b.webp"));
check("A8 399 总护栏数据源口径同步 46 / 204（620 新增数据源遗留滞后）",
  has(f.style399, "dataFiles.length === 46 && skills.length === 204"));

console.log(`\n623 玛薇卡复查 / 英雄级贝丝妲出牌护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
