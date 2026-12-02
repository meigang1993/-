# 天日国鹰7研究所（338 正式开放）

## 背景

天日国南都海域有个无人小岛，天日国政府在这个小岛上建了个秘密研究所。
橘千樱想去收集拥鹰派罪证，调查英雄学院学生不知所踪的真相。

## 当前状态（338）

副本已全部落地并**正式开放入口**：`devLocked` / `devHint` 已删除，大厅不再显示
「未开发完成」；剧情解锁事件写入 `tenriInstituteUnlocked` 后即可从别墅出征。
管家手册、悬赏生成、讨伐目标与测试战斗选怪均按第 5 个正式副本自动纳入。

- 怪物表：自有 **7 只正式怪** = 4 普通 + 2 精英（杰明 / 帕琦琦）+ 1 领主（夏娃重刃）；
- 素材：副本专属无缝 BGM、7 张立绘、两张 337 掉落卡图全部接入；
- 掉落 / 饰品 / 悬赏组合：按 `type=boss` + 掉落注册自动纳入，无需另行维护；
- **不再借用废墟沙城怪物池**：11-21 骨架期的临时指向已彻底删除，
  `ruins_sand_city` 与 `tenri_institute` 两个敌人池运行时 0 重叠（338 实机比对）。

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
