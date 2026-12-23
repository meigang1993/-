// 479 魔王城设计稿 · 静态护栏 + REVERT 反向矩阵
// 用法：node tools/check-479-demon-castle-design.js [REVERT=<key>]
// 口径：设计稿参数、合规改写台词逐句白名单、入口锁定、未落运行时、四处同步。
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  design: read("docs/reference/魔国首都布兰迪克-魔王城设计.md"),
  skeleton: read("docs/original/demon-castle-brandik.md"),
  agents: read(".ohmyagent/AGENTS.md"),
  diary: read("docs/开发日记.md"),
  settings: read("docs/original/game-settings.md"),
  future: read("src/original/data-future-dungeons.js"),
  notice: read("src/original/update-notice-recent.js"),
};
const INJECTS = require("./check-479-injects.js");
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](files);
}
let pass = 0; const failed = [];
const check = (name, ok, detail) => {
  if (ok) pass += 1; else failed.push(name.slice(0, name.indexOf(" ") + 1) || name);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 200)}` : ""));
};
const D = files.design, S = files.skeleton;
// ---------- A 参数 ----------
check("A1 18 层 / 第1层起点 / 第18层BOSS / 篝火固定BOSS前 / 1~4只怪 ABCD",
  /\| 层数 \| 18 层 \|/.test(D) && D.includes("第 1 层") && D.includes("第 18 层")
  && D.includes("固定在 BOSS 前节点") && D.includes("1 至 4 个普通怪物")
  && D.includes("A / B / C / D") && D.includes("rand(1, 4, state)")
  && D.includes("pickRepeatable") && D.includes("withLabels"));
check("A2 30 级 / 成长+40% / 经验6倍 / 金币按研究所 230",
  /\| 等级上限 \| 30 级 \|/.test(S) && /\| 属性成长 \| 增加 40% \|/.test(S)
  && /\| 战斗胜利经验 \| 6 倍 \|/.test(S) && D.includes("提高至 30 级")
  && D.includes("增加 40%") && D.includes("6 倍") && D.includes("`goldMultiplier: 230`")
  && D.includes("10880"));
check("A3 解锁：首次通关天日国鹰7研究所·冒险级回大厅触发、走既有事件范式",
  D.includes("首次通关**天日国鹰7研究所·冒险级**后，回大厅触发解锁事件")
  && D.includes("tenri-institute-unlock-events.js") && D.includes("UnlockEventProgress.ids"));
// ---------- B 合规改写台词（逐句白名单，不录入原稿表述） ----------
const WANTED = [
  "1. 贝丝妲：罗卡尔，是时候跟艾恩做个了解了，你准备我们攻打魔王城",
  "2. 罗卡尔：妈妈，你是认真吗？",
  "3. 贝丝妲：你因为我开玩笑，如果不主动出击，他们还会找我们麻烦，我只想问问艾恩",
  "4. 罗卡尔：好吧，妈妈我知道了。等事情结束，我想好好陪您吃顿饭。",
  "5. 贝丝妲：好，宝贝。打完这一仗，妈妈哪儿都不去，就在家等你。",
];
const block = D.slice(D.indexOf("### 解锁剧情台词"), D.indexOf("## 六、普雷希状态流转"));
const lines = block.split("\n").filter(l => /^\d+\. /.test(l));
check("B1 台词块恰好 5 句且逐句等于合规改写白名单",
  lines.length === 5 && lines.every((l, i) => l === WANTED[i]), lines);
check("B2 改写口径与内容规范：呼应结构、唯一可落地版本、不复述不留档",
  D.includes("合规改写版，共 5 句") && D.includes("保留「事情结束之后」与")
  && D.includes("唯一可落地版本") && D.includes("不录入任何设计文件")
  && D.includes("docs/original/r18-art-policy.md") && S.includes("逐句白名单锁定")
  && S.includes("成年角色、完整服装")
  && block.includes("等事情结束，我想好好陪您吃顿饭")
  && block.includes("妈妈哪儿都不去，就在家等你"));
// ---------- C 入口锁定与未落运行时 ----------
check("C1 入口暂时锁定不开放、原因是没有设计怪物、开放时成对删 devLocked",
  D.includes("**副本入口暂时锁定不开放，因为没有设计怪物。**")
  && S.includes("入口暂时锁定不开放，因为没有设计怪物")
  && D.includes("`devLocked` / `devHint`") && D.includes("成对删除")
  && S.includes("成对删除 `devLocked` / `devHint`"));
check("C2 机械工厂临时怪物池占位、正式池待办、管家手册同步口径",
  D.includes("**魔国机械工厂临时怪物池**") && S.includes("以**魔国机械工厂临时怪物池**占位")
  && D.includes("不得混入正式掉落与讨伐目标") && D.includes("管家手册同步")
  && S.includes("按 mission 自动纳入，不另建平行清单"));
check("C3 普雷希临时锁定保留等级与强化、首次通关魔王城后自动重新解锁",
  D.includes("暂时锁定**：保留等级与属性强化，已在队伍里将消失")
  && D.includes("首次通关魔王城后**自动重新解锁**") && D.includes("不是角色删除")
  && S.includes("自动重新解锁，等级与属性强化不重置"));
// 594 因副本未完成再次回锁入口；剧情标记照常写、devLocked 守卫全部生效；
// 479 设计稿轮次「不改动 publish/、公告与版本戳」的历史事实仍成立。
check("C4 479 为纯设计稿轮次；481 骨架期演进；639 入口重新开放（devLocked 成对去掉）",
  !files.notice.includes("【628 四项复查 / 公告清理】") && D.includes("不改动 `publish/`、公告与版本戳")
  && S.includes("运行时数据表与 bundles 均未改动")
  && files.future.includes('id: "demon_castle"')
  && !files.future.includes("devLocked: true,") && files.future.includes("639 副本做完")
  && files.future.includes('requiresFlag: "demonCastleUnlocked"')
  && files.notice.includes("window.UpdateNoticeRecent = [{ title:"));
// ---------- D 四处同步 ----------
check("D1 AGENTS 479 条目 / 开发日记 §479 / 英文契约 479 canonical",
  files.agents.includes("- **479 魔王城设计稿")
  && files.diary.includes("## §479 魔王城设计稿")
  && files.settings.includes("479 demon castle design draft (canonical)"));
check("D2 骨架文件参数表与复用代码表齐备、设计稿互引",
  S.includes("| 能力 | 复用位置 |") && S.includes("`dungeon-enemies.js`")
  && S.includes("`CharacterProgression.dungeonExpMultiplier`")
  && S.includes("docs/reference/魔国首都布兰迪克-魔王城设计.md")
  && D.includes("复用的既有副本代码") === false);
const red = failed.map(f => f.trim());
console.log(`\n479 魔王城设计稿护栏  ${pass} / ${pass + failed.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const ok = want.length > 0 && red.length === want.length && want.every(w => red.includes(w));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want.join(", ")}]`);
  if (!ok) process.exitCode = 1;
} else if (failed.length) process.exitCode = 1;
