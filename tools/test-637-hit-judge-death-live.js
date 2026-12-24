// 637 死亡结算 × 受击判定类技能 × 凯西姆立绘/BGM × 属性强化 100 次 · 真实 publish 浏览器实机
// 用户「角色死亡后会多次播放死亡动画，牌没有弃置，因为看到毒花击杀有这种BUG。
// 受击判定类技能，技能发动者被击杀还会触发判定（反制装置，血刺，人鱼悲歌）。
// 还有把4个属性强化次数修改为100次」。
// 真实 BattleSetup + useCard 毒花击杀链 + 动画队列/drain + 三技能模块挂点 +
// CharacterEnhance/LocalCore 强化链；不注入产品代码。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1200) : ""}`); };

// A：真实毒花击杀 + 人鱼悲歌，监听死亡动画与弃牌时机
const CHAIN_A = `(async () => {
  const W = window, st = W.state, out = {};
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const enemies = W.DungeonEnemyGroups.fromIds(
    { missionId: "demon_castle", difficultyId: "hell" }, "elite",
    ["four_general_mavica", "elf_ninja"], st);
  st.party = ["lokar"];
  await W.BattleSetup().create(st, "demon_castle", () => {},
    { test: false, enemies, exploration: true });
  const b = st.battle;
  b.phase = 4; b.locked = false; b.animQueue = []; st.log = [];
  const m = b.enemies.find(u => u.id === "four_general_mavica") || b.enemies[0];
  const a = b.allies[0];
  m.stats.attack = 1000; m.intent = 9;
  a.noResponse = true; a.block = 0;
  a.hand = [
    { name: "杀（普攻）", type: "slash", suit: "♠" },
    { name: "闪", type: "response", suit: "♥" },
    { name: "杀（普攻）", type: "slash", suit: "♣" },
  ];
  // 同阵营存活凯西姆挂人鱼悲歌：修复前受击方已死仍会触发判定
  const kasim = { ...a, uid: "a1", name: "凯西姆", side: "ally", hp: 300,
    maxHp: 300, hand: [], deck: [{ suit: "♥", name: "判" }], discard: [],
    ref: "four_general_kasim", id: "four_general_kasim", ai: "four_general_kasim",
    skills: [{ name: "人鱼悲歌", type: "passive" }, { name: "水牢术", type: "active" }],
    stats: { ...(a.stats || {}), magic: 60, attack: 60 } };
  b.allies.push(kasim);
  W.__deathStarts = [];
  document.addEventListener("animationstart", e => {
    if (e.animationName === "deathFade") W.__deathStarts.push({
      uid: e.target?.dataset?.target, t: Math.round(performance.now()) });
  }, true);
  W.render?.();
  const c = { name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack", noIntentCost: true };
  m.hand = [c];
  W.BattleSystem.useCard(st, m, a, c);
  W.render?.();
  out.afterUse = { hp: a.hp, maxHp: a.maxHp, hand: a.hand.length,
    events: b.animQueue.map(e => ({ type: e.type, kind: e.kind, uid: e.uid, skill: e.skill })),
    deathDiscarded: !!a.deathDiscarded, deathShown: !!a.deathShown,
    startedAt: typeof a.deathAnimStartedAt === "number" };
  const samples = [];
  const sample = () => {
    const el = document.querySelector('.unit.death-anim[data-target="' + a.uid + '"]');
    const anim = el && (el.getAnimations?.() || []).find(x => x.animationName === "deathFade");
    samples.push({ t: Math.round(performance.now()), cur: anim ? Math.round(anim.currentTime) : null,
      pending: !!a.deathAnimationPending, hand: a.hand.length,
      discarded: !!a.deathDiscarded, anim: b.animQueue?.length });
  };
  for (let i = 0; i < 34; i++) { sample(); await wait(120); }
  out.first = samples[0].t;
  out.discardAt = (samples.find(x => x.discarded) || {}).t ?? null;
  out.deathStarts = W.__deathStarts;
  const curs = samples.map(x => x.cur).filter(x => x != null);
  out.maxCurDrop = curs.length > 1
    ? Math.max(0, ...curs.slice(1).map((v, i) => curs[i] - v)) : 0;
  out.final = { hp: a.hp, hand: a.hand.length, deathDiscarded: !!a.deathDiscarded,
    startedAt: typeof a.deathAnimStartedAt === "number",
    anim: b.animQueue?.length, kasimHp: kasim.hp,
    logs: (st.log || []).map(x => String(x.text || x)).slice(0, 20) };
  return out;
})()`;

// B/C/E：三技能挂点、公共判据、强化链
const CHAIN_B = `(() => {
  const W = window, st = W.state, out = {};
  const b = st.battle;
  const noJudge = () => { const n = (b.animQueue || []).length; return () =>
    (b.animQueue || []).slice(n).filter(e => e.type === "judgement"); };
  const logN = () => (st.log || []).length;
  // BattleLog.add 新日志 unshift 到头部：新增段取 [0, len-n)，不是尾部。
  const logs = n => (st.log || []).slice(0, Math.max(0, (st.log || []).length - n))
    .map(x => String(x.text || x));
  const entity = { name: "杀（普攻）", type: "slash", suit: "♠" };
  const R = W.BattleCounterattackRules;
  out.rule = { exists: typeof R?.canJudgeOnHit === "function",
    live: R?.canJudgeOnHit?.({ hp: 10 }, { hp: 10 }),
    ownerDead: R?.canJudgeOnHit?.({ hp: 0 }, { hp: 10 }),
    targetDead: R?.canJudgeOnHit?.({ hp: 10 }, { hp: 0 }) };

  // B 电磁反制装置：死者不判定 / 存活者仍判定
  const bull = { uid: "b1", ai: "mechanical_bull_king", annihilationMode: true,
    hp: 0, maxHp: 200, block: 0, hand: [], deck: [{ suit: "♠", name: "判" }],
    discard: [], stats: { attack: 40 }, side: "ally" };
  const attacker = { uid: "e9", hp: 100, side: "enemy", hand: [] };
  const damage = () => {};
  let mark = noJudge(), n = logN();
  W.EnemySkills.afterDamage(st, attacker, bull, entity, 10, damage);
  out.B_dead = { judges: mark().length, logs: logs(n) };
  bull.hp = 50;  // 25% < 60%，存活者本应反制
  mark = noJudge(); n = logN();
  W.EnemySkills.afterDamage(st, attacker, bull, entity, 10, damage);
  out.B_alive = { judges: mark().map(e => e.skill), logs: logs(n) };

  // C 尸鬼术血刺：死者不判定 / 存活者仍判定
  const muzan = { uid: "c1", ref: "muzan", hp: 0, maxHp: 200,
    skills: [{ name: "尸鬼术血刺" }], hand: [], deck: [{ suit: "♥", name: "判" }],
    discard: [], stats: { magic: 30 }, side: "ally" };
  mark = noJudge(); n = logN();
  const deadRes = W.MuzanBloodThorn.afterDamage(st, attacker, muzan, entity, 10, 0,
    { damage, directDamage: damage });
  out.C_dead = { res: deadRes, judges: mark().length, logs: logs(n) };
  muzan.hp = 100;
  mark = noJudge(); n = logN();
  const aliveRes = W.MuzanBloodThorn.afterDamage(st, attacker, muzan, entity, 10, 0,
    { damage, directDamage: damage });
  out.C_alive = { res: aliveRes, judges: mark().map(e => e.skill), logs: logs(n) };

  // D 人鱼悲歌：受击方已死不判定 / 存活时仍按四花色判定
  const dead = { uid: "d1", side: "ally", hp: 0, maxHp: 200, hand: [] };
  const kasim = { uid: "d2", side: "ally", hp: 200, maxHp: 200,
    ai: "four_general_kasim", id: "four_general_kasim",
    skills: [{ name: "人鱼悲歌" }, { name: "水牢术" }],
    hand: [], deck: [{ suit: "♥", name: "判" }], discard: [],
    stats: { magic: 60, attack: 60 } };
  (b.allies ||= []).push(dead, kasim);
  mark = noJudge(); n = logN();
  const elegDead = W.DemonCastleKasimSkills.mermaidElegy(
    st, attacker, dead, entity, 10, 0, { damage, directDamage: damage });
  out.D_dead = { res: elegDead, judges: mark().length, logs: logs(n) };
  dead.hp = 100;
  mark = noJudge(); n = logN();
  const elegAlive = W.DemonCastleKasimSkills.mermaidElegy(
    st, attacker, dead, entity, 10, 0, { damage, directDamage: damage });
  out.D_alive = { res: elegAlive, judges: mark().map(e => e.skill), logs: logs(n) };

  // E 4 项属性强化上限 100 次
  const E = W.CharacterEnhance;
  const c99 = { enhance: { maxHp: 99, attack: 99, magic: 99, speed: 99 } };
  const c150 = { enhance: { maxHp: 150, attack: 150, magic: 150, speed: 150 } };
  out.enhance = { max: E?.MAX_LEVEL, keys: E?.statKeys,
    clean: E?.cleanLevel(150), levels99: E?.levelsOf(c99),
    levels150: E?.levelsOf(c150), step100: E?.step(c99, "attack"),
    stepCap: E?.step(c150, "attack"),
    bonus: E?.bonusOf(c99),
    hint: (W.GameUIInfo && W.UICommon
      ? W.GameUIInfo(W.UICommon).infoPanel(
        { id: "lokar", side: "ally", name: "测试", stats: {}, enhance: {} }, "enhance")
      : null) };
  return out;
})()`;


// G：凯西姆立绘 / BGM 真实接入（数据表 → 战斗装配 → battleTrack → DOM 立绘）
const CHAIN_G = `(async () => {
  const W = window, st = W.state, out = {};
  const elite = W.GameDataDemonCastleKasim?.elite || {};
  out.data = { art: elite.art, bgm: elite.bgm, face: elite.face, ai: elite.ai };
  const enemies = W.DungeonEnemyGroups.fromIds(
    { missionId: "demon_castle", difficultyId: "hell" }, "elite",
    W.GameDataDemonCastleKasimGroup || ["dragon_swordsman", "four_general_kasim", "succubus_nurse"], st);
  await W.BattleSetup().create(st, "demon_castle", () => {},
    { test: true, enemies, allyIds: ["lokar"] });
  const b = st.battle;
  const k = b.enemies.find(u => u.id === "four_general_kasim");
  out.unit = { found: !!k, art: k?.art, bgm: k?.bgm, hp: k?.hp,
    battleBgm: b.battleBgm,
    track: W.GameBGM?.battleTrack?.(b.missionId, b.enemies),
    setupTrack: W.BattleSetup().battleTrack?.(b.missionId, b.enemies) };
  b.phase = 4; b.locked = false; b.animQueue = []; W.render?.();
  const el = k && document.querySelector('.unit[data-target="' + k.uid + '"] .unit-art');
  const img = el?.querySelector("img");
  if (img && !img.complete) await new Promise(r => { img.onload = r; img.onerror = r; setTimeout(r, 1500); });
  out.dom = { artSrc: el?.dataset?.artSrc || null,
    imgSrc: img?.getAttribute("src") || null,
    naturalWidth: img?.naturalWidth || 0,
    hasFallback: !!el?.classList?.contains("asset-fallback-art") };
  // 音频素材真实可解码：file:// 下用原生 Audio 读元数据
  out.audio = await (async () => {
    const a = new Audio();
    a.src = "./assets/new-bgm/four-general-kasim.331b9390.ogg";
    return await new Promise(res => {
      const done = ok => res({ canPlay: a.canPlayType("audio/ogg") !== "",
        duration: a.duration, ok });
      a.addEventListener("loadedmetadata", () => done(true), { once: true });
      a.addEventListener("error", () => done(false), { once: true });
      setTimeout(() => done(false), 2500);
    });
  })();
  return out;
})()`;

(async () => {
  const br = await chromium.launch({ headless: true });
  const page = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(page);
  try {
    await HELP.startRegressionBattle(page);
    const A = await page.evaluate(CHAIN_A);
    ck("A1 毒花归零即死：hp/maxHp=0、受击方手牌待弃、死亡动画起点已记录",
      A.afterUse.hp === 0 && A.afterUse.maxHp === 0 && A.afterUse.hand === 3
      && A.afterUse.deathShown && A.afterUse.startedAt, A.afterUse);
    ck("A2 死者不再触发受击判定：队列无 judgement、无目标线扰动（人鱼悲歌不判定）",
      !A.afterUse.events.some(e => e.type === "judgement")
      && A.afterUse.events.filter(e => e.type === "float").length === 1
      && !A.final.logs.some(x => x.includes("发动人鱼悲歌")), A.afterUse.events);
    ck("A3 弃牌与死亡动画同步收口：致命浮字落地即弃（≤2.6s，修复前 4.4s）",
      A.discardAt != null && A.discardAt - A.first <= 2600,
      { first: A.first, discardAt: A.discardAt, delta: A.discardAt - A.first });
    ck("A4 死亡动画不重播：起始次数 ≤2（整屏重建续播）、currentTime 无归零回退",
      A.deathStarts.length <= 2 && A.maxCurDrop === 0,
      { starts: A.deathStarts, maxCurDrop: A.maxCurDrop });
    ck("A5 收口：手牌清空、弃置守卫在位、动画起点随收尾清掉、队列清空、零虚报",
      A.final.hand === 0 && A.final.deathDiscarded && !A.final.startedAt
      && A.final.anim === 0 && A.final.kasimHp === 300
      && A.final.logs.some(x => x.includes("被击倒，弃置所有手牌"))
      && !A.final.logs.some(x => x.includes("发动人鱼悲歌")), A.final);

    const B = await page.evaluate(CHAIN_B);
    ck("B1 公共判据 canJudgeOnHit：判定者与受击方任一阵亡即拒绝、双存活才放行",
      B.rule.exists && B.rule.live === true && B.rule.ownerDead === false
      && B.rule.targetDead === false, B.rule);
    ck("B2 电磁反制装置：判定者被击杀不再 drawJudge（旧 hpPct=0 满足低于 60% 会误判）",
      B.B_dead.judges === 0 && !B.B_dead.logs.some(x => x.includes("电磁反制判定")), B.B_dead);
    ck("B3 电磁反制装置不误伤：存活且低血量仍按黑色判定反制",
      B.B_alive.judges.includes("电磁反制装置")
      && B.B_alive.logs.some(x => x.includes("电磁反制判定")), B.B_alive);
    ck("C1 尸鬼术血刺：判定者被击杀不再 drawJudge、直接返回 false",
      B.C_dead.res === false && B.C_dead.judges === 0
      && !B.C_dead.logs.some(x => x.includes("发动尸鬼术血刺")), B.C_dead);
    ck("C2 尸鬼术血刺不误伤：存活者仍按红色判定反打",
      B.C_alive.res === true && B.C_alive.judges.includes("尸鬼术血刺"), B.C_alive);
    ck("D1 人鱼悲歌：受击方被击杀（凯西姆仍存活）不再触发四花色判定",
      B.D_dead.res === false && B.D_dead.judges === 0
      && !B.D_dead.logs.some(x => x.includes("发动人鱼悲歌")), B.D_dead);
    ck("D2 人鱼悲歌不误伤：受击方存活仍按判定花色结算",
      B.D_alive.res === true && B.D_alive.judges.includes("人鱼悲歌")
      && B.D_alive.logs.some(x => x.includes("发动人鱼悲歌")), B.D_alive);
    ck("E1 4 项属性强化上限 100 次：MAX_LEVEL / statKeys / cleanLevel 收敛",
      B.enhance.max === 100 && B.enhance.keys.join() === "maxHp,attack,magic,speed"
      && B.enhance.clean === 100
      && Object.values(B.enhance.levels150).every(v => v === 100), B.enhance);
    ck("E2 step 99→100 后封顶、累计加成按次数计算（生命 99×3 / 攻击 step 后 100）",
      B.enhance.step100 === 100 && B.enhance.stepCap === 100
      && B.enhance.bonus.maxHp === 297 && B.enhance.bonus.attack === 100
      && B.enhance.bonus.magic === 99 && B.enhance.bonus.speed === 99,
      { step100: B.enhance.step100, stepCap: B.enhance.stepCap, bonus: B.enhance.bonus });
    ck("E3 面板提示同步「每项最多 100 次」（无 70 次残留）",
      (() => {
        const html = B.enhance.hint || "";
        return html.includes("每项最多 100 次") && !html.includes("每项最多 70 次");
      })(), (B.enhance.hint || "").slice(0, 160));

    const meta = await page.evaluate(`(() => ({
      build: document.querySelector('meta[name="game-build"]')?.content,
      notice: (window.UpdateNoticeRecent || []).map(x => x.title + ":" + x.items.length),
      first: (window.UpdateNoticeRecent?.[0]?.items || []).join("").slice(0, 40),
    }))()`);
    const G = await page.evaluate(CHAIN_G);
    ck("G1 数据表已接入凯西姆立绘与专属曲（SHA256 前 8 位命名，与 620 玛薇卡同口径）",
      G.data.art === "./assets/demon-castle-enemies/four-general-kasim.396072ba.webp"
      && G.data.bgm === "./assets/new-bgm/four-general-kasim.331b9390.ogg", G.data);
    ck("G2 真实战斗装配：凯西姆敌人单位带 art/bgm，battleTrack 选中其专属曲",
      G.unit.found && G.unit.art === G.data.art && G.unit.bgm === G.data.bgm
      && G.unit.track === G.data.bgm && G.unit.battleBgm === G.data.bgm, G.unit);
    ck("G3 战斗单位卡渲染真实立绘：data-art-src 指向新 WebP、图片加载成功、无字牌回退",
      (G.dom.artSrc || "").includes("four-general-kasim.396072ba.webp")
      && G.dom.imgSrc === G.dom.artSrc && G.dom.naturalWidth > 0
      && !G.dom.hasFallback, G.dom);
    ck("G4 专属曲素材真实可解码（原生 Audio 取到 duration > 0）",
      G.audio.ok && G.audio.canPlay && G.audio.duration > 0, G.audio);

    ck("F1 版本戳 20260915-696 / 公告 1 期 1 条最新 637 内容（含立绘与 BGM）",
      meta.build === "20260915-696" && meta.notice.length === 1
      && meta.notice[0].endsWith(":1") && meta.first.includes("【637 死亡结算"), meta);
    const bad = errors.filter(e => !/favicon|404 \(Not Found\)|net::ERR_FILE_NOT_FOUND/.test(e));
    ck("F2 全程零 JS 错误", bad.length === 0, bad.slice(0, 4));

    const fails = R.filter(x => !x[1]);
    console.log(`\n637 死亡结算 × 受击判定 × 凯西姆素材 × 强化 100 次真实浏览器实机 ${R.length - fails.length} / ${R.length}`);
    if (fails.length) { console.log("RED=" + fails.map(x => x[0].slice(0, 3)).join()); process.exitCode = 1; }
    await br.close();
  } catch (e) {
    console.error("FATAL", e);
    await br.close();
    process.exit(1);
  }
})();
