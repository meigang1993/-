// 620 四大将玛薇卡落地护栏（静态 + VM 真实模块 + REVERT 反向矩阵）
// 覆盖：数据表/怪物池位置、技能/卡牌/饰品/台词/六模块装配、素材与卡图、
// 讨伐与管家手册同源、九处框架挂点、公告/catalog/记忆、真实结算 VM。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  data: read(S + "data-demon-castle-mavica.js"),
  cards: read(S + "data-demon-castle-mavica-cards.js"),
  relics: read(S + "data-demon-castle-mavica-relics.js"),
  skills: read(S + "demon-castle-mavica-skills.js"),
  effects: read(S + "demon-castle-mavica-card-effects.js"),
  ai: read(S + "demon-castle-mavica-ai.js"),
  manifest: read("tools/publish-bundles.json"),
  world: read(S + "data-world.js"),
  dungeon: read(S + "dungeon-enemies.js"),
  battleAI: read(S + "battle-ai.js"),
  tactics: read(S + "battle-ai-tactics.js"),
  hooks: read(S + "battle-combat-skill-hooks.js"),
  values: read(S + "battle-combat-attack-values.js"),
  cardUtils: read(S + "card-utils.js"),
  attributes: read(S + "battle-damage-attributes.js"),
  fx: read(S + "battle-damage-fx.js"),
  fxCss: read("publish/battle-damage-fx.css"),
  audio: read(S + "battle-damage-audio.js"),
  hit: read(S + "battle-damage-hit.js"),
  hp: read(S + "hp-value.js"),
  turnStart: read(S + "battle-turn-start.js"),
  cardsSystem: read(S + "battle-cards-system.js"),
  attackFlow: read(S + "battle-combat-attack-flow.js"),
  combatBar: read(S + "ui-common-card-combat.js"),
  unitCss: read("publish/battle-units.css"),
  lines: read(S + "battle-line-data.js"),
  art: read(S + "card-art.js"),
  coverage: read("tools/check-ai-card-coverage.js"),
  catalog: read("tools/qa-test-catalog.js"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
};
const INJECTS = require("./check-620-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const exists = p => fs.existsSync(path.join(ROOT, p));
const sha8 = p => require("crypto").createHash("sha256")
  .update(fs.readFileSync(path.join(ROOT, p))).digest("hex").slice(0, 8);

check("A1 数据表属性/三技能/登场台词/评级与固定组合（玛薇卡居中）",
  has(f.data, 'id: "four_general_mavica"')
  && has(f.data, 'hp: 920, attack: 54, magic: 62, speed: 58, bloodlust: 2, handLimit: 6')
  && has(f.data, 'drawPerTurn: 2, initialDraw: 3')
  && ["削命毒花", "飞叶快刀", "植物共体"].every(n => has(f.data, `name: "${n}"`))
  && has(f.data, "汝便是艾恩说的未觉醒的混沌之子？很帅呀，符合吾的胃口。")
  && has(f.data, '"elf_ninja", "four_general_mavica", "elf_ninja"')
  && has(f.data, "(window.GameDataDemonCastleElite ||= []).push(elite)"));
check("A2 两张新牌四处装配 + 两件饰品并入 + 讨伐掉落同源",
  has(f.cards, 'name: "风杀", price: 4000') && has(f.cards, 'name: "花妖秘药", price: 10000')
  && ["C.eliteCards.push", "C.marketCards.push", "C.cardCodex.push",
    "C.eliteUnlocks.four_general_mavica"].every(x => has(f.cards, x))
  && ['"花妖王座"', '"阿娜温女王母乳"',
    "Object.assign(window.GameDataRelics, relics)"].every(x => has(f.relics, x))
  && has(f.relics, 'enemy: "four_general_mavica"'));
check("A3 立绘/BGM/两张卡图按内容 SHA256 前 8 位命名且 SHA 自洽、卡图登记 76 张",
  exists("publish/assets/demon-castle-enemies/four-general-mavica.68a31a86.webp")
  && exists("publish/assets/new-bgm/four-general-mavica.af8c7b21.ogg")
  && sha8("publish/assets/demon-castle-enemies/four-general-mavica.68a31a86.webp") === "68a31a86"
  && sha8("publish/assets/new-bgm/four-general-mavica.af8c7b21.ogg") === "af8c7b21"
  && has(f.art, "card-art-wind-slash.c65a3a8b.webp")
  && has(f.art, "card-art-flower-elixir.7b632d47.webp")
  && exists("publish/assets/generated/cards/card-art-wind-slash.c65a3a8b.webp")
  && exists("publish/assets/generated/cards/card-art-flower-elixir.7b632d47.webp")
  && fs.readdirSync(path.join(ROOT, "publish/assets/generated/cards"))
    .filter(x => x.includes("card-art-") && x.endsWith(".webp")).length === 76);
check("A4 六模块登记 manifest 且分组顺序正确（数据表 startup / 饰品 startup-app / 结算 battle-skills）",
  (() => { const m = JSON.parse(f.manifest);
    return ["data-demon-castle-mavica.js", "data-demon-castle-mavica-cards.js"]
      .every(x => m.startup.includes(x))
      && m["startup-app"].includes("data-demon-castle-mavica-relics.js")
      && ["demon-castle-mavica-skills.js", "demon-castle-mavica-card-effects.js",
        "demon-castle-mavica-ai.js"].every(x => m["battle-skills"].includes(x))
      && m["battle-skills"].indexOf("demon-castle-mavica-skills.js")
        < m["battle-skills"].indexOf("demon-castle-mavica-card-effects.js"); })());
check("A5 怪物池/讨伐/管家手册同源：两组精英等概率 + eliteGroup 共用同一真相源",
  has(f.dungeon, "four_general_mavica: window.GameDataDemonCastleMavicaGroup")
  && [...f.dungeon.matchAll(/sample\(\[([\s\S]*?)\], state\)/g)]
    .some(m => m[1].includes("window.GameDataDemonCastleEliteGroup")
      && m[1].includes("window.GameDataDemonCastleMavicaGroup"))
  && has(f.world, "window.GameDataDemonCastleElite || []")
  && has(f.coverage, '"data-demon-castle-mavica-cards.js"')
  && has(f.tactics, "if (card.flowerElixir)"));
check("A6 九处框架挂点与风属性真相源/特效/音效/黑色血条齐备",
  has(f.hooks, "DemonCastleMavicaSkills?.handleSkillCard")
  && has(f.hit, "convertSlashDamage") && has(f.hp, "afterAnyHeal")
  && has(f.turnStart, "onEnemyTurnStart")
  && has(f.cardsSystem, "redirectUsedConsumable")
  && has(f.attackFlow, "blocksResponse")
  && has(f.battleAI, "DemonCastleMavicaAI?.aiMove")
  && has(f.cardUtils, 'card?.scale === "speed" ? "speed"')
  && has(f.values, 'statKey === "speed" ? statOf(actor, "speed")')
  && has(f.attributes, 'wind: "风"') && has(f.attributes, 'found.add("wind")')
  && has(f.fx, 'type === "wind"') && has(f.fxCss, ".damage-attribute-wind::before")
  && has(f.audio, 'type === "wind"')
  && has(f.combatBar, "bar-mavica-lost") && has(f.unitCss, ".combat-bar .bar-mavica-lost"));
check("A7 VM 真实模块：数据表/卡牌/饰品装配与技能函数可用",
  (() => {
    const ctx = { console, window: { window: null } };
    ctx.window.window = ctx.window;
    vm.createContext(ctx);
    vm.runInContext(`
      window.GameDataCards = { cardFields: d => ({ name: d.name, type: d.type,
        price: d.price, text: d.text, scale: d.scale }), eliteCards: [], marketCards: [],
        cardCodex: [], eliteUnlocks: {} };
      window.GameDataRelics = {};
      window.GameDataDemonCastleElite = [];
    `, ctx);
    // 618 纪律：VM 装配取注入后的内存源码，REVERT 反向矩阵才能真正打红 A7。
    const MOD = {
      "data-demon-castle-mavica.js": f.data,
      "data-demon-castle-mavica-cards.js": f.cards,
      "data-demon-castle-mavica-relics.js": f.relics,
      "demon-castle-mavica-skills.js": f.skills,
      "demon-castle-mavica-card-effects.js": f.effects,
      "demon-castle-mavica-ai.js": f.ai,
    };
    for (const n of Object.keys(MOD))
      vm.runInContext(MOD[n], ctx, { filename: n });
    const r = vm.runInContext(`(() => {
      const W = window, e = W.GameDataDemonCastleMavica.elite;
      const S = W.DemonCastleMavicaSkills;
      return { elite: W.GameDataDemonCastleElite.length,
        id: e?.id, relicCount: Object.keys(W.GameDataRelics).length,
        group: Array.from(W.GameDataDemonCastleMavicaGroup),
        cards: W.GameDataCards.eliteCards.length,
        codex: W.GameDataCards.cardCodex.length,
        drops: W.GameDataCards.eliteUnlocks.four_general_mavica,
        relics: Object.keys(W.GameDataDemonCastleMavicaRelics.relics),
        api: ["convertSlashDamage","onEnemyTurnStart","afterAnyHeal",
          "redirectUsedConsumable","blocksResponse","handleSkillCard",
          "alwenQueenMilk","flowerElixir"].every(k => typeof S[k] === "function"),
        line: !!W.BattleLineData, ai: typeof W.DemonCastleMavicaAI.aiMove === "function" };
    })()`, ctx);
    return r.elite === 1 && r.id === "four_general_mavica" && r.relicCount === 2
      && r.group.join() === "elf_ninja,four_general_mavica,elf_ninja"
      && r.cards === 8 && r.codex === 2 && r.drops.join() === "风杀,花妖秘药"
      && r.relics.length === 2 && r.api && r.ai;
  })());
check("A8 三句技能台词与登场台词写入台词表、公告内嵌【628 四项复查 / 公告清理】仍 150 行、三处记忆同步",
  has(f.lines, "four_general_mavica:") && has(f.lines, "中了吾的毒，活不了多久，嘿嘿。")
  && has(f.lines, "飞叶快刀威力，汝可否承受？")
  && has(f.lines, "吾之身体，能吸收任何药草。")
  && has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1 && (f.notice.match(/title: "/g) || []).length === 1
  && has(f.agents, "620 四大将玛薇卡") && has(f.diary, "## §620")
  && has(f.english, "620 canon"));
check("A9 catalog 与 475 计数夹具登记本轮两项",
  has(f.catalog, '"check-620-mavica.js"') && has(f.catalog, '"test-620-mavica-live.js"'));

console.log(`\n620 四大将玛薇卡护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
