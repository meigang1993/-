// 615 专项实机：真实 publish 浏览器（file://）跑完整 BattleSystem.start 入场链，
// 断言加载界面静音、精英/BOSS 对话与战前特殊对话（含逐页 showExchange）结束后 BGM 才起播。
// 用户「进入战斗时，加载界面会错误播放BGM，调整BGM时机，精英和BOSS对话完后才播放BGM包括特殊对话」。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.join(__dirname, "..");
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 900) : ""}`); };

async function newPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  await page.addInitScript(() => {
    const W = window;
    W.__bgmLog = []; W.__bgmAudio = null;
    const Orig = W.Audio;
    const srcDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
    const volDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "volume");
    const meta = () => ({ t: Math.round(performance.now()), view: W.state?.view || "" });
    W.Audio = function (...args) {
      const a = new Orig(...args);
      W.__bgmAudio = a;
      Object.defineProperty(a, "src", { configurable: true,
        get() { return srcDesc.get.call(a); },
        set(v) { W.__bgmLog.push({ op: "src", src: String(v), ...meta() }); srcDesc.set.call(a, v); } });
      Object.defineProperty(a, "volume", { configurable: true,
        get() { return volDesc.get.call(a); },
        set(v) { W.__bgmLog.push({ op: "volume", value: Number(v), ...meta() }); volDesc.set.call(a, v); } });
      const play = a.play.bind(a), pause = a.pause.bind(a);
      a.play = function () { W.__bgmLog.push({ op: "play", volume: a.volume, src: a.src, ...meta() }); return play(); };
      a.pause = function () { W.__bgmLog.push({ op: "pause", volume: a.volume, src: a.src, ...meta() }); return pause(); };
      return a;
    };
    W.Audio.prototype = Orig.prototype;
  });
  await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
  await page.locator("#view").waitFor({ state: "visible" });
  await page.locator("[data-start-game]").click();
  await HELP.dismissOpeningStory(page);
  await page.locator(".villa-hall").waitFor({ state: "visible" });
  return { page, errors };
}

// 在页面内装配敌人、预置战斗曲、切加载界面，再真实启动 BattleSystem.start。
async function enterBattle(page, { allies, enemyKind }) {
  return await page.evaluate(async ({ allies, enemyKind }) => {
    const W = window, st = W.state;
    await Promise.all([W.GameBundles.load("battle"), W.GameBundles.load("dungeon"), W.GameBundles.load("hall")]);
    const run = { missionId: "demon_castle", difficultyId: "normal" };
    const enemies = enemyKind === "boss"
      ? W.DungeonEnemyGroups.fromIds(run, "boss", ["breaker_besta"], st)
      : [W.GameDataDemonCastleEnemies[0]];
    const missionId = "demon_castle";
    W.__probe = { events: [], dismissedAt: null };
    const track = W.GameBGM.battleTrack(missionId, enemies);
    W.GameBGM.primeBattle(track);
    st.view = "battleLoading"; st.loadingBattleName = "615 专项"; W.render?.();
    await new Promise(r => setTimeout(r, 120));
    W.__probe.loadingAt = Math.round(performance.now());
    W.__probe.loading = { log: W.__bgmLog.filter(x => x.view === "battleLoading"),
      volume: W.__bgmAudio.volume, paused: W.__bgmAudio.paused, src: W.__bgmAudio.src };
    W.__probe.startAt = Math.round(performance.now());
    const startP = W.BattleSystem.start(st, missionId, () => W.render?.(), {
      test: true, allyIds: allies, enemies, isCurrent: () => true,
    });
    // 轮询对话态与 BGM 音量，记录每次 speech 变化 / 音量抬升时刻
    const poll = setInterval(() => {
      const p = W.__probe, b = st.battle, a = W.__bgmAudio;
      const speechId = b?.speech?.id || null;
      if (p.lastSpeech !== speechId) {
        p.events.push({ t: Math.round(performance.now()), kind: "speech", speech: speechId,
          introSfxPending: !!b?.introSfxPending, volume: a.volume });
        p.lastSpeech = speechId;
      }
      if (a.volume > 0.01 && !p.volumeUpAt) p.volumeUpAt = Math.round(performance.now());
      if (speechId) p.sawSpeech = true;
      if (!b?.speech && p.sawSpeech && !p.speechEndedAt) p.speechEndedAt = Math.round(performance.now());
    }, 60);
    W.__probe.stopPoll = () => clearInterval(poll);
    return { track, enemies: enemies.map(e => e.id) };
  }, { allies, enemyKind });
}

(async () => {
  const browser = await chromium.launch({ headless: true,
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  const allErrors = [];
  try {
    // ── A 精英/BOSS 对话（可点掉气泡）：对话结束才放行 ──
    {
      const { page, errors } = await newPage(browser);
      const meta = await enterBattle(page, { allies: ["preshi"], enemyKind: "boss" });
      // 用页面内轮询等待 speech 出现后 dismiss，再等开场链收口
      const A = await page.evaluate(async () => {
        const W = window, st = W.state, p = W.__probe;
        const deadline = Date.now() + 25000;
        while (Date.now() < deadline && !st.battle?.speech) await new Promise(r => setTimeout(r, 60));
        const during = { speech: !!st.battle?.speech, introSfxPending: !!st.battle?.introSfxPending,
          volume: W.__bgmAudio.volume, paused: W.__bgmAudio.paused,
          log: W.__bgmLog.filter(x => x.t >= W.__probe.startAt && x.view === "battle") };
        p.dismissedAt = Math.round(performance.now());
        W.BattleLines.dismiss(st);
        while (Date.now() < deadline && st.battle?.locked) await new Promise(r => setTimeout(r, 60));
        await new Promise(r => setTimeout(r, 400));
        p.stopPoll();
        const a = W.__bgmAudio, log = W.__bgmLog;
        return { during, view: st.view, introSfxPending: st.battle?.introSfxPending,
          battleBgm: st.battle?.battleBgm, locked: st.battle?.locked,
          volume: a.volume, paused: a.paused, src: a.src,
          loading: p.loading, events: p.events, startAt: p.startAt,
          dismissedAt: p.dismissedAt, volumeUpAt: p.volumeUpAt, speechEndedAt: p.speechEndedAt,
          audiblePlays: log.filter(x => x.op === "play" && x.volume > 0.01),
          volumeUps: log.filter(x => x.op === "volume" && x.value > 0.01),
          hallInBattle: log.filter(x => ["battleLoading", "battle"].includes(x.view)
            && x.op === "src" && /villa\.ogg|op\.ogg/.test(x.src)),
          allSrc: log.filter(x => x.op === "src").map(x => x.view + ":" + x.src.split("/").pop()) };
      });
      ck("A0 真实领主模板装配：破灭者贝丝妲 BOSS、专属曲落到 battleBgm",
        meta.enemies.join() === "breaker_besta" && A.battleBgm === meta.track, meta);
      ck("A1 加载界面静音：volume 0 / paused / 无听觉起播、且 400 口径零大厅曲",
        A.loading.volume === 0 && A.loading.paused
        && !A.loading.log.some(x => (x.op === "play" && x.volume > 0.01)
          || (x.op === "volume" && x.value > 0.01))
        && A.hallInBattle.length === 0, { loading: A.loading, hallInBattle: A.hallInBattle });
      ck("A2 精英/BOSS 对话气泡显示期间 BGM 仍静音、introSfxPending 未放行",
        A.during.speech && A.during.introSfxPending && A.during.volume === 0
        && A.during.paused
        && !A.during.log.some(x => x.op === "volume" && x.value > 0.01), A.during);
      ck("A3 对话放行后 BGM 才起播：首次音量抬升晚于 dismiss、最终音量与战斗曲正确",
        A.volumeUpAt && A.dismissedAt && A.volumeUpAt >= A.dismissedAt - 400
        && A.volume > 0.5 && !A.paused && A.src.endsWith("breaker-besta.b79ed5e5.ogg")
        && A.introSfxPending === false && A.locked === false
        && A.audiblePlays.length >= 1, { volumeUpAt: A.volumeUpAt, dismissedAt: A.dismissedAt,
          volume: A.volume, paused: A.paused, src: A.src, audiblePlays: A.audiblePlays.length });
      allErrors.push(...errors);
      await page.close();
    }

    // ── B 战前特殊对话（罗卡尔 × 贝丝妲，4 页逐气泡）：全部播完才放行 ──
    {
      const { page, errors } = await newPage(browser);
      const meta = await enterBattle(page, { allies: ["lokar"], enemyKind: "boss" });
      const B = await page.evaluate(async () => {
        const W = window, st = W.state, p = W.__probe;
        const deadline = Date.now() + 30000;
        // 记录每一页期间的音量，直到 speech 变为 null 且开场链收口
        const pageVolumes = [];
        while (Date.now() < deadline) {
          if (st.battle?.speech) pageVolumes.push(W.__bgmAudio.volume);
          if (!st.battle?.speech && p.events.some(e => e.kind === "speech" && e.speech)
            && !st.battle?.locked) break;
          await new Promise(r => setTimeout(r, 60));
        }
        await new Promise(r => setTimeout(r, 500));
        p.stopPoll();
        const a = W.__bgmAudio, log = W.__bgmLog;
        return { pageVolumes, speechPages: new Set(p.events.filter(e => e.kind === "speech" && e.speech)
          .map(e => e.speech)).size, events: p.events, volume: a.volume, paused: a.paused,
          src: a.src, introSfxPending: st.battle?.introSfxPending, locked: st.battle?.locked,
          loading: p.loading, startAt: p.startAt, volumeUpAt: p.volumeUpAt,
          speechEndedAt: p.speechEndedAt,
          audiblePlays: log.filter(x => x.op === "play" && x.volume > 0.01),
          volumeUps: log.filter(x => x.op === "volume" && x.value > 0.01),
          hallInBattle: log.filter(x => ["battleLoading", "battle"].includes(x.view)
            && x.op === "src" && /villa\.ogg|op\.ogg/.test(x.src)) };
      });
      ck("B0 特殊对话 4 页逐气泡真实播出（罗卡尔 × 破灭者贝丝妲）",
        meta.enemies.join() === "breaker_besta" && B.speechPages >= 4 && B.pageVolumes.length > 40,
        { pages: B.speechPages, samples: B.pageVolumes.length });
      ck("B1 4 页特殊对话全程零音量、加载界面零起播、零大厅曲",
        B.pageVolumes.every(v => v === 0) && B.loading.volume === 0 && B.loading.paused
        && B.hallInBattle.length === 0, { maxVolume: Math.max(0, ...B.pageVolumes),
          loading: B.loading, hallInBattle: B.hallInBattle });
      ck("B2 最后一页播完（对话结束）后 BGM 才起播",
        B.volumeUpAt && B.speechEndedAt && B.volumeUpAt >= B.speechEndedAt - 600
        && B.volume > 0.5 && !B.paused && B.introSfxPending === false
        && B.audiblePlays.length >= 1, { volumeUpAt: B.volumeUpAt,
          speechEndedAt: B.speechEndedAt, volume: B.volume, paused: B.paused,
          audiblePlays: B.audiblePlays.length });
      allErrors.push(...errors);
      await page.close();
    }

    // ── C 普通战斗（无精英/BOSS 对话）：开场即放行，400 口径不回退 ──
    {
      const { page, errors } = await newPage(browser);
      const meta = await enterBattle(page, { allies: ["preshi"], enemyKind: "normal" });
      const C = await page.evaluate(async () => {
        const W = window, st = W.state, p = W.__probe;
        const deadline = Date.now() + 20000;
        while (Date.now() < deadline && (st.view !== "battle" || st.battle?.introSfxPending))
          await new Promise(r => setTimeout(r, 60));
        await new Promise(r => setTimeout(r, 400));
        p.stopPoll();
        const a = W.__bgmAudio, log = W.__bgmLog;
        return { view: st.view, introSfxPending: st.battle?.introSfxPending,
          battleBgm: st.battle?.battleBgm, volume: a.volume, paused: a.paused,
          src: a.src, loading: p.loading, volumeUpAt: p.volumeUpAt, startAt: p.startAt,
          audiblePlays: log.filter(x => x.op === "play" && x.volume > 0.01),
          hallInBattle: log.filter(x => ["battleLoading", "battle"].includes(x.view)
            && x.op === "src" && /villa\.ogg|op\.ogg/.test(x.src)) };
      });
      ck("C1 普通战斗无对话仍开场放行：加载界面静音、开战后音量到位、零大厅曲",
        meta.enemies.join() === "demon_queen_thrall"
        && C.loading.volume === 0 && C.loading.paused
        && C.introSfxPending === false && C.volume > 0.5 && !C.paused
        && C.src.endsWith("demon-castle-battle.18cccf0b.ogg")
        && C.hallInBattle.length === 0, { loading: C.loading, volume: C.volume,
          paused: C.paused, src: C.src, hallInBattle: C.hallInBattle });
      allErrors.push(...errors);
      await page.close();
    }
    const errs = allErrors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("E1 三场景全程零相关 JS 错误", errs.length === 0, errs.slice(0, 4));
    console.log(`\n615 进战斗 BGM 时机专项实机  ${R.filter(x => x[1]).length} / ${R.length}`);
  } finally {
    await browser.close();
  }
  process.exit(R.every(x => x[1]) ? 0 : 1);
})().catch(e => { console.error("FATAL", e); process.exit(1); });
