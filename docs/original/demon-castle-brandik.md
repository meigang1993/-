# 魔国首都布兰迪克：魔王城（479 设计稿 · 入口未开放）

## 当前状态

**设计稿阶段，副本入口暂时锁定不开放，因为没有设计怪物。**
本文件只登记参数与复用口径，不代表已落地实现：`publish/`、公告、版本戳、
运行时数据表与 bundles 均未改动。完整设计稿见
`docs/reference/魔国首都布兰迪克-魔王城设计.md`。

## 背景

贝丝妲向魔后艾恩寄出挑战书，艾恩接受并号召魔王军四大将普雷希、盖伊、
凯西姆、玛薇卡等魔国最高战力迎战。普雷希属于迎战一方，
因此本副本解锁后她会暂时离队，首次通关魔王城后自动重新解锁。

## 复用的既有副本代码

| 能力 | 复用位置 |
| --- | --- |
| mission 聚合 | `data-future-dungeons.js` → `GameData.missions` |
| 敌人池挂载 | `data-world.js` 的 `GameData.enemies` |
| 18 层随机节点生成 | `dungeon-map.js` 的 `fixedRandomLayers` |
| 1~4 只怪 + ABCD 编号 | `dungeon-enemies.js` 的 `rand` / `pickRepeatable` / `withLabels` |
| 难度缩放 | `GameData.scaleEnemyStats` / `difficulties` |
| 金币倍率 | `GameEconomy.missionRewards`（按研究所口径调整） |
| 战斗经验倍率 | `CharacterProgression.dungeonExpMultiplier` |
| 等级上限 / 成长 | `CharacterProgression.maxLevel` / `growthScale` |
| 解锁剧情范式 | `tenri-institute-unlock-events.js` 的 pending → modal → ServerCore |
| 事件白名单 | `UnlockEventProgress.ids` / `LocalCoreEventOps` |
| 对话渲染 | `AdvDialogue` + `AdvDialogue.cast` |
| 管家手册 / 讨伐 / 悬赏 | 按 mission 自动纳入，不另建平行清单 |

入口锁定期间以**魔国机械工厂临时怪物池**占位；正式怪物设计完成后替换，
占位池不得混入正式掉落与讨伐目标。

## 参数

| 项 | 魔王城（设计稿） | 研究所（现行参照） |
| --- | --- | --- |
| 副本 id | `demon_castle`（拟定） | `tenri_institute` |
| 层数 | 18（第 1 层起点、第 18 层 BOSS） | 14 |
| 篝火 / 休整 | 固定在 BOSS 前节点 | 第 13 层 |
| 等级上限 | 30 级 | 25 级 |
| 属性成长 | 增加 40% | 提高 30%（`growthScale: 1.3`） |
| 战斗胜利经验 | 6 倍 | 5 倍 |
| 金币 | 按研究所调整 | `goldMultiplier: 230` |
| 解锁方式 | 首次通关天日国鹰7研究所·冒险级回大厅触发 | 普雷希与米尔尤拉解锁后首次通关废墟沙城·冒险级 |
| 入口 | **暂时锁定不开放（无怪物设计）** | 已正式开放（无 `devLocked`） |

30 级经验曲线延续「每级所需经验按 +40 等差递增」末段规律，从 25 级 10880 递推。

## 解锁剧情台词

共 5 句，贝丝妲与罗卡尔的出征前对话。末尾两句按内容规范改写为
「等事情结束，好好陪您吃顿饭」/「打完这一仗，妈妈就在家等你」的家庭约定，
保留原稿的呼应结构与角色语气；改写版本由 `check-479-demon-castle-design.js`
逐句白名单锁定，原始表述不录入任何仓库文件。

## 普雷希状态流转

- 副本解锁后：暂时锁定，保留等级与属性强化，已在队伍里将消失。
- 首次通关魔王城后：自动重新解锁，等级与属性强化不重置。
- 这是临时状态流转而非角色删除，走既有角色解锁链，不新建存档字段。

## 开放条件

正式怪物表（普通 / 精英 / 领主）与自有敌人池分支完成后，
按研究所 338 的既有做法成对删除 `devLocked` / `devHint`，
同步管家手册、悬赏生成、讨伐目标、测试战斗选怪与公告后再开放入口。

## 内容规范

全部对白与文案遵守 `docs/original/r18-art-policy.md`：成年角色、完整服装、
明确环境，不做亲密关系或生育指向的描写。

## 481 骨架落地状态

设计稿已落地为骨架实现（入口仍锁定）：

| 项 | 落点 |
| --- | --- |
| mission | `data-future-dungeons.js` 的 `demon_castle`（18 层 / devLocked / requiresFlag） |
| 临时池 | `dungeon-enemies.js` 的 `poolFor` + `demonCastleEnemies`，不新增 enemies key |
| 金币/经验 | `economy-config.js` 230、`character-progression.js` 6 倍 |
| 解锁事件 | `demon-castle-unlock-events.js`（hall bundle 登记），9 处接线 |
| 入口守卫 | 既有 8 处 devLocked 守卫零改动且生效 |

**未动**：全局 `maxLevel` 25 / `growthScale` 1.3、普雷希状态流转、正式怪物表、
立绘 / BGM / 掉落 / 饰品、`devLocked` 删除。这些全部属于正式开放轮次。

