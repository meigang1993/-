process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
const { dismissOpeningStory, collectErrors } = require(path.join(ROOT, "tests", "helpers", "preview-game.js"));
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

    const R = await page.evaluate(`(() => {
      const W = window, st = W.state;
      const clone = o => JSON.parse(JSON.stringify(o));
      const roman = id => (st.chars || []).find(c => c && c.id === id);
      const P = W.ButlerManualProgress, B = W.ButlerManual;
      const list = P.heroList(st);
      const r = list.find(h => h.id === "roman");
      const tplCount = (W.GameData?.characters || []).length;
      const storedCount = (st.chars || []).length;

      // 管家手册：hero 页签渲染（locked 灰剪影 / 解锁立绘）
      const heroHtmlLocked = B.render(Object.assign({}, st, { butlerTab: "hero" })) || "";
      const unlockedState = Object.assign({}, st, {
        chars: st.chars.map(c => c && c.id === "roman" ? Object.assign({}, c, { locked: false }) : c),
        butlerTab: "hero",
      });
      const listUnlocked = P.heroList(unlockedState);
      const rU = listUnlocked.find(h => h.id === "roman");
      const heroHtmlUnlocked = B.render(unlockedState) || "";
      const overallLocked = P.overall(st).heroes.total;
      const overallUnlocked = P.overall(unlockedState).heroes.total;

      // 羁绊任务：locked 池排除 / unlocked 池纳入
      const gen = W.BountyTaskGenerator({ prepareTask: t => t });
      const sampleOrig = W.GameRandom.sample;
      const pickRoman = (pool, state) => pool.find(x => x && (x.id === "roman" || x.charId === "roman")) || pool[0];
      W.GameRandom.sample = pickRoman;
      const chanceOrig = W.GameRandom.chance;
      W.GameRandom.chance = () => false; // 强制先走 bondTask
      const usedEmpty = () => ({ hunt: new Set(), bond: new Set() });
      let lockedBond = null, unlockedBond = null;
      try {
        for (let i = 0; i < 10 && !lockedBond; i++) {
          const t = gen.generate(clone(st), usedEmpty());
          if (t && t.type === "bond") lockedBond = t;
        }
        for (let i = 0; i < 10 && !unlockedBond; i++) {
          const t = gen.generate(clone(unlockedState), usedEmpty());
          if (t && t.type === "bond") unlockedBond = t;
        }
      } finally {
        W.GameRandom.sample = sampleOrig;
        W.GameRandom.chance = chanceOrig;
      }

      // 已接羁绊任务经过 cleanTask / repairDuplicateTasks 后仍保留
      const accepted = Object.assign({}, unlockedBond || {}, {
        accepted: true, reward: { type: "essence", essence: 3 },
        bonusGold: 500,
      });
      const withTask = clone(unlockedState);
      withTask.bounties = [accepted];
      const title = W.BountyRender.title(accepted);
      const renderHtml = W.BountySystem.render(withTask) || "";
      W.BountyTasks.ensure(withTask);
      const survived = (withTask.bounties || []).some(t => t && t.type === "bond" && t.charId === "roman");

      // 羁绊达成：run.party / activeParty 含罗曼
      const runState = clone(withTask);
      const task = (runState.bounties || []).find(t => t && t.type === "bond" && t.charId === "roman");
      if (task) task.accepted = true;
      runState.pendingBountyRewards = [];
      W.BountySystem.completeDungeon(runState, {
        complete: true, missionId: task ? task.missionId : "tenri_institute",
        focusId: "check-roman", party: ["roman"], activeParty: ["roman"],
      });
      const completed = (runState.pendingBountyRewards || [])
        .some(item => String(item?.taskTitle || "").includes("罗曼"));

      // 罗曼被击倒 -> 羁绊任务标记失败
      const fallenState = clone(withTask);
      const fallenTask = (fallenState.bounties || []).find(t => t && t.type === "bond" && t.charId === "roman");
      if (fallenTask) fallenTask.accepted = true;
      fallenState.explore = { missionId: fallenTask ? fallenTask.missionId : "tenri_institute" };
      W.BountySystem.markFallen(fallenState, ["roman"]);
      const failedOnFall = (fallenState.bounties || [])
        .some(t => t && t.type === "bond" && t.charId === "roman" && t.failed === true);

      // 编队 UI：解锁后罗曼可参战
      const rosterHtml = W.VillaTeamUI.teamRoster(unlockedState) || "";
      // 图鉴：固定谱系 + 母亲字段都要真正渲染出来（不只静态源码断言）。
      const codexHtml = W.SuccubusCodex?.render?.(Object.assign({}, unlockedState, { view: "nursery" })) || "";
      const codexRoman = /id="codex-roman"/.test(codexHtml)
        && codexHtml.includes("母亲：普雷希") && codexHtml.includes("罗曼");

      return {
        tplCount, storedCount, storedRoman: !!roman("roman"),
        storedLocked: roman("roman") ? roman("roman").locked : null,
        storedCost: roman("roman") ? roman("roman").unlockCost : null,
        storedFlag: roman("roman") ? roman("roman").unlockFlag : null,
        heroCount: list.length, heroRoman: !!r,
        heroRomanUnlockedFlag: r ? r.unlocked : null,
        heroRomanFace: r ? r.face : null,
        heroRomanArt: r ? r.art : null,
        heroRomanLevel: r ? r.level : null,
        heroRomanMaxed: r ? r.maxed : null,
        heroHtmlLockedHasName: heroHtmlLocked.includes("罗曼"),
        heroHtmlLockedClass: /butler-hero[^"]*locked/.test(heroHtmlLocked),
        heroHtmlLockedFace: heroHtmlLocked.includes(">罗</span>"),
        heroUnlockedFlag: rU ? rU.unlocked : null,
        heroHtmlUnlockedImg: heroHtmlUnlocked.includes("roman.30d1548a.webp"),
        overallLocked, overallUnlocked,
        lockedBondIsRoman: lockedBond ? lockedBond.charId === "roman" : null,
        unlockedBondIsRoman: unlockedBond ? unlockedBond.charId === "roman" : null,
        unlockedBondName: unlockedBond ? unlockedBond.charName : null,
        isUnlockedBond: unlockedBond ? gen.isUnlockedBond(unlockedState, unlockedBond) : null,
        title, renderHasRoman: renderHtml.includes("罗曼"),
        renderHasBondTitle: renderHtml.includes("羁绊 罗曼"),
        survived, completed, failedOnFall,
        rosterHasRoman: rosterHtml.includes("罗曼"),
        codexRoman,
      };
    })()`);

    console.log(JSON.stringify(R, null, 2));
    check("A1 真实存档 chars 含罗曼（locked / 120 宝珠 / 解锁标记）",
      R.storedRoman && R.storedLocked === true && R.storedCost === 120
      && R.storedFlag === "romanNurseryUnlocked");
    check("A2 角色模板数 == 存档角色数（全量模板映射，458 后含伊万迪）",
      R.tplCount === R.storedCount && R.tplCount === 38,
      `模板 ${R.tplCount} / 存档 ${R.storedCount}（458 后 38）`);
    check("A3 管家手册 heroList 含罗曼 38 条，未解锁灰剪影（face 罗 / 等级 0 / 未满级）",
      R.heroCount === 38 && R.heroRoman && R.heroRomanUnlockedFlag === false
      && R.heroRomanFace === "罗" && R.heroRomanLevel === 0 && R.heroRomanMaxed === false
      && String(R.heroRomanArt).includes("roman.30d1548a.webp"));
    check("A4 管家手册「已满级 X/总数」分母恒定 38，不随解锁进度变化",
      R.overallLocked === 38 && R.overallUnlocked === 38);
    check("A5 管家手册 hero 页签：未解锁显示名字+locked 类+face；解锁后显示基础立绘",
      R.heroHtmlLockedHasName && R.heroHtmlLockedClass && R.heroHtmlLockedFace
      && R.heroUnlockedFlag === true && R.heroHtmlUnlockedImg);
    check("B1 羁绊任务池：未解锁不生成罗曼，解锁后可生成（charName=罗曼）",
      R.lockedBondIsRoman === false && R.unlockedBondIsRoman === true
      && R.unlockedBondName === "罗曼" && R.isUnlockedBond === true);
    check("B2 已接羁绊任务经存档修复链保留（cleanTask / 去重 / isUnlockedBond）",
      R.survived === true);
    check("B3 任务界面：标题「羁绊 罗曼」、文案含罗曼",
      R.title === "羁绊 罗曼" && R.renderHasRoman && R.renderHasBondTitle);
    check("B4 羁绊达成：队伍含罗曼且全程存活 → 自动结算奖励",
      R.completed === true);
    check("B5 罗曼被击倒 → 羁绊任务标记失败（与普通角色同口径）",
      R.failedOnFall === true);
    check("B6 编队界面：解锁后罗曼可参战",
      R.rosterHasRoman === true);
    check("C1 魅魔图鉴渲染罗曼卡片并显示「母亲：普雷希」", R.codexRoman === true);
    check("Z 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally { await browser.close(); }
  console.log(`\n400 复查 · 管家手册/羁绊任务实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
