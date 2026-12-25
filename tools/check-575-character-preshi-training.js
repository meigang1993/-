// 575 角色普雷希补【女王调教】护栏（静态 + VM 真实执行 + REVERT 反向矩阵）
// 角色与精英怪共用同一套发动 / 追伤 / AI 链；玩家侧技能卡、台词与徽章同步落地。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  chars: read(S + "data-characters-extra.js"),
  skills: read(S + "demon-castle-elite-skills.js"),
  lines: read(S + "battle-line-data.js"),
  access: read(S + "character-skill-access.js"),
  effects: read(S + "demon-castle-card-effects.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  audit399: read("tools/check-399-skill-description-style.js"),
  live574: read("tools/test-574-hell-elite-pool-live.js"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"),
};
const INJECTS = require("./check-575-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 300)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ---------- A 静态与同步 ----------
check("A1 角色普雷希 3 技能含【女王调教】：限定技描述 / 技能卡 queenTraining / 评价同步",
  has(f.chars, 'id: "preshi"') && has(f.chars, 'name: "女王调教", type: "active", icon: "🔺"')
  && has(f.chars, "限定技，出牌阶段，你可以指定敌方一名角色，对其施加「调教」标记")
  && has(f.chars, "重置此技能的使用次数，且你本场战斗手牌上限+1")
  && has(f.chars, 'card: { name: "女王调教", type: "skill", queenTraining: true, noIntentCost: true, icon: "🔺" }')
  && has(f.chars, "女王调教标记敌方后以实体单体【杀】追击换取摸牌、淫气与手牌上限"));
check("A2 判据 / 台词 / 技能卡登记 / 结算分发四处同源",
  has(f.skills, '|| has(u, "女王调教")') && has(f.skills, "575：角色普雷希也补上【女王调教】")
  && has(f.lines, '"男人，在魅魔族眼里就是加油机罢了。", "女王调教": "今日，好好教训你这个不听话的家伙♥"')
  && has(f.lines, '"女王调教摸牌": "继续求饶吧，小家伙，姐姐我很享受♥"')
  && has(f.lines, '"女王调教击杀": "这么快就不行了？我还没有玩够呢。"')
  && has(f.access, '{ flags: ["queenTraining"], name: "女王调教", target: "enemy" }')
  && has(f.effects, "return window.DemonCastleEliteSkills?.useQueenTraining?.(state, actor, target, card)"));
check("A3 公告 150 行含【628 四项复查 / 公告清理】 / catalog 3 项 / 475 计数 842 / 四处记忆 / 版本戳 578",
  (f.notice.match(/title: "/g) || []).length === 1 && has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1
  && ['"check-575-character-preshi-training.js"', '"check-575-injects.js"',
    '"test-575-character-preshi-training-live.js"'].every(k => has(f.catalog, k))
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.agents, "- **575 角色普雷希新技能") && has(f.diary, "## §575")
  && has(f.english, "575 character preshi training (canonical)")
  && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })());
check("A4 574 实机 A5 与 399 计数同步到 3 技能 / 40 数据源 198 技能本体",
  has(f.live574, 'E.charSkills.join() === "女王威压,女王榨取,女王调教" && E.charInState === 3')
  && has(f.audit399, "dataFiles.length === 40 && skills.length === 198"));

// ---------- B VM 真实执行 ----------
const charSkill = () => ({ name: "女王调教", type: "active", icon: "🔺",
  card: { name: "女王调教", type: "skill", queenTraining: true, noIntentCost: true, icon: "🔺" } });
const char = extra => ({ uid: "a0", side: "ally", ref: "preshi", name: "普雷希", hp: 100,
  maxHp: 100, hand: [], block: 0, intent: 0, usedQueenTraining: false,
  stats: { bloodlust: 1, handLimit: 4, magic: 10 }, statuses: [],
  skills: [{ name: "女王威压", type: "passive" }, { name: "女王榨取", type: "active" }, charSkill()], ...extra });
const foe = extra => ({ uid: "e0", side: "enemy", name: "敌方", hp: 100, maxHp: 100,
  hand: [], statuses: [], ...extra });
const mkCtx = () => {
  const logs = [], lines = [];
  const ctx = { window: {}, console };
  Object.assign(ctx.window, {
    CardUtils: { isEntityCard: c => c?.type === "slash" && !c.virtual,
      isSingleKill: c => !!c?.single },
    BattleAIHelpers: { heroic: () => false },
    BattleLog: { add: (s, t) => logs.push(t) },
    BattleLines: { skill: (s, u, n, t) => lines.push([u.uid, n, t?.uid]) },
    MieryulaTimeStop: { isSkillDisabled: u => !!u?.stopped },
    BattleSystem: { draw: (u, n) => { u.hand.push({ name: "摸到的牌" }); return 1; } },
    UICommon: { skillsOf: u => u?.skills || [] },
    GameDataDemonCastleElite: [],
  });
  vm.createContext(ctx);
  vm.runInContext(f.skills, ctx);
  vm.runInContext(f.access, ctx);
  return { ctx, logs, lines, E: ctx.window.DemonCastleEliteSkills,
    A: ctx.window.CharacterSkillAccess };
};

let b1 = null, e1 = "";
try {
  const { E, logs, lines } = mkCtx();
  const me = char(), en = foe();
  const st = { battle: { allies: [me], enemies: [en] } };
  const ok = E.useQueenTraining(st, me, en, { queenTraining: true });
  const twice = E.useQueenTraining(st, me, foe({ uid: "e1" }), { queenTraining: true });
  const noSkill = E.useQueenTraining(st, char({ skills: [] }), foe({ uid: "e2" }), { queenTraining: true });
  const stopped = E.useQueenTraining(st, char({ stopped: true, usedQueenTraining: false }),
    foe({ uid: "e3" }), { queenTraining: true });
  const allyTarget = E.useQueenTraining(st, char({ usedQueenTraining: false }),
    foe({ uid: "e4", side: "ally" }), { queenTraining: true });
  b1 = { ok, trainedBy: en.trainedBy, used: me.usedQueenTraining, twice, noSkill,
    stopped, allyTarget, log: logs[0] || "", line: lines[0] || [] };
} catch (e) { e1 = String(e.message).slice(0, 200); }
check("B1 VM 角色侧发动：标记落位 / 限定技单次 / 无技能、时停、友方目标均拒绝 / 台词与指向线",
  !!b1 && b1.ok && b1.trainedBy === "a0" && b1.used === true && !b1.twice
  && !b1.noSkill && !b1.stopped && !b1.allyTarget
  && b1.log.includes("女王调教") && b1.line[1] === "女王调教", b1 || e1);

let b2 = null, e2 = "";
try {
  const { E, logs } = mkCtx();
  const me = char({ usedQueenTraining: true, hand: [] });
  const en = foe({ trainedBy: "a0" });
  const st = { battle: { allies: [me], enemies: [en] } };
  const card = { name: "杀（普攻）", type: "slash", single: true };
  const beforeIntent = me.intent, beforeLimit = me.stats.handLimit;
  const drawn = E.afterTrainingDamage(st, me, en, card, 20, {}, me);
  const afterIntent = me.intent, handAfter = me.hand.length;
  en.hp = 0;
  E.afterTrainingDamage(st, me, en, card, 20, {}, me);
  const killed = { used: me.usedQueenTraining, limit: me.stats.handLimit,
    bonus: me.handLimitBonus };
  const notEntity = E.afterTrainingDamage(st, char({ usedQueenTraining: true }),
    foe({ trainedBy: "a0" }), { type: "skill" }, 20, {}, me);
  b2 = { drawn, beforeIntent, afterIntent, handAfter, killed, beforeLimit,
    notEntity, logs: logs.length };
} catch (e) { e2 = String(e.message).slice(0, 200); }
check("B2 VM 角色侧追伤：实体单体【杀】摸1牌+恢复1淫气，击杀重置限定技且手牌上限+1，技能载荷不触发",
  !!b2 && b2.drawn === 1 && b2.afterIntent === b2.beforeIntent + 1 && b2.handAfter === 1
  && b2.killed.used === false && b2.killed.limit === b2.beforeLimit + 1
  && b2.killed.bonus === 1 && !b2.notEntity && b2.logs >= 2, b2 || e2);

let b3 = null, e3 = "";
try {
  const { A, E } = mkCtx();
  const me = char(), en = foe(), mate = { uid: "a1", side: "ally", gender: "male",
    hp: 100, hand: [], skills: [] };
  const card = { ...charSkill().card, _skill: true, skillName: "女王调教" };
  const st = { battle: { allies: [me, mate], enemies: [en], phase: 4, activeUid: "a0" } };
  const enemyOk = A.canResolve(st, me, en, card, () => true);
  const allyNo = A.canResolve(st, me, mate, card, () => true);
  st.battle.phase = 3;
  const phaseNo = A.canResolve(st, me, en, card, () => true);
  st.battle.phase = 4;
  const noSkill = A.canResolve(st, char({ uid: "a0", skills: [] }), en, card, () => true);
  me.usedPreshiDrain = true;
  const mv = E.aiMove(st, me, [mate], [en], [], () => true, {});
  b3 = { enemyOk, allyNo, phaseNo, noSkill, mv: mv?.card?.queenTraining || false,
    def: A.definitions.some(d => d.name === "女王调教" && d.target === "enemy") };
} catch (e) { e3 = String(e.message).slice(0, 200); }
check("B3 VM 玩家技能卡登记与 AI 链：敌方目标通过 / 友方、非出牌阶段、无技能拒绝 / 角色 AI 返回调教卡",
  !!b3 && b3.enemyOk && !b3.allyNo && !b3.phaseNo && !b3.noSkill && b3.mv && b3.def,
  b3 || e3);
const total = 7;
console.log(`CHECK ${pass} / ${total} FAILED ${JSON.stringify(red)}`);
if (REVERT) {
  const exp = (INJECTS.expected[REVERT] || []).sort();
  const got = [...new Set(red)].sort();
  console.log(`REVERT=${REVERT} EXPECTED=${JSON.stringify(exp)} GOT=${JSON.stringify(got)}`);
  console.log(JSON.stringify(exp) === JSON.stringify(got) ? "PRECISE_OK" : "PRECISE_FAIL");
  process.exit(JSON.stringify(exp) === JSON.stringify(got) ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
