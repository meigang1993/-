// 【影眼组幻梦师帕琦琦】实机矩阵：真实浏览器加载 publish，跑装配 / 素材 / UI /
// 三技能 / 两张牌 / 两饰品 / AI / 讨伐与管家手册 / 全程零 JS 错误。
// 复用 run-live-suite 的 boot 范式；不依赖 dev 服务，file:// 打开 publish/index.html。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const URL = "file://" + path.join(ROOT, "publish/index.html");
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

// ---------- node 侧：素材逐字节校验（BGM 未压缩 / 立绘 lossless WebP 像素无损） ----------
const sha = f => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const artFile = path.join(ROOT, "publish/assets/tenri-enemies/pakiki.34df257b.webp");
const bgmFile = path.join(ROOT, "publish/assets/new-bgm/pakiki.fc9e11ec.ogg");
check("00 立绘 lossless WebP / BGM 与 401 清单 SHA256 一致，BGM 未压缩未转码",
  fs.existsSync(artFile) && fs.existsSync(bgmFile)
  && sha(artFile) === "34df257b446dd3af214249f9c45332da1b116449e77f6135ddfcc7a6f7be2f9e"
  && sha(bgmFile) === "fc9e11ecfb87bc6836301b7ca94dae516bc586762d31aeec217756e7cc7b1b6f"
  && fs.statSync(bgmFile).size === 2460325,
  `webp=${fs.existsSync(artFile) ? fs.statSync(artFile).size : "-"} ogg=${fs.existsSync(bgmFile) ? fs.statSync(bgmFile).size : "-"}`);

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await page.context().setOffline(true);
  await page.addInitScript(() => {
    try {
      Object.defineProperty(navigator, "onLine", { get: () => false, configurable: true });
    } catch (e) { /* navigator 不可重定义时忽略 */ }
  });
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.GameBundles && !!window.GameData,
    null, { timeout: 30000 });
  await page.evaluate(() => Promise.all([
    window.GameBundles.load("battle"),
    window.GameBundles.load("hall"),
    window.GameBundles.load("dungeon"),
  ]));
  await page.waitForFunction(() => !!window.TenriPakikiSkills
    && !!window.BountyRewards && !!window.GameUIBattlePickers
    && !!window.DungeonEnemyGroups, null, { timeout: 30000 });
  await page.waitForTimeout(300);

  // ---------- 01-08 装配 / 注册 ----------
  const boot = await page.evaluate(() => {
    const W = window;
    const pool = W.GameData?.enemies?.tenri_institute || [];
    const p = pool.find(e => e.id === "tenri_pakiki");
    const out = {
      poolLen: pool.length,
      elites: pool.filter(e => e.type === "elite").map(e => e.id),
      bosses: pool.filter(e => e.type === "boss").map(e => e.id),
      p: p && { hp: p.hp, attack: p.attack, magic: p.magic, speed: p.speed,
        bloodlust: p.bloodlust, handLimit: p.handLimit, drawPerTurn: p.drawPerTurn,
        initialDraw: p.initialDraw, art: p.art, bgm: p.bgm, ai: p.ai,
        skills: p.skills.map(s => [s.name, s.icon]) },
      cards: (W.GameData?.eliteCards || []).filter(c => ["淫杀", "零头小利"].includes(c.name)),
      unlocks: [...new Set(W.GameData?.eliteUnlocks?.tenri_pakiki || [])],
      codex: (W.GameDataCards?.cardCodex || []).filter(c => ["淫杀", "零头小利"].includes(c.name)),
      relics: W.RelicSystem?.enemyRelics?.("tenri_pakiki") || [],
      hunt: !!W.BountyRewards?.hasHuntDrop?.("tenri_pakiki"),
      manualElites: W.ButlerManualProgress?.enemiesOf?.("tenri_institute", "elite")?.map(e => e.id) || [],
      artUrls: ["淫杀", "零头小利"].map(n => W.CardArt?.url?.({ name: n, type: "slash" })),
      pleasure: W.BattleDamageAttributes?.resolve?.({ name: "淫杀", damageTypes: ["pleasure"] }, "淫杀", null),
      pleasureName: W.BattleDamageAttributes?.names?.pleasure,
      lines: W.BattleLineData?.skillLines?.tenri_pakiki || {},
      globals: ["TenriPakikiCore", "TenriPakikiCards", "TenriPakikiCombat",
        "TenriPakikiSkills", "GameDataTenriPakikiContent"].every(k => !!W[k]),
      version: (document.querySelector("meta[name=game-build]")?.content
        || [...document.querySelectorAll("script")].map(s => s.src).join(" ")) + "",
    };
    return out;
  });
  // 338 起研究所补入领主【夏娃重刃】，池从 6 只扩为 7 只（4 普通 + 2 精英 + 1 领主）。
  // 347 补入第二位领主【被合体的食尸鬼少女们】，池由 7 只扩为 8 只。
  check("01 研究所 8 只怪（4 普通 + 2 精英 + 2 领主），帕琦琦为第 2 个精英",
    boot.poolLen === 8 && JSON.stringify(boot.elites) === JSON.stringify(["tenri_jamin", "tenri_pakiki"])
    && JSON.stringify(boot.bosses) === JSON.stringify(["tenri_eva", "tenri_merged_ghouls"]),
    `pool=${boot.poolLen} elites=${boot.elites} bosses=${boot.bosses}`);
  check("02 普通级基础值 540/36/44/50、淫气2、手牌3、摸牌加成3/2（实摸5/6）",
    boot.p && boot.p.hp === 540 && boot.p.attack === 36 && boot.p.magic === 44
    && boot.p.speed === 50 && boot.p.bloodlust === 2 && boot.p.handLimit === 3
    && boot.p.drawPerTurn === 3 && boot.p.initialDraw === 2 && boot.p.ai === "tenri_pakiki",
    JSON.stringify(boot.p));
  check("03 立绘 lossless WebP / 专属 BGM 路径正确",
    boot.p?.art?.includes("pakiki.34df257b.webp") && boot.p?.bgm?.includes("pakiki.fc9e11ec.ogg"));
  check("04 三技能与图标顺序（⚔️快乐梦境 / 🔵贪食之梦 / ⭐梦穴突袭）",
    JSON.stringify(boot.p?.skills) === JSON.stringify([
      ["快乐梦境", "⚔️"], ["贪食之梦", "🔵"], ["梦穴突袭", "⭐"]]),
    JSON.stringify(boot.p?.skills));
  check("05 两张掉落牌展开 8 个花色实例，进 codex / eliteUnlocks",
    boot.cards.length === 8 && boot.codex.length === 2
    && boot.unlocks.includes("淫杀") && boot.unlocks.includes("零头小利"),
    `cards=${boot.cards.length} codex=${boot.codex.length} unlocks=${boot.unlocks}`);
  check("06 两件饰品注册 + 讨伐任务 hasHuntDrop + 管家手册 elite 列表自动纳入",
    boot.relics.length === 2 && boot.relics.includes("淫技技师手套")
    && boot.relics.includes("快乐玩具") && boot.hunt
    && boot.manualElites.includes("tenri_pakiki"),
    `relics=${boot.relics} hunt=${boot.hunt} manual=${boot.manualElites}`);
  check("07 两张专属卡图 URL 已登记、5 个全局模块已装配",
    boot.artUrls.every(u => typeof u === "string" && u.includes("card-art-") && u.endsWith(".webp"))
    && boot.globals, JSON.stringify(boot.artUrls));
  check("08 快乐属性注册（pleasure=快乐）+ 7 条台词表 + 版本 >=312",
    JSON.stringify(boot.pleasure) === JSON.stringify(["pleasure"]) && boot.pleasureName === "快乐"
    && Object.keys(boot.lines).length === 7
    && ["怎么不是杰明哥哥", "来吧，喵喵快乐服务开始", "我在梦境里是无敌的",
      "喵喵的穴穴服务舒服吗", "居然反抗！喵喵的穴穴你能忍耐多久",
      "可以通过梦吸食你的身体能量", "不要休息嘛，继续享受喵喵的穴穴服务"]
      .every(t => JSON.stringify(boot.lines).includes(t))
    && (await page.evaluate(() => {
      const s0 = (window.GameData?.gameBuild || "") + document.documentElement.outerHTML;
       // 版本戳已进 4xx（437），旧正则只吃 3xx 会恒空；按任意三位构建号比较 >=312。
       const v = [...s0.matchAll(/20260915-(\d{3})/g)].map(m => Number(m[1]));
       return v.length > 0 && v.every(x => x >= 312);
    })),
    `pleasure=${boot.pleasure} lines=${Object.keys(boot.lines).length}`);

  // ---------- 09-11 真实 DOM：卡图 / 徽章 / 爱心飘字 / 两个弹窗 ----------
  const dom = await page.evaluate(async () => {
    const W = window;
    // 卡图真实加载
    const imgs = ["淫杀", "零头小利"].map(n => W.CardArt.url({ name: n, type: "slash" }));
    const loaded = await Promise.all(imgs.map(u => new Promise(res => {
      const im = new Image();
      im.onload = () => res({ u, w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => res({ u, w: 0, h: 0 });
      im.src = u;
    })));
    // 真实 CSS：粉色爱心伪元素
    const probe = document.createElement("div");
    probe.className = "float-num damage damage-type-pleasure";
    probe.style.position = "fixed"; probe.style.left = "-9999px";
    document.body.appendChild(probe);
    const before = getComputedStyle(probe, "::before").content;
    const color = getComputedStyle(probe).color;
    probe.remove();
    // 三枚徽章真实 DOM
    const U = { esc: s => String(s ?? "") };
    const badges = ["梦", "食能", "敏感"].map(s => {
      const html = W.GameUIBattleUnitStatus(U).statusIcons(
        { statuses: [s], pakikiSensitive: 2, hand: [] });
      const box = document.createElement("div"); box.innerHTML = html;
      document.body.appendChild(box);
      const el = box.querySelector(".status-icon");
      const r = { s, cls: el?.className || "", text: el?.textContent || "",
        title: el?.getAttribute("title") || "" };
      box.remove(); return r;
    });
    // 两个专用弹窗真实 DOM
    const battle = { locked: true,
      pakikiProfitPicker: { unitUid: "u1", cards: [
        { name: "杀", suit: "♠", type: "slash", text: "造成攻击力伤害" },
        { name: "闪", suit: "♥", type: "response", text: "抵消杀" },
        { name: "桃", suit: "♣", type: "consume", text: "恢复生命" }] },
      pakikiGluttonyPicker: { unitUid: "u1", targets: [
        { uid: "e1", name: "敌方A", hand: 3 }, { uid: "e2", name: "敌方B", hand: 1 }] } };
    const P = W.GameUIBattlePickers(U);
    const profit = document.createElement("div");
    profit.innerHTML = P.pakikiProfitPicker(battle); document.body.appendChild(profit);
    const gluttony = document.createElement("div");
    gluttony.innerHTML = P.pakikiGluttonyPicker(battle); document.body.appendChild(gluttony);
    const r = { loaded, before, color, badges,
      profitBtns: profit.querySelectorAll("[data-pakiki-profit]").length,
      profitTitle: profit.querySelector("h2")?.textContent || "",
      gluttonyBtns: gluttony.querySelectorAll("[data-pakiki-gluttony]").length,
      gluttonySkip: gluttony.querySelectorAll("[data-pakiki-gluttony-skip]").length,
      cssLinks: [...document.querySelectorAll("link[rel=stylesheet]")]
        .map(l => l.getAttribute("href")).filter(h => /battle-damage-fx|battle-units/.test(h)) };
    profit.remove(); gluttony.remove();
    return r;
  });
  check("09 两张 384×384 卡图真实加载成功（去水印后的新文件）",
    dom.loaded.length === 2 && dom.loaded.every(x => x.w === 384 && x.h === 384),
    JSON.stringify(dom.loaded));
  check("10 快乐属性粉色爱心飘字：CSS 已加载，::before 为 ♥、颜色为粉色",
    dom.cssLinks.length === 2 && dom.before.includes("♥")
    && /rgb\(255,\s*135,\s*200\)|#ff87c8/i.test(dom.color),
    `links=${dom.cssLinks} before=${dom.before} color=${dom.color}`);
  check("11 梦/食能/敏感三枚徽章：专属 class + 双字文本 + 完整悬停说明",
    dom.badges[0].cls.includes("dream-mark") && dom.badges[0].text === "梦"
    && dom.badges[1].cls.includes("food-mark") && dom.badges[1].text === "食"
    && dom.badges[2].cls.includes("sensitive-mark") && dom.badges[2].text === "敏2"
    && dom.badges.every(b => b.title.length > 15), JSON.stringify(dom.badges));
  check("12 两个专用弹窗真实渲染：零头小利 3 选 1 / 贪食之梦 2 目标 + 跳过",
    dom.profitBtns === 3 && dom.profitTitle === "零头小利"
    && dom.gluttonyBtns === 2 && dom.gluttonySkip === 1,
    `profit=${dom.profitBtns} gluttony=${dom.gluttonyBtns} skip=${dom.gluttonySkip}`);

  // ---------- 13-22 核心链路（真实模块调用） ----------
  const chain = await page.evaluate(() => {
    const W = window, S = W.TenriPakikiSkills, out = {};
    W.BattleLog = { add: (s, t) => { (s.log ||= []).push(t); } };
    W.BattleLines = { skill: () => {} };
    const mk = (uid, side, extra) => Object.assign({ uid, side, name: uid, ref: uid,
      hp: 300, maxHp: 300, block: 0, intent: 1, charge: 0,
      stats: { attack: 40, magic: 30, bloodlust: 1, speed: 30, maxHp: 300,
        handLimit: 5, drawPerTurn: 2, initialDraw: 1 },
      skills: [], hand: [], deck: [], discard: [], consumed: [], statuses: [],
      battleRelics: [] }, extra || {});
    const p = mk("p", "enemy", { ref: "tenri_pakiki", id: "tenri_pakiki", ai: "tenri_pakiki",
      name: "帕琦琦", hp: 600, maxHp: 600,
      stats: { attack: 42, magic: 52, bloodlust: 2, speed: 56, maxHp: 600,
        handLimit: 3, drawPerTurn: 3, initialDraw: 2 } });
    const a1 = mk("a1", "ally", { name: "玩家1" }), a2 = mk("a2", "ally", { name: "玩家2" });
    const st = { log: [], battle: { missionId: "tenri_institute", allies: [a1, a2], enemies: [p],
      turn: 1, phase: 4, activeUid: "p", locked: false, animQueue: [],
      prepareUnitUid: null, prepareStep: 0 } };
    const b = st.battle;
    const hits = [];
    // 335：实体【淫杀】走统一伤害链，夹具两条路径都捕获并返回 hpLoss。
    const dmg = {
      damage: (s, t, amount, src, actor, delay, card) => {
        hits.push({ target: t.uid, amount, actor: actor?.uid ?? null, card });
        return { hpLoss: amount };
      },
      directDamage: (s, t, amount, src, actor, delay, card) => {
        hits.push({ target: t.uid, amount, actor: actor?.uid ?? null, card });
        return { hpLoss: amount };
      },
    };

    // 13 战斗开始
    S.battleStart(st);
    out.start = { food: !!p.pakikiFood, status: p.statuses.includes("食能"),
      introOnce: !st.log.some(l => l.includes("怎么不是杰明哥哥")) };

    // 14 快乐梦境
    p.hand = [
      { name: "杀", suit: "♠", type: "slash" }, { name: "闪", suit: "♥", type: "response" },
      { name: "桃", suit: "♣", type: "consume" }, { name: "蓄力", suit: "♦", type: "tactic" },
      { name: "杀", suit: "♠", type: "slash" },
    ];
    S.useSkillCard(st, p, p, { name: "快乐梦境", _skill: true, pakikiHappyDream: true });
    out.dream = { foes: [a1, a2].map(u => !!u.pakikiDream),
      statuses: [a1, a2].map(u => u.statuses.includes("梦")),
      handLeft: p.hand.length, usedTurn: p.usedHappyDreamTurn };
    // 限一次：第二次不重复弃牌
    S.useSkillCard(st, p, p, { name: "快乐梦境", _skill: true, pakikiHappyDream: true });
    out.dreamOnce = p.hand.length === out.dream.handLeft;

    // 15 梦判定红 / 黑
    a1.deck = [{ name: "红判", suit: "♥" }]; a2.deck = [{ name: "黑判", suit: "♠" }];
    S.prepare(st, a1, dmg); S.prepare(st, a2, dmg);
    out.judge = { hits: hits.map(h => ({ target: h.target, amount: h.amount, actor: h.actor })),
      a1Skip: !!a1.skipPlayPhase, a1Dream: !!a1.pakikiDream, a2Dream: !!a2.pakikiDream };

    // 16 梦无效化：对帕琦琦 true / 对别人 false / 技能牌 false
    a1.hand = [{ name: "杀", suit: "♠", type: "slash" }];
    out.intercept = { self: S.interceptCard(st, a1, p, a1.hand[0]),
      other: S.interceptCard(st, a1, a2, { name: "杀", type: "slash" }),
      skill: S.interceptCard(st, a1, p, { name: "技能", type: "skill", _skill: true }),
      virtual: S.interceptCard(st, a1, p, { name: "虚拟杀", type: "slash", virtual: true }) };

    // 17 淫杀 + 敏感翻倍 + 计时
    hits.length = 0;
    S.useSkillCard(st, p, a2, { name: "淫杀", type: "slash", pleasureKill: true },
      dmg);
    const first = hits.map(h => h.amount);
    hits.length = 0;
    S.useSkillCard(st, p, a2, { name: "淫杀", type: "slash", pleasureKill: true },
      dmg);
    out.pleasure = { first, second: hits.map(h => h.amount), sensitive: a2.pakikiSensitive,
      status: a2.statuses.includes("敏感") };
    S.prepare(st, a2, dmg); S.prepare(st, a2, dmg);
    out.sensitiveExpire = { left: a2.pakikiSensitive || 0, status: a2.statuses.includes("敏感") };

    // 18 零头小利：玩家 picker / AI 自行结算
    a1.deck = [{ name: "杀", suit: "♠", type: "slash" }, { name: "闪", suit: "♥", type: "response" },
      { name: "桃", suit: "♣", type: "consume" }];
    a1.hand = []; a1.discard = [];
    S.useSkillCard(st, a1, a1, { name: "零头小利", type: "tactic", smallProfit: true });
    const picker = b.pakikiProfitPicker;
    const resolved = S.resolvePakikiProfit(st, 0);
    out.profitPlayer = { shown: picker?.cards.length, resolved,
      hand: a1.hand.length, discard: a1.discard.length, locked: b.locked };
    p.deck = [{ name: "杀", suit: "♠", type: "slash" }, { name: "闪", suit: "♥", type: "response" },
      { name: "桃", suit: "♣", type: "consume" }];
    const ph = p.hand.length, pd = p.discard.length;
    S.useSkillCard(st, p, p, { name: "零头小利", type: "tactic", smallProfit: true });
    out.profitAI = { handGain: p.hand.length - ph, discardGain: p.discard.length - pd,
      pickerCreated: !!b.pakikiProfitPicker };

    // 19 手套 / 快乐玩具
    const g = mk("g", "ally", { hand: [
      { name: "红杀", suit: "♥", type: "slash" }, { name: "黑杀", suit: "♠", type: "slash" }] });
    b.allies.push(g);
    const uses = [];
    S.useSkillCard(st, g, a2, { name: "淫技技师手套", type: "tactic", pakikiGlove: true, _skill: true },
      { useCard: (s, u, t, c) => uses.push({ name: c.name, noIntent: !!c.noIntentCost,
        converted: !!c._entityConversion }) });
    out.glove = { uses, handLeft: g.hand.length, usedTurn: g.usedPakikiGloveTurn };
    const origHas = W.RelicSystem.hasEquipped;
    W.RelicSystem.hasEquipped = (s, u, n) => n === "快乐玩具" && u.uid === "g";
    const tactic = { name: "魔力提炼", type: "tactic", text: "摸2张", drawCards: 2 };
    g.hand.push(tactic);
    S.beforeCardPlayed(st, g, tactic);
    const conv = { name: tactic.name, type: tactic.type, pleasure: !!tactic.pleasureKill,
      noIntent: !!tactic.noIntentCost, orig: !!tactic._pakikiOriginal };
    S.revertCard(st, g, g, tactic);
    out.happyToy = { conv, revert: { name: tactic.name, type: tactic.type,
      pleasure: !!tactic.pleasureKill, orig: !!tactic._pakikiOriginal } };
    W.RelicSystem.hasEquipped = origHas;

    // 20 食能：转移 / 收集 / 免淫气
    a1.hand = [{ name: "杀1", suit: "♠" }, { name: "闪", suit: "♥" }];
    S.transferFood(st, p, "a1");
    const transfer = { a1: !!a1.pakikiFood, p: !!p.pakikiFood, status: a1.statuses.includes("食能") };
    const pHand = p.hand.length;
    S.endTurn(st, a1);
    out.food = { transfer, pGain: p.hand.length - pHand, a1Hand: a1.hand.length,
      back: !!p.pakikiFood, cleared: !a1.pakikiFood };
    const kill = { name: "杀", type: "slash" };
    a1.pakikiFood = true; S.beforeCardPlayed(st, a1, kill);
    out.foodNoIntent = !!kill.noIntentCost;

    // 21 梦穴突袭：造成伤害才无效化；未造成伤害照常结算
    const c1 = { name: "愈魔瓶", type: "consume" }; a1.hand.push(c1);
    // 复现真实链路：useVirtualKill → useCard → handleSkillCard → usePleasureKill，
    // 虚拟【淫杀】按原义结算（魔力值快乐伤害 + 敏感 2 回合）。
    let virtualSeen = null;
    W.BattleSystem.useVirtualKill = (s, pakiki, actor, v) => {
      virtualSeen = { name: v?.name, pleasureKill: !!v?.pleasureKill,
        virtual: !!v?.virtual, damageTypes: v?.damageTypes };
      if (v?.pleasureKill) {
        actor.hp -= 52; actor.pakikiSensitive = 2;
        a1.statuses ||= []; if (!a1.statuses.includes("敏感")) a1.statuses.push("敏感");
      }
    };
    const raid1 = S.interceptConsume(st, a1, a1, c1,
      { useVirtualKill: W.BattleSystem.useVirtualKill });
    const c2 = { name: "物资补给", type: "consume" }; a1.hand.push(c2);
    W.BattleSystem.useVirtualKill = () => {};
    const raid2 = S.interceptConsume(st, a1, a1, c2,
      { useVirtualKill: W.BattleSystem.useVirtualKill });
    // 真实结算段：带 pleasureKill 的虚拟【淫杀】进 useSkillCard 后必须走
    // usePleasureKill（魔力值快乐伤害 + 敏感），而不是普通虚拟杀的攻击力伤害。
    // 用干净探针，避免 a1 已被前面的敏感标记翻倍影响基础值断言。
    const probe = mk("probe", "ally", { name: "探针" });
    b.allies.push(probe);
    const hitsBefore = hits.length;
    const realVirtual = { name: "淫杀", type: "slash", virtual: true,
      pleasureKill: true, scale: "magic", damageTypes: ["pleasure"], magicDamage: true };
    // 336：虚拟【淫杀】也走统一伤害链，夹具必须传 damage（不止 directDamage）。
    S.useSkillCard(st, p, probe, realVirtual, dmg);
    const realResolve = { amounts: hits.slice(hitsBefore).map(h => h.amount),
      sensitive: probe.pakikiSensitive || 0 };
    out.raid = { virtual: virtualSeen, realResolve,
      hit: { ret: raid1, voided: !!c1._pakikiVoided,
        consumed: a1.consumed.includes(c1), handHas: a1.hand.includes(c1),
        sensitive: a1.pakikiSensitive || 0 },
      miss: { ret: raid2, voided: !!c2._pakikiVoided,
        consumed: a1.consumed.includes(c2), handHas: a1.hand.includes(c2) } };

    // 22 AI：快乐梦境优先 + 零头小利评分
    p.hand = [
      { name: "杀", suit: "♠", type: "slash" }, { name: "闪", suit: "♥", type: "response" },
      { name: "桃", suit: "♣", type: "consume" }, { name: "蓄力", suit: "♦", type: "tactic" },
    ];
    p.usedHappyDreamTurn = null;
    const move = S.aiMove(st, p, [p], [a1, a2], p.hand, () => true, { slashTarget: () => a1 });
    const profitCard = { name: "零头小利", type: "tactic", smallProfit: true, targetless: true };
    const tctx = { stat: (u, k) => u.stats?.[k] || 0,
      visible: u => (u.hand || []).filter(c => !c._pendingDraw).length,
      handLimit: u => u.stats?.handLimit || 5, alive: us => us.filter(u => u.hp > 0),
      hpPct: () => 1, healTarget: () => null, lowHandAllies: () => [], withHand: () => null,
      hasDodge: () => false, keyCount: () => 0, keepValue: () => 0, slashScore: () => 0,
      slashTarget: () => a1, magicBulletTarget: () => null, borrowPartner: () => null,
      otherAlly: () => null, comboPartner: () => null, targetByPolicy: () => a1,
      topBy: (l, f) => l.slice().sort((x, y) => f(y) - f(x))[0], singleKill: () => null,
      hasBasicKill: () => false, hasMagicKill: () => false };
    const pm = W.BattleAITactics.tacticMove(tctx, p, [p], [a1, a2], [profitCard], () => null, 70);
    out.ai = { dream: !!move?.card?.pakikiHappyDream, profit: pm?.card?.name === "零头小利" };

    // 23 怪物池二选一
    const combos = new Set();
    for (let i = 0; i < 40; i++) {
      const run = { missionId: "tenri_institute", difficultyId: "normal" };
      const list = W.DungeonEnemyGroups.enemiesFor(run, "elite", W.state);
      combos.add((list || []).map(e => e.id).join("+"));
    }
    out.pool = [...combos];
    return out;
  });
  check("13 战斗开始自动获得“食能”，登场台词只由 BattleLineIntro 播一次",
    chain.start.food && chain.start.status && chain.start.introOnce, JSON.stringify(chain.start));
  check("14 快乐梦境弃 4 种花色 → 全体敌方挂“梦”，且出牌阶段限一次",
    chain.dream.foes.every(Boolean) && chain.dream.statuses.every(Boolean)
    && chain.dream.handLeft === 1 && chain.dream.usedTurn === 1 && chain.dreamOnce,
    JSON.stringify(chain.dream) + ` once=${chain.dreamOnce}`);
  check("15 326 梦判定：红 = 帕琦琦魔力 52 快乐伤害（不再跳过出牌）；黑 = 攻击 40 反噬 + 清标记",
    chain.judge.hits.length === 2 && chain.judge.hits[0].target === "a1"
    && chain.judge.hits[0].amount === 52 && chain.judge.hits[0].actor === "p"
    && chain.judge.hits[1].target === "p" && chain.judge.hits[1].amount === 40
    && !chain.judge.a1Skip && chain.judge.a1Dream && !chain.judge.a2Dream,
    JSON.stringify(chain.judge));
  check("16 “梦”标记无效化：对帕琦琦的实体/虚拟牌 true，对他人与技能牌 false",
    chain.intercept.self && chain.intercept.virtual && !chain.intercept.other
    && !chain.intercept.skill, JSON.stringify(chain.intercept));
  check("17 【淫杀】魔力 52 快乐伤害 → 敏感后翻倍 104；敏感 2 回合后自动清除",
    JSON.stringify(chain.pleasure.first) === JSON.stringify([52])
    && JSON.stringify(chain.pleasure.second) === JSON.stringify([104])
    && chain.pleasure.sensitive === 2 && chain.pleasure.status
    && chain.sensitiveExpire.left === 0 && !chain.sensitiveExpire.status,
    JSON.stringify(chain.pleasure) + " " + JSON.stringify(chain.sensitiveExpire));
  check("18 【零头小利】玩家弹窗 3 选 1；AI 自行结算不丢牌（半成品真 BUG 已修）",
    chain.profitPlayer.shown === 3 && chain.profitPlayer.resolved
    && chain.profitPlayer.hand === 1 && chain.profitPlayer.discard === 2
    && !chain.profitPlayer.locked && chain.profitAI.handGain === 1
    && chain.profitAI.discardGain === 2 && !chain.profitAI.pickerCreated,
    JSON.stringify(chain.profitPlayer) + " " + JSON.stringify(chain.profitAI));
  check("19 【淫技技师手套】红牌当淫杀不消耗淫气；【快乐玩具】转换后离手还原不污染牌库",
    chain.glove.uses.length === 1 && chain.glove.uses[0].name === "淫杀"
    && chain.glove.uses[0].noIntent && chain.glove.uses[0].converted
    && chain.glove.handLeft === 1 && chain.glove.usedTurn === 1
    && chain.happyToy.conv.name === "淫杀" && chain.happyToy.conv.type === "slash"
    && chain.happyToy.conv.pleasure && chain.happyToy.conv.noIntent && chain.happyToy.conv.orig
    && chain.happyToy.revert.name === "魔力提炼" && chain.happyToy.revert.type === "tactic"
    && !chain.happyToy.revert.pleasure && !chain.happyToy.revert.orig,
    JSON.stringify(chain.glove) + " " + JSON.stringify(chain.happyToy));
  check("20 【贪食之梦】转移→该角色结束阶段收走全部手牌→食能回到帕琦琦；持有者用杀免淫气",
    chain.food.transfer.a1 && !chain.food.transfer.p && chain.food.transfer.status
    && chain.food.pGain === 2 && chain.food.a1Hand === 0 && chain.food.back
    && chain.food.cleared && chain.foodNoIntent, JSON.stringify(chain.food));
  check("21 【梦穴突袭】使用虚拟【淫杀】并复用淫杀结算；造成伤害才无效化并直接消耗，未造成伤害原牌照常结算（前置拦截）",
    chain.raid.virtual?.name === "淫杀" && chain.raid.virtual?.pleasureKill
    && chain.raid.virtual?.virtual
    && JSON.stringify(chain.raid.virtual?.damageTypes) === JSON.stringify(["pleasure"])
    && JSON.stringify(chain.raid.realResolve?.amounts) === JSON.stringify([52])
    && chain.raid.realResolve?.sensitive === 2
    && chain.raid.hit.ret === true && chain.raid.hit.voided && chain.raid.hit.consumed
    && !chain.raid.hit.handHas && chain.raid.hit.sensitive === 2
    && chain.raid.miss.ret === null && !chain.raid.miss.voided
    && !chain.raid.miss.consumed && chain.raid.miss.handHas,
    JSON.stringify(chain.raid));
  check("22 AI：4 花色优先快乐梦境；零头小利评分跨过 70 门槛被选中",
    chain.ai.dream && chain.ai.profit, JSON.stringify(chain.ai));
  check("23 精英节点二选一：杰明单挑 / 防爆队+帕琦琦+突击队，40 次抽样两种都出现",
    chain.pool.length === 2
    && chain.pool.includes("tenri_jamin")
    && chain.pool.includes("tenri_guard+tenri_pakiki+tenri_assault"),
    JSON.stringify(chain.pool));

  check("24 全程零 JS 错误", errors.length === 0, errors.slice(0, 2).join(" | "));
  await browser.close();
  const failed = results.filter(r => !r.ok);
  console.log(`影眼组幻梦师帕琦琦 · 实机矩阵  通过 ${results.length - failed.length} / ${results.length}`);
  failed.forEach(r => console.log(`  ❌ ${r.name}${r.detail ? " — " + r.detail : ""}`));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("LIVE_FAIL", e); process.exit(1); });
