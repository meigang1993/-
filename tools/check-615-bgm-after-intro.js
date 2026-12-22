// 615 专项：进战斗加载界面不播 BGM，精英/BOSS 对话与战前特殊对话结束后才放行。
// 用户「进入战斗时，加载界面会错误播放BGM，调整BGM时机，精英和BOSS对话完后才播放BGM包括特殊对话」。
// 静态契约 + VM 真实执行 bgm.js 状态机 + REVERT 行为级反向矩阵；浏览器全链由
// test-615-bgm-after-intro-live.js 覆盖（真实 BattleSystem.start / BattleLines.intro）。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = process.env.REVERT || "";
const REPL = {
  noLoadingHold: ["bgm.js", 'state?.view === "battleLoading" || !!state?.battle?.introSfxPending;',
    '!!state?.battle?.introSfxPending;'],
  noIntroHold: ["bgm.js", 'state?.view === "battleLoading" || !!state?.battle?.introSfxPending;',
    'state?.view === "battleLoading";'],
  noHoldPause: ["bgm.js", "      audio.volume = 0;\n      if (!audio.paused) audio.pause();\n      return;",
    "      audio.volume = 0; playCurrent(); return;"],
  noPrimePause: ["bgm.js", [
    ['if (audio.src && audio.src.endsWith(src.replace(/^\\.\\//, ""))) {\n      audio.volume = 0; if (!audio.paused) audio.pause(); return;',
      'if (audio.src && audio.src.endsWith(src.replace(/^\\.\\//, ""))) {\n      audio.volume = 0; playCurrent(); return;'],
    ["loadSrc(src); audio.currentTime = 0; audio.volume = 0;\n    if (!audio.paused) audio.pause();",
      "loadSrc(src); audio.currentTime = 0; audio.volume = 0; playCurrent();"],
  ]],
  noSetVolumeHold: ["bgm.js",
    "    if (heldForIntro(lastState)) {\n      audio.volume = 0; if (!audio.paused) audio.pause(); return;\n    }\n", ""],
  noHoldExport: ["bgm.js", "suspend, resume, heldForIntro };", "suspend, resume };"],
  releaseAtStart: ["battle-session.js", "if (!introWait) releaseBgm();", "releaseBgm();"],
  noReleaseAfterIntro: ["battle-session.js", "    if (introWait) releaseBgm();\n    state.battle.locked = false;",
    "    state.battle.locked = false;"],
  noReleaseBgm: ["battle-session.js", "    const releaseBgm = () => {",
    "    const unusedReleaseBgm = () => {"],
  noCatalog: ["tools/qa-test-catalog.js", '"test-615-bgm-after-intro-live.js",', '"test-615X-live.js",'],
  noAudit475: ["tools/check-475-memory-test-audit.js", "C.tests.length === 931", "C.tests.length === 881"],
  noAgents: [".ohmyagent/AGENTS.md", "615 进战斗 BGM 时机", "614X 进战斗 BGM 时机"],
  noDiary: ["docs/开发日记.md", "## §615", "## §599"],
  noEnglish: ["docs/original/game-settings.md", "615 canon", "615X canon"],
  noNotice: ["src/original/update-notice-recent.js", "【615 进战斗 BGM 时机", "【615X"],
};
const EXPECT = {
  noLoadingHold: ["A1", "B1"], noIntroHold: ["A1", "B2", "B4"],
  noHoldPause: ["A2", "B2"], noPrimePause: ["A2", "B1"],
  noSetVolumeHold: ["A2", "B4"], noHoldExport: ["A1", "B5"],
  releaseAtStart: ["A3"], noReleaseAfterIntro: ["A3"], noReleaseBgm: ["A3"],
  noCatalog: ["A6"], noAudit475: ["A6"], noAgents: ["A7"], noDiary: ["A7"],
  noEnglish: ["A7"], noNotice: ["A7"],
};
const rawSrc = f => fs.readFileSync(path.join(DIR, f), "utf8");
const rawFile = f => fs.readFileSync(path.join(ROOT, f), "utf8");
function apply(s, key, file) {
  const r = REPL[key];
  if (!r || r[0] !== file) return s;
  const pairs = Array.isArray(r[1]) ? r[1] : [[r[1], r[2]]];
  for (const [old, next] of pairs) {
    if (old === next) continue;
    if (!s.includes(old)) throw new Error(`REVERT=${key} 目标未命中：${old.slice(0, 90)}`);
    // 618 出包轮夹具同步：记忆回执可能在 AGENTS/日记里二次提及锚点，
    // 注入必须全局替换才能真实模拟「该轮结论完全缺失」，否则 A7 假绿。
    s = s.split(old).join(next);
  }
  return s;
}
const src = f => apply(rawSrc(f), REVERT, f);
const file = f => apply(rawFile(f), REVERT, f);
const results = [];
const check = (g, n, ok, d = "") => results.push({ g, n, ok: !!ok, d });

// ---------- A 静态契约 ----------
{
  const bgm = src("bgm.js"), session = src("battle-session.js"),
    intro = rawSrc("battle-line-intro.js"), render = rawSrc("app-render-state.js"),
    catalog = file("tools/qa-test-catalog.js"), audit = file("tools/check-475-memory-test-audit.js"),
    notice = file("src/original/update-notice-recent.js"),
    agents = file(".ohmyagent/AGENTS.md"), diary = file("docs/开发日记.md"),
    english = file("docs/original/game-settings.md");
  check("A", "A1 挂起单一真相源 heldForIntro：加载界面 + 战前对话放行前",
    /function heldForIntro\(state\)/.test(bgm)
    && /state\?\.view === "battleLoading" \|\| !!state\?\.battle\?\.introSfxPending;/.test(bgm)
    && /suspend, resume, heldForIntro };/.test(bgm));
  check("A", "A2 primeBattle 与 setVolume 在挂起期只静音不起播，update 挂起分支暂停音频",
    /audio\.volume = 0; if \(!audio\.paused\) audio\.pause\(\); return;/.test(bgm)
    && /if \(heldForIntro\(lastState\)\)/.test(bgm)
    && /if \(heldForIntro\(state\)\) \{[\s\S]{0,180}audio\.pause\(\);/.test(bgm)
    && !/audio\.volume = 0; playCurrent\(\);/.test(bgm.split("function primeBattle")[1].split("function heldForIntro")[0]));
  check("A", "A3 615 会话链：对话存在时开场 SFX 不放行、对话结束后才 releaseBgm",
    /const releaseBgm = \(\) => \{[\s\S]{0,260}introSfxPending = false;/.test(session)
    && /playBattleStart\?\.\(\(\) => \{ if \(!introWait\) releaseBgm\(\); \}\)/.test(session)
    && /if \(introWait\) releaseBgm\(\);\s*state\.battle\.locked = false;/.test(session)
    && /await \(typeof introWait\.then/.test(session));
  check("A", "A4 精英/BOSS 对话与七条特殊对话均产生 introWait（含 showExchange 逐页时长）",
    /const pause = unit\?\.type === "elite" \|\| unit\?\.type === "boss";/.test(intro)
    && /return pauseItems\(state, items\);/.test(intro)
    && (intro.match(/return showExchange\(/g) || []).length === 7
    && /return pages\.length \* timeout;/.test(rawSrc("battle-speech-controller.js")));
  check("A", "A5 400 复查六纪律不变：battleLoading 仍返回预置战斗曲、绝不回 villa",
    /if \(state\?\.view === "battleLoading"\) \{\s*return primedBattle \|\| current \|\| state\.battle\?\.bgmOverride/.test(bgm));
  check("A", "A6 615 护栏 / 实机登记 catalog，475 计数同步 910 / 714",
    catalog.includes('"check-615-bgm-after-intro.js"')
    && catalog.includes('"test-615-bgm-after-intro-live.js"')
    && /C\.tests\.length === 928/.test(audit) && /lives\.length === 720/.test(audit));
  check("A", "A7 公告内嵌【628 四项复查 / 公告清理】仍 150 行口径、三处记忆同步 615 长期纪律",
    notice.includes("【628 四项复查 / 公告清理】") && notice.split("\n").length === 6
    && agents.includes("615 进战斗 BGM 时机") && diary.includes("## §615")
    && english.includes("615 canon"));
  check("A", "A8 render 键含 introSfxPending，对话放行后 update 必然被触发",
    /battle\?\.introSfxPending \? 1 : 0/.test(render));
}

// ---------- B VM 真实执行 bgm.js ----------
{
  const log = [];
  const audio = {
    loop: false, volume: 0, preload: "", src: "", paused: true,
    play() { this.paused = false; log.push({ op: "play", src: this.src, volume: this.volume }); return Promise.resolve(); },
    pause() { this.paused = true; log.push({ op: "pause", src: this.src, volume: this.volume }); },
    load() {}, removeAttribute(n) { if (n === "src") this.src = ""; },
    addEventListener() {},
  };
  const ctx = {
    console, document: { addEventListener() {}, removeEventListener() {} },
    performance: { now: () => 0 }, requestAnimationFrame: () => 0,
    Audio: function () { return audio; },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(src("bgm.js"), ctx, { filename: "bgm.js" });
  const W = ctx;
  const settings = { musicVolume: 80 };
  const st = view => ({ view, settings });
  const battleSt = () => ({ view: "battle", settings,
    battle: { battleBgm: "battle", introSfxPending: true, enemies: [] } });

  W.GameBGM.primeBattle("battle");
  const prime = { src: audio.src, volume: audio.volume, paused: audio.paused, plays: log.filter(x => x.op === "play").length };
  W.GameBGM.update(st("battleLoading"));
  const loading = { src: audio.src, volume: audio.volume, paused: audio.paused, plays: log.filter(x => x.op === "play").length,
    silent: audio.volume === 0 && audio.paused === true };
  const bstate = battleSt();
  W.GameBGM.update(bstate);
  W.GameBGM.update(bstate);
  const dialogue = { src: audio.src, volume: audio.volume, paused: audio.paused, plays: log.filter(x => x.op === "play").length };
  // 挂起期改音量设置、时停 resume 都不得发声
  W.GameBGM.setVolume(100);
  W.GameBGM.suspend("timeStop"); W.GameBGM.resume("timeStop");
  const holdExtra = { volume: audio.volume, paused: audio.paused, plays: log.filter(x => x.op === "play").length };
  // 615 对话放行：与 BattleSession.releaseBgm 同款调用序列
  bstate.battle.introSfxPending = false;
  const playsBeforeRelease = log.filter(x => x.op === "play").length;
  W.GameBGM.unlock(); W.GameBGM.update(bstate); W.GameBGM.playCurrent();
  const released = { src: audio.src, volume: audio.volume, paused: audio.paused,
    plays: log.filter(x => x.op === "play").length, playsBeforeRelease,
    held: W.GameBGM.heldForIntro?.(bstate) };
  const BATTLE_OGG = "./assets/sounds/machine-factory-battle.ogg";
  check("B", "B1 primeBattle 只预置战斗曲且静音、加载界面 update 后仍零起播零 villa",
    prime.src.endsWith("machine-factory-battle.ogg") && prime.plays === 0 && prime.paused
    && loading.src.endsWith("machine-factory-battle.ogg") && loading.plays === 0 && loading.silent
    && !log.some(x => /villa\.ogg|op\.ogg/.test(x.src)), { prime, loading, log });
  check("B", "B2 战前对话期间 introSfxPending 挂起：多次 update 零起播、零音量、战斗曲保持预置",
    dialogue.src === BATTLE_OGG && dialogue.plays === 0 && dialogue.volume === 0 && dialogue.paused,
    { dialogue, log });
  check("B", "B3 对话放行后按 settings.musicVolume 淡入并起播，heldForIntro 为 false",
    released.src === BATTLE_OGG && Math.abs(released.volume - 0.72) < 1e-9 && !released.paused
    && released.playsBeforeRelease === 0 && released.plays >= 1 && released.held === false
    && log.filter(x => x.op === "play").slice(1).every(x => Math.abs(x.volume - 0.72) < 1e-9),
    { released, log });
  check("B", "B4 挂起期 setVolume / suspend-resume 不把音量抬起来、不误起播",
    holdExtra.volume === 0 && holdExtra.paused && holdExtra.plays === 0, holdExtra);
  check("B", "B5 heldForIntro 导出且对 4 种状态判定精确（加载/对话/放行/大厅）",
    W.GameBGM.heldForIntro?.(st("battleLoading")) === true
    && W.GameBGM.heldForIntro?.(battleSt()) === true
    && W.GameBGM.heldForIntro?.(bstate) === false
    && W.GameBGM.heldForIntro?.(st("hall")) === false);
}

const failed = results.filter(r => !r.ok);
const byGroup = {};
results.forEach(r => { (byGroup[r.g] ||= []).push(r); });
console.log(`615 进战斗 BGM 时机护栏  通过 ${results.length - failed.length} / ${results.length}`);
Object.keys(byGroup).sort().forEach(g =>
  console.log(`  ${g}: ${byGroup[g].filter(r => r.ok).length}/${byGroup[g].length}` +
    (REVERT && EXPECT[REVERT]?.includes(g) ? "  ← REVERT 目标组" : "")));
failed.forEach(r => console.log(`  ✘ ${r.g} ${r.n}${r.d ? " — " + JSON.stringify(r.d).slice(0, 400) : ""}`));
if (REVERT) {
  const want = [...new Set((EXPECT[REVERT] || []).map(x => x[0]))];
  const hit = !!failed.length && failed.every(r => want.includes(r.g))
    && want.every(g => failed.some(r => r.g === g));
  console.log(hit ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL`);
  process.exit(hit ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
