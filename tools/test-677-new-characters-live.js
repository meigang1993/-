// 677 真实 publish 实机：三位新角色装配 + 两段解锁事件「完成按钮可点 / 点 X 也真解锁」。
// 与 656 解锁 X 实机同范式：真实浏览器 DOM 点击、真实 ServerCore → LocalCore 链，零 mock。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { if (ok) { pass += 1; console.log("OK " + n); } else { fail += 1; console.log("FAIL " + n + (d !== undefined ? " ← " + JSON.stringify(d).slice(0, 900) : "")); } };
const CASES = [
  { modal: "dargalisCaravanUnlock", id: "dargalis_caravan", char: "dargalis",
    btn: "data-dargalis-caravan-unlock-complete", title: "霸龙王子来访",
    speaker: "达尔格力斯",
    setup: 's.party=["lokar","angelica"];s.defeatedElites.push("four_general_guy");s.flags.dargalisCaravanUnlockPending=true;',
    flags: ["dargalisCaravanUnlockSeen", "virtualDragonSwordNurseryUnlocked"] },
  { modal: "chelseaArrivalUnlock", id: "chelsea_arrival", char: "chelsea",
    btn: "data-chelsea-arrival-unlock-complete", title: "月光公主来访",
    speaker: "米尔尤拉",
    setup: 's.defeatedElites.push("breaker_besta");s.flags.chelseaUnlockPending=true;',
    flags: ["chelseaUnlockSeen"] },
];

(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const p = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = HELP.collectErrors(p);
  try {
    await HELP.startRegressionBattle(p);
    // ── A 段：三位新角色与立绘/皮肤/台词在包内真实装配 ──
    const A = await p.evaluate(() => {
      const G = window.GameData, S = window.GameSkinData;
      const ids = ["dargalis", "virtual_dragon_sword", "chelsea"];
      const chars = ids.map(id => G.characters.find(c => c.id === id));
      const arts = chars.map(c => c?.art);
      const skins = S.skins.filter(s => ids.includes(s.charId));
      return {
        chars: chars.map(c => c && { id: c.id, name: c.name, locked: c.locked,
          skills: (c.skills || []).map(s => s.name), entrance: c.entrance }),
        arts, skins: skins.map(s => ({ id: s.id, art: s.art, special: !!s.specialIllustration })),
        lines: ids.map(id => window.BattleLineData?.skillLines?.[id] || null),
        intros: ids.map(id => window.BattleLineData?.allyIntroLines?.[id] || null),
        events: [typeof window.completeDargalisCaravanUnlockEvent,
          typeof window.completeChelseaArrivalUnlockEvent],
      };
    });
    ck("S1 三角色模板入表、技能与登场台词与用户稿一致",
      A.chars.length === 3 && A.chars.every(c => c && c.locked === true)
      && A.chars[0].skills.join() === "异次元搬运,四次元背包"
      && A.chars[1].skills.join() === "虚龙连斩,虚龙闪,迅猛龙姬"
      && A.chars[2].skills.join() === "怪盗神影手,盗贼灵巧"
      && A.chars[0].entrance === "安洁莉卡姐姐叫我来的。"
      && A.chars[1].entrance === "主人，我会跟着你。", A.chars);
    const decoded = await p.evaluate(arts => Promise.all(arts.map(src => new Promise(res => {
      const im = new Image();
      im.onload = () => res({ src, w: im.naturalWidth, h: im.naturalHeight, ok: true });
      im.onerror = () => res({ src, w: 0, h: 0, ok: false });
      im.src = src;
    }))), A.skins.map(s => s.art));
    ck("S2 5 张立绘与皮肤注册同源（3 默认 + 2 特殊）、真实 img 解码全成功",
      A.arts.every(a => /\.webp$/.test(a || "")) && A.skins.length === 5
      && A.skins.filter(s => s.special).length === 2
      && A.skins.filter(s => !s.special).every(s => A.arts.includes(s.art))
      && A.skins.filter(s => s.special).every(s => /\/assets\/generated\//.test(s.art))
      && decoded.length === 5 && decoded.every(d => d.ok && d.w === 1248 && d.h === 1248),
      { arts: A.arts, skins: A.skins, decoded });
    ck("S3 技能台词与 allyIntroLines 已挂 BattleLineData、完成函数已注册",
      A.lines.every(l => l && Object.keys(l).length >= 2)
      && A.intros.every(t => typeof t === "string" && t.length)
      && A.events.every(t => t === "function"), { lines: A.lines, events: A.events });

    // ── B/C 段：完成按钮点击 与 点 X 关闭，均真解锁 ──
    const results = { button: [], close: [] };
    for (const c of CASES) {
      for (const mode of ["button", "close"]) {
        await p.evaluate(({ modal, setup }) => {
          const s = window.state;
          s.chars.forEach(ch => { ch.locked = !(ch.id === "lokar" || ch.id === "besta_doll"); });
          s.flags = {}; s.defeatedElites = []; s.unlockEvents = { version: 2, completed: {} };
          s.adv = null; s.hallModal = null; s.battle = null; s.explore = null;
          s.view = "hall"; s.party = ["lokar", "besta_doll"];
          new Function("s", setup)(s);
          s.hallModal = modal;
          window.render?.();
        }, c);
        const dialog = p.locator(".villa-modal .adv-event");
        const title = await dialog.locator("h2").textContent().catch(() => "");
        const speaker = await dialog.locator(".adv-name").textContent().catch(() => "");
        const xBtn = p.locator(".villa-modal .info-close[data-close-modal]");
        const dom = { title, speaker, x: await xBtn.count() };
        if (mode === "button") {
          // 跳到结尾 → 完成按钮出现 → 真实点击
          const skip = p.locator("[data-adv-skip]");
          if (await skip.count()) await skip.click();
          const btn = p.locator(`[${c.btn}]`);
          dom.button = await btn.count();
          if (await btn.count()) await btn.click();
          else dom.err = "完成按钮未渲染";
        } else {
          if (await xBtn.count()) await xBtn.click();
          else dom.err = "X 按钮未渲染";
        }
        await sleep(350);
        const state = await p.evaluate(({ id, char, flags }) => {
          const s = window.state, c = s.chars.find(x => x.id === char);
          return { modal: s.hallModal, completed: !!s.unlockEvents?.completed?.[id],
            flags: flags.map(f => !!s.flags?.[f]), unlocked: c ? !c.locked : null,
            log: s.log?.[0] || "" };
        }, c);
        results[mode].push({ ...dom, ...state, id: c.id });
      }
    }
    const okOf = r => r.modal === null && r.completed === true
      && r.flags.every(Boolean) && r.unlocked === true;
    ck("S4 两段解锁事件弹窗能渲染、完成按钮可点击并真解锁（角色/标记/进度全写）",
      results.button.length === 2 && results.button.every(okOf)
      && results.button.every(r => r.title.includes("来访") && r.x === 1
        && r.speaker.length && r.button === 1)
      && results.button[0].speaker === "达尔格力斯"
      && results.button[1].speaker === "米尔尤拉", results.button);
    ck("S5 点 X 关闭同样真解锁，与完成按钮结果一致",
      results.close.length === 2 && results.close.every(okOf)
      && results.close.every((r, i) => r.title === results.button[i].title
        && r.completed === results.button[i].completed
        && r.flags.join() === results.button[i].flags.join()
        && r.unlocked === results.button[i].unlocked), results.close);
    ck("S6 X 与完成按钮均清弹窗并写出对应 unlockEvents 完成项",
      [...results.button, ...results.close].every(r => r.modal === null && r.completed)
      && results.close[0].flags[1] === true, results.close);
    const bad = HELP.relevantErrors(errors);
    ck("S7 真实链零 JS 错误", bad.length === 0, bad);
  } catch (e) {
    console.log("FATAL " + String(e.stack || e).slice(0, 900));
    fail += 1;
  } finally { await br.close(); }
  console.log(`\n677 新角色与解锁事件点击/X 实机  ${pass} 通过 / ${fail} 失败`);
  if (fail) process.exit(1);
})();
