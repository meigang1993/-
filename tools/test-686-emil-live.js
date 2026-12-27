// 686 埃米尔真实 publish 实机：装配/立绘/台词 + 解锁事件完成按钮与 X 等价
// 开放兑换 + 孕育殿堂兑换链 + 管家手册分母与羁绊任务池覆盖。零 mock。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass++; console.log("OK " + n); } else { fail++; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 1200) : "")); } };
const C = { modal: "emilAwakeningUnlock", id: "emil_awakening", char: "emil",
  btn: "data-emil-awakening-unlock-complete", title: "恶魔觉醒者来访",
  speaker: "艾尔拉娜",
  setup: 's.defeatedElites.push("demon_queen_ein");s.flags.emilUnlockPending=true;' };
(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    const A = await p.evaluate(() => {
      const W = window, c = W.GameData.characters.find(x => x.id === "emil");
      return { c: c && { id: c.id, name: c.name, gender: c.gender, role: c.role,
        locked: c.locked, cost: c.unlockCost, flag: c.unlockFlag,
        stats: c.stats, entrance: c.entrance,
        skills: (c.skills || []).map(s => ({ name: s.name, icon: s.icon, text: s.text })) },
        art: c?.art, lines: W.BattleLineData?.skillLines?.emil || null,
        intro: W.BattleLineData?.allyIntroLines?.emil || null,
        hint: W.GameData.unlockHints?.emil,
        events: typeof W.completeEmilAwakeningUnlockEvent,
        total: W.GameData.characters.length };
    });
    ck("S1 角色模板入表：属性/身份/解锁口径/三技能文本与用户稿一致",
      A.c && A.c.id === "emil" && A.c.gender === "female"
      && A.c.role === "纯血公主·恶魔觉醒者" && A.c.locked === true
      && A.c.cost === 100 && A.c.flag === "emilNurseryUnlocked"
      && A.c.stats.attack === 3 && A.c.stats.magic === 4 && A.c.stats.speed === 6
      && A.c.stats.maxHp === 122 && A.c.stats.bloodlust === 1
      && A.c.stats.handLimit === 3 && A.c.stats.drawPerTurn === 1
      && A.c.stats.initialDraw === 1 && A.c.entrance === "出来旅行，真的好玩。"
      && A.c.skills.map(s => s.name).join() === "命运邪眼,触手陷阱,触手爱抚"
      && A.c.skills[0].text === "当一名角色的判定牌生效前，你可以打出一张手牌替换之。"
      && A.c.skills[1].text === "出牌阶段限一次，你可以将一张红色牌当做【束缚陷阱】使用。"
      && A.c.skills[2].text === "锁定技，当一名敌方角色手牌中的状态牌判定成功后，你对其造成等同于你攻击力+魔力值的快乐属性复合伤害，然后你摸两张牌。"
      && !A.c.skills[0].text.includes("鬼才") && A.total === 42, A.c);
    const decoded = await p.evaluate(src => new Promise(res => {
      const im = new Image();
      im.onload = () => res({ ok: true, w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => res({ ok: false }); im.src = src;
    }), A.art);
    ck("S2 立绘按内容 SHA8 命名并真实解码 1248×1248；台词与图鉴提示同源",
      /emil\.82f0f6c1\.webp$/.test(A.art) && decoded.ok
      && decoded.w === 1248 && decoded.h === 1248
      && A.lines && A.lines["命运邪眼"] === "让我看看，怎么改变好运。"
      && A.lines["触手陷阱"] === "我好像觉醒了古代恶魔的力量。"
      && A.lines["触手爱抚"] === "看本小姐，用触手好好教育你。"
      && A.intro === "出来旅行，真的好玩。" && /100/.test(A.hint || "")
      && A.events === "function", { art: A.art, decoded, lines: A.lines });
    // ── 解锁事件：完成按钮 / 点 X 都开放兑换；孕育殿堂兑换链 ──
    const R = { button: null, close: null };
    for (const mode of ["button", "close"]) {
      await p.evaluate(({ modal, setup }) => {
        const s = window.state;
        s.chars.forEach(ch => { ch.locked = !(ch.id === "lokar" || ch.id === "besta_doll"); });
        s.flags = {}; s.defeatedElites = []; s.unlockEvents = { version: 2, completed: {} };
        s.adv = null; s.hallModal = null; s.battle = null; s.explore = null;
        s.view = "hall"; s.party = ["lokar", "besta_doll"];
        new Function("s", setup)(s); s.hallModal = modal; window.render?.();
      }, C);
      const dlg = p.locator(".villa-modal .adv-event");
      const dom = { title: await dlg.locator("h2").textContent().catch(() => ""),
        speaker: await dlg.locator(".adv-name").textContent().catch(() => ""),
        x: await p.locator(".villa-modal .info-close[data-close-modal]").count() };
      if (mode === "button") {
        const skip = p.locator("[data-adv-skip]");
        if (await skip.count()) await skip.click();
        const btn = p.locator(`[${C.btn}]`); dom.button = await btn.count();
        if (await btn.count()) await btn.click(); else dom.err = "完成按钮未渲染";
      } else {
        const x = p.locator(".villa-modal .info-close[data-close-modal]");
        if (await x.count()) await x.click(); else dom.err = "X 未渲染";
      }
      await sleep(350);
      R[mode] = { ...dom, ...(await p.evaluate(({ id, char }) => {
        const s = window.state, c = s.chars.find(x => x.id === char);
        return { modal: s.hallModal, completed: !!s.unlockEvents?.completed?.[id],
          seen: !!s.flags?.emilUnlockSeen, nursery: !!s.flags?.emilNurseryUnlocked,
          pending: !!s.flags?.emilUnlockPending, locked: c?.locked, log: s.log?.[0] || "" };
      }, C)) };
    }
    const ok = r => r && r.modal === null && r.completed === true && r.seen
      && r.nursery === true && r.pending === false && r.locked === true;
    ck("S3 剧情弹窗可渲染、完成按钮可点击：写标记/进度、开放兑换但不直接入队",
      ok(R.button) && R.button.title.includes(C.title) && R.button.speaker === C.speaker
      && R.button.x === 1 && R.button.button === 1 && /孕育殿堂/.test(R.button.log), R.button);
    ck("S4 点 X 关闭与完成按钮等价，结果逐项一致",
      ok(R.close) && R.close.title === R.button.title
      && R.close.completed === R.button.completed && R.close.nursery === R.button.nursery
      && R.close.locked === R.button.locked, R.close);
    const N = await p.evaluate(() => {
      const s = window.state;
      s.flags.emilNurseryUnlocked = true; s.resources.essence = 200;
      s.chars.find(c => c.id === "emil").locked = true;
      s.view = "nursery"; s.hallModal = null; window.render?.();
      const btn = document.querySelector('[data-unlock="emil"]');
      return { before: true, has: !!btn, disabled: btn?.disabled,
        cost: s.chars.find(c => c.id === "emil")?.unlockCost };
    });
    ck("S5 剧情开放后孕育殿堂出现 100 精华唤醒按钮（可点、unlockFlag 同源）",
      N.has && !N.disabled && N.cost === 100, N);
    await p.locator('[data-unlock="emil"]').click();
    await sleep(350);
    const N2 = await p.evaluate(() => {
      const s = window.state, c = s.chars.find(x => x.id === "emil");
      return { locked: c?.locked, essence: s.resources.essence, flash: s.codexFlashId };
    });
    ck("S6 点唤醒真实扣 100 精华并解锁埃米尔；未开放时服务端拒绝绕过",
      N2.locked === false && N2.essence === 100, N2);
    const block = await p.evaluate(async () => {
      const W = window, s = W.state;
      s.flags = {}; s.chars.find(c => c.id === "emil").locked = true;
      s.resources.essence = 200;
      const r = await W.ServerCore.call("unlockChar", { id: "emil" }, s);
      return r?.ok;
    });
    ck("S6b 未开放兑换时服务端拒绝绕过（unlockFlag 纵深守卫）", block !== true, block);
    // ── 管家手册 / 羁绊任务 ──
    const M = await p.evaluate(() => {
      const W = window, s = W.state, T = W.BountyTasks;
      s.chars.filter(c => c.id === "emil" || c.id === "chelsea").forEach(c => { c.locked = false; c.level = 0; });
      const list = W.ButlerManualProgress?.heroList?.(s) || [];
      const G = W.BountyTaskGenerator({ prepareTask: T.prepareTask });
      s.butlerManual = false; s.bounties = []; W.BountySystem?.ensure?.(s);
      const current = s.bounties.filter(t => t.type === "bond");
      const seen = new Set(); const invalid = [];
      for (let i = 0; i < 400; i++) {
        const t = T.generate(s, { hunt: new Set(), bond: new Set() });
        if (t?.type === "bond") { seen.add(t.charId); if (!G.isUnlockedBond(s, t)) invalid.push(t.charId); }
      }
      return { total: list.length, emil: !!list.find(h => h.id === "emil"),
        emilName: list.find(h => h.id === "emil")?.name,
        taskIds: [...seen], invalid, bondValid: current.every(t => G.isUnlockedBond(s, t)) };
    });
    ck("S7 管家手册分母 42 含埃米尔；羁绊任务池动态覆盖且 isUnlockedBond 有效",
      M.total === 42 && M.emil && M.emilName === "埃米尔"
      && M.taskIds.includes("emil") && M.invalid.length === 0 && M.bondValid, M);
    const bad = HELP.relevantErrors(errors);
    ck("S8 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) { console.log("FATAL " + String(e.stack || e).slice(0, 1600)); fail++; }
  finally { await br.close(); }
  console.log(`\n686 埃米尔装配/解锁/手册羁绊实机  ${pass} 通过 / ${fail} 失败`);
  if (fail) process.exit(1);
})();
