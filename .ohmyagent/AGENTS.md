# OhMyAgent 项目记忆入口(每次会话自动加载)

本文件由本环境(.ohmyagent/AGENTS.md)在每次会话启动时自动读取。
仓库根目录的 `AGENTS.md` 是给游戏工作室工具链用的项目入口,本环境不会自动加载,内容不要重复维护。
本文件只放"路由 + 必须一开始就知道的约束",细节一律进 `docs/` 体系,避免双份事实。

## 项目是什么

- 游戏工作室 Game Studio 项目 `2971485` 的**纯静态 HTML5 卡牌/战斗游戏** + 大型 QA 工具链。
- `publish/` = 已构建的线上运行时(入口 `publish/index.html`);`src/original/` = 开发期模块化源码(约数百个 JS);工具链把 `src/original/` 打成 `publish/bundles/*.min.js`。
- 硬约束:禁止服务器/端口/后端框架;横屏为主、基线 1280x720;`publish/` 下路径全 ASCII 且无空格;每个 JS ≤200 行。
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
| `docs/reference/` | **权威数值/素材快照**:废墟沙城怪物属性清单、研究所立绘与BGM素材清单(md+csv);设计稿与实现冲突时以此为准 |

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
| `06-副本.txt` | 正式副本 4 个(机械工厂/水下列车/兽人地下城/废墟沙城);另有【天日国鹰7研究所】第 5 个副本骨架,入口仍占位「未开发完成」 |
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

## 当前状态指针(2026-11-30,只给指针不记流水)

- **远端**: `main` = `419f34bad7f2aca89648f17b76a7d4b6a74cffae`(2026-11-30 推送成功)= **325 版**,tree `f72fa4866e652f10777ca7f1c8b1bba9fc1437f4`,1726 blob,父 `ab0e35d8`(320);单 commit 推送 48 改 + 1 删(纯增量 48 blob + tree `sha:null` 删除 1 条),三通道验证(whole-tree 1726 blob DIFF 0 / contents 40/40 / codeload 39,386,219 B、267 publish 文件逐字节一致 + 15/15 内容断言)全通过。内容:321~325 累积——勾玉图标与技能栏唯一入口、322 文案/飞牌/爱心三修、324 头像旁徽章取消与四饰品玩家侧复核,见 `docs/开发日记.md` §322/§324 与 §325 推送回执。
- **本地记账**: 本次提交「【记账】325 版已推送 419f34ba」;321~325 全部改动已推远端,工作树 clean。按既有口径远端存推送时快照,3 个记账文件(`.remote_head` / `.ohmyagent/AGENTS.md` / `docs/开发日记.md`)下次推送自动带入。
- **版本**: 本地 `20260915-325` ×13 + villa.css ×4 + electron `26.0915.325`,**325 已推送**;远端 325(419f34ba)。**320 易错点**:①按回合号登记的 `SkillOncePerTurn.SPECIAL`,所有 `blocked(actor, card, battle)` 调用点必须传 `battle`(`RuinsEnemySkills.isSkillBlocked` 曾漏传,`undefined === undefined` 恒 true 静默吞技能);②「出牌阶段限一次」技能必须有真实 `BattleSystem.useCard` 端到端断言,只测聚合层或 `canPlay` 会绕过守卫;③文件超 189 行按 §316 安全拆分纪律整体搬函数,禁止删注释凑行数、必须做等价对照。**新精英易错点(308,【魔王军枪炮师杰明】)**:①研究所池从 4 普通怪变 4 普通 + 1 精英(`tenri_jamin`),6 个既有研究所严格护栏已同步;②勾玉蓄力图标未满置灰/满 4 点亮显 `N/4`;③立绘与 BGM 逐字节接入不得压缩;④**实机三项红全是真 BUG 且已修**:射线转移必须以**施加者**为基准取敌方(不能用死者)、`BattleCharacterCardStorage` 的 `take` 必须导出(否则 `release:"manual"` 的存储牌永不结算)、击杀判定不能用 `alive(目标)`(死后 hp≤0)而要用「本次伤害把存活目标打到 hp≤0」;以后新增"置于角色牌上"或"杀死后触发"的技能先照这三条自查。
- **deliveries/**: 最新是 2026-11-30 的 **320 版 zip**(另有 307 版 asar/zip)。**不含 321~325 任何改动**(勾玉徽章取消、技能栏唯一入口、322 三项表现层修复、324 玩家饰品复核都不在包里);321~325 内容均已推送但**未重新出包**,要分发须重新出 325 包。
- **非锁定技台词口径(294~297 修复,易错点)**:台词 / `「XX 发动了 Y」`字幕 / `「发动技能【Y】」`战报**只能在确认发动分支**播放;挂起「可发动 / 请选择」提示阶段一句都不能播,点「跳过 / 不交 / 放弃」后不得残留。已删除废弃的 `skillWhenPromptVisible`;`BattleLog.maybeRelicCaption` 的 `NOT_ACTIVATED` / `SKIPPED_SKILL` 两道守门拦住提示与跳过日志,真触发(含「拼花失败」「触发,跳过弃牌阶段」等)仍正常显示。
- **全库饰品三类口径(294~297)**:
- **饰品非锁定技跳过(306 检查轮,易错点)**:
- **反击类触发口径(306,易错点)**:唯一真相源 `battle-counterattack-rules.js` 的 `isTriggerCard / isSingleTriggerCard`——**所有反击/反制类技能只由【杀】触发,实体杀与虚拟杀都算**;战术牌、`type:"skill"` 载荷、状态 DOT 不触发。6 个触发点:复仇反击/贝尔蒂丝受伤反击、刺刀AK47、终焉回旋斩、电磁反制装置、剑盾反攻、血色刺伞;【心血之咒】【以牙还牙】按需求回原版口径(前者任意实体牌/虚拟牌伤害、后者实体牌伤害),不接统一判据。反击生成的虚拟杀必须带 `counterattack:true` 防 A→B→A 连锁;纯受击收益类(半魅魔血/狂战意志/精灵守护)不动。响应链必须把被响应的牌透传给血色刺伞(`triggerCard / responseTo / threatCard / effectiveCard`),否则按「不触发」处理。`tools/check-counterattack-triggers.js`(静态+vm 矩阵+12 组反向) 与 `tools/test-counterattack-triggers-live.js` 已登记 QA,新增反击类漏接判据会精准打红。全库 🔵 饰品恰好 2 件——【霹雳之锤】专属「放弃发动」(`data-cancel-hammer`)/【血色刺伞】通用反击面板「跳过」(`data-counter-trigger-skip`),两者在 `battle.locked` 态都真实可点;⚔️ 主动技 6 件靠「出牌阶段限一次,你可以」不选即跳过,⭐ 锁定技 32 件自动生效不需要跳过。`BattleLog.maybeRelicCaption` 的 `NOT_ACTIVATED` + `SKIPPED_SKILL` 两道守门必须同时拦住 `showRelicCaption` 的**「使用了」字幕分支**(`RelicSystem.isActive=true` 的主动技饰品文案 `${unit.name} 使用了 ${name}`)——去掉守门,「可发动 / 放弃发动 / 跳过 / 发动失败」日志会立刻复现「你使用了 XX」字幕(306 轮 vm 反向对照已硬证)。既有 `check-nonlocked-prompt-caption.js` 的 vm sandbox 此前写死 `isActive:()=>false`,只测到「触发了」,306 轮改为 true 并补 B4/B5;新 `check-relic-nonlocked-skip.js`(逐件枚举 3 数据源不写死名字) + `test-relic-nonlocked-skip-live.js`(真实点击) 已登记 QA,以后新增 🔵 饰品漏配跳过入口或守门退化会精准打红。`relics.js` 的 `skillsForNames` / `skillIcon` 是单一真相源——`activeCard` → ⚔️ 主动技(不加前缀);`skillType:"trigger"` → 🔵 非锁定技(`effect` 以「非锁定技,」开头 + 含「你可以」+ 有跳过入口);其余 → ⭐ 锁定技(`effect` 以「锁定技,」开头 + 不含「你可以」)。**饰品有 3 个数据源**:`data-relics.js`(18) / `data-ruins-content.js`(10) / `data-future-relics.js`(12,末尾合并 ruins 10);286/651 轮只扫前两个,漏了【血色刺伞】(可选发动却一直 ⭐ 无前缀),297 轮补齐 🔵。新增饰品/技能漏写标签、图标与语义不符,`tools/check-relic-skill-tags.js`(vm 加载 3 源逐件校验 40 件)+ `tools/check-nonlocked-prompt-caption.js` 会立刻打红,均已登记 QA 目录,别再靠人工记忆扫数据源。
- **追魂之刃(307,易错点)**:追魂之刃**不是额外结算**,是原实体【杀】被【闪】抵消后的再次使用;重放牌内部仍带 `virtual:true`(只为跳过手牌移动、避免触发伊迪斯电锯剑 / 终极刀魔 / 三头齐攻等额外结算类技能),但造成伤害时按实体单体【杀】口径触发【锁魂镰刀】。唯一判据 `CardUtils.isSoulScytheTriggerCard`:`isEntitySingleKill` 或 `card._soulBladeRepeat && isSingleKillCard`;普通虚拟杀 / 群体杀 / `type:"skill"` 载荷仍不触发,`soulBladeCard` 用 `_soulBladeRepeat` 拒绝二次重放。此前旧判据 `isEntitySingleKill` 把重放牌当虚拟派生杀拦掉,导致追魂之刃触发使用的杀造成伤害后不触发锁魂镰刀。卡面描述删去原先关于不消耗资源的话、战报去掉「额外」,docs/03、deepseek、设定契约、公告、静态护栏(含 8 组反向)与实机专项已登记 QA。
- **角色牌存储牌机制(298,易错点)**:
- **扣置飞牌背面朝上(305,易错点)**:`placeStoredCards` 必须用 `BattleEffectCardDOM.back()` 且清空 `.card-flight-front`（`replaceChildren()`），叠层 CSS 也要用 `succubus-card-back.*.webp`;**禁止**用 `front(cards[0])`——那会把第一张被扣牌的牌名/卡图/效果文字显示出来,违反「扣置于武将牌旁的牌移出游戏、背面朝上」口径。返还 `gainCards` 仍走 `transfer` + `revealFace`,不要跟着改成背面。`tools/check-stored-card-face.js`(12/12 + 4 组反向) 与 `tools/test-stored-card-face-live.js` 会拦住退化,均已登记 QA 目录。参考三国杀界徐盛【破军】「扣置于武将牌旁 / 移出游戏直到回合结束」规则。新增 `battle-character-card-storage.js`(`window.BattleCharacterCardStorage`),数据 `unit.storedCards=[{card,source,ownerUid,release,storedTurn}]`,提供 `store/cardsOf/count/namesOf/release/endTurn/discardForDead/clear`。【魔刀阿波罗】扣出的牌放目标自己的角色牌上(存储牌,不计手牌、不能使用/打出/弃置),头像「存×N」徽章公开可见,扣置/返还动画以角色牌为起落点,任意角色回合结束由该角色获得并进手牌,阵亡直接入弃牌堆,旧档 `nanaliSealed` 自动迁移。**以后任何「放到角色牌上/武将牌上/存储牌」的新技能必须走此模块**,别再建私有暂存字段;`release` 支持 `anyTurnEnd`(现行)/`currentTurnEnd`(界徐盛严格口径)/`manual`。护栏 `tools/check-character-card-storage.js`(19/19 + 6 组反向)与实机 `tools/test-character-card-storage-live.js`(12/12)已登记 QA 目录。
- **一次性放牌 + 存储牌返还(299~300,易错点)**:`BattleEffectCardMotion.placeStoredCards` 负责【魔刀阿波罗】扣置牌「一次性放到角色牌上」——整批 1 个 DOM(叠层 + `×N` 角标)/1 段动画/1 次 `cardLand`,`sealCards` 事件须带 `toCharacterCard + placeOnce`;敌方 `handSpot` 退化成 `unitArt` 会让起点终点重合,函数内距离 <24px 时把起点抬到角色牌上方(夹回视口)。**别只看 `stagger:0` 就当「一次性」**:`flyFrontCards` 仍会为每张牌各建一个 DOM。**存储牌回合结束返还是规则清算不是技能发动**,放在 `battle-end-phase.js` 的 while 全部步骤成功后、`cleanupTurn` 之前无条件调用 `BattleCharacterCardStorage.endTurn(state)`;时停会 `steps.length=0`,挂 steps 里会被吞、牌滞留。护栏 `check-character-card-storage.js`(21/21 + 8 组反向,含 `timestop`/`once`)、实机 `test-character-card-storage-live.js`(13/13,A3b spy 数 DOM/落位)、`test-apollo-storage-deep-live.js`(11/11) 已登记 QA 目录。
- **验证环境易错点(300)**: 容器负载高时 Playwright 默认 `timeout:60000` 会在 `Tearing down "context"` 阶段假失败（测试体断言已全过、截图/trace 也生成）；用 `node node_modules/@playwright/test/cli.js test --timeout=180000 <spec>` 单跑即可，别误判成功能回归。本轮 7 个预览 spec 放宽后 7/7 通过。
- **手牌数显示相对增量(301~304,易错点)**:任何改变角色手牌数的动画事件必须携带 `visualHandDelta` 并按 `Math.max(0, current + delta)` 推进 `unit.visualHandCount`(`current = unit.visualHandCount ?? event.visualHandBefore ?? …`),**禁止用事件发生时的绝对快照覆盖**。`sealCards`(阿波罗扣置)此前漏了这条,队列里两次扣置之间夹着目标获得牌时会把 `syncIncomingHand` 已加的增量抹掉(实测 `6→4→3→1` 应为 `6→4→3→2`)。与 `BattleCards.queueResponse` / `battle-effect-handlers.response` 同口径;旧事件无 delta 时兜底绝对快照。相对增量必须**按事件幂等消耗**(`event._handDeltaApplied`,重播跳过),否则预览夹具/动画恢复重播同一事件会重复扣减(既有 `preview-battle-effects` 的后台 drain 实测会先消费队首);旧无 delta 事件仍绝对快照兼容。护栏 `check-character-card-storage.js` A13/A15 + 反向 `handDelta`/`absCover`/`idempotent`、实机 `test-apollo-handcount-matrix-live.js`(26/26,含扣 0/1/2/3/多张、扣牌数>手牌数、目标空手、连击不同扣牌数、真实 useCard、混合队列、重播幂等)已登记 QA 目录。
- **🔵 技能口径(易错点)**: 全库 **19 个** `🔵` 技能(含 8 个敌方技)公开描述一律以
  「非锁定技,」开头,权威源 `src/original/data-*.js` 的 `skills[].text`;
  `card.text` 是出牌卡面说明不加前缀。敌方 🔵 由 AI 自动决定,不设玩家跳过。
  玩家侧跳过入口三类:① 通用反击面板「发动/跳过」(`data-counter-trigger-skip`,
  复用给复仇反击/终焉回旋斩/护母反击/刺刀AK47/血色刺伞;螺旋桨 290 后续已改锁定技,不再共用);
  ② 8 个专属提示条按钮(各有 `data-*-skip`,含 `data-ophelia-guard-skip`);
  ③ 仅转换技(突破重围)按语义不设独立跳过。【为我护驾】已按三国杀曹操【护驾】
  改为真正非锁定技:不再要求自己没有【闪】、用「你可以指定」、提示条有
  「跳过(不发动)」;跳过后回到正常响应链(有闪自动出、无闪才由原目标承伤)。
  判定已提前到自动响应之前,触发范围收窄为「成为单体【杀】的目标」
  (`CardUtils.isSingleKill`),全体类杀牌不护驾;连击杀只在第 1 段弹窗。
  **🔵 饰品曾 2 个(霹雳之锤/螺旋桨,`skillType:"trigger"` 动态挂图标)的 `effect`
  补过「非锁定技,」前缀**;286 轮只覆盖 `skills[].text`,别再漏饰品数据源。
  (螺旋桨 290 后续已改锁定技,现只剩霹雳之锤 1 个 🔵 饰品,见下文。)
  `battle-damage-resolution.js` 已预防性拆出伤害修正链子模块
  `battle-damage-resolution-modifiers.js`(主 145 行),装配点显式抛错;
  按单文件读该文件做静态断言/vm 的 fixture 走 `split-source-view.js` 拼接视图。
  **螺旋桨 290 后续已改锁定技**(去掉 `skillType:"trigger"` → ⭐,effect「锁定技,」),
  玩家侧不再弹发动/跳过面板、自动触发;全库 🔵 饰品只剩霹雳之锤 1 个。
  护驾深查修了 2 个真 BUG:出闪/cancelKillCard 出口漏设 `_opheliaGuardDone`
  → 连击剩余段重复弹窗;被时停者仍能发动护驾 → 已补 `isSkillDisabled(target)`。
  4 条出口(承伤/出闪/cancel/跳过)都必须打标记,改护驾时别再漏。
  **`data-dimension-transfer-skip` 是次元转移独一份,没有被其它技能复用**;
  各跳过恢复链不同,不强行抽成统一组件。
- **术语口径(易错点)**: 全库旧三字技能标签已统一为「**非锁定技**」(三国杀语义:
  锁定技=到点强制发动,非锁定技=描述含「可以」、玩家可选择不发动);
  「触发技能」等复合词保留,历史公告按既有口径不改。【榨取精华】【次元转移】
  描述带「非锁定技,」前缀,次元转移图标为 `🔵`,提示条按钮为「跳过(不发动)」。
- **研究所摸牌口径(易错点)**: `drawPerTurn` / `initialDraw` 字段存的是**加成值 N**,
  引擎按 `2 + drawPerTurn` / `4 + initialDraw` 结算
  (`battle-runtime-helpers.js` 的 `turnDrawCount` / `initialDrawCount`),
  `ui-common.js` 的 `baseValue` 面板同样加 2 / 4。用户稿「基础2 + N / 基础4 + N」
  的 N 才是落库值:突击队 1/1、防爆队 2/3、清理机器人 3/2、食尸鬼 1/1,
  实摸 3/5、4/7、5/6、3/5。**不要再把实摸总量写进字段**
  (会每回合多摸 2 张、开局多摸 4 张)。全库其它角色/副本同口径,改公式会带偏全体。
- **技能牌口径**: `_skill` / `skillName` 对象是技能结算载体,**不能删**
  (useCard 跳过手牌移出、战报「发动了」、shownPlayed / 存档 / 飘字依赖)。
  视觉层已删干净:53 张技能牌图 0 残留、`CardArt.isSkill` 不解析卡图、
  出牌区 `ui-battle-trail.js` 过滤、`BattleEffectPlay.playCard` 与敌方
  `enemyPlay` / `virtualPlay` 三条动画链均不生成 projectile。普通实体牌 / 虚拟杀 /
  追加伤害段飞牌演出不变。
- **测试战斗 BGM**: `hall-test-actions.js` 的 `testBattleMissionId(selected)` 按所选敌人
  反查 `GameDataWorld.enemies` 分组,全同副本才用该副本 id;研究所 4 只普通怪不带
  各自 `bgm`,回落到 `mission.bgm` 的新无缝战斗 OGG;混合 / 空 / 未识别退回
  `machine_factory`。正式副本链与 28 首 BGM 全量口径不变。
- **权威数值源**: `src/original/data-tenri-institute-enemies.js`(用户原稿)、
  `data-ruins-sand-city-enemies.js`;快照见 `docs/reference/`。研究所入口保持「未开发完成」。
- **复活链口径**: `SakuraRisaSkills.preventDeath` 是丽莎【不死食尸鬼】与研究所
  【快速复生】共用唯一免死入口,全库 10 个 `BattleHpValue.applyDamage` 调用点
  (3 主链 + 7 生命流失路径)均已挂接;两条 `beginTurn` 按 `isRisa` / `isGhoul` 互斥。
  【自爆倒计时】主动自毁按既有设计为豁免。
- **已知边界**: Electron 仍是 `loadFile`(file: 协议),WebAudio 采样级路径只在
  http/https/app 协议启用,桌面端当前走原生 loop 回退;QA logic 组两个历史红项
  (洛基 3 级魔力 / 存档恢复敌方出牌阶段)与本轮无关,未修。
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
- 「快乐玩具」就地转换后必须在 `useCard` finally 与阵亡弃牌前 `revertHappyToy`，否则原战术牌在牌库里永久变【淫杀】。「淫杀」用 `directDamage` 且载荷带 `damageTypes:["pleasure"]`，别走普通杀牌 resolver（会按 attack 结算、不挂敏感）。
- 「零头小利」AI 分支必须自己结算，不能调 `resolvePakikiProfit`（picker 只在玩家侧设置，AI 调会让展示的 3 张牌凭空消失——半成品真 BUG）。
- 两个专用 picker（`pakikiProfitPicker` / `pakikiGluttonyPicker`）必须进 `BattleCounterTriggers.hasPromptLock`；贪食之梦在结束阶段返回 false 挂起 endPhase，解决后走 `continueAfterInterruptedActions → finishTurnAndAdvance → endPhase.run` 从 `endPhaseStep` 续跑，与 310 火箭筒同口径。
- 快乐属性 `pleasure` 注册在 `battle-damage-attributes.js` 的 `order` / `names`，粉色爱心飘字靠 `.float-num.damage-type-pleasure::before`；三枚徽章在 `ui-battle-units-status.js` 的 tip/text/class 三处都要改。
- 描述副本四处：数据表 `data-tenri-institute-enemies.js` / `data-tenri-pakiki-content.js`、`docs/05`、`docs/12`、`docs/original/game-settings.md`；新增敌人必须同步怪物池、bundles.json、runtime-globals、data-future-relics 合并、card-art 登记、台词表 `BattleLineData.tenri_pakiki`。
- 312 新增易错点：①`battle-combat.js` 有 189 行硬约束，帕琦琦四处挂点必须走 `battle-combat-pakiki-hooks.js`，别再往主文件里堆；②用户提供的 BGM 禁止压缩/转码，超过 `check-asset-budget.js` 的 per-file 上限时走 `UNCOMPRESSED_SOURCE_AUDIO` 白名单 + SHA256 硬校验，不要动 21 MiB / 1.75 MiB / 2 MiB 三个既有阈值；③QA 目录 `validate` 只强制登记 `test-*.js`，`check-*.js` 不强制（但严格护栏按 308 惯例也登记）；④新增卡图必须裁掉生成水印后再进 `publish/assets/generated/cards/`。
- 梦穴突袭的虚拟牌是【淫杀】（用户 312 更正），不是稿面误写的另一个牌名：虚拟牌必须带 `pleasureKill: true` 才会经 `handleSkillCard` 走 `usePleasureKill`（魔力值快乐伤害 + 敏感），只改 `name` 会退化成普通虚拟杀按攻击力结算。`tools/check-tenri-pakiki-strict.js` 的 E4 会扫全库旧牌名残留，别再写回去。
- 313 新增易错点：①新战术牌若走自定义 `useSkillCard`，必须显式接 `specials.repeatTactic`，否则【克罗研究记录】会静默漏额外结算；②任何「选牌/点人」提示锁都要纳入 `BattleCardResumeState.paused` 并在解锁点调 `BattleSystem.resumeInterruptedActions`，别让【知识吸收】【战斗演练】【克罗研究记录】和别的提示条同时弹出；③`check-tenri-card-chain.js` 会扫全库 22 张杀牌文案，漏写淫气成本或写回旧资源名都会打红；④【肉欲之欢】只认 `CardUtils.isSingleKill`，不要退回群体杀触发。
- 313 续跑易错点：①历史护栏里硬编码的版本戳（如 `includes("20260915-312")`）改成数值 ≥N 判定，否则每次升版都会误红；②card-art 数量断言要跟着新增卡图同步（现 63 张）；③`battle-action-share-selection.js` 逼近 189 行，新增收尾逻辑优先精简注释/合并空行，别再往里堆；④vm 同步夹具若去掉 async，必须同时去掉函数体内新增的 `await` 前缀，否则 vm SyntaxError（浏览器里合法，容易误判为产品 BUG）。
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
- **331 推送回执（2026-12-01）**：用户明确「确认待推，推送」后单 commit 推到 `main` = `ec43c9f5001f06731ec710dcea33ed448aeca552`（父 `942613f` / 330），30 文件 / DELETE 0（27 改 + 3 新增）；blob 30/30 SHA 相符、tree `b03a2510`、1738 blob、通道① DIFF/MISSING/EXTRA 全 0、通道② 29/29 逐字节 MATCH、通道③ codeload 39,395,433 B / 267 文件 / 15 项内容断言 + 20 项远端读回断言全过。本地记账提交「【记账】331 版已推送 ec43c9f5」，工作树 clean；按既有口径远端存推送时快照，3 个记账文件（`.remote_head` / `.ohmyagent/AGENTS.md` / `docs/开发日记.md`）本地领先一拍、下次推送自动带入。**版本**：`20260915-333` ×13 + villa.css ×4 + electron `26.0915.333`，文档口径记 §331 轮。**全量矩阵**：70 个 check 默认 61/70、305 组 REVERT 287/305，9 个默认红项与 18 个不精准全为既存口径/环境项（旧「4 普通+1 精英」断言、BGM 1.75 MiB 预算、Node 24、Playwright 路径、bundle 体积），不在 `check:all` 门禁内。**deliveries/** 仍是 330 版两包，不含 331；要分发须重新出 333 包。
