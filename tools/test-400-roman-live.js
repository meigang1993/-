// 400【罗曼】publish 实机：真实 file:// 页面 + 真实 DOM 点击 + 模块联动。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { dismissOpeningStory, collectErrors, startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (name, ok, extra = "") => {
  if (ok) { pass += 1; console.log(`✅ ${name}${extra ? " — " + extra : ""}`); }
  else { fail += 1; console.log(`❌ ${name}${extra ? " — " + extra : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });

    const A = await page.evaluate(`(() => {
      const W = window, D = W.GameDataRoman;
      const c = (W.GameData?.characters || []).find(x => x.id === "roman");
      const skins = (W.GameSkinData?.skins || []).filter(s => s.charId === "roman");
      // 691 公告重写后不再钉死 400 旧条目，只核「公告装配 + 有正式条目」。
      const notice = Array.isArray(W.UpdateNoticeRecent)
        && W.UpdateNoticeRecent.some(x => (x.items || []).length > 0);
      return {
        hasData: !!D, hasChar: !!c, cost: c?.unlockCost, flag: c?.unlockFlag,
        stats: c?.stats, skillNames: (c?.skills || []).map(s => s.name),
        skinIds: skins.map(s => s.id), notice,
        meta: document.querySelector('meta[name="game-build"]')?.content,
        badge: document.querySelector(".build-badge")?.textContent?.trim(),
        arts: D ? Object.values(D.ARTS) : [],
        hasSkills: !!W.RomanSkills, hasUnlock: !!W.RomanUnlockEvents,
      };
    })()`);
    check("A1 版本戳 423 与 startup 角色数据落地",
      (() => { const fs = require("fs"); const idx = fs.readFileSync(
    require("path").join(ROOT, "publish", "index.html"), "utf8");
    const m = (idx.match(/20260915-\d+/) || [])[0];
    return !!m && A.meta === m && A.badge === "v" + m.replace("20260915-", "26.0915."); })()
  && A.hasData);
    check("A2 角色池 / 兑换价 / 三技能 / 属性",
      A.hasChar && A.cost === 120 && A.flag === "romanNurseryUnlocked"
      && JSON.stringify(A.skillNames) === JSON.stringify(["血之狂暴", "饮欲而战", "准备杀戮"])
      && A.stats.attack === 7 && A.stats.maxHp === 75
      && A.stats.drawPerTurn === 1 && A.stats.initialDraw === 1);
    check("A3 皮肤两条（默认 + 特殊立绘）与公告装配（691 重写后口径）",
      A.skinIds.includes("roman_default") && A.skinIds.includes("roman_level_10_special")
      && A.notice);
    const artOk = await page.evaluate(arts => Promise.all(arts.map(a => new Promise(res => {
      const img = new Image();
      img.onload = () => res(img.naturalWidth > 0);
      img.onerror = () => res(false);
      img.src = a;
    }))), A.arts);
    check("A4 4 张立绘在 publish 里全部可加载",
      A.arts.length === 4 && artOk.every(Boolean), JSON.stringify(artOk));

    // ── B 真实战斗 DOM：402 血之狂暴单档发动 + 未满血置灰 + 真实点击 ──
    await startRegressionBattle(page);
    await page.evaluate(`(() => {
      const st = window.state, b = st.battle, a = b.allies[0];
      a.ref = "roman"; a.name = "罗曼"; a.hp = 75; a.maxHp = 75;
      a.stats = Object.assign({}, a.stats, { bloodlust: 1, handLimit: 4 });
      a.skills = window.GameDataRoman.characters[0].skills.map(s => ({ ...s }));
      a.hand = [{ name: "杀", type: "slash", suit: "♠" },
        { name: "闪", type: "tactic", suit: "♥" },
        { name: "淫杀", type: "slash", suit: "♣" }];
      a.intent = 0; a.intentMaxBonus = 0; delete a.romanAwakened;
      b.activeUid = a.uid; b.phase = 4; b.roundNo = 1;
      b.locked = true; b.romanRagePicker = { uid: a.uid, roundNo: 1 };
      st.equippedSkins = {};
      window.render();
    })()`);
    check("B1 提示条渲染单档发动 + 不发动",
      await page.locator("[data-roman-rage]").count() === 1
      && await page.locator("[data-roman-rage-skip]").count() === 1);
    check("B2 hp=75 满血时发动按钮可选",
      await page.locator("[data-roman-rage][disabled]").count() === 0);
    check("B2b battle-locked 时底部提示条已放行（hand-sharing）",
      /hand-sharing/.test(await page.locator(".battle-screen").getAttribute("class") || ""));
    await page.evaluate(`(() => {
      window.state.battle.allies[0].hp = 1; window.render();
    })()`);
    check("B3 hp=1（未满血）时发动按钮置灰",
      await page.locator("[data-roman-rage][disabled]").count() === 1);
    await page.evaluate(`(() => {
      const a = window.state.battle.allies[0];
      a.hp = 75; a.intent = 0; a.intentMaxBonus = 0; window.render();
    })()`);
    await page.locator('[data-roman-rage="0"]').click();
    await page.waitForTimeout(350);
    const B = await page.evaluate(`(() => {
      const st = window.state, b = st.battle, a = b.allies[0];
      return { hp: a.hp, bonus: a.intentMaxBonus, intent: a.intent,
        picker: b.romanRagePicker || null, locked: b.locked,
        log: (st.log || []).slice(0, 12).join(" | ") };
    })()`);
    check("B4 真实点击发动：扣 38 血 / 弃非杀 / 上限+2 / 淫气 3/3 / 解锁",
      B.hp === 37 && B.bonus === 2 && B.intent === 3
      && B.picker === null && B.locked === false && /血之狂暴/.test(B.log),
      JSON.stringify(B).slice(0, 180));

    // ── C 模块联动（独立最小战斗态，不污染真实 state） ──
    check("A1b 进入战斗后技能模块与解锁事件模块已装配",
      await page.evaluate(`!!window.RomanSkills && !!window.RomanUnlockEvents`));
    const C = await page.evaluate(`(() => {
      const W = window, D = W.GameDataRoman, R = W.RomanSkills;
      // 真实 BattleLines.skill 写字幕而不写 state.lines，临时录制调用名。
      const BL = W.BattleLines, origSkill = BL?.skill, called = [];
      if (BL && origSkill) BL.skill = (s, u, n) => { called.push(String(n)); return origSkill(s, u, n); };
      const mk = o => Object.assign({ uid: "a0", ref: "roman", name: "罗曼", side: "ally",
        hp: 75, maxHp: 75, stats: { bloodlust: 1, handLimit: 4 }, hand: [],
        skills: D.characters[0].skills.map(s => ({ ...s })) }, o);
      const st = u => ({ battle: { roundNo: 1, locked: false,
        allies: [u], enemies: [{ uid: "e0", side: "enemy", hp: 50 }] },
        lines: [], log: [], equippedSkins: {} });
      const u = mk({ hand: [{ name: "杀" }] }), s = st(u);
      const card = { name: "杀（普攻）", type: "slash" };
      R.markBloodDrink(s, u, { uid: "e0" }, card);
      const drink = card._romanBloodDrink === true
        && R.modifySlashDamage(s, u, null, 10, card) === 20
        && R.suppressesResponse(s, u, null, card) === true;
      const virt = { type: "slash", virtual: true };
      R.markBloodDrink(s, u, null, virt);
      const noVirtual = !virt._romanBloodDrink;
      const u2 = mk(), s2 = st(u2);
      R.afterDamage(s2, u2, { side: "enemy", hp: 0 }, card, 10);
      const awakenBase = u2.romanAwakened && u2.art === D.ARTS.awakened
        && u2.skills.some(x => x.name === "战斗之勇")
        && u2.skills.some(x => x.name === "嗜血杀戮")
        && called.includes("准备杀戮");
      const u3 = mk(), s3 = st(u3);
      s3.equippedSkins.roman = "roman_level_10_special";
      R.awaken(s3, u3, true);
      const awakenSkin = u3.art === D.ARTS.awakenedSpecial
        && called.includes("准备杀戮·普雷希");
      const u4 = mk(), s4 = { ...st(u4),
        battle: { roundNo: 1, locked: false, allies: [u4,
          { uid: "a1", ref: "preshi", hp: 100 }], enemies: [] } };
      R.battleStart(s4);
      const preshiStart = u4.romanAwakened === true;
      const templateClean = D.characters[0].skills.length === 3;
      if (BL && origSkill) BL.skill = origSkill;
      return { drink, noVirtual, awakenBase, awakenSkin, preshiStart, templateClean };
    })()`);
    check("C1 饮欲而战：标记 / 翻倍 / 不可响应 / 虚拟杀不标记",
      C.drink && C.noVirtual);
    check("C2 准备杀戮：击杀觉醒 / 特殊立绘 / 普雷希开局 / 模板不污染",
      C.awakenBase && C.awakenSkin && C.preshiStart && C.templateClean);
    const C2X = await page.evaluate(`(() => {
      const W = window, D = W.GameDataRoman, R = W.RomanSkills;
      const mk = o => Object.assign({ uid: "a0", ref: "roman", name: "罗曼", side: "ally",
        hp: 50, maxHp: 75, stats: { bloodlust: 1, handLimit: 4 }, hand: [],
        skills: D.characters[0].skills.map(s => ({ ...s })) }, o);
      const state = u => ({ battle: { roundNo: 1, locked: false, allies: [u],
        enemies: [{ uid: "e0", side: "enemy", hp: 50 }] },
        lines: [], log: [], equippedSkins: {} });
      const deps = { draw: () => [], pushFloat: () => {} };
      const u = mk(), s = state(u);
      R.awaken(s, u, false);
      W.AngelicaLukaSkills.afterDamage(s, u, { side: "enemy", hp: 1 },
        { type: "slash" }, 10, deps);
      const romanHeal = u.hp === 60 && (s.log || []).some(t => t.includes("嗜血杀戮"));
      const luka = mk({ ref: "luka", name: "露卡", skills: [{ name: "嗜血杀戮" }] });
      const s2 = state(luka);
      W.AngelicaLukaSkills.afterDamage(s2, luka, { side: "enemy", hp: 1 },
        { type: "slash" }, 10, deps);
      const lukaStill = luka.hp === 60 && (s2.log || []).some(t => t.includes("嗜血杀戮"));
      const card = { type: "slash", _romanBloodDrink: true };
      const cleaned = !W.CardUtils.clean(card, {})._romanBloodDrink;
      W.BattleCardCleanup.clearPlayFlags(card);
      const cleanupOk = !card._romanBloodDrink;
      return { romanHeal, lukaStill, cleaned, cleanupOk };
    })()`);
    check("C3 嗜血杀戮效果复用（罗曼觉醒后真回血）且露卡原有行为不回归",
      C2X.romanHeal && C2X.lukaStill, JSON.stringify(C2X));
    check("C4 饮欲而战牌标记被 clean / clearPlayFlags 清除（重洗无残留）",
      C2X.cleaned && C2X.cleanupOk, JSON.stringify(C2X));

    // ── D 解锁事件 / 羁绊任务 / 管家手册 ──
    const D = await page.evaluate(`(() => {
      const W = window;
      const st = { view: "hall", hallModal: null, flags: {},
        defeatedElites: ["tenri_eva"],
        chars: [{ id: "roman", name: "罗曼", locked: true },
          { id: "preshi", name: "普雷希", locked: false },
          { id: "lokar", name: "罗卡尔", locked: false }] };
      const E = W.RomanUnlockEvents;
      const triggered = E.triggerPending(st);
      const allLines = (E.LINES || []).map(row => row.join(" ")).join(" | ");
      const dialogue = (E.LINES || []).length === 10
        && ["10000个魅魔中只有1个男魅魔出生",
          "你把你母亲弄怀孕了还好意思说", "我这就去准备"]
          .every(t => allLines.includes(t));
      const html = E.romanUnlock(st) || "";
      const firstPage = html.includes("纯血王子罗曼")
        && html.includes("罗卡尔，我有了身孕") && html.includes("1 / 10");
      // 最后一页才渲染 note 与「开放罗曼兑换」按钮：AdvDialogue 用 window.state.adv 分页。
      const savedAdv = W.state.adv;
      W.state.adv = { key: "romanNurseryUnlock", index: 9, total: 10 };
      const lastHtml = E.romanUnlock(st) || "";
      W.state.adv = savedAdv;
      const lastPage = lastHtml.includes("120精华宝珠")
        && lastHtml.includes("data-roman-nursery-unlock-complete");
      const onlyRoman = { ...W.state, chars: [{ id: "roman", name: "罗曼", locked: false }],
        bounties: [], flags: { ...W.state.flags }, defeatedElites: [] };
      const gen = W.BountyTaskGenerator({ prepareTask: t => t });
      const chance = W.GameRandom.chance;
      W.GameRandom.chance = () => false; // 尽量强制先走 bondTask
      let task = null;
      for (let i = 0; i < 30 && !task; i++) {
        const t = gen.generate(onlyRoman, { hunt: new Set(), bond: new Set() });
        if (t && t.type === "bond") task = t;
      }
      W.GameRandom.chance = chance;
      const heroes = W.ButlerManualProgress?.heroList?.(st) || [];
      return { triggered, modal: st.hallModal, dialogue, firstPage, lastPage,
        bond: !!task && task.type === "bond" && task.charId === "roman",
        butler: heroes.some(h => h.name === "罗曼" || h.id === "roman"),
        heroCount: heroes.length };
    })()`);
    check("D1 首次击败夏娃重刃回大厅触发解锁事件 + 10 行分页对话 + 开放兑换按钮",
      D.triggered && D.modal === "romanNurseryUnlock" && D.dialogue
      && D.firstPage && D.lastPage);
    check("D2 羁绊任务池与管家手册角色名录自动纳入罗曼",
      D.bond && D.butler, JSON.stringify(D));

    check("A9 全程零 JS 错误", errors.length === 0, errors.slice(0, 2));
  } finally { await browser.close(); }
  console.log(`400 罗曼 · publish 实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
