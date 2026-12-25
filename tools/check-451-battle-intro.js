// 451 护栏：开场台词链（准备杀戮吞台词 BUG）+ ↑【尸鬼进化】全副本矩阵。
// REVERT=<组名> 只改内存文本，对应断言必须精准打红（反向验证）。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const INJECT = {
  noDeferLine: { "src/original/roman-skills.js": [['      .forEach(u => awaken(state, u, true, true));', '      .forEach(u => awaken(state, u, true));']] },
  noIntroQueue: { "src/original/roman-skills.js": [['      if (b) (b.introLineQueue ||= []).push({ unit, name: lineName });\n', '']] },
  noCaptionBridge: { "src/original/battle-lines.js": [['    caption: captions.caption,\n', '']] },
  noCaptionImpl: { "src/original/battle-caption-controller.js": [['    caption: (state, unit, name) => showSkillCaption(state, unit, name, duration, false),\n', '']] },
  noQueueMerge: { "src/original/battle-line-intro.js": [['    queued.forEach(item => {\n', '    [].forEach(item => {\n']] },
  noExchangeQueue: { "src/original/battle-line-intro.js": [['withQueue(jaminIntro(angelica, jamin))', 'jaminIntro(angelica, jamin)']] },
  noQueueDelete: { "src/original/battle-line-intro.js": [['    if (battle) delete battle.introLineQueue;\n', '']] },
  noCompactQueue: { "src/original/store-compact.js": [['    "introLineQueue",\n', '']] },
  noEvoExploration: { "src/original/muzan-evolution.js": [['    if (b.exploration && state.explore && muzans.length) {', '    if (false) {']] },
  noTestOutcome: { "src/original/battle-outcomes.js": [['    if (state.battle?.test) { clearBattleLog(state); window.BattleFX?.leave?.(state); state.battle = null; state.view = "hall"; state.hallModal = "testBattle"; return; }', '    if (false) return;']] },
  noRunClear: { "src/original/dungeon-run-rewards.js": [['    state.explore = null;\n', '']] },
  no451Spec: { "tools/qa-test-catalog.js": [['  "test-451-battle-intro-lines-live.js",\n', '']] },
};
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
function read(rel) {
  let s = raw(rel);
  const inject = INJECT[REVERT]?.[rel];
  if (inject) for (const [from, to] of inject) {
    if (!s.includes(from)) throw new Error(`REVERT ${REVERT} 注入锚点失效: ${rel} :: ${from.slice(0, 60)}`);
    s = s.replace(from, to);
  }
  return s;
}
// 402 拆分防呆：本护栏只读源码文本、不执行模块，但 check-test-module-deps
// 按字符串判定「加载了 roman-skills.js 必须同时出现 roman-rage.js」，如实登记。
const SPLIT_DEP = "roman-rage.js";
const has = (p, text) => read(p).includes(text);
let pass = 0, total = 0;
const red = [];
function check(id, name, ok) {
  total += 1;
  if (ok) pass += 1;
  else { red.push(id); console.log(`❌ ${id} ${name}`); }
}

// ── A. 准备杀戮：battleStart 台词必须排队，不再直接播技能气泡 ──
const roman = read("src/original/roman-skills.js");
check("A1", "battleStart 调 awaken 时传 deferLine=true（不走 setTimeout(0) 覆盖）",
  roman.includes(".forEach(u => awaken(state, u, true, true))")
  && fs.existsSync(path.join(ROOT, "src/original", SPLIT_DEP)));
check("A2", "deferLine 分支把台词排进 battle.introLineQueue",
  roman.includes("(b.introLineQueue ||= []).push({ unit, name: lineName })"));
check("A3", "deferLine 分支等价保留战报与字幕条（BattleLog.skill + BattleLines.caption）",
  roman.includes('window.BattleLog?.skill?.(state, unit, lineName)')
  && roman.includes('window.BattleLines?.caption?.(state, unit, lineName)'));
check("A4", "非 deferLine 路径仍走原 line()，400 历史觉醒台词行为不变",
  /if \(deferLine\) \{[\s\S]*?\} else line\(state, unit, lineName\);/.test(roman));

// ── B. BattleLines 暴露 caption（保留「XX 发动了 YY」字幕，不触发气泡） ──
check("B1", "battle-lines.js 转发 caption",
  has("src/original/battle-lines.js", "caption: captions.caption,"));
check("B2", "battle-caption-controller.js 的 caption 用 showSkillCaption 且 renderNow=false",
  has("src/original/battle-caption-controller.js",
    "caption: (state, unit, name) => showSkillCaption(state, unit, name, duration, false)"));

// ── C. BattleLineIntro 统一消费队列（主路径 + 4 条 exchange 分支） ──
const intro = read("src/original/battle-line-intro.js");
check("C1", "start 顶部按 lineOf 口径读取 introLineQueue 并 delete",
  intro.includes("const queued = (battle?.introLineQueue || [])")
  && intro.includes("if (battle) delete battle.introLineQueue;"));
check("C2", "主开场组 items 合并 queued 且按 uid+text 去重",
  intro.includes("queued.forEach(item => {") && intro.includes("existing.unit?.uid === item.unit?.uid"));
check("C3", "四条逐气泡 exchange 分支都用 withQueue 带上排队台词",
  (intro.match(/withQueue\((?:jaminIntro|edisIntro|bakaarBestaIntro|risaElranaIntro)/g) || []).length === 4);
check("C4", "intro 仍按既有口径保留精英/BOSS pause 与 allyIntroLines",
  intro.includes("const pause = unit?.type === \"elite\" || unit?.type === \"boss\"")
  && intro.includes("allyIntroLines[ally.ref]"));

// ── D. 存档瞬态登记 + 文档同步 ──
check("D1", "store-compact transientStateKeys 登记 introLineQueue（异常残留不落盘）",
  has("src/original/store-compact.js", '"introLineQueue",'));
check("D2", "两套 451 专项实机 + QA catalog 登记",
  has("tools/qa-test-catalog.js", "test-451-battle-intro-lines-live.js")
  && has("tools/qa-test-catalog.js", "test-451-dungeon-growth-matrix-live.js")
  && fs.existsSync(path.join(ROOT, "tools/test-451-battle-intro-lines-live.js"))
  && fs.existsSync(path.join(ROOT, "tools/test-451-dungeon-growth-matrix-live.js")));
check("D3", "公告 / AGENTS / 开发日记 / 英文契约同步 451",
  has("src/original/update-notice-recent.js", "window.UpdateNoticeRecent = [{ title:")
  && has(".ohmyagent/AGENTS.md", "开场台词")
  && has("docs/开发日记.md", "§451")
  && has("docs/original/game-settings.md", "follow-up 6"));

// ── E. 尸鬼进化：所有副本生效 + 测试战斗不写 explore ──
const evo = read("src/original/muzan-evolution.js");
check("E1", "所有副本节点战斗统一由 dungeon-events 传 exploration:true",
  has("src/original/dungeon-events.js", 'context: { exploration: true, nodeId: id, nodeType: node.type'));
check("E2", "afterAnyDeath 只在副本战斗写 state.explore（测试战斗不写）",
  evo.includes("if (b.exploration && state.explore && muzans.length) {")
  && evo.includes("state.explore.muzanEvolutionStacks = Math.max("));
check("E3", "battleStart 只在 b.exploration && state.explore 时重放",
  evo.includes("if (!c || !b || !b.exploration || !state.explore) return false")
  && has("src/original/battle-setup.js", "window.MuzanSkills?.battleStart?.(state)"));
const outcomes = read("src/original/battle-outcomes.js");
check("E4", "测试战斗胜利 / 撤退 / 全军覆没三条结束链都不动 state.explore",
  (outcomes.match(/state\.battle\?\.test\) \{ clearBattleLog/g) || []).length === 2
  && !outcomes.includes("state.explore = null")
  && has("src/original/dungeon-run-rewards.js", "state.explore = null"));
check("E5", "副本 run 清除：全军覆没 / 撤退 / 通关三处 state.explore=null",
  (read("src/original/dungeon-run-rewards.js").match(/state\.explore = null;/g) || []).length === 3);

// ── F. 专项实机断言口径 ──
const matrix = read("tools/test-451-dungeon-growth-matrix-live.js");
const lines = read("tools/test-451-battle-intro-lines-live.js");
check("F1", "矩阵实机遍历 GameData.missions × difficulties 全组合",
  matrix.includes("W.GameData.missions || []") && matrix.includes("Object.keys(W.GameData.difficulties || {})"));
check("F2", "矩阵实机覆盖测试战斗胜利/撤退/全军覆没与副本三处清除",
  ["continueVictory", ".retreat(st)", "returnHall", "DungeonSystem.retreat", "DungeonSystem.finish"]
    .every(x => matrix.includes(x)));
check("F3", "开场台词实机证明旧 BUG 机制（直接 skill 只剩 1 条）+ 修复后 BOSS/我方/罗曼同组",
  lines.includes("旧 BUG 机制对照") && lines.includes("bossLine")
  && lines.includes("romanLine") && lines.includes("introPause"));

setImmediate(() => {
  console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
  console.log(`RESULT ${pass}/${total}`);
  if (!REVERT) { if (red.length) process.exit(1); return; }
  const EXPECT = {
    noDeferLine: ["A1"], noIntroQueue: ["A2"], noCaptionBridge: ["B1"],
    noCaptionImpl: ["B2"], noQueueMerge: ["C2"], noExchangeQueue: ["C3"],
    noQueueDelete: ["C1"], noCompactQueue: ["D1"], noEvoExploration: ["E2"],
    noTestOutcome: ["E4"], noRunClear: ["E5"], no451Spec: ["D2"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
});
