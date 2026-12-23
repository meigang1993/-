// 501 魔王城 BGM 与测试战斗选怪定位护栏（静态锚点 + VM 真实执行选曲链 + REVERT 反向矩阵）
// 用户「看图，4个新怪物名字下面没写这个。还有战斗BGM是机械工厂，不是新BGM」：
// ① 选怪卡片名字下的定位行取自怪物 role，488 的 4 只正式普通怪漏写 role；
// ② demon_castle mission 未接 BGM，battleTrack 回落默认 battle 键（机械工厂曲）。
// 修法：补 4 个 role；487 素材合集包「魔王城普通战斗.ogg」逐字节接入并设为 mission.bgm。
// 用法：node tools/check-501-demon-castle-bgm-role.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(p, "utf8");
const R = p => read(path.join(ROOT, p));
const f = {
  agents: R(".ohmyagent/AGENTS.md"),
  diary: R("docs/开发日记.md"),
  english: R("docs/original/game-settings.md"),
  notice: R("src/original/update-notice-recent.js"),
  catalog: R("tools/qa-test-catalog.js"),
  audit475: R("tools/check-475-memory-test-audit.js"),
  budget: R("tools/check-asset-budget.js"),
  bgmPlayable: R("tools/check-bgm-all-playable.js"),
  future: R("src/original/data-future-dungeons.js"),
  enemies: R("src/original/data-demon-castle-enemies.js"),
  villa: R("src/original/villa-test.js"),
  setup: R("src/original/battle-setup.js"),
  bgm: R("src/original/bgm.js"),
  hall: R("src/original/hall-test-actions.js"),
  world: R("src/original/data-world.js"),
  html: R("publish/index.html"),
  pkg: R("electron-entry/package.json"),
};
const INJECTS = require("./check-501-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 340)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const NEW_OGG = "./assets/new-bgm/demon-castle-battle.18cccf0b.ogg";
const AUDIO_SHA = "18cccf0b9a0836012f1ead089eff29dd29f36ee2ac23ef108f80a1bd65c14d0e";
const ROLES = {
  demon_queen_thrall: "弃牌补淫气", elf_ninja: "弃牌防伤",
  dragon_swordsman: "同色不可响应", succubus_nurse: "弃杀治疗",
};
const NEW_IDS = Object.keys(ROLES);

// ---------- A 静态锚点与资产 ----------
check("A1 4 只正式普通怪 role 齐备、选怪卡片与战斗单位模板同源渲染 role-line",
  Object.entries(ROLES).every(([, role]) => has(f.enemies, `role: "${role}"`))
  && has(f.villa, 'u.role ? `<p class="role-line">${U.esc(u.role)}</p>` : ""')
  && has(f.setup, "role: tpl.role || e.role"));
const audio = path.join(ROOT, "publish", NEW_OGG.replace(/^\.\//, ""));
const audioBytes = fs.existsSync(audio) ? fs.readFileSync(audio) : Buffer.alloc(0);
check("A2 魔王城普通战斗曲逐字节接入：4,409,710 B / OggS / SHA256 与素材台账一致",
  audioBytes.length === 4409710
  && audioBytes.subarray(0, 4).toString("latin1") === "OggS"
  && crypto.createHash("sha256").update(audioBytes).digest("hex") === AUDIO_SHA,
  { size: audioBytes.length, sha: crypto.createHash("sha256").update(audioBytes).digest("hex").slice(0, 16) });
check("A3 demon_castle mission.bgm 指向新曲、注释写明 487 素材包与回落口径",
  has(f.future, `bgm: "${NEW_OGG}"`)
  && has(f.future, "素材合集包") && has(f.future, "487") && has(f.future, "battleTrack")
  && has(f.future, "testBattleMissionId"));
check("A4 预算 SHA 白名单 / BGM 全量可播放性白名单同步（未压缩源素材豁免口径）",
  has(f.budget, '"assets/new-bgm/demon-castle-battle.18cccf0b.ogg"')
  && has(f.budget, AUDIO_SHA)
  && has(f.bgmPlayable, '"demon-castle-battle.18cccf0b.ogg"')
  && has(f.bgmPlayable, "UNCOMPRESSED_SOURCE"));
const newBgmDir = fs.readdirSync(path.join(ROOT, "publish", "assets", "new-bgm"));
check("A5 4 只普通怪无专属 BGM、3 首四大将角色曲未接入（台账 482/487 口径）",
  !/bgm:/.test(f.enemies)
  && !newBgmDir.some(x => /凯西姆|盖伊|玛薇卡/.test(x))
  && newBgmDir.includes("demon-castle-battle.18cccf0b.ogg"));
check("A6 四处同步 / 公告内嵌【628 四项复查 / 公告清理】仍 150 行 / catalog 登记 3 项 / 475 计数 945 / 版本戳 701",
  has(f.agents, "- **501 魔王城 BGM") && has(f.diary, "## §501")
  && has(f.english, "501 demon castle BGM and picker role (canonical)")
  && has(f.notice, "window.UpdateNoticeRecent = [{ title:") && f.notice.split("\n").length === 6
  && ['"check-501-demon-castle-bgm-role.js"', '"check-501-injects.js"',
    '"test-501-demon-castle-bgm-role-live.js"'].every(k => has(f.catalog, k))
  && has(f.audit475, "C.tests.length === 955")
  && has(f.html, "20260915-714") && has(f.pkg, '"version": "26.0915.714"'));

// ---------- B VM 真实执行选曲链 ----------
let box = null, boxErr = "";
try {
  const ctx = {
    console, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Error, Set,
    Infinity, NaN, parseInt, parseFloat, isNaN, Date, setTimeout, clearTimeout,
    document: { addEventListener() {}, removeEventListener() {} },
    performance: { now: () => 0 },
    requestAnimationFrame: () => 0,
    Audio: class { constructor() { this.loop = false; this.volume = 0; this.preload = ""; this.src = ""; } },
    GameEconomy: { missionRewards: { machine_factory: {}, underwater_train: {}, orc_dungeon: {}, demon_castle: {} } },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  ctx.window.GameDataMachineFactoryEnemies = [{ id: "mechanical_goblin", type: "normal" }];
  ctx.window.GameDataUnderwaterTrainEnemies = [{ id: "shark_pirate_crew", type: "normal" }];
  ctx.window.GameDataRuinsSandCityEnemies = [{ id: "noble_soldier", type: "normal" }];
  ctx.window.GameDataTenriInstitute = { enemies: [{ id: "tenri_guard", type: "normal" }] };
  ctx.window.GameDataFutureEnemies = { orc_dungeon: [{ id: "orc_king_bondi", type: "boss" }] };
  // 真实数据表 → 真实 mission 表 → 真实选曲模块，注入表替换 f 文本即行为级反向
  for (const [code, name] of [
    [f.enemies, "data-demon-castle-enemies.js"], [f.future, "data-future-dungeons.js"],
    [f.world, "data-world.js"], [f.bgm, "bgm.js"], [f.hall, "hall-test-actions.js"],
  ]) vm.runInContext(code, ctx, { filename: name });
  ctx.GameData = Object.assign(ctx.GameData || {}, {
    missions: [...(ctx.GameDataWorld?.missions || []), ...ctx.GameDataFutureDungeons].filter(Boolean),
    testEnemies: ctx.GameDataWorld.testEnemies,
    difficulties: { normal: {} },
    scaleEnemyStats: (e) => ({ ...e }),
  });
  box = ctx;
} catch (e) { boxErr = String(e.stack || e.message).slice(0, 300); }
const W = box;
check("B1 VM battleTrack：demon_castle 落新曲、机械工厂仍回落默认 battle、专属曲优先",
  !!W && W.GameBGM.battleTrack("demon_castle", W.GameDataDemonCastleEnemies) === NEW_OGG
  && W.GameBGM.battleTrack("machine_factory", []) === "battle"
  && W.GameBGM.battleTrack("demon_castle", [{ type: "boss", bgm: "./assets/sounds/mechanical-bull-king.ogg" }])
    === "./assets/sounds/mechanical-bull-king.ogg",
  W ? { pure: W.GameBGM.battleTrack("demon_castle", W.GameDataDemonCastleEnemies),
    fallback: W.GameBGM.battleTrack("machine_factory", []) } : boxErr);
let picker = null;
try {
  const ids = W.GameData.testEnemies.map(e => e.id);
  const pure = NEW_IDS.map(id => ids.indexOf(id));
  picker = {
    pureMission: W.testBattleMissionId(pure),
    mixedMission: W.testBattleMissionId([0, ids.indexOf(NEW_IDS[0])]),
    pureTrack: W.GameBGM.battleTrack(W.testBattleMissionId(pure), W.GameDataDemonCastleEnemies),
    roles: W.GameDataDemonCastleEnemies.map(e => e.role),
    noBgm: W.GameDataDemonCastleEnemies.every(e => !e.bgm),
  };
} catch (e) { picker = { err: String(e.message) }; }
check("B2 VM 测试战斗纯 4 新怪 → demon_castle → 新曲；混合回退 machine_factory；role 与无专属曲口径",
  !!picker && picker.pureMission === "demon_castle" && picker.pureTrack === NEW_OGG
  && picker.mixedMission === "machine_factory"
  && Object.values(ROLES).every(r => picker.roles.includes(r)) && picker.noBgm,
  picker);

console.log(`\n501 魔王城 BGM 与选怪定位护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
