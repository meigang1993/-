// 488 魔王城 4 只普通怪 · 静态契约 + VM 真实执行护栏（含 REVERT 反向矩阵）
// 489 复查后夹具同步：挂点传 deps.intentMax、替身术走 CardUtils 单一判据、
// 打针走 BattleCardSpecials.healUnit 统一治疗链；数据表与机制口径一字未改。
// 用法：node tools/check-488-demon-castle-normals.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const S = "src/original/";
const f = {
  data: read(S + "data-demon-castle-enemies.js"),
  skills: read(S + "demon-castle-skills.js"),
  enemies: read(S + "dungeon-enemies.js"),
  flow: read(S + "battle-combat-attack-flow.js"),
  hit: read(S + "battle-damage-hit.js"),
  effects: read(S + "battle-combat-card-effects.js"),
  ai: read(S + "battle-ai.js"),
  once: read(S + "skill-once-per-turn.js"),
  lines: read(S + "battle-line-data.js"),
  globals: read(S + "runtime-globals.js"),
  budget: read("tools/check-asset-budget.js"),
  g399: read("tools/check-399-skill-description-style.js"),
  g457: read("tools/check-457-minister-art.js"),
  g458: read("tools/check-458-ivandi.js"),
  g400: read("tools/check-400-roman.js"),
  g481: read("tools/check-481-demon-castle.js"),
  bundles: JSON.parse(read("tools/publish-bundles.json")),
  catalog: read("tools/qa-test-catalog.js"),
  notice: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"),
};
// 4 张立绘：字节与素材区 482/487 台账 SHA256 一致
f.arts = {};
for (const name of ["thrall.10eb604d.webp", "elf-ninja.3340bfcb.webp",
  "dragon-swordsman.909a1acc.webp", "succubus-nurse.7921802a.webp"]) {
  const p = path.join(ROOT, "publish/assets/demon-castle-enemies", name);
  f.arts[name] = fs.existsSync(p) ? fs.readFileSync(p) : null;
}
f.hooks = [f.flow, f.hit, f.effects, f.ai].join("\n");
const INJECTS = require("./check-488-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ") + 1).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 200)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ---------- A 静态契约 ----------
const SPEC = [
  ["demon_queen_thrall", "魔后的精奴", "male", [400, 62, 45, 60, 1, 5, 3, 2]],
  ["elf_ninja", "精灵忍者", "female", [340, 52, 63, 70, 2, 3, 2, 1]],
  ["dragon_swordsman", "龙人剑士", "female", [440, 65, 52, 55, 1, 4, 1, 1]],
  ["succubus_nurse", "魅魔护士", "female", [310, 47, 60, 50, 1, 3, 2, 2]],
];
check("A1 数据表 4 只正式普通怪逐项对齐用户稿（属性 / 性别 / 摸牌加成 N）",
  SPEC.every(([id, name, gender, v]) => {
    const row = (f.data.split("\n").find(l => l.includes(`id: "${id}"`)) || "");
    return row.includes(`name: "${name}"`) && row.includes(`gender: "${gender}"`)
      && row.includes(`hp: ${v[0]}, attack: ${v[1]}, magic: ${v[2]}, speed: ${v[3]}, bloodlust: ${v[4]}, handLimit: ${v[5]}, drawPerTurn: ${v[6]}, initialDraw: ${v[7]}`)
      && row.includes('type: "normal"');
  }) && (f.data.match(/id: "demon_|id: "elf_ninja"|id: "dragon_swordsman"|id: "succubus_nurse"/g) || []).length === 4);
const TEXTS = [
  ["精华喷射", "🔵", "非锁定技，当我方其他角色消耗淫气后，你可以弃置一张牌，使该角色恢复1点淫气。"],
  ["替身术", "🔵", "非锁定技，当你即将受到实体牌或虚拟牌伤害时，你可以弃置一张牌防止此伤害。"],
  ["剑心", "⚔️", "出牌阶段限一次，你可以展示一张牌。本回合你使用与展示牌颜色相同的牌时，不可响应。"],
  ["打针", "⚔️", "出牌阶段限一次，你可以指定我方一名角色，弃置一张实体【杀】牌，使该角色恢复等同于你魔力值的生命值。若弃置的是群体【杀】牌，改为我方全体角色恢复。"],
];
check("A2 4 条技能描述逐字、399 标签契约、AI 逻辑逐字、技能卡 4 字段",
  TEXTS.every(([n, icon, text]) => f.data.includes(`name: "${n}", type: ${icon === "🔵" ? '"trigger"' : '"active"'}, icon: "${icon}", text: "${text}"`))
  && ["女性角色存活时不会对男性发动此技能。", "受到实体牌或虚拟牌伤害且手牌充足时自动弃置一张牌防止此伤害。",
    "使用展示后同颜色手牌。", "对不满血的任意一名我方角色发动。"]
    .every(t => f.data.includes(`aiLogic: "${t}"`))
  && has(f.data, "demonCastleSwordHeart: true, targetless: true, noIntentCost: true")
  && has(f.data, "demonCastleInjection: true, allyTarget: true, noIntentCost: true"));
const ART_SHA = ["10eb604dca1e", "3340bfcbdf84", "909a1accc8ce", "7921802a797"];
check("A3 4 张立绘原样接入（SHA256 前缀与 482 台账一致）、art 路径逐项对齐",
  Object.entries(f.arts).every(([name, buf], i) => buf
    && crypto.createHash("sha256").update(buf).digest("hex").startsWith(ART_SHA[i])
    && f.data.includes("./assets/demon-castle-enemies/" + name)));
check("A4 装配：startup / battle-skills / runtime-globals / 限一次登记 / 4 句台词",
  f.bundles.startup.includes("data-demon-castle-enemies.js")
  && f.bundles["battle-skills"].includes("demon-castle-skills.js")
  && has(f.globals, '"GameDataDemonCastleEnemies", "DemonCastleSkills"')
  && has(f.once, '["demonCastleSwordHeart", "usedSwordHeart"]')
  && has(f.once, '["demonCastleInjection", "usedInjection"]')
  && ["精华喷射", "替身术", "剑心", "打针"].every(n => f.lines.includes(n)));
check("A5 6 处挂点接线（淫气消耗 / 命中前 / 攻击流程 / 技能卡分派 / AI / 台词单一挂点）",
  has(f.flow, "DemonCastleSkills?.afterIntentSpend?.(state, actor, spent, deps.intentMax)")
  && has(f.flow, "DemonCastleSkills?.swordHeartActive?.(actor, card)")
  && has(f.hit, "DemonCastleSkills?.preventIncomingDamage?.(state, target, card, actor)")
  && has(f.effects, "DemonCastleSkills?.useSkillCard?.(state, actor, target, card")
  && has(f.ai, "DemonCastleSkills?.aiMove?.(")
  && (f.skills.match(/window\.BattleLines\?\.skill\?\./g) || []).length === 1);
check("A6 592 临时池移除：普通节点用正式池、573 精英与 591 领主固定组合、poolFor 统一取自有分组",
  has(f.enemies, "normalPool = (window.GameDataDemonCastleEnemies || []).filter(e => e.type === \"normal\")")
  && has(f.enemies, "type === \"normal\") {")
  && has(f.enemies, "const own = GameData.enemies?.[run?.missionId];")
  && !has(f.enemies, "GameData.enemies?.machine_factory || []")
  && (f.enemies.match(/GameData\.enemies\?\.\[run\?\.missionId\]/g) || []).length === 1
  && has(f.enemies, "window.GameDataDemonCastleEliteGroup, window.GameDataDemonCastleMavicaGroup,")
  && has(f.enemies, "four_general_preshi: window.GameDataDemonCastleEliteGroup")
  && !f.enemies.includes("enemies.demon_castle ="));
check("A7 资源预算 50M 测试断言已删除（4 处历史护栏同步、三项子约束仍在）",
  !has(f.budget, "if (total > limits.publishAssetsTotal)")
  && !f.budget.includes("publishAssetsTotal: 50")
  && has(f.budget, "488 用户指令「把资源预算50M测试断言删除」")
  && ["criticalTotal", "longAudioTotal", "singleFile"].every(k => f.budget.includes(k))
  && has(f.g457, "488 已删除总预算断言") && has(f.g458, "488 已删除 50M 总预算断言")
  && has(f.g400, "488 按用户指令删除 50M 总预算断言"));
check("A8 夹具计数同步（399 40/198、481 实机 543、486 / 457 预算口径）",
  has(f.g399, "dataFiles.length === 46 && skills.length === 204")
  && has(f.g481, 'files.html.includes("20260915-713")')
  && has(f.g481, "4 只正式普通怪")
  && has(f.g457, "< 43 * MiB"));
check("A9 公告首期内嵌【628 四项复查 / 公告清理】且仍 150 行、四处同步与 catalog 登记",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && f.notice.split("\n").length === 6
  && has(f.agents, "488 魔王城 4 只普通怪") && has(f.diary, "§488")
  && has(f.english, "488 demon castle")
  && has(f.catalog, '"check-488-demon-castle-normals.js"')
  && has(f.html, "20260915-713"));

// ---------- B VM 真实执行技能模块 ----------
let vmOk = true, vmDetail = "";
try {
  const log = [], discards = [], lines = [], reveals = [], heals = [];
  const ctx = {
    console,
    window: {
      CardUtils: {
        isKillCard: c => c?.type === "slash" || /杀/.test(c?.name || ""),
        isEntityCard: c => !!c && c.type !== "skill",
        isGroupTargetCard: c => !!(c?.sweep || c?.allTargets || c?.aoeLineShown),
        isEntityOrVirtualCard: c => !!c && (!!c.virtual
          || (!!c && c.type !== "skill" && !c.generatedBySkill && !c.virtual
            && (!c._skill || !!c._entityConversion || !!c._repeat))),
      },
      BattleHpValue: {
        currentStat: (u, k) => u?.stats?.[k] || 0,
        maxHp: u => u?.maxHp || u?.stats?.maxHp || 0,
        healCap: (u, a) => Math.max(0, Math.min((u?.maxHp || 0) - (u?.hp || 0), a)),
        applyHeal: (u, a) => { u.hp = (u.hp || 0) + a; },
      },
      BattleCards: { put: (b, u, c) => discards.push([u.id, c.name]) },
      BattleLines: { skill: (s, u, n, t) => lines.push([u.id, n, t?.id]) },
      BattleLog: { add: (s, t) => log.push(t) },
      GameRandom: { id: () => "rv1" },
      BattleAIHelpers: {
        targetByPolicy: foes => foes?.[0],
        topBy: (arr, score) => arr.slice().sort((a, b) => score(b) - score(a))[0],
      },
      MieryulaTimeStop: { isSkillDisabled: () => false },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(f.skills, ctx);
  const specials = { healUnit: (s, a, t, c) => {
    heals.push([a.id, t.id, c.name, c.heal]);
    const v = Math.max(0, Math.min((t.maxHp || 0) - (t.hp || 0), c.heal || 0));
    if (v > 0) ctx.window.BattleHpValue.applyHeal(t, v);
  } };
  const K = ctx.window.DemonCastleSkills;
  const mk = (id, extra = {}) => ({ id, uid: id, side: "enemy", hp: 300, maxHp: 400,
    stats: { magic: 60, bloodlust: 3 }, intent: 0, hand: [], skills: [], ...extra });
  const state = { battle: { allies: [], enemies: [], animQueue: [] } };
  // 1) 精华喷射：消耗者为男性且有存活女性 → 不发动；只有男性 → 发动
  const thrall = mk("thrall", { gender: "male", skills: [{ name: "精华喷射" }],
    hand: [{ name: "闪", suit: "♥" }] });
  const man = mk("man", { gender: "male", intent: 0, stats: { magic: 10, bloodlust: 3 } });
  const woman = mk("woman", { gender: "female" });
  state.battle.enemies = [thrall, man, woman];
  K.afterIntentSpend(state, man, 1);
  if (discards.length || man.intent !== 0 || lines.length) { vmOk = false; vmDetail = "精华喷射女性存活仍发动"; }
  state.battle.enemies = [thrall, man];
  K.afterIntentSpend(state, man, 1);
  if (discards.length !== 1 || man.intent !== 1 || lines[0]?.[1] !== "精华喷射") { vmOk = false; vmDetail = "精华喷射未补淫气"; }
  K.afterIntentSpend(state, man, 0);
  // 2) 替身术：实体/虚拟牌防伤，技能载荷 / 状态 DOT 不防
  const ninja = mk("ninja", { gender: "female", skills: [{ name: "替身术" }],
    hand: [{ name: "闪", suit: "♠" }, { name: "闪2", suit: "♥" }] });
  if (!K.preventIncomingDamage(state, ninja, { name: "火杀", type: "slash" }, man)
    || !K.preventIncomingDamage(state, ninja, { name: "虚拟杀", type: "slash", virtual: true }, man)) {
    vmOk = false; vmDetail = "替身术未防实体/虚拟牌伤害";
  }
  if (K.preventIncomingDamage(state, ninja, { name: "技能伤害", type: "skill" }, man)
    || K.preventIncomingDamage(state, ninja, { name: "混乱" }, man)) {
    vmOk = false; vmDetail = "替身术误防技能载荷/状态 DOT";
  }
  // 3) 剑心：展示 + 同色不可响应
  const sword = mk("sword", { gender: "female", skills: [{ name: "剑心" }],
    hand: [{ name: "火杀", type: "slash", suit: "♥" }, { name: "雷杀", type: "slash", suit: "♠" }] });
  K.useSkillCard(state, sword, sword, { demonCastleSwordHeart: true });
  if (!sword.swordHeartColor || sword.swordHeartColor !== "red"
    || state.battle.animQueue[0]?.type !== "revealCards"
    || !K.swordHeartActive(sword, { suit: "♦" })
    || K.swordHeartActive(sword, { suit: "♣" })) { vmOk = false; vmDetail = "剑心展示/同色判据"; }
  // 4) 打针：单体按魔力值恢复；群体【杀】牌改为全体
  const nurse = mk("nurse", { gender: "female", skills: [{ name: "打针" }],
    hand: [{ name: "杀（普攻）", type: "slash", suit: "♠" }] });
  const hurt = mk("hurt", { hp: 100, maxHp: 400 });
  state.battle.enemies = [nurse, hurt];
  K.useSkillCard(state, nurse, hurt, { demonCastleInjection: true }, { specials });
  if (hurt.hp !== 160 || discards.length < 3) { vmOk = false; vmDetail = "打针单体未按魔力恢复"; }
  const nurse2 = mk("nurse2", { gender: "female", skills: [{ name: "打针" }],
    hand: [{ name: "机枪扫杀", type: "slash", sweep: true, suit: "♥" }] });
  const hurt2 = mk("hurt2", { hp: 100, maxHp: 400 });
  state.battle.enemies = [nurse2, hurt2];
  K.useSkillCard(state, nurse2, hurt2, { demonCastleInjection: true }, { specials });
  if (hurt2.hp !== 160 || nurse2.hp !== 360 || heals.length !== 3
    || heals.some(h => h[2] !== "打针" || h[3] !== 60)) {
    vmOk = false; vmDetail = "打针群体杀未全体恢复 / 未走 healUnit"; }
  // 5) AI：剑心先展示 / 后同色出牌，打针选不满血我方
  const ctxAI = { slashTarget: () => man, slashScore: () => 1 };
  const ai1 = K.aiMove(state, mk("s", { ai: "dragon_swordsman", swordHeartColor: "red" }), [],
    [man], [{ name: "火杀", type: "slash", suit: "♥" }], () => true, ctxAI);
  // 490 空转守卫同步：剑心展示需有可展示牌，旧夹具的空手牌构造已不再代表合法决策。
  const ai2 = K.aiMove(state, mk("s2", { ai: "dragon_swordsman",
    hand: [{ name: "火杀", type: "slash", suit: "♥" }] }), [], [man], [], () => true, ctxAI);
  const ai3 = K.aiMove(state, mk("n", { ai: "succubus_nurse",
    hand: [{ name: "杀（普攻）", type: "slash" }] }), [hurt], [], [], () => true, ctxAI);
  if (ai1?.card?.name !== "火杀" || ai2?.card?.demonCastleSwordHeart !== true
    || ai3?.card?.demonCastleInjection !== true || ai3?.target?.id !== "hurt") {
    vmOk = false; vmDetail = "AI 决策不符用户稿";
  }
} catch (e) { vmOk = false; vmDetail = String(e.message).slice(0, 160); }
check("B1 VM 真实执行技能模块：4 技能机制 + 3 条 AI 逻辑矩阵全通过", vmOk, vmDetail);

const total = pass + red.length;
console.log(`\n488 魔王城普通怪护栏  ${pass} / ${total}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
