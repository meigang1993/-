// 592 魔王城临时池移除 + 4 张掉落牌专属卡图护栏（静态 + VM 真实执行 + REVERT 反向矩阵）
// 用户「移除魔王城临时怪物池。魔王城4个掉落卡牌好像没有生成卡图」：
// 481 骨架期借机械工厂池的 legacy/poolFor 特判残留；571 两张 + 591 两张掉落牌
// 只走 card-art.js 的类型 fallback，没有专属图。
const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/", CARDS = "publish/assets/generated/cards/";
const f = {
  dungeon: read(S + "dungeon-enemies.js"), world: read(S + "data-world.js"),
  art: read(S + "card-art.js"), cards571: read(S + "data-demon-castle-cards.js"),
  cards591: read(S + "data-demon-castle-boss-cards.js"),
  bundles: JSON.parse(read("tools/publish-bundles.json")),
  dungeonBundle: read("publish/bundles/dungeon.min.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  live: read("tools/test-592-demon-castle-pool-and-card-art-live.js"),
};
const INJECTS = require("./check-592-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const ARTS = {
  "淫斗": "card-art-pleasure-duel.b282fece.webp",
  "淫肉派对": "card-art-pleasure-party.afc971ac.webp",
  "速杀": "card-art-speed-kill.8a405472.webp",
  "整理箱": "card-art-organize-box.cd9e4514.webp",
};
const TEMP = "GameData.enemies?.machine_factory || []";

// ---------- A 静态锚点 ----------
check("A1 临时池零残留：poolFor 统一取自有分组、无 machine_factory/legacy 兜底、bundle 不带旧串",
  has(f.dungeon, "const own = GameData.enemies?.[run?.missionId];")
  && has(f.dungeon, "if (Array.isArray(own) && own.length) return own;")
  && !has(f.dungeon, TEMP) && !has(f.dungeon, "const legacy =")
  && !has(f.dungeon, 'if (key === "demon_castle") return')
  && has(f.dungeon, "window.GameDataDemonCastleBestaGroup], state)")
  && has(f.dungeon, "window.GameDataDemonCastleEliteGroup, window.GameDataDemonCastleMavicaGroup,")
  && has(f.dungeon, "window.GameDataDemonCastleKasimGroup], state)")
  && !has(f.dungeonBundle, "GameData.enemies?.machine_factory||[]")
  && !has(f.dungeonBundle, "GameData.enemies?.machine_factory || []"));
check("A6 592 三项登记 catalog、bundle 内领主固定组合在、实机覆盖临时池与卡图",
  ["check-592-demon-castle-pool-and-card-art.js", "check-592-injects.js",
    "test-592-demon-castle-pool-and-card-art-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.dungeonBundle, "GameDataDemonCastleBossGroup")
  && has(f.live, "CardArt.url"));
check("A2 自有分组同源：demon_castle 分组 = 4 普通 + 精英 + 领主，选怪与模板仍同源",
  has(f.world, "demon_castle: window.GameDataDemonCastleEnemies.concat(window.GameDataDemonCastleElite || [], window.GameDataDemonCastleBoss || [])")
  && has(f.world, "Object.values(window.GameDataWorld.enemies)"));
check("A3 四张专属卡图注册、文件名 SHA8 自洽、card-art 目录与 card-art.js 注册同源（≥76）",
  (() => {
    const files = fs.readdirSync(path.join(ROOT, "publish/assets/generated/cards"))
      .filter(x => /^card-art-.*\.webp$/.test(x));
    const registered = new Set(f.art.match(/\.\/assets\/generated\/cards\/card-art-[^"']+\.webp/g) || []);
    if (files.length < 76 || registered.size !== files.length) return false;
    return Object.entries(ARTS).every(([name, file]) => {
      if (!has(f.art, `"${name}": "./assets/generated/cards/${file}"`)) return false;
      const p = path.join(ROOT, CARDS, file);
      if (!fs.existsSync(p)) return false;
      const b = fs.readFileSync(p);
      return b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP"
        && crypto.createHash("sha256").update(b).digest("hex").slice(0, 8) === file.match(/\.([a-f0-9]{8})\.webp$/)[1];
    });
  })());
check("A4 四张牌仍按 571/591 四处同源装配，掉落与商店不受卡图影响",
  ["淫斗", "淫肉派对"].every(x => has(f.cards571, `"${x}"`) || has(f.cards571, x))
  && has(f.cards571, "C.eliteUnlocks.four_general_preshi")
  && has(f.cards591, "C.eliteUnlocks.demon_queen_ein")
  && ["速杀", "整理箱"].every(x => has(f.cards591, x)));
check("A5 公告仍 1 期 1 条（654 口径）、版本戳两处互校、catalog 3 项 / 四处记忆",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })() && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })()
  && ["check-592-demon-castle-pool-and-card-art.js", "check-592-injects.js",
    "test-592-demon-castle-pool-and-card-art-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.agents, "592 魔王城临时池") && has(f.diary, "## §592")
  && has(f.english, "592 demon castle pool") && has(f.live, "demon_queen_ein"));

// ---------- B VM 真实执行 dungeon-enemies ----------
function poolVm() {
  const normals = ["demon_queen_thrall", "elf_ninja", "dragon_swordsman", "succubus_nurse"];
  const own = normals.map(id => ({ id, type: "normal" }))
    .concat([{ id: "four_general_preshi", type: "elite" }, { id: "four_general_mavica", type: "elite" },
      { id: "four_general_guy", type: "elite" }, { id: "four_general_kasim", type: "elite" },
      { id: "demon_queen_ein", type: "boss" }, { id: "breaker_besta", type: "boss" }]);
  const ctx = { window: {
    state: { random: 1 }, RelicSystem: {},
    GameDataDemonCastleEnemies: normals.map(id => ({ id, type: "normal" })),
    GameDataDemonCastleElite: [{ id: "four_general_preshi", type: "elite" }],
    GameDataDemonCastleBoss: [{ id: "demon_queen_ein", type: "boss" }],
    GameDataDemonCastleEliteGroup: ["four_general_preshi", "demon_queen_thrall", "demon_queen_thrall", "succubus_nurse"],
    GameDataDemonCastleBossGroup: ["demon_queen_ein"],
    GameDataDemonCastleMavicaGroup: ["elf_ninja", "four_general_mavica", "elf_ninja"],
    // 642 盖伊组：dungeon-enemies.js 精英随机与赏金固定组都读它，夹具漏装会
    // 让 elite 分支把 undefined 传给 fixedGroup 直接抛 "reading 'map'"。
    GameDataDemonCastleGuyGroup: ["dragon_swordsman", "four_general_guy", "dragon_swordsman"],
    GameDataDemonCastleKasimGroup: ["dragon_swordsman", "four_general_kasim", "succubus_nurse"],
    GameDataDemonCastleBestaGroup: ["breaker_besta"],
    Onboarding: { active: () => false },
  }, GameData: {
    difficulties: { normal: { enemyRelics: false } },
    enemies: { demon_castle: own, machine_factory: [{ id: "mecha_minotaur", type: "normal" }, { id: "pursuer_edis", type: "boss" }] },
    scaleEnemyStats: (base, diff, type) => ({ ...base, diff, type }),
  }, GameRandom: { int: (a, b) => a + (ctx.seed++ % (b - a + 1)), sample: arr => arr[ctx.seed++ % arr.length] },
    seed: 0 };
  ctx.window.GameRandom = ctx.GameRandom; vm.createContext(ctx);
  vm.runInContext(f.dungeon, ctx, { filename: "dungeon-enemies.js" });
  const G = ctx.window.DungeonEnemyGroups, run = { missionId: "demon_castle", difficultyId: "normal" };
  const mf = ["mecha_minotaur", "pursuer_edis"], okNormal = normals;
  const normalsOut = [], all = [];
  for (let k = 0; k < 60; k++) {
    const out = G.enemiesFor(run, "normal", ctx.window.state).map(e => e.id);
    normalsOut.push(out); all.push(...out);
  }
  const elite = G.enemiesFor(run, "elite", ctx.window.state).map(e => e.id);
  const boss = G.enemiesFor(run, "boss", ctx.window.state).map(e => e.id);
  const from = G.fromIds(run, "boss", ["demon_queen_ein"], ctx.window.state).map(e => e.id);
  const bounty = G.eliteGroup(own, ctx.GameData.difficulties.normal, "four_general_preshi", ctx.window.state).map(e => e.id);
  return { ownIds: own.map(e => e.id), normalsOut, all, elite, boss, from, bounty, mf, okNormal,
    groups: [ctx.window.GameDataDemonCastleEliteGroup,
      ctx.window.GameDataDemonCastleMavicaGroup, ctx.window.GameDataDemonCastleGuyGroup,
      ctx.window.GameDataDemonCastleKasimGroup] };
}
let vmOut = null, vmErr = "";
try { vmOut = poolVm(); } catch (e) { vmErr = String(e.message).slice(0, 200); }
check("B1 VM 三型节点与 fromIds/赏金只在魔王城自有池，零机器工厂怪",
  !!vmOut && vmOut.normalsOut.every(x => x.length >= 1 && x.length <= 4 && x.every(id => vmOut.okNormal.includes(id)))
  && vmOut.all.every(id => vmOut.ownIds.includes(id)) && !vmOut.all.some(id => vmOut.mf.includes(id))
  && vmOut.groups.some(g => g.join() === vmOut.elite.join())
  && vmOut.bounty.join() === vmOut.groups[0].join()
  && ["demon_queen_ein", "breaker_besta"].includes(vmOut.boss.join())
  && vmOut.from.join() === "demon_queen_ein"
  && ![...vmOut.elite, ...vmOut.boss, ...vmOut.from].some(id => vmOut.mf.includes(id)), vmOut || vmErr);
check("B2 VM CardArt.url 四张牌各指向专属图、互不重复且与 fallback 不同",
  (() => {
    const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(f.art, ctx);
    const A = ctx.window.CardArt, urls = Object.keys(ARTS).map(n => A.url(n));
    return urls.every((u, i) => u.includes(Object.values(ARTS)[i]) && u !== A.fallbackUrl({ type: n2type(Object.keys(ARTS)[i]) }))
      && new Set(urls).size === 4;
  })());
function n2type(n) { return { "淫斗": "tactic", "淫肉派对": "tactic", "速杀": "slash", "整理箱": "consume" }[n]; }

console.log(`\n592 魔王城临时池与四张卡图护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}] got=[${red.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
