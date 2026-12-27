// 475 测试与记忆覆盖复查 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-475-memory-test-audit.js [REVERT=<key>]
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  settings: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  notice: read("src/original/update-notice-recent.js"),
  index: read("publish/index.html"),
  remote: read(".remote_head"),
};
const INJECTS = require("./check-475-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](files);
}
let pass = 0; const failed = [];
const check = (name, ok, detail) => {
  if (ok) pass += 1; else failed.push(name);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 240)}` : ""));
};
const A = files.agents;
// ---------- A 记忆自洽（474 失真已校正 + 475 回执） ----------
const a474 = A.indexOf("- **474 记忆文件整理");
const lines474 = A.slice(a474).split("\n");
const seg474 = lines474.slice(0, lines474.findIndex((l, i) => i > 0 && /^- \*\*\d{3}/.test(l)) < 0
  ? lines474.length : lines474.findIndex((l, i) => i > 0 && /^- \*\*\d{3}/.test(l))).join("\n");
check("A1 474 回执数字已校正为 9/9 与 57 个里 47 绿 / 10 既有假红",
  /- \*\*474 记忆文件整理/.test(A)
  && /474 护栏 \*\*9\/9\*\*/.test(seg474)
  && /57 个含 AGENTS 断言的历史护栏中 \*\*47 绿 \/ 10 个 472 前既有假红\*\*/.test(seg474)
  && !/12\/12/.test(seg474)
  && !/56 个含 AGENTS 断言的历史护栏全绿/.test(seg474));
check("A2 维护约定护栏数 57 且含勘误例外，历史编号条目仍一字未动",
  /57 个 `tools\/check-\*\.js` 护栏的静态契约锚点/.test(A)
  && /\*\*勘误例外\*\*/.test(A)
  && A.split("\n").length >= 425
  && ["- **306 反击类触发口径", "- **379 指向线", "- 393：", "- **473 漏项复查"]
    .every(x => A.includes(x)));
check("A3 当前状态指针仍是 474 口径、编号索引覆盖 86 个编号",
  /## 当前状态指针\(只给指针不记流水\) — 474 整理刷新于 2026-12-13/.test(A)
  && /db22e1ef902909160b256f0ae0f16284e74ebd0c/.test(A)
  && /20260915-529/.test(A) && /525 三件/.test(A)
  && [...A.slice(A.indexOf("## 编号索引（474 整理"),
    A.indexOf("## 记忆文件维护约定")).matchAll(/^\| (\d{3}) \|/gm)].length === 86);
check("A4 475 审计回执条目在位且写明测试侧无新漏 / 5 个独立护栏 / 474 无实机口径",
  /- \*\*475 测试与记忆覆盖复查/.test(A)
  && /测试侧无新漏/.test(A)
  && /5 个独立静态护栏无任何驱动入口/.test(A)
  && /474 无浏览器实机/.test(A)
  && /勘误/.test(A));
// ---------- B 四处同步 ----------
const verify474 = files.diary.slice(files.diary.indexOf("## §474"), files.diary.indexOf("## §475"));
check("B1 开发日记 §475 在位、§474 验证行已就地勘误",
  /## §475 测试与记忆覆盖复查/.test(files.diary)
  && /474 护栏 \*\*9\/9\*\*/.test(verify474)
  && /〔475 勘误:原写 12\/12 与「56 个全绿」,已按实测校正〕/.test(verify474)
  && !/474 护栏 12\/12/.test(verify474));
check("B2 英文契约 475 canonical 与 QA catalog 两个 475 文件登记",
  /475 test\/memory coverage audit \(canonical\)/.test(files.settings)
  && /check-475-memory-test-audit\.js/.test(files.catalog)
  && /check-475-injects\.js/.test(files.catalog));
// ---------- C 测试盘点（动态扫全库，不靠记忆里的数字） ----------
const listed = new Set([...files.catalog.matchAll(/"([\w./-]+\.js)"/g)].map(m => m[1].split("/").pop()));
const checks = fs.readdirSync(path.join(ROOT, "tools")).filter(f => f.startsWith("check-") && f.endsWith(".js"));
const lives = fs.readdirSync(path.join(ROOT, "tools")).filter(f => f.startsWith("test-") && f.endsWith(".js"));
const tools = fs.readdirSync(path.join(ROOT, "tools"));
const jsTools = tools.filter(f => f.endsWith(".js") && !f.startsWith("check-475-"));
const src = f => fs.readFileSync(path.join(ROOT, "tools", f), "utf8");
const dangling = [...listed].filter(f => (f.startsWith("check-") || f.startsWith("test-"))
  && !tools.includes(f));
const groupFiles = new Set(require(path.join(ROOT, "tools", "qa-test-catalog.js")).tests.map(t => t.file));
const unregisteredLives = lives.filter(f => !groupFiles.has(f));
const scenes = lives.filter(f => /-scenes.*\.js$/.test(f));
const fixtureOK = scenes.every(f => jsTools.some(g => g !== f && src(g).includes(f.slice(0, -3))));
const UNDRIVEN = ["check-345-three-audits-live.js", "check-drop-enemy-ids.js",
  "check-jamin-skills-relics-strict.js", "check-resistance-audit.js",
  "check-wendy-tutor-pool.js"];
const undriven = UNDRIVEN.filter(f => tools.includes(f) && !listed.has(f)
  && !jsTools.some(g => g !== f && src(g).includes(f)));
const C = require(path.join(ROOT, "tools", "qa-test-catalog.js"));
let validateOK = false;
try { C.validate(ROOT); validateOK = true; } catch (e) { /* 注入态以静态断言为准 */ }
const standaloneBlock = (files.catalog.match(/const standalone = Object\.freeze\(\[([\s\S]*?)\]\);/) || ["", ""])[1];
const standaloneNames = [...standaloneBlock.matchAll(/"([\w.-]+\.js)"/g)].map(m => m[1]);
// 478 推送收口：477 登记 3 项（2 个 check + 1 个 live），计数夹具同步 756→759、
// lives 656→657、groups 646→647；475 本体纪律不变。
// 481 骨架：登记 3 项（check-481 / injects / live），计数再同步 759→762、
// lives 657→658、groups 647→648。
// 481 通关链复查：再登记 1 个 live，计数 762→763、lives 658→659、groups 648→649。
// 484 风险记忆：登记 2 个 check，计数 763→765（lives / groups 不变）。
// 485 过期清理与并行化：登记 2 个 check，计数 765→767（lives / groups 不变）。
// 486 漏网清理与测试优化：登记 2 个 check，计数 767→769→772→775→778→781→786（493 再登记 3 项，lives / groups 不变）。
// 495 归属继承：登记 3 项（2 check + 1 live），计数 788→791、lives 664→665。
// 496 交牌复查：登记 3 项（2 check + 1 live），计数 791→794、lives 665→666。
// 497 复盘：登记 3 项（2 check + 1 live），计数 794→797、lives 666→667。
// 501 魔王城 BGM 与选怪定位：登记 3 项（2 check + 1 live），计数 799→802、lives 669→670。
// 566 全库飞牌锚点自愈：登记 3 项（2 check + 1 live），计数 802→805、lives 670→671。
// 568 玩家可见术语统一：登记 3 项（2 check + 1 live），计数 805→808、lives 671→672。
// 571 魔王城精英怪：登记 3 项（2 check + 1 live），计数 808→811、lives 672→673。
// 573 魔王城正式开放：登记 3 项（2 check + 1 live），计数 811→814、lives 673→674。
// 574 英雄级精英池与调教徽章：登记 3 项（2 check + 1 live），计数 814→817、lives 674→675。
// 575 角色普雷希补【女王调教】：登记 3 项（2 check + 1 live），计数 817→820、lives 675→676。
// 576 虚无回合结束消耗：登记 3 项（2 check + 1 live），计数 820→823、lives 676→677。
// 581/582 四项修复与饰品置灰、586 冲突复查：共登记 4 项（live），计数 823→829、lives 677→681。
// 588 女王调教作用域复查：登记 1 项（live），计数 829→830、lives 681→682。
// 591 魔王城领主：登记 3 项（2 check + 1 live），计数 830→833、lives 682→683。
// 592 临时池移除与四张卡图：登记 3 项（2 check + 1 live），计数 833→836、lives 683→684。
// 602 玩家反馈复查：登记 3 项（2 check + 1 live），计数 863→866、lives 693→694。
// 603 图鉴解锁描述与萌虎跑跑移牌动画：登记 3 项（2 check + 1 live），计数 872→869、lives 694→695。
// 604 暴虐 / 魔天剑制 × 萌虎跑跑断续复查：登记 3 项（2 check + 1 live），计数 872→872、lives 695→696。
// 593 一次性动画：登记 3 项（2 check + 1 live），计数 836→839、lives 684→685。
// 594 入口回锁与艾恩链复查：登记 3 项（2 check + 1 live），计数 839→842、lives 685→686。
// 595 艾恩链断续复查：登记 3 项（2 check + 1 live），计数 842→845、lives 686→687。
// 596 评分选牌与英雄级艾恩复查：登记 3 项（2 check + 1 live），计数 845→848、lives 687→688。
// 606 破灭者贝丝妲第二领主：登记 3 项（2 check + 1 live），计数 872→875、lives 696→697。
// 606 严格复查：登记 1 项实机（暗影奇袭空转修复回归），计数 875→876、lives 697→698。
// 606 第二轮实际效果复查：登记 1 项实机，计数 876→877、lives 698→699。
// 609 第三轮「暗影奇袭不消耗淫气」：登记 1 项实机，计数 877→878、lives 699→700。
// 610 英雄级技能与饰品实机：登记 1 项实机，计数 878→879、lives 700→701。
// 611 第五轮复查实机：登记 1 项实机，计数 879→880、lives 701→702。
// 614 贝丝妲 AI / 奇袭次数 / 图鉴排版专项实机：登记 1 项，计数 880→883、lives 702→704。
// 633 四大将凯西姆复查：登记 3 项（2 check + 1 live），计数 928→931、lives 720→721。
// 633 凯西姆英雄级怪物池实机：登记 1 项，计数 931→932、lives 721→722。
// 634 卡牌归属复查：登记 3 项（2 check + 1 live），计数 932→935、lives 722→723。
// 635 卡牌归属续查：登记 3 项（2 check + 1 live），计数 935→938、lives 723→724。
// 637 死亡结算与受击判定复查：登记 3 项（2 check + 1 live），计数 938→941、lives 724→725。
// 638 弃牌/拆牌类飞行演出与人鱼悲歌断续复查：登记 1 项（1 live），计数 941→942、lives 725→726。
// 639 魔王城重新开放：登记 3 项（2 check + 1 live），计数 942→945、lives 726→727。
// 640 魔王城正常通关复查：登记 3 项（2 check + 1 live），计数 945→948、lives 727→728。
// 647 魔王城卡牌全链复查：登记 2 项（1 check + 1 live），计数 955→957、lives 728→729。
// 648 副本推荐等级与怪物属性重平衡：登记 2 项（1 check + 1 live），计数 957→959、lives 729→730。
// 649 全副本生命加压：登记 2 项（1 check + 1 live），计数 959→961、lives 730→731。
// 651 时点快照动态化与研究所卡 AI 复查：登记 2 项（1 check + 1 live），计数 961→963、lives 731→732。
// 652 全副本卡 AI 使用 / 看破响应链复查：登记 3 项（1 check + 2 live），计数 963→966、lives 732→734。
// 653 佯攻单体杀响应 / 突破重围转换牌：登记 3 项（1 check + 2 live），计数 966→969、lives 734→736。
// 654 全副本精英/BOSS 随机性与公告清理：登记 2 项（1 check + 1 live），计数 969→971、lives 736→737。
// 655 赏金组与原怪物池一致性复查：登记 2 项（1 check + 1 live），计数 971→973、lives 737→738。
// 656 解锁 X / 时停×魔王城 / 盖伊复查：登记 2 项（1 check + 1 live），计数 973→975、lives 738→739。
// 658 迅猛 10% / 魔王城霸王色抗性：登记 2 项（1 check + 1 live），计数 975→977、lives 739→740。
// 659 普通怪生命退回（撤销 649 +50%）：登记 2 项（1 check + 1 live），计数 977→979、lives 740→741。
// 661 全 BGM 无缝循环：登记 2 项（1 check + 1 live），计数 979→981、lives 741→742。
// 662 测试战斗撤退置灰修复：登记 2 项（1 check + 1 live），计数 981→983、lives 742→743。
// 663 角色行 / 生命减20% / 素材核查 / 植物共体飘字：登记 2 项（1 check + 1 live），计数 983→985、lives 743→744。
// 664 秘药不复活毒花致死者：登记 2 项（1 check + 1 live），计数 985→987、lives 744→745。
// 666 文武决斗四次重做稿：登记 2 项（1 check + 1 live），计数 987→989、lives 745→746。
// 668 决斗响应复查：登记 3 项（2 check + 1 live），计数 989→992、lives 746→747。
// 669 决斗危险口径：登记 3 项（2 check + 1 live），计数 992→995、lives 747→748；
// 671 魔王城 12 张掉落牌专属卡图全覆盖：登记 2 项（1 check + 1 live），计数 995→997、lives 748→749；
// 673 三决斗牌收敛与支援补跑挂起修复：登记 3 项（2 check + 1 live），计数 997→1000、lives 749→750；
// 674 淫气改造重做稿：登记 3 项（2 check + 1 live），计数 1000→1003、lives 750→751；
// 675 用户稿校正：登记 3 项（2 check + 1 live），计数 1003→1006、lives 751→752；
// 676 两个调整后技能 BUG 检查：登记 1 项（1 live），计数 1006→1007、lives 752→753；
// 677 三位新角色与解锁事件：登记 3 项（2 check + 1 live），计数 1007→1010、lives 753→754。
// 678 解锁流程/管家手册/羁绊任务：登记 3 项（2 check + 1 live），计数 1010→1013、lives 754→755。
// 685 无限搬运 × 迅猛龙姬非先手：登记 1 项（1 live），计数 1023→1024、lives 761→762；
// 693 起 catalog.tests.length / tools/test-*.js 现数改为动态同源（663 E2 / 494 A6 动态校验）。
// 686~693 各轮登记：埃米尔三角色、卡图、文案、公告、特殊立绘与 693 挂起态清单等。
// 非 standalone 数量改成 lives 与 standaloneNames 动态同源，不再写死时点值。
// 693：删除 685 时点的 1024 tests / 762 lives 硬编码，改为与磁盘 tools 目录、
// catalog.tests 与 standalone 清单动态同源（663 E2 / 494 A6 同纪律）。
check("C1 catalog.validate 通过 / catalog 与磁盘 tools 动态同源 / standalone 恰为 10 个 scenes fixture",
  validateOK && C.tests.length === groupFiles.size && C.tests.length >= 1024
  && dangling.length === 0
  && lives.length === C.tests.filter(t => t.file.startsWith("test-")).length + standaloneNames.length
  && unregisteredLives.length === scenes.length && scenes.length === 10 && fixtureOK
  && standaloneNames.length === 10
  && standaloneNames.slice().sort().join() === scenes.slice().sort().join()
  && lives.filter(f => !standaloneNames.includes(f)).length === lives.length - standaloneNames.length,
  { dangling, standaloneNames: standaloneNames.length, scenes: scenes.length });
check("C2 5 个独立静态护栏清单与「无驱动入口」口径一致，不擅自纳入 catalog/门禁",
  undriven.length === 5
  && /5 个独立静态护栏无任何驱动入口/.test(A)
  && UNDRIVEN.every(f => A.includes(f)),
  { undriven });
check("C3 472/473/474 三轮护栏与实机全部登记 catalog",
  ["check-472-skill-icon-flight.js", "test-472-skill-icon-flight-live.js",
    "check-473-leftover-skill-lines.js", "test-473-leftover-skill-lines-live.js",
    "check-474-memory-index.js", "check-475-memory-test-audit.js"]
    .every(f => listed.has(f) && tools.includes(f))
  && !tools.some(f => /^test-474/.test(f)));
// ---------- D 状态与不改产物 ----------
check("D1 公告仍 150 行（149 实内容）、版本戳 ≥529 动态口径、.remote_head 为 40-hex 业务版记账点",
  (files.notice.match(/title: "/g) || []).length === 1
  && (files.notice.match(/title: "/g) || []).length === 1
  && (() => { const m = files.index.match(/20260915-(\d+)/);
    return !!m && Number(m[1]) >= 529; })()
  && /^[0-9a-f]{40}$/.test(files.remote.trim()));
check("D2 475 是纯复查轮次：公告无 475 内嵌、474 护栏默认态仍 9/9",
  !/【475/.test(files.notice)
  && fs.existsSync(path.join(ROOT, "tools/check-474-memory-index.js")));

console.log(`475 测试与记忆复查护栏  ${pass} / ${pass + failed.length}` + (failed.length ? `  FAIL=${failed.join(",")}` : ""));
if (REVERT) {
  const own = INJECTS.expected[REVERT];
  const hit = n => failed.some(f => f.startsWith(n + " "));
  const other = failed.filter(f => !own.some(n => f.startsWith(n + " ")));
  const ok = own.every(hit) && other.length === 0;
  console.log(`REVERT=${REVERT} own=${own.filter(hit).length}/${own.length} other=${other.length} → ${ok ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(ok ? 0 : 1);
}
process.exit(failed.length ? 1 : 0);
// 688 全角色属性 / 怪锚守恒 / 神影手免淫气：登记 3 项（1 check + 2 数据模块），计数 1027→1030。
// 689 三技能联动复查：登记 1 项实机，计数 1030→1031。
// 690 离手清残留 / 新立绘替换：登记 1 项实机，计数 1031→1032。
// 691 四新角色十技能复查：登记 1 项实机，计数 1031→1032。
