// 638 · 弃牌/拆牌类发动飞行演出 × 人鱼悲歌全体实体牌攻击断续 · 真实 publish 浏览器实机
// 用户「弃牌类和拆牌类卡牌，技能，饰品等没有飞牌动画。检查人鱼悲歌受到全体实体牌
// 攻击有没有断续 BUG」。A 段真实战斗 DOM + drain + MutationObserver 量测 .flying-card /
// .skill-icon-flight；B 段干净装配 + 真实 BattleSystem.useCard 四花色判定链。
// A/B 两段夹具分别落在 .638-eval-a-body.js / .638-eval-b-body.js（同目录，随本工具一同交付）。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || "/data/workspace/.pw-browsers";
const path = require("path"), fs = require("fs");
const { chromium } = require(require.resolve("playwright", { paths: [__dirname, "/data/workspace/repo"] }));
const HELP = require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));
const ROOT = path.resolve(__dirname, "..");
const EVAL_A = eval("(" + fs.readFileSync(path.join(ROOT, "tools/.638-eval-a-body.js"), "utf8") + ")");
const EVAL_B = eval("(" + fs.readFileSync(path.join(ROOT, "tools/.638-eval-b-body.js"), "utf8") + ")");
const R = [];
const ck = (n, ok, d) => { R.push([n, !!ok]); console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 1400) : ""}`); };

(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const pageA = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const pageB = await br.newPage({ viewport: { width: 1600, height: 1000 } });
  const errorsA = HELP.collectErrors(pageA), errorsB = HELP.collectErrors(pageB);
  try {
    await pageA.goto("file://" + path.join(ROOT, "publish/index.html"));
    await pageA.locator("#view").waitFor({ state: "visible" });
    await pageA.locator("[data-start-game]").click();
    await HELP.dismissOpeningStory(pageA);
    await pageA.locator(".villa-hall").waitFor({ state: "visible" });
    await HELP.startRegressionBattle(pageA);
    const outA = await pageA.evaluate(EVAL_A);
    await pageB.goto("file://" + path.join(ROOT, "publish/index.html"),
      { waitUntil: "domcontentloaded" });
    await pageB.waitForFunction(() => !!window.GameBundles && !!window.GameData,
      null, { timeout: 30000 });
    await pageB.evaluate(() => Promise.all([
      window.GameBundles.load("battle"), window.GameBundles.load("hall"),
      window.GameBundles.load("dungeon"),
    ]));
    await pageB.waitForFunction(() => !!window.BattleSetup && !!window.BattleSystem
      && !!window.BattleCards && !!window.DemonCastleKasimSkills
      && !!window.BattleStatusCardStorage, null, { timeout: 30000 });
    const outB = await pageB.evaluate(EVAL_B);
    const B = outB.B || {};

    ck("A0 真实战斗 DOM 齐备（public-zone / unit-art / battle-screen）",
      outA.info.publicZone && outA.info.unitArt && outA.info.battleScreen, outA.info);
    const by = n => outA.rows.find(r => r.name === n);
    ck("A1 卡牌·拆解弃手牌与拆状态牌：实体牌飞 discard-card-fly、状态牌飞 consume-card-fly",
      by("卡牌·拆解(弃手牌)").discardFly && by("卡牌·拆解(拆状态牌)").consumeFly,
      [by("卡牌·拆解(弃手牌)"), by("卡牌·拆解(拆状态牌)")].map(r => ({ n: r.name, seen: r.seen, err: r.err })));
    ck("A2 拆牌类·状态牌消耗也有飞牌（consume-card-fly）",
      by("拆牌类·状态牌消耗").consumeFly && by("拆牌类·状态牌消耗").flying > 0,
      by("拆牌类·状态牌消耗"));
    ck("A3 技能·水牢术 / 暗影奇袭 / 飞叶快刀 逐类都有弃牌飞牌与图标飞行",
      ["技能·水牢术", "技能·暗影奇袭", "技能·飞叶快刀"]
        .every(n => by(n).discardFly && by(n).flying > 0 && by(n).icons > 0),
      ["技能·水牢术", "技能·暗影奇袭", "技能·飞叶快刀"]
        .map(n => ({ n, flying: by(n).flying, seen: by(n).seen, err: by(n).err })));
    const elegy = by("技能·人鱼悲歌♣");
    ck("A3b 技能·人鱼悲歌♣：判定 / 发动线 / 弃牌飞牌事件三者齐备（DOM 由 B2 真实 AOE 链复验）",
      elegy.ret === true && ["judgement", "targetLine", "discardBatch"]
        .every(t => elegy.events.includes(t)) && !elegy.err,
      { ret: elegy.ret, events: elegy.events, err: elegy.err });
    ck("A4 饰品·整理箱 / 魔后刺剑 都有弃牌飞牌",
      by("饰品·整理箱").discardFly && by("饰品·魔后刺剑").discardFly,
      [by("饰品·整理箱"), by("饰品·魔后刺剑")].map(r => ({ n: r.name, seen: r.seen, err: r.err })));
    const honor = by("技能·荣誉祝福(无目标弃牌类·cast 修复)");
    ck("A5 638 修复：无目标弃牌类主动技不再被 cast 豁免误挡，指向线 + 技能图标飞行 + 弃牌飞牌三者齐备",
      honor.events.includes("targetLine") && honor.icons > 0 && honor.discardFly,
      { events: honor.events, seen: honor.seen, err: honor.err });
    ck("A6 477 口径不回归：真正挂在实体牌主牌链里的锁定技台词仍豁免（不补第二条线）",
      outA.exempt.ret === false && outA.exempt.lines === 0, outA.exempt);
    const domRows = outA.rows.filter(r => r.name !== "技能·人鱼悲歌♣");
    ck("A7 9 类 DOM 量测场景全程零内层异常、零静默无飞牌",
      domRows.every(r => !r.err && r.flying > 0),
      domRows.filter(r => r.err || !r.flying).map(r => ({ n: r.name, err: r.err })));

    ck("B1 ♥ 全体实体牌：3 名受击全掉血、人鱼悲歌判定 3 次、3 条发动战报、无 locked",
      !B.heart?.err && B.heart.judges === 3 && B.heart.elegyLogs === 3 && !B.heart.locked
      && B.heart.hps[1] === 870 && B.heart.hps[2] === 870
      && B.heart.logs.some(t => t.includes("恢复30点生命值")), B.heart);
    ck("B2 ♣ 全体实体牌：3 次判定逐次弃来源 2 张（10→4）、3 目标全掉血、无断续",
      !B.club?.err && B.club.judges === 3 && B.club.elegyLogs === 3
      && B.club.sourceHand === 4 && B.club.hps.every(hp => hp === 870) && !B.club.locked, B.club);
    ck("B3 ♠ 反打把来源打死：剩余 2 个目标判定与伤害全部续跑（452 连击断续口径）",
      !B.spade?.err && B.spade.judges === 3 && B.spade.elegyLogs === 3
      && B.spade.sourceHp === 0 && B.spade.hps.every(hp => hp === 870)
      && B.spade.logs.some(t => t.includes("伤害来源玩家已阵亡")), B.spade);
    ck("B4 ♦ 全体实体牌：3 次判定各摸 2 张（共 6 张）、无 locked、三目标全掉血",
      !B.diamond?.err && B.diamond.judges === 3 && B.diamond.kasimHand === 6
      && !B.diamond.locked && B.diamond.hps.every(hp => hp === 870), B.diamond);
    ck("B5 版本戳 20260915-697 / 两页零 JS 错误",
      Number(outA.build.split("-")[1]) >= 697 && errorsA.length === 0 && errorsB.length === 0,
      { build: outA.build, errorsA: errorsA.slice(0, 3), errorsB: errorsB.slice(0, 3) });

    const fails = R.filter(x => !x[1]);
    console.log(`\n638 弃牌/拆牌类飞行演出 × 人鱼悲歌全体断续真实浏览器实机 ${R.length - fails.length} / ${R.length}`);
    if (fails.length) { console.log("RED=" + fails.map(x => x[0].slice(0, 3)).join()); process.exitCode = 1; }
    await br.close();
  } catch (e) { console.error("FATAL", e); await br.close(); process.exit(1); }
})();
