// 「出牌阶段限一次」统一登记表回归测试。
// 目的：全项目只有 skill-once-per-turn.js 里 SkillOncePerTurn 一份登记，
// 新增技能若漏登记（置灰 / 二次使用守卫 / 回合重置三处任一缺一），这里立刻报错。
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const srcDir = path.join(root, "src", "original");
const read = file => fs.readFileSync(path.join(srcDir, file), "utf8");
const allSource = fs.readdirSync(srcDir).filter(f => f.endsWith(".js"))
  .map(read).join("\n");

let pass = 0; const failures = [];
function check(ok, label, detail) {
  if (ok) { pass++; return; }
  failures.push(`${label}${detail ? `  ← ${JSON.stringify(detail)}` : ""}`);
}

// 注册表独占一个文件（原挂 battle-card-playability.js 顶部，已拆出）。
const registrySource = read("skill-once-per-turn.js");
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(registrySource, ctx);
const R = ctx.window.SkillOncePerTurn;

check(!!R && Array.isArray(R.FLAGS), "登记表已导出", { has: !!R });

// ── 一、技能文案 → 卡牌标记：新增「出牌阶段限一次」技能必须在这里补一行 ──
// 值允许为数组（同一技能名对应多个卡牌标记，如敌方与我方共用同名技能）。
const NAME_FLAGS = {
  "热血契约": ["bloodPact"], "次元军火库": ["mannyArmory"], "贪玩老虎机": ["millerSlot"],
  "偶像之吻": ["idolKiss"], "解答迷惑": ["wendyTutor"], "疯狂射击": ["crazyShooting"],
  "苦肉鞭笞": ["bertisWhip"], "取粮": ["bertisTakeFood"], "狂战意志": ["berserkWill"],
  "回春之手": ["elranaHeal"], "贡献计划": ["aceContribution"], "计算下注": ["ailengBet"],
  "充能精华": ["ailengCharge"], "终焉鬼影斩": ["bestaEndSlash"], "窃取": ["catherineSteal"],
  "女王榨取": ["preshiDrain"], "杀欲窥视": ["withererPeek"], "狙击目标": ["artinaSniper", "ruinsSnipe"],
  "荣誉祝福": ["mariaHonorBlessing"], "半魅魔精华": ["kaiichiMilk"],
  "终极刀魔": ["ultimateBlade"],
  "无人机采精": ["droneExtract"], "魔法巡飞弹": ["magicMissile"],
  "索敌雷达": ["radar"], "毒气手雷": ["poisonGrenade"], "歼灭模式": ["bullHammer"],
  "放置地雷": ["ruinsPlaceLandmine"], "坦克炮弹": ["ruinsTankShell"],
  "控神魔眼": ["controlEye"], "猛龙断空斩": ["dragonSlash"], "震感闪光弹": ["flashbang"],
  // 限定技（整场一次）不参与回合重置，单独白名单。
  "疯狂屠戮": ["crazySlaughter"],
  // 308 杰明 / 312 帕琦琦：两个按「回合号」登记的技能。
  "潜能爆发": ["jaminPotential"], "快乐梦境": ["pakikiHappyDream"],
  // 686/687 新技能：出牌阶段限一次，登记表与技能文案同源。
  "触手陷阱": ["emilTentacleTrap"], "异次元搬运": ["dargalisCarry"],
};

const skillNames = new Set();
fs.readdirSync(srcDir).filter(f => f.startsWith("data-") && f.endsWith(".js")).forEach(file => {
  const re = /\{\s*name:\s*"([^"]+)"[^}]*?text:\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(read(file)))) if (m[2].includes("出牌阶段限一次")) skillNames.add(m[1]);
});
check(skillNames.size >= 28, "已扫描到出牌阶段限一次技能", { count: skillNames.size });
for (const name of [...skillNames].sort()) {
  check(Array.isArray(NAME_FLAGS[name]), `技能文案已登记：${name}`, { name });
}

// ── 二、每个登记的标记都能在登记表里解析到字段 ──
const flagFields = new Map(R.FLAGS);
const specialFlags = new Set(R.SPECIAL.map(entry => entry[0]));
for (const [name, flags] of Object.entries(NAME_FLAGS)) {
  for (const flag of flags) {
    const field = flagFields.get(flag);
    check(!!field || specialFlags.has(flag), `标记已入登记表：${name}/${flag}`, { flag });
  }
}

// ── 三、字段必须有回合重置点，否则用过一次就永久置灰、AI 也永远不再使用 ──
const turnReset = read("battle-turn-state.js");
const limitedOnce = new Set(["crazySlaughter"]); // 限定技：整场一次，不重置才是对的
for (const [flag, field] of R.FLAGS) {
  if (limitedOnce.has(flag)) continue;
  const resetInTurnState = new RegExp(`\\b${field}\\s*=\\s*false`).test(turnReset);
  const resetElsewhere = new RegExp(`\\b${field}\\s*=\\s*false`).test(allSource);
  const deletedElsewhere = new RegExp(`delete\\s+\\w+\\.${field}\\b`).test(allSource);
  check(resetInTurnState || resetElsewhere || deletedElsewhere,
    `已使用标记有回合重置点：${flag}`, { field });
}

// ── 四、行为：用过置灰、未用不置灰（含敌方技能卡落到我方手上的情况）──
for (const [flag, field] of R.FLAGS) {
  const card = { _skill: true, name: "t", [flag]: true };
  check(R.blocked({ [field]: true, hand: [] }, card, {}), `用过即拦截：${flag}`, { field });
  check(!R.blocked({ [field]: false, hand: [] }, card, {}), `未用不拦截：${flag}`, { field });
  check(!R.blocked({ hand: [] }, card, {}), `字段缺失不误拦截：${flag}`, { field });
}
// 敌方技能卡落到我方角色手上时同样置灰（未来复制技能类角色的前提）
check(R.blocked({ side: "ally", usedDragonSlash: true, hand: [] },
  { _skill: true, dragonSlash: true }, {}), "敌方技能卡对我也置灰：猛龙断空斩");
check(R.blocked({ side: "ally", hammerUsed: true, hand: [] },
  { _skill: true, bullHammer: true }, {}), "敌方技能卡对我也置灰：恐怖巨锤");
check(R.blocked({ side: "ally", radarUsed: true, hand: [] },
  { _skill: true, radar: true }, {}), "敌方技能卡对我也置灰：索敌雷达");
check(R.blocked({ side: "ally", grenadeUsed: true, hand: [] },
  { _skill: true, poisonGrenade: true }, {}), "敌方技能卡对我也置灰：毒气手雷");
// 非技能卡不带这些标记时不得误伤
check(!R.blocked({ usedExtract: true, hand: [] }, { name: "杀", type: "slash" }, {}),
  "普通杀牌不受登记表影响");

// ── 五、二次使用守卫与置灰必须同源 ──
const ruins = read("ruins-enemy-skills.js");
// 318：守卫必须把 battle 一起传给登记表（按回合号比较的 SPECIAL 依赖它）。
check(/window\.SkillOncePerTurn/.test(ruins)
  && /registry\.blocked\(actor, card, battle\)/.test(ruins),
  "二次使用守卫走同一登记表且传入 battle");
check(/oncePerTurnRegistry\(\)\.blocked/.test(read("battle-card-playability.js")),
  "置灰判据走同一登记表");
// 缺文件时必须抛错，不能静默放行（静默=用过了还能用且无报错）
check(/skill-once-per-turn\.js 必须先于 ruins-enemy-skills\.js 加载/.test(ruins),
  "二次使用守卫：缺登记表时抛错");
// 校验文案随 oncePerTurnRegistry() 一并搬到 battle-playability-registries.js。
check(/skill-once-per-turn\.js 必须先于 battle-card-playability\.js 加载/
  .test(read("battle-playability-registries.js")), "置灰判据：缺登记表时抛错");

// ── 六、AI 决策入口必须尊重「已使用」标记（否则会每回合反复尝试同一技能）──
const aiRespects = [
  ["索敌雷达", /actor\.radarUsed/, "enemy-tactical-skills.js"],
  ["毒气手雷", /actor\.grenadeUsed/, "enemy-tactical-skills.js"],
  ["恐怖巨锤", /actor\.hammerUsed/, "machine-factory-skills.js"],
];
for (const [name, re, file] of aiRespects) {
  check(re.test(read(file)), `AI 决策尊重已使用标记：${name}`, { file });
}

// ── 七、夹具必须同时加载共享模块 ──
// 共享模块（登记表 / 时停表）缺失时直接抛错，而不是静默放行。所以任何在 node 里
// 手工加载消费方的夹具都必须顺带加载共享文件，否则一调用就炸。
// 白名单直接复用构建侧同一份，避免两处漂移。
{
  const { SHARED_SOURCES, ORDER_DEPENDENCIES } = require("./publish-bundle-shared.js");
  const toolFiles = fs.readdirSync(__dirname).filter(f => f.endsWith(".js"));
  const missing = [];
  for (const file of toolFiles) {
    const text = fs.readFileSync(path.join(__dirname, file), "utf8");
    // 只看真的在 node 里 run 源码的夹具；纯静态扫描 / 浏览器实机类不在此列
    // 两种运行写法都认：vm.runInThisContext 与 new Function（后者见 check-card-drop-impl.js）
    const runsSource = text.includes("vm.runInThisContext(") || text.includes("new Function(");
    // 只导出「待加载源码清单」的夹具（如 pursue-kill-fixtures.js 本身不 run 源码，
    // 由其它文件消费这份数组）同样会漏：清单里写了消费方却没写共享文件，一跑就炸。
    // 限定为「导出待加载源码清单」的夹具（pursue-kill-fixtures.js 等），
    // 不扩大到所有 .js——静态审计类文件只是拿文件名做正则，不会真加载。
    if (!runsSource && /-(fixtures|helpers|setup|harness)\.js$/.test(file)) {
      for (const { file: shared, consumers } of [...SHARED_SOURCES, ...ORDER_DEPENDENCIES]) {
        const hits = consumers.filter(name => text.includes(`"${name}"`));
        if (!hits.length) continue;
        if (!text.includes(`"${shared}"`)) {
          missing.push(`${file}（源码清单）← ${shared}（消费方 ${hits.join(",")}）`);
        }
      }
      continue;
    }
    for (const { file: shared, consumers } of [...SHARED_SOURCES, ...ORDER_DEPENDENCIES]) {
      // 只统计「真的会被 run 起来」的引用：写在 read("x.js") 里的只是取源码做正则
      // 静态检查，并不执行，缺共享文件也不会炸（本文件自己就是这种情况）。
      // 判据收紧为「该文件名出现在真正执行源码的那条语句里」：
      // 形如 readSrc("x.js") / UI_FILES 数组里的名字只是取文本做正则静态扫描，
      // 不会执行，缺共享文件也不会炸（check-trigger-player-choice.js 即属此类）。
      const runStatements = text.split(";").filter(st => /runInThisContext\(|new Function\(/.test(st));
      const runtimeHits = consumers.filter(name => runStatements.some(st => st.includes(name)));
      const hits = runtimeHits;
      if (!hits.length) continue;
      if (!text.includes(shared)) {
        missing.push(`${file} ← ${shared}（消费方 ${hits.join(",")}）`);
      }
    }
  }
  check(missing.length === 0, "加载消费方的夹具均已加载共享模块", { missing });
}

// ── 八、实测：缺登记表时必须抛错而非静默放行 ──
// 只验源码文本还不够——要真的在没有登记表的作用域里跑一次，确认是 throw 而不是
// 返回 false（静默返回 false 会让技能用过了还能用，是最危险的一种失败形态）。
{
  // 只装 playability、不装登记表，再真的调用一次 canPlay。
  const sandbox = { console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  // 先装配登记表层（但不装 skill-once-per-turn.js），才能走到
  // oncePerTurnRegistry() 内部那条「缺登记表」显式抛错。
  vm.runInContext(read("battle-playability-registries.js"), sandbox);
  // 317 把 blockedByHand / 378 把费用卡选牌判据各自拆到独立模块，装配夹具
  // 必须同序一并加载，否则先撞上「未装配」抛错，测不到真正要验的「缺登记表」抛错。
  vm.runInContext(read("battle-card-playability-hand.js"), sandbox);
  vm.runInContext(read("battle-card-playability-cost.js"), sandbox);
  vm.runInContext(read("battle-card-playability.js"), sandbox);
  const actor = { side: "ally", hp: 100, ref: "nanali", hand: [{ name: "杀" }] };
  const battle = { allies: [actor], enemies: [], phase: 1 };
  let thrown = "";
  try {
    sandbox.BattleCardPlayability({ isKillCard: () => false })
      .canPlay(actor, { _skill: true, extract: true, type: "tactic" }, battle);
  } catch (err) {
    thrown = String((err && err.message) || err);
  }
  check(/skill-once-per-turn\.js 必须先于/.test(thrown),
    "缺登记表时置灰判据抛错（非静默放行）", { thrown });
}

// ── 九、共享装配：登记表打进每个含消费方的 bundle，且包内排在其消费方之前 ──
// 登记表原本只在 battle-rules，而 ruins-enemy-skills.js 在 battle-skills——跨包依赖。
// 抛错式取值意味着一旦取不到全局，任何一次 isSkillBlocked 调用都会炸。
// 因此登记表改为共享文件：同时打进两个包，每个包内自给自足，不再依赖跨包顺序。
{
  const manifest = JSON.parse(fs.readFileSync(
    path.join(__dirname, "publish-bundles.json"), "utf8"));
  const shared = require("./publish-bundle-shared.js");
  const registry = "skill-once-per-turn.js";

  check(shared.sharedFileNames.includes(registry),
    "登记表在共享白名单内", { got: shared.sharedFileNames });

  // 每个含有消费方的 bundle 都必须自带登记表（否则跨包依赖复活）
  const groupsWith = file => Object.keys(manifest)
    .filter(name => Array.isArray(manifest[name]) && manifest[name].includes(file));
  // 按文件名取登记表自己的消费方，不能写死 SHARED_SOURCES[0]：
  // hp-value.js 后来插入到数组头部，索引 0 已变成 hp-value，硬编码会把
  // battle-float-numbers.js 这类 hp 消费方误判成登记表消费方，产生假红。
  const registryEntry = shared.SHARED_SOURCES.find(entry => entry.file === registry);
  for (const consumer of registryEntry.consumers) {
    for (const group of groupsWith(consumer)) {
      check(groupsWith(registry).includes(group),
        `登记表已打进 ${group}（消费方 ${consumer} 所在包）`,
        { group, consumer, registryIn: groupsWith(registry) });
    }
  }
  check(groupsWith(registry).length >= 2,
    "登记表同时存在于多个 bundle", { groups: groupsWith(registry) });

  // 共享只在「幂等 + 包内先于消费方」时才安全
  const source = read(registry);
  check(/window\.SkillOncePerTurn\s*=/.test(source),
    "登记表为零依赖纯声明式赋值（重复执行幂等）", { sample: source.slice(0, 80) });
  const sharedOrderFailures = shared.sharedOrderFailures(manifest);
  check(sharedOrderFailures.length === 0,
    "共享文件在各 bundle 内均先于其消费方", sharedOrderFailures);

  // 顺序只在串行加载下才作数；并行加载会让先到的先执行
  const scriptLoader = read("runtime-script-loader.js");
  check(/script\.async = false/.test(scriptLoader) && /\.reduce\(/.test(scriptLoader),
    "bundle 分段为串行加载（顺序可被依赖）");
}

// ── 十、时停模块：与登记表同口径，缺文件抛错 + 打进每个含消费方的 bundle ──
// 时停表原本只在 battle-skills，而 battle-rules 的置灰判据（技能失效）要读它，
// 属于与登记表完全同型的跨包依赖，因此一并纳入共享白名单与抛错口径。
{
  const skills = read("mieryula-skills.js");
  const play = read("battle-card-playability.js");
  const stop = read("mieryula-time-stop.js");
  const manifest = JSON.parse(fs.readFileSync(
    path.join(__dirname, "publish-bundles.json"), "utf8"));
  const shared = require("./publish-bundle-shared.js");

  check(/window\.MieryulaTimeStop\s*=/.test(stop),
    "时停表为零依赖纯声明式赋值（重复执行幂等）", { sample: stop.slice(0, 80) });

  // 两个消费方都不得再写可选链静默放行
  check(!/MieryulaTimeStop\?\./.test(skills),
    "技能模块：时停表取值不得用可选链静默放行");
  check(!/MieryulaTimeStop\?\./.test(play),
    "置灰判据：时停表取值不得用可选链静默放行");
  check(/未装配/.test(skills) && /未装配/.test(play),
    "两个消费方均带「未装配」抛错文案");

  const file = "mieryula-time-stop.js";
  check(shared.sharedFileNames.includes(file),
    "时停表在共享白名单内", { got: shared.sharedFileNames });
  const groupsWith = f => Object.keys(manifest)
    .filter(name => Array.isArray(manifest[name]) && manifest[name].includes(f));
  const entry = shared.SHARED_SOURCES.find(e => e.file === file);
  for (const consumer of (entry?.consumers || [])) {
    for (const group of groupsWith(consumer)) {
      check(groupsWith(file).includes(group),
        `时停表已打进 ${group}（消费方 ${consumer} 所在包）`,
        { group, consumer, in: groupsWith(file) });
    }
  }
  check(groupsWith(file).length >= 2, "时停表同时存在于多个 bundle",
    { groups: groupsWith(file) });

  // 实测：真的在没有时停表的作用域里跑一次，确认是 throw 而不是静默放行
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(skills, sandbox);
  let thrown = "";
  try {
    // 必须走到 TS() 的分支：onTurnStart 只在存在拥有者、且拥有者已阵亡时才调 TS().clear，
    // 所以这里要把 ownerUid 设上，否则函数会提前返回、根本不碰时停表（假绿）。
    sandbox.window.MieryulaSkills.onTurnStart(
      { battle: { enemies: [], allies: [], mieryulaTimeStopOwner: 1 } },
      { ref: "mieryula" });
  } catch (err) { thrown = String((err && err.message) || err); }
  check(/时停模块未装配/.test(thrown), "缺时停表时技能模块抛错（非静默放行）", { thrown });
}

if (failures.length) {
  console.log(`FAIL ${pass} passed, ${failures.length} failed`);
  failures.forEach(line => console.log(`  ✗ ${line}`));
  process.exit(1);
}
console.log(`PASS ${pass}/${pass}`);
