# OhMyAgent 项目记忆入口(每次会话自动加载)

本文件由本环境(.ohmyagent/AGENTS.md)在每次会话启动时自动读取。
仓库根目录的 `AGENTS.md` 是给游戏工作室工具链用的项目入口,本环境不会自动加载,内容不要重复维护。
本文件只放"路由 + 必须一开始就知道的约束",细节一律进 `docs/` 体系,避免双份事实。

## 项目是什么

- 游戏工作室 Game Studio 项目 `2971485` 的**纯静态 HTML5 卡牌/战斗游戏** + 大型 QA 工具链。
- `publish/` = 已构建的线上运行时(入口 `publish/index.html`);`src/original/` = 开发期模块化源码(约数百个 JS);工具链把 `src/original/` 打成 `publish/bundles/*.min.js`。
- 硬约束:禁止服务器/端口/后端框架;横屏为主、基线 1280x720;`publish/` 下路径全 ASCII 且无空格;运行时 JS **≤189 行**(`tools/check-static.js` 判定 ≥190 一律拆分,见下方 316 安全拆分纪律;旧口径「≤200 行」已作废)。
- Git:远端 `origin` = https://github.com/meigang1993/- ;默认分支 **`main`**(2026-09-12 由中文分支名改名,见 `docs/开发日记.md` §33)。`core.hooksPath=.githooks`(git 保存守卫)。推送走 GitHub git data API + 持久卷 `.secrets/github_token` 的 PAT;账号密码 Basic Auth 已被 GitHub 拒绝(401),勿再用。

## 每次动代码前的必读路由(摘自根 AGENTS.md)

- 改任何文件前先读 `docs/project-rules.md`。
- 用 `docs/README.md` 选择任务对应文档。
- 改原版 publish 的角色/敌人/卡牌/遗物/地牢/战斗规则/奖励/UI 文案/世界观/存档/视觉 → 先读 `docs/original/game-settings.md` 对应章节。
- 增删原版模块/搬逻辑/改 bundle/facade → `docs/original/architecture.md`。
- 改异步战斗/结算/存储/动画/媒体加载/重渲染 → `docs/original/known-risks.md`。
- 改界面构成/导航/交互态/滚动/视觉/美术 → `docs/original/interaction-visual-reference.md`。
- 用 dzmm/KV/加载态/completions/分享/工作坊/serverless → `docs/original/platform-runtime.md`。
- 验证策略 → `docs/original/qa-workflow.md`;视觉 → `art-bible.md`。

## 记忆(文档)文件索引

| 文档 | 管什么 |
| --- | --- |
| `docs/project-rules.md` | 全仓约束/优先级/保存工作流 |
| `docs/original/game-settings.md`(~200KB) | 精确数值、内容、经济、文案、存档、动画、视觉行为 |
| `docs/original/architecture.md` | publish 源码归属、bundle、facade、运行时边界 |
| `docs/original/known-risks.md` | 运行时与浏览器防御契约 |
| `docs/original/qa-workflow.md` | 最小化验证与保存策略 |
| `docs/original/art-bible.md` / `game-design.md` / `interaction-visual-reference.md` / `platform-runtime.md` / `r18-art-policy.md` | 视觉/设计/交互/平台/成人内容策略 |
| `docs/original-runtime-freeze.json` | 机器可读运行时冻结契约(工具链依赖) |
| `docs/deepseek-rebuild/01~08` | 重构期设计文档(另一视角,改动前可对照) |
| `docs/开发日记.md` | 更新流水日志:每次变更(新建/修改/删除/提交/决策)必追加一条 |
| `docs/开发日记.md` §17 | **跨 AI 协作硬约束:scripts/ 边界、Git 保存规范、密钥传递方式、bundle 全量比对、删除前先核实** |
| `docs/reference/` | **权威数值/素材快照**：废墟沙城怪物属性清单、怪物设计文档；研究所立绘与BGM素材清单(md+csv) **348 已清理**（素材已逐字节接入 `publish/assets/`，SHA 自洽由护栏校验，原包可从远端历史提交取回）；设计稿与实现冲突时以源码为准 |

## 跨 AI 协作硬约束(写入前必读)

本仓库同时有多个 AI 接手(本地容器 + 远端)。**任何写入前先读
`docs/开发日记.md` §17**,其中规定:

- `scripts/save.sh` / `save-checkpoint.sh` **仅限容器环境**:需
  `CONTAINER_SECRET`、`PROVISIONING_GENERATION`、`PROVISIONING_TOKEN` 三个变量,
  并请求 `http://localhost:3005/git/save`。**禁止伪造变量**,**禁止**用
  `-H "...: $SECRET"` 传密钥(脚本已用 `curl -K -` 正确实现,不要改坏)。
- `scripts/verify.sh` / `verify-exhaustive.sh` / `test-offline.sh` 本地可跑。
- **本地验证 ≠ G 保存成功**。流程:`npm run build:bundles` → `npx playwright test`。
  保存失败必须如实报失败原因,不得声称"已同步/已发布"。
- 改 `src/original/*.js` 后必须**全量比对所有 bundle 的 blob sha** 再提交
  (曾漏提交 `startup.min.js`)。
- 删除请求:**先查文件树确认路径存在再动手**,删除不可逆。
  (曾要求删 `GGGG/`,实测 1059 条目零命中,未执行。)

记忆纪律:改规则时先改实现、再更新对应规范文档;代码与文档冲突视为 bug 并调和,不要静默二选一。

## DeepSeek 重制交接笔记(docs/ 根目录 .txt)

中文交接资料(2026-09,交接对象 DeepSeek 重制)。事实与 `docs/original/`、`docs/deepseek-rebuild/` 大量重叠;改动相关领域时两边保持一致,以 canonical 文档为权威。`07-UI描述.txt` 与 `08-界面布局.txt` 原本是同一份的重复拷贝,已删 08 保留 07。标注“最新”的三篇是更新修订版。

| 文件 | 内容 |
| --- | --- |
| `01-完整项目.txt` | 产品定位(魅魔杀,成人 18+,1280x720,键盘鼠标) |
| `02-游戏结构.txt` | 运行环境与架构(纯静态/沙箱 iframe/ASCII 路径) |
| `03-角色与角色技能.txt` | 26 名正式角色及技能、数值规则 |
| `04-卡牌.txt` | 卡牌系统分类与规则 |
| `05-怪物与怪物技能与饰品.txt` | 怪物 33 只(正式24+废墟沙城9)与饰品 30 个 |
| `06-副本.txt` | 正式副本 5 个(机械工厂/水下列车/兽人地下城/废墟沙城/天日国鹰7研究所);研究所 338 起已正式开放入口,自有 7 只怪,不再借用废墟沙城池 |
| `07-UI描述.txt` | UI 总风格、24 屏说明、战斗六带布局、弹窗层级与关闭顺序 |
| `09-开发风险.txt` | 18 类开发风险与防御 |
| `10-开发规则与DZMM规则.txt` | 静态规则/沙箱/DZMM SDK/音频/构建版本管理 |
| `11-素材引用.txt` | 素材文件名 → 角色/用途 引用清单 |
| `12-新副本素材-废墟沙城.txt` | 废墟沙城(ruins_sand_city)素材与数据(已接入正式地图) |
| `13-新角色引用-亚缇娜与玛利亚.txt` | data-new-characters 未完成角色,不纳入重制范围 |
| `离线开发与风险.txt` | 离线版定位、双模式存档、风险与测试清单 |
| `亚缇娜与玛利亚设计最新.txt` | 亚缇娜(狙击手)与玛利亚 最新设计 |
| `安洁莉卡技能重制.txt` | 安洁莉卡技能 bug 修复后重做方案(最新) |
| `废墟沙城怪物设计最新版本.txt` | 废墟沙城 15 层副本设定最新版 |

## 开发日记(每次更新必写)

- 文件:`docs/开发日记.md`。
- 纪律:每次发生文件**新建/修改/删除**、代码改动、git 提交或影响项目的决策,都必须在该文件末尾追加一条:日期 → 变更摘要 → 新建/修改/删除的文件路径清单(仓库相对路径)→ 提交 hash。**与游戏项目无关的更新(本机工具/环境安装、系统改动等)一律不写入。**
- 流水事实进开发日记;本文件与 docs 索引只做路由/规则,不重复记流水。
- 2026-11-24 补记:开发日记此前停在 2026-10-06,已补 § 阶段性汇总(248~264),逐项文件清单以 `git log` 记账提交与各轮回执为准。

## 测试与 QA

两层测试,入口都在 package.json / tools:
- 逻辑测试:`node tools/run-qa.js`(聚合器;`list` / `focus` / `logic` / `quick`),scripts 有 `npm run test:*`、`check:*` 一整套。
- 浏览器测试(Playwright):`tests/*.spec.js` + `*.scenario.js` + `helpers/`;跑 `node tools/run-browser-tests.js`。
- `scripts/` **现存在 5 个脚本**(save.sh / save-checkpoint.sh / verify.sh / verify-exhaustive.sh / test-offline.sh),仍是容器专用胶水:需 `CONTAINER_SECRET` 等三个变量并调用 `http://localhost:3005/git/save`。本环境该服务不可达、变量未注入,按 §17 **不伪造变量、不尝试调用**;推送改用 GitHub API,勿把 API 成功说成 G 保存成功。
- 运行依赖:`npm run build:bundles` / `check:core` / `check:lines` / `check:bundles` / `lint:js|css|html` 在当前环境**可直接运行**(terser、playwright 已就位,lint 由 `tools/` 封装);不要假定「必须 npm install 才能验证」。
- 守则:改动后只跑受影响范围的聚焦测试,未经用户要求不要跑全量。

## 当前状态指针(只给指针不记流水)

- **远端**: `main` = `93a72090fbf690e3564bae0bf6d8f97d651c4ccb`(380 记账版,父 `3f55eff1` / 380 业务版)。331~380 各轮推送回执见下方条目与 `docs/开发日记.md` §331~§380;331 时「334/335/336 尚未推送」是当时状态,已被后续推送覆盖。按「推送流程(用户 329 轮明确要求)」,是否推送由用户决定,不得自动 `git push`。
- **本地**: 以 `git log -1` / `git status` 为准;本轮收口后工作树应 clean。`.remote_head` 只在推送成功后更新,推送前不动。
- **版本戳**: `publish/index.html` 里的 `game-build` 由 `build-publish-bundles.js` 按源码指纹自动升版,与文档轮次标签(§336 等)常有差值,**以产物内实际值判断版本**,别写死历史数字(380 版现值 `20260915-380`)。
- **deliveries/**: 在仓库外层工作区 `/data/workspace/deliveries/`(不随仓库推送);当前仅有 342 版整包与 `app.asar`,**380 未出包**。331 及更早回执里提到的 zip / asar 是当时环境快照。要分发须按当前源码重新出包。
- **推前 / 推后**: 推前 `check:all` 7/7 + lint js/css/html + 护栏默认态 + REVERT 矩阵 + 关键浏览器实机;推后三通道校验(全树 blob SHA / contents 逐字节 / codeload 归档),再补本地记账提交。完整流水一律进 `docs/开发日记.md`,本文件不复述。

- **研究所两精英**: 【魔王军枪炮师杰明】与【影眼组幻梦师帕琦琦】的数值 / 技能 / 饰品口径见 `docs/05`、`docs/12` 与 `docs/reference/`;相关易错点分散在 308 / 310 / 312~336 条目,改杰明或帕琦琦前先按主题检索本文件再动手。

## 会话备忘(2026-09-07)

- 已 `git init`(分支 `魅魔杀`)并完成首次上传:提交 `55f7f0d`(1009 文件,Initial upload of the complete project),强推覆盖远端空提交后 tip 一致,已设置上游跟踪 `origin/魅魔杀`。 (该分支已于 2026-09-12 改名为 `main`,见 §33;本条为 2026-09-07 历史事实,保留原文。)
- 为绕过不稳定网络,仓库级已配置 `http.postBuffer=524288000`、`http.version=HTTP/1.1`(可随时移除)。
- 提交身份(仓库级):`meigang1993` / `322323265+meigang1993@users.noreply.github.com`。
- `.ohmyagent/settings.json`(工具生成的权限配置)不入库;`.ohmyagent/AGENTS.md` 建议入库随项目走。
- 未跟踪/被忽略:`GGGG/`(项目 .gitignore 排除)、`.ohmyagent/` 工具产物等。
- **杰明两张掉落牌(309,易错点)**:①【支援】按刘备【仁德】口径「**使用后**选牌 → 指定角色」:点击【支援】即走标准 `useCard` 把牌用掉(离手 / 进弃牌堆 / 使用战报 / 过看破响应),`startSupportHandoff` 打 `_supportHandoff` 让 effect resolver 只设 `battle.supportHandoff`,**绝不能**再挂 `selectedCardIndex` 出「确定 / 取消」界面;`supportChoice` 不得接进 `needsHandChoice`/`needsSingleHand`;挂起后点手牌只切 `supportCardIndex`,点**其他**存活队友由 `resolveSupportHandoff` 直接交出(与半魅魔血/新月之歌/战斗演练同构)。②**角色间交牌事件字段是 `fromUid/fromSide/toUid/toSide`**,写 `uid/side` 会让 `avatarEnd` 静默退化到公共区、敌方接收样式失效,零报错极难查;还要带 `_pendingDraw` / `stolenFromUid` / `onHandGained` / `syncStatusCards(receiver)` / `afterHandLost(b, actor)`,与米勒/艾斯/温蒂等 7 个来源同口径。③`excludeSelf` 不能在结算层兜底 `|| actor`,否则只剩自己时牌绕一圈回自己手里还白消耗;要在 `canPlay` 置灰 + `resolveSupportHandoff` 合法性校验 + 结算层直接失败三处都拦。④【嘲讽】强制令敌方出的实体单体【杀】必须打 `noIntentCost`,否则被嘲讽者非当前回合/淫气 0 时被 `canPlay` 拦掉,日志写出杀而杀没打出;空手敌人不可指定(置灰/选目标/结算/AI 四道防线)。⑤新掉落牌要有**专属卡图**并注册进 `cardCodex`:`card-art.js` 登记 key、`card-art-*.webp` 文件名 hash = 内容 SHA256 前 8 位、数量变动同步 5 处「59 张」历史断言(309 起为 61 张);漏进 `cardCodex` 会让温蒂【解答迷惑】的 `tutorPool` 看不到新牌。⑥AI 用牌要补 `tacticScore/tacticTarget/tacticMove` 三处分支,否则 `return 0` 永远不选;支援 AI 要自己挂 `_supportCard`/`_aiSupport`,基础分要过主流程 70 门槛。⑦**【克罗研究记录】与挂起态交互**:玩家挂起分牌时额外结算不能在选牌前抢跑(会先交掉一张牌),也不能整段吞掉;`repeatTactic` 见 `battle.locked || battle.supportHandoff` 就暂存 `krowRepeatResume`,`resolveSupportHandoff` 交牌成功后 `resumeKrowRepeat` 补跑并把 pending 目标改成其他队友(原出牌 target 是自己,`excludeSelf` 会失败),玩家「不交」则丢弃暂存不补跑。⑧挂起态要登记进存档恢复 / 检查点 / 回合推进 / 反击 / 拖牌 / 提示按钮 / 手牌归属各白名单,否则读档或敌方回合会把分牌流程冲掉。护栏 `check-jamin-drop-cards.js`(53 项 / 22 组 REVERT,含 J 组 vm 真实模块)、实机 `test-jamin-drop-cards-live.js`(23 项)已登记 QA。
- **全库 AI 覆盖 / 嘲讽目标(309 补充,易错点)**:①「补了 AI 评分分支」不等于「AI 会用」——`battle-ai.js` 主流程 `tacticMove(..., 70)` 有 **70 分门槛**,评分 42~66 的牌只在杀牌/技能全用尽后的 `fallbackTactic(..., 1)` 才可能出。新分支基础分必须 ≥70(支援 309 从 42 提到 72),并用 `check-ai-card-coverage.js` 在 8 组战况矩阵里同时断言 `minScore=1` 与 `minScore=70` 都至少命中一次。②主动牌漏接评分、`tacticTarget` 返回 null、响应牌效果字段没进自动响应链,都会「点了没反应」但静态不报错;护栏要覆盖 54 张卡(主动 26 / 杀牌 21 / 响应 7)。③**嘲讽不能指定没有手牌的目标**:空手敌人既逼不出实体单体【杀】也无牌可弃,指定他等于白消耗。必须四道防线齐备——`canPlay` 全场无有牌敌人时置灰、`chooseTarget`/`playActiveCard` 拒绝空手目标、结算层只认传入的合法目标、空手目标直接失败且**不擅自改挑另一名有牌敌人**（否则玩家点 A 却结算到 B）、AI 评分层对全空手敌人 0 分且 `tacticTarget` **不 fallback** 到 `targetByPolicy(foes) || actor`(否则会指向自己或空手敌人)。单独撤掉一道不退化,护栏 REVERT 要成对撤才打得红。
- 2026-09-07:决策保留 scripts/ 缺口不伪造;创建 `docs/开发日记.md`,纪律=每次更新必写、且只写与游戏项目相关的内容(提交见 git log)。


- 2026-11-29:309 版单 commit 推送成功(`53f52805b49b227c96241977a5dd0280f0a51961`),72 文件 / 0 删除(67 改 + 5 新增,含 2 张二进制卡图),三通道验证全通过;本次变更文件清单:`src/original/` 35 个模块(分牌链 / 结算 / AI / 卡图 / 公告 / 存档恢复等)、`publish/` 22 个 bundle 与入口 / CSS / 2 张新卡图、`tools/` 10 个护栏与测试脚本(含 3 个新增 QA 脚本 + 7 个历史脚本补 `save-epoch.js`)、`docs/` 3 份、`.ohmyagent/AGENTS.md`、`electron-entry/package.json`、`.remote_head`;本地记账提交「【记账】309 版已推送 53f52805」。

- **杰明技能/饰品 310 易错点**：①状态徽章走 `ui-battle-units-status.js`，只写 `statuses.push("射线")` 而没给专属 `statusText/statusTip/statusClass/CSS` 会退化成默认粉色单字「射」，玩家几乎看不见；转移后新目标必须同时挂回 `jaminRay` 与 statuses。②技能伤害载荷不显式给 `damageTypes` 时，`BattleDamageAttributes.resolve` 只认「雷杀/感电/火杀」等牌名兜底正则，「离子导弹/卫星射线/火龙火箭筒」全判成**物理**，雷/火克制与特效全丢。③「本场战斗 +X%（可叠加）」绝不能写 `tempAttack/tempMagic`：`BattleTurnState.resetBeginTurn` 与 `cleanupTurn` 每回合清零；要落 `stats` 基础值 + 首次快照 + 层数线性叠加。④满点勾玉渲染成 enabled button 却没有 DOM 绑定等于假按钮；敌方徽章纯展示 span，玩家侧才给 `data-jamin-charge-fire` 并绑定 `BattleSystem.useCard`。⑤「每回合等同于你攻击力」要取施加者**实时**攻击力，不能锁发动时快照；来源找不到施加者时退回快照但别把来源伪造成被标记者自己。⑥`battle-action-hand-bindings.js` 有 189 行硬上限，新增绑定拆独立模块并登记 `tools/publish-bundles.json` + `runtime-globals.js`，护栏/vm 的绑定源码注入路径要同步改。护栏 `check-tenri-jamin-strict.js`(60 项/24 组 REVERT，L 组 7 项 + M 组 7 项)、`check-jamin-skills-relics-strict.js`(11 项/7 组 REVERT)、`test-tenri-jamin-live.js`(28 项)、`test-jamin-hell-relics-live.js`(16 项英雄级/冲突)。⑦**310 二轮易错点**：`rayTick` 找施加者**不能要求 `hp>0`**——阵亡单位仍留在阵营数组、本场 stats 有效，要求存活会让 `source=null` 使伤害无名无主；真离场要用带 `sourceName/sourceSide/stats` 的安全代理，绝不 `|| unit`（会记成自己打自己）。`jaminRay` 发动时必须存施加者阵营与名字。⑧`useSatellite` 传了非法目标要**直接失败且不消耗 `usedSatellite`**，不能 `topHp(foesOf)` 自动改挑（白消耗限定技 + 点 A 结算到 B）；只有 `!target` 才自动选。⑨B8 这类回归断言要**切片到具体函数体**，别用全文件宽泛正则（310 起 `rayTick` 也有同形 `units.find`，撤掉转移里的 source 会漏检）。⑩杰明自定义字段经 `GameStoreCompact` round-trip 实测全部保留；敌方 AI 三技能卡经真实 `BattleSystem.useCard` 实测全部结算；玩家侧满点勾玉真实点击可打出雷伤+感电+清蓄力——诊断时若替换 `window.state` 会破坏模块闭包造成假红，必须原地改字段。
- **310 四轮易错点（英雄级/饰品冲突/描述）**：①`difficultyId=hell` 才叫「英雄级」且 `enemyRelics=true`；`dungeon-enemies.js` 按 `base.id` 挂 `battleRelics`，`scaleEnemyStats` 把杰明放大到 2100/159/150/138。改功勋/射线/齐射数值时必须用**缩放后的 stats**，别拿数据表基础值 53 硬编码。②全库其余饰品 `stats` 全为空，战地功勋 `jaminMeritBase = stats.attack/magic` 当前无重复放大冲突；若以后新增带 `stats` 的饰品，`statHtml` 的 delta 只显示 `relicStats`、功勋会把该加成一起翻倍，需复核「基础数值」口径（护栏 M7 会报错）。③`BattleCharacterCardStorage.endTurn` 只返还 `release==="anyTurnEnd"`；火箭筒必须 `release:"manual"` 且 `take` 按 `entry.source` 过滤，否则会和【魔刀阿波罗】存储牌互相吞。`discardForDead` 用无过滤 `take(unit)`，阵亡时 manual 牌直接入弃牌堆、不触发齐射——描述必须写明。④**结束阶段挂起真 BUG**：`battle-end-phase.js` 的 steps 约定「返回 false 挂起」，任何把 `TenriJaminSkills.endTurn` 包成 `return true` 的写法都会让玩家侧「发动/跳过」面板还开着就跑完 `cleanupTurn`（turn 提前 +1、临时数值清空）；面板解决后由 `finishTurnAndAdvance` 重入 `endPhase.run` 从 `endPhaseStep` 续跑，不会卡死。⑤描述副本有四处：数据表 `data-tenri-institute-enemies.js` / `data-tenri-jamin-content.js`、`docs/05`、`docs/12`、`docs/original/game-settings.md`（英文）；改描述四处必须同步，护栏 A2/E1/E2/M1/M2/M3 会逐字校验。⑥诊断时**不要替换 `window.state`**（会破坏模块闭包造成假红），且改完 `src/original` 必须 `PUBLISH_AUTO_BUMP=0 npm run build:publish` 重建 publish，否则实机跑的是旧 bundle。

## 312 易错点（帕琦琦 / 快乐属性 / 弹窗挂起）

- 研究所现有 **6 只怪 = 4 普通 + 2 精英**（`tenri_jamin` / `tenri_pakiki`）；精英节点在「杰明单挑」与「防爆队+帕琦琦+突击队」间随机，别写死 `elite[0]`。
- 「梦」标记无效化必须放在 `resolveCard` 的 Mieryula intercept 之后、所有 specials 之前，且与无谋霸姬同口径（牌照常消耗、效果一步不结算）。「梦穴突袭」必须在消耗牌**效果结算前**拦截虚拟【淫杀】：挂 afterCardPlayed 会让治疗/摸牌已生效收不回（半成品真 BUG）。
- 「快乐玩具」就地转换后必须在 `useCard` finally 与阵亡弃牌前 `revertHappyToy`，否则原战术牌在牌库里永久变【淫杀】。「淫杀」**336 起统一走 `api.damage` 标准响应链**(见文末 336 条目),载荷必须带 `damageTypes:["pleasure"]` + `scale:"magic"` 保证快乐属性;别退回 `directDamage` + `ignoreResponse`。快乐梦境红/黑判才是技能直接伤害、走 `directDamage`。
- 「零头小利」AI 分支必须自己结算，不能调 `resolvePakikiProfit`（picker 只在玩家侧设置，AI 调会让展示的 3 张牌凭空消失——半成品真 BUG）。
- 两个专用 picker（`pakikiProfitPicker` / `pakikiGluttonyPicker`）必须进 `BattleCounterTriggers.hasPromptLock`；贪食之梦在结束阶段返回 false 挂起 endPhase，解决后走 `continueAfterInterruptedActions → finishTurnAndAdvance → endPhase.run` 从 `endPhaseStep` 续跑，与 310 火箭筒同口径。
- 快乐属性 `pleasure` 注册在 `battle-damage-attributes.js` 的 `order` / `names`，粉色爱心飘字靠 `.float-num.damage-type-pleasure::before`；三枚徽章在 `ui-battle-units-status.js` 的 tip/text/class 三处都要改。
- 描述副本四处：数据表 `data-tenri-institute-enemies.js` / `data-tenri-pakiki-content.js`、`docs/05`、`docs/12`、`docs/original/game-settings.md`；新增敌人必须同步怪物池、bundles.json、runtime-globals、data-future-relics 合并、card-art 登记、台词表 `BattleLineData.tenri_pakiki`。
- 312 新增易错点：①`battle-combat.js` 有 189 行硬约束，帕琦琦四处挂点必须走 `battle-combat-pakiki-hooks.js`，别再往主文件里堆；②用户提供的 BGM 禁止压缩/转码，超过 `check-asset-budget.js` 的 per-file 上限时走 `UNCOMPRESSED_SOURCE_AUDIO` 白名单 + SHA256 硬校验，不要动 21 MiB / 1.75 MiB / 2 MiB 三个既有阈值；③QA 目录 `validate` 只强制登记 `test-*.js`，`check-*.js` 不强制（但严格护栏按 308 惯例也登记）；④新增卡图必须裁掉生成水印后再进 `publish/assets/generated/cards/`。
- 梦穴突袭的虚拟牌是【淫杀】（用户 312 更正），不是稿面误写的另一个牌名：虚拟牌必须带 `pleasureKill: true` 才会经 `handleSkillCard` 走 `usePleasureKill`（魔力值快乐伤害 + 敏感），只改 `name` 会退化成普通虚拟杀按攻击力结算。`tools/check-tenri-pakiki-strict.js` 的 E4 会扫全库旧牌名残留，别再写回去。
- 313 新增易错点：①新战术牌若走自定义 `useSkillCard`，必须显式接 `specials.repeatTactic`，否则【克罗研究记录】会静默漏额外结算；②任何「选牌/点人」提示锁都要纳入 `BattleCardResumeState.paused` 并在解锁点调 `BattleSystem.resumeInterruptedActions`，别让【知识吸收】【战斗演练】【克罗研究记录】和别的提示条同时弹出；③`check-tenri-card-chain.js` 会扫全库 22 张杀牌文案，漏写淫气成本或写回旧资源名都会打红；④【肉欲之欢】只认 `CardUtils.isSingleKill`，不要退回群体杀触发。
- 313 续跑易错点：①历史护栏里硬编码的版本戳（如 `includes("20260915-312")`）改成数值 ≥N 判定，否则每次升版都会误红；②card-art 数量断言要跟着新增卡图同步（现 63 张）；③任何文件逼近 189 行都必须按下方「文件超行数时的安全拆分流程(316 起强制)」整体搬函数,**禁止**精简注释/合并空行凑数(313 曾这么做过,316 已明令禁止);④vm 同步夹具若去掉 async，必须同时去掉函数体内新增的 `await` 前缀，否则 vm SyntaxError（浏览器里合法，容易误判为产品 BUG）。
- 314 新增易错点：①准备阶段设置的 `skipPlayPhase` 必须在 `BattleTurnStart.continueStartPhase` 里按 `skipPlayReason` 保留，别再无条件清 false，否则【快乐梦境】红判控制整段失效；②「对某角色使用的牌无效」类判据要覆盖群体/无目标全体牌（target 可能是出牌者自己或 null），不能只比 `target.uid`；③任何「指定目标」的转移/发动，显式给了非法 uid 就必须失败，不许 `||` fallback 改挑别人（与【嘲讽】同口径）；④标记类效果在施加者阵亡/离场时要主动清理，别留僵尸标记每回合空转；⑤`battle.turn` 由 `cleanupTurn` 递增，别误判成恒 0；⑥主动饰品技能卡带 `_skill: true`，就地转换类饰品要跳过它。
- 315 新增易错点：①`skipPlayPhase` / `skipPlayReason` 在跳过后**没有任何代码清除**（`cleanupTurn` 也不清），任何「保留跳过」的修法必须配带回合号的一次性标记（如 `pakikiDreamSkipTurn`，参照【淫气改造】`_noaFrenzyTurn`），只认 reason 会导致每回合无限跳过；②角色阵亡时 `discardDeadHands` 只清手牌与角色牌存储牌，**自定义标记必须自己挂阵亡钩子**，否则死者不再有结束阶段，依赖结束阶段结算的机制会永久失效；③标记转移类技能要同时处理「持有者阵亡」「施术者阵亡」「两者同时阵亡」三种情况，并做幂等；④`PUBLISH_AUTO_BUMP=0` 重建会把构建缓存写成「当前版本+当前源码指纹」，导致这批源码之后不再自动升版，清 `/data/workspace/.bundle-check-cache.json` 后重跑即可。

## 文件超行数时的安全拆分流程（316 起强制）

运行时源码硬约束 **189 行**（`check-static.js`：>=190 一律拆分）。超行数时**禁止靠精简注释、合并空行、压缩字符串长度凑行数**——那会丢掉解释「为什么这么写」的锚点，后面的人会把护栏注释当废话删掉，同一个 BUG 会二次复发。必须按下面流程做安全拆分，并跑 `node tools/check-safe-split.js` 全绿才算收口：

1. **先定位边界**：找出文件里能独立成模块的一组函数（同一职责、共享同一批闭包变量），整体搬走，不要按行数机械切断函数体。搬走后主文件只保留挂点调用。
2. **依赖导出面**：新模块通过别名（如 `const C = window.TenriPakikiCore`）引用的每一个符号，都必须在源模块的 `return { ... }` 里真实导出；漏一个就是运行时 `undefined`，且静态检查看不出来。
3. **装配顺序**：`tools/publish-bundles.json` 里子模块必须排在聚合层/消费者**之前**；同顺序加载，且不能把同一文件收进两个 bundle（重复执行 + 顺序歧义）。
4. **聚合层只转发不复制**：`onUnitDead: B.onUnitDead` 这类严格引用，禁止在聚合层再写一份实现；搬走后源模块不得留同名函数（复制粘贴会让两处逻辑漂移）。
5. **调用点惰性求值**：跨 bundle 的挂点一律 `window.Xxx?.fn?.(...)` 可选链，或 `const x = () => window.Xxx` 惰性取值；加载期零副作用，不依赖 bundle 先后。
6. **幂等与生命周期**：若拆分出来的函数挂在阵亡/回合/存档等重复触发的链路上，幂等必须由**函数自身状态**保证，不要往 unit 上挂持久一次性布尔守卫——复活、读档、跨战斗都会让守卫残留，导致第二次该清算时不清算（316 真 BUG）。
7. **等价对照（317 起强制，最硬的「无副作用」证据）**：把拆出的函数体**内联回主文件**生成「假设未拆分」版本，用两个独立 vm 上下文分别装配「拆分版 / 内联版」，跑同一组输入（覆盖被搬函数的全部分支），逐条比对全部导出函数的输出；再叠加「工厂二次调用」防状态泄漏。只看静态契约不够——签名漏传一个参数、闭包变量泄漏、`|| ()=>false` 静默兜底都能骗过正则。落地见 `check-safe-split.js` H 组。
8. **收口验证**：`check-safe-split.js`（行数 / manifest 收录 / 顺序 / 导出面 / 转发 / 可选链 / 幂等 / 复活重置 / 等价对照 / 记忆文件纪律 + REVERT 反向矩阵）→ `check:all` → `lint:js|css|html` → 浏览器实机（真实 publish bundle：装配、显式抛错、下游消费者、多次工厂调用）→ 清缓存后按源码指纹自动升版 → `check:bundles` 同源。任何一项红都不算拆完。
9. **同步记录**：公告、开发日记、英文设定契约、QA 目录登记新脚本；把这次拆分的「被移动符号 / 依赖符号 / 装配顺序」写进开发日记，供下次拆分对照。

已知拆分点（供对照）：`battle-combat.js → battle-combat-pakiki-hooks.js`；`tenri-pakiki-core/cards/combat → tenri-pakiki-skills.js`；`battle-action-jamin-charge.js`；`battle-action-share-selection.js`。316 的 `onUnitDead` 从 core 移到 combat 就是为了守住 core 189 行，同时把依赖收在 core 导出面里。

## 帕琦琦饰品与英雄级检查纪律（317 起强制）
- **英雄级（hell）精英会自带自身全部掉落饰品**（`enemyRelics: true` → `DungeonEnemyGroups.scaleEnemy` → `RelicSystem.enemyRelics(base.id)`）。帕琦琦固定同时带【淫技技师手套】（active）与【快乐玩具】（passive）。任何新增「有 activeCard 的饰品」都必须按这个组合复核，别只测玩家侧单件装备。
- **AI 优先级**：`battle-ai.js` 里 `skillMove(actor, team, foes, canPlay, true)` 会对任何 active 饰品技能给出 `skillScore = hasFoe ? 20 : 0`，一有敌人就抢在 `characterMoves` 之前 return。若某敌人的专属 AI 有更高优先级技能（帕琦琦的【快乐梦境】4 花色），必须把该专属决策**提到 `relicSkill` 之前**，否则英雄级会把核心技能全挤掉；传 state 用 `window.state?.battle === battle ? window.state : { battle }` 兜底，别硬依赖 `window.state`。
- **限一次登记**：`SkillOncePerTurn` 对 `_skill` 卡的 `autoFlags` 推导 `used${Flag}` 布尔字段。若技能实现存的是**回合号**（`usedXxxTurn === battle.turn`），必须在 SPECIAL 里按 `actor.usedXxxTurn === battle?.turn` 显式登记，否则 `fieldFor`/`blocked` 全错，`canPlay` 永不置灰、AI 二次守卫永不命中（317 的 `pakikiGlove`/`pakikiHappyDream` 就是反例）。
- **主动饰品接入面 6 处**：新增 `activeCard` 饰品必须同时检查 ①`activeRelicOf`（校验真装备）②`blockedByHand`（无合法 cost 时置灰）③`needsSingleHand`（允许玩家选 cost）④`canSelectHandCost`（限制花色/类型）⑤`chooseTarget` 与 `playSkillCard` 的「自目标」排除名单（攻击型饰品要能点敌方）⑥`BattleAISkillMoves.needsCost`/`skillCost`（AI 是否要挑 cost）。漏一处就会出现「点了没反应 / 选牌把技能清掉 / 自动用错牌」。
- **「视为」转换类饰品组合**：快乐玩具把 tactic 就地改写成【淫杀】靠 `beforeCardPlayed` + useCard `finally` 的 `revert`，手套技能卡带 `_skill` 必须跳过；任何新的就地改写饰品都要验证「不双重转换、不吞 _skill 技能卡、离手能还原、弃牌堆无转换产物」。克罗研究记录只认 `type === "tactic"`，被转换的牌不再触发额外结算是**正确口径**，不要当 BUG 修。
- **超行数必拆**：317 补完接入面后 `battle-card-playability.js` 到 191 行，按 316 纪律整体搬 `blockedByHand` 到 `battle-card-playability-hand.js`（现 179 行），manifest 排消费者之前、显式抛错、聚合层严格引用。禁止删注释凑数。
- 验证：`tools/check-tenri-pakiki-relics.js`（A~G 组 + 15 组 REVERT）、`tools/test-tenri-pakiki-relics-live.js`（浏览器 18 项）+ `check-safe-split.js` + 全套既有护栏。
## 拆分后副作用复查（317 实际执行）
- 317 把 `blockedByHand` 从 `battle-card-playability.js` 搬到 `battle-card-playability-hand.js` 后，按上面第 7 条做了完整复查：`check-safe-split.js` H1~H8（签名逐字一致 / 函数体零闭包变量引用 / 无残留实现与单一导出 / 显式抛错 / manifest 同 bundle 且索引紧邻在前 / bundle 产物同源 / **80 组等价对照零漂移** / 既有断言仍命中）+ `test-playability-split-live.js` 浏览器实机 9 项 + 3 组拆分专用 REVERT（漏导出 / 漏传 hasHand / 闭包泄漏）全部精准。**结论：无 BUG、无行为漂移、无副作用。**
- 两处「看起来像 BUG 但不是」：①`BattleCardPlayability` 是工厂，每次调用都新建闭包函数对象，`A.canPlay === A2.canPlay` 本来就 false，拆分前亦然；要比行为输出，不要比函数引用。②`file://` 下 `performance.getEntriesByType("resource")` 常为空，验证 bundle 是否注入应查 `document.scripts` 的 src 或静态产物内容。

## 按回合号登记的 SPECIAL：所有 blocked 调用点必须传 battle（320 起强制）
- 318 真实英雄级战斗复测查出的回归（**317 引入**）：`SkillOncePerTurn.SPECIAL` 新增 `["pakikiGlove", (actor, battle) => actor.usedPakikiGloveTurn === battle?.turn]` / `["pakikiHappyDream", ...]` 后，`RuinsEnemySkills.isSkillBlocked` 仍用 `registry.blocked(actor, card)` 两参调用。漏传 `battle` 时 `battle?.turn === undefined`，而角色未发动过 `usedXxxTurn` 也是 undefined → `undefined === undefined` 恒 true → 技能在真实 `useCard` 链路里被静默拦掉（`resolveCard` 在打印「使用」日志之前 `return false`），AI 能选、日志没有、牌不动。
- **硬规则**：`blocked(actor, card, battle)` 的第三参是必传语义。`battle-card-playability.js`（canPlay）已传；`ruins-enemy-skills.js`（isSkillBlocked）必须接收并转发 `battle`，且调用点 `battle-combat.js` 传 `state.battle`。**注意 `battleAtStart` 只在 `useCard` 作用域里，`resolveCard` 里不可见**，别写错变量。以后任何新增/修改 SPECIAL 项，都要过一遍 `grep -rn "\.blocked("` 检查所有调用点。
- **测试纪律**：只测 `S.useSkillCard(...)` / `S.prepare(...)` 或只测 `BattleAI.choose` **不够**——它们都绕过了 `useCard` 的 `isSkillBlocked` 守卫。涉及「出牌阶段限一次」的技能，必须有一次走**真实 `BattleSystem.useCard`** 的端到端断言（起战斗→AI 选牌→useCard→检查手牌/标记/日志/战报）。318 起 `test-tenri-pakiki-hell-battle-live.js` 是样板。
- 反向矩阵：`check-tenri-pakiki-relics.js` H 组 + `skillBlockedBattle` / `skillBlockedCallSite` 两组 REVERT 精准守护。
- **321 技能图标易错点**：【离子导弹】是蓄力技，技能详情/技能栏的图标必须是勾玉（`tenri-jamin-charge-icon.js` 的 SVG），**不能退回 `icon: "⚔️"` 主动技图标**。`UICommonSkillModel.skillIcon` 返回纯文本用于 title/摘要，`UICommonSkillView.skillName` 对 `icon === "勾玉"` 渲染内联 SVG（不 `esc`）、模块缺失时退回文字「勾玉」而非 ⚔️。面向玩家的技能描述禁止写「点击勾玉图标发动」这类 UI 点击指引（310 起敌方徽章是纯展示、玩家侧满点绑定属实现细节，写进 docs 实现清单即可）。新增/改动蓄力技图标时护栏 `check-jamin-magatama-icon.js` 与实机 `test-jamin-magatama-icon-live.js` 会精准打红。
- **322 表现层易错点**：①技能描述只写规则，不写触发方式（「敌方满点自动发动」「玩家侧点击 XX 发动」都不要），tooltip 同理用中性状态词。②角色间移牌（含「获得敌方全部手牌」）必须推 `giveCards` 标准字段 `fromUid/fromSide/toUid/toSide`，用 `gainCards` 会因无 `fromUid` 被判成公共区摸牌、丢失头像到头像的飞牌动画。③伤害飘字类名由 `battle-float-numbers.js` 决定：载荷带 `magicDamage` 时只给 `damage-magic`，元素属性类会被吞；新增伤害属性必须同时补齐「飘字类名 + `BattleDamageFX.decorate` 粒子分支 + CSS」，只写 CSS 等于没做。
- **324 技能入口易错点**：任何「蓄力技/计数器」不要在角色头像旁另挂一套可点徽章——同一个技能两个入口必然出现「一个能点一个不能点」「点了没绑定」的漂移。唯一入口是技能栏按钮：数据表技能必须带 `card`，`BattleCardPlayability.canPlay` 里按该技能的实际条件（蓄力点/手牌/限定技标记）置灰，`UICommonSkillView.skillName` 用 `data-skill-index` 走标准 `selectSkill → useCard → useSkillCard` 链路。图标模块只提供 `svg()`，不得再导出 `badge()`。敌方 AI 走 `aiMove` 自行结算，不依赖技能栏。新增饰品时：主动饰品（`skillType:"active"` + `activeCard`）会出现在手牌区左侧并可点击，非主动饰品（trigger/passive）走结束阶段面板或自动生效，不要误做成技能栏按钮；运行时挂点一律按 `RelicSystem.hasEquipped` 判定，玩家与敌方共用。
- **326 帕琦琦三项口径（易错点）**：①「梦」红判**不再跳过出牌阶段**——`TenriPakikiCombat.prepare` 只结算魔力值快乐伤害，不再写 `skipPlayPhase`/`skipPlayReason`/`pakikiDreamSkipTurn`；`BattleTurnStart.continueStartPhase` 恢复无条件清 false 并删旧存档回合戳。描述副本四处（数据表 / docs/05 / docs/12 / 英文契约）+ 徽章 tip + 公告 + 314/315 历史护栏断言都要同步，别只改代码留旧文案。②**响应牌 AI 决策只在帕琦琦方防守时介入**：`TenriPakikiAIResponse.allowResponse` 由 `BattleCardCounterInteractions.counterTactic`（看破）与 `BattleDamageResolution.resolveDamage`（自动闪，含神速之翼兜底）用可选链调用，返回 false 省牌。两条规则：出牌者带「梦」且 `TenriPakikiCombat.dreamVoidsCard` 判定该牌本会被整张无效化 → 不响应；AOE 威胁牌且帕琦琦方除自己外没有存活友方 → 不响应。**无效化判据必须复用 `dreamVoidsCard` 单一真相源**，AI 另写一套宽松判据会与结算漂移。③「敏感」翻倍用 `TenriPakikiCore.pleasureAmount` 单一真相源覆盖**所有快乐属性伤害**：此前只有 `usePleasureKill` 翻倍，快乐梦境红/黑判走 `pleasureCard` 直接 `directDamage` 不翻倍，与「受到快乐属性伤害翻倍」描述不符；另【淫杀】打死目标后不再给尸体挂敏感（尸体没有准备阶段递减，会留僵尸徽章）。
- **327 弃置手牌出牌区（易错点）**：`BattleCards.put/putMany` 只有传 `showDiscard: true`（主动弃置）或 `forcedDiscard: true`（被弃置/阵亡）才会 `showDiscard/showForcedDiscard` 写 `b.played` 出牌区快照；只传 `{}` 或 `skipAnim` 只会有飞向弃牌堆的 `discardBatch` 动画，玩家在出牌区看不到牌。**新增任何弃置手牌的技能都要带这个 opts**，否则又会漏；豁免仅限：正常出牌入堆（`battle-combat.js` 的 trailSnapshot）、决斗打出的杀（`showDuelSlash`）、响应牌（`queueResponse`/`virtualPlay.commit`）——这些路径已单独显示出牌区。`check-327-discard-soul.js` 会全量扫描所有 `"discard"` 调用点，缺标记且不在豁免表就直接打红。
- **327 锁魂实体杀（易错点）**：`EdisSkills.soulChainActions` 的传导判据是 `isSlash(c) && CardUtils.isEntityCard(c)`，**不要退回只判 `isSlash`**：虚拟杀、技能生成的杀、`type:"skill"` 但名字带「杀」的伤害载荷都会命中 `isSlash`，只有 `isEntityCard` 能把它们挡掉；`convertAs` 转换杀不带 `virtual`，仍算实体牌可传导。牌面（data-cards.js）、徽章 tip（ui-battle-units-status.js）、英文契约、一致性断言（card-consistency-contract-tests.js）四处文案要一起改。
- **328 判定结果口径（易错点）**：`ui-battle-overlays.js` 的 `judgement-popup` 默认按 `result.success` 显示「成功/失败」，但**「技能效果判定」的两种结果都生效时不能标成败**——【鬼牌狂欢】红→大鬼牌 / 黑→小鬼牌（黑色不是失败）、【鬼王扑克】随机转化出的两张战术牌都是正常使用。判据统一走 `CardUtils.isNeutralJudgement(evt)`（`evt.neutral` 显式标注 + 按技能名兜底 `NEUTRAL_JUDGEMENTS`）；UI 对 neutral 只渲染技能名+判定牌、class 用 `neutral`，`battle-effect-handlers.js` 跳过 `BattleFX.judgeResult`。**状态牌判定（麻痹/封魔/冰冻/混乱/眩晕）、爆头一击等有成败语义的不要加进名单**。鬼王扑克链路本身不推 `type:"judgement"` 事件（只走 `GameRandom.sample`），护栏 A6 会锁死，别给它加判定弹窗。
- **329 爆头一击 / 判定审计（易错点）**：全项目只有【鬼牌狂欢】是中性判定（328），**其它所有 judgement 事件都要显示成功/失败**——状态牌、铁甲红怒·铁甲/红怒、红缨连鬼斩、电磁反制装置、影舞步、吞食、巴特雷、爆头一击；`check-329-judgement-audit.js` A1 会扫描所有 `type:"judgement"` 产生点，新增未登记的判定直接打红。【爆头一击】判据必须取 `card.suit`（本次使用杀牌的牌面花色），**不要用 `headshotCard(card).suit`**：转换杀的 `_entitySourceCard` 是原牌，花色可能与转换后牌面不同，会让「♠杀+♠判定」显示失败。虚拟杀无花色时 `killSuit=null`，弹窗显示「无花色」并判失败。另：`BattleCardCleanup.clearPlayFlags` 会删牌上的 `headshotMultiplier`（防洗回牌库），而判定动画 1100ms 后才 commit/resume，所以 **commit 里必须重挂一次 `root.headshotMultiplier = multiplier`、resume 后删除**，否则弹窗写「成功·伤害翻倍」实际只打 1 倍。改这两个字段前先跑 329 护栏的 B 段 vm 矩阵。
- **推送流程（用户 329 轮明确要求）**：以后是否推送由用户决定，本地改完只提交记账 commit（注明「待用户决定推送」），**不要自动 `git push`**；`.remote_head` 只在用户明确说推送并成功后才更新。
- **331 快乐梦境 / AI 死循环（易错点）**：任何「有发动条件但不消耗资源的技能卡」，**失败分支也必须写限一次标记**，否则 `BattleAI.choose` 会反复返回同一张卡、`BattleAutoEnemy.autoEnemy` 打到 48 次上限卡住。判据要放在 `canPlay`（`blockedByHand`）里让 AI 的 `skillMove` 过滤掉，而不是只写在结算函数里。【快乐梦境】三处共用 `TenriPakikiCoreHelpers.dreamPick(actor)`：排除 `_pendingDraw`、只认 ♥♦♠♣、**不经过 canPlay**（弃牌不吃淫气）；`battle-card-playability-hand.js` 为跨 bundle 零依赖保留内联同口径判据，331 护栏 A4 会校验两处一致。改这些文件前先跑 `check-331-happy-dream-ai.js` 的 B 段 vm 与 18 组 REVERT。
- **331 拆分记录（被移动符号 / 依赖 / 装配顺序）**：`discard` + `dreamPick` + `DREAM_SUITS` 从 `tenri-pakiki-core.js` 整体搬到 `tenri-pakiki-core-helpers.js`（零闭包依赖，只惰性碰 `window.BattleCards`）；manifest `battle-skills` 里 helpers 索引 20、core 索引 21；`tenri-pakiki-skills.js` 严格转发 `dreamPick: C.dreamPick, discard: C.discard`；所有 vm 装配脚本（effects / 326 / relics / safe-split / 322）都必须在 core 之前先加载 helpers，否则 core 显式抛错。
- **331 推送回执**: 已推 `ec43c9f5`(父 `942613f` / 330),三通道校验全过;完整流水见 `docs/开发日记.md` §331 推送回执,本文件不复述。
- **378 拆分记录（被移动符号 / 依赖 / 装配顺序）**：`needsSingleHand` + `needsHandChoice` + `standardSuits` + `canSelectHandCost` 从 `battle-card-playability.js` 整体搬到新建 `battle-card-playability-cost.js`（IIFE 单例、零工厂闭包依赖，只碰入参与模块内 `standardSuits`）；主文件只留缺模块显式抛错 + 一次严格解构转发，11 项导出面与三个签名逐字不变。manifest `battle-rules` 顺序：registries < **cost** < hand < playability < targeting；cost 排在 hand 之前是为了保住 317 H5「hand 紧邻 main」断言。`check-safe-split.js` 新增 J1~J9（2880 组内联版 / 拆分版 / 二次调用等价对照 + 5 组 REVERT），`test-playability-cost-live.js` 真实 publish bundle 9 项实机。**禁止把 `hasVisibleHand`、`blockedByBattle`、`timeStopTable()` / `mieryulaSkillsRegistry()` 等工厂闭包变量顺手搬走**——它们不属于这组，搬了必然 H2 / J2 闭包泄漏打红。
- **378 复查补纪律：等价对照必须有外部固化基准**：J7/H7 的「内联未拆分版」是从**当前子模块源码**构造的，若搬运时抄错一个判据，拆分版与内联版会一起错、逐条仍「一致」，等价对照永远判绿（实测把 `idolKiss` 红牌判据抄成方片，J7 仍 0 不一致）。故新增 J10：把拆分前原版整组的 SHA256 固化进护栏，不动态读 git HEAD（HEAD 会随提交前移）。以后每次安全拆分都要补同口径的固化基准 + 一个「改错函数体但结构不变」的 REVERT 用例，验证护栏真能打红。
- **334 发动目标线 / 虚拟牌技能（易错点）**：目标线不能只靠「玩家选牌选目标」的 `BattleEffects.sync` 或实体牌飞牌动画。技能牌在 `BattleEffectPlay.playCard` 里被 `isSkillCard` 直接 `return commit()` 跳过；敌方 AI 自动发动技能没有选目标过程；【梦穴突袭】虚拟【淫杀】在 334 时走 `directDamage` 而非 `queueAttackAnim`（**336 起改走统一伤害链、可被【闪】抵消，但目标线仍由 `record` 补 1 条，结论不变**），这三条路径历史上都**没有目标线**。统一入口是 `BattleTargetLine.record`（`battle-target-line.js`），两个挂点：`BattleCombat.useCard` 的 finally（判 `resolved !== false`）与 `BattleDamageUtils.directDamage`。新增虚拟牌技能或指定目标技能时**不要逐个补动画事件**，只要牌带 `_skill` / `skillName` / `_relicSkill` / `virtual` / `_entityConversion` / `_pakikiRaid` 就会被覆盖；若是响应牌、状态牌或自我目标则有意不画。去重依赖 `card._playedFlightDone`（技能卡例外，因为 `isSkillCard` 本就不飞牌）与队列里同向事件，改动这些字段前先跑 `check-334-target-line.js` 的 B 段矩阵与 22 组 REVERT。
- **336 全部【淫杀】可闪 / 快乐梦境非杀牌(易错点)**: 22 张杀牌里**只有【拼杀】按牌面条件不可响应**(`clashResponse`,日志「此拼杀不可响应」),其余全部必须能被【闪】抵消;任何新杀牌在数据表写死 `ignoreResponse: true` 会让 `check-335-slash-dodge.js` A1 打红。335 修了手牌实体【淫杀】绕过响应链,**336 用户明确「突袭虚拟淫杀可以闪」**:`usePleasureKill` 删掉 `virtualRaid` 分支,手牌 / 手套 `convertAs` / 快乐玩具就地转换 /【梦穴突袭】虚拟牌四种来源统一 `type:"slash"` + `ignoreResponse:false` + `api.damage(...)`;`pleasureCard("淫杀")` 模板虽为 `type:"skill"` 但被 payload 显式覆盖,**别把模板类型当结算类型**。只有 `result.hpLoss > 0 && alive(target)` 才挂「敏感」2 回合。**突袭侧必须带 `forceAutoResponse: true` 且不能带 `ignoreResponse: true`**:`interceptConsume` 要在同一次调用内用 `actor.hp >= hpBefore` 判断「有没有造成伤害」来决定是否无效化消耗牌,手动响应面板挂起会让 hp 未落地、玩家随后选「不用闪」时消耗牌效果已结算完(真 BUG)。有闪自动抵消→消耗牌照常结算并写「照常结算」日志;无闪命中→无效化进消耗堆;两种结果都只补 1 条目标线。**快乐梦境红/黑判是技能「直接造成的快乐属性伤害」、不是打出的杀牌**,`pleasureCard("快乐梦境")` 为 `type:"skill"` / 非杀牌 / 非实体或虚拟牌 / `damageTypes:["pleasure"]`,走 `directDamage`、不进【闪】响应链、不触发杀牌专属钩子,明确排除在杀牌审计外。守护:`check-335-slash-dodge.js`(A1~A8 静态 + B1~B5 vm 三种来源端到端 + 20 组 REVERT)、`test-335-slash-dodge-live.js`(12/12,F 段有闪/无闪两场景 + F3 目标线)。
- **335/336 vm 夹具同步(易错点)**: 帕琦琦系 vm 实机 / 护栏若只 stub `directDamage`,【淫杀】走 `api.damage` 后会 hits=[]、敏感门控拿不到 `hpLoss`;必须同时 stub `damage` 与 `directDamage` 且都返回 `{ hpLoss: amount }`。已同步:`check-tenri-pakiki-326.js` / `check-tenri-pakiki-effects.js` 静态夹具、`test-tenri-pakiki-326-live.js` / `-effects-live.js` / `-hell-battle-live.js` / `-live.js` 四处实机;`test-tenri-pakiki-live.js` 真实虚拟淫杀段改传完整 `dmg`,`test-tenri-pakiki-hell-battle-live.js` 突袭夹具 `useSkillCard` 同时提供双 stub。`test-331-happy-dream-and-jamin-hell-live.js` B 段 12 轮 `useCard` 会打死盟友,C 段必须显式复位 hp,否则「全体敌方挂梦」假红。快乐梦境红/黑判仍只走 `directDamage`(护栏 A5 校验),别给它们塞 damage stub 造成双计。
- **口径变更时的文档复核纪律(336 补记,易错点)**: 新增一轮口径时不能只追加新条目就收工。336 曾只写了「336 条目」,漏改 335 公告 / 源码头注释 / 334 与 335 历史条目,被用户当场指出。以后必须按旧口径关键词全库扫一遍,逐条判定四类:①面向玩家的**当前公告**(`update-notice-recent.js` 里并列的历史条目若用现在时陈述旧实现,会和新条目直接矛盾,必须改成「当时…(N 轮已改,见下条)」且保持 149 行);②源码头注释 / 护栏头注释 / 实机头注释(直接改成新口径,保留历史原因);③`docs/05`、`docs/12`、`docs/original/game-settings.md`、`docs/开发日记.md` 的历史轮次条目(**保留原文 + 追加「N 修订 / N revision」尾注**,流水事实不改);④本文件对应易错点条目。数据表技能描述(如「若造成伤害,使该消耗牌无效并将其消耗」)往往在新口径下反而更精确,别顺手改;公告 149 行、各 `## NNN ... contract` 标题与 `- NNN 口径:` 前缀都是护栏锚点,只追加不改动。`.ohmyagent/` 目录里只有本文件一个,但它索引的整个 `docs/` 体系(含 `deepseek-rebuild/`、`original/`、`reference/` 与根目录交接资料)都要跟着核对;扫描无命中的文件也要在复核记录里写明「判定不需要更新」。
- **336 推送回执（2026-12-02）**：用户明确「确认待推，推送」后，334 / 335 / 336 / 336 补记共 40 文件单 commit 推到 `main` = `0fa0e26d7c1c369ff942a8207cf3c02889a3cd7c`（父 `395ef28` / 331 记账版），blob 40/40 SHA 相符、tree `ada59a35`、远端 1744 blob；通道① DIFF/MISSING/EXTRA 全 0、通道② 40/40 逐字节 MATCH、通道③ codeload 39,401,597 B / 267 文件 / 15 项内容断言全过。完整流水见 `docs/开发日记.md` §336 推送回执，本文件不复述。

- **338 入口开放 / 新卡淫气复核（易错点）**：研究所 `devLocked` / `devHint` 已删除，剧情标记 `tenriInstituteUnlocked` 解锁后即可出征；**不要再往 `data-tenri-institute.js` 写回 devLocked**，六处防御性守卫留在源码里但不触发。11-21 骨架期「怪物池临时指向废墟沙城」的口径已全部删除，`GameDataWorld.enemies.tenri_institute` 只用自有 7 只怪，与 `ruins_sand_city` 9 只零重叠（338 实机比对）；`docs/original/tenri-institute.md` 已改为正式版。【大乱杀】走 `BattleCombatSkillHooks` 专用结算分支，**不经过标准攻击流程的 `spendIntent`**，必须在 `TenriEvaCards.useRampageKill` 里按 `api.hasNoIntentCost` 补扣 1 点淫气（337 首版整张牌免淫气，是真 BUG）；【拳斗杀】走标准流程正常扣 1 点、护甲按 `hpLoss + blockLoss` 结算。【魔王名器】置灰只认「手牌有消耗牌」，不要再加「淫气耗尽」条件（337 首版与技能描述不符）。守护：`check-tenri-eva-strict.js` A13/A14 + B11/B12 + 2 组 REVERT、`test-tenri-eva-live.js` 13~17 真实 useCard 矩阵。340 起（取代 339 口径）：**【迅捷螳螂刀】玩家侧改为手动指定额外目标**——`battle-combat-targeting.js` 的 `mantisExtraPickable` 多选态（玩家角色 + 佩戴 + ≥2 存活敌方），选目标阶段 `pendingTargetUids=[主目标, 可选额外目标]`，点目标不自动出牌，由【确定使用】或再次点击主目标出牌；`playActiveCard` 把 `_evaMantisPlayerChoice` / `_evaMantisExtraUid` 写到手牌，`TenriEvaCards.chainExtraTarget` 只按玩家 uid 定向追加，**没指定就不追加**（系统不再替玩家随机补）。敌方 AI / 虚拟杀 / 直接 `useCard` 无该标记，仍走 `GameRandom.sample` 自动采样（337 口径）；只剩一个敌人时不进入多选态、连锁不发动但杀牌照常可出。护栏：`check-tenri-eva-strict.js` A15~A19 + B13~B16 + 9 组 mantis 相关 REVERT（严格检查共 29 组全精准）、`test-tenri-eva-live.js` 17~26（含真实 DOM 点击）。改这条链路时结算层 / 选目标层 / UI 层 / 饰品 `aiLogic` / 护栏**必须一起改**，别只改 `chainExtraTarget`。另：**新增精英/BOSS 掉落登记或开放新副本后，必须同步 `test-dungeon-drops-all-live.js`**——它按 `GameData.enemies[missionId]` 的真实精英/BOSS 池过滤 id（338 起 5 副本 23 名，40 轮），硬编码「4 副本 × 20」曾把研究所怪塞进废墟沙城 run 造成假红；`test-ai-ruins-cards.js` 等 vm 脚本装配 `battle-card-playability.js` 时记得先加载 `battle-card-playability-hand.js`（331 拆分纪律）。
- **工作纪律（2026-12-02 用户口径，长期生效）**：① **只有用户确认推送、且真的 push 到 `main` 之后，才算正式提交与记账**（写「推送回执」、版本号、blob 核对、对外交付口径）；本地 commit 一律只是暂存，标「本地落地，待用户决定推送」，**不得**写成已完成/已交付，也不得预先写推送回执。未经明确「确认待推，推送」不推送。② **本地改动与更新只跑「相关 + 影响范围」的测试**：改动哪个模块就跑该模块的严格检查 / 实机 / bundle 一致性，外加受影响的邻接护栏；**除非是大改动**（跨多个 `src/original` 模块、动到选目标/结算/存档链路、重建 publish bundle、或新增副本/掉落登记），才跑全量 `check:all` + lint + 全量 REVERT + 端到端矩阵。纯文档 / AGENTS 改动不触发实机测试，只做 diff 与状态确认。340（螳螂刀玩家手动选择）改了 10 个 src 文件并重建 bundle，属大改动，已按例外跑全量；此后小改动按①的范围收敛。

- **341 夏娃三处真 BUG 修复（易错点）**：① `TenriEvaSkillEffects.modifyOutgoingDamage` 必须排除 `card.type === "skill" || card._evaShadowSlash`——`CardUtils.isKillCard` 按「名字以杀结尾」判定，魔王千影杀的伤害载荷（type:"skill" / skipDamageModify / _evaShadowSlash）会被误判成单体【杀】，与【撕裂伤口】同场时首段把目标打成残血、后续每段翻倍（2 段 120→180、残血起手→240）；`skipDamageModify` 只短路 `EnemySkills.modifyDamage`，管不到 outgoing 链，别拿它当判据。② `TenriEvaCards.useMasterwork` 的战报必须写 `draw()` 返回的 `drawSignal.drawn`（牌库空 / `drawLockedThisTurn` / 吸魔邪眼转交时实摸数 < 弃牌数 n），`draw()` 返回带非枚举 `drawSignal` 的数组，不是裸数字；341 前 `drawn` 算出来没用过，战报固定写 n。③ `chainExtraTarget` 的玩家手动分支必须复用 `mantisExtraPickable(state, actor, card)` 判据（玩家侧 + 非 AI + 佩戴 + 实体单体杀 + ≥2 存活敌方），不能只看 `card._evaMantisPlayerChoice`——该标记写在手牌对象上、进弃牌堆重洗后会被敌方 AI / 虚拟杀 / 复制牌复用，旧 uid 失效时连锁整段不发动；`battle-combat-targeting.js` 非多选态出牌时还要 `delete` 掉两个旧标记。护栏：`check-tenri-eva-strict.js` A20~A23 + B17~B19 + 5 组 341 REVERT（全 34 组精准）、`test-tenri-eva-live.js` 27~30（真实 bundle 组合/战报/重洗回归）。**只改结算函数不改护栏组合用例就抓不到这三类 BUG**，337/340 的正向单技能护栏全是 happy path。

- **341 推送回执（2026-12-02）**：用户明确「确认待推，推送」后，337 / 338 / 339 / 340 / 341 五个本地暂存轮次共 **108 文件 / DELETE 0** 单 commit 推到 `main` = `d9be4fdd67e86286e4bbe46eab25b0d95b78f02c`（父 `a5104c3` / 336 记账版），tree `e45a7a71`、远端 1744→1758 blob（truncated=False）；blobs 108/108 返回 SHA 与本地一致；通道①全树 DIFF 0 / MISSING 0 / EXTRA 0、通道② 107/107 逐字节 MATCH（2.41 MiB 未压缩 BGM 交通道①③）、通道③ codeload 42,131,751 B / 271 文件 / **23/23** 内容断言（含 341 三处修复的压缩挂点文本、两张新卡图、夏娃立绘与未压缩 BGM）。完整流水见 `docs/开发日记.md` §341 推送回执，本文件不复述。

- **337 夏娃重刃 / 领主接入（易错点）**：研究所 `boss` 节点在 `dungeon-enemies.js` 的 `tenriEnemies` 里**必须固定返回 `["tenri_eva"]` 单人战**，不能落到通用 `bossGroup`（会混进 mecha_minotaur / skeleton_patrol）。`type:"boss"` + `eliteUnlocks` + `enemyRelics` 三处齐备时讨伐任务与管家手册自动纳入，`devLocked` 解锁门槛按既有口径不动。用户稿的旧资源名一律写「淫气」；摸牌字段存加成值 N（实摸 2+N / 4+N），**不要写用户稿的实摸总量**（与 2026-11-25 四只普通怪同坑）。
- **337 技能实现口径（易错点）**：①【斯安威斯坦】额外回合用 `roundOrder.splice(roundIndex,0,uid)`（同 1124 号镰刀），必须按 `roundNo` 限一次并用 `tenriEvaExtraTurnUid` 在额外回合结束时清标记，否则无限连锁；不可响应要并入 `battle-damage-resolution.js` 的 `evaNoResponse`（与女王威压/时停同一并入点），别写成牌上 `ignoreResponse`（群体牌共用对象会误压、洗回牌库会残留）。②【魔王千影杀】计数走 `afterCardPlayed`（`battle-card-resume-hooks.js`），**结束阶段读完立即清零**，`cleanupTurn` 不会替你清自定义字段。③【大乱杀】的「1 张单体【杀】+1 张【闪】」靠三处协作：`CardUtils.canRespondTo` 的 `slashAndDodge`、`BattleDamage.responseRule` 的 `evaRampage`、`BattleDodgeDeflect.autoDodge` 的「两张不同类型」；必须带 `forceAutoResponse:true`，否则手动响应面板挂起会打断全体逐人结算。④【拳斗杀】只走标准杀牌流程 + `afterDamage(hpLoss+blockLoss)` 补甲，**不要在 `BattleCombatCardEffects.resolve` 里拦它**（返回 true 会吞掉伤害结算）。⑤【迅捷螳螂刀】挂伤害出口 `resolveDamageWithChain`（被闪/被守护也连锁），不是 `afterDamage`。⑥【魔王名器】限一次按 `battle.turn` 登记进 `SkillOncePerTurn.SPECIAL`，`blockedByHand` 必须同时判「有消耗牌」和「淫气耗尽」，否则通用 `skillMove` 会像 317 手套那样抢在杀牌前反复空点。
- **337 安全拆分记录（被移动符号 / 依赖 / 装配顺序）**：新建 7 文件 `data-tenri-eva-content.js`(startup) / `tenri-eva-core.js` → `tenri-eva-skill-effects.js` → `tenri-eva-cards.js` → `tenri-eva-ai.js` → `tenri-eva-skills.js`(严格转发聚合层) → `tenri-eva-hooks.js`(battle-skills)；`battle-combat-skill-hooks.js` 在 battle-rules，索引必须早于 `battle-combat.js`，同 bundle 的 pakiki hooks 缺失时显式抛错、跨 bundle 的 eva hooks 用可选链惰性转发。主文件两个技能卡分发块整体搬出后 193→188 行。所有 vm 装配脚本（337 护栏）必须先加载 core 再依次加载其余子模块，最后聚合层。

- **342 夏娃牌上标记 / 螳螂刀口径（易错点）**：所有写在「打出的牌对象」上的去重标记（`_evaCounted` / `_evaTearLogged` / `_evaNoResponseLogged` / `_evaMantisLogged`，以及 `_tenriAssaultBonus` 等研究所同类标记）**必须登记进 `BattleCardCleanup.clearPlayFlags`**——`BattlePileStats.reshuffle` 用 `discard.splice(0)` 复用原对象，牌库打空重洗后旧标记会跟着牌回到手里，导致千影杀漏计一段伤害、战报与台词整段不写。341/337 的正向护栏全是单次出牌 happy path，抓不到复用路径。另外【迅捷螳螂刀】的连锁伤害基数**不能写死 `stat(actor,"attack")`**：`battle-damage.js` 的 `resolveDamageWithChain` 会把主结算 `amount` 作为第 7 参透传给 `chainExtraTarget`，魔力/快乐属性杀（魔杀、魅杀、吸魔杀、淫杀、魔之连杀）两个目标必须同为魔力口径；直接调用护栏没传时回退攻击力。多段杀牌（双重打杀）靠 `_evaMantisLogged` 保证每次出牌只写一条触发战报。守护：`check-tenri-eva-strict.js` A24~A27 + B20/B21 + 4 组 342 REVERT、`test-tenri-eva-live.js` 31~33。改夏娃结算函数时**必须补一条「同一牌对象第二次使用」的用例**。

- **343 螳螂刀额外目标 / 按目标判定饰品（易错点）**：342 把主结算 `amount` 透传给连锁，但该值已含 `slashTargetAmount` 里【名刀鬼切】【圣鹰剑】的**按目标判定**倍率；额外目标是另一个人，直接复用会造成「主残血→额外也翻倍」与「额外残血→漏翻」同时出现。**凡新增按目标判定的伤害修正，都必须登记进 `BattleCombatAttackValues.slashTargetAmount` （已暴露为 `applyTargetRules`），并由连锁用未修正基数对额外目标重跑；不要直接把主目标的最终 amount 传给第二个目标。** 未修正基数经 `attack-flow/responses → hitTarget → lifecycle.damage → resolveDamageWithChain` 第 7 参透传，既有调用点不传时行为不变。按角色判定的饰品（白色丝袜等）不受此约束。守护：`check-tenri-eva-strict.js` A28~A31 + B22~B24 + 4 组 343 REVERT、`test-tenri-eva-live.js` 34~37、`test-tenri-eva-hell-battle-live.js` 09~10。另：英雄级实测夹具要**把我方 maxHp 抬到 3000**，否则角色原始百余点血量会把 180/360 伤害 clamp 成实际扣血，误判伤害口径。

- **343 推送回执（2026-12-03）**：用户明确「确认待推，推送」后，342 / 343 两轮共 **25 文件 / DELETE 0** 单 commit 推到 `main` = `08cba8570febd0906df0da337fa39ac20b788c90`（父 `f7b98d4f` / 341 记账同步版），tree `00ba452afaa1`，远端 1758→1759 blob；通道① 全树 DIFF 0 / MISSING 0 / EXTRA 0、通道② contents **25/25 MATCH**、通道③ codeload `42,137,316 B` / 归档 271 = 本地 publish 271 / MISSING 0 / EXTRA 0 / DIFF 0 / **13/13** 内容断言 / `ARCHIVE_SHA256 5ed6a0c28feecf48c02621bb43c19e1915bd900bc0a3920761c43d3064b66f2c`。版本戳 `20260915-356`、electron `26.0915.356`、公告【343 修复】、11 组 bundle current；推后按既有口径补本地记账提交并把 3 个记账文件同步到远端，两端 tree 逐字节一致。`deliveries/` 仍只保留 307 / 320 / 330 / 333 / 342 五个旧整包，**未出 356 包**；要分发须重新出包。

- **344 神速之翼 / 大乱杀（易错点）**：`evaRampage` 要「1 张单体杀 + 1 张闪」两张**不同类型**，而 `CardUtils.canRespondTo({slashAndDodge:true}, c)` 对单张只判「是杀**或**是闪」——两处都必须额外校验类型组合。`FloraCarlosSkills.dodgeAsFlash` 只能造【闪】，所以 ① 响应链起手（`battle-damage-resolution.js` 的 `wingNeedsKill`）在手里无杀型响应牌时不得先转化，否则白丢牌；② `battle-dodge-deflect.autoDodge` 第二张回退（`wingCanSupplyKill`）在第一张已是闪时不得再补闪，否则「两张闪」冒充「1杀+1闪」错误抵消、战报还撒谎写「自动打出1张杀+1张闪」。手里真有杀牌时由「真杀 + 转化闪」合法抵消，不能一刀切禁掉。双闪威胁（`twoDodgesRequired` / `krowFemaleTarget`）不受此约束。守护：`check-tenri-eva-strict.js` A32/A33 + 2 组 REVERT、`tools/test-heroic-bull-king-flora-wing-live.js` 11b/11c/11d。另：`CardUtils.index` 是**内部函数未导出**，写牌名枚举要从 `GameDataCards.cardCodex / baseDeck / eliteCards` 取，别用 `CardUtils.index()`。

- **306 反击类触发口径（历史口径，护栏 C1/C2/C4 依赖）**：纳入统一判据的 **6 个触发点** 只由实体杀或虚拟杀触发（战术牌、`type:"skill"` 载荷、状态 DOT 一律不触发）；【心血之咒】【以牙还牙】按需求回原版口径，**不接统一判据**，由 `check-counterattack-triggers.js` B5/B6 专职守住。反击自身生成的虚拟杀打 `counterattack` 标记防二次连锁。这条口径在 306 版落地，此前精简本文件时被误删，导致 C2/C4 静态契约假红，344 轮补回。

- **345 淫杀牌面口径 / 女王之尾（易错点）**：【女王之尾】只认 `CardUtils.isPhysicalSingleKill` 判为真的单体杀；魔法单体杀按设计不触发。【淫杀】造成「等同于魔力值的快乐属性伤害」，`usePleasureKill` 的结算载荷与 `convertHappyToy` 转换牌都带 `magicDamage:true / scale:"magic"`，但**实体掉落牌曾缺这三个字段**，被误判成物理单体杀；而它走专用结算绕过 attack-flow 的 `prepareQueenTail` / `modifySlashDamage`，表现为「不转换、不播台词、`afterCardResolved` 也不弃牌追击」的半触发。**凡新增专用结算的杀牌，牌面属性字段必须与结算载荷同源**，否则 `isPhysicalSingleKill` 会把口径撕成两半。另：`CardUtils.index` 未导出，牌池枚举从 `GameDataCards.cardCodex / baseDeck / eliteCards` 取；`GameData.cardCodex` 与 `GameDataCards.cardCodex` 是同一数组引用（data.js 浅展开），后续 push 同步可见。守护：`tools/check-345-three-audits-live.js` A/C 组、`check-tenri-eva-strict.js` A34~A36 + 对应 REVERT。

- **307/321 历史口径（护栏 B4/B10 依赖，346 补回）**：【追魂之刃(307)】修正条目写明「再次使用不是额外结算、按实体单体【杀】口径触发锁魂镰刀」；【魔刀阿波罗】扣置飞牌「背面朝上」专项护栏依赖本文件出现「背面朝上」字样。此前精简 AGENTS 时这两处历史锚点被误删（HEAD 版同样缺失，属历史假红而非本轮回归），导致 `check-soul-blade-scythe.js` B4 与 `check-stored-card-face.js` B10 静态契约变红，346 轮补回原文口径，技能与牌面行为一律未改动。

- **346 推送回执（2026-12-03）**：用户明确「确认待推，推送。首先更新公告按键日期，把新副本写进去，必须是新日期条目（页面）不要写在旧日期条目，也不要修改旧日期」后，344 / 345 / 346 三轮累积 **27 文件 / DELETE 0** 单 commit 推到 `main` = `1240090fdf648c34086fdb021b81ab89bce8f5c2`（父 `72240d5a` / 343 记账同步版），tree `7b8c5bd492acfe553b474e9f80d990727d24dac3`，远端 blob 1759→1762（+3 为新增检查/实机脚本）。推前 `check:all` 7/7、lint js/css/html 全 0；推后通道① 全树 DIFF 0 / MISSING 0 / EXTRA 0、通道② contents **27/27** MATCH、通道③ codeload **42,139,710 B / 271 文件逐字节一致 / 15/15 内容断言**，`ARCHIVE_SHA256 0ab8b68cf0097454eef9e6fc13b1f0e08785d8ad7156522388f8cbec634f0622`。版本戳 `20260915-361` / electron `26.0915.361`，11 组 bundle current，未出 361 包。通道③ 校验脚本同步两处过时口径（公告断言改按新日期条目 / 新副本 / 复查判断；card-art 计数改与本地 publish 动态同数 65 张），归档内容零改动。
- **346 公告口径（长期生效）**：公告按键徽标 / 页脚日期只改 `update-notice.js` 的 `latest`；新内容一律在 `update-notice-recent.js` 数组首位另起**新日期条目**（首段内嵌在第 6 行，保持 149 行与既有「公告仍 149 行」护栏），历史日期条目的日期与内容逐字节不动，禁止再往旧日期条目里追加尾注。护栏 `tools/check-346-notice.js` 12/12 + 5 组 REVERT 守护。

- **347 新领主 / 口径冲突 / 行数纪律（易错点）**：【尸鬼飞袭】用户稿正文写「1、2、3 倍」但补充说明明确「三分之一 0 点、1 倍、2 倍（狼袭）」，实现以补充说明为准；【尸女乳房】「0以下生命值会发动」按「生命值受损即发动」解释（0 以下已阵亡）。【大便】是全库唯一占用手牌上限的状态牌（countsForLimit 的 isStatusCard 排除项必须对它开洞），且必须常驻（void:false / statusExpiresEndTurn:false）。新增专用结算不要改 189 行硬约束文件（battle-combat.js / battle-card-playability.js）：用「包装既有 API」接入（BattleStatusCards.apply / BattleCards.put / WithererSkills.noIntentCost / BattleCombatSkillHooks）。BGM 逐字节复制不压缩；研究所素材 zip 是原始副本，删除会产生纯增量推送 DELETE，需人工复核。守护：tools/check-347-merged-ghouls.js 14/14 + 7 组 REVERT、tools/test-347-merged-ghouls-live.js 14/14。

- **virtiofs 读写瓶颈与本地盘镜像（工具链，2026-12-03）**：`/data/workspace` 挂在 virtiofs(FUSE) 上，实测逐文件 stat+read **26.10ms/次**，overlay2 `/tmp` 仅 **0.02ms/次**（约 1300× 差距）；`git diff --name-only` 并发/冷缓存 **130.89s**、串行热缓存 4.01s、加 `-c core.checkStat=minimal --no-optional-locks` 后 **1.58s**、`git ls-files -m` **0.90s**。全量 lint 慢的根因不只是输入：`/tmp/ym-lint-mirror/node_modules` 原先软链指回 `/data/workspace/qa-deps`（188MiB），eslint 启动 require 仍逐文件读 FUSE。现把 qa-deps 一次性 tar 顺序灌到 `/tmp/ym-qa-deps`（655s 一次性，之后永久增量），`lint_js_mirror.py` 自动检测本地副本并改写软链（不存在时回退原路径）。`lint_js_changed.sh` / `lint_js_full.sh` 统一走镜像，`lint_js_mirror.sh` / `lint_js_full.sh` 加同一把 `flock /tmp/ym-lint.lock` 串行化，杜绝并发抢 FUSE。实测 **26 文件 eslint 93.77s → 1.14s**、**全量 lint:js 119s → 16.95s（端到端 19s）**、增量 changed.sh 60s → 5s。增量脚本改用 `git ls-files -m + --others`（含新增文件，修掉新写 check 脚本漏过 lint 的问题）。诊断脚本 `ops/lint/_deplocal_bench.sh`、日志 `ops/cleanup/_deplocal_bench.log`。

- **全仓只读镜像 + git 统一加速（工具链，2026-12-03 续）**：`/tmp/ym-repo-mirror` 把 1781 个业务文件（77.38MiB，含 publish/assets 41MiB）整体镜像到 overlay2，排除 `.git/node_modules/.playwright-browsers/.qa-cache`；`ops/mirror/repo_mirror.py` 首次 tar 顺序灌入 52.23s、解包 0.21s，之后按 (size,mtime_ns) 增量同步 2~4.7s。`node_modules/` 与 `.playwright-browsers/` 还原成**真实目录**（内放指向 `/tmp/ym-qa-deps` 与真实浏览器路径的软链），否则 git 会把软链当未跟踪文件报出；`.git` 只读软链回真实仓库（check:bundles 的 publish-build-version.js 需要 `git rev-parse` / `git ls-tree`）。入口：`ops/mirror/check_all_mirror.sh`（镜像内 check:all）、`ops/mirror/run_in_mirror.sh <cmd>`（任意只读命令）、`repo_mirror.py --status/--bootstrap`。实测 **check:all 热缓存 27.0s → 3.4s（7×），6 项文件读取类检查 17s → 1.17s（14×）**，7 个关键护栏/实机在镜像内全绿，33 文件 sha256 抽样 DIFF 0，镜像与真实 `git status --short` 均 59 行、逐行一致。
- **git 调用统一加速与镜像写保护**：`ops/bin/git` wrapper 给所有 git 读/写加 `-c core.checkStat=minimal --no-optional-locks`（不改仓库 config），前置 `PATH=/data/workspace/ops/bin:$PATH` 即生效。实测原版 `git diff --name-only` 冷/冲刷 **228.30s → wrapper 1.52s**、`git status --short` 16.71→4.02s、`git ls-files -m` 稳定 0.83s。wrapper 对 `add/commit/push/checkout/reset/...` 等写子命令在 `/tmp/ym-repo-mirror*` 下直接拒绝（rc=2），防止镜像的 .git 软链污染真实 index。**纪律：镜像只读，所有提交/推送/暂存回真实仓库做；本会话后续 git 调用一律前置该 PATH。**

- **347 收尾纪律**：新增掉落牌必须有专属卡图（384×384 暗黑厚涂、去右下角水印、按内容 SHA256 前 8 位命名、注册 `card-art.js`），状态牌走 CSS 类名不加图；新增卡图后必须全库扫 `card-art` 数量硬编码并同步。研究所原始素材 ZIP 已于 347 删除，14 个解压素材与 SHA 清单保留；素材类护栏一律**自洽校验**（文件名内嵌 SHA8 + 大小 + 格式头），不得再依赖任何外部压缩包。历史归档文档保留原文 + 追加修订尾注，不改写当时事实。

- **依赖副本持久化（工具链，2026-12-03）**：`/tmp` 是 overlay2（快）但会被环境清空，`/data/workspace` 是 virtiofs（持久但逐文件读 26ms）。现持久卷 `ops/deps/qa-deps-snapshot.tar.gz`（188MiB → **50MiB** gzip 单文件）+ `qa-deps-snapshot.sha256`，运行时副本仍解到 `/tmp/ym-qa-deps`；`ops/deps/ensure_deps.sh` 幂等检测缺失即校验 SHA256 后恢复并补齐 4 个 playwright 软链。所有入口（lint 增量/全量、镜像 check:all、run_in_mirror、repo_mirror.py 本身）开头都调用它。**清空三个 /tmp 目录后的恢复演练：36s 内自动自愈，check:all 7/7**。快照不含任何凭据。
- **347 收尾补记**：【大便】状态牌原先只有 CSS `.poop-status` 褐色边框 +「便」图标、没有专属卡图，而眩晕/封魔/粘液/混乱/冰冻/地雷 6 张状态牌都有 → 补 `card-art-poop-status.f4dc0676.webp` 并注册 `art["大便"]`，card-art 总数 **65→67→68**（两张新牌 + 一张状态牌）。9 个历史脚本的卡图计数硬编码全部同步；347 护栏加 A14 + `noPoopArt` 反向组（默认 16/16、REVERT 9/9）。**纪律：改 `src/original/` 后必须重建 publish bundle 再跑浏览器实机**——本轮曾因只改源码未重建，`CardArt.url(大便)` 在产物里仍 fallback 到「眩晕」图，实机抓红后重建才 15/15。
- **研究所 BOSS 随机性口径（347 复查）**：`tenriEnemies` 的 boss 分支是 `sample([["tenri_eva"], ["tenri_ghoul","tenri_merged_ghouls","tenri_ghoul"]], state)`，`GameRandom` 为 seed+cursor 确定性伪随机，不同随机种子下两组等概率（240 次实测均落在 30%~70%），不是 337 期写死夏娃；`dungeon-enemies.js` 里「BOSS 固定夏娃」的过期注释已改为当前口径。真实 14 层路线 boss 节点按本轮随机源生成敌人。新增 `tools/test-347-cards-and-boss-live.js`（15/15）并登记 QA 目录。

- **347 推送回执（2026-12-03）**：业务版 commit **`28b57fbb252dd3ce2101632fb5d14707f8fba85d`**（父 `4b3725c` / 346 记账版），**PUT 74 / DELETE 1**（仅授权删除 `天日国鹰7研究所.zip`），单 commit、提交说明 12 行。三通道：全树 1775 blob DIFF 0 / MISSING 0 / EXTRA 0（DELETE 走 `base_tree + sha:null` 两步法）、contents **38/38** MATCH、codeload **44,551,882 B** 归档 **276 = 本地 publish 276**、MISSING/EXTRA/DIFF 全 0、**15/15** 内容断言。版本戳 `20260915-366`、公告 149 行、card-art 68 张。归档分支 `archive/pre-squash` 未受影响。**未出 366 包**；`deliveries/` 仍是 342 版整包。本记账提交仅同步 `.remote_head`（→ 业务版单 commit）、AGENTS 回执、开发日记回执 3 个文件。

- **牌对象标记统一收尾纪律（348）**：凡在 `beforeCardPlayed` / 出牌钩子往「共享牌堆原对象」写去重标记、伤害属性或免淫气字段，必须在 `BattleCardCleanup.clearPlayFlags` 里清掉或按原值快照恢复；否则牌库打空重洗后同一张牌回到别人手上会串效果。342 修过夏娃四个 `_eva*` 标记，348 又修了 `_ghoulSwarmDone` 与【尸女鬼淫手】的 `pleasure/damageTypes/noIntentCost`。新增组合用例必须包含「同一张牌重洗复用第二次」「未佩戴角色拿到重洗牌」两种路径。
- **改 src 后重建 bundle 的两步验证（348 事故）**：`node tools/build-publish-bundles.js` 之后先确认 `BattleCardCleanup / BattleCombat / BattleSystem` 等 runtime 全局都在，再跑浏览器实机；若 IIFE 中途抛错，battle-rules 后半段整段不执行，实机会统一报 "battle bundles loaded without their runtime"，容易误判成 bundle 装配问题。构建脚本走 `spawnSync("git")`，本环境需 `git config --global --add safe.directory /data/workspace/repo`（用户级）。

- **平衡模型口径（349）**：研究所普通级数值以 `check-349-tenri-balance.js` 为契约；调数值必须同步 7 个历史护栏里写死的数据表串（见 §349 清单）。**不要用「AI 自动回合循环」脚本当平衡结论**——技能限一次标记与响应挂起在夹具里不推进，会给出相反的假结果；只用真实 `useCard` 单次伤害 + 14 层回合预算模型，并把假设写进护栏。公告数值变更只追加到当期日期条目、不新增行、不改旧日期。

- **370 推送回执（2026-12-04）**：业务版 commit **`c90cce57d3b9595f5d343492bd38a678469ae4cb`**（父 `f5f8485f` / 347 记账版），**PUT 56 / DELETE 3**（DELETE 仅 3 份已授权的研究所素材清单），单 commit 三通道验证全绿：全树 1777 blob DIFF 0 / MISSING 0 / EXTRA 0、contents 60/60 MATCH、codeload 44,553,068 B / 归档 276 = 本地 publish 276 / 15/15 内容断言。348 女体徽章、349 两饰品 × 全库 46 件组合复查、8 只怪普通级平衡、英雄级怪物池实机与全库口径同步一次发布；版本戳 20260915-370 / electron 26.0915.370、card-art 68 张、公告 149 行。按既有口径 `.remote_head` 记业务版单 commit，本记账提交是它的子提交。**未出 370 包**；后续要分发需另行出包。

- **赏金路径组合必须与副本正常池一致（371）**：`DungeonEvents.applyBountyTargets` 走 `DungeonEnemyGroups.bossGroup / eliteGroup`，与 `enemiesFor` 是两套独立映射。新增副本/领主若只改正常池、不登记赏金映射，通用兜底 `["mecha_minotaur", boss.id, "skeleton_patrol"]` 会因池外 id 在 `fixedGroup` 里静默 `sample(pool)` 回退成随机怪（347 研究所实测出现三 BOSS 混编、被合体少女丢掉两只无垢队友）。改副本敌人池后必须同跑 `check-bounty-groups.js`（全副本赏金/正常组合一致）与 `check-371-tenri-bounty-fixed-strict.js`（7/7 + 3 组 REVERT）；`test-butler-manual-*` 三个 338 期脚本的 4 副本/8 首领/12 精英/21 探索分母也要跟着同步。

- **弃置手牌必须有飞牌动画（372）**：`BattleCards.put/putMany(..., "discard")` 在 `!opts.skipAnim` 时推 `discardBatch`（discard-card-fly），`"consumed"` 推 `burnCard`（consume-card-fly）；`showDiscard: true` 只写出牌区轨迹、**不等于飞牌**。新增/修改弃置类技能或饰品时绝不要顺手加 `skipAnim: true`——372 实测【记忆泡泡】回合结束清空、【无脑冲撞】与【战场扫射】代价牌因此让牌凭空消失。确实要跳过时必须在同一链里推 `queueResponse`（response 飞牌）或 `animQueue.push(type:"virtualPlay")`（决斗/反击/转换牌飞牌），护栏 `check-372-discard-flight-strict.js` B1/B2/B3 逐文件守这条。技能牌（`CardArt.isSkill`）按 334 设计不飞牌、改走发动目标线，不要给它补飞牌。

- **373 目标线：自动发动技能必须显式补线**：334 的 `BattleTargetLine.record` 只挂在 `useCard` 与 `utils.directDamage` 两处，且 `isSkillLike` 只认 `_skill / skillName / _relicSkill / virtual / _entityConversion / _pakikiRaid`。**准备 / 结束阶段、标记判定、状态触发类自动技能没有技能卡对象**，`type:"skill"` 纯结算载荷走 `damage()` 主链（`resolveDamage`）根本够不到挂点，走 `directDamage` 也因载荷不带 skillLike 被挡。新增这类技能时必须在发动台词处调 `BattleTargetLine.mark(state, actor, targets, cardName)`（单个 unit 或数组都行，内部复用判据 / 群体 allTargets / 存活过滤 / 去重）。**不要**放宽 `isSkillLike` 去认 `type:"skill"`——会把状态 DOT 与连击追加段一起误画线。**豁免**（不补线）：状态 DOT、连击追加段、技能卡内部伤害载荷（技能卡本身已画线）、响应牌、状态牌、自我目标。护栏 `check-373-target-line-coverage.js` 按技能名精确收 19 处调用点 + D3 守豁免清单。

- **373 复查补充：自动发动技能的两类系统性盲区**（首轮按 `type:"skill"` 伤害载荷扫描漏了 4 处，务必按下面两条线索反向审计）：①**技能卡以自己为目标**（`targetless` / `target=self`，如【离子导弹】【神奇怀表】【潜能爆发】）——`record` 因自我目标直接返回 false，但技能效果实际指向全体敌方；②**纯标记 / 状态效果没有伤害载荷**（如【贪食之梦】转移食能、【神奇怀表】挂时停）——根本没有 `damage()` / `directDamage()` 调用，两处结算挂点永不触发。另需区分「装填技能卡已画线」与「另一回合独立发射未画线」（【坦克炮弹】）。审计时以 **`BattleLines.skill(...)` 发动台词（含 `line(...)` / `skillLine(...)` 包装与跨行写法）** 为单一真相源取差集，不要只扫伤害载荷。**最终 23 处 mark 调用点**（快乐梦境红 / 黑判算 2 条），护栏 `check-373-target-line-coverage.js` 按技能名精确收集并守 23 处 + 豁免清单。

- **时停守卫按「技能归属方」判定，不是当前行动单位**：334 期的时停覆盖复查按「模块→引用者→聚合链」验证守卫可达性，会漏掉**在别人回合里由敌方发动**的技能。典型：`battle-prepare-sequence.js` step 1 的 `TenriJaminSkills.prepare` / `TenriPakikiSkills.prepare`（射线每回合雷伤、火箭筒齐射、快乐梦境判定）、`battle-combat.js` 玩家出牌链里的 `BattleCombatPakikiHooks.intercept`（梦无效化 / 梦穴突袭）—— 行动单位是被标记的我方角色，`tsBlocked` / `shouldSkipTurn` / `battle-end-phase.timeStopped` 都看不到技能归属方，必须在**技能模块内部**显式按归属方 `MieryulaTimeStop.isSkillDisabled(caster/pakiki/unit)` 守卫（与 `ruins-witherer-common` / `tenri-institute-common` 同口径）。施加者已离场的安全代理不带标记，不应误拦；状态 DOT 与纯规则清算仍按既有口径豁免。新增此类「回合外、跨阵营发动」的技能时先跑 `check-bounty-bond-timestop.js` 与 `test-timestop-tenri-live.js`。
- **379 指向线（三国杀口径）**：选中手牌后**不得有任何线**——`battle-action-target-bindings.js` 禁止再注册 `pointerenter/leave` 悬停预览，`BattleEffects.sync` 禁止再调 `groupTargetUids` 兜底（那是群体牌「刚选中就画全体线」的根因）。指向线只认玩家真正点击/拖放指定的目标：`uids` 只由 `pendingTargetUids / pendingTargetUid` 构造并过滤 `actor.uid`，移开鼠标线保持、切换目标重画、`clearTarget` 收线。出牌飞行线与 334/373 技能发动目标线一律保留，别把「取消预览线」做成「取消所有线」。新增卡牌/技能时不要靠 hover 预览提示，选中态高亮交给 `targetAllowed`，指向线交给 `chooseTarget`。
- **380 指向线起点（三国杀口径）**：`BattleEffects.sync` 的指向线一律以 `unitArt(actor.uid)`（行动者自己头像）为起点，四条画线路径（单体兜底 / 多选 / 组合进攻借刀主线 / combo 主线）统一用 `center(origin)`，禁止再写 `center(card)`；头像 DOM 未就绪才退回牌面。**不要改 `BattleEffectPlay.playCard` 的 `from`**——出牌飞牌线是牌从手牌区飞向目标的动画，仍从牌面起飞；334/373 的技能发动目标线本来就从 `unitArt(event.uid)` 起，也别动。三者语义不同，别把「起点改成头像」做成「所有线都从头像起」。
- **羁绊任务契约**：`completeDungeon` 必须同时校验 `run.complete`、`task.missionId === run.missionId`、`run.party.includes(charId)` 与 `run.activeParty.includes(charId)`；**不是通关任意副本**。羁绊池 = `state.chars` 里未锁定角色（`state.chars` 严格由 `GameData.characters` 全表构建，34 名），按 `charId` 去重，未解锁角色不入池。改这块必须同步跑 `check-bounty-bond-timestop.js`（B/C 组）。

- **380 推送回执（2026-12-04）**：371~380 累积业务版 commit **`3f55eff18690e4e8a33623cc9fa8f44b6c8697a8`**（父 `532b0f20` / 370 记账版），**PUT 69 / DELETE 0**，与真实 `git status` 69=69 逐项一致、无本地专属文件混入、全库 token 明文 0 命中。三通道验证全绿：全树 1790 blob DIFF 0 / MISSING 0 / EXTRA 0、contents API 69/69 MATCH、codeload 44,560,160 B / 归档 276 文件 = 本地 publish 276 / 15/15 内容断言（ARCHIVE_SHA256 `6bb3d5d7…`）。版本戳 `20260915-380` / electron `26.0915.380`、公告 149 行、运行时源码 527 个 0 个超 189 行。**未出 380 包**；本记账提交是业务版的子提交，`.remote_head` 记业务版单 commit。

- **381 记忆文件 / 设定文档口径同步（2026-12-04，本地未推送）**：按 §336「口径变更时回头扫旧文档」纪律复核 380 版，修正 12 处历史漂移（完整清单见 `docs/开发日记.md` §381）：①本文件状态指针 331→380、硬约束 ≤200→**≤189 行**、deliveries 口径；②英文契约补 327/334 修订尾注、347 补 348 女体徽章、末尾补 371/372/373/376 汇总契约；③`docs/07-UI描述.txt` 与 canonical `interaction-visual-reference.md` 的「悬停预览线 / 确认才画线」改为 379/380「点击指定目标即画指向线、起点为行动者头像」；④`docs/original/tenri-institute.md`、`06-副本.txt`、`docs/README.md` 的 7 只怪 / 1 领主 / devLocked / 4+1 placeholder 改为 8 只 / 2 领主 / 第 5 个正式副本，并写入 380 入口与随机性复核；⑤`docs/05` 保留「女N」原文 + 追加 348「女体N」专属徽章尾注；⑥`docs/12` 与 `reference/README.md` 的 zip / 清单 / 重平衡口径统一到 348/349，合并重复粘贴段。**纪律**：只改当前契约、历史条目保留原文 + 追加修订尾注；`## NNN … contract` 等护栏锚点一字不动（25~30 个护栏脚本按字符串断言读这些文档，§336 曾误删 307/321 锚点导致假红）。改完必须跑受影响护栏 + REVERT 矩阵 + `check:all` + lint 收口。本轮纯文档，未改 `src/`、未重建 bundle、版本戳仍 `20260915-380`、未推送 / 未记账 / 未出包。

- **381 推送回执（2026-12-04）**：用户明确「确认待推，推送」后，381 文档同步 **11 文件 / DELETE 0** 单 commit 推到 `main` = **`b3081d56604ce4a2980196fcf3358d27f7152678`**（父 `93a72090` / 380 记账版），tree `1a2cd76b`、truncated=False；推送前 dry-run 通过、PUT 清单与 `git diff --name-only` 11=11 逐项一致、无本地专属文件混入、全库 token 明文 0 命中。三通道：全树 1790 blob DIFF 0 / MISSING 0 / EXTRA 0、contents API **11/11 MATCH**、codeload 44,560,698 B / 归档 276 = 本地 publish 276 / **15/15** 内容断言（ARCHIVE_SHA256 `c0827def…`）。**上面 381 条目标题的「本地未推送」是当时工作树状态，以本回执为准**。业务版为纯文档同步，未改 `src/original/`、未重建 bundle，版本戳仍 `20260915-380` / electron `26.0915.380`、公告 149 行、card-art 68 张、运行时源码 527 个 0 个超 189 行。按既有口径 `.remote_head` 记业务版单 commit，本记账提交是它的子提交；**未出 381 包**（380 亦未出包），归档分支 `archive/pre-squash` 未受影响。
