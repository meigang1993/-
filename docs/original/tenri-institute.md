# 天日国鹰7研究所（338 正式开放）

## 背景

天日国南都海域有个无人小岛，天日国政府在这个小岛上建了个秘密研究所。
橘千樱想去收集拥鹰派罪证，调查英雄学院学生不知所踪的真相。

## 当前状态（380 复核）

副本已全部落地并**正式开放入口**：`devLocked` / `devHint` 已删除，大厅不再显示
「未开发完成」；剧情解锁事件写入 `tenriInstituteUnlocked` 后即可从别墅出征。
管家手册、悬赏生成、讨伐目标与测试战斗选怪均按第 5 个正式副本自动纳入。

- 怪物表：自有 **8 只正式怪** = 4 普通 + 2 精英（杰明 / 帕琦琦）+ **2 领主**（夏娃重刃 / 被合体的食尸鬼少女们）；347 补入第二位领主，349 对 8 只怪重平衡（普通级新值见 `docs/05`、`docs/12` 与 `src/original/data-tenri-institute-enemies.js`）。
- 素材：副本专属无缝 BGM、8 张立绘、337 两张掉落卡图 + 347 两张新卡图 + 【大便】状态牌卡图全部接入；347 删除原始 zip，348 删除 14 个解压素材与 3 份素材清单，SHA 自洽校验由护栏完成。
- 掉落 / 饰品 / 悬赏组合：按 `type=boss` + 掉落注册自动纳入，无需另行维护；371 起赏金强制节点与正常池同组合、零静默回退。
- **不再借用废墟沙城怪物池**：11-21 骨架期的临时指向已彻底删除，
  `ruins_sand_city` 与 `tenri_institute` 两个敌人池运行时 0 重叠（338 实机比对，380 复核仍 8 : 9 零重叠）。

> **修订记录**：本段在 338 时写「7 只怪 / 1 领主 / 7 张立绘」，347~349 后按当前口径改写；338 原文见远端历史提交。按 §336 纪律，历史条目一律保留原文、只追加修订尾注。

## 380 入口与随机性复核（2026-12-04）

- **入口**：废墟沙城·冒险级真实通关 → 回大厅自动弹「出发前夜」剧情 → 点「各自准备，明天出发」写入 `tenriInstituteUnlocked` → 不注入任何 flag 真实点击出征面板入口 → `view=dungeon`、`missionId=tenri_institute`、**14 层**，`requiresFlag` / `devLocked` 守卫全放行。端到端实机 34/34、解锁按钮 36/36、讨伐 / 管家手册链路 19/19。
- **BOSS 随机**：`tenriEnemies` 的 `sample(choices, state)` 在「夏娃单人」与「无垢+被合体少女+无垢」两组间等概率；普通级与英雄级各 600 个确定性种子均为 304 : 296，零池外 id、同 seed 结果一致。
- **精英随机**：「杰明单挑」与「防爆队+帕琦琦+突击队」两组等概率，普通级 / 英雄级各 600 种子同为 304 : 296；12 个随机种子的真实 14 层路线里 BOSS 与精英均出现两种变体。

## 复用的既有副本代码

| 能力 | 复用位置 |
| --- | --- |
| mission 聚合 | `data-future-dungeons.js` → `GameData.missions` |
| 敌人池挂载 | `data-world.js` 的 `GameData.enemies` |
| 14 层节点生成 | `dungeon-map.js` 的 `fixedRandomLayers` |
| 怪物随机组合 | `dungeon-enemies.js` 的 `enemiesFor` |
| 难度四档缩放 | `GameData.scaleEnemyStats` / `difficulties` |
| 金币倍率 | `GameEconomy.missionRewards` |
| 战斗经验倍率 | `CharacterProgression.dungeonExpMultiplier` |
| 解锁剧情范式 | `orc-unlock-events.js` 的 pending → modal → ServerCore |
| 对话渲染 | `AdvDialogue` + `AdvDialogue.cast` |
| 事件白名单 | `UnlockEventProgress.ids` / `LocalCoreEventOps` |

## 参数

| 项 | 值 |
| --- | --- |
| 副本 id | `tenri_institute` |
| 层数 | 14（第 7 层宝箱、第 13 层休整、第 14 层 BOSS） |
| 等级上限 | 25 级 |
| 属性成长 | 提高 30%（`CharacterProgression.growthScale`） |
| 强化次数上限 | 每项 70 次 |
| 战斗胜利经验 | 5 倍（`dungeonExpMultiplier`） |
| 莉莉丝元 | 按废墟沙城调整（`goldMultiplier: 230`） |
| 解锁方式 | 普雷希与米尔尤拉已解锁后，首次通关废墟沙城·冒险级回大厅触发剧情 |
| 入口 | 已正式开放（无 `devLocked`）；剧情标记 `tenriInstituteUnlocked` 解锁后出征 |

## 解锁剧情台词

共 9 句，橘千樱与罗卡尔对话，涉及魔族特务 / 内鬼、艾尔拉娜、
安洁莉卡与魔后勾结、贝丝妲「不能说的计划」等线索。
台词按策划原文录入（`tenri-institute-unlock-events.js` 的 `LINES`），
原文「那我也准备一提」未作改字。
