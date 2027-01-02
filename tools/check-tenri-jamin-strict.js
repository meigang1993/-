// 【魔王军枪炮师杰明】308 版新增精英 · 独立严格检查
// 覆盖：数据表/技能文案/台词/特殊对话/勾玉蓄力图标/两饰品(含背景)/两掉落牌/
//       BGM 原样接入不压缩/立绘/AI/装配挂点/bundle 顺序/公告/记忆/QA/讨伐与手册。
// 真实 vm 加载产品模块跑关键链路（46 项 / 11 组），REVERT=<组> 13 组精准打红。
// 308 实机三项红确认为真 BUG 后补 B8/B9/B10 三条防回归护栏。
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = process.env.REVERT || "";
const raw = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const src = n => fs.readFileSync(path.join(DIR, n), "utf8");
const EXPECT = {
  data: ["A"], skill: ["B"], line: ["C"], icon: ["D"], relic: ["E"],
  card: ["F"], bgm: ["G"], wire: ["H"], ai: ["I"], doc: ["J"], runtime: ["K"],
  // 308 实机三项红的回归护栏（都是真 BUG，不是夹具问题）
  ray: ["B"], rocket: ["B"], merit: ["B"],
  // 310 严格复查五组 REVERT（各自只打红 L 组对应断言）
  rayBadge: ["L"], elemAttr: ["L"], meritTemp: ["B", "L"], chargeFire: ["L"], rayRealtime: ["L"],
  casterProxy: ["L"], satTarget: ["L"],
  // 310 四轮：英雄级实测 / 饰品冲突 / 描述修订
  descSkill: ["A", "M"], descRelic: ["E", "M"], endPhasePause: ["M"], descDocs: ["M"],
};
const REPL = {
  data: ["src/original/data-tenri-institute-enemies.js", 'type: "elite", role: "蓄力导弹与卫星压制精英"', 'type: "normal", role: "蓄力导弹与卫星压制精英"'],
  skill: ["src/original/tenri-jamin-core.js", "if (!isJamin(actor) || !hasSkill(actor, \"离子导弹\")) return;", "if (false) return;"],
  line: ["src/original/battle-line-intro.js", "    if (angelica && jamin) return showExchange(state, withQueue(jaminIntro(angelica, jamin)));", "    // disabled"],
  icon: ["src/original/tenri-jamin-charge-icon.js", "const PATH = \"M20 3C11 3 4 10 4 19C4 26 9 32 16 33C12 30 10 26 10 21\"", "const PATH = \"M0 0\""],
  relic: ["src/original/data-tenri-jamin-content.js", "伊迪斯为了躲避天使追杀", "占位背景"],
  card: ["src/original/data-tenri-jamin-content.js", '    { name: "嘲讽",', '    { name: "占位",'],
  bgm: ["src/original/data-tenri-institute-enemies.js", 'bgm: "./assets/new-bgm/jamin.f6fc5ddd.ogg"', 'bgm: "./assets/new-bgm/tenri-institute-battle.c9d87b58.ogg"'],
  wire: ["src/original/battle-card-resume-hooks.js", "      window.TenriJaminSkills?.afterCardPlayed?.(state, actor, target, card),", "      void 0,"],
  ai: ["src/original/tenri-institute-ai.js", '      return window.TenriJaminSkills?.aiMove?.(state, actor, team, foes, rawHand, canPlay, ctx) || null;', '      return null;'],
  doc: ["docs/05-怪物与怪物技能与饰品.txt", "魔王军枪炮师杰明", "占位精英"],
  ray: ["src/original/tenri-jamin-combat.js",
    "    const source = units.find(item => item?.uid === ray.sourceUid);",
    "    const source = null;"],
  rocket: ["src/original/battle-character-card-storage.js",
    "    take, store, release, endTurn, discardForDead, clear,",
    "    store, release, endTurn, discardForDead, clear,"],
  merit: ["src/original/tenri-jamin-combat.js",
    "    if (!(hpLoss > 0) || target?.hp > 0 || target.hp + hpLoss <= 0) return;",
    "    if (!alive(target) || !(hpLoss > 0)) return;"],
  rayBadge: ["src/original/ui-battle-units-status.js",
    '        : status === "射线" ? "射线"',
    '        : status === "射线" ? "射"'],
  elemAttr: ["src/original/tenri-jamin-core.js",
    '    damageTypes: ["thunder"], skipDamageModify: true, skipCriticalFx: true });',
    '    skipDamageModify: true, skipCriticalFx: true });'],
  meritTemp: ["src/original/tenri-jamin-combat.js",
    '    actor.stats.attack = base.attack * times;',
    '    actor.tempAttack = (actor.tempAttack || 0) + base.attack;'],
  chargeFire: ["src/original/battle-card-playability.js",
    'if (card.jaminMissile && (Number(actor.jaminCharge) || 0)',
    'if (false && card.jaminMissile && (Number(actor.jaminCharge) || 0)'],
  rayRealtime: ["src/original/tenri-jamin-combat.js",
    '    const amount = Math.max(0, stat(caster, "attack"));',
    '    const amount = Math.max(0, Number(ray.attack) || 0);'],
  casterProxy: ["src/original/tenri-jamin-combat.js",
    '    const caster = source || {',
    '    const caster = source;'],
  satTarget: ["src/original/tenri-jamin-core.js",
    '      ? (alive(target) && target.side !== actor.side ? target : null)',
    '      ? (alive(target) && target.side !== actor.side ? target : topHp(foesOf(state, actor)))'],
  descSkill: ["src/original/data-tenri-institute-enemies.js",
    '每回合准备阶段受到等同于施加者当前攻击力的雷属性伤害',
    '每回合受到等同于你攻击力的雷属性伤害'],
  descRelic: ["src/original/data-tenri-jamin-content.js",
    '按发动时的基础数值线性叠加，每次+100%，不复合计算',
    '（可叠加）'],
  endPhasePause: ["src/original/battle-end-phase.js",
    '      () => window.TenriJaminSkills?.endTurn?.(state, unit),',
    '      () => { window.TenriJaminSkills?.endTurn?.(state, unit); return true; },'],
  descDocs: ["docs/05-怪物与怪物技能与饰品.txt",
    '每回合准备阶段受到等同于施加者当前攻击力的雷属性伤害',
    '每回合受到等同于你攻击力的雷属性伤害'],
};
const patched = rel => {
  let s = raw(rel);
  const r = REPL[REVERT];
  if (r && r[0] === rel) {
    if (!s.includes(r[1])) throw new Error(`REVERT=${REVERT} 目标未命中：${r[1].slice(0, 60)}`);
    s = s.replace(r[1], r[2]);
  }
  return s;
};
const results = [];
const check = (g, n, ok, d = "") => results.push({ g, n, ok: !!ok, d });
const sha256 = b => crypto.createHash("sha256").update(b).digest("hex");

// ---------- A 数据表 ----------
{
  const d = patched("src/original/data-tenri-institute-enemies.js");
  check("A", "A1 精英条目 type=elite / 数值八项为用户原稿",
    /id: "tenri_jamin", name: "魔王军枪炮师杰明", type: "elite"/.test(d)
    && /hp: 630, attack: 45, magic: 42, speed: 42, bloodlust: 1, handLimit: 4, drawPerTurn: 2, initialDraw: 1/.test(d));
  // 310 四轮按用户要求修正描述：补实时攻击力 / 准备阶段 / 蓄力清零 /
  // 非法目标不消耗限定技 / 发动失败不消耗限一次，护栏与修订稿对齐。
  check("A", "A2 三条技能文案与 310 修订稿一致（潜能爆发/离子导弹/卫星射线）",
    /潜能爆发", type: "active", icon: "⚔️"/.test(d)
    && /将淫气重置至上限（X为你手牌中【杀】牌的数量）/.test(d)
    && /蓄力技 0\/4，每次你使用【杀】牌后，你获得1点蓄力点（离子导弹自身不再累计）/.test(d)
    && /发动后蓄力点清零/.test(d)
    && /每回合准备阶段受到等同于施加者当前攻击力的雷属性伤害/.test(d)
    && /若该角色死亡，标记自动转移至另一名存活的施加者敌方角色/.test(d)
    && /指定友方或已阵亡目标时发动失败，限定技不消耗/.test(d));
  check("A", "A3 登场台词 / 性别男 / 副本归属 / aiLogic 五段齐备",
    d.includes('gender: "male"') && /ai: "tenri_jamin"/.test(d)
    && /潜能爆发：淫气耗尽.*离子导弹：蓄力点满4立即发动.*卫星射线：第一个出牌阶段.*常规出牌优先蓄力/.test(d));
  check("A", "A4 全库统一「淫气」，无出牌资源旧称字面", !d.includes("\u6740\u610f"));
}

// ---------- B 技能实现 ----------
{
  const core = patched("src/original/tenri-jamin-core.js");
  // 必须走 patched：REVERT=ray/merit 是对本文件做真实替换后重载。
  const combat = patched("src/original/tenri-jamin-combat.js");
  const main = src("tenri-jamin-skills.js");
  check("B", "B1 蓄力点：每次使用【杀】+1、满 4 不溢出、离子导弹自身不再累计",
    /if \(!isJamin\(actor\) \|\| !hasSkill\(actor, "离子导弹"\)\) return;/.test(core)
    && /card\?\._jaminMissile\) return;/.test(core)
    && /if \(cur >= MAX_CHARGE\) return;/.test(core)
    && /MAX_CHARGE: 4/.test(raw("src/original/battle-common-helpers.js")));
  check("B", "B2 潜能爆发摸 X 牌 + 重置淫气 + 每回合限一次",
    /actor.usedPotentialTurn === turn/.test(core) && /api\?\.deps\?\.draw\?\.\(actor, count/.test(core)
    && /actor.intent = intentMax\(actor\)/.test(core));
  check("B", "B3 离子导弹满 4 全体雷伤 + 感电，蓄力清零",
    /jaminCharge = 0/.test(core) && /addShock\?\.\(state, unit, 1, actor\)/.test(core));
  check("B", "B4 卫星射线限定技 + 每回合雷伤 + 死亡转移",
    /actor.usedSatellite/.test(core) && /jaminRay = \{ sourceUid: actor.uid, sourceSide: actor.side,/.test(core)
    && /function transferRay/.test(combat) && /function rayTick/.test(combat));
  check("B", "B5 火龙火箭筒复用存储牌模块 release=manual，准备阶段弃置齐射",
    /BattleCharacterCardStorage\?\.store\?\./.test(core) && /release: "manual"/.test(core)
    && /entry => entry.source === "火龙火箭筒"/.test(combat) && /putMany\?\./.test(combat));
  // 310 修真：tempAttack/tempMagic 会被 resetBeginTurn / cleanupTurn 每回合清零，
  // 「本场战斗 +100%（可叠加）」必须落在 stats 基础值上并按首次快照线性叠加。
  check("B", "B6 战地功勋实体牌击杀 +100% 攻魔可叠加（落在基础 stats，跨回合持久）",
    /equipped\(state, actor, "战地功勋"\)/.test(combat) && /isEntityCard\?\.\(card\)/.test(combat)
    && /actor\.jaminMeritBase \|\|=/.test(combat)
    && /actor\.stats\.attack = base\.attack \* times/.test(combat)
    && /actor\.stats\.magic = base\.magic \* times/.test(combat)
    && !/actor\.tempAttack = \(actor\.tempAttack/.test(combat));
  check("B", "B7 聚合层显式抛错守卫（子模块缺失不静默）", /throw new Error\("\[tenri-jamin-skills\]/.test(main));
  // 必须走 patched：REVERT=rocket 撤掉 take 导出后要在此打红。
  const storage = patched("src/original/battle-character-card-storage.js");
  // 只看 transferRay 函数体：310 起 rayTick 也用了同形的 units.find，
  // 全文件宽泛正则会让「撤掉转移里的施加者」漏检。
  const transferFn = combat.slice(combat.indexOf("function transferRay"),
    combat.indexOf("function afterDamage"));
  check("B", "B8 射线转移以施加者为基准、排除死者自身（实机 BUG 1 回归护栏）",
    /units\.find\(item => item\?\.uid === ray\.sourceUid\)/.test(transferFn)
    && /pool\.filter\(item => item\?\.uid !== dead\.uid\)/.test(transferFn)
    && !/const pool = foesOf\(state, dead\)/.test(transferFn));
  check("B", "B9 存储模块导出 take 且火箭筒准备阶段按 source 取出（实机 BUG 2 回归护栏）",
    /take, store, release, endTurn/.test(storage)
    && /BattleCharacterCardStorage\?\.take\?\.\(unit/.test(combat));
  check("B", "B10 战地功勋按「本次伤害把存活目标打死」判定（实机 BUG 3 回归护栏）",
    /if \(!\(hpLoss > 0\) \|\| target\?\.hp > 0 \|\| target\.hp \+ hpLoss <= 0\) return;/.test(combat)
    && !/if \(!alive\(target\) \|\| !\(hpLoss > 0\)\)/.test(combat));
}

// ---------- C 台词与特殊对话 ----------
{
  const ld = src("battle-line-data.js");
  const li = patched("src/original/battle-line-intro.js");
  check("C", "C1 登场 / 潜能爆发 / 蓄力 / 发动 / 卫星射线 五句台词原稿",
    /这么快被发现了\？你们看起来不是研究所的人吗\？暗号\？[\s\S]{0,20}那就都炸飞吧/.test(ld)
    && /"潜能爆发": "对付这些家伙不能大意。"/.test(ld)
    && /"离子导弹蓄力": "把敌军坐标记录下来，发给托马斯。"/.test(ld)
    && /"离子导弹": "坐标已锁定，托马斯发射离子导弹，歼灭敌军！"/.test(ld)
    && /"卫星射线": "发现敌人重要目标，请求卫星支援。"/.test(ld));
  check("C", "C2 复用伊迪斯/安洁莉卡 showExchange 逐气泡流程",
    /if \(angelica && jamin\) return showExchange\(state, withQueue\(jaminIntro\(angelica, jamin\)\)\);/.test(li)
    && /angelica && edis\) return showExchange/.test(li));
  check("C", "C3 七句特殊对话逐句为用户原稿（含哥布林轮大米收尾）",
    (() => {
      const seg = li.slice(li.indexOf("function jaminIntro"), li.indexOf("function risaElranaIntro"));
      return (seg.match(/\{ unit: (jamin|angelica), text:/g) || []).length === 7;
    })()
    && /老子已不是女同了，成双性恋了/.test(li) && /怪不得在奴隶市场独角兽卖好几百万/.test(li)
    && /抓你回去做人才♥/.test(li) && /交给哥布林轮大米/.test(li));
}

// ---------- D 勾玉蓄力图标（323：头像旁徽章取消，唯一入口是技能栏按钮） ----------
{
  const ic = patched("src/original/tenri-jamin-charge-icon.js");
  const ui = src("ui-battle-units-status.js");
  const skills = src("tenri-jamin-skills.js");
  const cardsCss = raw("publish/battle-cards.css");
  const unitsCss = raw("publish/battle-units.css");
  const binds = src("battle-action-hand-bindings.js");
  check("D", "D1 勾玉（magatama）SVG：逗号形 path + 头部圆孔",
    /const PATH = "M20 3C11 3 4 10 4 19C4 26 9 32 16 33C12 30 10 26 10 21"/.test(ic)
    && /jamin-magatama-hole/.test(ic) && /viewBox="0 0 40 40"/.test(ic));
  check("D", "D2 323 头像旁蓄力徽章已取消：模块只导出 svg/MAX/PATH、无 badge/fire 绑定",
    /return \{ MAX, PATH, svg \};/.test(ic)
    && !/function badge|data-jamin-charge-fire|jamin-charge-skill/.test(ic)
    && !/chargeBadge/.test(skills)
    && !/TenriJaminSkills\?\.chargeBadge/.test(ui)
    && !/jamin-charge-skill/.test(unitsCss)
    && !/BattleActionJaminCharge/.test(binds));
  check("D", "D3 技能按钮承载勾玉 SVG：尺寸/孔色/未满置灰样式齐备",
    /\.skill \.jamin-magatama \{ width: 20px; height: 20px; display: block; \}/.test(cardsCss)
    && /\.jamin-magatama-hole \{ fill: #1a202c; \}/.test(cardsCss)
    && /\.skill\.active \.jamin-magatama-hole \{ fill: #2a1020; \}/.test(cardsCss)
    && /\.skill\.dim:not\(\.disabled\) \.jamin-magatama/.test(cardsCss));
}

// ---------- E 饰品（含背景原稿） ----------
{
  const c = patched("src/original/data-tenri-jamin-content.js");
  check("E", "E1 火龙火箭筒 🔵 非锁定技 + 310 修订描述 + AI ≥3 张",
    /"火龙火箭筒": \{[\s\S]{0,400}skillType: "trigger"/.test(c)
    && /你可以将手牌中所有【杀】牌置于你的角色牌上。下一个回合准备阶段/.test(c)
    && /造成等同于你当前攻击力的火属性伤害/.test(c)
    && /若在此之前阵亡，这些牌直接置入弃牌堆、不触发齐射/.test(c)
    && /敌方仅在手牌【杀】≥3 张时自动发动/.test(c)
    && /手牌中的【杀】牌达到3张及以上时自动发动；不足3张不发动/.test(c));
  check("E", "E2 战地功勋 ⭐ 锁定技 + 310 修订描述（线性叠加 / 跨回合 / 同步放大）",
    /"战地功勋": \{[\s\S]{0,300}锁定技，当你使用实体牌造成伤害并击倒敌方角色后/.test(c)
    && /按发动时的基础数值线性叠加，每次\+100%，不复合计算/.test(c)
    && /加成跨回合保留/.test(c)
    && /虚拟牌与技能牌均不触发/.test(c));
  check("E", "E3 两件饰品背景均为用户原稿（独角兽村庄 / 帕琦琦无零）",
    /伊迪斯为了躲避天使追杀，和儿子杰明生活在对魔物友好的人类村庄，但某人背叛她们母子俩，惨遭魔物猎人抓捕，将其高价出售。/.test(c)
    && /杰明为了协助帕琦琦解救食尸鬼女王无零而潜入研究所，帕琦琦信任杰明的能力。/.test(c));
  check("E", "E4 饰品并入 GameDataFutureRelics 且按 enemy 自动进掉落/讨伐",
    /Object.assign\(window.GameDataFutureRelics, window.GameDataTenriJaminContent\?\.relics \|\| \{\}\)/.test(src("data-future-relics.js"))
    && /enemy: "tenri_jamin"/.test(c));
}

// ---------- F 掉落牌 + 讨伐任务 + 管家手册 ----------
{
  const c = patched("src/original/data-tenri-jamin-content.js");
  check("F", "F1 嘲讽 2000 / 支援 1400 两张战术牌描述（309 支援仁德式分牌口径）",
    /\{ name: "嘲讽", enemy: "tenri_jamin", price: 2000, type: "tactic"/.test(c)
    && /指定一名有手牌的敌方角色，令其对你使用一张实体单体【杀】/.test(c)
    && /\{ name: "支援", enemy: "tenri_jamin", price: 1400, type: "tactic", support: true, supportChoice: true, allyTarget: true, excludeSelf: true/.test(c)
    && /使用后，从手牌区选择任意1张牌交给我方一名其他角色/.test(c)
    && /选牌并点击该角色即完成，无需再次确认/.test(c));
  check("F", "F2 注册进 eliteCards / cardCodex / eliteUnlocks（讨伐任务 hasHuntDrop 可命中）",
    /TenriContentRegistry\.register\([\s\S]{0,160}"tenri_jamin"/.test(c)
    && /G\.eliteCards\.push\(\.\.\.cards\)/.test(raw("src/original/tenri-content-registry.js"))
    && /G\.cardCodex\.push/.test(raw("src/original/tenri-content-registry.js"))
    && /G\.eliteUnlocks\[eliteId\] \|\|= \[\]/.test(raw("src/original/tenri-content-registry.js")));
  check("F", "F3 管家手册自动纳入（enemiesOf 按 type=elite 过滤，无需硬编码）",
    /enemiesOf\(m\.id, "elite"\)/.test(src("butler-manual-progress.js"))
    && /filter\(e => e\?\.type === type\)/.test(src("butler-manual-progress.js")));
  check("F", "F4 两张牌执行器接线（taunt / support）",
    /if \(card\.taunt\) return run\(\(\) => window\.TenriJaminSkills\?\.useTaunt/.test(src("battle-combat-card-effects.js"))
    && /if \(card\.support\) return run\(\(\) => window\.TenriJaminSkills\?\.useSupport/.test(src("battle-combat-card-effects.js")));
}

// ---------- G 素材：立绘 lossless WebP（像素无损）/ BGM 原样接入不转码 ----------
{
  const d = patched("src/original/data-tenri-institute-enemies.js");
  const artPath = path.join(ROOT, "publish/assets/tenri-enemies/jamin.8756dc66.webp");
  const bgmPath = path.join(ROOT, "publish/assets/new-bgm/jamin.f6fc5ddd.ogg");
  const art = fs.existsSync(artPath) ? fs.readFileSync(artPath) : Buffer.alloc(0);
  const bgm = fs.existsSync(bgmPath) ? fs.readFileSync(bgmPath) : Buffer.alloc(0);
  check("G", "G1 立绘 lossless WebP 像素逐字节一致（未缩放、未调色）",
    art.length === 336582 && sha256(art) === "8756dc6676dfc7760626d30fb5f82b02a3c4faaddcc696bc3a0afb8ee3cb3000",
    `size=${art.length} sha=${sha256(art).slice(0, 12)}`);
  check("G", "G2 BGM 逐字节 = 素材包 _min.ogg（未压缩/转码/裁 padding）",
    bgm.length === 1521064 && sha256(bgm) === "f6fc5ddda721ec76b57b76120efd720e9f87bb66bb92e1b04061ae6db66918af",
    `size=${bgm.length} sha=${sha256(bgm).slice(0, 12)}`);
  check("G", "G3 精英专属 BGM 接线且不复用 mission 无缝曲",
    /bgm: "\.\/assets\/new-bgm\/jamin\.f6fc5ddd\.ogg"/.test(d)
    && !/jamin[\s\S]{0,80}tenri-institute-battle/.test(d));
  check("G", "G4 文件名戳 = SHA256 前 8 位，资源被源码引用",
    sha256(art).slice(0, 8) === "8756dc66" && sha256(bgm).slice(0, 8) === "f6fc5ddd"
    && /art: "\.\/assets\/tenri-enemies\/jamin\.8756dc66\.webp"/.test(d));
}

// ---------- H 装配挂点 ----------
{
  const hooks = patched("src/original/battle-card-resume-hooks.js");
  const eff = src("battle-combat-card-effects.js");
  const trig = src("battle-damage-triggers.js");
  const prep = src("battle-prepare-sequence.js");
  const end = src("battle-end-phase.js");
  const panel = src("battle-counter-triggers.js");
  const glob = src("runtime-globals.js");
  const bundles = JSON.parse(raw("tools/publish-bundles.json"));
  check("H", "H1 六处挂点齐备：出牌后蓄力 / 技能卡 / 伤害后 / 准备 / 结束 / 反击面板",
    /window.TenriJaminSkills\?\.afterCardPlayed/.test(hooks)
    && /card\.jaminPotential \|\| card\.jaminMissile \|\| card\.jaminSatellite/.test(eff)
    && /window.TenriJaminSkills\?\.afterDamage/.test(trig)
    && /window.TenriJaminSkills\?\.prepare/.test(prep)
    && /window.TenriJaminSkills\?\.endTurn/.test(end)
    && /"火龙火箭筒": \(\) => window.TenriJaminSkills\?\.resolveRocket/.test(panel));
  check("H", "H2 射线死亡转移挂在 afterDamage 最前（不被锁魂镰刀 return 跳过）",
    trig.indexOf("window.TenriJaminSkills?.transferRay") < trig.indexOf("window.BertisGerlotSkills?.afterAnyDeath"));
  check("H", "H3 存储牌 returnSealed 不受影响（endTurn 规则清算仍在 cleanupTurn 前）",
    /window.BattleCharacterCardStorage\?\.endTurn\?\.\(state\)/.test(end)
    && end.indexOf("BattleCharacterCardStorage?.endTurn") < end.indexOf("BattleTurnState.cleanupTurn"));
  check("H", "H4 runtime-globals 登记 5 个新全局",
    ["TenriJaminCore", "TenriJaminCombat", "TenriJaminChargeIcon", "TenriJaminSkills", "GameDataTenriJaminContent"]
      .every(g => glob.includes(`"${g}"`)));
  check("H", "H5 bundle 顺序：内容模块在 startup、4 个技能模块在 battle-skills 且图标先于聚合",
    (() => {
      const su = bundles.startup, bs = bundles["battle-skills"];
      return su.includes("data-tenri-jamin-content.js")
        && su.indexOf("data-tenri-jamin-content.js") > su.indexOf("data-tenri-institute-enemies.js")
        && bs.indexOf("tenri-jamin-charge-icon.js") < bs.indexOf("tenri-jamin-skills.js")
        && bs.indexOf("tenri-jamin-core.js") < bs.indexOf("tenri-jamin-skills.js");
    })());
  // 312 起研究所精英节点在「杰明单挑」与「防爆队+帕琦琦+突击队」间随机，
  // 不再固定 elite[0]；断言按新口径核对两种组合与按池存在性构造，仍不混入其它副本 id。
  check("H", "H6 研究所精英节点二选一（杰明单挑 / 帕琦琦三人组），不混入其它副本 id",
    /function tenriEnemies\(pool, diff, type, state\)/.test(src("dungeon-enemies.js"))
    && /choices\.push\(\["tenri_jamin"\]\)/.test(src("dungeon-enemies.js"))
    && /choices\.push\(\["tenri_guard", "tenri_pakiki", "tenri_assault"\]\)/.test(src("dungeon-enemies.js"))
    && /sample\(choices, state\)/.test(src("dungeon-enemies.js"))
    && !/elite\[0\]/.test(src("dungeon-enemies.js")));
}

// ---------- I AI ----------
{
  const ai = patched("src/original/tenri-institute-ai.js");
  const main = src("tenri-jamin-skills.js");
  check("I", "I1 研究所 AI 转发杰明决策",
    /isAi\(actor, "tenri_jamin"\)\)[\s\S]{0,160}TenriJaminSkills\?\.aiMove/.test(ai)
    && /tenri_jamin/.test(src("tenri-institute-ai.js")));
  check("I", "I2 AI 四级优先：卫星射线首回合最高血 → 满 4 导弹 → 淫气耗尽潜能爆发 → 蓄力后集中出杀",
    /!actor.usedSatellite && enemies.length/.test(main)
    && main.indexOf("usedSatellite") < main.indexOf("jaminCharge")
    && main.indexOf("jaminCharge") < main.indexOf("usedPotentialTurn")
    && main.indexOf("usedPotentialTurn") < main.indexOf("const charge"));
}

// ---------- J 文档 / 公告 / 记忆 / QA ----------
{
  const notice = patched("src/original/update-notice-recent.js");
  const d05 = patched("docs/05-怪物与怪物技能与饰品.txt");
  const d12 = raw("docs/12-新副本素材-废墟沙城.txt");
  const set = raw("docs/original/game-settings.md");
  const agents = raw(".ohmyagent/AGENTS.md");
  const diary = raw("docs/开发日记.md");
  const qa = raw("tools/qa-test-catalog.js");
// 664：删除过期时点快照断言 J1（公告/计数/版本戳旧轮次口径，654 后已失效）
  check("J", "J2 docs/05、docs/12、设定契约、AGENTS、开发日记、QA 全部同步",
    [d05, d12, set, agents, diary, qa].every(t => t.includes("魔王军枪炮师杰明")));
  const jaminSrc = raw("src/original/data-tenri-institute-enemies.js");
  check("J", "J3 立绘 lossless WebP / BGM 原样接入 publish，素材清单 348 已清理",
    /jamin\.8756dc66\.webp/.test(jaminSrc)
    && /jamin\.f6fc5ddd\.ogg/.test(jaminSrc)
    && fs.existsSync(path.join(ROOT, "publish/assets/tenri-enemies/jamin.8756dc66.webp"))
    && fs.existsSync(path.join(ROOT, "publish/assets/new-bgm/jamin.f6fc5ddd.ogg"))
    && !fs.existsSync(path.join(ROOT, "docs/reference/研究所立绘与BGM素材清单.md")));
}

// ---------- K vm 真实链路 ----------
{
  const sandbox = { window: {}, console, Math, Number, Array, Object, JSON, String, Set, Map, RegExp };
  sandbox.window.window = sandbox.window;
  const load = (name, text) => vm.runInNewContext(text, sandbox, { filename: name });
  try {
    load("card-utils.js", src("card-utils.js"));
    // 642 二轮：content 注册统一走 TenriContentRegistry。
    load("tenri-content-registry.js", src("tenri-content-registry.js"));
    // vm 真实链路恒跑未篡改源码：反向验证由静态断言组承担，避免 K 组被连带打红。
    load("data-tenri-jamin-content.js", src("data-tenri-jamin-content.js"));
    load("tenri-jamin-charge-icon.js", src("tenri-jamin-charge-icon.js"));
    const W = sandbox.window;
    const u = W.CardUtils;
    const unit = { ai: "tenri_jamin", id: "tenri_jamin", jaminCharge: 0,
      skills: [{ name: "离子导弹" }], hand: [], stats: { attack: 53 } };
    const U = { esc: s => s };
    const svg = W.TenriJaminChargeIcon.svg();
    check("K", "K1 勾玉图标 vm 实测：svg() 返回完整 SVG，且不再导出 badge",
      /^<svg class="jamin-magatama"/.test(svg)
      && /<path d="M20 3C11 3/.test(svg)
      && /class="jamin-magatama-hole"/.test(svg)
      && W.TenriJaminChargeIcon.MAX === 4
      && typeof W.TenriJaminChargeIcon.badge === "undefined");
    const cards = W.GameDataTenriJaminContent.cards;
    const relics = W.GameDataTenriJaminContent.relics;
    check("K", "K2 vm 实测 2 张牌 / 2 饰品字段齐全、背景为用户原稿",
      cards.length === 2 && cards[0].name === "嘲讽" && cards[1].name === "支援"
      && cards[0].price === 2000 && cards[1].price === 1400
      && Object.keys(relics).length === 2
      && relics["火龙火箭筒"].lore.includes("独角兽") === false
      && relics["火龙火箭筒"].lore.includes("人类村庄")
      && relics["战地功勋"].lore.includes("食尸鬼女王无零"));
    check("K", "K3 vm 实测：图标模块与单位/技能无关，只提供可复用 SVG",
      W.TenriJaminChargeIcon.svg() === svg
      && Object.keys(W.TenriJaminChargeIcon).sort().join(",") === "MAX,PATH,svg"
      && !/unit|side|enemy/.test(W.TenriJaminChargeIcon.PATH));
  } catch (e) {
    check("K", "K1 vm 链路", false, String(e && e.message || e));
    check("K", "K2 vm 链路", false, "抛错");
    check("K", "K3 vm 链路", false, "抛错");
  }
}

// ---------- L 310 严格复查：射线徽章 / 元素属性 / 战地功勋持久 / 勾玉点击 / 射线实时 ----------
{
  const status = patched("src/original/ui-battle-units-status.js");
  const css = raw("publish/battle-units.css");
  const core = patched("src/original/tenri-jamin-core.js");
  const combat = patched("src/original/tenri-jamin-combat.js");
  const icon = patched("src/original/tenri-jamin-charge-icon.js");
  const play = patched("src/original/battle-card-playability.js");
  const binds = patched("src/original/battle-action-hand-bindings.js");
  const enemyData = patched("src/original/data-tenri-institute-enemies.js");
  check("L", "L1 卫星射线有专属标记徽章（双字 + 完整说明 + 独立蓝色样式）",
    /: status === "射线" \? "射线"/.test(status)
    && /射线：每回合准备阶段受到施加者攻击力的雷属性伤害/.test(status)
    && /status === "射线" \? "ray-mark"|\$\{status === "射线" \? "ray-mark"/.test(status)
    && /\.status-icon\.ray-mark/.test(css)
    && /linear-gradient\(180deg, #2f63c8/.test(css));
  check("L", "L2 离子导弹/卫星射线/火龙火箭筒伤害显式标注雷/雷/火属性",
    /damageTypes: \["thunder"\]/.test(core)
    && /const rayCard = \(\) => \(\{[\s\S]{0,180}damageTypes: \["thunder"\]/.test(combat)
    && /const rocketCard = \(\) => \(\{[\s\S]{0,180}damageTypes: \["fire"\]/.test(combat));
  check("L", "L3 战地功勋加成落基础 stats、按首次快照线性叠加、不写会被每回合清零的 temp 字段",
    /actor\.jaminMeritBase \|\|=/.test(combat)
    && /actor\.stats\.attack = base\.attack \* times/.test(combat)
    && /actor\.stats\.magic = base\.magic \* times/.test(combat)
    && !/actor\.tempAttack = \(actor\.tempAttack/.test(combat)
    && /unit\.tempAttack = 0/.test(raw("src/original/battle-turn-state.js")));
  check("L", "L4 323 离子导弹唯一入口是技能栏点击：数据表技能卡 + 满点守门 + 无头像徽章绑定",
    /card: \{ name: "离子导弹", type: "skill", jaminMissile: true/.test(enemyData)
    && /if \(card\.jaminMissile && \(Number\(actor\.jaminCharge\) \|\| 0\)/.test(play)
    && /TenriJaminSkills\?\.MAX_CHARGE \?\? 4/.test(play)
    && /data-skill-index/.test(binds)
    && !/data-jamin-charge-fire|BattleActionJaminCharge/.test(binds)
    && !/function badge/.test(icon));
  check("L", "L5 射线每回合伤害取施加者实时攻击力（战地功勋加成同步放大）",
    /const amount = Math\.max\(0, stat\(caster, "attack"\)\)/.test(combat)
    && /施加者攻击力翻倍，射线伤害必须同步放大/.test(combat)
    && /units\.find\(item => item\?\.uid === ray\.sourceUid\) \|\| null/.test(combat));
  check("L", "L6 施加者阵亡/离场时射线伤害保留来源：安全代理、不伪造自己、不无名",
    /const caster = source \|\| \{/.test(combat)
    && /name: ray\.sourceName \|\| "卫星射线"/.test(combat)
    && /side: ray\.sourceSide \|\|/.test(combat)
    && /stats: \{ attack: ray\.attack, magic: 0 \}/.test(combat)
    && /不把来源伪造成被标记者自己/.test(combat)
    && /damage\?\.directDamage\?\.\(state, unit, amount, "卫星射线", caster, 0, rayCard\(\)\)/.test(combat));
  check("L", "L7 卫星射线非法目标直接失败且不消耗限定技、不再偷偷改挑别人",
    /const victim = target/.test(core)
    && /\? \(alive\(target\) && target\.side !== actor\.side \? target : null\)/.test(core)
    && /没有合法的敌方目标，限定技未消耗/.test(core)
    && /sourceSide: actor\.side/.test(core)
    && /sourceName: actor\.name/.test(core));
}

// ---------- M 310 四轮：英雄级 / 饰品冲突 / 描述修订 / 结束阶段挂起 ----------
{
  const skillData = patched("src/original/data-tenri-institute-enemies.js");
  const relicData = patched("src/original/data-tenri-jamin-content.js");
  const d05 = patched("docs/05-怪物与怪物技能与饰品.txt");
  const d12 = raw("docs/12-新副本素材-废墟沙城.txt");
  const en = raw("docs/original/game-settings.md");
  const world = raw("src/original/data-world.js");
  const dungeon = raw("src/original/dungeon-enemies.js");
  const core = patched("src/original/tenri-jamin-core.js");
  const endPhase = patched("src/original/battle-end-phase.js");
  const storage = raw("src/original/battle-character-card-storage.js");
  const combat = raw("src/original/tenri-jamin-combat.js");
  const future = raw("src/original/data-future-relics.js");
  const legacy = raw("src/original/data-relics.js");
  const ruins = raw("src/original/data-ruins-content.js");

  check("M", "M1 三技能描述补全实际行为（准备阶段/实时攻击力/蓄力清零/非法目标不消耗/失败不消耗限一次）",
    /每回合准备阶段受到等同于施加者当前攻击力的雷属性伤害/.test(skillData)
    && /本场攻击力加成同步生效/.test(skillData)
    && /施加者离场后按发动时数值继续结算并保留来源/.test(skillData)
    && /没有存活目标则消失/.test(skillData)
    && /发动后蓄力点清零/.test(skillData)
    && /手中没有【杀】时发动失败，不消耗本回合限一次/.test(skillData));
  check("M", "M2 两饰品描述补全实际行为（存储牌语义/阵亡不齐射/≥3 张/线性叠加/同步放大）",
    !/存储牌：移出游戏/.test(relicData)
    && /你可以将手牌中所有【杀】牌置于你的角色牌上。下一个回合准备阶段/.test(relicData)
    && /若在此之前阵亡，这些牌直接置入弃牌堆、不触发齐射/.test(relicData)
    && /敌方仅在手牌【杀】≥3 张时自动发动/.test(relicData)
    && /按发动时的基础数值线性叠加，每次\+100%，不复合计算/.test(relicData)
    && /射线\/离子导弹\/火箭筒齐射等按攻击力结算的伤害同步放大/.test(relicData));
  check("M", "M3 三处文档副本与数据源同步（docs/05 / docs/12 / game-settings 英文）",
    /每回合准备阶段受到等同于施加者当前攻击力的雷属性伤害/.test(d05)
    && /每回合准备阶段受到等同于施加者当前攻击力的雷属性伤害/.test(d12)
    && /each prepare phase that unit takes lightning damage equal to the caster/.test(en)
    && /removed from game, not counted toward hand limit/.test(en)
    && /stacking linearly rather than compounding/.test(en)
    && /按发动时的基础数值线性叠加/.test(d05)
    && /按发动时的基础数值线性叠加/.test(d12));
  check("M", "M4 英雄级（difficultyId=hell）确为「英雄级」且 enemyRelics=true、按 enemy id 挂两饰品",
    /hell: \{ name: "英雄级"/.test(world)
    && /hell: \{[\s\S]{0,260}enemyRelics: true/.test(world)
    && /生命300%\/输出300%\/速度300%\/精英与BOSS携带掉落饰品技能/.test(world)
    && /diff\.enemyRelics && \["elite", "boss"\]\.includes\(base\?\.type\)/.test(dungeon)
    && /enemy\.battleRelics = window\.RelicSystem\?\.enemyRelics\?\.\(base\.id\)/.test(dungeon)
    && (relicData.match(/enemy: "tenri_jamin"/g) || []).length === 4);
  check("M", "M5 玩家侧火箭筒面板挂起整个结束阶段（310 四轮实查真 BUG 修复）",
    /return opened === true \? false : true;/.test(core)
    && /结束阶段必须\*\*返回 false 挂起\*\*/.test(core)
    && /\(\) => window\.TenriJaminSkills\?\.endTurn\?\.\(state, unit\),/.test(endPhase)
    && /吞掉 false 会让 cleanupTurn 在玩家决策前跑完/.test(endPhase));
  check("M", "M6 火箭筒存储牌 release=manual 不与魔刀阿波罗 anyTurnEnd 存储牌互相干扰",
    /release: "manual"/.test(core)
    && /entry => entry\.source === "火龙火箭筒"/.test(combat)
    && /entry\.release === "anyTurnEnd"/.test(storage)
    && /function discardForDead/.test(storage)
    && /const matched = take\(unit\);/.test(storage));
  // 全库其余饰品 stats 均为空：战地功勋的 base 取 stats（已含饰品加成），
  // 当前不会把别件饰品的数值加成重复放大；若以后新增带 stats 的饰品需复核此口径。
  const allRelicSrc = future + legacy + ruins;
  const statFields = allRelicSrc.match(/stats:\s*\{[^}]+\}/g) || [];
  check("M", "M7 战地功勋 base 口径：全库其余饰品无 stats 数值加成，当前不存在属性叠加冲突",
    /actor\.jaminMeritBase \|\|=/.test(combat)
    && /actor\.stats\.attack = base\.attack \* times/.test(combat)
    && statFields.length === 0, `statFields=${statFields.length}`);
}

const failed = results.filter(r => !r.ok);
const flat = results.reduce((m, r) => (m[r.g] = (m[r.g] || 0) + 1, m), {});
console.log(`魔王军枪炮师杰明 · 308/310/311 严格检查  通过 ${results.length - failed.length} / ${results.length}（${Object.keys(flat).length} 组）`);
failed.forEach(r => console.log(`  ❌ ${r.g} ${r.n}${r.d ? " — " + r.d : ""}`));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const own = failed.filter(r => want.includes(r.g)).length;
  const other = failed.filter(r => !want.includes(r.g)).length;
  console.log(`REVERT=${REVERT} ${own > 0 && other === 0 ? "OK" : "IMPRECISE"} own=${own} other=${other}`);
  process.exit(own > 0 && other === 0 ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
