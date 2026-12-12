// 463 场景 B：血墙 24 种杀牌 × pending 形态弹选择、不点不自动发动、发动/跳过实测。
const HELP = require("/data/workspace/repo/tests/helpers/preview-game.js");
module.exports = async H => {
  const { hall, check, collect } = H;
  const ALL = ["杀（普攻）", "魔杀", "机枪扫杀", "毒杀", "雷杀", "刺杀", "双重打杀",
    "暴走杀", "咬杀", "圣杀", "怒杀", "勒杀", "追杀", "撞杀", "仇杀", "火杀",
    "拼杀", "魔之连杀", "魅杀", "流星杀", "吸魔杀", "淫杀", "拳斗杀", "大乱杀"];
  const SETUP = `function () {
    const W = window, st = W.state, b = st.battle;
    b.locked = false; b.phase = 1; b.animQueue = []; b.activeUid = "a0";
    b.awaitingBloodWallUid = null; b.bloodWallPromptedUid = null; b.bloodWallActivatedUid = null;
    b.selectedCardIndex = null; b.selectedSkillCard = null; b.romanRagePicker = null;
    b.roundOrder = ["a0", "e0"]; b.roundIndex = 0;
    b.pendingVictory = false; b.pendingDefeat = false; b.victoryScreen = false;
    const pile = { deck: [], discard: [], consumed: [] };
    const u = b.allies[0];
    Object.assign(u, { uid: "a0", name: "鬼舞辻无零", ref: "muzan", side: "ally",
      hp: 300, maxHp: 300, block: 0, hand: [], discard: pile.discard,
      consumed: pile.consumed, deck: pile.deck, pileStats: pile, statuses: [],
      battleRelics: [], _muzanDeathCounted: false,
      skills: [{ name: "尸鬼术血刺" }, { name: "尸鬼术血墙" }, { name: "尸鬼进化" }],
      stats: { attack: 20, magic: 30, speed: 10, handLimit: 99 } });
    b.allies.splice(1); b.enemies.splice(1);
    st.battleLog = [];
    W.__wallDiscarded = [];
    if (!W.__wallHooked) {
      const orig = W.BattleCards?.putMany;
      if (orig) { W.BattleCards.putMany = function (bt, un, cards, ...rest) {
        if (Array.isArray(cards) && W.__wallDiscarded)
          W.__wallDiscarded.push(...cards.map(c => c?.name || ""));
        return orig.call(this, bt, un, cards, ...rest); }; W.__wallHooked = true; }
    }
    return { W, st, b, u };
  }`;

  async function scene(browser, handExpr, click) {
    const { page, errors } = await hall(browser);
    await HELP.startRegressionBattle(page);
    const r = await page.evaluate(({ setupSrc, handSrc }) => {
      const { W, st, b, u } = new Function("return (" + setupSrc + ")")()();
      u.hand = new Function("return (" + handSrc + ")")();
      st.view = "battle";
      W.MuzanSkills?.openBloodWall?.(st, u, b);
      W.render?.();
      const pv = W.MuzanSkills?.previewBloodWall?.(u), d = document;
      return { phase: b.phase, awaiting: b.awaitingBloodWallUid,
        preview: { kills: pv?.kills?.length, canActivate: pv?.canActivate, loss: pv?.loss },
        hand: u.hand.map(c => c.name), hp: u.hp, block: b.allies.map(x => x.block || 0),
        useBtn: !!d.querySelector("[data-muzan-wall-use]"),
        useDisabled: !!d.querySelector("[data-muzan-wall-use]")?.disabled,
        skipBtn: !!d.querySelector("[data-muzan-wall-skip]"),
        prompt: d.querySelector(".discard-prompt")?.textContent || "" };
    }, { setupSrc: SETUP, handSrc: handExpr });
    await page.waitForTimeout(300);
    const idle = await page.evaluate(() => {
      const st = window.state, b = st.battle, u = b.allies[0];
      return { hand: u.hand.map(c => c.name), hp: u.hp,
        block: b.allies.map(x => x.block || 0), awaiting: b.awaitingBloodWallUid }; });
    let after = null;
    if (click) {
      await page.locator(click === "use" ? "[data-muzan-wall-use]" : "[data-muzan-wall-skip]").click();
      await page.waitForTimeout(500);
      after = await page.evaluate(() => {
        const st = window.state, b = st.battle, u = b.allies[0];
        return { hand: u.hand.map(c => c.name), hp: u.hp,
          block: b.allies.map(x => x.block || 0), phase: b.phase,
          discarded: [...(window.__wallDiscarded || [])],
          log: (st.battleLog || []).join(" | ") }; });
    }
    await page.close();
    return { ...r, idle, after, errors: errors.slice(0, 2) };
  }

  const K = (n, s = "♠") => `{name:${JSON.stringify(n)},type:"slash",suit:${JSON.stringify(s)}}`;
  // B1：全部 24 种杀牌（普通态）逐张弹选择
  const all = await scene(H.browser, `[${ALL.map(n => K(n)).join(",")}]`, null);
  check("B1 全库 24 种杀牌同时在手：血墙弹选择、预览 24 张、不点绝不自动发动",
    all.preview.kills === 24 && all.preview.canActivate && all.useBtn && !all.useDisabled
    && all.skipBtn && all.prompt.includes("24张")
    && all.idle.hand.length === 24 && all.idle.hp === 300
    && all.idle.block[0] === 0 && all.idle.awaiting === "a0", all);

  // B2：只有 _pendingDraw 杀牌也弹选择（463 修的真 BUG）
  const pending = await scene(H.browser,
    `[{...${K("杀（普攻）")},_pendingDraw:true},{...${K("火杀", "♦")},_pendingDraw:true}]`, null);
  check("B2 463 关键：手牌只有待播动画的杀牌也弹选择（旧版 kills=0 直接跳过）",
    pending.preview.kills === 2 && pending.preview.canActivate
    && pending.useBtn && !pending.useDisabled && pending.skipBtn
    && pending.prompt.includes("2张") && pending.idle.hand.length === 2
    && pending.idle.awaiting === "a0", pending);

  // B3：虚拟 / 转换 / 混合形态都计入
  const mixed = await scene(H.browser,
    `[{...${K("杀（普攻）")},virtual:true},{...${K("刺杀")},convertedFrom:"杀（普攻）",_revertSnapshot:${K("闪", "♥")}},`
      + `{...${K("魔杀", "♥")},_pendingDraw:true},{name:"闪",type:"response",suit:"♦"}]`, null);
  check("B3 虚拟 / 转换 / pending / 非杀混合手牌：3 张杀牌全计入、非杀保留",
    mixed.preview.kills === 3 && mixed.useBtn && mixed.prompt.includes("3张")
    && mixed.idle.hand.length === 4, mixed);

  // B4：点「跳过（不发动）」→ 手牌全保留、零弃牌、不扣血不加甲
  const skip = await scene(H.browser,
    `[${K("杀（普攻）")},{...${K("火杀", "♦")},_pendingDraw:true},{name:"闪",type:"response",suit:"♥"}]`, "skip");
  check("B4 点「跳过（不发动）」：pending 杀牌也完整保留、零弃牌、不扣血不加甲",
    skip.after.hand.length === 3 && skip.after.discarded.length === 0
    && skip.after.hp === 300 && skip.after.block[0] === 0
    && /放弃发动尸鬼术血墙/.test(skip.after.log || ""), skip.after);

  // B5：点「发动」→ 实弃张数 = 预览张数（含 pending），扣 50 血、全体 +50 甲
  const use = await scene(H.browser,
    `[${K("杀（普攻）")},{...${K("火杀", "♦")},_pendingDraw:true},{name:"闪",type:"response",suit:"♥"}]`, "use");
  check("B5 点「发动」：实弃 2 张【杀】（含 pending）、非杀保留、扣 50 血、全体 +50 甲",
    use.after.discarded.length === 2
    && use.after.discarded.every(n => /杀/.test(n))
    && use.after.hand.includes("闪") && use.after.hp === 250
    && use.after.block[0] === 50
    && /发动尸鬼术血墙，弃置2张【杀】/.test(use.after.log || ""), use.after);

  // B6：无杀牌仍不弹、不自动发动
  const none = await scene(H.browser, `[{name:"闪",type:"response",suit:"♥"}]`, null);
  check("B6 无【杀】牌对照：不弹选择、不自动发动",
    none.preview.kills === 0 && !none.useBtn && !none.skipBtn
    && none.idle.hand.length === 1 && none.idle.hp === 300, none);

  [all, pending, mixed, skip, use, none].forEach(x => collect(x.errors));
};
