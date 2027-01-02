# Original Game Settings Memory

This file is the durable index for game `2971485`. It does not replace code. The JavaScript sources under `src/original/` and runtime assets under `publish/` are the canonical game settings, and this file tells future work where to read before editing.

Repository-wide rules, architecture, design goals, visual routing, known risks,
and verification policy are split into the documents indexed by
`docs/README.md`. Exact
gameplay values and behavior remain here rather than being duplicated in
`AGENTS.md`.

## Battle MVP Settlement

- Victory settlement ranks the allied team by actual battle contribution and highlights first place as MVP.
- Tracked contribution: enemy HP damage, effective healing, real kills, cards used, and response cards played.
- Overkill damage is capped at the target's HP immediately before the hit. Friendly damage does not count.
- Poison and burning damage are credited to the unit that applied the status. Poison stacks use the latest applier as their source; each burning card retains its own applier, including after the card changes zones or holders.
- A defeat caused by poison or burning grants kill contribution to the credited status source.
- One player-visible card or skill activation counts as one card use. Internal virtual cards generated only to resolve another card or skill use `skipMvpCardCount` and do not add another card-use contribution.
- 军令状 counts exactly once through its generated virtual 【魔王军入侵】; the outer relic activation does not add a second card use.
- A unit waiting for Sakura Risa's pending revival does not grant a kill.
- Full-health restoration from Sakura Risa's resurrection is excluded from healing contribution.
- Fixed score formula: `damage + healing * 0.85 + kills * 10 + responses * 2 + cards * 0.5`, rounded to the nearest integer.
- MVP settlement is display-only and must not change gold, drops, battle rewards, or combat balance.

## Game Identity

- Title shown on the start screen: `魅魔杀`
- Core structure: JavaScript sources in `src/original/`, compiled into a static HTML/CSS/JavaScript game in `publish/`
- Startup delivery: `tools/publish-bundles.json` splits the required title-screen
  runtime into ordered deferred `startup`, `startup-store`, and `startup-app`
  bundles. Runtime/data load first, storage and LocalCore load second, and UI,
  application boot, and runtime recovery load last. Hall, battle, and dungeon
  remain deferred scene bundles.
- Main loop: villa/hall management, party setup, dungeon exploration, card-based battle, rewards, unlocks
- Published entry point: `publish/index.html`
- Opening flow: `publish/index.html` opens directly on the landscape title screen. The game is designed for mouse and keyboard with `1280x720` as the primary visual baseline, while the root shell always fits the current iframe viewport. `html`, `body`, and `.game-shell` must not impose a fixed minimum canvas or allow document-level scrolling; the body uses the dynamic viewport and safe-area padding, and long content scrolls only inside its owning panel. Runtime and styles still must not add portrait, touch-only, virtual-keyboard, or separate narrow-device presentation branches. Compact landscape rules remain height-based; Pointer Events remain valid for desktop mouse dragging.

## Update Announcement

- The hall must show an `更新公告` button in the upper-right corner. Opening it displays the current player-visible update notes in a scrollable modal; the announcement is informational and must not alter gameplay state.
- The current announcement shows `2026.08.17` on the hall button, keeps the current dated update plus evergreen player rules, and removes superseded dated entries.
- Update announcements contain only player-visible content: gameplay rules, balance values, controls, presentation, art, and resolved player-facing defects. They must not mention regression tests, QA commands or results, test files, bundles, build verification, commit hashes, internal diagnostics, or development workflow.
- The 2026年8月17日 notice records ordered battle action settlement, bounded high-frequency float and hit feedback, animation-first 【神速之袭】 kill rewards before victory, and restored relic-codex item selection with stable scrolling and closing.

## Character Codex

- Every playable character in `GameData.characters`, including future additions, must appear in the character codex. The codex may keep a curated order for established characters, but all IDs outside that order must be appended automatically rather than omitted.
- Character-specific codex metadata such as mother, role, portrait, and skills should come from the character data when available instead of requiring a second hard-coded entry.

## Canonical Unit Names

- Playable characters (26): `lokar` 罗卡尔, `besta_doll` 贝丝妲魔偶, `manny` 曼妮, `miller` 米勒, `nonoka` 诺诺卡, `loki` 洛基, `flora` 芙萝娅, `wendy` 温蒂, `cadicis` 卡迪西斯, `carlos` 卡洛斯, `bertis` 贝尔蒂丝, `gerlot` 杰洛特, `angelica` 安洁莉卡, `luka` 鲁卡, `elrana` 艾尔拉娜, `little_elrana` 小艾尔拉娜, `ace` 艾斯, `nanali` 娜娜莉, `ophelia` 奥菲莉亚, `aileng` 艾伦格, `besta` 贝丝妲, `sonia` 索尼娅, `chiyo` 橘千樱, `gerda` 格尔达, `hoshino_yi` 星野依, `hoshino_kaiichi` 星野海一.
- Enemies (24): `mechanical_goblin` 机械哥布林, `machine_succubus` 机器魅魔, `skeleton_patrol` 骷髅巡逻机, `mecha_minotaur` 机甲牛头怪, `elrana_clone` 艾尔拉娜克隆体, `krow_doctor` 克罗博士, `invader_chiyo` 入侵者橘千樱, `mechanical_bull_king` 机械牛头王, `pursuer_edis` 内英组杀手伊迪斯, `terror_slime` 恐怖史莱姆, `shark_pirate_crew` 狂鲨海盗团船员, `shark_pirate_raider` 狂鲨海盗团掠夺者, `shark_pirate_submarine` 狂鲨海盗团潜水艇, `raff_assassin` 内英组杀手拉芙, `abe_mike` 鱼人武士安倍麦克, `shark_captain_mordio` 狂鲨海盗团船长莫迪奥, `mona_eagle_captain` 天鹰突击队队长莫娜, `suicide_drone` 魔王军自杀式无人机, `demon_beast_unit` 魔王军猛兽部队, `demon_witch` 魔王军魔女, `demon_mecha_cerberus` 魔王军机械三头犬, `witherer_1124_split` 凋零者1124号分裂体, `xx_witherer_1124` XX型凋零者1124号, `demon_king_bakaar` 魔王巴卡尔.
- These ID-to-name pairs are the player-facing naming authority. Combat logs, prompts, visual captions, tests, and documentation must use the data-source name exactly; do not invent shortened, translated, or approximate unit names.

## Card Collection Counts

- The public deck UI must distinguish physical card count from collected card-name types. Every permanent card entry in `state.deck`, including duplicate names or suits, counts toward `实体卡总数`; the codex progress counts unique canonical card names only.
- Each grouped public-deck card entry must display `持有×N`, so receiving another copy of an already collected card remains visible even when the unique-type count does not change.
- Battle pile `总数` is the current physical-card count across the shared draw, discard, consumed, and all same-side hand zones. The UI must display its included hand count so moving a card from the draw pile into a hand is not mistaken for a newly created card or a missing count.
- Player and monster teams each own one separate shared battle pile. Every permanent card acquired into the public deck before battle is cloned once into each side's battle pile; same-side draws and reshuffles preserve that side's total. A card stolen across sides temporarily moves the displayed physical total to the holder's side, then returns to its original side's discard or consumed pile when it leaves the holder's hand.

## Source Of Truth Map

- Player characters: `src/original/data-characters-core.js`, `src/original/data-characters-extra.js`, `src/original/data-future-characters.js`, `src/original/data-new-characters.js`, `src/original/data-characters.js`; the shared five-type combat-role taxonomy for every playable character and enemy lives in `src/original/data-combat-roles.js`.
- Character and enemy `drawPerTurn` values store the bonus added to the shared base draw of `2`; `initialDraw` stores the bonus added to the shared opening draw of `4`. The canonical values live in the character and enemy data sources.
- Character progression: `src/original/character-progression.js` owns levels, experience thresholds, encounter experience, and every character's four-stat growth profile. Level-gated appearance metadata lives in `src/original/data-skins.js`, while ownership and equipment checks live in `src/original/skins.js`. `src/original/local-core-dungeon.js` grants receipt-backed battle experience; `src/original/store-migration-characters.js` migrates old levels and removes manual allocations; `src/original/ui-living-room.js` and the growth and special-art sections in `src/original/ui-info.js` own the living-room presentation.
- Enemy and boss definitions: `src/original/dungeon-enemies.js`, `src/original/data-future-orc-enemies.js`, and `src/original/data-bakar-enemy.js`; `src/original/data-future-enemies.js` is the compatibility aggregator for the future Orc Dungeon groups.
- Enemy AI and special skills: `src/original/enemy-skills.js`, `src/original/machine-factory-skills.js`, `src/original/battle-ai-tactics.js`, `src/original/battle-ai-helpers.js`, `src/original/battle-ai-slash-planner.js`, and `src/original/battle-ai-skill-helpers.js`; active-skill scoring and targeting live in `src/original/battle-ai-skill-evaluation.js`, move construction lives in `src/original/battle-ai-skill-moves.js`, and `src/original/battle-ai-skill-planner.js` is their compatibility facade. `src/original/battle-ai.js` remains the public decision facade. Dedicated character files include `src/original/witherer-skills.js`. Orc Dungeon's compatibility facade is `src/original/orc-dungeon-skills.js`; drone extraction/countdown behavior lives in `src/original/orc-drone-skills.js`, while witch missile and beast-unit kill behavior live in `src/original/orc-combat-skills.js`. Underwater Train combat uses `src/original/underwater-train-combat-skills.js` as its facade, with bite, preparation, targeting, damage, and attack behavior split across the matching `src/original/underwater-train-*-skills.js` modules.
- Enemy AI's general hostile single-target policy keeps the existing low-health, empty-hand, valuable-card, attack, magic, and current-HP score. During actual targeting it follows the highest score for 40% of the roll and distributes the remaining 60% uniformly across every living candidate, including the highest-scoring candidate. With four living targets the favorite therefore has about 55% total probability, with three about 60%, and with two about 70%. Planning-only score evaluation uses the deterministic favorite without consuming gameplay randomness. Explicit marked-suit, Holy Scar, armor-piercing, fixed, and skill-specific target rules continue to override this general policy.
- Elrana, Ace, and Nanali skills: `src/original/elrana-ace-nanali-skills.js` is the compatibility facade; Elrana healing and regeneration live in `src/original/elrana-healing-skills.js`; `src/original/ace-nanali-skills.js` composes the dedicated `src/original/ace-skills.js` and `src/original/nanali-skills.js` implementations.
- Cards and unlock sources: `src/original/data-cards.js`; status-card identity,
  uniqueness, creation, and hand normalization live in
  `src/original/battle-status-card-registry.js`; judgement, expiry, removal,
  and elite/BOSS resistance live in `src/original/battle-status-cards.js`;
  shared actual-count and Magic Seal draw-result wording lives in
  `src/original/battle-draw-feedback.js`.
- Initial shop cards are always unlocked and remain eligible for their normal repeatable drops. Never move an initial shop card behind an elite, boss, event, or other unlock condition.
- Relic data, runtime, and UI: `src/original/data-relics.js`, `src/original/data-future-relics.js`, `src/original/relics.js`, `src/original/relic-bindings.js`; picker rendering, codex interaction, and event binding live in `src/original/relic-ui-picker.js`, `src/original/relic-ui-codex-interactions.js`, and `src/original/relic-ui-bindings.js` behind `src/original/relic-ui.js`.
- Relic equipment uses an inline two-slot picker anchored inside the opened character card. The picker stays at that character's position while the relic list scrolls, and opening another character preserves the clicked character's modal position instead of scrolling to the top.
- The relic codex exposes all 30 canonical relics from the hall relic inventory. It renders in the global overlay as the topmost modal, makes every underlying layer inert, and replaces an invalid remembered selection with the first canonical relic. The four-column name grid and fixed detail panel scroll independently; selecting or previewing another relic must not move the grid. `Escape` and backdrop dismissal close only the codex, focus enters and remains within the dialog, and closing restores the exact opener. The Villa Living Room character detail Relics tab retains only its two-slot equip/unequip controls and does not expose a second codex entry.
- Dungeons, maps, rewards, and events: `src/original/data-world.js`, `src/original/data-future-dungeons.js`, `src/original/dungeon.js`, `src/original/dungeon-events.js`, `src/original/dungeon-rewards.js`
- Hall unlock event rendering and settlement: `src/original/extra-unlock-event-views.js`, `src/original/extra-unlock-events.js`, `src/original/orc-unlock-events.js`, `src/original/recruit-unlock-events.js`, `src/original/new-character-unlock-events.js`, and `src/original/hall-unlock-events.js`; these modules load with the deferred hall bundle before gameplay leaves the title screen.
- Durable unlock-event completion lives in `src/original/unlock-event-progress.js` as `unlockEvents: { version, completed }`, keyed by the stable IDs accepted by `LocalCoreEventOps`. Completion handlers must write the explicit event ID before their durable save. Save migration and repair may use this ledger plus unambiguous legacy terminal state for one-time completion backfill; legacy defeat state restores only a pending story because its reward was granted before acknowledgement. Persisted older ledger versions must pass structural validation so migration can preserve known markers. Migrations must never search player-facing log text; logs are presentation only.
- The Little Elrana pre-battle encounter ends the run only after its settlement succeeds. While it is checking or settling, dungeon retreat controls are unavailable. A blocked, failed, or stale settlement restores the selected node when still owned and never continues into battle or writes event state after that node/run has been replaced.
- Gameplay randomness: `src/original/game-random.js` owns the persistent seeded stream, uniform integer/sample helpers, Fisher-Yates shuffle, and durable run/task IDs derived from the current seed/cursor without advancing it. New games store `random.version/seed/cursor`; legacy saves receive the same structure during migration. Visual IDs, dialogue variants, and synthesized audio noise use the module's separate transient stream.
- 2026年7月28日米勒【贪玩老虎机】概率调整为：3格均相同8%、恰有2格相同32%、3格均不同60%；对应仍摸8/4/1张牌，单次发动期望摸牌量为2.52张。
- Battle flow and turn rules: `src/original/battle.js` is the public `BattleSystem` facade. Battle entry and initial draws live in `src/original/battle-session.js`, while victory, defeat, test, dungeon, and direct mission settlement live in `src/original/battle-session-settlement.js`; enemy continuation ownership lives in `src/original/battle-auto-enemy.js`; turn selection and preparation prompts live in `src/original/battle-turn-start.js`, input advancement lives in `src/original/battle-turn-input.js`, and `src/original/battle-turn-preparation.js` is their compatibility facade. Completion and phase advancement live in `src/original/battle-turn-completion.js` and `src/original/battle-turn-flow.js`; public resolution actions live in `src/original/battle-resolution-actions.js`. Supporting rules remain in `src/original/battle-turn-state.js`, `src/original/battle-combat.js`, and `src/original/battle-card-specials.js`. Attack orchestration lives in `src/original/battle-combat-attack-flow.js`, attack values and multi-hit handling live in `src/original/battle-combat-attack-values.js`, and `src/original/battle-combat-attack.js` is their facade. Damage lifecycle, response resolution, and final hit application live in `src/original/battle-damage-lifecycle.js`, `src/original/battle-damage-resolution.js`, and `src/original/battle-damage-hit.js`; `src/original/battle-damage.js` assembles their public API. Hand reveal/discard/theft and tactic counter/clash behavior live in `src/original/battle-card-hand-interactions.js` and `src/original/battle-card-counter-interactions.js`, with `src/original/battle-card-interactions.js` as their facade. Interrupted card state, after-card hooks, and resume steps live in `src/original/battle-card-resume-state.js`, `src/original/battle-card-resume-hooks.js`, and `src/original/battle-card-resume-flow.js`, with `src/original/battle-card-resume.js` as their facade. Prompt resolution and interrupted-turn continuation shared by New Moon, Gerda, Kaiichi, and Miller live in `src/original/battle-share-flow.js`; damage-side relic continuations live in `src/original/battle-damage-relics.js`. Manual-continuation resume helpers (interrupted-action loop, combo-attack, and green-gatling resume) live in `src/original/battle-manual-continuation-resume.js` behind the `src/original/battle-manual-continuation.js` facade; deflect-result confirmation and auto-dodge live in `src/original/battle-dodge-deflect.js` behind `src/original/battle-dodge-response.js`; hand-owner visibility and prompt-card queueing helpers live in `src/original/battle-action-hand-visibility.js` behind `src/original/battle-action-hand-bindings.js`; checkpoint snapshot, pile restore, and adopt-restored helpers live in `src/original/battle-save-checkpoint-snapshot.js` behind `src/original/battle-save-checkpoint.js`. These four helper modules are internal splits of their parent facades and publish no new public API.
- Battle input binding: `src/original/battle-actions.js` is the public binding facade. Prompt, target, and special-picker bindings live in `src/original/battle-action-prompt-bindings.js`, `src/original/battle-action-target-bindings.js`, and `src/original/battle-action-special-bindings.js`; shared selection and hand bindings remain in their existing `src/original/battle-action-*.js` modules.
- Battle-only UI rendering lives in `src/original/ui-battle-pickers.js`, `src/original/ui-battle-targeting.js`, `src/original/ui-battle-units.js`, and `src/original/ui-battle-scene.js`; these modules load in the deferred `battle-ui` bundle after rules, skills, flow/settlement, AI, and presentation bundles, while `src/original/ui.js` resolves the complete battle scene only after the full battle set is ready.
- Dialogue and battle lines: `src/original/battle-line-data.js`; timed unit speech lives in `src/original/battle-speech-controller.js`, skill captions live in `src/original/battle-caption-controller.js`, and `src/original/battle-lines.js` remains the public facade.
- Battle intro pause flow: `src/original/battle-line-intro.js`; it is assembled with the speech and caption controllers by `src/original/battle-lines.js`.
- Battle effect orchestration: `src/original/battle-effects.js`; `src/original/battle-effect-drain.js` is the queue facade, event dispatch and float sequencing live in `src/original/battle-effect-event-runner.js`, and compensation recovery lives in `src/original/battle-effect-drain-recovery.js`. `src/original/battle-effect-utils.js` combines geometry/DOM helpers from `src/original/battle-effect-geometry.js` with animation fallback and normalized battle-speed timing from `src/original/battle-effect-animation.js`; reusable battlefield/action-area positioning lives in `src/original/battle-effect-anchors.js`.
- Battle audio: `src/original/battle-audio.js` owns the public facade and cue selection, `src/original/battle-audio-samples.js` owns sample loading/media fallback, `src/original/battle-damage-fx.js` owns damage visuals, and `src/original/battle-damage-audio.js` owns synthesized elemental hit audio. These and the animation/effect modules publish together as `battle-presentation`, separate from battle rules, flow/settlement, AI, and UI.
- Role positioning text: `evaluation` fields in data files and canonical single-primary-role `combatRoles` assignments in `src/original/data-combat-roles.js`; rendered beside the name in `src/original/ui-info.js` and in skill tooltips through the `src/original/ui-common.js` compatibility facade. Skill lookup/state and markup live in `src/original/ui-common-skill-model.js` and `src/original/ui-common-skill-view.js` behind `src/original/ui-common-skills.js`; art resolution, card previews, and relic rendering live in the matching `ui-common-*` modules.
- Public role and skill wording: every playable character and enemy must have a non-empty `evaluation`; every playable character skill and derived skill must have a non-empty canonical `text`.
- `evaluation` is a player-visible mechanical positioning summary, not a strategy guide. It may describe public triggers, resources, damage patterns, control, support, phases, and duration, but must not expose AI priorities, hand-preservation rules, target-selection heuristics, or hidden automatic decision logic.
- Playable character skill `text` must state public timing or trigger, optional/locked status, target or condition, exact effect, duration, and usage limit when applicable. Runtime mechanics must be updated first, then matching public text and this memory must be synchronized.
- Public `evaluation` and playable-character skill text must not contain AI implementation wording such as “AI”, “会优先”, “应优先”, “建议”, “尽快”, or “避免”. Public random or fixed target rules remain valid when they are actual mechanics.
- Assets and media mapping: `src/original/assets.js`, `publish/assets/`
- Skin roster and fixed skin assets: `src/original/data-skins.js`; ownership, equipment, and runtime selection live in `src/original/skins.js`. Dedicated appearance constraints and skill-effect rules are recorded under the skin sections in this file. 芙萝娅“音速刺客”的战斗与胜利表现由`src/original/flora-sonic-skin-fx.js`和`publish/flora-sonic-skin.css`负责；`src/original/flora-speed-assault.js`、`src/original/flora-skills.js`与`src/original/carlos-skills.js`实现对应技能，`src/original/flora-carlos-skills.js`保留兼容门面；技能结算中的摸牌异常回滚由`src/original/battle-draw-transaction.js`负责。
- New playable-character portraits: `gerda.webp`, `hoshino-kaiichi.webp`, `hoshino-yi.webp`, and `hoshino-yi-witherer.webp` under `publish/assets/new-portraits/` are connected to the playable character data in `src/original/data-new-characters.js`. `hoshino-yi-witherer.webp` is the battle-only transformed portrait used after 梦想真理 resolves.
- Global gothic succubus-sigil UI theme: `publish/gothic-theme.css`; the normal start screen intentionally shows only the game name, with icon-only commands.
- Settings UI is an overlay panel in both the title screen and game views. It must not participate in page flow or require scrolling below the current screen.
- Settings UI does not display automatic-save-disabled or manual-save explanatory copy.
- Modal overlays make the underlying game shell inert, move keyboard focus into the topmost layer, preserve focused controls across same-view rerenders, and restore the opener when the overlay closes. `Escape` closes or cancels only the current topmost dismissible layer; non-button controls with `role="button"` respond to Enter and Space.
- The hall task modal closes when the player left-clicks its backdrop; clicks inside the task card must not close it.
- Completing a dungeon bounty grants its reward directly without opening a separate task-reward settlement popup.
- The X button on every unlock-story modal is a completion action, not a dismiss-only action. It runs the same durable unlock path as the event's primary button and closes only after that path is dispatched.
- Every canonical playable character must retain at least one valid unlock path. Skin purchases immediately equip the purchased skin, and owned default and paid skins must remain freely switchable afterward.
- 2026年7月24日角色平衡调整（后续以最新公告为准）：贝尔蒂丝满生命时攻击力与魔力为基础值的2倍，淫气上限与手牌上限仍各为基础值的2倍；芙萝娅神速飞剑按行动回合记录目标，同一目标每回合最多触发一次；索尼娅的暴走与极速核心机制不变。温蒂当前摸牌加成为每回合`1`、初始`2`。
- 26名角色的初始面板与15级生命成长保持不变；攻击/魔力按基础成长的`3x`总量执行，速度按`2.5x`总量执行。没有跨角色共用的15级终值上限；完整初始属性与15级成长总量以四个角色数据源和`src/original/character-progression.js`为准。
- 2026年8月10日角色调整：芙萝娅基础淫气上限改为`1`，`神速之袭`在准备阶段和结束阶段各限一次，同一回合可分别发动；准备阶段发动仍跳过本回合判定阶段和摸牌阶段，结束阶段发动后芙萝娅翻面并跳过下一个完整回合。`神速之袭`的翻面与击杀摸牌必须等本次攻击动画完成后一次性提交；只有该虚拟【刺杀】首次直接命中的实际生命伤害令实际受伤目标死亡时才摸牌，后续连锁伤害不计，待复活目标不计，最后一名敌人仍须先发放该奖励再进入胜利结算。摸牌中途异常必须回滚牌堆、手牌、随机游标、日志和待播事件，并保留结算事件供后续重试；重复提交或已经替换的旧战斗不得再次摸牌、翻面或回写状态。贝丝妲魔偶基础魔力改为`3`。卡洛斯基础攻击力改为`3`、基础淫气上限改为`1`。
- Same-screen party selection must update roster cards in place: selecting or removing a character preserves both the complete card DOM node and its portrait, keeps card geometry and modal scroll stable, and updates only classes, status text, and the party count. Roster cards must keep `content-visibility: visible` so offscreen intrinsic-size estimates cannot cause vertical jumps. This rule is data-driven and applies automatically to every current and future unlocked character; it must never rely on a hard-coded character list.
- Test-battle character and enemy selection cards must keep `content-visibility: visible`. Their long two-column grids are rerendered after each selection; deferred intrinsic sizing makes offscreen cards switch between estimated and real heights during scroll restoration, causing visible vertical jumps.
- Deferred dungeon and battle styles must remain inactive until every stylesheet for that scene has loaded successfully, then activate together before the scene renders. Each stylesheet gets one short automatic retry after a transient load failure; two consecutive failures still abort scene startup. A failed partial load must not leak half-applied scene styles into the hall, and the dungeon shell must not continue translating after the dungeon becomes visible or after returning to the hall.
- 温蒂的【解答迷惑】只能从正式卡牌图鉴中的全部战术牌选择，不得混入角色技能牌、虚拟牌或临时牌；选牌弹窗必须限制在战斗视口内，并让候选牌区域独立纵向滚动。
- 温蒂通过【解答迷惑】生成的牌必须带有稳定来源标记，并同时具有临时与消耗属性；无论使用、弃置或以其他方式离开手牌，都进入消耗牌堆，不得进入普通弃牌堆重新洗回。其公开牌面遵循统一的技能生成牌规则：燃烧动画完成后保留至本回合结束，并标记为去向已结算，回合清理不得再次飞向消耗牌堆。
- 【组合进攻】依次选择其他友方角色与敌方目标后只进入待确认状态，不得在首次选择敌人时自动发动；操作区按钮显示“使用”，玩家再次点击“使用”或再次点击当前已选敌人后结算。
- 【组合进攻】的两次攻击仍按规则使用虚拟【杀（普攻）】并分别触发目标与响应流程；公共出牌区必须保留【组合进攻】来源牌，并让两张虚拟【杀（普攻）】标记为“协攻”且在提示中说明来源，不能只显示泛化的“虚拟”标签造成来源误解。
- 测试战斗的撤退按钮必须始终位于技能选择、响应、对白遮罩和角色悬停层之上，并可直接打开“结束测试”确认，不得先被对白关闭、选牌取消或敌方角色悬停层吞掉。
- 【解答迷惑】等战斗选牌弹层在同一阶段重绘时必须保留候选区滚动位置；切换到下一选择阶段时才允许使用新的初始滚动位置。
- Victory settlement uses an enlarged fixed no-scroll layout across supported preview sizes, with the ranking panel filling most of the available battle viewport while remaining fully visible on short screens.
- Relic codex entries use the same centered floating detail treatment as character codex entries on hover or keyboard focus; clicking an entry still pins its detail below the grid. Locked-entry grayscale must not affect or reposition the centered floating detail.
- Dungeon maps use compact gothic icons for start, normal battle, elite, rest, chest, and boss nodes. Elite and boss nodes retain their actual enemy names. Available nodes have a soft glow, completed nodes are grayscale, the current node pulses at full brightness, unreachable nodes are dimmed, and every rendered connection must correspond to an actual `next` path; traversed connections are bright while untouched connections stay dark. The map must remain usable without node overlap or clipped available-node labels down to a 480x270 landscape viewport; at that compact height, the layer-count and reward-multiplier tags hide so the map retains at least 60px of visible height while pending gold, essence, and inventory access remain visible.
- A completed battle or chest node must keep every following node disabled while its reward popup is open. The route becomes selectable only after the player explicitly confirms that reward.
- 地图休整节点保持稀少：魔国机械工厂普通级随机权重固定为 `normal/rest/chest = 78/12/10`，其余难度固定为 `75/10/15`；水下列车仅第10层休整，兽人地下城仅第9层休整。
- Battle UI keeps an enlarged public play area in the center without vertical translation. Used cards and played response cards render as complete card faces in chronological order for the current turn, including automatic, manual, converted, proxy, and preparation-phase responses, then clear at turn end. An enemy card's transient animation entry and resolved public snapshot are one logical play and must render as exactly one public card even when animation-only underscore fields differ or public cost discards are inserted between them; mirror matching uses the logical card-resolution identity and cannot depend on equal array positions. Virtual cards carry a two-character `虚拟` marker, converted cards carry a two-character `转换` marker, and real skill cards are no longer rendered in the public play area (2026-11-25); virtual and converted cards are never classified as skill cards. Enemy active cards such as 索敌雷达 are real skill cards. Unit dialogue bubbles and global opening dialogue use fixed `17px` text; unit bubbles render above pile statistics with an opaque dark background, remain fully inside the battle viewport for leftmost and rightmost speakers, and speaking unit rows stay below hand controls. Every unit name must remain fully readable without entering the adjacent pile-stat or hand-panel border at each supported landscape size. Battle history is hidden by default and opens from the upper-right battle toolbar as a scrollable translucent pink panel beside Settings; its newest record is inserted at the top and the panel follows new records from the top unless the player is reading older entries.
- Hand cards, public-play snapshots, and every front-facing flying card resolve artwork through battle-deferred `src/original/card-art.js` and `src/original/ui-common-cards.js`, so the same card always shows the same illustration without adding card-face rendering to the startup bundle. **2026-11-25 修订**：全部 53 张技能牌图（`skill-art-*.webp`）已删除；`CardArt.url` / `fallbackUrl` 对技能牌（`_skill` / `skillName`）一律返回空串，技能牌不再渲染任何卡面插画，也不再有技能图懒加载、失败回退或绯红水晶技能徽记。出牌区（public-cards）不再渲染技能牌；`played` / `shownPlayed` 数据快照仍保留 `skillName` 作为表现层身份，供战报、飞牌动画、皮肤特效与存档使用。59 张 `card-art-*.webp` 卡牌图案全部保留：未知杀、响应、战术、消耗与状态牌仍按同类型兜底图取图；虚拟牌与转换牌沿用其所代表的正式牌插画。Battle loading prewarms only the current allies' and enemies' portrait, avatar, and damaged-art resources. Slow-network item timeouts must be longer than normal-network timeouts, while one overall battle-preload deadline bounds serial waiting even when an older cached request is reused and reports all unfinished critical portraits through the existing fallback/retry path. Persistent card faces render artwork as reusable asynchronously decoded image nodes so same-screen battle rerenders preserve already loaded art; transient flying cards may keep their isolated flight rendering path. Card backs remain the existing deep-purple succubus emblem. Runtime type remains authoritative for frame color; 狼牙杀 alone is suitless with a neutral silver frame.
- At the `1280x720` desktop baseline, standard `104x160` hand cards must remain fully inside the hand panel and battle viewport. Compact landscape keeps its existing `76x96` card layout; animated response-card scaling must not be treated as a reduction of the underlying interactive layout size.
- 判定、展示、亮出和拼花弹层同样复用完整卡面。判定必须保留实际翻出牌的名称、花色、类型、效果与插画；拼花事件必须保存双方牌的快照并标注使用方/目标方，不能只保存花色后渲染通用占位牌。短屏布局按既有桌面高度档缩小卡面与插画，展示手牌弹层在内容超高时内部滚动。
- 当前行动角色区域的标准立绘固定为`160×196px`；视口高度不超过`520px`时回退为`150×186px`，短屏布局固定为`126×132px`。各档尺寸必须同步预留手牌区右侧空间，不得挤压手牌或覆盖右侧战斗条。
- Cards forcibly discarded from another character's hand are added to the current-turn public play trail as card-face snapshots with the two-character `被拆` marker and the original holder's name. Self-paid costs, normal discard-phase cards, death discards, and cards actually played as responses are not marked as `被拆`.
- Cards discarded from hand by a card or skill effect, including player 【魔弹特攻】 and 魔女【魔法巡飞弹】payments, are rendered before enemy action resumes and remain in the current-turn public play trail. Self-discarded cards use the holder label and no `被拆` marker; normal discard-phase and death discards remain excluded.
- 【魔弹特攻】 can only display standard-suit non-status hand cards and cannot select a target whose visible hand contains no such card. 【借刀杀人】 cannot select a friendly source character with no visible hand cards. Playability, target highlighting, target selection, and final resolution enforce the same restriction. When the selected friendly character has any single-target Slash card, the player must choose the exact Slash to use, including when only one valid Slash exists. If that character has no single-target Slash, the player must choose the exact visible hand card handed to the Borrowed Blade user; both prompts are mandatory and must temporarily switch the bottom hand area to that friendly character's real hand instead of opening a copied hand-reveal overlay.
- 【拆解】 and 【偷窃】 may target any other living character with a visible hand, including a teammate. A friendly target's hand is shown face-up for manual selection; an opposing target's hand remains hidden. Enemy AI may target its own teammates and prioritizes removing a teammate's status card. Any status card removed or stolen by a card or stealing skill immediately enters its original holder's consumed pile and never transfers to the thief.
- Canonical turn order is preparation, judgement, draw, play, discard, then end phase. Effects that say `结束阶段` trigger only after discard has completed or been skipped. Cards drawn or transferred during the end phase do not create a second discard phase.
- 罗卡尔与艾伦格衍生技能`战斗之勇`在实体【杀】或【与我一战】成功使用后，从使用者所属阵营的共享摸牌堆摸1张牌；`公共牌库`仅指战斗外永久卡组，不得再用于该技能描述。
- 罗卡尔皮肤“恋母勇者”拥有专属技能特效：战斗之勇使用深红气焰、摸牌飞行和恢复淫气时的金色粒子红眼反馈；热血契约显示燃烧手牌、贝丝妲轮廓持剑虚影和本回合攻击红色拖尾，虚影强度随消耗牌堆数量提高；狂风绝息斩显示杀牌剑刃风暴、三圈冲击波、暗紫命中与落地裂痕，击倒目标时追加残留紫色电弧。仅装备该皮肤时触发，热血契约持续表现于罗卡尔回合结束时清除。
- 贝丝妲魔偶皮肤“机铠魔偶”拥有专属技能特效：追魂之刃显示核心闪光、虚拟杀与锁链束缚；锁魂镰刀显示玫红魔力镰刀、环形横扫和目标裂痕，连续击杀触发的每轮横扫颜色逐轮加深；榨取精华显示能量触须、核心充能和武器光晕，对非罗卡尔男性使用时改为更深紫红和更强束缚。仅装备该皮肤时触发，榨取精华持续表现于贝丝妲魔偶回合结束时清除。
- 贝丝妲魔偶基础魔力与基础手牌上限固定为`3`。榨取精华每张可见红桃牌令其本回合魔力增加50%，按发动时的当前魔力加算，不乘算其它百分比来源；待摸牌动画完成前的红桃不计数。即使发动时没有可见红桃，本回合物理攻击牌转为魔法攻击仍生效；目标生命流失与等量摸牌按可见红桃数结算。转换后的物理攻击牌伤害预览按当前魔力刷新。
- 贝丝妲魔偶的追魂之刃固定为：实体【杀】被【闪】抵消后，再次使用原牌1次；此次使用**不是额外结算**，保留原牌名称、伤害属性和效果，造成的伤害按实体单体【杀】口径触发【锁魂镰刀】等伤害后被动（不触发伊迪斯电锯剑 / 终极刀魔 / 三头齐攻等「额外结算」类技能），且不能再次触发追魂之刃。锁魂镰刀唯一判据为 `CardUtils.isSoulScytheTriggerCard`：实体单体【杀】放行，追魂之刃重放杀（`_soulBladeRepeat`）放行，其余技能生成的虚拟【杀】一律不触发。
- Economy values: `src/original/economy-config.js` is the single client configuration source for shop defaults, card deletion, relic smelting, shop stock size, dungeon gold rewards, mission multipliers, and task bonus gold ranges.
- `src/original/economy-config.js` 将初始莉莉丝元固定为 `0`。新游戏从 `0` 莉莉丝元开始，已有存档保留其原有余额；运行时缺失或无效的莉莉丝元统一回退为 `0`，不得重新赠送初始资金。
- Economy balance: dungeon reward multipliers by difficulty are `1 / 1.35 / 1.75 / 2.2 / 2.75`; mission gold multipliers remain `1 / 1.25 / 1.7` for 魔国机械工厂 / 水下列车 / 兽人地下城. Base node gold is `90-130 / 280 / 500 / 220` for normal / elite / boss / chest. Representative normal-run rewards are derived from configured route layers instead of hard-coded combat counts; the one-rest routes currently average about `2582.5` for 水下列车 and `2907` for 兽人地下城. Task bonus ranges remain `500-900 / 800-1400 / 1200-2000`. Character progression no longer consumes Lilith gold. Card deletion costs `700`, and relic smelting grants `180`.
- The August 7, 2026 enemy rebalance is derived from the corrected stronger playable-character level curve, current character skills, each enemy's actual skill amplification, and dungeon encounter composition; uploaded monster drafts are not an input. Canonical speed sequences are Machine Factory `5/4/6/4/6/6/8/6/7`, Underwater Train `11/11/13/8/14/12/11/12`, and Orc Dungeon `17/13/14/14/15/17/13/12/14/17` in source load order. Skills, AI, card resources, group composition, difficulty multipliers, and the separately approved draw bonuses remain unchanged.
- All canonical enemies must have positive attack and magic. Any zero attack or magic value is corrected to `2`; the current affected entries are the Machine Factory enemies 机械哥布林, 骷髅巡逻机, and 机甲牛头怪, whose base magic is `2`.
- Normal, adventure, warrior, king, and heroic enemy HP/power/speed multipliers are `100/100/100%`, `135/110/106%`, `175/122/112%`, `230/136/119%`, and `320/152/127%`. HP rounds upward; attack, magic, and speed round to the nearest integer. Difficulty no longer adds bloodlust, hand limit, or per-turn draw; heroic elite/BOSS relic rules remain unchanged.
- Enemy HP, attack, magic, bloodlust, and hand limits retain the skill-aware pre-draft balance, while speed is raised by role and dungeon tier to answer the stronger playable speed curve. Multi-hit, chained, full-party, splash, copied-card, doubled-damage, revival, repeated-damage, and repeated-armor skills have no shared burst ceiling. High-difficulty enemy groups likewise have no first-turn total-damage cap; output follows canonical stats, difficulty scaling, cards, skills, turn order, and actual target/response outcomes.
- Economy migration: an accepted task's displayed bonus and a completed pending task reward are committed amounts and must survive later balance-range changes when they match a current or recorded historical range. Impossible or unbounded values from damaged/tampered saves are repaired; only unaccepted task offers may otherwise be rerolled into the current configured range. Every future bounty range change must retain the replaced range under `bountyLegacyGoldRanges`. This migration is owned by `src/original/store-bounty-repairs.js`; card and relic repair remain in `src/original/store-repairs.js`.
- Completed dungeon bounty rewards apply directly to inventory and resources. Returning to the hall must not open a separate task-reward settlement popup.
- 所有任务奖励在达成条件时自动结算，不需要任务奖励确认弹窗：讨伐任务在目标战斗节点结算后立即领取，羁绊任务在副本完成时立即领取。节点奖励界面允许直接撤退；撤退必须先完成或保留可重试的任务结算，再入账本次副本收益。
- 撤退或全军覆没会令当前副本仍处于已接取或失败状态的任务失败，并立即用新的未接取任务替换对应任务槽；其他副本的已接任务不受影响。撤退前已经完成并进入待结算队列的任务奖励仍按原收据结算，全军覆没只清除属于该次失败副本记录的待领奖励。副本通关、撤退和全军覆没返回别墅时都会通过可恢复结算队列刷新商店。
- Before first defeating 莫迪奥, at most one newly offered BOSS hunt may appear across all unlocked dungeons. After that defeat, different dungeons may each offer one BOSS hunt at the same time. Accepted tasks take priority when malformed or conflicting task offers are repaired.
- The post-Mordio task limit is seven only when progression provides at least seven valid unique hunt/bond offers. A malformed save that records Mordio defeated without the prerequisite mission and character unlock state may legitimately stop below seven.
- Task-list repair rebuilds every retained task from the strict field whitelist in `src/original/store-save-schema.js`, replaces unknown task types and hunt tasks whose target does not belong to the recorded dungeon, and refreshes displayed character/enemy identity from canonical data. Task rendering escapes all stored text and attribute values, including reward labels and task IDs.
- Desktop title UI and layout: `src/original/app-render.js`, `src/original/app-render-overlays.js`, `src/original/app-actions.js`, `src/original/app-start-new-game.js`, `src/original/app-start-save-actions.js`, `src/original/app-start-actions.js`, `src/original/app-action-bindings.js`, `src/original/app-modal-actions.js`, `src/original/app-scroll-actions.js`, `src/original/app-battle-skin-actions.js`, `publish/base.css`, `publish/gothic-start.css`. Shared state replacement/render scheduling lives in `src/original/app-state.js`; gameplay and checkpoint persistence lives in `src/original/app-battle-persistence.js`, preference persistence lives in `src/original/app-settings-persistence.js`, and `src/original/app-persistence.js` wires lifecycle events. Post-start error-state cleanup lives in `src/original/app-runtime-recovery.js`, uncaught-error capture and retry orchestration live in `src/original/app-runtime-errors.js`, and the topmost retry dialog lives in `src/original/app-runtime-error-dialog.js`.
- Bounty task generation lives in `src/original/bounty-task-generator.js`, persisted structure validation lives in `src/original/store-save-schema.js`, runtime whitelist reconstruction and duplicate repair live in `src/original/bounty-task-repair.js`, and `src/original/bounty-tasks.js` is their public facade; reward settlement helpers live in `src/original/bounty-task-rewards.js`.
- General battle mechanism specifications, including 翻面: this file under `Fixed Setting Notes`; implementation must be added to the relevant `src/original/battle*.js` and UI files before a mechanism becomes active.
- 克罗研究记录 only repeats the first successfully resolved tactic card used from hand each turn; relic and other skill cards do not trigger it.
- 克罗研究记录的玩家可见描述只保留“每回合第一张成功结算的战术牌结算两次”，不展示技能牌触发限制；运行时仍只允许手牌中的战术牌触发。
- 无可弃置/偷取手牌的【拆解】与【偷窃】不算克罗研究记录的成功结算；母亲照片会响应生命之泉与不死食尸鬼的实际恢复；白色哥特洛丽塔对同一张【杀】指定同一目标只摸1张牌。
- 剪刀刃和武士铠甲按描述支持虚拟单体【杀】；借刀杀人明确压制“使用【杀】”类触发；妖刀村雨通过完整的虚拟【杀】使用流程结算。
- 鲨鱼头套将手牌中的【杀（普攻）】稳定转换为无基础伤害的【咬杀】，手牌预览和公共出牌区均显示`转换`。普通结算使用攻击力；女王之尾或榨取精华将其转为魔法攻击时使用魔力，两种转换叠加也只换算一次。该转换兼容暴走与极速及火力压制；若原牌先经其他效果转换为【杀（普攻）】，咬杀继续保留最初实体牌名而不是覆盖为【杀（普攻）】。卡面预览与AI估值读取同一结果，结算后恢复原实体牌全部临时字段。
- 格林机枪仅在手牌中存在可追加的实体单体【杀】时消耗每回合次数并自动追加；群体【杀】不计入追加队列，也不展示手牌。
- 鬼王扑克只转换本次使用，原实体牌保持原名进入弃牌堆，转换牌必须保留原实体关联；需先选择敌方目标并立即使用随机拉芙战术牌，其生成牌属于饰品技能牌，不触发克罗研究记录、精灵女神守护之盾等“使用手牌战术牌”效果。
- 霹雳之锤可响应由真实手牌实体转化的【杀】，但不响应没有实体来源的纯虚拟或技能【杀】。
- 母亲照片对群体恢复按每名实际恢复角色分别触发。
- 黑曜石铠甲在杀牌前置技能与饰品效果结算前令该杀无效，但白色哥特洛丽塔仍因成为目标摸牌；虚拟杀计入母亲怀表与震感手炮的“本回合使用过杀”，借刀杀人强制使用的杀不计入。
- 1124号镰刀对每名本场首次被其击杀的敌方角色各累计1个额外回合，同一角色重复倒下不重复累计，友伤击杀不累计。
- 战斗单位的饰品属性在初始化时已写入实际属性，属性面板、头像提示与卡牌伤害预览只能显示一次；`relicStats` 仅用于标注饰品增量，不能再次叠加到战斗数值。
- 艾尔拉娜大型注射器、凋零者胸部与凋零者长舌头只在实际造成生命值伤害后触发；凋零者胸部还要求持有者在该次伤害后仍存活。
- 鬼王扑克在每回合使用后必须立即变为不可用；克罗研究记录和精灵女神守护之盾只响应从手牌打出的战术牌；格林机枪只由从手牌打出的实体单体【杀】触发。鬼王扑克、1124号长舌头、军令状必须确认发动者实际装备对应饰品、仍存活且属于当前战斗；鬼王扑克与1124号长舌头还只接受当前战斗中存活的敌对目标。任何装备、角色、目标、费用选择或执行回调校验失败，都必须在公共出牌区、战斗日志、出牌次数、弃牌、次数标记和派生牌生成之前停止并返回失败。
- 妖刀村雨生成的准备阶段虚拟【杀】不计入本回合使用【杀】记录，因此不会阻止母亲怀表或震感手炮在该回合结束时触发。
- Card text/runtime consistency: 追杀 becomes no-intent-cost for the turn when another entity kill deals no HP damage, including a dodge or complete armor/defense prevention.
- 【魔弹特攻】cannot select an opposing character without a visible standard-suit non-status hand card, and only those cards may be displayed. 【借刀杀人】cannot select an assisting character with no visible hand cards; both UI targeting and final runtime validation must enforce these restrictions.
- 看破响应所有可响应的战术牌，包括实体战术牌、虚拟战术牌和转换战术牌。角色技能牌或饰品技能牌本体不能被看破，但技能生成或转换出的战术牌可以被看破；因此军令状本体不是看破目标，军令状生成的虚拟【魔王军入侵】可以被看破无效化。
- Dynamic no-intent rules are evaluated at play time and must not be written permanently onto entity cards. In particular, a red kill card that was free in XX型凋零者1124号's 暴走 mode must cost intent again after switching to 极速.
- Offline LocalCore operations use canonical GameData/GameEconomy/SkinSystem configuration rather than duplicated shop or skin constants. Dungeon node/run and defeat settlement live in `src/original/local-core-dungeon.js`; bounty claim preflight and payout live in `src/original/local-core-bounty.js`.
- Storage I/O: `src/original/store-io.js` is the public facade and owns the complete save-key registry; copy selection, direct browser-KV mutations/deletion, and lifecycle capture/recovery live in `src/original/store-io-selection.js`, `src/original/store-io-mutations.js`, and `src/original/store-io-recovery.js`. Sandbox-aware local access remains in `src/original/store-io-local.js`, browser `dzmm.kv` mutation serialization and timeouts remain in `src/original/store-io-cloud.js`, and host reset/delete handling remains in `src/original/store-lifecycle.js`. There is no serverless save coordinator, revision transport, chunk codec, or startup handshake.
- Villa styling uses `publish/villa.css` as the single versioned startup entry. It imports the four owned stylesheets with the same current `game-build` version and preserves their cascade order, keeping the startup stylesheet-link budget bounded without allowing mixed cache generations. Hall/page layout, modal/story presentation, party/test/skin layout, and reward/bounty/codex styling live in `publish/villa-hall.css`, `publish/villa-modal.css`, `publish/villa-team.css`, and `publish/villa-codex.css`.
- Main-save public operations are assembled by the `src/original/store-main-save.js` facade. Copy cloning, migration validation, and summary generation live in `src/original/store-main-copy-inspection.js`, while local/browser-KV reads and recovery-copy selection remain in `src/original/store-main-load.js`. Snapshot preparation and obsolete revision-metadata stripping live in `src/original/store-main-snapshot.js`; new-game overwrite protection and recovery-copy operations live in `src/original/store-main-recovery.js`; status and dirty-state bookkeeping live in `src/original/store-main-save-meta.js`; `src/original/store-main-save-queue.js` assembles the queue API, while single-snapshot persistence lives in `src/original/store-main-save-writer.js`, the bounded debounce timer lives in `src/original/store-main-save-timer.js`, and merge, flush, replay, execution, and pause coordination live in `src/original/store-main-save-scheduler.js`.
- Page-hide flushing upgrades every queued save to durable cloud persistence. If the only save is already running without `flush`, the queue must retain synchronization state and replay that snapshot once with `flush: true`; it must not report that there is nothing to flush.
- Automatic persistence is disabled while battle loading is visible. A formal non-test battle saves its initial active-battle snapshot after startup fully succeeds, then saves a recoverable checkpoint after each completed gameplay operation once control returns to an unlocked allied play phase with no prompt, selection, pending draw, animation, enemy thinking, or settlement work. Multiple completed card plays or skill actions within one turn advance the checkpoint operation sequence and flush distinct snapshots; selection-only changes, rerenders, inspection, and unfinished response chains do not save.
- Cards bought from the shop or banked from elite/BOSS node rewards are part of the persistent deck and must survive both automatic saves and manual save-slot round trips.
- Replacing or leaving a battle must invalidate stale animation drains and release all idle/action waiters. A prompt button queued behind animation idle may survive a same-battle DOM rerender, but it must not execute after the state or battle object has been replaced.
- Web Animation completion waits are bounded by the configured animation duration plus a short grace period. A browser-provided `animation.finished` promise that never settles must fall back to the final frame and release the battle input lock.
- Closing any unlock-event modal with its X button is equivalent to pressing that event's completion button: the unlock transaction must finish, durable flags must update, and the event must not immediately reopen.
- Battle start, stable completed-operation checkpoints, and exit are durable milestones. Standard and dungeon battles save after startup reaches the playable battle view; test battles never write battle checkpoints. Each completed operation that reaches stable allied input advances a monotonic operation revision. Checkpoint requests from the same event-loop task coalesce before snapshot construction, then the newest revision flushes immediately with its current turn and sequence; unchanged stable rerenders do not create another checkpoint. Retreat, defeat return, successful victory settlement, and return to the dungeon or hall save only after the battle object is cleared. `visibilitychange` and `pagehide` flush an existing pending operation batch and the save queue without manufacturing another unchanged active-battle snapshot. Retrying queued settlement actions remains a durable reward milestone and must flush the updated recovery queue and any granted rewards.
- Loading a legacy battle-start checkpoint still treats it as an interrupted battle rather than resuming partially initialized combat. Standard battles return to the hall, while dungeon battles roll back the pending node and return to the dungeon map; both paths clear the battle runtime and keep an explanatory log entry. A versioned stable-operation checkpoint resumes only when it still describes an unlocked allied play phase with no prompt, pending animation/card work, enemy thinking, or settlement state. Restore clears presentation-only trails, intro/retry ownership, and rebuilds each side's shared pile references while preserving complete generated and modified battle cards. Version 1 and 2 completed-turn checkpoints remain readable; new version 3 checkpoints additionally retain the same-turn operation sequence. Any malformed or unstable checkpoint fails closed through the legacy interruption recovery. Pending-node recovery is owned by the startup-loaded store migration layer and must not depend on the deferred dungeon bundle, otherwise `pending` would remain set and disable every map node. The repaired state must be flushed back to the automatic save instead of being discarded after loading. Saves already stranded with no battle object but a pending normal/elite/boss node are repaired the same way, while legitimate rest and chest pending panels remain untouched.
- Save-slot panel state and controller assembly live in `src/original/save-slots.js`; save/load/delete/retry actions live in `src/original/save-slots-actions.js`, slot persistence is in `src/original/store-slots-data.js`, slot/main copy inspection and list loading are in `src/original/store-slots-read.js`, rendering is in `src/original/save-slots-view.js`, and DOM event binding is in `src/original/save-slots-bindings.js`.
- The save and load panels show the main save as a dedicated automatic-save slot before manual slots 1-3. It is loadable, including explicit local/cloud conflict copies, but cannot be manually overwritten or deleted. The card displays its real conditions: normal non-battle progress changes save locally immediately and sync to cloud after about one second; new games, growth and purchases, dungeon entry and settlement, battle start, stable operation checkpoints, battle exit, and character/story unlocks request immediate synchronization. Stable operation requests in one event-loop task share one newest snapshot; battle loading, unchanged rerenders, and unfinished operation chains do not auto-save.
- Offline inventory operations must identify the requested card/relic in addition to its array index and carry a durable operation receipt, so queued delete/smelt actions cannot affect a different item after an earlier action shifts the list or execute the same request twice.
- Offline story unlocks enforce their progression prerequisites, while an event already settled by the preceding defeat/reward step may complete idempotently so its modal can close normally.
- Offline bounty claims, dungeon-node rewards, and defeat settlements are idempotent across retries. New bounty claim receipts use an ordered `bounty:<sequence>` high-water mark so storage stays constant while old claims remain duplicates. Migrated arbitrary legacy receipts use compact double hashes with a hard cap; once full they fail closed instead of growing without limit or granting an uncertain duplicate.
- Dungeon node reward receipts are scoped to the active run and are cleared when a new run starts, rewards are banked, or defeat is settled. Defeat and inventory receipts use ordered `defeat:<sequence>` / `inventory:<sequence>` high-water marks; a structured receipt may advance the mark only when its sequence equals `through + 1`, and later receipts remain blocked behind the unresolved operation. Inventory deletion and smelting share one action lock; when LocalCore explicitly rejects an uncommitted operation, its latest unclaimed sequence is released for reuse, while successful or duplicate receipts can never be released. Legacy arbitrary IDs migrate to a bounded compact double-hash ledger.
- Creating a new game initializes and durably overwrites a candidate snapshot before replacing the current runtime state. Explicit overwrite defers the local recovery copy until the direct browser-KV write succeeds. A pre-commit failure keeps the previous runtime and local save on the title screen, clears the failed candidate from dirty-save retry state, and requires a new explicit attempt.
- Save loading validates offline settlement receipts, inventory revisions, pending run rewards, and pending bounty containers before migration; malformed copies fail closed instead of silently dropping idempotency data. Legacy bounty rewards without claim IDs derive a stable ID from their stored content and queue position so interrupted cleanup cannot grant them twice.
- 饰品存档只接受 `src/original/data-relics.js` 与 `src/original/data-future-relics.js` 中的正式饰品 ID；迁移会从库存、饰品图鉴、正式装备、测试库存、测试装备及所有待入库奖励中删除未知项、已删除饰品和旧名【准备背包】并请求回写。迁移、主动卸下和熔炼后的自动卸装都不得改变其他有效饰品所在的槽位。`RelicSystem.data()`、属性统计、装备、拆解和奖励结算入口不得为未知字符串生成或授予任何有效效果。
- Main and manual save copies fail closed before parsing, migration, comparison, or persistence when their UTF-8 serialization exceeds 2 MiB, a resource or migrated legacy-resource sum exceeds `1,000,000,000`, save metadata exceeds its bounded integer range, any nested collection exceeds the shared structural limits implemented by `src/original/store-save-validation.js` and exposed through `src/original/store-save-limits.js`, or persisted card/task data violates `src/original/store-save-schema.js`. New snapshots persist cards as canonical `name` and `suit` only. Loading validates that identity and suit, then rebuilds every gameplay field from authoritative card data; legacy or injected card fields are ignored rather than trusted, while unknown names and invalid suits are rejected. Explicitly removed historical cards may pass raw-copy validation only long enough for migration to remove them from decks, shop stock/unlocks, test selection, bounty rewards, and pending dungeon rewards; the migrated copy must request a durable rewrite and cannot retain those card IDs. A valid alternate local/cloud copy remains eligible for recovery.
- Main-copy repair must rebuild a compact raw snapshot and pass the same byte and structure validation before either local or cloud persistence. Low-level raw writers and the main-save queue also reject invalid snapshots regardless of any caller-supplied `validated` option, so a migrated runtime state or forged direct call can never overwrite a valid recovery copy with an oversized repair.
- Gold and essence grants use the shared bounded resource addition helper. Dungeon banking, bounty claims, relic smelting, and direct mission rewards saturate at `1,000,000,000`; reaching the cap must not make later progress permanently unsavable.
- Permanent inventory additions use the shared capacity guard from `src/original/store-save-limits.js`. Shop purchases check the deck before charging or marking stock sold; dungeon banking checks the complete pending card/relic batch before granting any resources or clearing the run; bounty claims preflight the whole unclaimed batch before writing receipts. A full deck or relic inventory fails atomically with a visible cleanup instruction, while shop stock, dungeon rewards, and queued task rewards remain available for retry. During an active expedition, the dedicated inventory-cleanup view preserves the run, disables unrelated navigation, allows relic smelting, and waives card-deletion cost only for the exact number of slots required by pending rewards; normal deletion pricing resumes when capacity pressure is cleared. Relic discovery history is deduplicated and bounded so its derived collection list cannot invalidate an otherwise valid reward save.
- Direct battle victory settlement validates that the recorded mission and its non-negative integer gold reward still exist before changing resources. Invalid or incomplete battle save data must keep the victory screen retryable, show a settlement error, and grant no reward until validation succeeds.
- Dungeon battle unlocks, bounty progress, completed bounty payouts, and shop refreshes after clears, retreats, or defeats use an ordered `_pendingSettlementActions` recovery queue after the primary node/run settlement. Failed or unknown actions remain in order with a visible hall retry command; later actions cannot pass the failed action, and a new dungeon cannot start until the older queue is cleared. New-game shop stock and every later refresh succeed only when `ServerCore` validates a complete returned inventory with a strictly newer authority sequence before applying any refresh state. Rendering may normalize bounded slots but must never generate or fill stock, advance gameplay randomness, or expose unconfirmed legacy inventory for purchase. Failed, partially applied, or apparently successful but unconfirmed refreshes preserve the last confirmed stock and expose an explicit retry; unconfirmed or incomplete stock remains unavailable or visibly degraded until a confirmed refresh succeeds. Shop purchases carry the displayed authority sequence and card identity in addition to the slot index; the core rejects a missing, unsafe, or stale sequence even when a concurrent refresh produced the same card in the same slot.
- Settlement-save validation bounds recovery queue length and text fields, and accepts only compact version-1 legacy bounty hashes. Oversized, raw, unsafe-sequence, or future-format receipt data fails closed instead of expanding the save.
- Returning from a dungeon by retreat or the Little Elrana interruption must first finish earlier battle-side compensation, then preserve and claim already promised task rewards. A defeat may discard only pending rewards tagged to that exact failed run; it must never clear legacy or unrelated pending rewards globally.
- Character levels run from `0` through `15`. Required experience for each next level is `100, 160, 240, 340, 470, 620, 800, 1020, 1280, 1580, 1920, 2300, 2720, 3180, 3680`, for `20410` total experience from level 0 to 15.
- Normal, elite, and boss battle nodes grant base team-member experience `30 / 70 / 130`, multiplied by the selected difficulty's XP multiplier `1 / 1.15 / 1.35 / 1.6 / 1.9` and rounded to the nearest integer. A representative Machine Factory route now yields about `392` experience on normal and about `2750` total after one clear at each difficulty, pacing the current growth curve without removing early level feedback. Every unique unlocked member of `run.activeParty` who belongs to the run's original expedition party, including a member defeated during that battle, receives the full node amount once; malformed duplicate or out-of-party IDs never create extra grants. Test battles grant no experience.
- Every level automatically increases maximum HP, attack, magic, and speed. Each of the 26 playable characters has a dedicated total level-15 growth profile in `character-progression.js`; integer HP and two-decimal attack/magic/speed interpolation guarantee that all four values increase at every level. Bloodlust, hand limit, per-turn draw, and initial draw never grow with level.
- Character growth remains skill-amplification-aware. Maximum-HP growth keeps the current character-specific totals; attack and magic add another full base-growth amount over the prior `2x` totals for `3x` totals, while speed remains at `2.5x` totals. Repeated-hit, copied-card, full-health multiplier, damage-doubling, and attribute-conversion characters retain their relative profiles, and no shared final-stat ceiling is applied.
- Difficulty power scaling rounds enemy attack and magic to the nearest integer after applying the displayed multiplier; it must not always round upward and silently turn low base stats into a larger-than-displayed increase. HP continues to round upward and speed continues to round to the nearest integer.
- All 27 canonical enemies use character-relative, skill-aware panels rather than uploaded draft values. Their durability, offense, and utility retain the pre-draft skill budgets, while their speed tiers are raised against the corrected `2.5x` playable speed growth. Multi-hit, chained, AOE, copied, doubled, repeated-trigger, and first-turn team damage are intentionally uncapped; difficulty scaling continues to apply normally.
- Experience and level changes are part of the idempotent dungeon-node reward receipt. Replaying the same settlement returns the stored progression payload and never grants experience twice. The battle victory screen and later node reward popup both show team experience; the reward popup also shows per-character level gains. Test and direct non-dungeon victories do not show team experience.
- New saves store character `level`, `exp`, and current `hp`; canonical stats are derived at runtime and omitted from compact saves. Reloading a current-version compact save preserves that exact current HP, clamped only to the rebuilt maximum. The current version-3 growth migration preserves sanitized level and current-level experience, recomputes canonical stats, and adjusts current HP by the previous maximum-HP ratio; version-2 saves preserve exact current HP because maximum-HP growth is unchanged, and dead characters remain dead. Older manual-allocation migration still resets current-level experience to `0`, removes `spent` and the old stat-reset flag, and preserves HP ratio.
- The bottom navigation destination formerly used by the training room is now `客厅`. The living room shows unlocked characters only, with level, current experience, and core stats; clicking a character opens the shared detail panel with the primary combat-role badge beside the name and level-0/current/level-15 growth values. The full character-position description remains on the Attributes tab and is not repeated on the Skills tab. The non-battle panel keeps Skills, two-slot Relics equip/unequip, available Skins, portrait zoom, backdrop/Escape closing, and exact opener-focus restoration usable. Its Relics tab has no codex button; the hall relic inventory remains the codex entry point. Skin choices use the hall appearance-persistence path rather than the battle-only switch action. There are no paid upgrades, allocation points, recommendations, or reset controls.
- 贝尔蒂丝的等级特殊立绘 ID 固定为`bertis_level_10_special`，素材固定为`publish/assets/generated/bertis-level-10-special.022dd113.webp`。角色详情在`Lv.10`前显示锁定条件，达到`Lv.10`后按当前角色等级自动加入已拥有皮肤并允许装备、放大查看和作为正式战斗立绘；不得通过宝珠购买提前解锁。正式副本与据点中未解锁的等级特殊立绘统一显示`Lv.10`锁定占位；测试战斗放开试用（含未拥有的等级特殊立绘，见 2026-09-01 规则），已拥有立绘继续沿用正式装备路径。
- 诺诺卡的等级特殊立绘 ID 固定为`nonoka_level_10_special`，素材固定为`publish/assets/generated/nonoka-level-10-special.ba4c8ff8.webp`。其等级解锁、正式装备和放大查看规则与贝尔蒂丝等级特殊立绘相同；现有`nonoka_idol_rising_star`仍是独立的史诗皮肤，不被替换或降级。
- 罗卡尔的等级特殊立绘 ID 固定为`lokar_level_10_special`，素材固定为`publish/assets/generated/lokar-level-10-special.2be685ee.webp`；贝丝妲魔偶的等级特殊立绘 ID 固定为`besta_doll_level_10_special`，素材固定为`publish/assets/generated/besta-doll-level-10-special.7d69a6be.webp`。两者达到`Lv.10`后按统一机制自动解锁，可装备、放大查看并作为正式战斗立绘；原有“恋母勇者”和“机铠魔偶”保持独立。
- 等级特殊立绘统一使用`specialIllustration: true`、`unlockLevel: 10`和零价格元数据。`src/original/store-migration-normalizers.js`在旧存档归一化时必须调用`SkinSystem.ensure(state)`：已解锁且当前等级达到`Lv.10`的角色，即使旧存档没有对应新立绘 ID，也会自动加入已拥有皮肤；未达到等级的错误拥有标记会被移除，若正装备该立绘则回退角色默认外观。任何拥有或装备修复都必须标记迁移存档重写，不能只在当前内存会话生效。旧`testSkins`中的等级特殊立绘试用记录按测试战斗试用规则保留不清除；正式装备仍按外观设置路径保存。
- 当前等级特殊立绘为罗卡尔`lokar_level_10_special`、贝丝妲魔偶`besta_doll_level_10_special`、贝尔蒂丝`bertis_level_10_special`、诺诺卡`nonoka_level_10_special`、曼妮`manny_level_10_special`、芙萝娅`flora_level_10_special`、温蒂`wendy_level_10_special`、艾尔拉娜`elrana_level_10_special`和安洁莉卡`angelica_level_10_special`。罗卡尔“恋母勇者”、贝丝妲魔偶“机铠魔偶”、曼妮“枪之魅魔”、芙萝娅“音速刺客”、温蒂“慈爱教师”、艾尔拉娜“堕落医师”和安洁莉卡“帝血弑天”是彼此独立的宝珠皮肤，不属于等级特殊立绘，也不得被等级归一化清除。
- Cloud KV mutations are serialized per key through the completion of the underlying SDK request. A client-side timeout may report a recoverable failure, but its late completion must never overtake and overwrite a newer save or delete.
- When `dzmm.kv` is available it is the required durable copy; sandboxed `localStorage` remains a best-effort fallback. A successful cloud slot/main write or delete must not be reported as permanently partial only because the iframe blocks local storage.
- 生产主档、手动槽1-3和设置都直接使用浏览器 `dzmm.kv` 的现有 key。启动不调用 `dzmm.fn`，函数 bridge、函数发布状态和 Cloudflare challenge 不得阻止标题画面。设置读取失败时可使用有效本地副本或受锁定的默认值继续启动；主档/槽位读取仍必须区分明确空值与失败，失败不得初始化空档或覆盖未知云端数据。
- Cards purchased from the shop and cards banked from elite or BOSS rewards are permanent deck entries. Automatic saves, manual save slots, cloud KV snapshots, and local recovery snapshots must preserve them.
- 本地与浏览器-KV副本都有效时，先比较 `_saveVersion`，再比较 `updatedAt`，完全相同则浏览器 KV 胜出；副本不同或任一损坏时保留修复提示。旧存档中的 `_saveHeads` 仅为兼容读取而接受，新快照必须删除该字段。
- 直接浏览器 KV 不提供跨页面 CAS。客户端按 key 串行等待真实 SDK 完成，平台单游戏会话模型降低并发覆盖概率，但多个独立页面同时写入时仍存在最后写入者覆盖风险。
- 沙箱环境访问 `window.localStorage` 失败属于预期能力缺失，存档层必须缓存安全探测结果，不得重复触发或输出 `SecurityError`。手动槽修复同步只重试尚未持久化的 slot/main 副本，不得重写已经成功的槽位并覆盖其后出现的新版本。
- 玩家明确保存或覆盖手动槽时，云端 KV 可用则以该次云端写入成功为持久化条件，再更新本地恢复副本；删除手动槽时先完成云端删除，再清理本地副本。没有云 KV API 的纯离线环境继续使用本地副本。
- 新游戏显式覆盖主自动存档前必须先确认玩家意图。云端 KV 可用时必须在云端写入成功后才替换本地恢复副本和当前运行状态；云端提交前失败必须保留原状态与原存档。无云端能力的离线版继续使用本地覆盖路径。
- A queued cloud save is visible as syncing until the SDK write completes. Critical milestones use `flush: true`, and `visibilitychange`/`pagehide` force any pending debounced main save to begin a best-effort flush before the frame is suspended.

## Fixed Setting Notes

### 卡牌描述标准化

- 正式卡牌及其玩家可见描述的唯一规范来源是 `src/original/data-cards.js`。当前标准覆盖基础牌和正式掉落牌，不以角色技能牌文案代替卡牌数据。
- 数量、数值和百分比统一使用阿拉伯数字，例如 `1张`、`2点`、`30%`；固定目标句式中的 `一名` 和序数表达 `下一张` 保留中文。牌名统一使用 `【】`，标记名统一使用中文引号 `“”`。
- 所有正式卡牌、卡牌转换形态和由卡牌生成的虚拟攻击均没有固定基础伤害。卡牌伤害只读取其声明的攻击力、魔力、护甲、动态成长值和倍率；角色技能自身的固定伤害不受此规则影响。
- 【暴走杀】每使用1次，使用者本场战斗的攻击力按首次发动时的当前攻击力+10%（同快照线性叠加、不累乘），并立即按提升后的攻击力结算本次伤害；已使用但被目标效果取消的【暴走杀】仍获得此次攻击力成长。该成长直接写入战斗单位攻击力，不在回合结束时清零。
- 奥菲莉亚的`女王之尾`只作用于物理单体【杀】，覆盖实体、虚拟和转换来源，但明确禁止“使用【杀】”触发的强制出牌除外。结算期间该牌本身改为魔力缩放和魔法攻击类别，飞牌、公开出牌记录、伤害判定与反馈均按魔法攻击处理；实体牌结算完成后恢复原始字段。整张牌结算后若实际造成生命值伤害，弃置目标1张可见手牌；同一次用牌无论包含多少段伤害都只弃置1张，状态牌离手时按统一规则进入消耗牌堆。弃置到【杀】时，以不再次消耗手牌和淫气的方式对同一个目标再次使用原【杀】，并保留原牌的实体或虚拟身份，不存在固定32次追击上限。重复使用仍走完整响应与伤害流程，目标死亡、战斗锁定或不再弃到【杀】时停止。
- 伤害和恢复公式统一使用清晰的等值或全角括号表达，例如 `造成等同于你的攻击力的物理伤害`、`造成等同于你的魔力的物理伤害`、`恢复（其最大生命值的30%+你的魔力）点生命值`。不得使用 `1点+攻击力`、`攻击力+护甲值点` 等旧写法。
- 单体和群体目标统一写为 `指定一名敌方角色为目标`、`指定一名友方角色为目标`、`指定所有敌方角色为目标`。多目标数量直接写阿拉伯数字。
- 主动牌使用 `使用此牌`。响应语义按结算方式区分：【闪】响应【杀】与【看破】响应战术牌属于`使用`；【杀】响应【与我一战】或【魔王军入侵】，以及【无谋冲拳】【佯攻】【弹反】【后空翻】属于`打出`。描述顺序固定为目标与主要效果在前，响应限制、后续触发、持续时间和操作提示在后。
- 只有实际扣除生命值后才触发的效果统一写为 `若此牌造成生命值伤害`，不得笼统写成 `造成伤害后`。涉及多段伤害、护甲完全抵消、闪避或防御系统时，文案必须与实际触发条件一致。
- 攻击类别与伤害属性是两套独立规则。攻击类别分为物理攻击和魔法攻击；凡以魔力结算或由魔法技能造成的伤害均属于魔法攻击。伤害属性仍分为物理、毒、雷、火、圣、暗、冰等；普通【魔杀】属于魔法攻击，但当前造成物理属性伤害。
- 【与我一战】由目标先打出【杀（普攻）】，双方轮流打出直至一方无法继续；未打出的角色受到最后出牌者造成的等同于其攻击力的物理伤害。控神魔眼生成的虚拟【与我一战】使用相同伤害公式。
- 文案标准化只澄清现有运行效果，不得借改文案暗中改变卡牌逻辑。新增或调整正式卡牌时，必须同步更新卡牌描述一致性测试。

### 安洁莉卡与奥菲莉亚默认立绘

- 安洁莉卡默认战场、角色栏与头像立绘固定使用`./assets/images/angelica-portrait.96fc74ac.webp`，1024×1024方形WebP资源；奥菲莉亚默认战场、角色栏与头像立绘固定使用`./assets/images/ophelia-portrait.10278309.webp`，2048×2048方形WebP压缩资源。两者均通过`src/original/data-characters-extra.js`引用。
- 2026-08-31起两张立绘为原文件名原位替换的新版形象，原立绘不再保留；2026-09-01安洁莉卡立绘按用户桌面新设计稿再次原位替换（1024×1024）。替换时不得修改引用路径或引入哈希后缀，新素材单文件体积必须低于2MiB资产预算。

### 天日国部队名称

- 游戏所有玩家可见文案统一使用“鹰7部队”，不得再使用旧称“137部队”。

### 克罗博士

- Data file: `src/original/data-machine-factory-enemies.js`
- Skill logic file: `src/original/enemy-skills.js`
- 毒气手雷: only two cards with the identical standard suit symbol are a legal cost. Only ♥+♥, ♦+♦, ♠+♠, or ♣+♣ are legal; every unequal-suit pair, including same-color pairs, and every non-standard suit are illegal. The AI and runtime execution must use the same pairing rule.
- 感电追加伤害属于独立的实际生命值伤害事件，必须经过统一伤害与受伤后触发链；它忽略护甲且不会再次触发感电，但可正常触发半魅魔血等“受到生命值伤害后”效果。
- 毒、燃烧、刺弹爆炸与【魔王军入侵】造成的实际生命值伤害同样经过统一受伤后触发链。毒伤不会重新叠毒，刺弹爆炸不会再次引爆其他刺弹；准备阶段若被半魅魔血等提示暂停，必须从原准备阶段步骤继续，不能漏掉后续毒伤、敌方准备技能、饰品或判定摸牌阶段。
- 准备阶段的每个步骤必须在执行可能中断的技能、反击或提示前推进游标；中断恢复时只继续尚未完成的步骤，不得重做已经结算的状态伤害、准备技能或费用。嵌套敌方准备游标在整段准备流程完成后必须一并清理；若敌方准备被打断后恢复到出牌阶段，只对仍有 AI 的敌人自动继续出牌，测试单位停留在输入阶段。
- 任一强制攻击类效果（如要求敌人依次“使用1张单体【杀】或弃置1张手牌”）在任一次强制攻击触发责任担当、次元转移或其他锁定提示时，必须保留尚未行动的敌人，并在提示结算后从下一名敌人继续。
- 曼妮【次元转移】只在友方即将承受实体单体【杀】伤害时触发（CardUtils.isEntityCard 单一判定源叠加原有单体杀判据）；虚拟【杀】、技能生成牌与 `type:"skill"` 伤害载荷不触发，也不得弹出转移提示或锁定战斗。触发后，底部手牌区统一切换为曼妮的真实手牌；玩家必须亲自选择1张可见黑色手牌，选牌后再指定一名存活敌人承受伤害。红色牌与待摸牌不可选择；玩家可以放弃发动，放弃时不弃牌并让原目标继续承受已经确认命中的该次伤害，不得重新获得一次响应机会。次元转移每次只改写当前伤害段，多段【杀】的剩余伤害继续走统一续跑并可逐段重新选择。
- 多段伤害续跑显示下一次【次元转移】提示后，费用牌与敌方目标必须立即可操作；若上一段的动画或操作锁仍在收尾，目标点击需排队到收尾完成后执行，不能静默丢弃并让提示卡死。敌方回合续跑失败必须进入战斗动作错误恢复，并且不得把失败后的状态写成稳定操作检查点。
- 多段伤害的中断续跑必须重新确认伤害来源仍存活；若来源在次元转移、反击或其他反应中生命降至0，立即丢弃该来源尚未结算的剩余伤害段，再继续公共反应队列与回合清理。

### XX型凋零者1124号

- Data file: `src/original/data-future-orc-enemies.js`, aggregated by `src/original/data-future-enemies.js`
- Skill logic file: `src/original/witherer-skills.js`
- Role: `暴走极速领主`
- Role positioning: she uses 杀欲窥视 to copy every visible kill card held by one selected enemy without revealing that enemy's hand. Each copy keeps the original name and suit, is temporary with the consume property, and costs no intent. She then enters 暴走 or 极速 based on hand color. During her play phase, if current hand colors satisfy the other form's condition, she can actively switch again at any time. The selected state lasts until her next turn begins unless actively switched.
- Draw settings: 每回合摸牌数 is base 2 + 3; 初始摸牌数 is base 4 + 2.
- 暴走: all red hand cards, including response cards, visibly display as 【杀（普攻）】 and can be actively used as no-intent-cost 普攻杀, creating stable offensive pressure. Active selection, targeting, animation, and resolution must use the converted normal-kill form rather than the original card's target or effect flags. This display conversion is transient: the original card fields are restored after resolution, and the preview disappears immediately after switching away from 暴走 or when the state expires at the next turn start.
- Intent rule: 暴走 red cards and 杀欲窥视 copied kill cards must remain playable at 0 淫气 because both are no-intent-cost kill effects.
- 极速: black cards used by XX型凋零者1124号 are unresponsive, and black cards can also be used as 闪 or 看破, improving offense pressure, defense, and counterplay.
- Unresponsive rule: 不可响应 blocks 闪, 看破, and the proxy dodge effect 为我护驾 using 闪 to cancel the card.
- Switch rule: 暴走与极速 is no longer once per turn. Red cards greater than or equal to black cards selects 暴走; black cards greater than red cards selects 极速. It can be used again whenever this would change the current form.
- Important rule: 暴走 and 极速 must only be cleared at the beginning of that unit's next turn. Do not clear them during the same turn or at turn end.
- UI rule: do not render an extra 暴走/极速 floating label. The existing status marker is enough.
- Implementation guard: 极速 response flags are transient runtime state. They must be refreshed from the current holder's mode and must not be copied or transferred as permanent card data.
- Identity guard: every 暴走与极速 AI, before-end, and execution entry point must require unit id `xx_witherer_1124`. No other enemy, including 兽人王邦迪, may generate or execute this skill based on hand colors.
- 1124号镰刀: each defeated unit can grant at most one extra turn per battle. Test-mode recovery must not let repeated defeats of the same unit create an infinite extra-turn loop.
- 追杀 rule: only another entity kill card failing to deal damage enables its no-intent-cost effect for the turn. Virtual kills, skill kills, and 追杀 itself do not enable it.
- 弹反 rock-paper-scissors rule: a tie must immediately continue with another choice until a win or loss. After the first tie, the player cannot cancel or switch to another response card; 弹反 is consumed exactly once only after the final result.

### 可入队索尼娅

- Character data file: `src/original/data-future-characters.js`
- Recruit event file: `src/original/recruit-unlock-events.js`
- Portrait: all Sonia views share `publish/assets/new-portraits/sonia.ded1c88c.webp`; when the artwork changes, write the new bytes under the new content-hash filename and update every reference in the same commit so the codex, roster, nursery, and battle UI stay synchronized.
- Identity: 索尼娅 is the recruited human-form name of XX型凋零者1124号; her mother is 混沌女神 and her source dungeon is 兽人地下城.
- Player-visible identity: `XX型凋零者`.
- Normal base stats: attack 2, magic 2, speed 4, hp 36, bloodlust 1, hand limit 4, draw per turn base 2 + 3, initial draw base 4 + 2.
- Skills: she retains all XX型凋零者1124号 skills and runtime rules: 杀欲窥视, 鲜血之忆, and 暴走与极速.
- Battle entrance line: `父亲大人，小心我们其他姐妹找你麻烦，嘿嘿`.
- Unlock: the first recorded defeat of `xx_witherer_1124` opens the naming event in the hall. Completing it opens Sonia in the nursery for 50 精华宝珠; it does not unlock her for free.

### 可入队橘千樱

- Character data file: `src/original/data-future-characters.js`
- Recruit event file: `src/original/recruit-unlock-events.js`
- Identity: 橘千樱 is female, her late mother is 陈莲樱, and her source dungeon is 魔国机械工厂.
- Player-visible identity: `革命复仇者`.
- Apprentice/normal base stats: attack 2, magic 1, speed 5, hp 30, bloodlust 1, hand limit 4, draw per turn base 2 + 3, initial draw base 4 + 1.
- Skills: she retains 红缨连鬼斩 and 心眼拔刀术 from her enemy version.
- 红缨连鬼斩: when her single-target kill targets a unit, judgements continue without a count limit while results are red and stop only when a black result appears; the kill resolves once plus once per red result. Group-target kills do not trigger its judgements or extra settlements.
- Battle entrance line: `为了复仇，我要继续前进`.
- Unlock: the first recorded defeat of `mechanical_bull_king` opens the 鹰7部队委托 event in the hall. Completing it directly adds 橘千樱 to the character roster.

### 可入队格尔达

- Character data file: `src/original/data-new-characters.js`
- Skill logic file: `src/original/gerda-skills.js`
- Unlock event file: `src/original/new-character-unlock-events.js`
- Identity: 格尔达 is female, the 兽人公主, and the granddaughter of 兽人王邦迪.
- Base stats: attack 2, magic 2, speed 4, hp 40, bloodlust 1, hand limit 4, draw per turn base 2 + 1, initial draw base 4 + 1.
- 兽女王之命 (397): a 🔵 非锁定技 (non-locked skill). During 格尔达's preparation phase the player may skip her play phase this turn; judgement, draw, discard and end phases still resolve normally. If so, when her turn fully ends (after all end-phase hooks, including the optional 萌虎慰劳 prompt), one other living ally gains one complete extra turn immediately. The extra turn is a one-shot pending marker consumed by `nextRoundUnit`: `roundOrder` and `roundIndex` are never rewritten, so after the ally's extra turn the original turn order resumes and the save-checkpoint rule that every uid must form one contiguous span stays valid. The player may decline from the bottom prompt bar; no prompt when 格尔达 is the only living ally or is time-stopped, and a target that dies before the grant simply loses the extra turn with a battle-log line. Skill line: 「我未来可是成为兽人女王啊，你不干，有的是奴隶干。」
- 萌虎慰劳: during 格尔达's end phase, after her discard phase has completed or been skipped, the player may choose one other living ally regardless of gender; 格尔达 and that ally each draw 2 cards. The player may decline. Its locked battle prompt must keep every other living ally portrait and the decline button interactive. It is a trigger skill, not a play-phase active skill.
- 萌虎跑跑 (396 revision): when a kill card targets 格尔达, its source must give exactly one visible hand card of any type to 格尔达, or that kill is invalid against her. One kill-card instance pays at most once for the same 格尔达 target, including multi-hit continuation. The given card is a cross-side transfer, not a discard: it enters 格尔达's hand, keeps its original-owner marker (`stolenFromUid`) so a later discard returns to the source's pile, fires `onHandGained` / `syncStatusCards` / `afterHandLost`, and pushes one `stealCard` animation event (same chain as 心血之咒). Pending-draw cards are not selectable. Before 396 this was "discard one visible response card into the public play trail"; that older wording is retained only in the historical diary entries.
- Unlock: the first recorded defeat of `demon_king_bakaar` opens her hall event. Completing it opens 格尔达 in the nursery for 20 精华宝珠; it does not unlock her for free.

### 可入队星野依

- Character data file: `src/original/data-new-characters.js`
- Skill logic files: `src/original/hoshino-yi-skills.js`, exposed through `src/original/hoshino-skills.js`
- Unlock event file: `src/original/new-character-unlock-events.js`
- Identity: 星野依 is female, an XX型凋零者, and a daughter of 混沌女神.
- Base stats: attack 2, magic 3, speed 3, hp 34, bloodlust 1, hand limit 4, draw per turn base 2 + 3, initial draw base 4 + 2.
- Level-15 growth: hp +78, attack +10.5, magic +10.5, speed +11.25. Her attack and magic growth remain evenly split because 巨蛋演出 and successful 梦想真理 scale both offensive stats together; their total growth remains skill-budgeted because her skills already provide repeated composite damage and temporary dual-stat growth.
- 偶像之星: after 星野依 uses a colored card whose color differs from the previous colored card used during that same turn, she draws 1; a living allied 诺诺卡 also draws 1. Her end phase clears the color-comparison effect and displayed suit, so the next turn starts with no retained color or suit record. The player-facing wording does not expose the internal markers.
- Player-visible 偶像之星 wording omits the internal suit display/update/record explanation. Player-visible 梦想真理 wording explicitly states that resolution switches the portrait to the Witherer form, while its resolution log remains concise.
- 巨蛋演出: 星野依 records standard suits only during her current turn. Her battlefield portrait and active portrait display the current set as `巨蛋 ♥♦...`. Each time she completes a set containing ♥, ♦, ♠, and ♣ in that turn, she deals attack + magic composite damage to every living enemy and clears that suit set so another same-turn cycle can begin. Any incomplete set and its portrait marker are cleared at her turn end. Suit-preserving relic conversions count through the generated card; 军令状's virtual 【魔王军入侵】 inherits the identical suit paid by its two cards.
- 梦想真理 counts cards successfully used by 星野依 and her own completed turns. It succeeds immediately upon reaching 20 cards within her first three turns; otherwise it fails when her third turn ends.
- Before 梦想真理 resolves, the battle portrait displays the current successfully used-card count as `使命 n/20`. The display and internal mission counter are removed after success or failure and must not be recreated by later card uses.
- When 梦想真理 resolves, her current battle portrait and avatar switch to `publish/assets/new-portraits/hoshino-yi-witherer.82c7b817.webp`. The transformed portrait is battle-only.
- Success: after each later standard-suit card whose suit differs from her previous standard-suit card during the same turn, 星野依 gains +1 temporary attack and +1 temporary magic for the current turn. Normal turn cleanup removes the temporary stat bonuses and all Hoshino Yi color/suit/巨蛋 tracking state.
- Failure: every later four-suit completion makes each living enemy discard one non-pending hand card. The same completion still triggers 巨蛋演出's attack + magic composite damage to every living enemy.
- Unlock: the first successful clear of `orc_dungeon` on `adventure` difficulty queues the family event after run rewards are banked. Party composition does not affect this condition. Completing the event unlocks 星野依 and 星野海一 together.

### 可入队星野海一

- Character data file: `src/original/data-new-characters.js`
- Skill logic files: `src/original/hoshino-kaiichi-skills.js`; 半魅魔血队列与提示 live in `src/original/hoshino-kaiichi-share-queue.js`, card transfer and completion live in `src/original/hoshino-kaiichi-share-resolution.js`, and `src/original/hoshino-kaiichi-share.js` is their compatibility facade; all are exposed through `src/original/hoshino-skills.js`
- Identity: 星野海一 is male, the 艾伦格私生子 and the son of 星野依 and 艾伦格.
- Base stats: attack 1, magic 2, speed 2, hp 46, bloodlust 1, hand limit 4, draw per turn base 2 + 2, initial draw base 4 + 2.
- 半魅魔血: after each separate actual hp-loss event, 星野海一 draws 2 and pauses the unfinished pursuit/counter reaction chain for one transfer picker. The picker lock must be established in the same damage-resolution call stack before a multi-hit loop can apply its next hit; while that hidden lock waits for the current damage animations, it blocks input without dimming the battlefield or hand panel. Its skill caption, visible hand controls, and central prompt appear together only after that hit's damage, floating-number, and draw animations finish. The caption clears immediately when that picker is resolved or declined. If no transfer picker can be offered, the caption still appears after the current damage animations finish. A deferred timer may only be a fallback for an already locked battle and must not let later hp loss, draws, logs, or animations resolve early. Like 郭嘉's 遗计 flow, he may select up to 2 hand cards and transfer the selected cards together to one other living ally, or decline. Resolving that picker resumes the exact pending reaction action; another later hp-loss event opens another independent picker before following reactions continue. The interrupted enemy uid is captured when damage occurs; enemy AI resumes only after the reaction queue and all transfer prompts are empty, and only while that same enemy still owns phase 4. A changed active unit or settlement lock must never resume stale enemy actions. Transferred status cards still pass through recipient relic rules, including immediate consumption by 盖亚妮丝护符.
- If a living allied 星野依 is present when 半魅魔血 triggers, her current-magic healing enters the same reaction queue after that damage event's transfer picker and uses the normal healing pipeline. Healing interception may cause another real damage event and therefore another independent 半魅魔血 picker.
- 半魅魔精华 is once per play phase and targets one living allied female. That target deals magic-value magic damage to 星野海一, then draws cards equal to his current total per-turn draw count. 星野依 deals no damage when selected.
- When 半魅魔精华 targets one of the seven sisters, the corresponding living son gains one 绿帽 mark; when it targets 娜娜莉 or 贝丝妲, living 罗卡尔 gains one. This is the shared 绿帽 counter used by the existing 绿帽 system: each unit can hold at most 5, and every mark permanently adds +1 hand limit, +1 bloodlust limit, and +30% attack for the current battle. Attack bonuses stack additively from the unit's attack immediately before its first 绿帽 mark, so 5 marks grant +150%.
- Unlock: 星野海一 unlocks automatically with 星野依. Save migration also unlocks him if an older or repaired save already has 星野依 unlocked.

### 凋零者1124号分裂体

- Data file: `src/original/data-future-orc-enemies.js`, aggregated by `src/original/data-future-enemies.js`
- Draw settings: 每回合摸牌数 is base 2 + 1; 初始摸牌数 is base 4 + 1.
- AI: uses 杀欲窥视 once per turn when an enemy has visible cards; at zero intent it may use 战争号角 even if it still holds kill cards. It must never use 暴走与极速.
- Relics: 凋零者胸部 only triggers while its wearer survives the damage, heals one other living ally by the wearer's magic, and follows normal recovery prevention and after-heal triggers. 凋零者长舌头 transfers exactly 1 hand limit after kill-card damage and stops when the target reaches 0 hand limit.

### 兽人王邦迪

- Data file: `src/original/data-orc-bondi.js`
- Skill logic file: `src/original/bondi-skills.js`
- Encounter: an elite group in 兽人地下城, appearing alone as an alternative to the two 凋零者1124号分裂体 group.
- Stats at normal difficulty: attack 10, magic 5, speed 10, hp 220, bloodlust 1, hand limit 4, draw per turn base 2 + 2, initial draw base 4 + 1.
- 兽王之吼: when 邦迪 uses a kill card and his kill-card count, including the card being used, is greater than his remaining non-kill count, every enemy discards one card.
- 以牙还牙: after an entity card causes hp damage to 邦迪, he takes that card from its discard pile unless it has consume/void handling. The acquired card deals double damage when he uses it.
- AI: prioritize cards acquired by 以牙还牙, then 蓄力 when a playable kill card is available, then the best playable kill card.
- First defeat shop unlock: 佯攻.
- 借刀杀人 is an initial shop card and a normal repeatable card drop. It must not be locked behind 邦迪 or any other encounter.
- Relic drops: 影王斧 and 黑曜石铠甲.
- 影王斧: black kill-card damage is doubled.
- 黑曜石铠甲: kill cards are invalid against the wearer, without consuming response cards or resolving pre-damage kill effects; tactic-card damage is doubled.

### 魔王巴卡尔

- Data file: `src/original/data-bakar-enemy.js`, aggregated by `src/original/data-future-enemies.js`
- Skill logic files: `src/original/bakar-core-skills.js` and `src/original/bakar-fire-skills.js`; `src/original/bakar-skills.js` is the compatibility facade and also exposes the existing relic-skill operations from `src/original/bakar-relic-skills.js`
- Encounter: a boss candidate in 兽人地下城, selected as an alternative final lord to XX型凋零者1124号. His boss group is 魔王军机械三头犬 + 魔王巴卡尔, in that order.
- Stats at normal difficulty: male, attack 11, magic 7, speed 11, hp 330, bloodlust 2, hand limit 4, draw per turn base 2 + 2, initial draw base 4 + 2.
- Opening line is stored under `demon_king_bakaar` in `src/original/battle-line-data.js`.
- When the real 贝丝妲 character is in the party, the six-line special exchange in `src/original/battle-line-intro.js` replaces the standard opening. It follows the 安洁莉卡/伊迪斯 presentation: one speaker bubble at a time for 3.6 seconds per line, with combat locked until the full exchange finishes. 贝丝妲魔偶 must not trigger it.
- 魔王军统领: 【魔王军入侵】 does not affect 巴卡尔. After another character uses an entity 【魔王军入侵】, 巴卡尔 moves that used card from its pile into his hand. 巴卡尔 cannot recapture an invasion he used himself, and virtual invasions cannot be captured. Immunity and capture are one locked-skill activation for 天赋异能.
- 天赋异能: whenever 巴卡尔 activates a character skill, he draws one card. Locked-skill triggers such as 魔王军统领 and 炎拳 activate this effect automatically. Active relic skills, including 军令状, do not trigger it.
- 炎拳: 巴卡尔's kill cards gain fire damage. Each kill-card instance that deals hp damage queues one +30% additive kill multiplier stack; queued stacks become active at the beginning of 巴卡尔's next turn and remain until battle end.
- AI: prioritize an entity 【魔王军入侵】 in hand, then use 蓄力 before kill cards when possible. AI behavior must not be written into player-visible skill descriptions.
- First-defeat shop unlock: 火杀 (600).
- 火杀: deals attack-value fire damage with no base damage. After the attack hits without being dodged, one random non-burning card in the target's hand gains the battle-long 燃烧 property; armor or defense-system prevention does not stop the card property.
- 燃烧: each burning card currently held causes 1 hp loss at its holder's preparation phase. A holder with at least one burning card takes double fire damage. Burning stays on that card until battle end, including after zone or holder changes.
- Burning UI: burning hand cards use an orange-red fire edge effect, and a unit currently holding a burning card displays a fire status icon beside the portrait.
- Relic drops: 军令状 and 女勇者鲁妮的戒指.
- 军令状: during the play phase, choose exactly two cards with the identical standard suit symbol and use them as a virtual 【魔王军入侵】. Only ♥+♥, ♦+♦, ♠+♠, or ♣+♣ are legal; every unequal-suit pair, including same-color pairs, is illegal. It has no once-per-turn runtime limit, but its player-visible description must not include “无限次数”.
- 军令状 counts as one card-use trigger: after-card passives resolve on the generated virtual 【魔王军入侵】, while the outer relic activation must not trigger them a second time. The generated card inherits the standard suit shared by the two paid cards.
- 军令状生成的虚拟【魔王军入侵】属于可响应的虚拟战术牌，可以被【看破】无效化。
- 女勇者鲁妮的戒指: while the holder is at or below 30% hp, damage-card damage is doubled.
- During 【与我一战】 or 【魔法对决】, the ring only doubles damage when its holder is both the duel card's user and the current damage source; merely playing a response card inside another character's duel does not borrow the ring multiplier.
- Under 模仿之音, the ring does not transfer to the substituted damage source, and the original card user's ring also stops applying because that user is no longer the current damage source.

### 艾伦格

- Data file: `src/original/data-characters-extra.js`
- Skill logic files: `src/original/guest-aileng-skills.js`, exposed through `src/original/guest-characters-skills.js`
- 征服欲望的角色面板与图鉴必须展开显示衍生技能【战斗之勇】和【充能精华】的完整描述。
- 充能精华: 艾伦格指定一名友方女性角色，自身弃置所有红桃牌并令目标摸等量牌；目标为贝丝妲时，改为艾伦格弃置所有手牌并令贝丝妲摸等量牌。对七位姐姐之一发动时，若其对应儿子在队伍中且存活，该儿子获得1枚“绿帽”标记；对娜娜莉或贝丝妲发动时，若罗卡尔在队伍中且存活，罗卡尔获得1枚“绿帽”标记。对贝丝妲发动时，艾伦格随后承受等同于贝丝妲当前魔力的伤害；若伤害结算后仍存活，艾伦格翻面并跳过下一个完整回合。角色详情、战斗技能和技能牌描述统一读取该规范效果，旧版动态技能对象也必须刷新。
- “绿帽”标记与洛基的青春草原使用相同效果和上限：至多5枚，每枚令手牌上限、淫气上限各+1，并按当前攻击力（扣本标记系统自身贡献）增加30%；多枚同快照线性加算，5枚共增加150%攻击力。
- 充能精华台词固定为：普通目标“我这个……能补充魔力”；贝丝妲魔偶目标“很久没用你了”；娜娜莉目标“你看起来好像……二姐……”，娜娜莉回应“看来，受姨妈催熟记忆影响，我还是比较喜欢舅舅大人你”；贝丝妲目标“大姐，我还是很喜欢你，因为你真的很像母亲”，贝丝妲回应“是吗？那就把存货，全部交出来吧”。
- 贝丝妲魔偶对艾伦格发动榨取精华时，台词固定为“哥哥，好久没见到你了，什么时候让我回到你身边？”。
- 临时衍生技能【取粮】只在战斗操作区提供给符合条件的其他友方角色，不在这些角色的详情面板或图鉴中追加为固有技能；【快速生长】本身必须展开显示【取粮】的完整描述。

### 特坚组护卫凯丽

- Data file: `src/original/data-guard-kelly.js`
- Skill logic file: `src/original/guard-kelly-skills.js`
- Encounter: an elite group in 兽人地下城 with 魔王军猛兽部队 + 特坚组护卫凯丽 + 魔王军魔女.
- Stats at normal difficulty: attack 8, magic 8, speed 12, hp 210, bloodlust 1, hand limit 4, draw per turn base 2 + 3, initial draw base 4 + 2.
- 坚守阵地: at the end phase, 凯丽 turns face-down, then draws cards equal to the number of cards she used that turn. Face-down skips her next complete turn but does not disable responses.
- 突破重围: her black cards may be played as 看破 and her red cards may be played as 佯攻.
- 精灵守护: after another ally takes hp damage, that ally gains armor equal to 凯丽's magic.
- Canonical 三国杀-style descriptions:
  - 坚守阵地: `锁定技，结束阶段，你将角色牌翻面，然后摸X张牌（X为你本回合使用过的牌数）。`
  - 突破重围: `你可以将一张黑色牌当【看破】使用或打出；你可以将一张红色牌当【佯攻】使用或打出。`
  - 精灵守护: `锁定技，当一名其他友方角色受到生命值伤害后，若其存活，你令其获得X点护甲（X为你的魔力值）。`
- AI: prioritize 蓄力 when a kill is available, then kill cards; preserve remaining cards for 突破重围 responses.
- 凯丽's AI reserves one black and one red card when other playable cards are available.
- 感电造成的额外生命伤害也会独立触发精灵守护；转换响应动画显示看破或佯攻，而不是原始牌名。
- First defeat shop unlocks: 武装 (1400) and 撞杀 (1100).
- 武装: gain armor equal to attack.
- 撞杀: deal attack plus current armor damage; if the user still has armor when the hit resolves, turn the target face-down.
- Relic drops: 精灵女神守护之剑 and 精灵女神守护之盾.
- 兽人地下城讨伐/羁绊 task bonus gold range is 1200-2000 and the amount is visible in the task list.
- 坚守阵地 counts cards actually used during Kelly's turn; an extra tactic resolution from 克罗研究记录 is not another card use.
- 精灵女神守护 only grants armor when the damaged teammate survives the damage.
- 精灵女神守护之剑 triggers from any single-target 【杀】 that deals HP damage, including virtual cards.
- 精灵女神守护之剑 checks the original card user, not a substituted damage source from 模仿之音, and it does not trigger from 借刀杀人's forced slash.
- 精灵女神守护之盾 triggers only when a tactic card is used from hand; character and relic active skill cards do not trigger it.
- Kelly skill icons: 坚守阵地 and 精灵守护 use ⭐ for locked skills; 突破重围 uses 🔵.

### 内英组杀手樱羽丽莎

- Data file: `src/original/data-sakura-risa.js`
- Skill logic files: `src/original/sakura-risa-combat-skills.js` for response, backflip, revenge, and AI combat behavior; `src/original/sakura-risa-lifecycle-skills.js` for eye redirection, revival, and damage lifecycle; `src/original/sakura-risa-skills.js` is the compatibility facade.
- Encounter: an elite group in 兽人地下城 with 魔王军魔女 + 内英组杀手樱羽丽莎 + 魔王军魔女.
- Stats at normal difficulty: attack 9, magic 7, speed 14, hp 190, bloodlust 2, hand limit 3, draw per turn base 2 + 2, initial draw base 4 + 3.
- Standard opening line is stored under `assassin_sakura_risa` in `src/original/battle-line-data.js`.
- When 艾尔拉娜 is in the party, the five-line special exchange in `src/original/battle-line-intro.js` replaces the standard opening. It follows the 安洁莉卡/伊迪斯 presentation: one speaker bubble at a time for 3.6 seconds per line, with combat locked until the full exchange finishes.
- 轻身飞翼: after 丽莎 uses or plays each response card, she draws one card. When her response-card count is greater than the selected target's response-card count, her kill becomes unresponsive.
- 轻身飞翼可响应普通/手动闪避、看破、后空翻、佯攻、无谋冲拳、转换响应、代理闪避和为我护驾响应。
- 吸魔邪眼: the player-visible description uses optional wording: `敌方一名角色出牌阶段开始时，你可以与该角色进行猜拳。` At each player character's play-phase start, every living opposing 丽莎 checks in battle order and opens a visible rock-paper-scissors choice popup. Ties keep the popup open until a winner is produced; a bounded repeated-tie guard must still produce a winner. If 丽莎 wins, only cards drawn while that character remains the active unit in phase 4 are transferred to her. Non-player opposing turns continue to resolve automatically.
- 吸魔邪眼摸牌范围: marked characters transfer every actual draw resolved during their phase 4 to the winning 丽莎, including draw cards, character/relic skills, team draws, and filtered deck draws such as 战争号角. Cards that are generated, copied, gained, given, or stolen are not draws and are not transferred. 丽莎进入`待复活`后仍不算阵亡，已建立的吸魔邪眼标记继续把本出牌阶段的实际摸牌转交给她。The mark clears immediately when phase 4 ends, before end-phase effects resolve.
- Guessing-game UI rule: 吸魔邪眼 and 弹反 must always show their three-choice rock-paper-scissors popup when the player is making the choice, regardless of the global manual-response setting. A forced automatic 弹反 cannot be cancelled or switched to another response card.
- Guessing-game result rule: after every player-facing 吸魔邪眼 or 弹反 choice, keep combat locked and show both participants' names, both gestures, and the winner or tie in a result popup. Ties return to gesture selection only after confirmation; final damage, card consumption, draw redirection, and turn continuation occur only after the player confirms the result.
- 不死食尸鬼: when 丽莎 reaches 0 hp with at least one hand card, including a card already drawn but still waiting for its animation, she enters `待复活` instead of dying. She remains untargetable at 0 hp, keeps her hand, does not count as defeated, grants no death/kill rewards, does not play a death animation, and prevents battle victory until her next turn begins. If this occurs during her own play phase, that turn finishes normally instead of leaving the battle flow suspended.
- At the beginning of her next eligible turn, 不死食尸鬼 removes `待复活`, restores her to full hp, and then proceeds through the normal turn. If she had no hand card when reaching 0 hp, she dies normally.
- AI: when both are available, use 蓄力 before a kill card, then continue with normal kill targeting.
- First-defeat shop unlocks: 后空翻 (response, 1100) and 仇杀 (kill, 800).
- 后空翻 cancels a single-target tactic against its user and draws two cards. For a multi-target tactic, every targeted holder may respond even when not the primary target; each 后空翻 removes only its own user from that tactic's target list.
- 仇杀 deals 2 + attack damage and doubles once for each truly dead friendly character; a 丽莎 waiting to revive is not dead for this calculation.
- Relic drops: 写给艾尔拉娜的情书 and 血色刺伞.
- 写给艾尔拉娜的情书: after a friendly female character takes hp damage, each living or pending-revival friendly female character draws one card.
- 血色刺伞: after its holder uses or plays a response card **to respond to an entity or virtual 杀**, that holder receives a player-facing trigger prompt and may use a virtual 机枪扫杀 (306: responding to tactics / other contexts does not trigger). Recursion protection is tracked per holder, so another holder may trigger once in the same response chain while the same holder cannot loop indefinitely. Nested sweeps resolve 为我护驾 automatically and must not create overlapping manual-response locks. If the nested sweep reduces the original attacker to 0 hp or causes victory or defeat, the terminal result takes priority: stale response prompts are cleared, the old response flow must not unlock combat, and the original attacker's 霹雳之锤 cannot trigger afterward. This also applies while 丽莎 is in `待复活`: she is not defeated for battle settlement, but cannot perform response-after effects at 0 hp.

### 翻面 Mechanism

- Status meaning: 翻面 is a full-turn control effect. A face-down unit skips its next complete turn, including the preparation, judgement, draw, play, discard, and end phases.
- Turn timing: immediately before the skipped unit's next turn would begin, turn its portrait face-up, then skip that entire turn. The unit takes no active action during the skipped turn.
- Non-stacking rule: 翻面 cannot stack into multiple skipped turns. Applying it to an already face-down unit keeps it face-down and refreshes the same face-down state; it never queues a second skipped turn.
- Response rule: being face-down does not disable response cards. The unit may still respond normally outside its own turn, including while waiting for or resolving its skipped turn.
- Persistent effects: equipment, relics, passive skills, attribute bonuses, armor, and other continuously active effects remain effective while the unit is face-down.
- Targetability: 翻面 is not defeat or incapacitation. A face-down unit can still be attacked, healed, gain armor, and receive marks or statuses.
- Difference from 眩晕: 眩晕 resolves during the judgement phase and, on a black result, skips only the play phase; the draw phase and other phases proceed normally. 翻面 skips the entire turn.
- Difference from direct turn skipping: effects such as a successful 母亲敕令 suit clash that directly skip the next turn are mechanically equivalent to 翻面 for turn resolution, but do not turn the portrait over or use the 翻面 visual state.
- Universal card-back rule: all hidden hand cards and unrevealed judgement cards use `GameAssets.cardBack` (`publish/assets/generated/succubus-card-back.1fdff617.webp`), a black, crimson, and antique-gold succubus sigil. Do not use question marks, color blocks, or separate hidden-card back designs without an explicit setting change.
- Judgement overlays use the same card footprint as the single-card reveal used by 【魔弹特攻】: `104×160` at the `1280×720` baseline, with the same compact-height reductions as reveal cards. Judgement card content must not stretch the popup beyond that footprint.
- Visual rule: while face-down, both the half-body portrait in the team area and the active-unit portrait reuse the universal `GameAssets.cardBack` instead of the normal art. `GameAssets.faceDownCardBack` remains a compatibility alias. Turning face-down and face-up each use an approximately 0.3-second rotation animation.
- Skill wording: use `令一名角色翻面` as the standard effect phrase. A complete basic description is `指定一名角色翻面，该角色跳过其下一个回合。`; additional effects should keep timing, target, and result explicit, for example `你可以指定一名角色翻面，然后该角色摸两张牌。`
- Planned trigger example: 为我护驾 may later let the selected guard become face-down after the guard has no 闪 and takes the redirected damage. This is a recorded integration example only; the current skill text and `src/original/guest-ophelia-guard.js` do not yet implement it.

### Battle Intro Pause

- Files: `src/original/battle-lines.js` is the facade; `src/original/battle-speech-controller.js` and `src/original/battle-caption-controller.js` own timed speech and skill captions.
- Elite and boss opening dialogue pauses combat for 10 seconds unless dismissed manually.
- Multi-line special exchanges use the 安洁莉卡/伊迪斯 sequential speaker-bubble flow instead: each line lasts 3.6 seconds and combat resumes after the final line.

### Battle Record And Soul Chain

- 牌局记录必须包含角色出牌、角色技能、饰品技能以及每次伤害的明确来源、目标和结果；模仿之音只显示生效后的伤害来源，不重复拼接原使用者。
- 【模仿之音】补牌只在该角色使用或打出 1 张实体牌后触发，判据与`新月之歌`花色记录同走`CardUtils.isEntityCard`；虚拟牌 / 技能牌 / 技能生成牌不触发。745：伤害来源视为被模仿者只在**实体牌造成伤害**时生效——`sourceActor` / `sourceLabel` 增加造成伤害的 card 判据并与补牌共用同一真相源，四个伤害链调用点（命中出口 / 直伤 / 数值修正链 / 萌虎跑跑前置）全部透传 card；技能伤害、虚拟牌与技能生成牌伤害仍归原出牌者。实体牌伤害下替换对受击类技能统一生效：心血之咒、复仇反击、刺刀AK47、外神之眼、尸鬼术血刺、锁魂镰刀与【萌虎跑跑】的「伤害来源交牌」均按生效后来源判定；`女勇者鲁妮的戒指`与`精灵女神守护之剑`仍按既有契约看原出牌者。
- 当一名锁魂角色受到杀牌伤害时，伤害会按受伤角色所在阵营分别传导给其他所有仍存活且带有锁魂状态的角色，每名目标只承受一次该次传导伤害。

### 机械牛头王

- Data file: `src/original/data-machine-factory-enemies.js`
- 歼灭模式 is an awakening skill and uses the same `💰` awakening icon as 艾伦格's 征服欲望; do not use `袋` or `觉`.
- 歼灭模式准备阶段的狂热机枪固定视为使用一张虚拟【机枪扫杀】；必须从机械牛头王战场立绘飞入公共出牌区，显示`虚拟`标记，并显示指向全部存活敌方角色的红色目标线。
- An attack that reduces the defense system to 0 activates annihilation combat rules immediately, but the annihilation status, dialogue, log, and BGM switch commit only when the defense-break float reaches its presentation step. The BGM must not change while the breaking attack is still visually travelling.

### 内英组杀手伊迪斯

- 伊迪斯的机制型身份名称固定为`连锁追击封疗Boss`；角色定位必须按实际技能概括实体【杀】牌连锁追击、超出手牌上限的原目标追加结算、无限暗刃恢复封锁与拷贝魔眼实体牌复制，不得使用组织头衔或“蓄力链锯追杀Boss”作为战斗身份。
- 伊迪斯当前默认战场与角色详情立绘使用压缩资源`./assets/images/pursuer-edis.8d1fc755.8d1fc755.webp`，保持`2048×2048`方形构图；旧`pursuer-edith.webp`不再保留。
- 伊迪斯普通难度基础攻击力为`3`、基础魔力为`2`。
- 伊迪斯三项角色技能的图标固定为锁定技星形`⭐`；无限暗刃不得使用蓝色触发图标。
- 伊迪斯的每回合摸牌数固定为基础`2`加角色加成`2`，初始摸牌数固定为基础`4`加角色加成`1`。
- 伊迪斯AI在已有可执行的蓄力或实体单体【杀】计划时，将摸牌、团队摸牌、偷牌与灵魂锁链归入同一前置战术优先组，在蓄力和【杀】之前按现有战术评分选择合法牌；偷牌必须存在有手牌的目标，灵魂锁链必须存在合法目标及后续【杀】。
- 无限暗刃在敌方角色即将恢复生命值时只生成一张虚拟【机枪扫杀】，固定指定伊迪斯全部存活敌方角色。该牌必须从伊迪斯战场立绘飞入公共出牌区，显示`虚拟`标记，并同时显示指向全部目标的敌方红色目标线；群体恢复也只生成一次扫射，不得按恢复目标重复生成公共牌。该动画可能在恢复牌、饰品或连锁反应的嵌套结算中触发，播放前必须同步当前战场并重新解析全部目标节点，不能因重绘节流或目标节点暂时缺失而省略红线。
- 拷贝魔眼生成的牌保留正常响应规则和稳定的生成技能来源；复制的【杀】可以被【闪】响应，也可以打出响应【与我一战】或【魔王军入侵】。所有复制牌无论正常使用、作为响应打出、在对决中打出、弃置或以其他方式离开手牌，都进入消耗牌堆；复制的【魔王军入侵】不会被魔王巴卡尔回收。
- `伊迪斯电锯剑` makes each eligible entity single-target Slash deal damage twice, but its second damage instance does not start `狂暴链锯` again for that same Slash.
- 若`伊迪斯电锯剑`第一段伤害触发星野海一的半魅魔血，第二段不可响应伤害必须保留并在该次分牌后优先继续；第二段再次造成生命值伤害时独立触发半魅魔血，完成后才继续狂暴链锯等后续反应。
- 伊迪斯电锯剑的第2次伤害从半魅魔血等暂停中恢复时，必须从已完成响应与伤害修正的命中阶段继续；不得重新执行目标选定钩子、响应检查或出入伤害倍率。
- `狂暴链锯`按超出手牌上限的数量令触发它的原实体单体【杀】对当前目标额外结算，不视为再次使用另一张牌；每次额外结算保留该实体【杀】的伤害与响应规则，并在造成生命伤害后各自触发一次对其他目标的虚拟【杀】追击。多名其他目标必须按结算顺序逐张展示独立虚拟【杀】，每张只显示指向当前单一目标的敌方红线；播放前须同步战场目标节点，不能合并成群体目标线或因嵌套结算重绘而漏线。
- `狂暴链锯` calculates X from the visible hand count immediately before the triggering entity Slash leaves the hand, including that Slash itself.
- Chain target tracking and the pre-play hand snapshot belong only to the current card use. If the same entity Slash returns to hand and is used again, both values are recalculated from the new use.
- `为我护驾`选定的护驾者只适用于当前一次杀牌结算，承伤开始前即消费该选择。护驾承伤与放弃护驾后的原目标承伤都必须进入统一伤害生命周期，同一次受伤的全部伤害后触发完成后再续跑反应队列。若伊迪斯的后续虚拟追击再次指定奥菲莉亚，必须重新打开独立护驾选择并暂停反应队列；当前提示完成后从原位置继续，不得自动复用上次护驾者、抢在半魅魔血等同次受伤触发前结算，或丢失后续追击目标。护驾状态必须在命中判定时立即锁住战斗，但中央提示、友方目标高亮和输入只能在当前追击牌及伤害动画全部结束后出现；隐藏等待期间不得提前切换交互模式或继续伊迪斯追击。

### Audio Feedback

- Files: `src/original/battle-fx.js` is the public feedback/audio facade; `src/original/battle-float-numbers.js` owns floating numbers, `src/original/battle-hit-fx-fallback.js` owns slash fallback and stale guards, `src/original/battle-float-fx.js` assembles them, and `src/original/battle-bump-fx.js` owns rerender-stable hit/heal/armor reactions. Card DOM is owned by `src/original/battle-effect-card-dom.js`, shared whole-card movement and transfer timing by `src/original/battle-effect-card-motion.js`, and turn-trail queueing by `src/original/battle-card-animation-events.js`. `src/original/battle-effect-cards.js` combines transfer orchestration from `src/original/battle-effect-card-transfers.js` with played-card orchestration from `src/original/battle-effect-card-plays.js` and flight geometry in `src/original/battle-effect-played-card-flight.js`; direct player-card flow remains in `src/original/battle-effect-play.js`.
- Card flight animations should play a light move tone when the card starts flying and a light land tone when it reaches the target or public zone.
- Damage, hp loss, healing, and armor sounds stay synchronized to floating number feedback, not to the card flight itself, to avoid duplicate impact sounds.
- Magic-attack damage uses the dedicated local sample `publish/assets/sounds/magic-hit.mp3`; its first clear impact transient must begin within 40ms so it remains synchronized with the damage visual and floating number. Physical and elemental impact routing remains unchanged, and hybrid physical-plus-magic damage still emits only one magic hit cue at the initial impact.
- Battle Web Audio effects must wait until `AudioContext.resume()` has completed and the context is actually running. A delayed unlock must queue the requested effect instead of silently scheduling it on a suspended context.
- Battle animation speed is a settings-only preference with fixed choices `1x / 1.5x / 2x`, defaulting to `1x`. `src/original/battle-effect-animation.js` divides Web Animation durations, queue waits, finite queue-owned CSS animations, chained effect delays, and presentation cleanup timers by the selected speed without removing asynchronous boundaries or changing commit, damage, reaction, or settlement order. Follow-up card events marked as an extra Slash resolution, repeated tactic, soul-blade replay, explicit compact follow-up, or hidden virtual Slash follow-up keep their full flight but use 45% of the normal hit/trail hold before the selected speed is applied; the initiating play remains full length. Existing `prefers-reduced-motion` behavior remains active, and its finite battle-effect durations use the same speed clock while ambient infinite animations remain independent.
- Card movement animation policy: every effect that draws, gains, gives, steals, robs, discards, seals, or returns real hand cards must queue the matching visible movement event (`drawBatch`, `gainCards`, `giveCards`, `stealCard`, `discardBatch`, or `sealCards`). 角色牌存储牌的扣置走 `sealCards` 的 `placeOnce` 一次性放牌分支（整批叠成一摞、1 个 DOM / 1 段动画 / 1 次落位），不再逐张飞；返还走 `gainCards` 的 `fromZone:"characterCard"` 分支。`sealCards` 与响应事件同口径，按 `visualHandDelta`（相对增量）推进 `unit.visualHandCount`，不得用绝对快照覆盖。 角色牌上的存储牌在扣置飞行阶段必须背面朝上 饰品非锁定技跳过按键: 反击类触发口径(306):所有「受击 / 被指定为目标后反制」的技能必须由 `BattleCounterattackRules.isTriggerCard(card)` 或 `isSingleTriggerCard(card)` 守门——触发源必须是 `type:"slash"` 的【杀】牌，且为实体牌或虚拟牌；战术牌、`type:"skill"` 载荷（即便名字带杀）、状态 DOT 一律不触发。反击执行体产生的虚拟杀必须打 `counterattack:true`（`markCounterCard` 可用），判据会拒绝这类杀再次触发其它反击。纯受击收益类（半魅魔血 / 狂战意志 / 精灵守护）不在此规则内；【心血之咒】【以牙还牙】按需求回原版口径（前者任意实体牌/虚拟牌伤害、后者实体牌伤害触发），不接统一判据。新增反击类若漏接判据，`tools/check-counterattack-triggers.js` 会精准打红。所有 🔵 饰品(`skillType:"trigger"`)必须有可点击的「跳过 / 放弃发动」入口(通用反击面板或专属提示条),且在战斗锁定态下可点;「不发动」类日志(可发动 / 可以发动 / 放弃发动 / 跳过 / 发动失败)不得触发任何字幕——包括 `RelicSystem.isActive=true` 时的「使用了 XX」字幕、台词页与「发动技能 / 触发饰品 / 使用饰品」战报;只有真发动才显示字幕。新增 🔵 饰品由 `tools/check-relic-nonlocked-skip.js` 逐件校验,不写死名字。（`BattleEffectCardDOM.back` + 清空 `.card-flight-front`），叠层用同一牌背图；返还到手牌才按既有 `transfer` 链翻正面。 Played and response cards use their existing play/response flight instead of a duplicate discard animation. Every entity response path, including converted, proxy, counter, backflip, feint, reckless, and guard responses, must enqueue through `BattleCards.queueResponse` so hand counts advance with each response flight rather than jumping to the final count. Response events apply relative hand-count deltas, and later draw/gain/give/steal arrivals must increment that held visual count immediately, so response-triggered draws never leave the displayed count stale until the whole queue drains. Arrival reconciliation counts only cards still present in the receiver's hand; cards intercepted or consumed before arrival must not increase the display.
- Battle-opening draw policy: after both teams are created, every character's initial draw batch starts concurrently instead of waiting for another character's full batch to finish. Each character still uses its own initial-draw count and side-owned pile, and later draw events keep their normal ordered animation flow.
- Unified card-flight policy: card movement always renders a complete card, never fragments. Draw, give, gain, steal, and robbery events fly card backs with approximately 100ms stagger between cards; allied arrivals flip to their readable fronts, while enemy draws remain hidden and only update the visible hand count. Play, response, discard, dismantle, seal, and consume events fly readable card fronts. Player plays originate at the selected hand card, targeted cards retain their target line and target pause, and enemy plays retain the red target line from the enemy portrait. Ordinary public turn cards fly to their discard pile when the turn ends; consumed cards pause in the public zone, then immediately fly to the consumed pile with the burn effect and remove their public snapshot so they cannot exit twice. Cards generated into hand by 【解答迷惑】, 【狂战意志】, 【杀欲窥视】, or 【拷贝魔眼】 are the exception: each keeps a stable generation-source marker, and after its burn reaches the consumed pile, its settled public snapshot remains for the rest of the turn without flying again during turn cleanup. Every transient play mirror must bind its animation identity back to the source card before resolution, so its resolved trail snapshot reuses the same identity even when `打出了` and `使用了` wording differs. A transient mirror and its resolved record are one logical public card and must not display twice; 【组合进攻】 therefore remains beside its two `协攻` Slashes. 同一张【杀】的每次额外结算必须完整重复该牌的飞牌动画，重新显示大号“杀”字及指向当前结算目标的阵营色目标线，但不得重复生成公共出牌区牌面；该规则统一覆盖双重打杀、刺刀AK47、三头齐攻、红缨连鬼斩、伊迪斯电锯剑、狂暴链锯，以及聚焦喷火器对每名目标的第2次伤害。追魂之刃、格林机枪等明确“再次使用另一张牌或重用原牌”的效果仍按独立出牌展示，不属于额外结算。
- 【刺杀】的弃牌与伤害共用该牌首次指向目标的飞行和目标线；【神速之袭】生成的虚拟【刺杀】复用技能牌飞行，不得在弃牌后再次显示目标线；音速刺客皮肤的【神速飞剑】由专属绿色斩线承担攻击指示，不再叠加通用目标线，其他皮肤仍显示一次通用目标线。
- 主动饰品【1124号长舌头】生成的虚拟【勒杀】复用饰品牌已经完成的同目标飞行，不得再次显示通用目标线。枪之魅魔皮肤的【刺刀AK47】受伤反击由专属反击枪火承担攻击指示，不再叠加通用目标线；其他皮肤的反击仍显示一次通用目标线。
- Front-facing flying cards use eager `<img>` nodes for their otherwise lazy card artwork, but movement starts immediately without waiting for load or decode. Failed primary URLs are remembered and switch once to the matching generic card-art fallback while the flight continues.

### 属性伤害反馈

- 实现文件：`src/original/battle-damage-attributes.js`、`src/original/battle-damage-fx.js`、`publish/battle-damage-fx.css`
- 角色受击反馈固定为类似三国杀的短促左右衰减抖动，不使用上下跳动；保留受击亮度闪烁、每段伤害浮字和同步音效。同一目标在一次短抖动尚未结束时继续受击，复用当前抖动并更新幅度，不通过同步布局强制重启；属性伤害装饰每个目标最多同时保留两组，伤害浮字最多同时保留三个。每段浮字都必须创建并可见，极高速连击只允许让最旧浮字提前退场，音效不得丢失。
- 战斗速度同时缩放视觉等待、采样音效延迟以及合成音效的延迟和持续时间；连锁音符、命中声与对应动画必须使用同一时钟，切换到1.5倍或2倍速度后不得仍按1倍速度拖尾或错拍。
- 属性伤害先在目标半身像中心播放特效，再弹出伤害数字。多段伤害的特效起播间隔为150毫秒，每个特效约0.5秒后消散。
- 属性优先级固定为：物理、毒、雷、火、圣、暗、预留冰。同一次伤害具有多种属性时，必须按此顺序依次播放，互不覆盖。
- 物理使用白色斩击和红色数字；毒使用绿色毒液与染色；雷使用蓝白闪电；火使用橙红升腾火焰；圣使用金色光柱与白色羽毛；暗使用吸收光线的紫黑雾气；冰预留冰晶蔓延与碎裂表现。
- 暴击时属性特效放大至1.3倍，伤害数字放大至1.5倍；保留对应属性的数字颜色，并附加金色闪光。
- 毒属性来源包括毒杀、中毒结算及毒针持有者造成的杀牌伤害。雷属性来源包括雷杀、电磁反制装置及感电额外伤害。火属性来源包括聚焦喷火器。圣属性来源包括圣杀、圣剑无双、圣天破军剑及圣痕增伤。暗属性来源包括贝丝妲的黑色伤害牌及终焉鬼影斩生成的魔杀。其他杀牌（包括虚拟杀）默认属于物理属性。
- 长期维护规则：以后新增任何伤害属性，必须同步加入正式属性优先级和来源判定，并补齐半身像动画、专属伤害数字颜色、同步音效、暴击表现及取消清理。只增加玩法数据而未实现完整反馈的属性，视为未完成。
- 魔力伤害使用独立于属性的反馈层。纯魔力伤害不播放默认物理斩击，目标脚下播放约0.5秒的紫罗兰旋转扩散魔法阵、三道上升光束与飘落星芒，并使用亮紫色发光伤害数字和水晶共鸣音；暴击时魔法阵放大至1.3倍、光束增加为六道、数字放大至1.5倍并叠加紫金闪光。
- 魔力伤害的正式攻击类别固定为“魔法攻击”。伤害结算事件必须携带`attackType: "magic"`，卡牌伤害预览必须显示“魔法攻击”；保留`magicDamage`仅用于兼容旧事件，不再作为唯一规则字段。
- 榨取精华标注为「非锁定技」（准备阶段可选择发动或跳过），使用蓝色触发图标；发动后，本回合所有原本属于物理攻击的攻击牌均转换为魔法攻击，但保留各牌原本的伤害公式与属性。
- 魔力反馈覆盖魔力缩放卡牌、榨取精华转换后的物理攻击牌、魔法对决、魔弹特攻、魔王军入侵，以及锁魂镰刀、终焉鬼影斩、鬼牌狂欢、爱之鞭挞、充能精华反伤、自爆倒计时、贝丝妲与奥菲莉娅的魔力转换杀、莫娜的圣属性杀等以魔力或魔法技能结算的伤害。魔王军入侵固定为物理+魔法复合攻击：每次伤害依次显示物理与魔法特效，但只播放一次同步命中音效。
- 娜娜莉的魔刀阿波罗适用于实体、转换和虚拟的单体【杀】，以使用前的手牌数计算扣置数量；实体【杀】须包含刚刚离开手牌的该牌，转换【杀】须包含刚刚作为转换费用离开手牌的来源牌。同一张【杀】对同一目标至多触发一次魔刀阿波罗。必须先让本次攻击的目标线可见，再提交阿波罗扣置；目标线出现前不得提前扣牌或刷新目标手牌数。扣置开始后，目标未被扣空时的手牌数量必须在扣置飞牌动画开始前立即刷新，不能等动画结束后才显示减少；连击或连续反击多次触发时，每次封牌动画必须显示该次独立扣减，不能提前跳到最终手牌数。
- 娜娜莉技能实效固定：魔刀阿波罗只响应实体单体【杀】，扣出的牌置于目标自己的角色牌上（存储牌/移出游戏），于任意角色回合结束时由该角色获得并置入手牌、恢复状态牌标记；被击倒时存储牌直接置入弃牌堆；虚弱斩杀只对单体【杀】和无手牌目标翻倍；复仇之刃为蓝色非锁定技，敌方造成实际生命伤害后由玩家决定是否发动，罗卡尔受伤时逐个反击所有当时存活的敌人，娜娜莉在反击链中阵亡后停止后续反击。
- 安倍麦克的【幻影剑舞】在一次战斗回合内至多启动一次；技能开始结算时必须先记录当前回合并清零本回合实体【杀】计数，再执行虚拟杀，避免娜娜莉反击或其他异步恢复链重新进入结束阶段而重复发动。
- 敌我双方角色受到致死伤害或致死生命流失时，必须先完成对应浮字与死亡动画，再执行死亡弃牌和胜负检查，不得在玩家仍看到角色存活时提前清空手牌。
- 我方角色在自己的出牌阶段获得实际摸牌后，手牌横向滚动自动跟随到最右侧的新牌；其他阶段与没有新增手牌的重绘继续保留玩家阅读位置。重绘后的下一帧补偿恢复不得覆盖玩家在该帧前已经进行的手牌、公共出牌区或牌局记录滚动。
- 手牌选择反馈固定为无布局位移的上移动画：新选中的牌平滑抬起并轻微回弹，取消选择时平滑落回；多选时只动画本次变化的牌，已经选中的牌在战斗重绘后保持原位，不得重复弹跳或闪烁。短屏按可用高度降低抬起距离，并尊重系统减少动态效果设置。
- 战斗手牌区的全部操作按钮，包括“确定/使用”“确认弃置”“取消”“结束出牌”以及技能产生的跳过、放弃、不交和直接弃置按钮，必须使用同一套放大规格；短屏可降低高度但不得缩回难以点击的小按钮。
- 玩家点击“确定/使用”后，目标线和飞牌必须在同一次交互帧立即出现，不得保留起飞前瞄准等待；从点击开始到飞牌收尾结束必须冻结战斗 DOM 重绘，实际牌效果固定在飞牌首次命中目标时提交，无目标牌在飞入公共区时提交。玩家指定目标的牌与敌方指定目标的牌统一从行动者战场立绘起飞，采用约280ms飞向目标、90ms命中停顿和170ms飞入公共区的同一套轨迹；无目标牌约300ms飞入公共区。命中提交时仅局部同步本回合出牌记录，不得等待飞牌收尾或全战场重绘；状态提交后由飞牌收尾统一恢复其余重绘和动画队列，伤害、治疗、消耗牌燃烧及其他特效必须继续完整播放。
- 手动全体出牌的目标线批次由实际飞牌唯一创建；飞牌期间必须暂停目标线同步并设置战斗级手动群体飞行标记。结算过程中由扫射、【魔王军入侵】等生成的虚拟群体出牌镜像仍可保留飞行和伤害事件，但必须跳过重复目标线；飞牌收尾后清除标记并恢复重绘，不能让预览线、临时群体牌和逐目标牌在异步边界重复绘制同一批目标线。
- 消耗牌燃烧动画在约820ms燃尽后直接完成重绘与动画队列结算，不再附加已废弃的瞄准等待；正常燃烧不得进入“战斗动画异常”补偿路径。
- `魔弹特攻`的同花色费用选择、被`魔弹特攻`指定后的强制展示，以及手动使用`闪`、`杀`、`看破`等响应牌，统一在底部手牌区显示与选择，不再复制到中央卡牌弹层。可取消流程的“取消”按钮固定占用“结束出牌”所在的手牌区操作位并使用同一套放大规格；强制响应流程不得显示取消按钮。短屏桌面窗口中的响应牌必须跟随普通牌缩放，包含选中上移状态时也不得超出手牌面板。
- 战斗中凡是让玩家从我方某名角色的实体手牌中选择具体牌，默认必须把底部手牌区切换为该角色的真实手牌并直接点击选择，禁止再复制一套中央选牌弹窗。只有玩法规则明确要求“展示、查看或翻开目标手牌”的流程才可使用展示弹窗；当前明确例外为对友方使用【偷窃】【拆解】时的正面展示选择。
- 新月之歌、收获分享、半魅魔血与指挥官责任等非正常出牌阶段的交牌提示，必须将手牌区切换为技能发动者的真实手牌；即使当前行动权属于敌方或其他角色，也不得继续显示当前行动者手牌。交牌点击与选择上限必须按提示记录的发动者 uid 处理，禁止回退到当前行动角色；点击携带的手牌归属与当前提示 uid 不一致时必须拒绝输入并刷新，不得把旧手牌 DOM 的索引套用到新的发动者。收获分享必须同时保存原选牌对象引用与用于显示的派生下标；等待动画期间手牌插入、移除或重排后只能交出仍存在的原对象，任一原选牌失效时清空整组选择并留在提示中要求重选，交牌动画完全结束后才可推进弃牌阶段。半魅魔血、指挥官责任与次元转移在等待当前卡牌、伤害、摸牌或浮字动画期间提示尚不可见，此时必须保留逻辑锁但不得提前切换手牌区、目标模式或技能字幕，并拒绝所有相关输入；动画队列完全空闲后才同时显示提示与可操作控件。指挥官责任直接点击该手牌区完成逐张交付，不再使用独立弹窗复制一套牌按钮。若异步动作在重绘出下一张交牌、次元转移或萌虎慰劳提示后仍处于收尾阶段，新提示的点击必须绑定当前 state 与 prompt 身份并排队到动作守卫空闲；不得显示可点击控件却静默丢弃输入，也不得让旧提示回调落入新提示。
- 全体攻击牌在出牌动画中必须从所用牌显示指向所有存活敌方目标的目标线；除机枪扫杀与魔王军入侵外，疯狂射击、聚焦喷火器、火力压制及未来在结算前由单体牌转换成全体攻击的效果同样适用。
- 地下城地图节点必须显示层数；已完成的当前节点明确显示“已完成”并保持不可重复点击，下一层开放节点保持可点击，避免把正常推进误判为跳层。所有副本、难度和随机地图中的每个节点必须从起点可达、能继续到达最终BOSS、只连接下一层且能从任一合法前驱点击进入；挂起结算时全部节点禁用，中断恢复后仍须开放正确的下一层节点。离线延迟加载完成后必须直接进入地图，不得借用中断恢复分支；地图入场动画不得移动可点击节点，玩家进入副本后的第一次按下与松开必须能触发对应节点。
- 贝丝妲的终焉回旋斩为蓝色非锁定技；在【闪】抵消【杀】后，玩家决定是否按手牌中的黑色【杀】数量使用指定所有敌方角色为目标的虚拟【魔杀】，伤害按贝丝妲当前魔力结算。
- 魔力反馈与属性反馈独立兼容。同一伤害附带毒、雷、火、圣、暗或冰属性时，先按既有属性优先级播放全部属性特效，再播放魔力魔法阵；例如暗属性魔力伤害固定为暗雾后叠加魔法阵，互不覆盖。范围魔力伤害沿用多目标预排队机制，以短间隔触发各目标形成连锁节奏。

### Save And Runtime Robustness

- Gameplay persistence is milestone-based: spending, unlocks, dungeon entry, reward banking, a successful formal battle-start checkpoint, each completed gameplay operation that returns to a stable allied play phase, battle exit, retreat, and settlement may save. Battle loading, animations, prompts, selections, and unfinished response or settlement chains never auto-save. Multiple completed operations in the same turn use a monotonic checkpoint sequence so a later action cannot be mistaken for the already saved turn state. Opening or closing panels, changing filters, inspecting portraits, dismissing dialogue, and cancelling prompts must also never save.
- Startup initializes a fresh in-memory state and must not automatically load progress. Continue and save-slot loading remain explicit player actions.
- Startup loading copy must describe game/resource initialization and must not claim that a save is being read.
- Startup failure handling covers state initialization, critical preload orchestration, the initial `render()`, and first-frame scheduling. Any fatal failure before `loading.ready()` reports `BOOT_FAILED`, replaces the game view with a retry control, blocks resize/status rerenders from overwriting that state, and invalidates the failed attempt so late work cannot report ready. Each explicit retry begins a new `start` loading phase. After the first interactive frame, uncaught errors and unhandled promise rejections instead enter the runtime error boundary: it records `source/code/message/stack`, advances a runtime generation before resetting action guards and transient busy/loading state, invalidates stale sortie/test-battle/battle-create/media-retry continuations, rolls back an interrupted pre-battle dungeon node, safely releases non-prompt battle locks, recovers battle presentation, and shows `返回重试` as the focus-trapped top child of the global modal stack without calling `loading.error()` or automatically replaying the failed action. Errors emitted after a failed boot but before an explicit retry remain available to the browser's default diagnostics instead of being silently cancelled.
- The start screen has no continue-game or exit command because the production iframe cannot reliably close its host. Its commands are 新游戏、读档、设置, plus the separately visible 制作名单 entry; all use visible names instead of icon-only controls.
- A fresh save shows one compact first-expedition objective in the hall, changes the primary command to `开始首次远征`, and marks 魔国机械工厂·普通 as `推荐首战`. The hint is completed only after a dungeon run is successfully created; test battles do not complete it. Saves created before this flag existed migrate as already completed so established players do not receive new-player onboarding.
- Onboarding cannot be skipped: the hall objective card no longer offers any skip control, and only saves already carrying `skipped` (legacy) stay dismissed. The guided first battle locks 贝丝妲魔偶 out of the party so only 罗卡尔 出战; after the first victory the reward popup is confirmed first, then the run is force-ended back to the hall and 贝丝妲魔偶 is unlocked back into the party. A defeat in the first battle never ends the onboarding: the step rewinds to `hall` with `completed`/`skipped` untouched so the player simply tries again.
- Status cards never count toward the hand limit. Every consumer of `countsForLimit` (visible hand count, discard requirement, hand UI) excludes them, so a status card cannot force a discard and is never discarded as overflow.
- Save snapshots exclude transient interface fields, including hall modals, info and portrait overlays, codex/filter selections, confirmation dialogs, settled reward presentation, loading flags, battle dialogue, animation queues, and public-card presentation trails. Recoverable battle checkpoints retain complete battle card data, store each side's shared pile exactly once, and restore unit references instead of using the compact non-resumable battle-start representation. The resume marker exists only while a stable snapshot is prepared; live battle state tracks admitted turns outside the serialized object so later same-turn manual saves cannot authorize an unsafe mid-turn resume. Checkpoint compaction reuses the store's already-isolated clone rather than cloning the expanded battle again, and the local fallback skips validation/serialization entirely when sandboxed local storage is unavailable.
- During damaged-save character reconstruction, valid character IDs retained in the original party are authoritative unlock evidence. Reconstructed party members, including 娜娜莉 and 艾伦格, must be restored before party filtering and must remain in that party.
- Hall-only navigation (`livingRoom`, legacy `training`, `nursery`, and `furnace`) is normalized to `hall` in save snapshots, or to `dungeon` when an expedition remains active. Durable unlock flags must reconstruct interrupted event modals after load and after a higher-priority transient modal closes; the post-underwater-train Ophelia/Besta chain and pending Orc Dungeon unlock must never depend on `hallModal` persistence.
- Versioned saves distinguish an unlock event being triggered from its story being completed through `unlockEvents.completed[eventId]`. First/second-defeat settlement may already unlock its roster target while queuing the story, so loading and later hall renders must reopen an incomplete story instead of inferring completion from the roster, log text, or transient modal state. Saves predating the versioned ledger use defeat counts, seen flags, and unlocked defeat rewards only to restore pending stories; because old saves have no durable completion evidence, an already acknowledged defeat story may replay once, without duplicating its reward. Unlock ledger version 2 also treats version 1 defeat completion bits as ambiguous trigger evidence because the first implementation could infer them from pre-acknowledgement rewards; unambiguous version 1 event markers remain completed. The one-time migration requests an automatic-save rewrite. For non-defeat events whose unlocked character or dungeon flag is unambiguous terminal evidence, migration may also repair a missing versioned completion marker; 星野依 remaining unlocked continues to repair 星野海一.
- Relic equipment persistence occurs only when the equipped slot actually changes; selecting the same relic in the same slot is a no-op and must not write the full save.
- Relic equipment slots use direct click behavior: clicking an equipped slot unequips it immediately, while clicking an empty slot opens/selects that slot for equipping.
- The hall relic library uses the same two-button slot layout as test-battle relic equipment. Clicking an empty slot opens the exact slot picker and returns the underlying relic modal to its top scroll position; clicking an equipped slot still removes it directly.
- Test enemy selection is derived from every canonical `GameData.enemies` dungeon group after all split enemy data loads. Battle setup gives allies and enemies matching copies of the selected shared deck composition, each shuffled independently.
- Audio, battle-animation-speed, and response-card settings use separate settings-only persistence, load on startup, survive starting a new game, and remain included in manual save slots. Loading the automatic or current main save keeps the independently loaded preferences instead of replacing them with an older snapshot; loading a manual slot restores that slot's preferences and waits for the settings-only write to settle. A failed restore keeps the loaded gameplay state, opens the settings warning with an explicit retry action, and must never be overwritten by an older pending settings change.
- Equipped skin choices also use the settings-only queue so an in-battle change can persist while main-save writes remain disabled. Appearance records carry their own update time: only a newer settings selection may override an older main-save selection, only skins owned by that save may be restored, and settings-save failure must keep the change visibly pending with an explicit retry action. Load-time appearance arbitration must finish before scene bundle/style selection so a restored battle loads the final equipped skin's required CSS.
- Character unlock, story completion, battle exit, victory settlement, and other durable milestones keep their action guard active until `persist({ flush: true })` settles. A failed write leaves the dirty snapshot and visible retry command instead of reporting the action as durably saved.
- Settings reads must distinguish an explicit empty cloud value from a failed or invalid cloud read. A valid local settings copy may be used while cloud state is unknown, but the settings UI must show the error and retry action and block physical writes until a strict retry succeeds; an explicit settings restore attempted during that block remains only as a pending in-memory snapshot and is synchronized after the strict read. A damaged cloud settings copy may be repaired only after retry confirms it is still invalid and a valid local or pending snapshot exists. Without either valid source, defaults may be displayed only as a locked temporary fallback and must never be persisted over the unknown cloud value. Only the latest accepted settings intent may remain pending: failure of an older queued write must not overwrite, requeue, or display a false failure for a newer setting. Settings normalization and validation live in `src/original/store-settings-schema.js`, retry-state ownership lives in `src/original/store-settings-state.js`, versioned write ordering and lifecycle pausing live in `src/original/store-settings-writer.js`, and `src/original/store-settings.js` owns strict KV selection and repair orchestration.
- Host save lifecycle actions are mandatory when `window.dzmm?.save?.onAction` exists. Main save, manual slots 1-3, and settings keys are centrally registered; `reset` and `prepareDeleteRecord` retain queued writes while pausing settings and slot admission before the dependent main queue, capture the selected direct-KV/local copies, delete every owned browser-KV key, clear accessible local copies and pending in-memory settings, and honor the host deadline. A timed-out pause generation must be invalidated so its late continuation cannot pause the main queue again after recovery. If any required browser-KV deletion fails, restore every already-attempted captured value through direct KV before resuming queues. Local storage unavailability inside the opaque sandbox is not a deletion failure after browser KV succeeds; any real delete or restore failure must return `{ ok: false }` and block the host action.
- Replacing state through manual load must cancel the previous battle's animation queue, dialogue timers, action lock, enemy thinking, and manual-response continuations. Every continuation after an async wait, preload callback, delayed error recovery, and control unlock must verify its state/runtime generation; stale battle tasks must never commit or alter the replacement battle UI. Enemy thinking interrupted by state replacement, active-unit change, settlement lock, pending reaction, or death must clear the marker on the battle object that started the wait.
- Delayed battle FX, float retries, slash retries, sound-loading callbacks, temporary skill popups, test-recovery notices, dungeon battle entry, and hall battle startup must use the runtime/state and battle object captured when they began. State or battle replacement must clear old FX classes and all connected controls marked as processing, including when the replacement screen renders identical HTML and reuses the existing DOM.
- Split dungeon enemy data is required startup data. `data-machine-factory-enemies.js` and `data-underwater-train-enemies.js` must load before `data-world.js`; missing or empty arrays fail fast instead of silently creating an empty dungeon enemy pool.
- Split machine-factory and underwater-train enemies must remain included in `tools/validate-data.js` schema validation, not only relation and asset checks.
- Script dependency validation treats each dependency entry as an ordered chain and checks every adjacent pair.
- External entry scripts use `defer` in their declared dependency order so downloads do not block HTML parsing; offline loading keeps the same ordered classic-script execution.
- Same-screen rerenders reuse matching image and video elements instead of decoding them again. Entry animations for existing modal, dungeon, battle overlay, log, credits, and victory elements are completed rather than restarted; newly opened elements still play their normal entrance once. Active battle skill and relic captions preserve their timed animation progress across rerenders. Media, animation, caption, and hand-selection continuity live in `src/original/app-render-preservation.js`; focused-control and modal-opener restoration live in `src/original/app-render-focus-preservation.js`. Browsers without `Element.getAnimations()` must keep rendering normally, using the no-animation-progress fallback.
- Battle movement effects and the main-save queue must tolerate browsers without `Element.animate()` or `Array.prototype.at()`: apply the final keyframe, wait the configured duration, continue settlement, and merge queued saves through basic array indexing. If `animate()` returns an object without a `finished` promise, use the same duration fallback so the animation queue cannot remain blocked.
- Enemy thinking tasks are single-owner async work. State replacement, active-unit changes, settlement locks, pending reactions, and death must clear the originating battle's `thinkingUid`; if an interruption resumes before the old thinking delay settles, the resumed task supersedes the old task. Once `autoEnemy` starts, ownership remains exclusive until it exits so no recovery path can run the same enemy concurrently or trigger duplicate actions.
- Main cloud-save reads must distinguish an empty cloud value from a failed KV request. When a valid local main copy exists, a failed cloud read may load that local copy; without a valid local copy, continuation remains blocked and must never create or save a fresh game implicitly.
- Save-slot listing and loading expose valid local copies during a cloud read failure and label the cloud state as unknown. While cloud state is unknown, saving and deletion are blocked, explicit cloud-copy loading still fails, and loading a local slot updates only the local main copy until the player explicitly retries cloud synchronization.
- If neither cloud KV nor local storage can be read, both Continue and New Game must fail closed instead of treating storage as empty.
- Save-slot deletion is cloud-first when the SDK is available. A cloud deletion failure must preserve the local copy, keep the current slot selection unchanged, and show a retryable error.
- Main-save loading validates local and cloud copies independently. A structurally damaged cloud copy must be marked as damaged and must not block a valid local copy; the in-game warning provides an explicit repair action for the damaged copy.
- Save validation rejects non-object roots and invalid core container types before migration. Main-copy repair shares the normal versioned write queue and uses the newest known snapshot, so an older repair cannot race with and overwrite newer progress.
- Persisted physical cards contain only their canonical card name/identity and suit. Loading rebuilds every card from `GameData` and never preserves stored combat fields such as power or skill flags; unknown card names and invalid suits fail structural validation instead of entering migration.
- Manual save-slot writes use one versioned transaction snapshot for the slot and main save, retain per-copy local/cloud results, and report recoverable partial success instead of claiming that nothing was written.
- A partially written manual save remains visible in the global save warning after its dialog is dismissed, with a retry action that reuses the exact transaction snapshot. Deleting that slot or starting a newer save clears the obsolete pending transaction.
- Retrying an older pending slot transaction must not roll back newer in-memory save metadata or progress. A main write skipped because a newer main snapshot exists must return an explicit superseded result instead of an ambiguous empty result.
- Loading a save slot, including an explicitly selected local or cloud conflict copy, must flush that loaded snapshot to the main save before completing. If only the cloud-main flush remains pending, the loaded game continues with a visible retry warning.
- Save-slot loading captures both the originating runtime state and runtime-error generation before its first asynchronous read. Every later read, bundle load, main-save promotion, migration write, settings write, state replacement, and UI commit must stop when that ownership becomes stale. After adopting the loaded state, the settings-sync tail captures a new guard for that loaded object so another replacement cannot close dialogs, log success, or rerender stale UI.
- Battle UI async actions use `src/original/battle-action-guard.js` so rejected animation or settlement work restores controls, recovers effects, rerenders, and gives a visible retry message.
- Hall, shop, save-retry, and dungeon async actions use `src/original/app-action-guard.js`. Unexpected rejection must produce a visible retry message and release the originating control in `finally`; render and persistence after an await require the captured runtime state and dungeon run to still be current. Dungeon node entry additionally requires the captured node to remain the run's pending node before rendering, saving, or rolling back. The guard blocks duplicate submissions from the same control or explicit action key, while unrelated actions and successor-scene controls remain independently usable.
- Gameplay-affecting random choices use the persisted `state.random` seed and cursor, including dungeon generation, enemy groups, rewards, shop stock, bounty generation, battle piles, AI choices, and random skill outcomes. Durable run/task IDs derive from that seed/cursor without consuming it. Every shuffle uses Fisher-Yates. Animation/DOM IDs and synthesized audio noise are isolated from this stream so presentation timing cannot change later gameplay results.
- BGM source changes invalidate older pending `play()` requests; their stale rejection must not be reported as a playback failure. In blob or opaque-origin game frames, battle sample audio must skip CORS-sensitive `fetch()` preloading and use warmed media-element playback; a failed Web Audio sample preload switches once to that fallback without repeated requests or warning spam.
- Battle BGM priming uses the final selected encounter track after the mission and enemy group are known. A mission, elite, or boss-specific track must be warmed directly without first assigning the default battle track.
- Music-volume changes cancel any active BGM fade. If a track switch is pending, the selected track and new volume take effect together; changing volume while victory or settlement is stopping BGM must never revive the previous track.
- At zero sound-effects volume, sampled and synthesized battle audio is fully silent and synthesized elemental or magic impacts must not allocate oscillators, noise buffers, or gain nodes.
- 敌方行动期间若被反击类效果击杀，只结束该敌人的出牌阶段并继续执行回合清理、胜负检查与后续角色推进；若已进入胜负结算锁定，则由结算流程接管。反击、追击与半魅魔血同时触发时，每次海一实际损失生命后立即暂停尚未结算的反应队列，完成该次分牌后从原位置继续；不得丢失后续伤害、重启整段敌方 AI 或串到其他角色。全部反应与分牌结束后，恢复前仍必须确认是同一战斗、行动权属于触发时记录的原敌人且仍处于出牌阶段。该规则统一覆盖终焉回旋斩、复仇反击、复仇之刃、刺刀AK47反击、弹反、血色刺伞、剑盾反攻、电磁反制装置、伊迪斯狂暴链锯追击及未来同类反应伤害。
- 半魅魔血的逐次暂停还必须保留同一攻击尚未结算的次数、全体攻击后续目标和当前回合阶段。机械牛王狂热机枪/恐怖巨锤、鲨影鱼雷、无限暗刃和自爆倒计时等非普通出牌循环也必须在分牌后从原目标序列继续；准备阶段恢复后继续判定与摸牌，结束阶段恢复后完成胜负检查并推进回合。
- Background asset warming is limited to the current party in the hall. Each battle preloads only its selected allies and encounter enemies; all other art remains lazy-loaded. Every explicit detached `Image` preload uses eager loading; assigning `loading="lazy"` to a detached preloader can suppress the request, time out valid portraits, and incorrectly poison the session failure cache.
- Battle setup must consume the preload failure list. Failed portraits render a labeled fallback instead of a broken media element, failed battle illustrations use their canonical fallback where available, and the battle HUD keeps a visible explicit retry action until every failed asset loads or the player leaves the battle. Asset retry owns an in-flight key scoped to its captured battle object, never blocks card or turn actions or a replacement battle's retry, and must stop all progress, mutation, and rerender callbacks after the runtime state or battle object is replaced.
- Battle victory CSS is deferred with the core battle scene instead of loading at startup. Special Nonoka, Manny, Bertis, Lokar, and Besta skin CSS is selected from the pending party, restored battle units, test configuration, or an explicit in-battle skin change. A style failure must abort that scene/change without committing a partially styled skin and remain explicitly retryable.
- Publish media keeps `publish/assets` below 40 MiB, long audio below 21 MiB total, every published file below 2 MiB, and the one BGM selected by any scene below 1.75 MiB. Long BGM uses 48 kbps Vorbis in `.ogg`; short impact samples may remain MP3. BGM stays lazy through `Audio.preload = "none"` and battle startup primes only the final selected encounter track. Any future large asset addition must pass these budgets instead of consuming emergency headroom.

### Character And Enemy Skill Contracts

- 角色与怪物技能的完整名称、类型、图标、公开描述和衍生技能以角色/敌人数据源为准；运行时技能模块实现这些公开设定，`game-settings.md`记录跨模块展示与交互契约。新增或修改技能时必须同步数据、运行时和本节契约，不能只改其中一处。
- 当前正式内容包括26名可玩角色、71项角色技能、24类敌人、54项敌人技能和30件正式饰品；30件饰品均须保留独立运行契约，其中3件为主动饰品、1件为触发饰品。增删内容时必须同步更新数据总数和技能展示契约。
- 所有我方角色主动技能必须只匹配一个规范主动技能身份，并由当前战斗中仍存活、持有同名且携带对应规范技能牌的当前行动角色发动；同时携带多个主动技能标记的混合伪造牌、只有同名但缺失规范技能牌的损坏技能对象、没有当前行动权的角色都直接拒绝。准备阶段技能只接受其准备窗口，出牌阶段技能只接受出牌阶段。自用技能只接受发动者本人，敌方目标、任意其他角色、其他友方、友方男性和友方女性目标分别按技能公开描述校验，倒下或不属于当前战斗的目标一律拒绝。需要单张费用或多张费用的技能必须确认所选实体手牌仍存在、可见且满足花色/牌型要求。任一角色、技能所有权、行动权、阶段、目标、次数、资源或费用校验失败，都必须在公共出牌区、战斗日志、出牌计数、手牌移动、使用标记和派生效果之前返回失败。上述统一契约由`src/original/character-skill-access.js`、`battle-card-playability.js`与`battle-combat.js`共同负责。
- 受限手牌费用必须在同一共享规则下同时约束手牌禁用态、点击/拖拽选择和最终结算，不得只在发动末端报错。当前规则为：【偶像之吻】可选任意一张牌（状态牌除外），【疯狂射击】仅可选`♥/♦`红牌，【鬼王扑克】仅可选非战术牌，【军令状】首张必须为标准花色且第二张必须与其花色完全相同；已选的【军令状】费用牌仍可点击取消。非法候选不得改写已选索引、待定目标或多选列表，脚本调用和旧状态仍须在最终结算再次拒绝。
- 曼妮军火库衍生的`巴特雷`属于角色衍生技能，来源固定为`derived`，不得伪装成饰品技能或进入饰品主动技选择链。诺诺卡的`新月之歌`固定为被动技能，角色主动技可用性与AI不得保留不存在的`newMoonSong`主动牌分支。
- 索尼娅与凋零者的`杀欲窥视`为主动技且每回合限一次；指定一名敌方角色后，直接复制其每张可见【杀】为同名同花色的临时消耗牌，不打开或排队任何展示手牌界面。复制牌保留`generatedBySkill`来源且不消耗淫气。首次执行后，可用性层、AI与执行器都必须读取`usedWithererPeek`并拒绝同回合再次发动，重复调用不得再次生成临时【杀】。
- 2026-11-26 口径统一：**所有带 `🔵` 图标的技能，公开描述一律以「非锁定技，」开头**（权威源为 `src/original/data-*.js` 的 `skills[].text`；卡牌子对象 `card.text` 是出牌卡面说明，不加前缀）。敌方 `🔵` 技能同样带该文案，但由敌方 AI 自动决定是否发动，玩家侧不需要跳过入口。玩家可选择发动的 `🔵` 技能必须提供「跳过 / 放弃 / 不交 / 取消」入口：现有实现分三类——① 通用反击面板 `battle-response-ui.js` 的「发动 / 跳过」（`data-counter-trigger-skip`，被复仇反击、终焉回旋斩、护母反击、刺刀AK47、血色刺伞共用；螺旋桨 290 后续已改锁定技，不再共用）；② `ui-hand-controls.js` 中各技能专属提示条按钮（`data-skip-extract`、`data-dimension-transfer-skip`、`data-cadicis-responsibility-skip`、`data-aileng-drill-skip`、`data-gerda-comfort-skip`、`data-kaiichi-share-skip`、`data-karuna-bubble-skip`、`data-new-moon-skip`、`data-mieryula-skip` 等）；③ 转换技（突破重围）与强制选目标技（为我护驾）不设独立跳过按钮——前者「不用即跳过」，后者必须指定目标。各跳过入口的恢复链各不相同，**不强行复用次元转移那套专用提示条代码**。
- 2026-12-06 399 canonical 三国杀-style description cleanup: all 29 `data-*.js` skill bodies (175) and 40 relic effects are audited by `tools/check-399-skill-description-style.js` with source-level REVERT groups. ⭐ and icon-less passives start with 「锁定技，」 and never contain 「你可以」; 🔵 starts with 「非锁定技，」 (enemy AI-auto 🔵 skills are exempt from 「你可以」 per §286); ⚔️ active skills carry no lock prefix; 🔺/🔄/💰 use 「限定技，」/「转换技，」/「觉醒技，」/「使命技，」. One explicit whitelist: 狂战意志 (⚔️, merged passive-marker + optional active) keeps a 「锁定技，」 prefix because its first half is mandatory; no other ⚔️ skill may carry one. 收获分享 changed ⭐→🔵 and its existing `data-miller-discard` button is now registered as the decline entry. 梦想真理 uses 「使命技，」. Player-visible skill texts and evaluations use 「实体【杀】牌」 instead of bare 实体杀牌, and §322 forbids UI/operation words such as 「点击」 in descriptions and tooltips.
- 技能图标按已确认语义保持：普通主动技`⚔️`、自动锁定技默认`⭐`、可选触发/响应技可使用`🔵`、限定技`🔺`、觉醒/使命技`💰`、转换技`🔄`。已记录的专用图标优先，例如榨取精华固定为`🔵`；【次元转移】作为可选发动的非锁定技，图标亦由`⭐`统一改为`🔵`（与【榨取精华】【复仇之刃】等蓝色非锁定技同口径），不能仅根据`type`字段批量覆盖这些例外。
- 芙萝娅的`神速之翼`、`神速飞剑`，卡迪西斯的`重火力支援`，拉芙的`鬼牌狂欢`均为自动锁定技，固定使用`⭐`。我方的`复仇之刃`、`终焉回旋斩`、`刺刀AK47`及`血色刺伞`为蓝色非锁定技，由玩家决定是否发动；敌方的`剑盾反攻`等反击效果也使用蓝色非锁定技图标和文案，但仍由敌方 AI 自动决定。机器魅魔的`爱之鞭挞`由准备阶段自动执行，数据类型固定为`passive`并使用`⭐`，不得显示为可主动发动的`⚔️`技能。
- 卡迪西斯的`重火力支援`只由其使用实体【杀】触发，对所有存活敌人造成等同于其攻击力的无视护甲伤害。该附加伤害继承触发【杀】的毒、雷、火、圣、暗、冰等伤害属性及物理/魔法类别，用于伤害反馈和对应防御判定；不重复附加原【杀】的中毒、感电、圣痕等后续状态效果。
- 拉芙的`鬼牌狂欢`必须在判定动画结束后保存该次实际标准花色，并在她的战场头像与行动区头像上同步显示对应`♥/♦/♠/♣`圆形徽记；判定动画播放期间不得提前显示新花色。红色花色与黑色花色使用不同牌面配色，悬停提示同时说明当前大鬼牌或小鬼牌模式。后续判定在动画结束时替换旧花色，不得因同屏重绘丢失。
- 杰洛特的`爆头一击`适用于实体、虚拟、转换、单体与群体【杀】。每张【杀】在首次未被【闪】抵消且即将造成伤害时只进行一次判定；若该【杀】与判定牌颜色相同，该【杀】本次造成的伤害固定变为2倍，群体与多段结算沿用同一次判定结果。
- 所有公开描述为“视为使用/打出”或“当作/转化为”另一张牌的技能牌流程，必须保留`virtual`或`convertedFrom`来源，并在公共出牌区分别显示`虚拟`或`转换`。二者不得显示为技能牌。仅用于伤害属性、范围或触发矩阵的内部结算载体不额外生成公共牌；真实主动技能牌和敌方主动技能的数据快照保留 `skillName`，但 2026-11-25 起技能牌不再进入公共出牌区、不再显示`技能`标签。
- 同一牌流程只能有一个来源分类：没有实体来源的“视为”牌使用`virtual`，由单张实体牌转化的牌使用`convertedFrom`，不得同时设置两者。疯狂射击属于实体红牌转换；军令状消耗两张同花色牌后生成的【魔王军入侵】按既有规则属于带军令状来源的虚拟牌。
- `神速之翼`将被弃置的实体手牌当【闪】使用；`暴走与极速`的极速模式将黑色实体牌当【闪】或【看破】使用；两者在自动与手动响应流程中都必须显示`转换`并保留原实体牌名，原牌仍按正常响应规则进入弃牌堆或消耗牌堆。神速之翼连续响应连击时，手牌数必须随每张响应牌的飞牌逐次减少，不得在第一张动画开始前提前跳到最终数量。凯丽的`突破重围`遵循同一实体来源规则。
- 贝丝妲的`终焉鬼影斩`逐张将黑色实体手牌当【魔杀】使用，每张公共牌均显示`转换`、保留对应原牌名并显示指向实际随机目标的目标线，不得显示为`虚拟`【魔杀】。
- 拉芙的`控神魔眼`必须先由被强制行动的最高攻击力角色向另一名角色展示一张虚拟【与我一战】，公共出牌区显示`虚拟`并绘制双方目标线，再结算双方依次打出的实体【杀（普攻）】。
- 技能生成、转换或在结算前改为全体目标的牌，必须携带完整范围字段，并从行动者战场立绘显示指向全部存活目标的目标线；虚拟/转换来源不得成为省略公共出牌区或目标线的理由。
- 目标线颜色只由实际行动者阵营决定：我方角色出手固定使用普通白线，敌方角色出手固定使用红线，不能根据目标阵营、多选状态或牌的虚拟/转换来源推断。虚拟出牌事件未显式携带颜色时必须从行动者`uid`回查阵营；控神魔眼等强制我方角色互相出牌的流程仍使用普通白线。
- 正式卡牌固定分为杀牌（`slash`）、响应牌（`response`）、战术牌（`tactic`）、消耗牌（`consume`）、障碍牌（`obstacle`）五种牌型；牌型与作用范围相互独立。作用范围固定区分单体与全体，`targetless`仅可作为无需手选目标的操作标记，不能据此把全体杀牌判定为非杀牌。障碍牌不是战术牌，不能被【看破】响应。
- 正式卡牌图鉴当前固定为42张。【束缚陷阱】与【封印术】均为初始商店牌和普通可重复掉落牌，价格均为1500莉莉丝元；前者花色为`♥×1 ♦×1`并生成【眩晕】，后者花色为`♣×1 ♠×1`并生成【封魔】。两张障碍牌的公开描述必须同时写明所生成状态牌的虚无属性、判定阶段、成功颜色与阶段限制，以及状态牌在持有者回合结束后的消耗时机；描述中的消耗对象必须明确为生成的状态牌。未打出的障碍牌继续留在持有者手牌中，不会在回合结束时自动消耗。
- 【灵魂锁链】的实体牌每次使用只显示1张公开牌和1次飞牌；双目标线由该实体牌自身展示，不得再生成同名虚拟牌。锁魂传导保留原伤害的属性和物理/魔法攻击类别，并继续使用既有护甲与受伤修正规则；传导伤害不重复附加原【杀】的中毒、感电或圣痕等后续状态，也不得再次触发锁魂传导。
- 同一角色最多持有每种状态牌各1张，不同类型状态牌可同时存在；当前规范状态类型包括【眩晕】【封魔】【粘液】。只有规范状态牌本体参与状态身份、唯一性与移除规则，带`statusKey`的【束缚陷阱】【封印术】仍是障碍牌而不是状态牌。任何生成、给予、转移或旧状态修复路径若形成同类重复，只保留1张并将多余状态牌送入消耗牌堆。
- 2026-11-26 【为我护驾】按三国杀标准版/界曹操【护驾】口径修正（奥菲莉亚，`src/original/data-characters-extra.js` 为权威源）：标准版护驾为「主公技，当你需要使用（或打出）一张【闪】时，你可以令其他魏势力角色选择是否打出一张【闪】（视为由你使用或打出）」——「你可以」即非锁定技、时机是「需要闪」而非「自己没有闪」、由队友替出闪、无人响应时后果由自己承担。因此本游戏同步为：描述改为「非锁定技，当你成为【杀】的目标时，你可以指定一名其他友方角色替你使用【闪】」，删除「且没有【闪】时」与「你必须指定」；`guest-ophelia-guard.js` 移除 `visible(target).some(canDodge)` 的发动门槛（自己有闪但选择不用时同样可让队友替出闪）；`ui-hand.js` 的护驾提示条新增 `data-ophelia-guard-skip`「跳过（不发动）」按钮，`battle-action-prompt-bindings.js` 绑定为 `resolveOpheliaGuard(state, null, render)`，`guest-ophelia-guard.js` 的 `resolveOpheliaGuard` 以 `uid === null` 识别跳过、不 fallback 到第一个队友、伤害由原目标承受并写「放弃发动」战报。护驾者没有【闪】则替其承受伤害、罗卡尔摸2张/艾伦格摸4张等既有机制不变（对应曹操护驾「无人响应」后果的游戏内既有设计）。该按钮与次元转移 `data-dimension-transfer-skip` 各自独立，恢复链不同，不复用。
- 2026-11-26 【为我护驾】判定顺序与触发范围修正：`battle-damage-resolution.js` 把 `guardOphelia` 从「自动闪避之后」提前到 `responseCards` 之前，并把响应链抽成闭包 `continueResponse`，通过 `api.resumeResponse` 交给 `guest-ophelia-guard.js` 存于模块级 `WeakMap`（不进 battle state、不序列化）。语义：成为单体【杀】目标时先问玩家是否发动护驾，即使自己有【闪】也不会被自动响应抢掉时机；选择「跳过（不发动）」后回到正常响应链，自动模式有闪自动出、无闪才承伤（曹操【护驾】「无人响应后你仍可自行使用【闪】」）。挂起时 `resolveDamage` 立即返回，禁止继续自动响应耗掉自己的闪。触发范围收窄为 `CardUtils.isSingleKill(card)`（isKillCard && 非 sweep/allTargets/aoeLineShown/targetless）：全体类杀牌（机枪扫杀、魔王军入侵、聚焦喷火器转全体）不再进入护驾，原实现会把全场扫射也当可用【闪】响应的杀。连击杀（`gatlingRepeats`）仍只在整张杀第 1 段弹窗：跳过 / 无有效护驾者分支同样设 `p.card._opheliaGuardDone = true`，剩余段经 `manualDodgeResume` 继续打原目标（发动承伤则打护驾者），不会每段重复弹窗或丢段。
- 2026-11-26 🔵 饰品描述口径补齐：`relics.js` 的 `skillsForNames` / `skillIcon` 按 `skillType === "trigger"` 动态给饰品挂 `🔵` 图标，而 286 轮「19 个 🔵 技能描述统一补前缀」只覆盖了角色/敌人数据源的 `skills[].text`，**饰品数据源的 `effect` 字段被漏掉**。全库恰好 2 个 🔵 饰品（290 当时口径；螺旋桨 290 后续已改锁定技，现只剩【霹雳之锤】1 个）：【霹雳之锤】（`src/original/data-relics.js`）与【螺旋桨】（`src/original/data-ruins-content.js`）。两者 `effect` 现已补「非锁定技，」前缀，经 `RelicSystem.statText` / `ui-common-relics.js` 图鉴详情 / `skillsForNames().text` 三处展示路径同步生效。同步更新 `docs/05`、`docs/12`、`docs/废墟沙城怪物设计最新版本.txt`、`ruins-relic-propeller.js` 与 `test-helicopter-skills-live.js` 注释。`check-blue-skill-nonlocked-and-skip.js` 新增饰品数据源专项（A4/A5）与 `REVERT=relic` 反向组，防止以后再次漏补。`activeCard` 饰品图标为 ⚔️、其余为 ⭐，均不在本次口径内。
- 2026-11-26 `battle-damage-resolution.js` 预防性安全拆分（289 改护驾后达 187 行，距 189 行硬约束仅 2 行余量）：把 `resolveDamage` 内「统一伤害数值修正链」（`effectiveActor` / 时停判据 / 智能大脑 / 各路 `modifyOutgoingDamage` / `modifyIncomingDamage` / `immuneIncoming` / `Math.max(1, Math.round(amount))` / `sourceLabel` 写回）原样搬进新子模块 `src/original/battle-damage-resolution-modifiers.js`，挂载 `window.BattleDamageResolutionModifiers({ deps }).compute(...)`，返回 `{ amount, source, effectiveActor, tsBlocked, tsInStopped }`（后三项供主文件后续「不可响应」判定使用）。主文件 187 → **145 行**，子模块 62 行，导出接口仍 `{ resolveDamage, triggerWhiteLolita }`。装配点显式 `throw`（无 `|| {}` 静默兜底）；`tools/publish-bundles.json`、`tools/check-split-assembly.js`（SPLITS + depFiles）、`tools/split-source-view.js`（SUBS 拼接视图）、`tools/validate-relations.js` 与 4 个按单文件加载的历史 fixture（`relic-effects-defense-tests.js`、`pursue-kill-fixtures.js`、`sakura-risa-advanced-contracts.js`、`test-difficulty-damage-resolution-recheck.js` 的 vm 拼接）同步登记。新增 `tools/check-split-damage-resolution.js` 专项 15/15 + 4 组反向。响应链 / 护驾链留在主文件，行为不变。
- 2026-11-27 全库饰品标签/图标一致性（294~296 轮）：饰品只有三类展示口径，由 `relics.js` 的 `skillsForNames` / `skillIcon` 单一真相源决定——`activeCard` → ⚔️ 主动技（effect 写「出牌阶段…你可以」，不加标签前缀）；`skillType: "trigger"` → 🔵 非锁定技（effect 必须以「非锁定技，」开头且含「你可以」，玩家有发动/跳过入口）；其余 → ⭐ 锁定技（effect 必须以「锁定技，」开头且不含「你可以」，自动生效）。此前 286/651 轮只扫了 `data-relics.js` 与 `data-ruins-content.js` 两个数据源，**漏掉 `data-future-relics.js`**：【血色刺伞】由通用反击面板「发动/跳过」选择发动（`sakura-risa-combat-skills.js` 调 `BattleCounterTriggers.open`），是可选发动的非锁定技，却一直显示 ⭐ 且 effect 没有「非锁定技，」前缀。现补齐前缀并加 `skillType: "trigger"`（🔵）。另外 `data-ruins-content.js` 的【推进器】【智能大脑】【粉色魅魔装】【冰心双刺剑】【导弹发射器】【物资货物】共 6 件是自动生效、无「你可以」、无跳过入口的被动饰品，图标 ⭐ 本就正确，但 effect 缺「锁定技，」前缀，现按与 `data-relics.js` 16 件锁定技相同口径补齐。主动技 6 件（鬼王扑克 / 魅魔钢叉 / 刺客胶衣 / 武器库 / 1124号长舌头 / 军令状）不加前缀，按口径排除。`docs/05`、`docs/12`、`docs/废墟沙城怪物设计最新版本.txt` 同步，其中【螺旋桨】290 改锁定技后遗留的「类型：trigger」一并订正为「类型：锁定（⭐）」。新增静态护栏 `tools/check-relic-skill-tags.js`：vm 真实加载 3 个数据源、逐件校验 40 件饰品的图标/前缀/语义，5 组反向（prefix/icon/optional/locked/missing）全 `PRECISE_OK`；**以后往任一数据源新增饰品，漏写前缀、漏配 `skillType` 或图标与语义不符会立刻打红**，不再依赖人工记忆逐个数据源。
- 2026-11-26 【螺旋桨】由非锁定技改为锁定技（290 后续）：`data-ruins-content.js` 去掉 `skillType: "trigger"`、`effect` 改为「锁定技，出牌阶段，当你摸牌时，你随机对敌方一名角色视为使用一张虚拟【杀（普攻）】。」——`RelicSystem` 随之给出 ⭐ 图标 / 「锁定」标签 / 「装备后生效」提示，全库只剩【霹雳之锤】一个 🔵 饰品。`ruins-relic-propeller.js` 的 `openPropeller` 不再调用 `BattleCounterTriggers.open`，玩家侧与敌方侧统一走 `triggerPropeller` 自动结算；原「时停 → open 返回 false → fallthrough 反而自动发动」的不一致被消除，并补上 `MieryulaTimeStop.isSkillDisabled(unit)` 判定（与 damage-triggers / turn-start / end-phase 各锁定技中枢同口径）。「同一伤害链内只触发一次」的 `_propellerHitKey` 去重保留（语义由「只弹一次面板」改为「只触发一次」），防止半魅魔血逐段交牌 / 电钻火花追加段把一次摸牌放大成连锁虚拟杀。`battle-counter-triggers.js` 的 `螺旋桨` 执行器保留，仅用于消化 290 前旧存档残留的触发面板。`docs/05`、`docs/12`、`docs/废墟沙城怪物设计最新版本.txt` 与直升机实机回归同步。
- 2026-11-26 【为我护驾】连击/时停两处 BUG 修复（291/292 深查）：`guest-ophelia-guard.js` 原本只在「承伤」与「跳过」两条出口设 `card._opheliaGuardDone = true`；「护驾者出闪抵消」与「邦迪 `cancelKillCard` 使杀失效」两条出口漏设，导致 `resolveOpheliaGuard` 写出的 `manualDodgeResume` 副本不带标记，连击剩余段会重新触发护驾弹窗（表现为重复弹窗 / 丢段）。现 4 条出口统一打标记。另补 `MieryulaTimeStop.isSkillDisabled(target)` 拦截：护驾是非锁定技，技能归属方被时停时不得发动（与通用触发面板、回合开始/结束、增减伤各中枢同口径）；此前不拦截会让被时停者仍可指定队友替出【闪】，绕过「不可响应 + 技能失效」。`check-ophelia-guard-deep.js` 13/13（含 3 组反向）、实机 `test-ophelia-guard-combo-deep-live.js` 7/7（护驾只弹 1 次、第 2 段正常结算、时停 0 次弹窗）硬证。
- 2026-11-26 拆分副作用严格复查：`check-split-damage-side-effects.js` 16/16 + 4 组反向，逐条锁住修正链 16 个钩子的顺序与调用次数（20 个钩子 vm 实测各一次）、`skipDamageModify` 短路、免疫在 `Math.max(1,...)` 之前、时停 incoming 抑制、`sourceLabel` 透传、无 `state.battle` 写入、全局名唯一、无跨包依赖、装配点不被重复实例化；`test-split-damage-chain-live.js` 实机 12/12 覆盖实体杀/战术牌/skipDamageModify/群体杀/时停 5 种来源，钩子不重不漏、数值一致、无状态残留、无 JS 错误。结论：拆分后无 BUG、无副作用。
- 【眩晕】与【封魔】均具有虚无属性并在持有者的判定阶段逐张判定。【眩晕】判定为黑色时跳过本回合出牌阶段；【封魔】判定为红色时跳过摸牌阶段，并禁止该角色在本回合通过卡牌、技能或其他效果摸牌，包括【战争号角】等从牌堆定向获得牌的效果。封魔期间任何摸牌入口都不得改变牌堆、手牌或摸牌动画队列；相关战报必须按实际摸牌数记录，明确显示封魔阻断，群体摸牌需分别反映正常与被封魔角色。封魔锁覆盖完整结束阶段，在本回合全部结束阶段效果和交互完成后解除；不得继续阻止该角色在其他角色后续回合中获得摸牌。两者在持有者回合结束时进入消耗牌堆。
- 2026-11-27 新增「角色牌存储牌」通用机制模块 `battle-character-card-storage.js`（参考三国杀界徐盛【破军】与「置于角色牌上/旁」规则）：官网界徐盛【破军】为「当你使用【杀】指定一个目标后，你可以将其至多X张牌扣置于该角色的角色牌旁（X为其体力值）；若如此做，当前回合结束后，该角色获得这些牌」，OL 版表述为「移出游戏直到回合结束」；规则术语明确「(扣)置于角色牌上/旁的牌都是移出游戏的牌」，不为任何角色所拥有、不计手牌上限、不能使用/打出/弃置，角色牌上的牌默认正面朝上；官方 FAQ 补充「被击倒时扣置牌直接置入弃牌堆」「装备牌返还进手牌而非装备区」「一次性扣置」。【魔刀阿波罗】原先扣出的牌挂在角色私有字段 `nanaliSealed`（语义上是暂存手牌），现统一改为 `unit.storedCards = [{ card, source, ownerUid, release, storedTurn }]`，由模块提供 `store / cardsOf / count / release / endTurn / discardForDead / clear`：存储牌不计手牌、头像显示「存×N」徽章并悬停列牌名；`sealCards` 动画落点改为目标角色牌、`gainCards` 返还起点同为角色牌（`fromZone:"characterCard"`）；任意角色回合结束返还 `release:"anyTurnEnd"` 条目（保留魔刀既有平衡，与界徐盛「当前回合结束时获得」近似），`release:"currentTurnEnd" / "manual"` 两种口径预留给以后新技能；阵亡由 `battle-combat-defeat.js` 调 `discardForDead` 直接入弃牌堆，有复活判定的角色不提前清理；旧存档 `nanaliSealed` 由 `ensure` 自动迁移。**以后任何「把牌放到角色牌上」的新技能必须走此模块**，不得再自建私有暂存字段。数据源技能描述、`docs/开发日记.md`、公告、装配顺序（bundle/runtime-globals/harness/fixtures）、`test-nanali-skills.js` 与预览 spec 同步。
- 2026-11-27 阿波罗实际效果复查与一次性放牌动画（299 轮）：**查出并修复 2 个真实 BUG**。① 敌方单位 `handSpot(uid,"enemy")` 退化成 `unitArt(uid)`，298 轮把扣置落点改为角色牌后，起点与终点变成同一个 DOM 节点，牌「原地闪」；且 `flyFrontCards` 即使 `stagger:0` 也会为每张牌各建一个 DOM 并行飞，十几张扣置牌观感是一堆牌散开而非「一次性放到角色牌上」。现新增 `BattleEffectCardMotion.placeStoredCards`：`sealCards` 事件带 `toCharacterCard + placeOnce` 时走此分支，整批只建 1 个飞牌 DOM（叠层最多 3 层 + `×N` 角标）、1 段 Web Animation、1 次 `cardLand` 落位音效；起点终点重合（距离 <24px）时把起点抬到角色牌上方（夹回视口内），保证可见位移。② 时停（`MieryulaTimeStop.isSkillDisabled`）会令 `battle-end-phase.js` 执行 `steps.length = 0`，而 298 轮把存储牌返还挂在 `ElranaAceNanaliSkills.endTurn`（steps 里的一条）→ 时停回合结束时返还被吞，存储牌滞留到下个非时停回合甚至战斗结束。返还属于「牌临时移出游戏后的规则清算」，不是技能发动，现从 steps 里移除该条，改在 `while` 全部结束步骤成功跑完之后、`cleanupTurn` 之前**无条件**调用 `BattleCharacterCardStorage.endTurn(state)`（挂起返回 false 时不会走到这里，语义正确）；`ElranaAceNanaliSkills.endTurn` / `NanaliSealed.returnSealed` 转发层保留，供预览 spec 与既有调用方使用。实机深查另核对：扣置牌不在手牌/弃牌/消耗区（真移出游戏）、存档 JSON 深拷贝保留 `storedCards` 且 `ensure` 可读、连击多次扣置一次全部返还、阵亡整批入弃牌堆（手牌已空也清）、`pendingRevival` 不误清、返还按「获得这些牌」整批进手牌（弃牌阶段已过允许暂超上限，与三国杀破军同口径）、旧存档 `nanaliSealed` 迁移。护栏 `check-character-card-storage.js` 21/21 + 8 组反向（新增 `timestop` / `once`），实机 `test-character-card-storage-live.js` 13/13（A3b spy 验证 1 个 DOM / 1 次落位 / 可见位移）、`test-apollo-storage-deep-live.js` 11/11，均登记 QA 目录。
- 2026-11-27 阿波罗不同扣牌数 × 目标手牌数显示复查（301 轮）：**查出并修复 1 个真实 BUG**。既有口径是「Response events apply relative hand-count deltas」（`BattleCards.queueResponse` 给事件写 `visualHandDelta`，`battle-effect-handlers.response` 用 `Math.max(0, current + evt.visualHandDelta)` 推进），但 `battle-effect-card-transfers-exit.js` 的 `sealCards` 一直用 `unit.visualHandCount = event.visualHandCount`（扣置瞬间的绝对快照）覆盖。当动画队列里两条 `sealCards` 之间夹着目标获得牌 / 摸牌 / 返还事件时，后播的扣置会把前面已 `syncIncomingHand +=` 的张数抹掉：真实浏览器 MutationObserver 实测「连击 2/1/2 张 + 中途获得 1 张」显示序列 `6→4→3→1→2`（第 4 帧应为 4→3→4→2 中的 2，旧值 1 错），另一个顺序 `6→4→2→3`（旧值 2 错）。修复：`nanali-skills.js` 的扣置事件补 `visualHandDelta: -cards.length`，`sealCards` 改成与响应事件完全相同的 `current = unit.visualHandCount ?? event.visualHandBefore ?? …` + `Math.max(0, current + event.visualHandDelta)`；旧事件无 delta 时仍退回绝对快照保持兼容。修复后实测序列 `6→4→3→2` 与 `6→4→5→3`，末帧直接等于真实可见手牌数，不再需要靠 `clearVisuals` 跳回。**不同扣牌数核对全部正常**：扣 0（不产事件）、扣 1/2/3 张、扣牌数 > 目标手牌数（按实际可取张数扣、事件 count 与 cards 一致）、目标空手、扣 1 张扣空、目标手牌 5 张扣 3 张、连击不同扣牌数 2/1/2 张逐次 `5→3→2→0`、真实 `BattleSystem.useCard` 完整链路 5 组、返还后回到原手牌数、头像「存×N」徽章与实际扣牌数一致。相对增量按**事件幂等消耗**：`sealCards` 播放后写 `event._handDeltaApplied`，同一事件因动画恢复 / 预览夹具（实测 `preview-battle-effects` 的后台 drain 会先消费队首事件）重播时不再重复扣减；不带 `visualHandDelta` 的旧事件仍走绝对快照，天然兼容。此前绝对快照版本对该竞态无感，改成相对增量后若不幂等会让既有预览 spec 的 `3→2→1→0` 变成 `3→1→0→0`。新增 `tools/test-apollo-handcount-matrix-live.js`（26/25→26/26，含混合队列 BUG 回归与重播幂等），`tools/check-character-card-storage.js` 扩到 24/24 + 11 组反向（新增 `handDelta` / `absCover` / `idempotent` 三组精准打红），均登记 QA 目录。
- 所有`elite`与`boss`敌人在战斗初始化时自动获得可见专属非锁定技【霸王色抗性】，未来新增的精英与BOSS同样由类型统一注入。该技能在准备阶段自动触发；若自身持有任意状态牌且另有至少2张可见手牌，必须先弃置其中2张其他手牌，再消耗并移除1张状态牌，随后继续后续准备流程；其他手牌不足2张时不得移除状态牌，该状态牌照常进入判定阶段。
- 【机枪扫杀】固定属于全体杀牌。描述为一般“【杀】”的效果同时覆盖单体杀与全体杀；只有明确写“单体【杀】”的效果才排除全体杀。
- 贝丝妲魔偶的`锁魂镰刀`仅在她使用实体单体【杀】造成生命值伤害后触发；实体与转换单体杀可触发，虚拟单体杀、全体杀与无目标杀不能触发。
- 全体杀必须按每名实际目标分别触发“成为【杀】的目标”与“使用【杀】指定目标”类效果，不得对结算用的使用者自身占位目标触发。铁甲红怒对全体杀逐目标分别判定：铁甲黑色判定的防伤与无需出闪只绑定对应牛头怪目标，红怒红色判定产生的不可出闪效果只绑定对应目标，任一目标的判定结果不得泄漏到其他目标。
- 杀牌技能判定固定使用独立的“牌型×范围×来源”规则矩阵：一般`【杀】`覆盖单体、全体、实体、虚拟和转换杀；`单体【杀】`只限制目标范围，仍覆盖实体、虚拟和转换单体杀；`全体【杀】`只限制目标范围，仍覆盖实体、虚拟和转换全体杀。只有文案明确写出`实体`或`非虚拟`时才限制牌的来源。
- `sweep`、`allTargets`或`aoeLineShown`表示全体范围；单独带有`targetless`且没有全体标记的杀牌不属于单体杀。技能的实际效果若只能处理一个目标，文案和运行时必须明确使用`单体【杀】`；未写`单体`的通用杀牌效果必须同时覆盖单体杀与全体杀。
- 诺诺卡的`新月之歌` must let the player select the exact X visible hand cards to give. A teammate cannot be selected until exactly X valid cards are chosen; cancelling the transfer remains allowed.
- 诺诺卡的每回合摸牌数固定为基础`2`加角色加成`2`，初始摸牌数固定为基础`4`加角色加成`1`。
- 艾伦格的`计算下注` resets intent to the current intent maximum, including temporary maximum bonuses. `战斗演练` only triggers after an entity card is used; virtual kills, skill-generated cards and skill payloads must not open the share picker. It moves the resolved original card if another effect returned it to hand before the transfer choice; it must never duplicate that card.
- 艾斯的`急逃` is limited once per global character turn, not once per 艾斯 turn. It may trigger again when the next unit's turn begins.
- `索敌雷达` doubles every damage instance of a matching-suit multi-hit Slash while logging the lock trigger once for that card.
- 机甲牛头怪攻击力固定为4；`铁甲红怒`的防守判定为黑色时不再获得护甲，而是防止该【杀】对机甲牛头怪造成的全部伤害，且机甲牛头怪无需为这次已被防止的伤害使用【闪】；其进攻判定仍以红色为成功，成功时目标不能打出【闪】抵消该【杀】。
- 机械哥布林与骷髅巡逻机攻击力固定为3；机器魅魔攻击力固定为3、魔力固定为4；机甲牛头怪攻击力固定为4。机械工厂保持新手副本的低速度和低输出定位，但恢复技能感知耐久并随更高角色速度成长上调先手值；再生、伤害翻倍、连斩、防御系统等技能按实际效果分配个体面板，不设置多段、连锁、群攻或高难首回合爆发上限。
- 机器魅魔的`爱之鞭挞`在准备阶段从存活敌方角色中随机指定一名目标；玩家可见技能描述只写规则，不披露内部AI选目标逻辑。
- `魔弹特攻`要求我方目标展示手牌时属于强制选择流程；关闭按钮、右键背景和空选择均不得取消提示或跳过后续结算。
- 所有`拼花`统一为双方各亮出自己摸牌堆顶1张牌比较标准花色，亮出的牌分别置入各自弃牌堆；不得再从手牌选择、弃置或消耗拼花牌。摸牌堆为空时先按既有规则随机洗回弃牌堆，再亮出牌堆顶牌；不得按弃牌堆原顺序直接移回而产生固定结果。
- `爱之鞭挞`等拼花结果弹窗必须显示在技能标题之上，且战斗锁定时不得被压暗。
- 战斗单位节点本身不使用浏览器原生`title`属性；战场立绘与行动区立绘使用和测试战斗角色立绘一致的原生技能说明浮字，内容读取角色技能摘要，不渲染额外自绘悬停面板。角色详情继续通过点击面板查看。
- 角色与怪物按实战功能统一分为`输出`、`控制`、`辅助/续航`、`防御/嘲讽`、`成长/资源`五类，每个单位只保留一项主定位。安洁莉卡当前主定位为`输出`。战场姓名不显示定位；点击战斗头像打开角色详情后，在详情名字右侧显示完整主定位，技能按钮的原生悬停浮字同步显示该定位。旧战斗存档即使保存了多项定位，也优先按角色或怪物规范ID回查当前单一主定位；未知单位最多显示其首项定位。
- 顶栏莉莉丝元显示名为`据点余额`；副本探索期间仍显示当前可消费的据点数值，并在旁边同步显示本次探索的`待结算 +N`金币与精华宝珠。副本顶部累计收入显示名为`本次探索待结算`，通关或撤退执行入账后才并入据点余额。
- 副本节点结算成功后必须校验真实奖励载荷，并可从当前副本奖励收据账本或待结算资源增量恢复兼容返回；不得在奖励字段缺失或异常时静默显示莉莉丝元0、精华宝珠0。无法确认真实奖励时暂停节点完成并显示可重试错误。
- 角色最大生命值只按各自成长配置自动提升，不再存在生命值加点或通用固定换算。
- Generic single-target Slash effects that accept virtual Slashes include 洛基`智障力大`, 卡洛斯`疯狂刺刀`, 芙萝娅`神速飞剑`, 狂鲨海盗团船员`穿透锚枪`, 狂鲨海盗团掠夺者`冲锋掠夺`, 莫迪奥`粉碎破坏者`, and 莫娜`圣剑无双`/`圣天破军剑`.
- Skills explicitly written as entity or non-virtual, including 曼妮`刺刀AK47`/`巴特雷`/`反坦克炮`/`聚焦喷火器`/`次元转移`, 莫娜`剑盾反攻`, and other `实体单体【杀】` effects, continue to reject virtual Slashes. 巴特雷不再给虚拟杀挂 `mannyDouble` 翻倍与不可响应，反坦克炮不再给虚拟杀挂 `ignoreBlock` 与刺弹标记，聚焦喷火器不再把虚拟杀转成全体火杀（不挂 `_tempSweep`/火属性/两段不可响应），三者也不再播放对应武器攻击特效或群体目标线。
### 战斗技能特效定位

- 战斗技能特效需要锚定角色行动区时，统一使用`src/original/battle-effect-anchors.js`，不得在具体技能里重复手写行动区选择器和坐标计算。
- 自身强化、蓄力、变身、核心充能等以行动角色本人为主体的特效使用`action-first`：优先定位右下角色行动区的当前立绘，行动区不存在、角色并非当前行动者或尺寸无效时回退到战场单位立绘。
- 目标受击、治疗、束缚、裂痕与状态附着仍定位目标的战场单位立绘；从行动者发射到目标的飞行、光束和拖尾可使用行动区起点与战场目标终点。
- 特效节点应挂到`document.body`并使用锚点测得的视口坐标，避免被行动区`overflow: hidden`裁切。持续特效在重绘、全屏切换或视口尺寸变化后必须重新同步定位。
- 专属皮肤以行动者本人为主体的瞬时技能特效在行动区显示时，必须同时复制到该角色的战场头像；目标受击层和行动者到目标的连线仍保持各自单一锚点。
- `battlefield`、`action`、`action-first`和`battlefield-first`是固定定位模式；新增技能优先复用这些模式，不为单个技能建立另一套位置规则。
- 专属皮肤的立绘 class、技能特效控制器和胜利演出统一以当前实际装备皮肤为准；战斗单位上缓存的`skinDynamicEffect`只作缺少装备状态时的兼容回退。战斗内切换到默认皮肤必须立即停用专属效果，重新切回专属皮肤后入场与常驻效果可以重新同步，不能因旧的已播放标记永久失效。
- 只有装备（或测试战斗试用）专属皮肤时才有皮肤专属技能特效；切回默认皮肤后所有专属特效立即失效，这是固定的产品设定。所有皮肤特效控制器的每个公开入口都必须有`active()`守卫，包括异步结算回调（如芙萝娅袭影击败回场）。战斗内切换皮肤成功后必须立即取消所有皮肤控制器挂载中的特效（`app-battle-skin-actions.js`聚合调用各控制器的`cancel`），新皮肤的入场特效由重绘同步重新触发。
- 专属皮肤立绘 class 上的绝对定位装饰必须以立绘容器自身为定位上下文；战场、行动区和胜利结算中的装饰均不得越出角色画面覆盖技能、按钮或结算数据。
- 测试战斗存档配置只保留当前正式角色、有效怪物索引、正式卡牌、正式饰品、匹配角色的有效皮肤和当前角色名下的测试装备；删除内容后加载旧存档必须清理对应测试项并请求回写。

### 温蒂皮肤：慈爱教师

- 皮肤 ID：`wendy_benevolent_teacher`；品质固定为史诗，兑换价格固定为10精华宝珠，仅属于温蒂；`wendy_default`保留原立绘并允许随时切回。默认立绘使用正式压缩素材`publish/assets/images/wendy-portrait.f262b034.f262b034.webp`；慈爱教师素材固定为`publish/assets/generated/wendy-benevolent-teacher-desert-school.bcfc0372.webp`，专属动态特效标识固定为`wendy-teacher`。
- 等级特殊立绘 ID：`wendy_level_10_special`；品质固定为特殊，价格为0，`unlockLevel`固定为10，使用正式压缩素材`publish/assets/generated/wendy-level-10-special.8b3d47ab.webp`。达到Lv.10后自动加入已拥有皮肤并允许装备、放大查看和作为正式战斗立绘；测试战斗不得无视等级和拥有状态试用，未解锁时显示等级锁定占位。
- 形象固定为与默认立绘一致的成年恶魔教师：深翠绿色长发向发梢渐变为鲜明黄绿色，金黄色眼眸佩戴金丝圆框眼镜；保留黑色金尖弯角、尖耳、收束在身后的黑色金棕翼膜蝠翼与黑色心形尾刺。服装固定为深翠绿色金边教师西装、扣合的米白衬衫、同色及膝裙、深色丝袜与黑色低跟鞋，胸前佩戴金色学院徽章。
- 左臂固定托举深棕皮革魔法教案，书脊嵌有发光魔力书签；右手引导金色战术字符和抽象魔法图。背景固定为沙漠边缘学校庭院，包含砂岩教学楼、遮阳连廊、教学黑板和远处沙丘。不得改成棕发、紫瞳、红角红尾、学生制服、少女体型、无角无尾、无教案、展开攻击姿态蝠翼、哥特城堡或普通现代教室。
- 出场演出显示漂浮黑板展开、粉笔公式自动写入并裂开，温蒂从金光中现身，魔力书签飞出后归入教案；待机显示推眼镜、翻阅批改、金色字符与黑板弱点笔记更新。常驻光环与书签保持静态装饰，待机动作由控制器周期性播放的有界批改特效承担，不对立绘、光环或阴影装饰执行无限逐帧动画。
- `飘浮掩体`按温蒂魔力值表现为被金色字符包裹的灰白石板，并在所有友方立绘前形成带真实护甲增量数字的屏障；卡迪西斯在队伍中时获得 2 倍护甲并显示更大的加固石板视觉，其余友方获得等同魔力值的护甲。
- `读书的智慧`显示教案自动翻页、战术魔法阵与金色字符凝成新牌，并在眼镜位置闪过书页反光。
- `解答迷惑`显示高举教案、巨大金色魔法阵与环形战术牌虚影；将临时牌交给其他角色时显示学识符文丝带，交给卡迪西斯或芙萝娅时丝带表现增强。
- 胜利结算显示温蒂合上教案、黑板浮现“下课”、书签归位，并在教案总结区显示本次实际伤害、由该技能累计授予的护甲和由`读书的智慧`累计摸到的牌数。与其他专属皮肤同队时，仍只展示实际贡献排名最高者的一套专属胜利画面和音效。

### 安洁莉卡皮肤：帝血弑天

- 皮肤 ID：`angelica_berserker`；品质固定为史诗，兑换价格固定为10精华宝珠，仅属于安洁莉卡；`angelica_default`保留原立绘并允许随时切回。帝血弑天继续使用`publish/assets/generated/angelica-berserker.371936f3.webp`，专属动态特效标识固定为`angelica-berserker`。
- 形象固定为暗红血意支配的成年狂战女性：暗红长发遮住半张脸，露出的竖瞳带有灼红能量，脸颊裂痕与脖颈锁骨沿线流动红色光流，半透明鳞片状血甲游动覆盖身体，右手凝成巨剑，左手保留三根红色尖刺，颈后到尾椎悬浮脊椎残影。不得改成明亮圣骑士、金发蓝瞳、普通火焰战士或无暗红能量识别点的形象。
- 专属特效控制器为`src/original/angelica-berserker-skin-fx.js`，注册在 battle-presentation bundle；样式注册于`src/original/runtime-battle-styles.js`的`angelica-berserker`映射，指向`publish/angelica-berserker-skin.css`。
- 出场演出由战斗开始事件单次排队：中央先显出搏动的暗红巨剑轮廓，随后血意环、红雾粒子与安洁莉卡立绘一同升起，剑光在角色前方凝成。
- `力量爆发`（每张实体【杀】结算完成后叠加+50%伤害，回合结束清空）显示血甲收紧、巨剑膨胀与粗壮暗红剑柱；`狂战意志`受击或造成伤害时获得血色印记（受击更强），消耗1枚狂战标记代替1点淫气消耗时显示印记炸裂、血雾回流与能量脉冲，并化为本回合攻击血色拖尾（`angelica-berserker-rage-trail`连线，由`battle-damage-utils.js`在攻击时触发）；`狂战意志`主动发动时按设计稿分阶段显示血甲收束、标记逐枚炸裂、插地冲击波与地面龟裂、猩红巨人虚影凝聚并渗透治愈、血雨洒落，每弃置1枚标记触发一次自脚下上浮的暗红脉冲光环，多枚时连续触发且颜色逐圈加深，最终在胸口汇聚成猩红核心后沉入体内。
- 胜利结算显示帝血弑天专属立绘区、CSS 巨剑、血色碎片粒子与台词"帝血未冷，下一场继续。"；与其他专属皮肤同队时，仍只展示实际贡献排名最高者的一套专属胜利画面和音效。
- 测试战斗可试用该皮肤（与其他史诗皮肤规则一致）；`tools/test-angelica-berserker-skin.js`注册于 presentation 组。

### 罗卡尔皮肤：恋母勇者

- 皮肤 ID：`lokar_motherbound`；正式素材固定为`publish/assets/generated/lokar-motherbound-refined-bg.235e8f11.webp`，专属动态特效标识固定为`lokar-motherbound`。
- 罗卡尔等级特殊立绘 ID 固定为`lokar_level_10_special`，使用正式压缩素材`publish/assets/generated/lokar-level-10-special.2be685ee.webp`；品质为特殊、价格为0、`unlockLevel`为10，并按统一等级特殊立绘机制解锁和装备。
- 形象固定为成年男性恶魔战士：凌乱银白短发、红色眼睛、黑红弯角、宽大的黑红破损蝠翼；穿黑色皮革战斗长衣、束带长裤、手套和长靴，胸前佩戴红色晶石。
- 武器固定为黑红魔纹双手大剑，剑身与护手带红色能量纹路；背景固定为红光照明的黑暗哥特工业要塞。不得改成少年体型、无角无翼、浅色圣骑士、现代便装或无剑形象。
- 专属技能特效保持现有规则：战斗之勇使用深红气焰、摸牌飞行和恢复淫气时的金色粒子红眼反馈；热血契约显示燃烧手牌、贝丝妲轮廓持剑虚影和本回合攻击红色拖尾；狂风绝息斩显示杀牌剑刃风暴、冲击波、暗紫命中、落地裂痕与击倒后的残留紫色电弧。

### 贝丝妲魔偶皮肤：机铠魔偶

- 皮肤 ID：`besta_doll_energy_queen`；正式立绘固定为`publish/assets/generated/besta-doll-fullbody-heels-bg.56c37ce5.webp`，大破立绘固定为`publish/assets/generated/besta-doll-critical-damage.99e0ac86.webp`，专属动态特效标识固定为`besta-mecha`。
- 贝丝妲魔偶等级特殊立绘 ID 固定为`besta_doll_level_10_special`，使用正式压缩素材`publish/assets/generated/besta-doll-level-10-special.7d69a6be.webp`；品质为特殊、价格为0、`unlockLevel`为10，并按统一等级特殊立绘机制解锁和装备。
- 形象必须保持小型女性机械魔偶身份：银白齐颈短发、红色眼睛、黑红小角、机械耳部组件；全身为黑亮金属机体与红色能量节点，胸口具有醒目的红色心形核心。
- 背部固定为黑红机械蝠翼，腰后保留分节机械尾巴；武器固定为高于角色的大型黑红机械镰刀，脚部固定为黑红机械高跟长靴，背景固定为红光机械工厂。不得改成人类肉身、普通女仆装、无翼无尾、平底鞋或小型手持武器。
- 仅装备该皮肤时，发动`榨取精华`后，在本回合物理攻击牌转为魔法攻击的持续状态内，战场与行动区立绘统一切换为大破立绘；该状态于回合结束清除后恢复正常立绘。大破立绘不再由生命值阈值触发，也不播放6秒或其他全屏大图演出；既有榨取精华能量触须、核心充能、武器光晕和持续状态特效全部保留。
- 专属技能特效保持现有规则：追魂之刃显示核心闪光、虚拟杀与锁链束缚；锁魂镰刀显示玫红魔力镰刀、环形横扫和目标裂痕；榨取精华显示能量触须、核心充能和武器光晕，并对非罗卡尔男性使用更深紫红和更强束缚表现。

### 诺诺卡皮肤：偶像明日星

- 皮肤 ID：`nonoka_idol_rising_star`；品质固定为史诗，兑换价格固定为10精华宝珠，仅属于诺诺卡；`nonoka_default`保留原立绘并允许随时切回。
- 正式压缩素材固定为`publish/assets/generated/nonoka-idol-rising-star-star-eyes.97cc2566.webp`，专属动态特效标识固定为`nonoka-idol`。
- 立绘必须以诺诺卡原立绘为身份基准，保留金色长发、带明亮白色五角星瞳光的蓝眼、粉色恶魔角翼与尾巴、粉色耳机，以及带白色星纹和连接线的粉色电吉他；偶像服使用星蓝与洋红舞台配色，背景固定为暗黑幻想演出舞台。不得改成白发、双马尾、麦克风支架或无吉他的形象。
- 装备该皮肤进入战斗时播放聚光灯旋转登场与星蓝光波；战斗待机保留静态星光与手环三色识别层，动态反馈集中在登场、技能和胜利演出，不持续重绘立绘或光环。
- `新月之歌`首次记录花色时播放对应颜色音符：红桃粉红、方块金色、黑桃深蓝、梅花绿色；音符在复杂立绘上必须保留深色衬底、描边或等效对比处理，不能与背景混为一体。
- `模仿之音`发动时显示目标角色虚影融入诺诺卡，并短暂显示目标色调的眼部闪光。
- `偶像之吻`发动时从诺诺卡向目标飞出粉红爱心，命中后爆成星芒并播放清脆亲吻音。
- 胜利结算时显示诺诺卡舞台聚光、飞吻与多色烟花专属演出；这些效果只在该皮肤实际装备时触发。

### 曼妮皮肤：枪之魅魔

- 皮肤 ID：`manny_gun_succubus`；品质固定为史诗，兑换价格固定为12精华宝珠，仅属于曼妮；`manny_default`保留原立绘并允许随时切回。正式压缩素材固定为`publish/assets/generated/manny-gun-succubus-weapon-skeleton.3696a917.webp`，专属动态特效标识固定为`manny-gun`。
- 曼妮等级特殊立绘 ID 固定为`manny_level_10_special`，素材固定为`publish/assets/generated/manny-level-10-special.a8c2eeed.webp`。达到`Lv.10`后按统一等级特殊立绘机制自动解锁；其与“枪之魅魔”的购买、装备和专属特效互相独立。
- 形象固定为成年枪械魅魔，整体保持左右不对称：黑色短发与黑红恶魔角，左眼为蓝色，右眼被红色瞄准镜替代；左半身保留黑色紧身战斗服、完整蝠翼和心形尾刺，左臂缠绕从手腕延伸至肩膀的弹链。
- 右半边身体必须由手枪、步枪、霰弹枪、重型枪管与机匣层叠为庞大枪械骨架，从右腿、躯干和右臂延伸至右脸，并在肩背汇聚为枪管组成的残破机械羽翼；弹链与弹壳链像机械肋骨和触须般垂落。头顶不再设置漂浮枪械光环，腰部不再设置圆形弹药仓或固定传送门装置；移动伴随硝烟拖尾、弹壳和机械装填表现。
- 不得改成对称机械装甲、双眼正常、双侧机械翼、无弹链、无心形尾刺、无瞄准镜眼、漂浮枪械光环、腰部圆形弹药装置或普通持枪人类。枪械不得使用现实品牌标识。
- 战斗待机装饰不得在立绘外额外绘制常驻扇形红色枪管条纹；立绘未加载时，皮肤容器只可保留不暴露武器轮廓的烟雾或光晕，不得出现伪造的红条武器层。
- 出场演出固定为右半身枪械骨架在硝烟中逐节展开并交织开火，随后回收至身体右侧，并将弹壳捏碎为黑色粒子；战斗待机保留静态枪械骨架与硝烟识别层，机械伸缩、弹匣回装和瞄准反馈只在有界技能演出中出现。
- `次元转移`使用枪管围成的成对临时传送门转移【杀】，关闭时枪管统一退膛并洒落弹壳；`次元军火库`扩张右半身枪械骨架并展示枪械虚影，随后按刺刀AK47、巴特雷、反坦克炮、聚焦喷火器切换为突击步枪、巨型狙击枪、重炮或橙红喷火器主题，四种形态必须具有可直接辨认且彼此不同的武器轮廓，不能只用同一枪管扇形换色。
- `刺刀AK47`显示红色曳光弹、额外攻击的密集弹幕和受伤后由右肩枪械阵列自动转向的反击枪火；`巴特雷`显示瞄准镜红色判定激光、全枪锁定、巨型狙击枪虚影、慢动作弹头和暗红冲击云。
- `反坦克炮`显示重型穿甲炮弹；施加刺弹时目标显示红色闪烁标记，爆炸时必须从被标记者体内向其同阵营角色放射红色光束。`聚焦喷火器`将右臂枪械切为喷火模式，火焰覆盖全部敌方目标，并显示灼烧纹理、二次伤害爆燃与短暂地面余火。
- 胜利演出固定为右半身枪械骨架朝天齐射并产生连续后坐，脚边堆积弹壳，随后所有外伸枪管逐节收回身体右侧。所有专属演出只在该皮肤实际装备时触发。
- 同一队伍同时装备“偶像明日星”和“枪之魅魔”时，胜利结算只展示实际贡献排名更高者的专属画面并播放对应音效，避免两套演出与音效重叠。

### 贝尔蒂丝皮肤：傲慢女王

- 皮肤 ID：`bertis_arrogant_queen`；品质固定为史诗，兑换价格固定为10精华宝珠，仅属于贝尔蒂丝；`bertis_default`保留原立绘并允许随时切回。正式素材固定为`publish/assets/generated/bertis-arrogant-queen-mist-gothic.cd523966.webp`，大破立绘固定为`publish/assets/generated/bertis-arrogant-queen-critical-damage.e0a10370.webp`，专属动态特效标识固定为`bertis-queen`。
- 形象必须保留银白色双马尾、红色眼睛与恶魔角、黑色蝠翼和心形尾刺；表情固定为眯眼、抬起下巴、露出一颗小虎牙的成年恶魔女王式得意挑衅笑容。服装固定为黑紫蔷薇哥特长裙、深红缎带与荆棘心脏胸针，脚穿带银色脚踝铃铛的黑色厚底玛丽珍鞋，武器固定为黑色荆棘皮鞭。
- 背景固定为黑紫蔷薇环绕的暗色荆棘王座场景。不得改成黑发、无角无翼、无尾、无鞭、普通现代服装或纯色无场景立绘。
- 仅装备该皮肤时，`傲慢雌小鬼`增益失效后，战场与行动区立绘统一切换为大破立绘；角色恢复满生命并重新获得该增益时恢复正常立绘。战斗数值状态在伤害或治疗结算时立即更新，但立绘、皇冠光环和专属切换反馈必须跟随该次`visualHp`伤害/治疗动画提交，群体攻击尚未播放到贝尔蒂丝时不得提前换图。大破立绘不再按50%生命值阈值触发，也不播放6秒或其他全屏大图演出。
- 出场演出显示黑紫蕾丝蔷薇环、荆棘座椅碎裂与响鞭；战斗待机以静态蔷薇光环、王冠和立绘轮廓保持身份，受到生命值伤害时显示有界鼓脸怒意反馈。
- `傲慢雌小鬼`满血增益显示歪戴的黑金小王冠与持续暗紫蔷薇光环，受到伤害或增益结束后同步消失。
- `苦肉鞭笞`显示行动区至目标战场立绘的暗紫鞭弧、荆棘束缚和摸牌虚影；对杰洛特或诺诺卡发动时显示交叉X形双鞭痕。
- `快速生长`回合结束获得1枚粮食时显示幼苗成长为金色麦穗；角色死亡获得3枚粮食时显示荆棘蔷薇结出三颗暗红果实；`取粮`显示麦穗与果实化作两张卡牌飞向使用者。
- 胜利结算显示哥特屈膝礼、敲击歪戴皇冠、蔷薇花瓣与收鞭演出。与其他专属皮肤同队时，仍只展示实际贡献排名最高者的一套专属胜利画面和音效。

### 芙萝娅皮肤：音速刺客

- 默认皮肤 ID `flora_default`固定使用上传的方形素材`publish/assets/images/flora-portrait.71c5d516.webp`并允许随时切回。`flora_sonic_assassin`品质固定为史诗，兑换价格固定为10精华宝珠，仅属于芙萝娅；正式素材固定为`publish/assets/generated/flora-sonic-assassin.8543df2c.webp`，胜利素材固定为`publish/assets/generated/flora-sonic-assassin-victory.7ab2b6cd.webp`，专属动态特效标识固定为`flora-sonic`。
- 芙萝娅等级特殊立绘 ID 固定为`flora_level_10_special`，素材固定为`publish/assets/generated/flora-level-10-special.075896ea.webp`。达到`Lv.10`后按统一等级特殊立绘机制自动解锁；其与“音速刺客”的购买、装备和专属特效互相独立。
- 形象必须保留芙萝娅的成年绿色长发魅魔身份、向后弯曲的恶魔角、黑红蝠翼、心形尾刺和双匕首战斗轮廓。音速刺客造型固定为高马尾、荧光翠绿渐变发梢、紫色眼眸、深色半面罩、眼角绿色斜纹油彩与深墨绿色哑光夜行装；肩胛骨处固定延伸两道半透明绿色音波光刃，腕部和小腿护具刻有消音符文，双匕首使用无实体刀身的高频绿色声波刃口。
- 背景固定为月夜下的黑暗哥特工业战场，并以少量绿色残影提示高速移动轨迹。不得改成无角无翼、无尾、短发、无面罩、普通实体匕首、明亮日间环境或不具音波光刃的普通忍者形象。
- 出场演出显示绿色残影凝实、短暂信号干扰式消失重现、落地音波环和反握匕首划出的绿色声波弧；待机以静态低重心、声波刃和音场装饰保持身份，并约每6秒播放一次有界短距离横向瞬移残影。
- `神速之袭`显示原位音波环、冲向目标的绿色残影、目标身后的横斩声波和高频裂痕；击杀目标时追加后空翻回位与绿色卡牌虚影回收。
- `神速之翼`显示环形绿色音波屏障震碎杀牌、碎片向伤害来源反弹，以及芙萝娅的短距离横移残影。
- `神速飞剑`显示芙萝娅高速切入目标身侧、双匕首交叉形成X形绿色声波斩痕并瞬移回位。
- 胜利结算使用专用胜利素材显示双匕首绿色弧线、面罩解除后的浅笑姿态和挥砍、瞬移、后空翻、俯身冲刺四道残影；额外动态残影必须裁切在左侧角色画面内，不得覆盖结算数据。与其他专属皮肤同队时，仍只展示实际贡献排名最高者的一套专属胜利画面和音效。

### 艾尔拉娜皮肤：堕落医师

- 皮肤 ID：`elrana_fallen_physician`；品质固定为史诗，兑换价格固定为10精华宝珠，仅属于艾尔拉娜；`elrana_default`保留原立绘并允许随时切回。正式素材固定为`publish/assets/generated/elrana-fallen-physician.5fb5e43a.webp`，专属动态特效标识固定为`elrana-fallen-physician`。
- 艾尔拉娜等级特殊立绘 ID 固定为`elrana_level_10_special`；品质固定为特殊，价格为0，`unlockLevel`固定为10，使用正式压缩素材`publish/assets/generated/elrana-level-10-special.812773fa.webp`。达到Lv.10后自动加入已拥有皮肤并允许装备、放大查看和作为正式战斗立绘；测试战斗不得无视等级和拥有状态试用，未解锁时显示等级锁定占位。该立绘与“堕落医师”的购买、装备和专属特效互相独立。
- 形象固定为成年艾尔拉娜的原身份延伸：银紫色长发盘成松散发髻、紫色眼睛、紫黑恶魔角、深紫蝠翼与心形尾巴；服装为白色医师短大褂、暗红腰带和黑色内层，手持大型注射器，身后固定有三枚绿色炼金培养罐。不得改成无角无翼、非艾尔拉娜发色、普通现代护士或缺少注射器与培养罐的形象。
- 出场演出显示培养罐升起、绿色炼金雾气和蛇杖式医疗符文；待机通过有界注射器、数据环与培养罐反馈体现身份，不执行持续逐帧重绘。
- `回春之手`显示绿色液流、暗红生命核心和目标治疗环；全体治疗时对所有存活友方显示同一套培养罐治疗反馈。`疗后护理`显示绿色十字、病历卡和飞向目标的红绿医疗丝线。
- `再生肉体`在结束阶段显示红色再生丝线与核心脉冲；生命值已满改为摸牌时显示培养罐牵引卡牌的抽牌反馈。以上效果只在实际装备该皮肤时触发，不改变治疗、摸牌或再生数值。
- 胜利结算使用艾尔拉娜当前皮肤立绘、左侧培养罐和跳动生命核心装饰，结算数据保持在右侧并置于装饰层之上；与其他专属皮肤同队时，只展示实际贡献排名最高者的一套专属胜利画面和音效。

## Update Protocol

When a setting changes:

1. Update the canonical gameplay/data source under `src/original/` and rebuild
   the published bundles when required.
2. Update any visible role positioning, skill text, tooltip, or battle line
   that describes the setting.
3. Replace superseded wording here with the current rule; do not append a
   development diary entry.
4. Follow `docs/original/qa-workflow.md`.
5. Run the publish path compliance check before saving.
6. Use the Game Studio git save endpoint after edits.

## Ruins Sand City Dungeon

- `ruins_sand_city` is a completed formal dungeon, defined in
  `src/original/data-ruins-sand-city.js` and
  `src/original/data-ruins-sand-city-enemies.js`. Content (cards and relics)
  lives in `src/original/data-ruins-content.js`.
- Unlock flag: `ruinsSandCityUnlocked`; unlock condition: first clear of
  `orc_dungeon` at warrior difficulty triggers the unlock event.
- Route: fixed-random, 15 layers, rest at 4 and 9, chest at 7, boss at 15.
- BGM: `./assets/new-bgm/ruins-sand-city-battle.mp3`.
- Enemy roster: 4 normal (noble_soldier, noble_sniper, merca_tank,
  attack_drone), 3 elite (hilde, attack_helicopter, armored_carrier),
  2 boss (mech_ai_dragon, witherer_1312).
- 10 new cards in `data-ruins-content.js`: 拼杀, 魔之连杀, 魅惑术, 魅杀,
  偷袭, 冰冻术, 流星杀, 吸魔杀, 物资私分, 枪林弹雨.
- 10 new relics in `data-ruins-content.js`: 推进器, 智能大脑, 魅魔钢叉,
  粉色魅魔装, 冰心双刺剑, 刺客胶衣, 螺旋桨, 导弹发射器, 物资货物, 武器库.
- Enemy art lives in `publish/assets/ruins-enemies/`; note that
  `noble_sniper.art` points to `attack-drone.webp` and `attack_drone.art`
  points to `noble-sniper.webp` (cross-referenced).
- Enemy skills are implemented in `src/original/ruins-enemy-skills.js`,
  `src/original/ruins-grunt-skills.js`, `src/original/ruins-dragon-skills.js`,
  `src/original/ruins-witherer-skills.js`, and `src/original/ruins-elite-skills.js`.
- Relic effects are implemented in `src/original/ruins-relic-effects.js`.

## Incomplete New Characters (Excluded From Formal Scope)

- `artina` (亚缇娜) and `maria` (玛利亚) are defined in
  `src/original/data-new-characters.js` with `unlockFlag: "ruinsSandCityUnlocked"`.
- They are incomplete: skill implementations exist in
  `src/original/artina-maria-skills.js` but their full battle AI, unlock
  events, and testing paths are not finalized.
- Artina: ranged sniper with suit-recording and enhanced next slash.
  Maria: support with divine-count marking and team stat blessing.
- Their portraits exist at `publish/assets/new-portraits/artina.088f5fa4.webp` and
  `publish/assets/new-portraits/maria.dc753ea7.webp`.
- Their skill art exists in `publish/assets/generated/cards/`.
- Do not treat them as formal playable characters in content checks or
  codex requirements. The 26 formal characters do not include them.

## GGGG Folder

- `/workspace/GGGG/` is a persistent folder for development tools,
  installed packages, and other non-project files that must survive
  container restarts.
- It is added to `.gitignore` and must not be tracked in Git.
- It must not be scanned by container health scans or file watchers.
- Do not place project source, publish files, or documentation in it.
- Created on 2026-09-04 for DeepSeek remake handoff document preparation.

## DeepSeek Remake Handoff Documents

- `/workspace/项目文档/` contains 13 plain-text (.txt) documents for
  DeepSeek remake handoff. These are not part of the game runtime.
- `/workspace/docs/deepseek-rebuild/` contains the earlier Markdown
  version of the handoff documents.
- Both sets document the same project but the `项目文档` set is more
  comprehensive and uses .txt format for DeepSeek compatibility.


## Tenri Institute elite: 魔王军枪炮师杰明 / Demon Army Gunner Jamin (308, 2026-11-28)

- Elite / male / 天日国鹰7研究所. Normal-tier base: attack 45, magic 42, speed 42, HP 630, bloodlust 1, hand limit 4, per-turn draw 2+2, initial draw 4+1 (stored as bonus values drawPerTurn:2 / initialDraw:1).
- Portrait `jamin.8756dc66.webp` and theme `jamin.f6fc5ddd.ogg` converted to lossless WebP with byte-identical decoded pixels (401); the BGM is still copied byte-for-byte, NOT re-compressed, transcoded, or padding-trimmed (SHA256 verified).
- Opening line and the seven-line 安洁莉卡 special exchange reuse the 伊迪斯/安洁莉卡 sequential speaker-bubble flow (`BattleLineIntro.showExchange`).
- ⚔️ 潜能爆发 (once per play phase): if you hold 【杀】 cards, draw X cards then reset bloodlust to its maximum (X = number of 【杀】 in hand). With no 【杀】 in hand the activation fails and does not consume the once-per-phase limit.
- ⚔️ 离子导弹 (charge skill 0/4): each 【杀】 used grants 1 charge (the missile itself does not add charge); at 4 charges you may fire it, dealing current-attack-power lightning damage to all enemies and applying 1 感电 to each, then reset charge to 0. The magatama (勾玉) skill icon shows N/4, dimmed below 4 and lit at 4. 324: the avatar-side charge badge is removed; the magatama is the skill-bar icon only, and all three Jamin active skills (潜能爆发 / 离子导弹 / 卫星射线) fire by clicking their skill-bar button on the player side, greyed out when charge/kill-card/limited-skill conditions are unmet. Charge itself is a virtual card, so it never triggers 额外结算-type amplification.
- 🔺 卫星射线 (limited skill): mark one enemy with "射线"; each prepare phase that unit takes lightning damage equal to the caster's current attack (in-battle attack buffs apply, and if the caster leaves the field the mark keeps resolving at its cast-time value with its source preserved). On death the mark transfers to another living enemy of the caster; it disappears if none remain. Targeting an ally or a dead unit fails without consuming the limited skill. AI casts it on the highest-HP enemy in the first play phase.
- Drops: 嘲讽 (tactic, 2000) and 支援 (tactic, 1400); 🔵 火龙火箭筒 (stores all 【杀】 from hand on the character card via BattleCharacterCardStorage with release=manual — removed from game, not counted toward hand limit, cannot be used/played/discarded; the next prepare phase discards them and deals current-attack-power fire damage to all enemies; if the holder dies first the cards go straight to the discard pile with no volley; enemy AI only auto-activates with >=3 【杀】 in hand, the player gets an activate/skip prompt) and ⭐ 战地功勋 (after an entity-card damage kill, base attack and magic each +100% of their cast-time values for this battle, stacking linearly rather than compounding; the buff persists across turns and also scales ray/missile/rocket damage; repeated hits on an already-dead target, virtual cards and skill cards do not trigger it). Both relics carry the user-authored lore.
- 309 drop-card contract (updated): 支援 follows 刘备【仁德】— clicking it USES the card immediately (leaves hand, goes to the discard/consumed pile, passes the 看破 counter window, writes the standard "使用" log), then enters `battle.supportHandoff` with only two remaining steps: pick ANY one visible hand card (stored in `supportCardIndex`) → click another living ally, and the card is transferred at once. There is NO selected-card source and NO 「确定 / 取消」 confirmation panel — same shape as 半魅魔血 / 新月之歌 / 收获分享 / 战斗演练. `supportChoice` must NOT be wired into `needsHandChoice`/`needsSingleHand`; `startSupportHandoff` calls the standard `useCard` with `_supportHandoff` so the resolver only sets the pending state. Handoff handlers live in `battle-action-hand-bindings.js` (pick), `battle-action-target-bindings.js` + `battle-action-selection.js` (`resolveSupportHandoff`, click ally to transfer) and `battle-action-prompt-bindings.js` ("不交"). `excludeSelf` is enforced in `canPlay` (grey out when no other living ally or no other visible hand card), in the `resolveSupportHandoff` validity check and in `useSupport` (fails rather than falling back to self). All character-to-character card transfers must use the standard `giveCards` fields `fromUid/fromSide/toUid/toSide` (not `uid/side`), plus `_pendingDraw`, `stolenFromUid`, `onHandGained`, `syncStatusCards(receiver)` and `afterHandLost(b, actor)`. 嘲讽's forced entity single 【杀】 must carry `noIntentCost`, and may only target an enemy with `hasVisibleHand`. Both cards own dedicated 384×384 `card-art-*.webp` entries (61 total); AI uses dedicated `tacticScore/tacticTarget/tacticMove` branches. Guards: `check-jamin-drop-cards.js` (20 REVERT groups, includes J) and `test-jamin-drop-cards-live.js` (23 checks).
- 309 new-card compatibility contract: every new tactical card must be registered into `GameDataCards.cardCodex` (shared by reference with `GameData.cardCodex`) so 温蒂【解答迷惑】's `tutorPool(state)` can generate a `temporary/void` copy and hand it to an ally or self; a generated 【支援】 must still be clickable and enter `supportHandoff`. 【克罗研究记录】's `repeatTactic` must be called even on the player handoff branch (it self-pends into `krowRepeatResume` when `battle.locked || battle.supportHandoff`); `resolveSupportHandoff` calls `BattleSystem.resumeKrowRepeat` after a successful transfer and rewrites the pending target to a living OTHER ally (the original play target is self before an ally is picked), and drops the pending repeat when the player chooses 「不交」. 嘲讽 keeps `run(useTaunt, repeatTactic)`. Guard: the J group of `check-jamin-drop-cards.js` runs the real modules in vm (tutor pool, temp card generation, handoff resolution, repeat resume).
- 309 AI coverage contract: every card in `GameDataCards.cardCodex` (54 total) must be reachable by enemy AI in at least one of eight scenario matrices at BOTH `minScore=1` and `minScore=70` (the `battle-ai.js` main-flow gate). A dedicated scoring branch with a base below 70 is not enough — it would only fire in the end-of-turn fallback. slashes go through the slash planner; all 7 response cards must have their effect field referenced in the auto-response chain. Guard: `check-ai-card-coverage.js` (15 checks, 5 REVERT groups). 嘲讽 (`taunt`) may only target an enemy with visible hand cards: `hasVisibleHand` is enforced in `canPlay` (grey out when no such enemy exists), `chooseTarget`, `playActiveCard` and `TenriJaminCombat.useTaunt`; AI's `tacticScore` returns 0 when no foe holds cards and `tacticTarget` returns `null` rather than falling back to an empty-handed foe or the actor.
- 讨伐任务 and 管家手册 are wired through eliteUnlocks / enemyRelics / enemiesOf(type=elite): auto-included when the dungeon's devLocked flag is lifted; the entrance stays locked with "未开发完成" per the existing placeholder policy. **(338 revision: the `devLocked` flag has now been lifted — the institute is the 5th formal dungeon, the entrance is open, and both systems auto-include its 9 boss/elite entries with zero overlap with `ruins_sand_city`.)**
- Strict check: `tools/check-tenri-jamin-strict.js` (11 groups + REVERT reverse groups) and the live matrix; six pre-existing Tenri guards were synced to the "4 normal + 1 elite" pool.

### 312 · Tenri Institute second elite: Shadow-Eye Dreamweaver Pakiki (2026-11-29)

- Elite / female / tenri_institute. Base stats: HP 540, attack 36, magic 44, speed 50, bloodlust 2, hand limit 3, draw 2+3, initial draw 4+2 (stored as bonus values 3 / 2). Art `pakiki.34df257b.webp` and BGM `pakiki.4d5df4d0.ogg` are byte-for-byte copies, never compressed or transcoded.
- Elite node randomly picks either Jamin alone or the fixed group `tenri_guard + tenri_pakiki + tenri_assault`.
- ⚔️ 快乐梦境 (once per play phase): discard 4 hand cards of different suits to give every enemy a 「梦」 mark; entity or virtual cards used by a marked character against Pakiki are void. In the judgement phase a red card deals Pakiki's magic as pleasure damage and skips that unit's play phase; a black card deals that unit's attack as pleasure damage to Pakiki and clears the mark.
- 🔵 贪食之梦 (non-locked): gain 「食能」 at battle start; at end phase you may move it to an enemy; its holder pays no intent for 【杀】, and at that unit's end phase Pakiki takes all its hand cards and the mark returns. Modelled on 神甘宁【劫营】 (game-start mark, end-phase transfer, other character's turn end grants all their hand cards), adapted to the user's wording. Gold 「食」 badge on the portrait.
- ⭐ 梦穴突袭: when an enemy uses an entity consume card, Pakiki uses a virtual 【淫杀】 (pleasure kill) against them, resolved as the real card: magic-power pleasure damage plus a 2-turn 「敏感」 mark (costs 1 淫气 to use); if it deals damage the consume card is voided and sent straight to the consumed pile. The interception must run **before** the consume card's effect resolves.
- Drops: 【淫杀】 (slash, 2000) deals magic-power pleasure damage and applies 「敏感」 for 2 turns (pleasure damage doubled while sensitive; pink heart floating numbers); 【零头小利】 (tactic, 1300) reveals the top 3 deck cards, pick 1 into hand, the other 2 go to discard, with a dedicated picker. ⚔️【淫技技师手套】 (once per play phase, a red card may be used as 【淫杀】 with no intent cost) and ⭐【快乐玩具】 (tactic cards in hand count as 【淫杀】 conversions with no intent cost). Two dedicated 384x384 card arts, `pleasure` damage type, and 「梦」/「食能」/「敏感」 badges.
- Both relics carry the user-authored lore; hunt tasks and butler manual pick them up automatically via `enemy: "tenri_pakiki"` and `enemiesOf(missionId, "elite")`.
## 313 institute-card chain contract
- All 22 slash cards in cardCodex state their 1 淫气 cost or an explicit conditional free-use rule; generated conversions still use noIntentCost from their source skill/relic.
- Institute drop cards: 嘲讽 / 支援 / 淫杀 / 零头小利 all have runtime handlers and AI scoring. 零头小利 enters 克罗研究记录 repeatTactic; player picker locks defer afterCardPlayed hooks; resolving the picker resumes card tails and krow repeat before returning to the play phase.
- Support and 零头小利 prompt locks are serialized with 知识吸收 / 战斗演练 hooks. No two prompt bars may be active at once; resolving support, profit picker or battle-drill picker resumes interrupted actions.
- 肉欲之欢 only triggers on single-target 杀 (CardUtils.isSingleKill); sweep / group kills never set krowFemaleTarget.
## 314 pakiki effect contract
- 快乐梦境 red judgement sets `unit.skipPlayPhase=true` with `skipPlayReason="快乐梦境"` in the prepare sequence. `continueStartPhase` must keep that flag (only clear it when the reason is not 快乐梦境); `battle-turn-input.js` and `BattlePreparePrompts.skipExtract` read it after `continueStartPhase`.
- 「梦」 invalidation covers single-target cards AND group / targetless attack cards (`sweep`, `allTargets`, `aoeLineShown`, or `targetless` + kill/demonInvasion/hybridAttack), with `targetUids` exact filtering when present. Pure self-target non-attack tactics are not intercepted.
- 「梦」 is removed together with its status as soon as the source (帕琦琦) is dead or absent; no damage is settled and no per-turn orphan judgement logs.
- 贪食之梦: an explicitly supplied target uid must be a live opposing unit in the picker list. `transferFood` must NOT fall back to the richest-hand enemy when an explicit uid is given; only the AI path (no uid) auto-picks. The picker layer validates the same condition. Illegal target logs 「目标不是存活的敌方角色」 and does not move 食能.
- 「出牌阶段限一次」 uses `battle.turn` (incremented in `cleanupTurn`); repeated same-turn activation writes an explicit log rather than silently returning.
- 快乐玩具 never converts `_skill` relic cards (手套 skill card stays usable); converted tactic cards are reverted on leaving hand. Verified by `check-tenri-pakiki-effects.js` + `test-tenri-pakiki-effects-live.js`.
## 315 pakiki death contract
- `BattleCombatDefeat.discardDeadHands` calls `TenriPakikiSkills.onUnitDead(state, deadUnit)` once per dead unit behind the `pakikiFoodDeadHandled` guard. A dead 食能 holder never reaches its end phase, so `collectFood` can never run; without this hook the mark stays on the corpse and 贪食之梦 is dead for the rest of the battle.
- `onUnitDead`: if the holder dies and 帕琦琦 is alive → clear holder `pakikiFood` + status, give both back to 帕琦琦 immediately, log 「转移回帕琦琦」. If 帕琦琦 is also dead → clear only. If the dying unit is 帕琦琦 → clear all 食能 marks on all units (skill disabled). Idempotent (guard flag + `pakikiFood` check).
- `collectFood` no longer silently returns when 帕琦琦 is dead: it clears the holder's mark and logs.
- 快乐梦境 red judgement sets `skipPlayPhase=true`, `skipPlayReason="快乐梦境"` and `unit.pakikiDreamSkipTurn = state.battle.turn`. `BattleTurnStart.continueStartPhase` keeps the skip only when all three match the current turn, then deletes the stamp. `cleanupTurn` does not clear `skipPlayPhase`/`skipPlayReason`, so a reason-only check would re-apply the skip every following turn (314 regression). Same one-shot turn-stamp pattern as 【淫气改造】 `_noaFrenzyTurn`.
- Verified by `check-tenri-pakiki-effects.js` (A/H groups + 13 REVERT cases) and `test-tenri-pakiki-effects-live.js` (19~24).

## 316 safe split contract
- Runtime source hard limit is 189 lines (`check-static.js`). When a file exceeds it, perform a **safe split** and run `tools/check-safe-split.js`. Trimming comments / merging blank lines to get under the limit is forbidden.
- Safe split checklist: (1) move a whole cohesive group of functions, do not cut a function body; (2) every symbol referenced through an alias (`C.xxx`, `B.xxx`) must be exported in the source module's `return {...}`; (3) `tools/publish-bundles.json` must list the sub-module **before** the aggregator/consumer, and never in two bundles; (4) the aggregator forwards by strict reference (`onUnitDead: B.onUnitDead`), never a copied implementation, and the source module keeps no duplicate; (5) cross-bundle call sites use optional chaining `window.X?.fn?.(...)` or lazy getters — zero load-time side effects; (6) idempotency of hooks on repeated chains (death / turn / save) must come from the function's own state, **never** a persistent one-shot boolean guard on the unit, because revival / load / new battle leave the guard stale; (7) validate with `check-safe-split.js` + `check:all` + lint + browser live + `check:bundles`; (8) record moved symbols, dependencies and manifest order in the dev diary.
- 316 fixes: removed `pakikiFoodDeadHandled` from `BattleCombatDefeat.discardDeadHands` (idempotency now lives in `TenriPakikiCombat.onUnitDead`: holder branch returns when no mark, 帕琦琦 branch early-returns when no holders). Both revival paths (`tenri-ghoul-revival.js`, `sakura-risa-lifecycle-skills.js`) now `delete unit.storedDiscarded` alongside `deathDiscarded`, fixing a pre-existing "second death does not discard stored cards" bug.
- Save compression (`GameStoreCompact.compactSaveData(stripTemporaryCards(...))`) preserves `pakikiFood`, `pakikiDream`, `pakikiSensitive`, `pakikiDreamSkipTurn`, `skipPlayPhase`, `skipPlayReason` and `statuses` across a JSON round-trip. Multi-unit simultaneous death and the real `checkDefeat` path both invoke `onUnitDead` correctly.

## 317 pakiki relic conflict contract
- Hell difficulty (`hell`) sets `enemyRelics: true`; `DungeonEnemyGroups.scaleEnemy` attaches `RelicSystem.enemyRelics(base.id)` to elite/boss units. 帕琦琦 therefore always carries both 【淫技技师手套】 (active) and 【快乐玩具】 (passive). Verified scaling: 600/42/52/56 → 1800/126/156/168 with `bloodlust 2`, `handLimit 3`; elite group remains `tenri_guard + tenri_pakiki + tenri_assault`.
- AI order: `BattleAI.choose` must evaluate `TenriPakikiSkills.aiMove` **before** the generic `skillMove(..., relicOnly=true)`, otherwise the glove relic skill (`skillScore = hasFoe ? 20 : 0`) masks 【快乐梦境】/【淫杀】/【零头小利】 every decision. Pass `window.state?.battle === battle ? window.state : { battle }` to avoid depending on a swapped global state.
- `SkillOncePerTurn` SPECIAL registers `["pakikiGlove", (actor, battle) => actor.usedPakikiGloveTurn === battle?.turn]` and `["pakikiHappyDream", ...usedHappyDreamTurn...]`. Turn-number flags cannot go through `autoFlags` (which derives boolean `usedPakikiGlove` / `usedPakikiHappyDream`); mismatched names leave `canPlay` never greyed out and the AI guard never firing.
- Active-relic integration surface for 【淫技技师手套】: `activeRelicOf` → "淫技技师手套" (equipment check), `blockedByHand` (grey out without a red card), `needsSingleHand` (player may choose the cost), `canSelectHandCost` (♥/♦ only), plus `!card.pakikiGlove` in both `chooseTarget` and `playSkillCard` self-target exclusion lists so an enemy target is legal. Same 6 places for every future `activeCard` relic.
- Safe split: `battle-card-playability.js` hit 191 lines after the integration; `blockedByHand` moved wholesale to `battle-card-playability-hand.js` (179 lines now), listed before its consumer in `publish-bundles.json`, consumed via a strict destructure with an explicit load-time throw. No comment trimming.
- Non-bugs by design: 10 relic combinations (鬼王扑克 / 魅魔钢叉 / 刺客胶衣 / 军令状 / 1124号长舌头 / 武器库 / both Pakiki relics) show no double conversion, no swallowed `_skill` cards, no discard-pile pollution. 克罗研究记录 `repeatTactic` requires `type === "tactic"`, so a card converted to 【淫杀】 correctly does not trigger an extra resolution; 冰心双刺剑 only converts physical single kills, disjoint from 快乐玩具's tactic-only conversion.

### 317 split side-effect audit (battle-card-playability.js)
- After `blockedByHand` was moved to `battle-card-playability-hand.js`, a dedicated audit was run: `check-safe-split.js` group H (H1 exact signature `(actor, card, hasHand)`; H2 zero references to any original-factory closure variable; H3 no duplicate definition and single export; H4 explicit load-time throw, no `|| (()=>false)` fallback; H5 same `battle-rules` bundle with the sub-module at index `main-1`; H6 both symbols present in `publish/bundles/battle-rules.min.js` with the sub-module first; H8 the pre-existing `test-angelica-berserk-will-clickable` assertion still matches) plus **H7 equivalence**: the sub-module body is inlined back into the main file to synthesise an "unsplit" version, both are assembled in separate vm contexts and compared across 16 cards × 5 hand shapes = 80 inputs against the split version and a second factory invocation — zero divergence across all exported functions.
- Browser live (`test-playability-split-live.js`, 9 checks): real publish bundle assembly, explicit throw when the global is removed and clean recovery, downstream `BattleCombatTargeting` factory still constructs, 80 call pairs with zero exceptions, the 317 glove player-side chain, the existing berserk-will clickable scenario, and zero JS errors.
- **Conclusion: no bug, no behaviour drift, no implicit side effect.** Two non-issues worth remembering: `BattleCardPlayability` is a factory so each call returns fresh closures (comparing `A.canPlay === A2.canPlay` is meaningless — compare behaviour); `file://` often yields an empty `performance.getEntriesByType("resource")`, so check `document.scripts` or the bundle file instead.
- Also verified during the audit, both by design: AI-fallback glove activation uses `red[0]` when `selectedCostCard` yields nothing, and the player-side `selectedCardIndex` is read correctly by `useGlove` (the 317 "choose any red card" fix is effective).

### 320 hero-level real-battle retest (SkillOncePerTurn battle argument)
- 317 registered `pakikiGlove` / `pakikiHappyDream` in `SkillOncePerTurn.SPECIAL` as `(actor, battle) => actor.usedXxxTurn === battle?.turn`. `RuinsEnemySkills.isSkillBlocked` still called `registry.blocked(actor, card)` without the third argument; both `actor.usedXxxTurn` and `battle?.turn` were `undefined`, so `undefined === undefined` was always true and `resolveCard` returned false **before** printing the "used" log. Result: in a real battle 【快乐梦境】 and 【淫技技师手套】 could never be played through `BattleSystem.useCard` (AI could pick them, but no log, no hand consumption, no effect). This was a 317 regression that earlier tests missed because they called `TenriPakikiSkills.useSkillCard` directly or only checked `canPlay`.
- Fix: `isSkillBlocked(actor, card, battle = window.state?.battle)` forwards `battle` to `registry.blocked(actor, card, battle)`; `battle-combat.js` passes `state.battle` (NOT `battleAtStart`, which is scoped to `useCard`, not `resolveCard`).
- Rule: the third argument of `blocked(actor, card, battle)` is semantically required. Any new/modified SPECIAL entry must be checked against every `.blocked(` call site. Tests for once-per-turn skills must include one end-to-end assertion through the real `BattleSystem.useCard`; `test-tenri-pakiki-hell-battle-live.js` is the template.
- Real-battle verification (18/18): `BattleSetup.create` with `hell` produces 1 ally + 3 enemies; Pakiki 1800/126/156/168 with both relics, `pakiki.4d5df4d0.ogg` BGM, auto 食能 at start; `BattleAI.choose` picks 快乐梦境 and real `useCard` discards 4 suits and marks all foes with 梦; red judgment 156 pleasure damage + one-turn play-phase skip, black judgment 126 backlash and clears 梦; 【淫杀】 156 → 312 after 敏感; 梦穴突袭 virtual 【淫杀】 156 and voids the consume card; 食能 start → transfer → collect 3 cards → back to Pakiki, with holder death and revived second death both returning the mark immediately; skip is one-shot across turns.

## 326 pakiki response AI / dream / sensitive contract
- The 「梦」 red judgement no longer skips the play phase: it only deals magic-power pleasure damage. `skipPlayPhase` / `skipPlayReason` / `pakikiDreamSkipTurn` are no longer written; `BattleTurnStart.continueStartPhase` clears stale flags unconditionally (old saves still get the legacy turn stamp deleted).
- `TenriPakikiAIResponse.allowResponse(state, actor, target, card, kind)` is the single AI gate for 帕琦琦-side response cards, called from `BattleCardCounterInteractions.counterTactic` (看破) and `BattleDamageResolution.resolveDamage` (automatic 闪, including the 神速之翼 fallback). It returns false only when 帕琦琦 is alive and on the defending side: (1) the attacker carries 「梦」 and `TenriPakikiCombat.dreamVoidsCard` says the card is voided anyway, so no response card is wasted; (2) an AOE threat arrives while 帕琦琦 has no other living ally, so the response card is kept. All other dungeons and characters pass through unchanged.
- `TenriPakikiCore.pleasureAmount(state, unit, base)` is the single 「敏感」 doubling rule for every pleasure-damage source (【淫杀】, 快乐梦境 red/black judgements). Previously only `usePleasureKill` doubled, so dream judgements ignored 「敏感」. A target killed by 【淫杀】 no longer receives the 「敏感」 mark.

## 327 discard trail / soul chain contract
- Every skill that **discards hand cards** must pass `showDiscard: true` (or `forcedDiscard: true` for cards taken from another player / discarded on death) to `BattleCards.put/putMany`; only those options write `b.played` snapshots via `showDiscard` / `showForcedDiscard`, so the public card trail shows what was discarded. Before 327, many skills only pushed `discardBatch` flying animations. Fixed: 快乐梦境 (4 suits), 淫技技师手套/零头小利, discard phase + hand overflow, 诺亚护符 one-off discard, death hand discard, 军令状, 疯狂射击, 终焉鬼影斩, 魅魔钢叉/刺客胶衣/鬼王扑克, 无脑冲撞/流星杀 cost cards, 角色牌存储牌. Exempt paths (already shown separately): normal card play (`BattleCombatTrail`), duel slashes (`showDuelSlash`), response cards (`queueResponse` / `virtualPlay.commit`).
- 【灵魂锁链】「锁魂」 damage conduction now requires an **entity slash card**: `EdisSkills.isEntitySlash = isSlash(c) && CardUtils.isEntityCard(c)`. Virtual slashes, skill-generated slashes and `type:"skill"` payloads whose name contains 杀 no longer conduct; `convertAs` converted slashes still count as entity cards. Card text, status badge tooltip and consistency contract updated.
- Verified by `check-327-discard-soul.js` (static full scan + vm + 17 REVERT cases) and `test-327-discard-soul-live.js` (real publish bundle).
- **372 / 381 revision**: `showDiscard: true` only writes the played-zone trail, it is **not** a flying-card animation. 372 removed `skipAnim: true` from three cost-discard paths (【记忆泡泡】 bubble-zone clear, 【无脑冲撞】 cost card, 【战场扫射】 two same-suit cost cards) so they emit `discardBatch` / `burnCard`. The other 12 `skipAnim` sites are intentional (they hand off to `queueResponse` or `virtualPlay`) and must stay. Also every 【群尸齐攻】 virtual kill emits one `virtualPlay` (1/2/3/4 living enemies → 0/1/2/3 extra lines, independent of player party size). Verified by `check-372-discard-flight-strict.js` and `test-371-ghoul-swarm-party-size-live.js`.

## 328 judgement neutral contract
- Some **skill-effect judgements** have no success/failure semantics: 【鬼牌狂欢】 red → 大鬼牌 mode, black → 小鬼牌 mode (both active), and 【鬼王扑克】 random conversion to 魔法对决 / 魔弹特攻 (both are normal uses). Showing "成功 / 失败" on the judgement popup (and playing the win/lose SFX) is misleading — black was labelled "失败" although it still enables a mode.
- Single source of truth: `CardUtils.isNeutralJudgement(evt)` = `!!evt.neutral || NEUTRAL_JUDGEMENTS.has(evt.skill)`, with `NEUTRAL_JUDGEMENTS = Set(["鬼牌狂欢", "鬼王扑克"])`. `underwater-train-prepare-skills.js` sets `event.neutral = true` explicitly; the name-based fallback also covers any other producer (including the user-named 鬼王扑克 path).
- `ui-battle-overlays.js` renders a neutral popup: skill name + judgement card only, no `<span>成功/失败</span>`, class `neutral` (neutral CSS glow instead of gold/grey). `battle-effect-handlers.js` skips `BattleFX.judgeResult` for neutral events. Status-card judgements (麻痹/封魔/冰冻/混乱/眩晕), 爆头一击, 巴特雷 etc. keep their success/failure display unchanged.
- 鬼王扑克 itself never produces a `judgement` event: `demonPoker` only calls `GameRandom.sample(pool, state)`; guarded by `check-328-judgement-neutral.js` (static + vm + 13 REVERT cases) and `test-328-judgement-neutral-live.js` (real publish bundle).

## 329 judgement audit contract
- Full audit of all `type: "judgement"` producers. **Only 【鬼牌狂欢】 has no success/failure semantics** (red → 大鬼牌, black → 小鬼牌; both active) and stays neutral (328). Every other judgement keeps its 成功/失败 display: status cards (混乱/封魔/冰冻/麻痹/眩晕), 铁甲红怒·铁甲 (black), 铁甲红怒·红怒 (red), 红缨连鬼斩 (consecutive red), 电磁反制装置 (black), 影舞步 (consecutive black), 吞食 (♥ lethal), 巴特雷 (fixed `success: true`, records a suit), 爆头一击. 【鬼王扑克】 produces no judgement event at all (`GameRandom.sample` only), locked by guard. New unregistered judgement producers fail `check-329-judgement-audit.js` A1.
- 【爆头一击】 two real desyncs fixed: (1) the judgement used `root.suit` where `root = card._entitySourceCard || card`, i.e. the **original entity card's suit** for converted slashes, not the suit shown on the used slash — a ♠ slash + ♠ judgement card could display 失败. Now `killSuit = card?.suit || root?.suit || null`; virtual slashes without a suit are marked `killSuit: null` and displayed as 无花色. (2) `BattleCardCleanup.clearPlayFlags` deletes `headshotMultiplier` while the judgement animation plays, so the resume pass could not find the ×2 → popup/log said 成功·伤害翻倍 but only 1× damage landed. The judgement event's `commit` now restores `root.headshotMultiplier = multiplier` before `resume` and deletes it afterwards (cleanup still deletes it to prevent the flag from being shuffled back into the deck).
- `ui-battle-overlays.js` shows a `judge-color-compare` row for 爆头一击: 杀牌 suit · 判定 suit · 同色/异色, so the 成功/失败 label visibly syncs with the used slash color.
- 329 is **local only**: per user instruction, pushing is decided by the user from now on; no `git push` in this change.

## 331 happy-dream AI contract
- **BUG**: 【快乐梦境】 requires 4 distinct suits (♥♦♠♣) in hand. When the AI had fewer, `skillMove` still scored the `targetless` skill card 60 and returned it every decision; `useHappyDream` logged a failure but never set `usedHappyDreamTurn`, so nothing was consumed and `BattleAutoEnemy`'s while loop ran to its 48-action cap (450ms idle per iteration) — the battle appeared stuck.
- Fix (3 layers, all guarded by `check-331-happy-dream-ai.js`): (1) `battle-card-playability-hand.js` greys out `pakikiHappyDream` unless 4 standard suits are present (also fixes the player-side skill bar); (2) `dreamPick(actor)` is the single source of truth shared by `aiMove`, `useHappyDream` and the grey-out check — excludes `_pendingDraw`, standard suits only, does **not** filter through `canPlay` (discarding costs no 淫气, so cards unplayable for lack of intent still count); (3) the failure branch also writes `usedHappyDreamTurn` so even a path that bypasses `canPlay` cannot loop.
- **Safe split (316 discipline)**: `discard` (327 出牌区轨迹) and `dreamPick` were moved as a whole into `tenri-pakiki-core-helpers.js` (core 205 → 178 lines, all runtime sources ≤189). The helper is zero-dependency, listed in `tools/publish-bundles.json` **before** `tenri-pakiki-core.js`, belongs to one bundle only, and `tenri-pakiki-skills.js` forwards `dreamPick`/`discard` strictly without copying implementations. Missing helper throws explicitly.
- 331 is **local only** per user rule: pushing is decided by the user; no `git push` in this change.
## 334 target-line contract
- All targeted skills and every supported virtual-card skill now emit a `targetLine` animation event when activated. Before 334, skill cards were skipped by `BattleEffectPlay.playCard` (`isSkillCard` returns `commit()` directly), AI-auto-activated skills had no target-selection line, and 【梦穴突袭】's virtual 【淫杀】 resolved through `directDamage` instead of the slash animation chain, so all three had no target line. **336 revision**: the raid virtual 【淫杀】 now goes through `BattleDamage.damage` instead of `directDamage`; it still emits exactly one `targetLine` via `BattleTargetLine.record` in both the dodged and hit cases, so the 334 conclusion is unchanged.
- Single source of truth: `battle-target-line.js` exposes `record(state, actor, target, card)`; it is called from `BattleCombat.useCard` (only when resolution did not return false) and `BattleDamageUtils.directDamage`. It accepts skill cards (`_skill` / `skillName`), relic skill cards (`_relicSkill`), virtual cards (`virtual`), conversion cards (`_entityConversion`) and raid cards (`_pakikiRaid`); excludes response/status cards and self targets; draws multiple lines for `allTargets` / `targetUids` / `_targetUids` with dead targets filtered; de-duplicates against already-flown cards and queued `virtualPlay` / `enemyPlay` / `targetLine` events.
- `battle-effect-target-line.js` renders the event with the shared `setLine` / `setLines` / `hideLine` helpers for 260ms; `battle-effect-event-runner.js` dispatches it and `battle-effect-handlers.js` merges the handler with an explicit missing-module throw (316 safe-split discipline). No gameplay numbers or resolution order changed.
- **373 / 381 revision**: the "called from only two places" wording above is historical. 373 added `BattleTargetLine.mark` with **23 explicit call sites** for prepare/end-phase, self-target skill cards and pure-marker effects that neither `useCard` nor `directDamage` reaches (【坦克炮弹】 launch, 【离子导弹】 launch, 【贪食之梦】 食能 transfer, 【神奇怀表】 mass time-stop). `isSkillLike` was intentionally not widened. Audit via `BattleLines.skill` invocation-name diff plus the three blind categories (self-target skill cards / whole-field cards / pure-marker effects with no damage payload), not by scanning `type:"skill"` payloads only. 379/380 later changed the **player-designation** pointer line separately; this 334 contract covers skill **activation** lines only. See `check-373-target-line-coverage.js` (35/35).
## 335 slash-dodge contract
- All 22 【杀】 cards are dodgeable by 【闪】 except the explicit card-text exemption 【拼杀】 ("if your 【杀】 count exceeds the target's, this card cannot be responded to"). Group kills (【机枪扫杀】/【流星杀】) use "打出了【闪】"; 【双重打杀】 consumes one dodge per hit.
- **BUG fixed**: 【淫杀】 used to resolve entirely through `directDamage` with `ignoreResponse: true`, making it the only slash card that bypassed 【闪】 despite having no "cannot be responded to" text. `TenriPakikiCards.usePleasureKill` now splits by origin: a played entity 【淫杀】 (hand card, `convertAs` glove conversion, 【快乐玩具】 in-place conversion) goes through the standard `BattleDamage.damage` chain and can be dodged; `result.hpLoss > 0` is required before applying the 2-turn 「敏感」 mark, so a dodged/immune hit leaves no mark. The virtual 【淫杀】 produced by 【梦穴突袭】 (`virtual` / `_pakikiRaid`) stays `directDamage` + `ignoreResponse` — it is skill-generated damage, not a played slash, and synchronous HP loss is required to void the消耗牌 before its effects resolve. **336 revision**: the `virtualRaid` split described above is obsolete — the user requested the raid virtual 【淫杀】 be dodgeable; see the 336 raid-virtual-slash contract below. The `result.hpLoss > 0` sensitive gate and the 【快乐梦境】 direct-damage rule remain unchanged.
- 【快乐梦境】 red/black judgement damage is **direct pleasure damage, not a slash card**: `pleasureCard("快乐梦境")` is `{ type:"skill", damageTypes:["pleasure"], magicDamage:true, skipDamageModify:true, skipCriticalFx:true }`; `CardUtils.isKillCard`, `isEntityCard`, `isEntityOrVirtualCard` and `isSingleKill` are all false. Both branches call `damage.directDamage`, so they never enter the 【闪】 response chain and never trigger slash-only hooks. They are explicitly excluded from the slash audit.
## 336 raid-virtual-slash contract
- **All 【淫杀】 are dodgeable 【杀】 cards**, including the virtual 【淫杀】 produced by 【梦穴突袭】. `TenriPakikiCards.usePleasureKill` no longer branches on `virtualRaid`: every source (hand card, glove `convertAs`, 【快乐玩具】 in-place conversion, raid virtual) builds the same payload (`type:"slash"`, `damageTypes:["pleasure"]`, `ignoreResponse:false`, `ignoreBlock:true`) and calls `api.damage(...)` so it enters `BattleDamage.resolveDamage` and can be cancelled by 【闪】. The 2-turn 「敏感」 mark is applied only when `result.hpLoss > 0` and the target survives.
- `TenriPakikiCombat.interceptConsume` builds the raid virtual with `forceAutoResponse: true` (no `ignoreResponse`). It must resolve synchronously: a manual-response suspension would leave `actor.hp >= hpBefore` true while the damage lands later, so the消耗牌 would already have resolved its effects by the time the player declines to dodge. With auto-response, a held 【闪】 cancels the virtual 【淫杀】 and the consume card resolves normally (with a 「照常结算」 log); with no 【闪】 the consume card is voided and moved to the consumed pile. `BattleTargetLine` still records exactly one line in both cases.
- 【快乐梦境】 red/black judgement damage remains **direct pleasure damage, not a slash card** (`type:"skill"`, `damageTypes:["pleasure"]`, `damage.directDamage`). It never enters the 【闪】 response chain and is explicitly excluded from the slash audit.

## 337 eva-heavy-blade contract
- **New lord**: 【夏娃重刃】(`tenri_eva`, `type: "boss"`) is the first lord of 天日国鹰7研究所. Base stats 800 HP / 50 atk / 38 mag / 52 spd / 淫气 2 / hand 4 / draw 2+1 / initial 4+1 (stored as bonuses 1/1). The 14-layer BOSS node is a **solo fight** `["tenri_eva"]`; elite nodes are unchanged. 讨伐任务 and 管家手册 include the lord automatically via `type === "boss"` + `hasHuntDrop` (eliteCards + enemyRelics), with the existing `devLocked` unlock gate unchanged.
- **Skills**: ⭐【撕裂伤口】doubles single 【杀】 damage against a target whose HP is below max (unified outgoing-damage chain, `CardUtils.isSingleKillCard`, skill cards excluded); ⭐【斯安威斯坦】inserts one extra action turn into `battle.roundOrder` once per `roundNo` (same mechanism as the 1124 scythe), and during that extra turn entity 【杀】 cards cannot be responded to (`evaNoResponse` merged into `battle-damage-resolution.js`); 🔵【魔王千影杀】counts the 【杀】 cards used this turn via `afterCardPlayed` and deals that many attack-value hits to every surviving foe at end phase. Extra turns do **not** chain another extra turn (`tenriEvaExtraTurnUid` guard), so the loop terminates.
- **Cards**: 【拳斗杀】resolves through the standard slash chain (`scale: "attack"`) and grants armor equal to `hpLoss + blockLoss` afterwards (armor-only absorption counts). 【大乱杀】resolves per foe with `attack + magic` compound damage; `CardUtils.canRespondTo({slashAndDodge:true})` accepts either a single 【杀】 or a 【闪】, `BattleDodgeDeflect.autoDodge` requires two responses of **different** types, and `forceAutoResponse: true` keeps the whole AOE synchronous. Both cards cost 1 淫气 and are only in `eliteCards` / `cardCodex` / `eliteUnlocks`.
- **Relics**: 🔵【迅捷螳螂刀】chains one extra surviving foe from the damage outlet (`resolveDamageWithChain`), only for entity single 【杀】 and only when another foe is alive (AI: no activation against a lone enemy). **(340 revision: the player side now MANUALLY picks the extra target during target selection via `battle.mantisExtraPickable` / `pendingTargetUids[1]` and may decline it; only enemy-AI / direct-settlement paths keep the automatic `GameRandom.sample`. The 337 "automatically chained" wording above was the then-current behavior.)** **(341 fixes: ① `modifyOutgoingDamage` now excludes `type:"skill"` / `_evaShadowSlash` payloads so 魔王千影杀 is no longer doubled by 撕裂伤口; ② 魔王名器 battle log writes `drawSignal.drawn` instead of the fixed discard count; ③ 迅捷螳螂刀 only honours the player manual marker when `mantisExtraPickable(state, actor, card)` holds — stale markers from reshuffled cards no longer break enemy-AI auto-sampling, and non-multi-target plays clear them.)** ⚔️【魔王名器】is an active relic skill card, once per play phase (`usedEvaMasterworkTurn`), discarding all `type:"consume"` hand cards with `showDiscard: true` (327 trail discipline), drawing the same count and resetting 淫气 to `intentMax`; greyed out by `blockedByHand` unless hand has consume cards and 淫气 is exhausted (317-style AI hijack prevention).
- **Safe split (316 discipline)**: 7 new zero-side-effect sources were created to stay under the 189-line limit — `data-tenri-eva-content.js`, `tenri-eva-core.js`, `tenri-eva-skill-effects.js`, `tenri-eva-cards.js`, `tenri-eva-ai.js`, `tenri-eva-skills.js` (strict forwarding aggregator), `tenri-eva-hooks.js`. The two skill-card dispatch blocks in `battle-combat.js` were moved **as a whole** into `battle-combat-skill-hooks.js` (193 → 188 lines); the aggregator throws if the same-bundle pakiki submodule is missing and forwards the cross-bundle eva hooks with optional chaining. Manifest order, strict forwarding and ≤189 lines are asserted by `check-tenri-eva-strict.js` A10/A11.
- **Assets**: portrait and BGM copied byte-for-byte from 研究所素材 (no compression / no transcoding), BGM added to the SHA256-verified uncompressed whitelist. Two 384×384 WebP card arts generated; `card-art` 63 → 65, `skill-art` still 0.
- Per the user rule from 329 onwards, **337 is local only**: pushing is decided by the user; no `git push` in this change.


### 338 revision (gate open / card intent audit)
- The institute gate is now officially open: `devLocked` / `devHint` removed, plus every trace of the 11-21 scaffold borrowing `GameDataRuinsSandCityEnemies`. The institute uses its own 7-enemy pool; `ruins_sand_city` keeps its 9-enemy pool with zero runtime overlap.
- 【大乱杀】 now pays 1 intent in its dedicated settlement branch (337 missed it); 【拳斗杀】 confirmed to pay 1 intent and grant armor equal to HP + block damage; 【魔王名器】 no longer requires an empty intent pool.


## 342 eva-mantis-reuse contract
- `BattleCardCleanup.clearPlayFlags` clears `_evaCounted`, `_evaTearLogged`,
  `_evaNoResponseLogged`, `_evaMantisLogged` at the end of every card play.
  Card objects are reused after a reshuffle, so these de-dup flags must not survive it.
- `BattleDamage.resolveDamageWithChain` passes the main resolution `amount` to
  `TenriEvaSkills.chainExtraTarget`; the extra target uses the same damage base as
  the primary target (magic-scaled slashes use magic, not a hard-coded attack stat).
- Mantis trigger battle log is emitted once per card play even for multi-hit slashes.
- Group kills (machine-gun sweep / meteor / rampage) still never chain.


## 343 eva-mantis-per-target-relic contract
- `BattleCombatAttackValues.applyTargetRules` is the single entry for target-bound
  slash modifiers (Holy Eagle Sword / Muramasa-type low-HP doubling). The attack flow
  passes the **unmodified** base amount through `hitTarget`, `lifecycle.damage` and
  `resolveDamageWithChain` as an optional 7th argument.
- `TenriEvaSkills.chainExtraTarget` re-runs that rule set for the extra target using
  the base amount; it must never reuse the primary target's final amount, which may
  already include a doubling that only applies to the primary target.
- Actor-bound relics and the uniform damage-resolution target checks are unaffected.
- Heroic (hell) Eva: 2400 HP / 150 ATK / 114 MAG / 156 SPD, both drop relics auto-equipped,
  real `BattleSetup.create` + `BattleAI.choose` + `useCard` chain verified.


## 344 eva-rampage response / speed-wing contract
- `evaRampage` (大乱杀) requires **one single-kill card + one 闪**, two different
  response types. `CardUtils.canRespondTo(slashAndDodge, ...)` accepts either type
  for a single card, so the pair must be validated at the response-chain level.
- `神速之翼` only converts a hand card into 闪; it can never produce a 杀.
  `BattleDamageResolution` must not start the wing when no kill-type response card
  exists (`wingNeedsKill`), and `BattleDodgeDeflect.autoDodge` must not use the wing
  as the second card when the first response is already a 闪 (`wingCanSupplyKill`).
- Double-dodge threats (`twoDodgesRequired` / `krowFemaleTarget`) still accept two
  converted 闪. Heroic mechanical_bull_king: 810 HP / 48 ATK / 36 MAG / 54 SPD,
  defenseSystem = maxHp, drop relics 格林机枪 + 霹雳之锤 auto-equipped.


## 345 slash-pool / monster-pool / queen-tail contracts
- `MieryulaSkills.slashPool` reads `GameData.cardCodex` (same array reference as
  `GameDataCards.cardCodex`); every registered `type:"slash"` card, including newly
  added ones, must appear in the picker and produce a full virtual card via
  `CardUtils.fromEntity`.
- `tenri_institute` and `ruins_sand_city` enemy pools are disjoint (7 vs 9 ids);
  `DungeonEnemyGroups.enemiesFor` must never cross-sample them for any node type.
- `女王之尾` applies only to physical single-target kills (`CardUtils.isPhysicalSingleKill`).
  Magic single-target kills (including 淫杀) must not trigger it. The 淫杀 card face
  must declare `magicDamage:true, scale:"magic", attackType:"magic"`, matching both
  `usePleasureKill` payload and `convertHappyToy` converted card; otherwise the card
  is misclassified as physical while its special settlement bypasses the attack-flow
  hooks, producing a half-triggered state.


## 347 merged-ghouls contracts (2026-12-03)
- The second institute boss `tenri_merged_ghouls` is female, type boss, base
  stats attack 37 / magic 34 / speed 52 / hp 440 / bloodlust 1 / hand limit 4,
  drawPerTurn 2 and initialDraw 2 (engine adds 2 / 4). All player-facing text
  uses `淫气`; the word `杀意` must not appear in new content.
- `六体女尸`: battleStart grants 5 `女体` marks; each time hp reaches 0 one mark
  is consumed and hp is restored to max (visualHp and death flags reset too).
  **348 revision**: the marks render as a dedicated `ghoul-bodies` cyan capsule
  badge showing `女体N` (full mark name + live count), refreshed 5→4→3→2→1
  after each prevent-death and removed at 0; the earlier `女N` two-character
  wording is historical. See `test-348-ghoul-bodies-badge-live.js` (9/9).
  `群尸齐攻`: an entity single-target kill makes each other living ally use one
  virtual kill of the same name; virtual copies must never retrigger it.
  `尸鬼飞袭`: prepare phase auto-targets the lowest-hp foe; the three outcomes
  are 0 / 1 / 2 x attack (wolf-raid style), per the user addendum, NOT 1/2/3.
- `大便` is the only status card that counts toward the hand limit. It is
  persistent (void:false, statusExpiresEndTurn:false), stored with the source
  attack snapshot, and triggers damage when it leaves the hand zone; it then
  goes to `consumed`. Rendered with a brown border and a `便` badge.
- `尸女乳房` is an active relic (once per play phase, discard 1 hand card,
  heal attack+magic); `尸女鬼淫手` makes entity-card damage pleasure-typed and
  all kills free of `淫气` cost via the shared `hasNoIntentCost` predicate.
- New logic lives in five small source files; `battle-combat.js` is still near
  the 189-line hard cap and must stay untouched. `battle-card-playability.js`
  was safely split in 378 (see the contract below) and is no longer at the cap.

## 378 hand-cost safe split contract
- `battle-card-playability-cost.js` is an IIFE singleton exporting exactly
  `needsSingleHand`, `needsHandChoice`, `canSelectHandCost`. It has zero
  factory-closure dependencies: only its own `standardSuits` set and the five
  call arguments (`actor`, `skillCard`, `candidate`, `battle`, `cardIndex`).
  `needsHandChoice` depends on `needsSingleHand` from the same moved group.
- `battle-card-playability.js` keeps only a missing-module guard with an
  explicit throw and one strict destructure. All 11 exports and the three
  signatures are unchanged. `hasVisibleHand`, `blockedByBattle`,
  `timeStopTable()`, `mieryulaSkillsRegistry()` and `blockedByHand` stay in the
  main factory — they are not part of this group and must not be moved.
- Assembly order in `tools/publish-bundles.json` (`battle-rules`): registries <
  cost < hand < playability < targeting. Putting cost before hand preserves the
  317 H5 adjacency assertion (hand immediately before playability).
- Verified by `check-safe-split.js` J1~J10 (2880-case inlined vs split vs
  second-factory equivalence, 6 REVERT cases) and
  `test-playability-cost-live.js` (9 checks on the real publish bundle).
- Inlined-equivalence checks are self-referential: the "unsplit" version is
  built from the current submodule source, so a miscopied predicate makes both
  sides wrong together and the comparison stays green. J10 therefore pins the
  SHA256 of the pre-split function group (a fixed constant, not a live git HEAD
  read) and REVERT `costBodyDrift` proves it turns red on a one-character drift.
  Independent post-split audit also compared 48384 cases against the original
  HEAD source in both a Node vm and the real publish bundle: zero differences.

## 379 pointer-line contract

- The **only** pre-play line is the pointer line drawn *after* the player has
  actually designated a target (click / drag-drop): `BattleEffects.choose →
  sync` reads only `pendingTargetUids` / `pendingTargetUid`, filters the actor's
  own uid, and draws one line per designated target. Switching targets redraws;
  `clearTarget` removes both pending state and lines; moving the pointer away
  keeps the line (San Guo Sha style, unlike a hover preview).
- `battle-action-target-bindings.js` no longer registers `onpointerenter` /
  `onpointerleave`; `previewTarget` / `clearTargetPreview` are deleted entirely
  (no dead code). The click `onclick` binding is unchanged.
- `BattleEffects.sync` must not call `BattleEffectPlay.groupTargetUids`:
  that was the selection-state group preview which drew all-enemy lines before
  any target existed (machine-gun sweep, meteor kill, demon invasion, grand
  melee, and Carlos's crazy shooting conversion). Group lines are still drawn
  at play time by `BattleEffectPlay.playCard` / `groupTargetUids` and by the
  334/373 `targetLine` animation events; those assets are untouched.
- Verified by `check-379-pointer-line.js` (source contracts + 5 REVERT cases)
  and `test-379-pointer-line-live.js` (16 checks on the real publish bundle:
  whole-card selection matrix, pointer events, click/switch/multi/self/cancel,
  retained flight and skill lines, zero JS errors).

## 380 pointer-line origin

- The pointer line starts at **the acting unit's own portrait**
  (`unitArt(actor.uid)`), like the arrow from a player's own general card in
  San Guo Sha. `BattleEffects.sync` computes `origin = unitArt(actor?.uid) ||
  card` once and uses `center(origin)` for all four drawing paths (single,
  multi-target, `setLines` group of chosen targets, combo main line). No
  `center(card)` remains in `sync`; the fallback only covers a not-yet-rendered
  portrait DOM.
- **Not changed**: `BattleEffectPlay.playCard` still computes
  `from = actor.side === "ally" ? card || unitArt(actor.uid) : ...` — that is the
  played card's flight animation, not a designation pointer line. The 334/373
  `BattleEffectTargetLine` handler already starts at `unitArt(event.uid)`.
- Verified by `check-379-pointer-line.js` B6 + C4 (REVERT `cardOrigin` and
  `flightOrigin` turn precisely red) and `test-379-pointer-line-live.js`
  `03c / 06 / 06b / 07 / 08 / 09` (every line's `style.left/top` equals the
  acting portrait center within 6px across the whole card matrix, and the
  selected card icon center is clearly far away).

## 381 retrospective contracts (371 / 372 / 373 / 376)

Retroactive additions for behaviour contracts implemented in 371~376 but not
written here at the time. Every historical `## NNN ... contract` section above
keeps its original text; the rules below are the current ones.

- **371 bounty node groups**: `DungeonEvents.applyBountyTargets` uses
  `DungeonEnemyGroups.bossGroup / eliteGroup`, a mapping independent of
  `enemiesFor`. Both institute bosses (夏娃 solo /
  无垢+被合体少女+无垢 trio) and both elites (杰明 solo /
  防爆+帕琦琦+突击 trio) have explicit fixed groups. Never fall back to
  `sample(pool)` — the generic `["mecha_minotaur", boss.id, "skeleton_patrol"]`
  ids are outside the institute pool and silently produce wrong mixes.
  Verified by `check-bounty-groups.js` (24/24) and
  `check-371-tenri-bounty-fixed-strict.js` (7/7).
- **372 discard flight**: see the revision note under 327. Every hand-card
  discard must emit `discardBatch` or `burnCard`; `showDiscard: true` alone
  is insufficient. The institute has 8 own monsters (4 normal / 2 elite /
  2 boss), zero overlap with the 9 ruins monsters.
- **373 skill activation target lines**: see the revision note under 334.
  Audit by `BattleLines.skill` invocation-name diff plus the three blind
  categories, not by scanning `type:"skill"` damage payloads only.
- **376 time-stop ownership + bond tasks**: time-stop guards must check the
  **skill owner** (the enemy whose passive fires during another unit's turn),
  not the currently acting unit; `tenri-jamin-combat.js` (2 sites) and
  `tenri-pakiki-combat.js` (4 sites) now do so, with marks deferred to the next
  turn and normal institute passives unaffected. A bond task completes only
  when `run.complete`, `task.missionId === run.missionId`, and the character is
  in both `run.party` and `run.activeParty` — **not** on clearing any dungeon.
  All 5 dungeons can host bond tasks once unlocked; the bond pool is unlocked
  characters only (34 in `GameData.characters`). See
  `check-bounty-bond-timestop.js` (24/24) and `test-timestop-tenri-live.js`.
- **381 document-sync discipline**: when a behaviour changes, re-scan old
  specs, source comments, historical entries and this memory. Historical facts
  keep their original text plus an appended revision note; current contracts
  are rewritten in place. Never delete `## NNN ... contract` anchors or other
  strings asserted by guardrail scripts (25~30 tools read these documents).

## 382 noa charm / carrier reinforce bugfix contract

- **Noa charm discard is a hard gate, not a UI hint.** While
  `battle.noaCharmDiscard` is set, hand cards are intentionally rendered
  **without** the `disabled` class so they can be picked for discarding. Every
  play path must therefore refuse to play: `BattleSystem.playSelectedCard`
  returns `false` at its entry (covers click, double click, drag-drop, skill
  bar and the confirm button), and `bindCardDrag`, `handleCardDoubleClick`,
  `quickPlayTargetless` and `bindSkills` each guard on `noaCharmDiscard` so no
  ghost, selection or target line is left behind. `NoaCharmSkills.balanceHand`
  no longer returns immediately on a pending charm discard: it recomputes
  `countedHand - limitOf`, cancels the prompt (clearing `discardPick` and
  restoring the end-play button) when the hand is back within the limit, and
  otherwise refreshes `need` to `min(overflow, discardableCards)` so the
  confirmation can never demand more cards than exist. A stale `need` plus a
  discard-only control bar is exactly the reported "cannot play, cannot end
  turn" deadlock.
- **Reinforcement pays per revived ally.** `RuinsElitePrepareSkills.reinforce`
  revives only `max(1, floor(hp / ceil(maxHp * 0.1)))` of the fallen allies —
  at 10% HP that is one ally, not all three — and logs the remainder that stay
  dead ("剩余N名因生命值不足未能复活"). The carrier's self-damage is
  `revived.length * per`, not `dead.length * per`. Full-HP behaviour is
  unchanged: all dead allies revive and the carrier loses 10% per ally. When
  the cost kills the carrier, it must call `BattleSystem.checkDefeat` and
  `checkEnd` explicitly; clamping `hp` to 0 without the normal defeat/end
  pipeline leaves `activeUid` on a dead unit, the prepare phase unfinished and
  the victory settlement without consistent state (the reported unclickable
  continue button). Self-damage skills that can kill their owner must always
  close through the normal defeat/end path.
- Guardrails: `check-382-bugfixes.js` (source contracts + REVERT matrix),
  `test-382-noa-charm-drag-live.js` (real pointer drag, pick-and-confirm,
  end-turn, auto-cancel) and `test-382-carrier-reinforce-live.js` (10% HP and
  full-HP paths, real victory button click). The two fix notes are appended to
  the existing 2026-12-03 notice entry; the notice stays at 149 lines.

## 383 skill-card flight removal contract

- Skill cards never produce a flying-card animation. They keep only the
  pointer line (target line) drawn from the acting unit's own avatar.
- Shared predicate: `BattleEffectCardDOM.isSkillFlightCard(card)` is true for
  `!card.virtual && !card.convertedFrom && (card._skill || card.skillName || card.type === "skill")`.
  Virtual cards produced by skills ("treat as using a slash") and converted
  cards are **not** skill cards and keep their flight animation.
- Four guards: (1) `BattleCardAnimationEvents.queueTurnTrailExit` excludes
  skill-card snapshots at the source — the played trail still stores them for
  the battle log and save data, but they must not be flown out at turn-end
  cleanup; (2) `BattleEffectCardMotion` wraps all four batch-flight entries
  with `stripSkillFlightCards`; (3) `burnCard` / `trailExit` skip skill cards
  explicitly while keeping trail cleanup and renderStep; (4) `playCard`,
  `enemyPlay` and `virtualPlay` use the same predicate for single-card flights.
- Never remove the `targetLine` event dispatch, `BattleTargetLine.record`, or
  `BattleEffects.choose` / `sync`. Those are the only visuals a skill keeps.
- Guardrails: `check-383-skill-flight.js` (19 checks, 6 REVERT groups) and
  `test-383-skill-flight-live.js` (14 real-browser checks).


## 384 one-shot group designation contract

- The canonical "designate all enemies at once" pattern is 【机枪扫杀】/ `BattleCardSpecials.sweepDamage`: at play time take the surviving enemy uids into an **array** in both `allTargets` and `targetUids`, push one group `virtualPlay` animation event with that array, and resolve each foe with `nextTargetIndex` plus `BattleReactionQueue.captureHitContinuation` so a popup (e.g. 半魅魔血) cannot swallow the remaining targets. A boolean `allTargets: true` or a plain `foes.forEach` is **not** one-shot designation (`BattleTargetLine.groupUids` only reads arrays).
- 【大乱杀】 (`evaRampage`) and 【魔王千影杀】 now follow this contract. Rampage keeps `attack + magic` compound damage, 1 intent, and the "one single 【杀】 + one 闪" response rule; the shadow slash keeps `ignoreResponse` / `skipDamageModify` and resolves `count` whole-group waves (each wave hits every living foe once) instead of chaining `count` hits per foe.
- 【尸女乳房】 active relic: the boss-specific AI gate (HP below max, once per play phase, discardable hand card) must also be enforced in `BattleAISkillEvaluation.skillScore`, because the generic relic `skillMove` scores every `targetless` card at 60 and otherwise re-issues the breast decision at full HP or after the phase limit has been consumed. `TenriGhoulCards.useBreast` also refuses to activate at full HP (healCap would be 0 and a card would be discarded for nothing).


## 385/386 group damage continuation & selection contracts

- **No naked AOE loops**: any effect that damages several targets must not call `damage`/`directDamage` from a plain `forEach`/`for` loop. While a受击 popup (e.g. 半魅魔血) holds `battle.locked`, those calls return `hpLoss:0` and every remaining target/segment is silently lost. Use one of: `BattleCardSpecials.sweepDamage` (uid array + one group event + `captureHitContinuation`), `BattleReactionQueue.enqueue` + `flush` (remaining actions stay queued until `resumeInterruptedActions` resumes), or a dedicated `*Resume` state (`ghoulSwarmResume`, `crazySlaughterResume`). Covered: 机枪扫杀/枪林弹雨/流星杀/魔王军入侵, 大乱杀, 魔王千影杀, 离子导弹, 火龙火箭筒, 群尸齐攻, 重火力支援, 巨蛋演出, 锁魂镰刀, 淫气改造, 终焉鬼影斩, 无限暗刃, 狂热机枪, 终焉回旋斩, 鲨影鱼雷, 机尾机枪, 刺弹爆炸, 自爆倒计时. `check-386-glove-transfer-aoe.js` C5 scans the whole source tree for regressions. Validation is split: card-pool AOE cards use a real 半魅魔血 hand-off popup (26/26); pure `type:"skill"` payloads by design do not trigger card-damage hit skills, so nine skill-type AOE effects are interrupted by the real `BattleCounterTriggers.open/resolve` popup instead (27/27).
- **Cost-card selection**: 【尸女乳房】 and 【淫技技师手套】 both use the cost-card selection state; their settlement must consume the card returned by `api.selectedHand(state, actor)` and only fall back to the first visible card for AI / no-selection paths. The glove converts a red card into 【淫杀】 against an enemy, so `keepTarget` in `battle-combat-targeting.js` includes `pakikiGlove` — otherwise the selection state defaults the target to the actor itself. The two standalone `needsHandChoice` copies deliberately omit `pakikiGlove` (no auto-play on card click, no self-target).
- **次元转移**: `transferSlash` requires at least two living enemies (with a single enemy the only possible target is the damage source itself, so the skill does not trigger). `resolveDimensionTransfer`, `tryDimensionTransfer` and `GameUIBattleTargeting.prepareTargetReady` all exclude `actorUid`, so the black card can never designate the damage source as the transfer target.

- **387 mantis second-click & chained-target continuation**: after the player picks a main target plus the extra target for 【迅捷螳螂刀】, clicking any already-picked target again (including the second enemy) must commit the card; only `pickedTargets[0] === targetUid` was accepted before, so the second click toggled the extra target off instead. `chooseTarget` keeps its toggle for drag/API paths, but DOM re-clicks are intercepted earlier in `battle-action-selection.js`. Any chain fired from the damage outlet (`chainExtraTarget`, `chainAfterResolution`) must check `battle.locked` before damaging the extra target: a hit popup from the main resolution sets `locked` and the damage entry returns `hpLoss:0` silently, with no queue/resume state to recover. Enqueue a `damageAction` while locked and let `resumeInterruptedActions → flush` replay it after unlock; keep the synchronous call when not locked. Guarded by `check-387-mantis-second-click-resume.js` (4 REVERT groups) and `test-387-mantis-second-click-resume-live.js` (19 checks, including a real 半魅魔血 hand-off popup). The 【淫技技师手套】 question "does the player pick a card?" was re-verified by `test-387-glove-player-pick-card-live.js` (12 checks, real DOM clicks): picking the first red card consumes ♥红桃牌A, picking the second consumes ♦方块牌B (never a silent fallback to the first), black cards are not selectable, clicking a hand card does not auto-fire, confirming with no pick does nothing, and the selection state never defaults the target to the actor. The card codex "source" labels were fixed in 388: the ten Ruins Sand City drops now resolve enemy ids through a local `ruinsEnemyNames` map in `data-ruins-content.js` (the registration IIFE runs before `data-world.js` assembles `GameData.enemies`), and 【双重打杀】/【暴走杀】 now read 水下列车·鱼人武士安倍麦克. Guarded by `check-388-card-codex-source.js` and `test-388-card-codex-source-live.js`. The 389 pass fixed two 斯安威斯坦 extra-turn bugs: the insert-into-roundOrder extra turn produces a legitimate consecutive duplicate uid, so `BattleSaveCheckpointValidation.validOrder` now accepts duplicates only when each uid occupies one contiguous span (interleaved/unknown/bloated orders still rejected); and the extra-turn marker is bound to `roundNo` via `tenriEvaExtraRoundNo`, so a stale marker from a skipped/dead/loaded extra turn no longer swallows the next round's extra turn or wrongly suppresses responses in the main turn. Guarded by `check-389-eva-extra-turn.js` and `test-389-eva-extra-turn-live.js`. The 390 pass set 【魔王千影杀】 to fire once per round, only in the main turn end phase: `isExtraTurn` (bound via `tenriEvaExtraRoundNo`) plus `evaShadowRoundNo` gate it, and extra-turn slash counts are cleared without carrying into the next round. The save-test fixture `battle-resume-save-fixtures.js` now loads `noa-charm-discard.js` / `noa-charm-skills.js` so `BattleTurnInput.enterPlayPhase` no longer returns early after a checkpoint restore. 群尸齐攻 virtual kills stay physical; the pleasure FX belongs to the boss entity main slash under 【尸女鬼淫手】. Guarded by `check-390-eva-shadow-once.js` and `test-390-eva-shadow-once-live.js`. The 391 pass fixed 【魔王千影杀】 firing on turns with zero 【杀】 plays: `evaSlashThisTurn` is now cleared unconditionally in `BattleTurnState.resetBeginTurn`, matching every other per-turn counter, because the end phase can be skipped entirely by time stop, death, or a lost suspended prompt. `afterCardPlayed` now rejects `type:"skill"` / `_evaShadowSlash` damage payloads, which `isKill` used to miscount by name suffix. No separate round-number counter: legacy 337/343 live fixtures assign the counter directly. Guarded by `check-391-eva-shadow-leak.js` and `test-391-eva-shadow-leak-live.js`.

- **393 carrier reinforce settlement**: when 【增援部队】 (armored carrier) pays its own 10% HP cost and dies, the skill must run `checkDefeat + checkEnd` first and must **not** push an `hp-loss` float for the dead caster. `pendingFatalAnim` treats any `float(damage|hp-loss)` pointing at an `hp<=0` unit in `animQueue` as an unfinished death animation, and both `checkDefeat` and `checkEnd` return early on it; a revived teammate still being alive means the victory check is deferred until that teammate is killed, and the stale float blocks it forever (no victory screen, "continue" unclickable). The HP-loss figure is already in the battle log and death greying is driven by `hp<=0`, so the float is only kept when the caster survives. Full AOE × half-succubus-blood continuation audit: 5 entity AOE cards 26/26, virtual-card and `useVirtualKill` forms 42/42, no dropped targets.

- **394 ghoul swarm share defer**: 【群尸齐攻】 drives its N virtual kills inside `beforeKillTargeted` (`prepareSlash`), i.e. **before** the triggering entity slash resolves. If the first virtual hit triggers 【半魅魔血】, `activateShare` sets `battle.locked` synchronously and `battle-combat-attack-flow.js` `if (checkDefeat || battle.locked) return` drops the caster's own slash entirely; the 385 `ghoulSwarmResume` only replays the remaining mates, never the main slash. Measured 2/3/4 mates: 12/18/24 damage instead of 18/24/30. Both the main loop and the resume chain must set `battle._deferSharePrompts = true` (same pattern as 【百眼魅魔】), clear it in `finally`, and then call `scheduleDeferredShares` which uses `HoshinoKaiichiShareQueue(deps).scheduleShare(state)` (setTimeout 0). **Do not** call `activateShare` immediately in `finally` (it re-locks and drops the main slash again) and **do not** leave the defer flag into the next macro task (the queued `activateShare` would be rejected and all prompts lost). 【心血之咒】 never sets `battle.locked`, so 2/3/4 mates resolve fully with N+1 triggers; it is the control group, not a bug. Static guard `check-394-ghoul-swarm-share.js` + live 42/42 (`test-394-ghoul-swarm-share-live.js`, real DOM clicks).

- **395 carrier dungeon continue**: any skill that writes `unit.hp` directly (typically 【增援部队】's 10% HP cost) bypasses `damage` / `directDamage`, so it never appends to `battle.defeatedEnemyIds`. `ServerCore.settleDungeon` requires the defeated id list to be **exactly equal** to `node.enemies` in both directions; a missing `armored_carrier` rejects the settlement, `completeBattle` returns false, `finishBattle` reopens the victory screen with "副本结算失败，请在胜利界面重试。", and clicking 「继续探索」 never returns to the dungeon map. The same missing id also drops first-elite-clear unlocks (物资私分 / 枪林弹雨). `battle-session-settlement.finishBattle` now calls `syncDefeatedEnemies(battle)` on the win branch before the `pendingVictory` check, using the exact same guard as `lifecycle.markDefeated` (enemy side, `hp <= 0`, has `id`, not `pendingRevival`, deduped), covering every direct-HP-loss kill path. Note 393 fixed the victory screen not appearing (no `hp-loss` float for the dead caster); 395 fixes the **post-click** dungeon settlement. Guard `check-395-carrier-dungeon-continue.js` + live 19/19 (`test-395-carrier-dungeon-continue-live.js`, real sortie / node click / DOM click).

- 2026-12-07 400 follow-up (butler manual / bond tasks / safe split / codex): both chains are
  fully data-driven (`state.chars = GameData.characters.map(...)`, `heroList` reads the template
  list, `bondTask` filters `!character.locked`), so no per-character whitelist exists; live
  regression `test-400-butler-bond-live.js` covers lock/unlock, save repair, completion, fallen
  failure and zero JS errors (12/12). Seven stale 400/338 fixtures were synced (34 heroes -> 35,
  4 dungeons/21 cells -> 5 dungeons/26 cells). 316 safe split moved the feat-record group from
  `butler-manual-progress.js` (180 -> 144 lines by `line-count.js`; 143 by `wc -l`) into
  the new `butler-manual-feats.js` (54 lines; 53 by `wc -l`);
  the main module forwards all 20 exports and throws when the sub-module is missing, and ten vm
  fixtures plus the bundle manifest, runtime globals and `check-split-assembly.js` were updated.
  The codex now lists Roman in the fixed genealogy with `mother: "普雷希"`.
- 2026-12-07 400 follow-up (unlock click + growth): ADV unlock stories need
  three pieces, not two: `buttonAttribute` in the view, `complete()` on the
  server, AND a matching `bind("[data-...-complete]", window.completeXxxEvent)`
  in `app-hall-bindings.js` plus a `runtime-globals.js` registration. Roman's
  `data-roman-nursery-unlock-complete` was missing the binding: the dialog and
  button rendered, but clicking did nothing, `romanNurseryUnlocked` was never
  written and the nursery never offered him. `check-400-roman.js` F1 now
  collects all 26 `-complete` selectors across `src/original` and asserts each
  has a bind entry. Roman also received a dedicated growth profile
  `{ maxHp: 280, attack: 82, magic: 16, speed: 51 }` instead of falling back
  to the generic `{234,38,39,20}`; at level 25 (x1.3) his stats are
  439 / 112 / 22 / 70. `test-all-stats-integer.js` uses
  `growthEntries.length === chars.length + 1` because its FILES load only the
  34 historical data sources.
- 2026-12-07 400 follow-up 2 (three real bugs): `romanRagePicker` was missing
  from all three transient-state registries (`store-compact.js`
  `transientStateKeys`, `BattleTurnState.cleanupPrompts`, and the checkpoint
  `blockingKeys`), so a save/load left it behind and `playPhaseStart` silently
  skipped Blood Rage on every later Roman turn. The end-phase `clearRageBonus`
  sat inside `steps`, which time-stop empties, leaving a +8 intent cap and a
  9/1 intent display; it now runs unconditionally after all steps finish and
  `resetBeginTurn` clamps intent to the base cap. Finally, `淫杀` (Pleasure
  Kill) calls `BattleSystem.damage` directly and bypassed the attack flow, so
  饮欲而战 never fired even though `CardUtils.isEntityKillCard` accepts it;
  `resolveDamage` now calls `RomanSkills.resolveDirectDrink` once and skips
  cards already marked (no double x2). Live checks cover real DOM clicks on
  all four options / decline / disabled options, end-phase clearing including
  time-stop, save/load re-arming, and the direct-damage path.
- 2026-12-07 400 follow-up 3 (four more gaps + Queen Decree residue audit):
  `romanRagePicker` was also missing from `AppRuntimeRecovery.blockingBattleKeys`
  and `BattleCounterTriggers.hasPromptLock`, and `hasPromptLock` was never
  exported at all (the two `tenri-pakiki-cards.js` call sites silently got
  `undefined`), so an error-recovery or a concurrent picker resolution could
  clear `battle.locked` while the Blood Rage prompt was still up, letting the
  player play hand cards. Both registries now include it and the method is
  exported. `战斗之勇` (Battle Courage) was queued only in `prepareSlash`, so
  direct-damage entity kills such as `淫杀` showed the skill text but never
  drew; `resolveDamage` now queues it once from the unified chain (idempotent
  via `card.battleCourageDone`). Multi-segment direct damage on one card used
  to double only the first hit; `modifySlashDamage` now stamps
  `_romanFlowDoubled` so `resolveDirectDrink` can tell "attack flow owns the
  doubling" from "direct path owns it", and every segment doubles exactly once
  with a single log line. `准备杀戮` no longer awakens on a zero-damage hit
  against an already-dead target. Separately, a dedicated live audit of
  `兽女王之命` (Queen Decree) over two real turns confirms the extra turn
  granted to a different ally leaves no `skipPlayPhase`/`skipPlayReason`
  residue on that ally, all five battle-level one-shot keys are cleared at
  the extra turn start, Gerda's skip tag never leaks into the ally's hand
  panel, `roundOrder` is untouched, and both save-compaction and stable
  checkpoints strip every key.
- 2026-12-07 400 follow-up 4 (Battle Courage, all kill cards): the
  `queueBattleCourage` call added to `resolveDamage` in follow-up 3 made
  multi-target kill cards (`大乱杀`, `魔之连杀`) push two `battleCourage`
  events, because chain payloads are freshly spread objects that do not carry
  the original card's `battleCourageDone`. The call was removed from the damage
  chain and consolidated into the single `useCard` success exit, using the
  original card instance (via `BattleCardSpecials.queueDirectCourage`, which
  also supplies a fallback target for targetless cards). This also fixes two
  pre-existing gaps: `与我一战` is explicitly named in the skill text and in
  `queueBattleCourage`'s predicate but was never passed to it from any call
  site, so it never triggered; and `battleCourageDone` had no cleanup point at
  all, so a kill card reshuffled and drawn again stayed permanently flagged
  and never triggered again. `BattleCardCleanup.clearPlayFlags` now deletes it.
  A dedicated live test walks all 24 entity kill cards through real `useCard`
  and asserts exactly one trigger each, while converted kills trigger, virtual
  kills and time-stopped actors do not, and event consumption really draws one
  card and restores 1 intent when that card is a kill.
- 2026-12-07 400 follow-up 5 (time-stop guard + new dated notice entry):
  `RomanSkills.awaken` and `battleStart` now check `stopped(unit)` so a
  time-stopped Roman does not awaken from 普雷希's battle-start shortcut, and
  `chooseRage` re-checks `stopped(unit)` when the four-tier picker was already
  suspended before time stop was applied (clearing both `romanRagePicker` and
  `battle.locked` so no unsolvable dialog remains). The update notice now has
  a new first section titled `2026年12月7日 · 今日更新` carrying the full Roman
  character; the 12月3日 section is demoted to second and its previously
  merged 400 paragraphs moved out. `update-notice.js` `latest` is the single
  date source (`2026.12.07`). The recent-notice file stays at 150 lines.
- 2026-12-07 400 follow-up 6 (battle-loading BGM must not fall back to hall):
  every battle entry calls `GameBGM.primeBattle(battleTrack(...))` before setting
  `state.view = "battleLoading"`; `bgm.js` used to treat every non-`battle` view
  as hall and switched BGM back to `villa.ogg` during loading, so players heard
  the hall theme at battle start (worst with 罗曼 + 普雷希 because the
  battle-start awakening and portrait preload make the loading window longer).
  `primeBattle` now records `primedBattle`, `keyFor` keeps that track (or the
  current one) for `battleLoading`, and `update` clears the marker when the
  loading view ends; `battleBgm` still takes over once the battle starts.
  Real-browser `Audio.src` hook verifies no hall theme from click to battle.
- 2026-12-07 400 follow-up 7 (deleted-resource assertions + hundred-eyes continuation):
  the four root-level redundant portrait files deleted in follow-up 5 are now
  first-class assertions, not just a deletion: `tools/deleted-arts-400.json`
  records each old path / blob SHA / size, its kept in-game WEBP counterpart,
  and whether it was an exact duplicate blob (3 files) or the 508 KB PNG
  already transcoded into a 201 KB WEBP (1 file). `check-400-roman.js` K1~K5
  assert: old paths absent, four in-game arts present and byte-exact, zero
  source / manifest / resource-checker references to old names, receipts and
  the release-package verifier in agreement; REVERT groups flip each assertion
  red. `RuinsWithererSkills.endTurn` now records remaining ally uids into
  `battle.hundredEyesResume` when any prompt sets `battle.locked` mid-drive,
  `fireHundredEyes` refuses to log a virtual kill while locked, and
  `resumeInterruptedActions` replays the remaining virtual kills before the
  share queue (registered in compact / checkpoint / cleanup tables). The
  end-turn driver now only calls `scheduleShare` instead of synchronously
  activating a share prompt (394 discipline). The BGM fix gained a real
  dungeon `ruins_sand_city` entry with 普雷希 in the party (R4).
- 2026-12-08 401 lossless WebP conversion + queen-decree extra-turn audit:
  the eight `tenri-enemies/*.png` portraits were re-encoded to lossless WebP
  (Pillow method 6). Each file was decoded back and its RGBA bytes/size
  verified byte-identical (`tools/replaced-arts-401.json` records old/new
  blob SHA, pixel SHA, size and the 485,917 B / 0.46 MiB saving); all
  source/data-table/guard references now point at the new `.webp` names.
  The three SHA256-whitelisted uncompressed source BGM files are untouched.
  `check-400-roman.js` M1~M6 assert the replacement with 6 REVERT groups.
  A real-browser audit (`test-401-queen-decree-extra-turn-skills-live.js`,
  14/14) confirms a teammate granted an extra turn by 兽女王之命 can still
  use active skills, active relic skills and prepare-phase relics; the
  only "cannot click" window is the prepare-phase animation while
  `battle.phase === 3`, which applies to every turn, not just extra ones.
- 2026-12-08 401 save migration (R2 verified, no migration code needed):
  A 433-era mid-battle save with Roman's old draw bonus (`3`/`2`), a
  valid `saveEpoch:2` and a legal stable checkpoint marker + `checkpointPiles`
  was loaded through the real `GameStore.load()` -> `inspectCopy` ->
  `GameStoreMigrations.migrate` -> `BattleSaveCheckpoint.restore` chain in a
  browser (`tools/test-401-roman-save-migration-live.js`, 10/10, zero JS
  errors). Out-of-battle `state.chars` is always rebuilt from
  `GameData.characters.map(...)` + `applyProgression(character, template)`,
  and every write path goes through `compactSaveData`, whose
  `compactCharacter` stores only `{id,locked,level,exp,hp,enhance}` - no
  `stats`. Roman therefore reads back as `drawPerTurn:1` / `initialDraw:1`
  (3 per turn / 5 opening), with no legacy value to migrate; the
  `Math.max(template.drawPerTurn, ...)` guard runs *after*
  `applyProgression` and reads the recomputed template value. Saves from
  before Roman existed also gain him at the new values. The checkpoint
  restores piles and clears transient state only: an in-progress battle
  keeps its opening `unit.stats` snapshot (Roman draws 5 / 6 for that
  battle), which is intended turn-based behaviour, not a bug - the next
  battle uses the new values. `saveEpoch` stays 2, so 433 and 439 saves
  are mutually compatible. `check-400-roman.js` O1~O5 plus four REVERT
  groups lock these source-level invariants. Any future *downward* stat
  bonus adjustment must ship a matching old-save mid-battle live test.

- 2026-12-08 401 roman draw adjustment + 401 lossless WebP pixel audit:
  Roman's draw bonus changed from `drawPerTurn: 3` / `initialDraw: 2`
  (base 2+3 / 4+2) to `1` / `1` (base 2+1 / 4+1, i.e. 3 cards per
  turn and 5 opening cards); the runtime formulas `4 + initialDraw` /
  `2 + drawPerTurn` are untouched. `test-401-roman-draw-live.js` verifies
  real `BattleSystem.draw` results in a browser; `check-400-roman.js`
  N1~N4 assert it with REVERT groups. The eight lossless WebP portraits
  were audited three ways: manifest self-consistency, Pillow full decode
  with RGBA SHA256 byte-identical to the old PNGs (VP8L, no lossy VP8
  chunk), and real-browser `img.decode()` + dimension + data-table
  reference checks. Zero corruption; the three SHA256-whitelisted
  uncompressed source BGM files are still byte-identical.
- 2026-12-06 400 Roman (pure-blood prince): new playable male character in
  `src/original/data-roman.js`, merged into `GameDataCharacters` by
  `data-characters.js`. Level-0 stats attack 5 / magic 1 / speed 4 / maxHp 75 /
  bloodlust 1 / handLimit 4; `drawPerTurn: 1` and `initialDraw: 1` are the
  additive values N (engine resolves 2+N / 4+N), matching the user draft
  "base 2+1 / base 4+1" (401 balance adjustment). Player-visible text uses 淫气, never the old 杀意.
  Skills: 血之狂暴 (⚔️ non-locked, 402 rework: at play-phase start, if hp is
  full you may lose 50% of CURRENT hp, discard all non-【杀】 hand cards, gain
  +X bloodlust cap this turn and reset intent, where X is the number of 【杀】
  cards kept this way; disabled while hp is not full and re-enabled on the next
  render once hp is back to full; player may decline);
  饮欲而战 (⭐ locked, entity slash damage x2 and unresponsive when visible
  hand count < hand limit, marked on the card at target designation so clean()
  strips it); 准备杀戮 (💰 awakening, gains the existing 战斗之勇 +
  嗜血杀戮 skill effects after killing an enemy, or immediately at battle start
  when 普雷希 is in the party). Awakening swaps `unit.art` to the slaughter
  portrait, or the special-skin slaughter portrait when a `specialIllustration`
  skin is equipped; only battle units are mutated, never `state.chars` (286
  archive-pollution rule). Unlock: first defeat of `tenri_eva` triggers a
  10-line hall dialogue (`roman-unlock-events.js`), then nursery exchange for
  120 essence; `roman_nursery` is registered in UnlockEventProgress /
  LocalCoreEventOps / LocalCoreCharacter. Bond tasks and butler-manual hero
  roster pick the character up automatically from `state.chars` /
  `GameData.characters`. Runtime lives in `roman-skills.js`; hooks are wired
  into battleStart, the four playPhaseStart bypasses, beforeKillTargeted,
  modifyAttackAmount, suppressesResponse, afterDamage, endTurn and
  resetBeginTurn. Live regression caught and fixed three issues: the rage picker
  was blocked by `.battle-locked` (added `battle.romanRagePicker` to `handSharing`
  in `ui-battle-scene.js`), 嗜血杀戮 was hard-coded to `actor.ref === "luka"` so
  Roman had the skill text but no effect (now also `hasSkill(actor, "嗜血杀戮")`,
  Luka behavior regression-tested), and `_romanBloodDrink` is cleared by
  `BattleCardCleanup.clearPlayFlags` so a reshuffled card cannot keep the buff.
  `playPhaseStart` only opens the picker for the ally side.
- 2026-12-08 402 blood rage rework (canonical, user draft): the ⚔️ 血之狂暴
  skill is rebuilt from the 400 four-option self-loss into a single
  non-locked option at play-phase start, gated on FULL hp: lose 50% of
  CURRENT hp, discard all non-【杀】 hand cards (kept cards go through
  `CardUtils.isKillCard`), then gain +X bloodlust cap this turn and reset
  intent, where X is the number of 【杀】 cards actually kept AFTER the
  discard, not the pre-discard preview. Player-visible term is 淫气, never
  the draft's 杀意. The prompt text is rewritten for the new mechanic; the
  activate button is disabled while hp is not full and re-enabled on the
  next render once hp is restored to full — `rageOptionState(unit)` reads
  live hp on every render, never a snapshot, and `chooseRage` re-checks the
  full-hp gate at settlement so a greyed button cannot be bypassed.
  Supplementary UI notes (rewrite / greying / un-greying) are NOT written
  into the in-game skill description (§322). The 399 description-style
  whitelist becomes a name→prefix map (狂战意志 → 锁定技, 血之狂暴 →
  非锁定技). Reserved unchanged: the battle line, the 400 picker five
  cleanup registrations, begin/end turn cap clearing and the time-stop
  guard. New live spec `tools/test-402-blood-rage-rework-live.js`; five 400
  live specs retargeted; `check-400-roman.js` P1~P10 + REVERT groups;
  docs/03, the notice (same 2026-12-07 period, still 150 lines), AGENTS
  and 开发日记 §402 synced. Supplementary notes stay out of the game.
- 2026-12-08 402 wrap-up (safe split + two real BUGs + discard preview):
  `roman-skills.js` hit the 189-line hard cap, so the blood-rage logic was
  moved to `src/original/roman-rage.js` following the 378 split discipline —
  the child is listed before the aggregator in `tools/publish-bundles.json`,
  registered in `runtime-globals.js` as `RomanRage`, covered by a
  `dep → dependent` rule in `check-test-module-deps.js`, and a missing child
  throws explicitly in the aggregator; the three public entry points stay
  same-name forwards, so no caller changed. Two real BUGs found by live
  review: (1) full-hp gating compared raw `unit.hp`, so an IEEE754 tail such
  as `74.99999999999999` greyed out a visually full-health Roman — now both
  sides go through `BattleHpValue.maxHp/hp` (clean to 2 decimals) and the
  loss is written back via `BattleHpValue.applyDamage`; (2) discarded cards
  were pushed straight into the pile, but `BattleCards.put` only calls
  `revertConvertedCopy`, never `CardUtils.clean`, so `_romanBloodDrink` /
  `battleCourageDone` survived into the discard pile and revived after a
  reshuffle (wrong x2 damage and unresponsive). Cards are now reverted from
  `_revertSnapshot` FIRST (cleaning directly would lose the snapshot and let
  a converted 【刺杀】 leak into the deck, losing the original card forever),
  THEN `clean`-ed; stale `selectedCardIndex` / `selectedCostCardIndex` /
  `discardPick` indexes are cleared after rebuilding `unit.hand`, and
  `CatherineSkills.syncMagic` re-syncs the tactical-card magic bonus.
  While the picker is pending, the hand view marks non-【杀】 cards that will
  be discarded with a red `rage-discard` badge — pure UI preview, not written
  into the skill text (§322), and the cards still leave the hand and fly to
  the public zone on activation. Live spec gained I1~I4; `check-400-roman.js`
  gained P11~P14 plus 6 REVERT groups. Notice / AGENTS / 开发日记 §402 收尾
  synced.

- 2026-12-08 403 all discards fly to the public zone (canonical): the
  `discardBatch` animation in `battle-effect-card-transfers.js` used to
  branch on `event.toPublic` — public discards (`showDiscard` /
  `forcedDiscard`) flew to `publicZone()` while dark discards flew to
  `pileZone(side, "discard")`. The destination is now unconditionally
  `publicZone()` for EVERY discard, so skills, relics, cards, the discard
  phase, hand overflow, defeat discards, the bubble-hand clear and
  reinforce-revival compensation all share one fly-in animation.
  `fadeOut: !event.toPublic` is kept (dark discards fade after arrival),
  and `b.played` snapshot semantics are unchanged. `pileZone` is removed
  from the destructuring. `BattleCards.put/putMany` still push
  `discardBatch` for every `pile === "discard"`; `skipAnim:true`
  responses / duel slashes / already-flown played cards / judgement and
  deck-reveal cards remain explicit exemptions with their own animations.
  Two former dark-discard hand paths (`abe-karuna-bubble-zone.js`,
  `ruins-elite-prepare-skills.js`) now pass `showDiscard: true`.
  Blood-rage popup recheck: both 发动 and 不发动 buttons clickable at
  full hp, 发动 discards N non-【杀】 cards with a public `discardBatch`
  and `b.played` snapshots, 不发动 changes nothing; below full hp the
  activate button is disabled, re-enabled on the next render once healed.
  Fixed a real visibility issue: the `hand-sharing` unlock rule forced
  `opacity:1` on every `.hand-panel button` including disabled ones, so
  the greyed-out button looked identical to the enabled one — it is now
  `button:not(:disabled)` plus an explicit `[data-roman-rage]:disabled`
  style, asserted by computed opacity in the live spec. New guard
  `tools/check-403-discard-flight.js` (incl. a repo-wide scan for dark
  hand discards outside the exemption list) and live spec
  `tools/test-403-discard-flight-live.js` (20/20, two popup screenshots).
  Notice / AGENTS / 开发日记 §403 synced.

- 2026-12-08 404 short activate label + full blood-rage recheck (canonical):
  the blood-rage activate button used to read
  `发动（保留N张【杀】·淫气上限+N）`, which crowded the prompt bar. It now
  shows only the two characters `发动`; `不发动` is unchanged (already short).
  All live numbers — hp loss, discard count, kept 【杀】 count and the
  `+N` intent cap — moved into the button `title`, recomputed by
  `rageOptionState` on every render, so shortening the label loses no
  information. A disabled button does not show its browser title, so the
  fixed prompt text still states the not-full-hp restriction and the
  definition of X. Twelve boundary groups were rechecked in a real
  `file://` battle: clicking a hand card or an end-turn button while the
  picker is up is swallowed; full-hp low-hp edges 1/2/3/5 (1 hp correctly
  refuses because the 50% self-loss would kill); giving up does not re-prompt
  in the same round but does next round; healing back to full re-enables,
  taking damage re-greys; a stolen 【杀】 updates discard counts live;
  all-kill / no-kill hands; self-loss does not fire damage-response hooks;
  `clearRageBonus` at end phase plus `resetBeginTurn` at round start both
  clear the intent bonus (the 391-style leak is closed, verified by a
  forced 5 -> 0 reset). **No new functional BUG found**; the only real gap
  was that shortening the label would hide live X, now carried by `title`.
  Live specs 402 A2/A2b and 403 A1b plus guard `check-403-discard-flight.js`
  E3 (with REVERT `no404ShortLabel`) lock the two-character label and the
  migrated title. Notice / AGENTS / 开发日记 §404 synced.

- **405 split follow-up (canonical, 2026-12-09)**: pulled the user-uploaded
  `鬼舞辻无零.png` (1248×1248 PNG, 342,360 B) from remote commit `93eeee17`
  by exact git blob SHA; it is a root-directory source art with **no code
  reference yet** and is not wired into the game — do not auto-convert or
  delete it without a separate instruction. Full audit of the 402 split
  (`roman-rage.js` + `roman-skills.js` aggregator) found **no functional BUG
  or behaviour change**: bundle order, global registration, module-dependency
  guard, 189-line cap, identical 15-item export surface before/after, all 13
  `RomanSkills.*` call sites, and the compressed bundle order all verified;
  14 live specs, 89/89 REVERT groups and `check:all` 7/7 stayed green.
  **One new failure mode introduced by the split was fixed**: the 402 guard
  only covered "sub-module entirely missing"; if the sub-module exists but
  omits an export, destructuring yields `undefined` and every call site uses
  optional chaining, so the picker silently does nothing with zero console
  errors. The aggregator now `typeof`-checks `playPhaseStart`,
  `rageOptionState` and `chooseRage` before destructuring and throws
  `[roman-rage] 入口不全` if any is not a function. Guard `check-400-roman.js`
  adds **P15** plus REVERTs `no405EntryGuard` / `no405PartialGuard`; real
  browser spec `tools/test-405-split-entry-guard-live.js` (8 assertions)
  injects missing module / missing export / non-function / recovery.
  Notice / AGENTS / 开发日记 §405 synced; still local, not pushed.

- **406 witherer split (canonical, 2026-12-09)**: moved the whole 【百眼魅魔】
  block (`endTurn`, `scheduleDeferredShares`, `resumeHundredEyes`, ~91 lines
  including every 385/394/400 comment) out of `ruins-witherer-skills.js`
  into a new **factory** module `ruins-witherer-hundred-eyes.js`; the five
  deps (`visible / alive / log / timeStopped / fireHundredEyes`) are injected
  by the aggregator so `RuinsWithererVirtualKill` is still instantiated once.
  Main file 186 -> 111 lines, submodule 100 lines, both under the 189 cap.
  Bundle order: common < virtual-kill < hundred-eyes < skills; global name,
  module-dep guard, assembly/relation tables and 13 VM/static fixtures all
  synced. Export surface of 6 names unchanged, zero caller edits. Two-level
  guards: missing module throws, and every destructured entry is `typeof`
  checked before use (405 discipline applied to a factory product too).
  **Equivalence proof**: `tools/check-406-witherer-split.js` freezes the
  pre-split full source as `tools/fixtures/ruins-witherer-skills-before-406.txt`
  with a fixed SHA256 (external baseline, never reads git HEAD), then runs
  two independent VM contexts (original vs split) over **416 input cases**
  covering every early-return / suspend / resume branch and compares logs,
  lines, discards, virtual kills, HP, hands and battle flags: **zero drift**.
  A `swapBody` REVERT corrupting one suit check must turn B3 red, proving the
  harness is not vacuously green. Live spec
  `tools/test-406-witherer-split-live.js` (11 assertions) injects missing
  module / missing export / non-function / non-factory and drives real
  `endTurn` + `resumeHundredEyes`. Guard `check-400-roman.js` adds P16 plus
  4 REVERTs. **Rebuild publish bundles before running browser specs**: with
  only the manifest edited, the browser still loads the old bundle and the
  missing-module injection looks like a product failure (fixture artefact).
  Notice / AGENTS / 开发日记 §406 synced; new portrait retained; still local,
  not pushed, not packaged.

- **407 electro-counter trigger (canonical, 2026-12-09)**: the mechanical bull
  king's 【电磁反制装置】 now fires on **damage from an entity card or a virtual
  card** (`CardUtils.isEntityOrVirtualCard(damageCard)`), not only on 杀 cards.
  Entity tactics (e.g. 枪林弹雨), virtual tactics, entity/virtual 杀 all trigger;
  `type:"skill"` payloads and DOT (burn / poison / shock) still do not. This is
  the same rule as 【心血之咒】 and restores the skill text 「受到伤害后」. The
  device is removed from 306's six unified counterattack points; the 306 AGENTS
  paragraph is kept verbatim because static contracts C2/C4 depend on it. The
  counter itself deals a `type:"skill"` payload, so no self-retrigger. **Combo /
  AoE continuation audit on real publish**: 3-hit combo → 3 counter judgements,
  all 3 hits land, no `locked`; real `useCard` sweep on 3 enemies → all 3 lose
  HP, exactly 1 counter; real 半魅魔血 share-prompt flow → zero suspension and
  zero lost segments; manual `locked` injection → remaining targets recorded in
  `demonInvasionResume` and no fake 「反制成功」 log. **No continuation BUG**:
  the existing `captureHitContinuation` → resume chain protects batch segments.
  Static guard `check-407-electro-counter.js` + live spec
  `test-407-electro-counter-live.js` added; notice §407, AGENTS 407, 开发日记 §407
  synced. New portrait retained; still local, not pushed, not packaged.

## 450 follow-up 2/3 — muzan discard hygiene and evolution endings (2026-12-09)

Two real BUGs found and fixed. (1) 【尸鬼术血墙】 and the black-judgement branch of
【尸鬼术血刺】 called `BattleCards.putMany(..., "discard", ...)` directly. `put()`
only pushes `revertConvertedCopy(card)`; plain cards (no `_revertSnapshot`) enter
the discard pile with every runtime marker still attached — `_romanBloodDrink`,
`_drillExtraHit`, `battleCourageDone`, `lastHpLoss` — so after a reshuffle they
redraw as double-damage / unrespondable cards and 【战斗之勇】 never draws again.
Both now use the shared `MuzanCommon.safeDiscard` (revert then `CardUtils.clean`,
the same order as 402 wrap-up), and `battleCourageDone` was added to the global
`CardUtils.clean` `runtimeKeys`. (2) Both hand-array rebuilds now call
`CatherineSkills.syncMagic`, matching every other discard path.

Evolution endings verified on real publish (`test-450-muzan-endings-live.js`,
21/21): real boss 【被合体的食尸鬼少女们】 death counts as one more death
(20/30 -> 22/33 -> 24/36), victory screen clickable and clears the battle;
full-party wipe reaches the real defeat popup and 「返回据点」; retreat confirm
dialog clickable. After all three paths `state.chars` and `GameData.characters`
are byte-identical, and a fresh battle returns attack/magic to base with
`muzanEvolutionStacks` / `_muzanGrowthBase` / `_muzanDeathCounted` all cleared.
A mid-battle stable save keeps growth on the battle unit (durable for this
battle) while `compactCharacter` stores no stats for the out-of-battle char.
**Scope note**: each dungeon node calls `BattleSetup.create` which builds fresh
`hero()` units with `stats = {...c.stats}`, so growth resets per battle; keeping
it for the whole dungeon run would require storing stacks in `state.explore` and
replaying at battle start — a design change, not applied here.

New live specs: `test-450-muzan-description-live.js` (25/25, text-to-effect
sentence-by-sentence + in-game ↑ icon screenshots),
`test-450-muzan-skills-edge2-live.js` (12/12, clean discard pile / syncMagic /
skip button / self-hit / dead source / pending-revival dedup),
`test-450-muzan-endings-live.js` (21/21). Guard `check-450-muzan.js` extended
with K1~K5 plus 6 source-level REVERT groups. Notice still 150 lines; AGENTS,
开发日记 §450 复查二/三 synced. Local only: not pushed, not packaged.

## 450 follow-up 4 — evolution persists for the whole dungeon run (2026-12-09)

The player confirmed 「持续本局游戏」 means the **whole dungeon run**, not one
battle. `MuzanEvolution.afterAnyDeath` now syncs the highest live stack count
into `state.explore.muzanEvolutionStacks` (only when `battle.exploration`,
`state.explore` and at least one Muzan is present); `MuzanEvolution.battleStart`
replays it onto the fresh `hero()` units created by `BattleSetup.create`, via
`MuzanSkills.battleStart(state)` with the 405 entry-level `typeof` guard and a
same-name forwarder. The three existing `state.explore = null` paths
(completeBattle / fail / dungeon retreat) clear the stacks; no extra cleanup.
`compactSaveData` only compacts three card lists under `explore`, so the new
numeric field is persisted automatically while `compactCharacter` still stores
no stats. Live spec: three consecutive dungeon-node battles go 20/30 -> 24/36
-> 27/40 -> 27/40, and after leaving the run a new battle returns to 20/30 with
`muzanEvolutionStacks` / `_muzanGrowthBase` cleared; `GameData.characters` is
byte-identical.

One residual BUG fixed: the three blood-wall prompt keys
(`awaitingBloodWallUid`, `bloodWallPromptedUid`, `bloodWallActivatedUid`) were
missing from all four cleanup registries that 402 established — `store-compact`
`transientStateKeys`, `BattleSaveCheckpointValidation` `blockingKeys`,
`AppRuntimeRecovery` `preparePromptKeys`, and `BattleTurnState.cleanupPrompts`.
A mid-prompt save was wrongly `stable()`, and after load the UI showed a dead
button while a stale `bloodWallPromptedUid` permanently suppressed future
prompts. All four are now registered. 【尸鬼术血刺】 has no battle/unit-level
prompt key: three consecutive judgements consume exactly three deck cards into
the discard pile, leave none in hand, produce three `judgement` events that are
cleared by `stripBattleTransientCards`, and never retrigger the red counter.

Spec `test-450-muzan-run-growth-live.js` 19/19; guard `check-450-muzan.js`
extended with L1~L10 plus 9 REVERT groups (33 total). Notice still 150 lines,
AGENTS / 开发日记 §450 复查四 synced. Local only: not pushed, not packaged.

## 450 follow-up 5 — non-locked skill buttons (2026-12-09)

The player reminded that 【尸鬼术血墙】 is a 🔵 non-locked skill: the player,
not the engine, decides whether to activate it. Its 「发动 / 跳过（不发动）」
buttons already existed, but their wiring and information density did not match
the project-wide conventions set by 402 血之狂暴 / 386 次元转移 / 403 / 404.

One real BUG fixed: both buttons were guarded by a bare
`if (state.battle?.locked || BattleEffects.animating) return;` before
`BattleActionGuard.run`. During a judgement / intro animation in the prepare
phase the click was silently discarded and the prompt stayed at `phase 1`
forever. Both now go through `queueWallPrompt → BattleActionGuard.runWhenIdle`
(the same queueing discipline as 402's `queuePrompt`). The `isCurrent` guard
only checks that `state` / `battle` are unchanged — it must **not** reuse
`queuePrompt`'s `battle[key] === prompt` test, because
`MuzanPrepareHooks.settle` clears `awaitingBloodWallUid` during the task, which
would make the task's `render()` / `persist()` be skipped as "state changed".

Four alignments: (1) 404 — the 发动 button `title` now carries live numbers
recomputed each render (「损失N点生命值，弃置N张【杀】牌；我方全体存活角色各获得N点护甲」)
plus a reason when disabled, replacing the static 「代价：攻击力+魔力值生命值」;
(2) 386 — the 不发动 button gained a `title` spelling out that all cards are
kept, no HP is lost and play phase starts immediately; (3) 403 — an explicit
`[data-muzan-wall-use]:disabled { opacity:.38; filter:grayscale(.85) }` rule,
matching `[data-roman-rage]:disabled`, so the generic `.45` is not overridden
by battle-layer highlight rules; (4) 402 — `activateBloodWall` keeps its
second `p.canActivate` check so a disabled button cannot be bypassed.

Live spec `test-450-muzan-wall-buttons-live.js` 20/20: no auto-activation when
idle; live titles / greying; HP drop and no-杀 greying with auto re-enable;
settlement-entry recheck; queued click during animation completes after idle;
发动 discards exactly 2 杀 (recorded via a `BattleCards.putMany` hook because
the subsequent draw phase refills the hand), loses 50 HP, grants 50 block;
不发动 discards nothing and logs 「放弃发动」; computed-style comparison with
402's button. Guard `check-450-muzan.js` extended with M1~M7 and 6 REVERT
groups (39 total). Notice still 150 lines, AGENTS / 开发日记 §450 复查五
synced. Local only: not pushed, not packaged.

## 451 follow-up 6 — battle intro lines & whole-run growth matrix (2026-12-10)

One real BUG fixed: `RomanSkills.battleStart` (called inside `BattleSetup.create`)
used `BattleLines.skill` for the Preshi-in-party awakening line. That controller
shows skill lines through a `setTimeout(0)` single-bubble `showSkillPages`, which
overwrote the multi-unit intro group that `BattleSession.start` sets immediately
after via `BattleLines.intro` — so only Roman's bubble appeared while other
allies, elites and bosses showed nothing (elite/boss `pauseItems` also lost its
`introPause` flag). The awakening line is now queued as
`battle.introLineQueue = [{unit, name}]`; `BattleLineIntro.start` resolves it with
the same injected `lineOf(skillLines, unit, name)` and merges it into the main
intro group and all four exchange branches. The battle-log entry and the
「XX 发动了 YY」caption are preserved via `BattleLog.skill` plus the new
`BattleLines.caption` (`showSkillCaption`, `renderNow=false`). After consumption
the queue is deleted and registered in `store-compact.transientStateKeys` so an
interrupted opening never persists unit references. Direct `awaken()` calls keep
the original line behavior (400 regression unchanged).

【尸鬼进化】 was re-checked across the full matrix: every
`GameData.missions` x `difficulties` pair opens a real dungeon-node battle,
replays stacks from `state.explore.muzanEvolutionStacks` (20/30 -> 24/36) and
writes deaths back (-> 27/40). Test battles (`context.test`) neither replay nor
write; test-battle victory / retreat / wipe-return all leave the dungeon run
stacks intact. Only the dungeon's own wipe / retreat / finish paths set
`state.explore = null`. A new run on another mission starts at 0, stacks survive
save/load, and `GameData.characters` stays byte-identical.

Specs: `test-451-dungeon-growth-matrix-live.js` 14/14,
`test-451-battle-intro-lines-live.js` 8/8 (includes a control proving the old
direct-`skill` path still collapses the intro group to one line),
`check-451-battle-intro.js` 21/21 with 12 PRECISE_OK REVERT groups. Notice still
150 lines, AGENTS / 开发日记 §451 synced. Local only: not pushed, not packaged.

## 452 follow-up 7 — blood thorn chain / AOE and entity-card judgement (2026-12-10)

Two real BUGs fixed while re-checking ⭐【尸鬼术血刺】against multi-hit combos
and whole-team attacks, with every related card / skill / relic enumerated:

1. `CardUtils.isEntityCard` exempted only `virtual` and `_entityConversion`
   from its `_skill` guard, missing `_repeat` — the 【克罗研究记录】 extra
   resolution. That card carries `_skill` only to avoid re-triggering the extra
   resolution; it is still a real tactic-card use (verbatim the third exception
   in `isCounterableTactic`). Every受击 skill judged by
   `isEntityOrVirtualCard` (blood thorn, electro counter, 心血之咒, 外神之眼 ...)
   therefore dropped that damage entirely. Added `|| !!card._repeat`.
2. `MuzanBloodThorn.afterDamage` returned early on `actor.hp <= 0`. If an
   earlier combo segment's red-judgement counter-killed the damage source,
   every remaining segment lost its judgement (measured: 3 segments → 1 judge).
   Now the judgement runs per segment; only the red counter-strike is skipped
   (with a non-inflated "source already defeated, counter invalid" log), while
   black-judgement discard / self-draw still resolves.

No interruption found otherwise: 3-segment combos judge once per segment with
all damage landing, whole-team direct and real `useCard` sweep hit all targets
with only Muzan judging, half-demon-blood share prompts and manual `locked`
injection neither drop nor fake segments, discarded cards are cleaned before
entering the pile with `showDiscard` + `syncMagic`, judgement deck exhaustion
(2 cards / 6 segments) is clean, time-stop suppresses and full block absorption
still judges. Full source matrix 22 items (11 cards / 6 skills / 5 relics):
17 entity-or-virtual loads trigger, 5 pure `type:"skill"` payloads do not by
design (a rule split, not an interruption).

Specs: `test-452-blood-thorn-chain-live.js` 14/14,
`check-452-blood-thorn-chain.js` 16/16 with 13 PRECISE_OK REVERT groups; all
historical guards / live tests re-run clean after the global judgement change.
Notice still 150 lines, AGENTS / 开发日记 synced. Local only: not pushed, not
packaged.

## 453 fused girl — playable merged ghouls (2026-12-10)

New playable character 「合成少女」 (formerly the boss 「被合体的食尸鬼少女们」),
female, 鬼王之女, 37th roster entry. 0-level stats: attack 4 / magic 3 /
speed 2 / maxHp 42 / bloodlust 2 / handLimit 4 / draw bonus 2 / initial draw
bonus 1. Growth grid 257 / 67 / 25 / 44. Unlock: after 鬼舞辻无零 is
unlocked the shop eligibility opens automatically; awakening costs 110
essence orbs in the nursery. Bond goals and butler manual denominator become 37.

All three skills reuse `TenriGhoulCore` instead of being rewritten:
⭐【六体女尸】 five 「女体」 badges, hp-to-zero consumes one and restores full
hp; ⭐【群尸齐攻】 an entity single-target 【杀】 makes every other living ally
use one same-named virtual 【杀】 at the same target; 🔵【尸鬼飞袭】 is an
optional prepare-phase prompt: the player designates one enemy (or skips) and
`beginTurn(state, unit, chosenTarget)` rolls 0 / 1 / 2 × attack with equal
probability. The boss keeps its automatic lowest-hp targeting. Six new source
modules keep every file under the 189-line cap; the non-locked prompt keys are
registered in all four transient tables (store compact, checkpoint, runtime
recovery, turn cleanup). Guard `check-453-fused-girl.js` and live spec
`test-453-fused-girl-live.js` cover roster, unlock gate, three skills, prompt
edges and the 37-hero denominator. Notice still 150 lines.

454 ghoul swarm virtual kill payload (canonical): TenriGhoulCore.beforeKillTargeted and resumeGhoulSwarm build every spread virtual slash from one SWARM_EXTRA payload carrying skipAfterCardPlayed, skipMvpCardCount, _skipPlayedSlashFlag, generatedBySkill:"群尸齐攻" and _ghoulSwarmVirtual. These are skill-generated cards, not a real card played by that teammate: they must not run the afterCardPlayed hook chain (ChiyoChainSkills judgement, Hitwell heart-suit heal, thruster/mother-watch/shock-cannon bookkeeping), must not count MVP cards, and must not set playedSlashThisTurn. EnemyKillHooks.chiyoSlash rejects _ghoulSwarmVirtual so no extra judgement, no wasted judge cards, no false "will use N extra virtual slashes" log. Damage-side triggers (half-succubus blood, Muzan blood thorn, electro counter) and use-slash relics (samurai armor, guardian sword) keep their per-segment behaviour. Guard check-454-swarm-virtual.js and live spec test-454-swarm-virtual-interactions-live.js cover ally / BOSS / resume / timestop / heart-suit / relic matrices.
456 deleted redundant root art (canonical): on the user's follow-up "仓库里无零立绘删除呀，忘了说" and after clarification, only the root-directory `鬼舞辻无零.png` (1248×1248, 342,360 B, blob be0607d749c33e57fa640bee09d5157e42bbb7b6, pulled in 405 from remote 93eeee17, never referenced by code or any asset manifest) is deleted. The in-game `publish/assets/new-portraits/muzan.92051f03.webp` (262,972 B, blob 46c80f0afb2f992e475f265d364890cdca7479a9, pixel-identical VP8L lossless WebP produced in 450, referenced by data-muzan.js art/avatar) is kept and unchanged. This satisfies the 405 clause "do not auto-convert or delete it without a separate instruction" — 456 IS that separate instruction; the 405 / 450 / 455 receipts that say "原样保留 / 根目录待用 / root art present" are historical snapshots and are superseded by this entry. Deletion is locked by tools/deleted-arts-456.json (old path / old blob / kept path / kept blob / png-to-webp-lossless), guard check-456-deleted-art.js with REVERT groups, live spec test-456-muzan-art-live.js proving the portrait still loads at 1248×1248, and zero old-filename residue in src/original/**, publish/** and asset manifests. Product source comments and notice text no longer spell the old filename; only diary / AGENTS / this contract may mention it as historical receipt, each paired with an explicit "deleted" entry. Notice still 150 lines. Remote deletion goes through DELETE 1 whitelist + sha:null two-step tree.
457 minister portrait pull-and-replace (canonical): remote commit c807f092 ("女大臣") added only the root file `伊万迪.png` (1248x1248 RGB PNG, 2,170,777 B, blob 00c7447f4821fb2ca26d884a54a9fea3e002228a); it was pulled by exact git blob SHA with no other diff. Following the 401 lossless convention it was converted to VP8L lossless WebP `publish/assets/images/succubus-minister-portrait.ab29aaa3.webp` (1,514,030 B, content-SHA256-prefix naming), with decoded RGBA pixels and 1248x1248 dimensions byte-identical to the source. Both "杰洛特归还" event view sources (extra-unlock-event-views.js, villa-family-events.js) now point at the new file; Preshi / Besta / Abe-Mike portraits are untouched. Two obsolete files are deleted together: the uploaded root PNG and the old 479x640 `succubus-minister-portrait.5f2ba968.webp` (DELETE 2 whitelist, sha:null two-step). Assertion manifest tools/replaced-arts-457.json records old PNG / old WebP / new WebP blobs, SHA256s, sizes, pixel SHA and both reference sites, guarded by check-457-minister-art.js with REVERT groups and live spec test-457-minister-art-live.js proving the new 1248x1248 portrait still loads with zero old-path references. Because the new 1248x1248 VP8L lossless WebP is 1,514,030 B (replacing a 68,382 B old portrait), publish/assets grows 41.76 -> 43.13 MiB and crosses the old 42 MiB cap. Lossy alternatives (q95 377,264 B / q92 305,136 B / q90 270,850 B) were measured and rejected: they would degrade a user-uploaded HD portrait and break the 401/456 pixel-identical convention. Following the 347 precedent (user-supplied uncompressed source audio raised the cap by +2 MiB), check-asset-budget.js `publishAssetsTotal` is raised 42 -> 44 MiB with a comment recording both increments; single-file (2 MiB), long-audio (21 MiB) and critical (2 MiB) limits are unchanged. Guard check-457-minister-art.js A7 locks this down: the cap is 44 MiB with the 457 comment, total sits between 42 and 44 MiB, total minus this one file falls back under 42 MiB, and the net increase is exactly 1,445,648 B. Notice still 150 lines. Not pushed in this round: remote main remains c807f092, expected_base for the eventual push must be that sha, and deliveries/ still holds the 446 packages.
458 Ivandi playable character (canonical): new hero 伊万迪 (female, "魅魔国大臣·巴比伦大魅魔", combat): level-0 attack 4 / magic 4 / speed 4 / maxHp 63 / bloodlust 2 / handLimit 3, drawPerTurn 2 (base 2+2), initialDraw 1 (base 4+1), 38th dedicated growth row. Art reuses the 457 VP8L lossless 1248x1248 WebP; no new asset this round. ⚔️【文武决斗】 (user rework) is an optional active skill, once per play phase: if the red and black counts among your hand cards differ, you may target one enemy — more red gives a virtual 【与我一战】, more black gives a virtual 【魔法对决】; equal counts grey out the button. If you deal damage to an enemy with this skill (including the damage from winning the duel's slash exchange), reset its use count. Hand cards are only the red/black criterion: nothing is discarded; after the virtual card resolves, both the user and the target draw one card, which lets the player re-tune the red/black ratio and chain further duels in the same play phase once the use count has been reset. ⭐【文武双全】 is a locked skill: after the user deals attack-type damage with an entity or virtual card, the battle unit's base attack grows +20% (compounding, integer floor, stackable); magic-type damage grows base magic the same way. Because level-0 attack/magic are only 4 and floor(4 x 1.2) = 4, a **+1 floor guard** (`Math.max(before + 1, floor(before * 1.2))`) keeps the skill from stalling at low base values; from 5 upward it is exactly +20% compounding. Two skill lines are registered in `GameDataIvandi.LINES` (and the `battle-line-data.js` fallback): 文武决斗 "比试比试，谁是最强！" and 文武双全 "不要小看我，好歹我是始祖莉莉丝之女，巴比伦大魅魔。" — the latter plays on every growth trigger. Only battle-unit stats change; state.chars and GameData templates stay untouched and the growth disappears when the battle ends. The virtual duel cards go through the standard BattleCombat.useCard chain (duel response loop preserved) and carry explicit `_ivandiStatKey` / `_ivandiOwnerUid`, because CardUtils.damageStatKey returns "attack" for every virtual card and duel's damage source is the last slash player, not the skill user. Unlock: after Preshi is unlocked, the first clear of underwater_train on warrior difficulty queues a 6-line event (Preshi / Ivandi); completing it joins the roster directly (no nursery exchange). Registered in UnlockEventProgress ids + durableEvidence, LocalCoreEventOps checks + branch, villa.js modal map + eventModals, app-modal-actions.js, app-hall-bindings.js, runtime-globals.js and both pending trigger chains. "Sync bond tasks and butler manual" means the automatic pools need no logic change, but every hard-coded denominator (butler-manual-progress comment, four test-butler-manual-*-live.js, test-noa-integration-live.js, test-enhance-integer-scope-live.js, test-all-stats-integer.js `chars.length + 4`, plus 400 E3/F3/F4, 450 G3, 453 A5/F3 guard assertions and REVERT injections) moves 37 -> 38; succubus-codex fixed lineage gains a 38th entry. Six new source files keep every file under the 189-line cap, with a 405-style typeof-checked aggregator. Budget: on explicit user instruction `publishAssetsTotal` moves 44 -> 50 MiB (no new asset; publish/assets remains 43.13 MiB), comments record the 347 / 457 / 458 increments, single-file / long-audio / critical limits unchanged, 457 A7 and 400 M5 both locked to 50. Guards check-458-ivandi.js with REVERT and live spec test-458-ivandi-live.js. Notice still 150 lines. Three real bugs were caught by the live spec and fixed: (1) `ivandi-duel.js` called `window.BattleCombat?.useCard`, but `BattleCombat` is the factory and `window.BattleSystem` is the runtime instance — the virtual duel card was silently swallowed while the log still claimed "treated as used"; now it resolves `BattleSystem.useCard` with an explicit `typeof` guard (REVERT group `noVirtualUse`). (2) `SkillOncePerTurn.FLAGS` only provides `blocked`; `usedIvandiDuel` had no writer and no per-turn reset, so "once per play phase" never applied — now written after the discard and cleared in `battle-turn-state.js` (REVERT `noUsedFlag`). (3) `deps.draw` returns the drawn card array, not a count; interpolating it produced "[object Object]" in the log — now `Array.isArray(x) ? x.length : Number(x)||0`, with zero-draw reported honestly. Live spec 9/9, guard 8/8 + 19 precise REVERT groups, check:all 7/7, three lint suites, 346 12/12, seven guard suites (400 107/107, 450 56/56, 453 27/27, 456 6/6, 457 7/7, 458 8/8), 200 historical REVERT groups all precise, 11 denominator-related live specs green, `test-all-stats-integer` 33/33, `test-unlock-chain-consistency` 69/69. Final build stamp `20260915-495` / electron `26.0915.495` (auto-bumped); index.html, villa.css @imports and electron package.json are in sync. **458 second rework**: the discard-all-hands design stays retired (hand cards remain intact), but the post-resolution "both draw one card" clause is restored per the new user draft, alongside the damage-triggered use-count reset from the first rework. The draw re-tunes the red/black ratio so repeated duels are actually playable; `deps.draw` returns a card array and the battle report writes the real drawn count (empty deck -> 0, never over-reported). `IvandiDuel.resetOnDamage` is wired into `battle-damage-triggers.js` via `IvandiSkills.resetDuelOnDamage`; `damageCopy` spreads the virtual card's `ivandiDuelVirtual` / `_ivandiOwnerUid` fields onto both the direct-damage branch and the slash-exchange-winning branch, so both qualify. Attribution uses the **victim's side** rather than the damage-source parameter: winning the exchange damages the enemy (reset), losing it damages Ivandi herself (no reset). Full-armor absorption still counts as damage (450 convention), and `usedIvandiDuel` doubles as the once-per-activation idempotence guard. Live spec 27/27 and guard 13/13 with 52 REVERT groups. 457 remains unpushed (remote main c807f092); 458 is local-only, no packaging.
- **458 deep review (6 real BUGs)**: ① entity-card damage type now comes from `CardUtils.damageStatKey(owner, card)` instead of `BattleDamageAttributes.attackType` (the latter is the physical/magic *element* attribute, not the attack/magic base stat) — `magicDamage` cards, `extractMagicAttack` kills and scale-less tactics previously grew the wrong stat. ② Cards drawn after resolution carry the animation marker `_pendingDraw`; `duelPreview` used the global `visibleHand` filter and silently ignored them, so "draw to re-tune red/black then chain another duel" failed while the animation queue was pending. A 458-only `duelHand` now counts cards already in hand, and the same-phase replay live case no longer replaces the hand manually. ③ Dead participants no longer draw: `checkDefeat` runs only after `resolveDuel` returns, so drawing into a corpse left cards stuck (test battles never discard dead hands) or wasted them; both sides now check `hp > 0` and report "已阵亡不摸牌". ④ Sealed draws use `BattleDrawFeedback.action` ("因封魔无法摸牌" / "未摸到牌") instead of a bogus "摸0张牌". ⑤ When `useCard` returns false the skill now fails explicitly, draws nothing and rolls back `usedIvandiDuel`. ⑥ A failed `CardUtils.fromEntity` no longer consumes the once-per-phase use; the virtual card is built before the flag is set. The two 458 damage hooks now judge time-stop by the `_ivandiOwnerUid` owner inside their modules (same pattern as 450 尸鬼进化) rather than by `cardUser || actor` in the shared damage chain — `cardUser` can be an enemy during the slash exchange.
- **458 second deep review (3 more real BUGs)**: ① Winning/losing the duel slash exchange both spread `ivandiDuelVirtual` / `_ivandiOwnerUid` via `damageCopy`; on a **lost** exchange the victim is Ivandi herself and the damage source (`last`) is the enemy, yet `IvandiGrowth.ownerOf` still resolved the owner to Ivandi — taking damage grew her attack/magic. Fixed with the same attribution twin-guard as `resetOnDamage`: exclude same-side victims and require the damage source uid to equal the owner uid. Winning the exchange, direct damage, full-armor absorption and the magic-duel (black-majority) branch still grow the correct stat; enemy entity cards hitting Ivandi and ally entity cards hitting enemies never trigger. ② `useCard` returns `undefined` on its success path (`resolveCard` never returns `continueAfterCounter`), so the previous `ok === false` guard did not catch `battle.locked` silently swallowing the virtual card — the skill still drew cards, logged "结算完毕" and consumed its once-per-phase use. Added a pre-call `b.locked` check plus `ok === false || b.locked` rollback. ③ On that failure path the skill line and "发动技能" battle report had already been emitted before "未能结算"; the rollback now calls `BattleLines.clearSkillCaption` and logs "本次发动取消，不摸牌、不消耗使用次数". Also verified clean: virtual duel cards are not swallowed by the counter-tactic chain, never enter discard/consumed piles, `SkillOncePerTurn.blocked` shares the same flag, and both red/black branches grow attack/magic respectively.
- **458 third review (skill button liveness + virtual-card relics)**: The skill button recomputes on every render — playing a card that equalises red/black greys it out with the exact reason, drawing a card (including the `_pendingDraw` animation window) un-greys it immediately, `usedIvandiDuel` now says "造成伤害后重置使用次数" instead of a generic "条件不足", and `battle.locked` greys it out. Three real BUGs fixed: ① the previous switch to `CardUtils.damageStatKey` regressed **virtual** cards: that helper returns "attack" for every `card.virtual`, but 军令状 virtual 魔王军入侵 / 鬼王扑克 virtual 魔弹特攻 / 渴血杀戮 virtual 魔法对决 do not go through `attackAmount` at all — `magicDuel`/`magicBullet` deal `statOf(actor,"magic")` directly and `demonInvasion` is hybrid attack+magic (`attackType:"magic"`), so they grew attack while dealing magic damage. Added `IvandiCommon.growthStatKey` as the single 458 growth source: virtual duel cards keep `_ivandiStatKey`, virtual magic-class cards resolve to "magic" via `magicDuel/magicBullet/demonInvasion/attackType`, everything else still uses `damageStatKey`. An 8-case matrix (virtual 勒杀/咬杀/组合进攻杀/追魂之刃重放杀/虚拟机枪扫杀 included) has zero misattribution and a real `useCard` chain with virtual 魔王军入侵 deals 8 hybrid damage and grows only magic. ② When 吸魔邪眼 redirects the drawn card, `draw()` still returns it in the array and `BattleDrawFeedback.action` falsely logged "摸1张牌" although Ivandi's hand never changed and the red/black re-tune never happened. Now `signal().drawn - redirected` gives the real gained count (the gaianis/noa convention) and logs "未能摸牌（摸到的牌被吸魔邪眼转交）"; sealed/empty-deck/dead cases report their own reasons. ③ The once-per-phase grey reason now states the reset condition (404 discipline). Also confirmed: 克罗研究记录 `_repeat` extra resolution still counts as an entity card for growth, virtual duel cards never enter discard/consumed piles, and `SkillOncePerTurn.blocked` shares `usedIvandiDuel`.
- **458 fifth review (user challenge → full-codex root fix)**: The user pointed out that 魔杀 is a magic-scaled slash ("damage equal to your magic") and a virtual copy can never deal attack damage. Re-running the real `useCard` chain with **attack 9 / magic 4** proved it: entity 魔杀 deals 4 (magic), virtual 魔杀 deals 9 (attack), and virtual 魅杀 / 流星杀 / 魔之连杀 also deal 9; the `convertAs` 魔杀 and virtual 杀（普攻） behave as controls (4 and 9). Root cause: `CardUtils.damageStatKey` had `if (card?.virtual) return "attack";`, which forced all six `scale:"magic"` slash cards (魔杀 / 魔之连杀 / 魅杀 / 流星杀 / 吸魔杀 / 淫杀) onto attack in virtual form (渴血杀戮 picks, 群尸齐攻 same-name spreads, 百眼魅魔 etc.), and consequently made 文武双全 grow the wrong stat. It now takes the face-value key `card?.scale === "magic" ? "magic" : "attack"`, matching the trailing default branch; virtual tactics without `scale` still return attack because magicDuel/magicBullet read magic directly and demonInvasion reads attack+magic. After the fix, entity / virtual (incl. the 渴血杀戮 `_skill` form) / converted 魔杀 all deal 4, magic 4→5 with attack 9 unchanged; virtual 杀（普攻） still deals 9 and grows attack; the three virtual magic tactics still grow only magic. The full-codex dual-form scan now asserts `magicVirtualOK` for all six cards, with differences limited to the three intended virtual magic tactics. Live A28 uses attack≠magic, guard DEEP3/DEEP4 gained the `card-utils.js` truth-source anchor plus REVERT #55; live 30/30, guard 14/14, REVERT 55/55.
- **458 fourth review (2 more real BUGs + change-loss audit)**: ① Virtual magic classification keys only on the three resolution-path flags `magicDuel`/`magicBullet`/`demonInvasion`; `attackType` is an element attribute, not an attack/magic stat key (kept). **The round-4 premise here was wrong (corrected in round 5)**: the fixture had attack=magic=4, so 4 damage could not reveal which stat was used, and "virtual 魔杀 resolves with attack" was mistakenly treated as intended design. See the fifth review below. ② `IvandiDuel.resolveDuel` only excluded same-side targets; a payload with missing `side` passed as an enemy. It now requires `target.side === "enemy"` (same as `chooseTarget`/`playSkillCard`), and dead / same-side / side-less targets are all rejected without consuming the once-per-phase flag. Change-loss audit: all six source files, 14 prior fix anchors, six bundle-assembly entries, three minified bundles, four docs, clean `GameData` template (4/4, no stacks), JSON round-trip of growth stacks, and a real DOM click chain (skill button → enemy portrait → 4 damage → attack 4→5 → reset → post-duel draw) all pass. Guard A17 + DEEP4, 54 REVERT cases, live 30/30, guard 14/14.
- **459 virtual cards resolve by the ORIGINAL card attack type**: The user confirmed that magic-scaled slashes were still being resolved as attack damage when duplicated into virtual form by 渴血杀戮 / 群尸齐攻, and specified the rule: a virtual card must inherit its original card attack type. Round 5 keyed the virtual branch on `card.scale`, which is a field of the virtual COPY — `clean`, animation payloads, save restore and copy paths can strip `scale`/`attackType`, at which point all six magic slashes (魔杀 / 魔之连杀 / 魅杀 / 流星杀 / 吸魔杀 / 淫杀) fell back to attack (9 damage instead of 4 at attack 9 / magic 4, and grew the wrong stat). A new `CardUtils.originalStatKey` resolves the entity template by `card.name` (falling back to `_entitySourceCard?.name`) and the virtual branch is now `originalStatKey(card) || "attack"`; virtual tactics without `scale` still return attack because their damage goes through `magicDuel`/`magicBullet`/`demonInvasion`. `IvandiCommon.growthStatKey` consults the same source but only corrects when `damageStatKey` already returned attack, so explicit keys such as `_soulBladeStatKey` (追魂之刃 replay) keep priority. Real-browser proof: 18 cases (6 slashes × entity / virtual / stripped virtual) all deal 4 and grow only magic; virtual 杀（普攻） and 与我一战 still deal 9 and grow only attack; 渴血杀戮 `useBloodthirstVirtual` deals 4 with magic 4→5; 群尸齐攻 main slash 4 + swarm virtual slash 4. Guard A18 + DEEP5, 56 REVERT cases, live 31/31, guard 15/15, check:all 7/7.
- **460 all virtual cards now resolve by the original card stat key**: A full inventory of virtual-card producers (15 `fromEntity`, 5 `copyPlayable`, 2 `useVirtualKill`, 9 `convertAs`, 14 hand-written `virtual:true` payloads) was cross-checked in a real browser: 60 templates × entity / virtual / stripped / name-only forms, 16 hand-written payloads and 8 real `useCard` chains at attack 9 / magic 4. All 24 slashes (the ones that actually go through `attackAmount`) matched in every form; the six magic-scaled slashes dealt 4 and grew only magic in 渴血杀戮 / 群尸齐攻 / 梦穴突袭 virtual forms, while virtual 杀/勒杀/咬杀/机枪扫杀/刺杀 dealt 9 and grew only attack. The remaining inconsistency was 35 non-slash templates: their entity form falls through the default branch to `magic`, but the 459 virtual branch still fell back to `attack` when `originalStatKey` returned null. A new `CardUtils.virtualStatKey` now prefers the template `scale`, falls back to the copy / `_entitySourceCard` scale (covering custom skill payloads with no template), and otherwise follows the entity default branch by `card.type` — no unconditional `attack` fallback. All 60 templates now have zero four-form difference; the three virtual magic tactics still grow only magic (their damage goes through `magicDuel`/`magicBullet`/`demonInvasion`), and 军令状 virtual 魔王军入侵 still deals the 9+4 hybrid 13. Five hand-written payload mismatches are explicitly whitelisted by design (animation-only 锁魂镰刀, amount-direct 坦克炮弹/鲨影鱼雷 skill payloads, and the `_soulBladeStatKey` override). Guard A19 + DEEP6, 57 REVERT cases, live 32/32, guard 16/16, both `card-utils.js` and the 458 guard back at 189 lines.
- **461 new notice period / three new characters / uploaded portrait deletion**: The notice now opens with a 「2026年12月11日 · 今日更新」 section (6 items) covering 鬼舞辻无零, 合成少女 and 伊万迪 — stats, skills, unlock conditions and review conclusions. `update-notice.js` `latest` moved to 2026-12-11 / 2026.12.11 and the hall badge follows that single source; the 12月7日 Roman period and every older period stay byte-identical, file still 150 lines. The 346 guard (A1-A4/A11/A12 + 5 REVERT cases), 400 guard I3/I4 + `noNoticeNewDate`, and the 400 timestop live test A1-A4 were re-anchored to the new date. A new `check-461-notice-date.js` (8/8 + 6 REVERT cases) also pins the deletion of the redundant root PNG `伊万迪.png` uploaded yesterday by `c807f092` plus the old 479x640 WebP via `tools/deleted-arts-461.json` (DELETE 2 whitelist); the lossless replacement WebP stays. Today's 459/460 changes were re-verified present before the push (79 working-tree entries, build 507).
- **462 unlock-chain review (canonical)**: Real publish + file:// browser verification of the three new characters' unlock flows and event buttons. 450 muzan: 14-line dialogue → completion button → dual flags → 120-essence nursery card + auto-derived 110-essence fused_girl eligibility; both `data-unlock` buttons verified by real clicks. 453 fused_girl: no dialogue event, pure derived eligibility, rejected (no essence spent) when closed, old-save and prereq-flag compatibility paths OK. 458 ivandi: underwater_train/warrior clear → pending → 6-line dialogue → completion → direct roster join. **Fixed a fatal BUG**: `local-core-events.js` `unlockEvent` used a bare `flags.preshiUnlockSeen` (only defined inside `isSatisfied`), throwing `ReferenceError: flags is not defined` on every completion attempt (button or X); now `core.flags.preshiUnlockSeen`. The 458 VM fixture mocked `ServerCore.call`, so the real settlement chain had never been exercised. Added `check-462-unlock-chain.js` (12 checks + 16 REVERT cases, VM-executes the real module) and `test-462-unlock-chain-live.js` (11 real-browser checks, zero JS errors, scene modules split to stay under the 189-line cap). 463/464 per user instruction: 400 roman / 450 muzan / 458 ivandi all complete on X (registered in the completion table); 463's 450 re-open rule is obsolete. Notice still 150 lines, build 20260915-517.
- **463 three fixes (canonical)**: ① Roman unlock: `romanNurseryUnlock` registered in `app-modal-actions.js` actions, so clicking X completes the event (dual flags, 120-essence nursery exchange) exactly like the completion button; 464 later registered 450 muzan too, so all three complete on X. ② Muzan blood wall: `MuzanCommon.visibleHand` filtered `_pendingDraw` kill cards, so a hand containing only freshly drawn / skill-generated kills produced `killCards=0` and the activate/skip prompt never appeared — the player got no choice. Added `wallHand` (no `_pendingDraw` filter, same fix as 458 `duelHand`) and aligned `MuzanBloodWall.activate`'s discard filter, so preview count equals real discard count. Verified all 24 kill-card templates in plain / virtual / converted / pending variants; idle (no click) still never auto-activates. ③ Ivandi duel (user third rewrite): **discard all hand cards** before creating the virtual card; red-majority → virtual 【与我一战】, black-majority → virtual 【魔法对决】, equal counts cannot activate, both sides draw 1 after resolution, damage to an enemy (including clash-win damage) resets the once-per-turn flag. Discard uses `safeDiscard` / `putMany(..., {showDiscard:true})` / `syncMagic` per the 403 global discard discipline. Known consequence: with an empty hand the duel clash has no 【杀】 to play, so a foe holding a kill wins the clash and does not reset; practical resets come from the virtual card's direct damage, while `resetOnDamage` still supports clash-win payloads. Added `check-463-unlock-wall-duel.js` and `test-463-unlock-wall-duel-live.js` (scene modules split for the 189-line cap). Notice still 150 lines.
- **464 four reviews (canonical)**: ① 450 muzan X unlock registered in `app-modal-actions.js` actions; X and the completion button share `completeMuzanGhoulUnlockEvent` (dual flags + auto-derived 453 eligibility). ② Ivandi duel clash rebound fixed by **draw-before-clash**: 463's discard-all-hand left the caster with no 【杀】, so both red/black branches lost 100% of clashes in real publish; both sides now draw 1 before `useCard`, and the clash predicate must NOT filter `_pendingDraw` (458 duelHand rule) or the fix silently fails. ③ Two duel cards split physical/magic: 【与我一战】 takes physical single-target kills (attack damage), 【魔法对决】 takes magic single-target kills (magic damage); single source of truth `card-duel-slash.js` (split from card-utils.js for the 189-line cap), virtual cards cloned by `CardUtils.fromEntity` from the same templates so card edits sync. ④ Full target-line coverage: `BattleTargetLinePicker.aim` at the unified click entry sets `b.targetLineHold` for the persistent selection line (sync) and calls `BattleTargetLine.mark` for the activation line; hold cleared after the animation and on turn cleanup; standard card selection and non-character prompts are exempt. Notice still 150 lines.
- **465 four reviews (canonical)**: ① Three new characters had no entrance lines: `allyIntroLines` in `battle-line-data.js` (the actual source used by `BattleLineIntro.start`) lacked muzan / fused_girl / ivandi and their `entrance` fields were empty. Added one line each, stored in `entrance` as the single source of truth and referenced by the line table (startup bundle loads before battle-skills). ② Duel cards drawn before the clash carry `_pendingDraw`; `CardDuelSlash` never filters it, and real-browser tests on both actor and target sides confirm those kills are playable immediately. ③ Full single-target kill matrix enumerated dynamically from `GameDataCards`: 16 physical kills for 【与我一战】 and 5 magic kills for 【魔法对决】 all really played in the clash loop; group kills / non-kills correctly excluded. AI targets and AI casters share the same `duel`/`magicDuel` chain so both play kills; `noResponse` still blocks correctly. ④ Fixed one real AI-side BUG: `resolveControlDuel` (raff_assassin 【控神魔眼】 forcing two allies into a virtual 【与我一战】) still hardcoded "杀（普攻）" and filtered `_pendingDraw`, so 【火杀】/【拼杀】/freshly drawn basic kills could not clash and the AI got free damage. It now receives the duel card and uses `CardDuelSlash.isDuelSlash`. Added check + live tests and QA catalog entries; notice still 150 lines.
- **466 blood wall prompt chain (canonical)**: User reported the blood wall was still broken. The 463 fix was NOT lost (`MuzanCommon.wallHand`, `killCards`, `MuzanBloodWall.activate` discard filter and the battle-skills bundle are all intact; 464/465 did not revert them). The real cause was the turn-advance chain: `battle-turn-input.js` `advanceToInput` stop condition listed only extract / mimic / speed assault / queen decree / fused-girl swoop and omitted `awaitingBloodWallUid`. After `beginTurn` opened the prompt and set the pending key, the while loop kept advancing turns and pushed `phase` to 4 (play phase), while `ui-hand-state.js` requires `phase===1` to render the activate/skip buttons — the player never got a choice and the 463 predicate fix was invisible in real play. The 463 live test injected `openBloodWall` directly and bypassed the real chain (same blind spot as the 453 swoop main-entry omission). Fix: register `awaitingBloodWallUid` in `battle-turn-input.js` (root cause), `battle-manual-continuation.js`, `battle-share-flow.js` and `battle-action-selection.js` `preparePhase`. Discipline: prepare-phase non-locked skills must be verified through the real "end play → beginTurn → prompt chain", never by injecting `openXxx`. Added `check-466-blood-wall-prompt.js` (static + VM executes the real `BattleTurnInput` factory + 7 REVERT cases) and `test-466-blood-wall-prompt-live.js` (9 real-browser checks). Build `20260915-521`, notice still 150 lines.
- **467 split-volume delivery (canonical)**: Per user instruction "ZIP分2个49M记住以后就这样", every package release from now on ships the full-project zip as exactly **2 Info-ZIP split volumes capped at 49 MiB** (`-s 49m`): `魅魔杀-完整项目-<date>-<ver>.z01` (49*1024*1024 B) plus the final `魅魔杀-完整项目-<date>-<ver>.zip`. No `.001/.002` byte slices; `zip -s 0 <final> --out <full.zip>` restores the original full zip byte-for-byte (SHA equal), total volume bytes = full zip + 4 B split marker. `deliveries/` holds only the 2 volumes + `app.asar`; the full zip stays in `ops/package/.full/`; previous packages go to `deliveries_backup/<old>/`. Reusable script `ops/package/split_zip.py`, full discipline in `ops/package/PACKAGING_DISCIPLINE.md` (both outside the repo). 521 first release under this rule: full zip 53,523,301 B (`0aa51bcf…bbcfc`), volumes 51,380,224 + 2,143,081 B, asar 52,206,281 B; `verify_release_521.py` 31/31 (volume count / cap / merge identity / remote 1948 blobs / asar 281 match) and `smoke_release_521.js` 14/14. Push rounds still never package; package rounds never push.
- **468 duel label fix (canonical)**: User reported "文武决斗有描述错误，有非锁定技". ⚔️【文武决斗】 is an active skill and per the 399 Sanguosha-style description contract must carry **no** lock/non-lock prefix (🔵 → 「非锁定技，」, ⭐ → 「锁定技，」, 402 Roman 【血之狂暴】 is the sole whitelisted ⚔️ exception). The 458 data source `data-ivandi.js` mistakenly prefixed skills[0].text with 「非锁定技，」, and two notice entries repeated it. Root cause: the glob-based `check-399-skill-description-style.js` did detect the violation in A2, but its A1 hardcoded count (32 data files / 185 skills) was never updated after 458 (actual 33 / 187) and the guard was outside regular gates, so it stayed red unnoticed through the 521 package. Fix: remove the prefix, sync both notice entries, update 399 A1 to 33 / 187 and add it to regular regression, add `check-468-duel-label.js` (spawns the 399 guard), `check-468-injects.js`, `test-468-duel-label-live.js`, QA catalog + docs. Card face text, evaluation, mechanics, greyout and chain-duel behavior unchanged. Discipline: any new `data-*.js` or skill requires running the 399 guard and syncing its A1 count first.
- **469 two independent ZIPs (canonical, replaces 467 split volumes)**: User: "这样分好像不行，上传平台需要50M以下，我要2个ZIP49M压缩包记住". The 467 `.z01` + `.zip` Info-ZIP split is not two standalone ZIPs (platform requires each uploaded file under 50M and does not accept `.z01`), and `app.asar` itself is 52,207,857 B > 50M. From 469 onward: `make_zip.py` produces the full zip under `ops/package/.full/`, then `make_two_zips.py` splits it into `...-part1.zip` (game runtime: publish/ + electron-entry/ + root files) and `...-part2.zip` (sources: src/ tools/ tests/ docs/ .ohmyagent/ etc), **two ordinary standalone ZIPs each decompressible on its own**, hard cap **49,000,000 B** (decimal 49 MB, also < 50 MB and < 49 MiB). Extracting both into the same folder restores the complete project (entry union = every blob of the remote tree). No `.z01` volumes, no `.001` byte slices, no `zip -s 0` merge. `app.asar` stays out of `deliveries/` (kept in `deliveries_backup/<ver>-split/`); `deliveries/` holds only 2 part zips. Warehouse-external `ops/package/PACKAGING_DISCIPLINE.md` rewritten to 469 wording; the 467 entry remains as evolution history, this one takes precedence. No product code changed in this round; packaging turn does not push.
- **470 ghoul leader defeat settles whole group (canonical)**: Player report: killing the stitched-ghoul BOSS (also called 合成少女) while ignoring its two 无垢食尸鬼 minions leaves the run stuck before/at the settlement screen. Since minions have 快速复生 and revive while a teammate lives, checkEnd never sees all enemies down; relaxing checkEnd alone would break the defeatedEnemyIds ↔ node.enemies bidirectional check (395 class). From 470 on, `tenri-ghoul-leader-death.js` runs before the checkEnd wipe condition: once the leader is truly dead (all 女体 marks spent), same-side 无垢食尸鬼 are downed with it (hp/visualHp zeroed, tenriRevivePending and 待复活 status cleared, ids appended once to defeatedEnemyIds). Leader revive turns, 夏娃 solo boss groups, non-leader groups and ally 合成少女 are untouched. Guard: check-470-ghoul-leader-death.js; live: test-470-ghoul-leader-death-live.js.
- **472 skill icon flight + pointer line (canonical)**: User: "给所有技能牌增加技能图标飞行动画+指向线". This is a **product-level upgrade of the 383 discipline, not a revert** — 383 removed *card-face* flights (`.flying-card` shells labelled 技能); the user asks for *skill icons* to fly. New `battle-skill-icon.js` is the single icon truth source, aligned with the skill bar (`UICommonSkillModel.skillIcon`, `TenriJaminChargeIcon.svg()` for 勾玉): ⚔️ active, 🔵 trigger, ⭐ passive, ✦ for virtual / converted / raid payloads, relic active cards via `RelicSystem.skillIcon`; the 53 deleted `skill-art-*.webp` files are NOT restored. New `battle-skill-icon-flight.js` flies a `.skill-icon-flight` badge with `runAnim` (battle-speed aware), `BattleFX.cardMove`, `_skillIconFlightDone` dedupe and `__skillIconFlights` observability; `battle-skill-icon-flight.css` joins `GameBattleStyles.core`. `BattleTargetLine.record` now attaches `card / icon / iconHtml / iconKind` to `targetLine` events, and `BattleEffectTargetLine` plays the badge flight and the existing pointer line in `Promise.all` with shared `center()` endpoints; targetless skill cards fly to the public zone through `BattleEffectPlay.flyTargetlessSkillIcon`. **383 still holds**: skill cards never create `.flying-card` DOM, the played-area filter and the `isSkillCard(...) return commit();` guard are unchanged. Guards: `check-472-skill-icon-flight.js` (22 items / 15 REVERT groups), `test-472-skill-icon-flight-live.js` (10 real-browser items), QA catalog registered.
- **473 leftover sweep: 火力压制 / 以牙还牙 (canonical)**: User: "检查有没有漏，检查火力压制和以牙还牙有没有残留". Audit of 472 shows **no gap in 472 itself**: `type:"targetLine"` has exactly one producer (`BattleTargetLine.record`), always carrying `card / icon / iconHtml / iconKind`; `mark` builds an `_skill` light card and goes through `record`, so all independent auto-triggered activations inherit the 472 icon flight; targetless skill cards fly via `BattleEffectPlay.flyTargetlessSkillIcon`; the 383 `.flying-card` ban is unchanged. Two **leftovers since 373** were found: 【火力压制】(`orc-combat-skills.js`) and 【以牙还牙】(`bondi-skills.js`) both have `BattleLines.skill(...)` lines with an explicit target but their payloads are neither skill cards nor virtual cards nor reachable from the `useCard` / `directDamage` hooks — 373's 23 mark sites, 464 and 472 never registered them, so they had neither the activation pointer line nor the icon flight. 【以牙还牙】is the same "after entity-card damage" passive as 【心血之咒】, which 373 already wired — the clearest omission. Fixed with the standard `BattleTargetLine.mark` after each line (火力压制 actor→target; 以牙还牙 victim→damage source); icons resolve automatically via `BattleSkillIcon` from the data-table `⭐ passive` entries. 373 guard count **23 → 25**, new **B21** group and `noSuppressionMark` / `noRevengeMark` REVERT groups. **No stale logic**: 火力压制 is narrowed to `originalName === "杀（普攻）"` via `CardUtils.isPlainSlash`; 以牙还牙 keeps the 306 original gate and never references `BattleCounterattackRules`; the deleted 【快速装弹】 has zero source residue (announcement/test fixture only); neither site creates `.flying-card`. Guards: `check-473-leftover-skill-lines.js` (17 items / 15 REVERT groups), `test-473-leftover-skill-lines-live.js` (10 real-browser items), QA catalog registered.
- **474 memory-file tidy (canonical)**: User: "整理记忆文件". `.ohmyagent/AGENTS.md` is the auto-loaded memory entry (425 lines / 156 numbered entries) and also the static-contract anchor for 56 `tools/check-*.js` guards, so **nothing historical was deleted, rewritten, merged or reordered**. Three additions only: (1) refreshed "当前状态指针" to the 474 state (remote `db22e1ef...` 470 business commit, local build `20260915-529`, remote `20260915-525`, `deliveries/` = 525 three-piece set, 471 three-ZIP policy, 472/473/474 pending push); (2) added a numbered index (84 entries → topic → type/count) and memory-maintenance conventions (append-only / append position / no reorder / 3 ledger files / state goes stale); (3) appended the missing **471 three-ZIP discipline** entry (previously only in the out-of-repo `ops/package/PACKAGING_DISCIPLINE.md`) and the 474 receipt. Guards: `check-474-memory-index.js` + 5 REVERT groups; announcement, source, bundles, `.remote_head` and deliveries untouched; version stamp stays 529.
- **475 test/memory coverage audit (canonical)**: User: "检查有没有测试和记忆". Test side: `tools/qa-test-catalog.js` has 751 `.js` entries with zero dangling references; 645 live tests registered in groups; the 10 `*-scenes*.js` fixtures required by 462~465 live tests were **missing from `standalone`**, so `catalog.validate()` threw `Unregistered QA test files` and both `run-qa.js:69` / `run-browser-tests.js:10` failed at entry — 475 registered them in `standalone` (validate OK, 753 tests / 10 standalone, both entry points restored); 25 of 30 unregistered `check-*.js` are npm-script driven / referenced / inject fixtures, and 5 independent static guards have no driver (`check-345-three-audits-live.js`, `check-drop-enemy-ids.js`, `check-jamin-skills-relics-strict.js`, `check-resistance-audit.js`, `check-wendy-tutor-pool.js`) — an existing historical scope, deliberately not added to catalog groups (browser lives only) or `check:all` (would break 7/7). 472/473/474 artifacts are all registered; 474 has no browser live test, consistent with pure-policy rounds 467/469/471. Memory side: corrected two figures that 474 itself had just written — "474 guard 12/12, 56 AGENTS guards all green" → **9/9** and **47 green / 10 pre-472 stale reds out of 57** (verified against HEAD AGENTS); added an "errata exception" to the maintenance conventions (only self-written numbers corrected, historical numbered entries untouched). Guard: `check-475-memory-test-audit.js`.
- **476 ghoul evolution death audit (canonical)**: User: "检查尸鬼进化有没有BUG，双方角色死亡会不会触发". Real publish browser matrix via `BattleSetup.create` + `BattleSystem.damage` (never manually calling `afterAnyDeath`): enemy death, ally death, both sides at once, all enemies down, Muzan's own death, full ally wipe, pending-revival units, time-stop, revive-then-die-again, 470 leader death with minions, and run replay. Both sides **do** trigger: `all = [...b.allies, ...b.enemies]`, one stack per fallen unit, 20/30 → 22/33 → 24/36 → 27/40 with `state.explore.muzanEvolutionStacks` synced. Own death (isMuzan requires `hp>0`), full wipe, pendingRevival and time-stop are existing design. Fixed one real BUG: `_muzanDeathCounted` is a persistent one-shot guard on the unit, so after a full-HP revival (快速复生 / 不死食尸鬼 / test-mode recovery) a second death was never counted; 316 had already established the same "no persistent guards, re-settle after revival" rule. `afterAnyDeath` now clears the marker only for units with `hp > 0`; dead-unit idempotency, pendingRevival exclusion, time-stop and alive guards untouched. Guards: `check-476-evolution-death.js` (static + real VM matrix + 9 REVERT), `test-476-evolution-death-live.js` (11/11), QA catalog, notice §476, AGENTS, dev diary §476. Build stamp 20260915-531.

- **477 skill icon flight + target line full coverage (canonical)**: User: "技能图标飞行动画漏了，检查所有怪物，角色等技能，还有，图标飞行没有指向线". 472/473 covered skill cards / virtual cards / 25 `mark` sites only; 80 of 91 `BattleLines.skill` cast names were unhooked, and the targetless icon-only helper in `battle-effect-play.js` drew no line at all. Now the single caption hook calls `BattleTargetLine.cast`; new `zone`, `inferredTargets` and one `pushLine` make a public-zone line + icon flight for targetless casts, while `record` / `mark` upgrade the pending zone event instead of adding a second one. Same-actor dedupe, pending-target inference, and the 334 G1 exemption for attached locked-skill lines inside an entity-card play chain keep history contracts intact. 472 icon source, 383 no-card-face-flight discipline and all numbers untouched. Guards: `check-477-skill-cast-line.js` (static + VM + 15 REVERT), `test-477-skill-cast-line-live.js`, QA catalog, notice §477, AGENTS, dev diary §477.

- **478 skill activation presentation rule (canonical)**: User: "确认没有漏网之鱼，把技能图标飞行，线写进规则". **The rule (now a player-visible chapter `技能发动表现` in `update-notice-rules.js`, append-only)**: every activation of a character / monster / relic / status-card skill plays exactly **one pointer line + one skill-icon flight** in the same `targetLine` event, from the actor's avatar to the target (or public zone when targetless); icons come from the skill-bar truth source (⚔️/🔵/⭐/勾玉, ✦ for virtual/converted payloads); the flight is a `.skill-icon-flight` badge, never a `.flying-card` card face (383); one activation draws one line and flies once. **Entry inventory, locked static**: one `pushLine` in `battle-target-line.js`, one `iconFlight.fly` in `battle-effect-target-line.js`, one caption hook `BattleLines.skill → cast` (with `hasSkill` guard covering `unit.skills` / `MannySkills.skills` derived weapons / `RelicSystem.isKnown`), two `record` hooks (useCard and directDamage), and 26 `mark` sites for independent activations. **Exemptions in the rule**: entity-card flight animation owns its line so attached locked-skill lines inside a play chain are suppressed (334 G1); dialogue aliases inside an activation flow (梦想真理成功/失败/揭露/亲子, 半魅魔精华回应, 半魅魔血治疗) and pure passive numeric effects without an activation action do not draw a second line; the persistent target-picker line (464) is a selection hint. **One real gap found and fixed**: 【电磁反制装置】(`machine-factory-skills.js`, mechanical bull king's post-damage counter) is an independent activation with a line whose name is neither a skill body nor a relic nor a skill-card definition, so `cast`'s `hasSkill` guard rejects it and no `record` path exists; wired with the same `mark(state, target, actor, ...)` as 473's 以牙还牙. 373 guard count **25 → 26**, B21 extended, new `noElectroMark` REVERT. Guards: `check-477-skill-cast-line.js` extended with the rule-text / entry-inventory / alias-exemption assertions + REVERT groups; live: `test-477-skill-cast-line-live.js` extended with the derived-weapon, alias and real-damage-chain matrices; QA catalog, notice §478, AGENTS, dev diary §478.

## 479 demon castle design draft (canonical)

- **Scope**: `魔国首都布兰迪克：魔王城` is a design draft only. Four files were created:
  `docs/reference/魔国首都布兰迪克-魔王城设计.md` (master spec),
  `docs/original/demon-castle-brandik.md` (skeleton and parameter quick reference),
  `tools/check-479-demon-castle-design.js` (static guard) and
  `tools/check-479-injects.js` (REVERT injection table). The dungeon entry stays
  **locked** because its enemy roster has not been designed.
- **Content policy**: the last two lines of the unlock dialogue were rewritten as a
  family arrangement before departure, preserving the call-and-response structure
  and both characters' voices in line with `docs/original/r18-art-policy.md`.
  The five rewritten lines are the only shippable version. The superseded wording
  is not recorded in any design file, source module, notice, asset list or guard;
  the guard pins the dialogue with an exact per-line allowlist rather than a
  prohibited-term table.
- **Parameters**: 18 layers (layer 1 start, layer 18 boss, campfire fixed before
  boss), level cap 30, stat growth +40%, victory EXP x6, gold tuned after
  `tenri_institute` (`goldMultiplier: 230`), unlock event triggered on returning
  to the hall after the first `tenri_institute` adventure clear, Preshi temporarily
  locked with level and enhancements preserved (she stands with the defending
  demon-army generals) and auto-unlocked after the first demon castle clear.
  1~4 ordinary enemies with A/B/C/D duplicate labels reuse `dungeon-enemies.js`
  `rand` / `pickRepeatable` / `withLabels`; the machine factory enemy pool is a
  temporary placeholder, and the butler manual follows the mission-driven route.
- **Boundary**: documentation-only round. No `publish/`, notice, build stamp,
  runtime data table or bundle changes; no `demon_castle` in
  `data-future-dungeons.js`. Opening the entry requires the formal enemy roster,
  paired removal of `devLocked` / `devHint`, and the usual butler / bounty /
  hunt / test-battle / notice synchronization.

## 480 desktop split (canonical)

- **User directive**: "桌面版分50M分开（不是2个压缩包，只有ZIP才能2个压缩包）记住".
- **Only ZIP content may use two archives**: the full-project archive may be split into
  `part1.zip` / `part2.zip`, two independently extractable archives. The desktop build
  (`app.asar`, about 52.2 MB) is **not two archives**: it is split at the 50M boundary
  into byte pieces `.001` / `.002`, each ≤49,000,000 B and <50,000,000 B. Pieces are not
  archives, cannot be extracted individually, and concatenate back to the original
  asar bytes with an identical SHA256.
- `deliveries/` always holds **4 files with exactly 2 `.zip` archives**: two full-project
  ZIPs plus two desktop byte pieces. The desktop build must not produce another ZIP,
  `.z01` split volume, or any archive form. The 469 ban on `.001/.002` byte slicing
  applies only to the full-project ZIP; the desktop asar is the sole permitted byte-slice
  case under 480. Recorded in `ops/package/PACKAGING_DISCIPLINE.md` and guarded by
  `tools/check-480-desktop-split.js`.
- **Boundary**: rules-only round. No `publish/`, notice, build stamp, runtime or bundle
  changes; no push, no package rebuild, no local commit.

## 481 Demon Castle skeleton (canonical)

- `demon_castle` ("魔国首都布兰迪克：魔王城") is now a **skeleton mission** in
  `data-future-dungeons.js`: 18 `fixed-random` layers (layer 1 start, layer 17 campfire
  fixed before boss, layer 18 boss), `requiresFlag: demonCastleUnlocked`,
  **`devLocked: true`** with `devHint`, so the entry stays closed.
- Economy: `missionRewards.demon_castle` uses `goldMultiplier: 230` (after
  `tenri_institute`); `dungeonExpMultiplier.demon_castle: 6`. Global `maxLevel` 25 and
  `growthScale` 1.3 are unchanged; level cap 30 and +40% growth belong to the formal
  opening round.
- **Temporary enemy pool**: `dungeon-enemies.js` adds `poolFor(run)` (falls back to the
  `machine_factory` pool for `demon_castle`) and `demonCastleEnemies`, reusing `rand(1,4)`,
  `pickRepeatable` and `withLabels` for 1~4 ordinary enemies with A/B/C/D labels; elite
  and boss draw fixed combinations from the temporary pool. No
  `GameData.enemies.demon_castle` key is added, so `testEnemies` and the butler manual
  never see duplicate enemy ids.
- Unlock event `demon-castle-unlock-events.js`: first `tenri_institute` adventure clear
  queues a five-line dialogue on returning to the hall, reusing the pending → hallModal →
  `ServerCore.unlockEvent` pattern with butler-manual legacy compatibility. Wired into
  unlock-event-progress, local-core-events, hall-unlock-events, app-modal-actions (X
  equals completion), app-hall-bindings, villa modal map, dungeon-run-rewards and
  runtime-globals. Skeleton round **only writes the story flags**: Preshi's temporary lock
  and auto-unlock after the first demon castle clear are deferred to the formal opening,
  since a devLocked entry would otherwise lock the player's character permanently.
- Eight existing `devLocked` guards remain untouched and effective (villa team UI,
  local core dungeon start/settlement, render state, hall party actions, store run
  migration, bounty generator, butler manual missions).

### 481 clear-chain recheck (canonical)

- Players **cannot** clear the dungeon in the shipped build: `devLocked` rejects
  `ServerCore.startDungeon` and all five difficulty buttons are disabled (by design).
- The **skeleton itself is clearable** in a real publish browser. `test-481-demon-castle-clear-live.js`
  flips `mission.devLocked` to false **only in page runtime** (no product source change),
  then really clicks sortie → walks all 18 layers → layer-18 boss → `confirmReward` →
  `finish` → hall: 11/11, 16 battles all settled via `DungeonNodeRewards.completeBattle`,
  zero JS errors. EXP 180 / 420 / 780 confirms the x6 multiplier; gold credited,
  `clear:demon_castle@normal` recorded, adventure difficulty unlocked, no pending
  settlements. The absent `GameData.enemies.demon_castle` key breaks no settlement,
  drop, bounty or difficulty chain.
- Scope note: this drives the settlement chain (same pattern as the institute clear
  live test), not a card-by-card real damage chain; the temporary pool consists of
  existing machine-factory enemies. The `chiyoRecruitUnlock` modal after finish is an
  existing story chain triggered by defeating `mechanical_bull_king`, not a bug.

## 482 Demon Castle asset intake (canonical)

- Remote commit `053e7422` ("新副本", parent `e6428acc`) added one archive
  `魔国首都布兰迪克：魔王城.zip` (24,896,541 B, SHA256 `ed17b4a5…76cdc`).
  Pulled via API and unpacked into the off-repo asset area
  `ops/assets/demon-castle/`: **17 files = 10 WebP portraits + 7 OGG tracks**,
  25,049,321 B total.
- Specs recorded as measured: WebP are all 1248×1248 RGB, VP8X extended containers
  with a 456 B ICCP chunk and **lossy VP8** image data (not the historical lossless
  WebP variant); OGG are all Vorbis 44100 Hz 2ch, 1238.56 s combined. No transcoding,
  no recompression, byte-for-byte preserved.
- Ledger: `ops/assets/魔王城素材记录.md` and machine-readable
  `ops/assets/魔王城素材清单.json` (full SHA256 per file, source commit/blob, pairing,
  inferred purpose, junk audit, status boundaries). Pairing: four generals plus
  Besta and Ain each have one portrait + one BGM (6 pairs); the ordinary-battle BGM
  has no portrait; four remaining portraits are inferred ordinary-enemy candidates
  from the 479 design doc, not wired into any data table.
- Junk audit: zero hits across the workspace and inside the archive for OS metadata,
  temp/backup suffixes, zero-byte js, duplicate content or empty directories. Four
  local temporary intermediates were deleted; a second scan found zero residue.
  The remote root archive is intentionally kept, since deleting remote files is a
  push operation requiring a separate instruction.
- Boundaries: no `publish/`, data table, bundle, notice or build stamp changes
  (still `20260915-540`); no push, no package.

## 484 git commit performance optimization and risk (canonical)

- User: "记住风险". The 484 diagnosis found that the container filesystem made
  `.githooks/pre-commit`'s `git diff --quiet --` recompute the whole worktree as
  racily clean (`GIT_TRACE_PERFORMANCE`: diff-files 230.04 s + refresh index
  141.90 s, 373.42 s for one command). Three **local-only** `.git/config` keys
  (`core.checkStat=minimal`, `core.trustctime=false`, `core.untrackedCache=true`)
  plus one `git update-index --refresh` bring it to 0.40~0.57 s; hook total
  21.7~29.6 s; end-to-end commit 68.36 s. Idempotent script (off-repo):
  `ops/bin/fast-git-config.sh`.
- **Risk to remember**: `checkStat=minimal` compares only `mtime` + `size`
  (ctime/ino/uid/gid ignored) and `trustctime=false` distrusts container ctime.
  If content changes while both mtime and size stay unchanged (same-size in-place
  overwrite, `touch -r`, coarse timestamp granularity, some atomic-write editors),
  `git diff --quiet --` can **miss unstaged changes**; `untrackedCache` relies on
  directory mtime, so the untracked listing can be briefly stale.
- **Mitigation / why acceptable**: the hook's five content-level static guards
  (bundle check with per-file hashes, static, resources, asset-budget SHA256,
  script contracts), `check:all`, and the release pipeline's per-git-blob SHA
  diff plus three verification channels catch any such miss; the option is git's
  official network/container-filesystem setting. Do **not** roll back the
  optimization or edit `.githooks/pre-commit` (`install-git-hooks.js --check`
  and `test-git-save-guard.js` assert on it).
- **Operating disciplines**: rerun the idempotent script plus
  `git update-index --refresh` after an environment rebuild; `git diff --quiet --`
  should be <1 s, and >10 s means stale index stat or IO jitter — rerun the
  script rather than waiting blindly or deleting `.git/index.lock`; for same-size
  in-place rewrites, verify with explicit `git add -A` + `git status --short`;
  **split commit commands from long verification chains**, and never start a
  second commit while a background commit holds `.git/index.lock` (the
  "Another git process seems to be running" message is not a deadlock).
- **Boundary**: the three keys live only in local `.git/config` — never in the
  push list, never on the remote, never in any product file, guard, notice or
  build stamp. Losing them changes speed only, not product behavior.
- Guards: `check-484-git-perf-risk.js` + `check-484-injects.js` (static +
  REVERT matrix), QA catalog registered, 475 counter fixture 763→765.
  Pure memory round: notice still 150 lines, build stamp 540, no push/package.

## 485 stale-item audit and parallel gate speedup (canonical)

- User: "检查有没有过期和需要删除的测试和记忆，清理一下加快测试".
- **Stale memory**: the AGENTS "当前状态指针" was still the 474 snapshot
  (remote `db22e1ef` / version 525 / deliveries 525 three-piece / 471 three-ZIP
  policy). Reality: remote `dd578772` (483 sync, 1985 blobs), local build 540,
  deliveries = 480-policy 4 files (two 538 ZIPs + two desktop byte slices),
  `.remote_head` = `2f1955a6`. Per the 474 append-only rule the old paragraph is
  **not rewritten** (474 guard A1 full-text matches `db22e1ef`, `20260915-529`,
  `525 三件`); the 485 entry is appended as the new state baseline.
- **Stale test audit**: low-concurrency 60 s scan of 149 `check-*.js` found 29 red
  items, all either stale historical fixtures (e.g. `check-382-bugfixes` C5
  hardcodes 527 sources vs 558 actual; `check-329-judgement-audit` A1 lacks the
  newer `muzan-blood-thorn.js` producer; 347 A3, 392, tenri-jamin-strict C2) or
  environment dependencies (playwright / startup-performance /
  `check-runtime-risks` missing `espree` / browser fixtures / check-all's own
  timeout). Same class as the 476 pre-existing red set; no product regression.
- **Nothing deleted**: AGENTS is the static contract anchor for 63 guards;
  475 guard C2 locks the 5 undriven static guards; 765 catalog entries and 10
  standalone fixtures require each other. Deleting any file would turn whole
  guard families falsely red, and these items are off the `check:all` /
  pre-commit main chain so they do not slow routine testing.
- **Speedup**: `tools/check-all.js` now runs its 7 pure-read checks concurrently
  (`spawn` instead of serial `spawnSync`), preserving original-order output,
  PASS/FAIL, timing and exit-code semantics: **123,154 ms → 18,394~19,000 ms**
  (3 runs, ~6.5x). `.githooks/pre-commit` now runs its 5 content-level gates in
  background jobs with `wait` collection; the two prerequisite guards
  (`git diff --quiet --`, untracked runtime check) stay serial first, failures
  print the corresponding output and exit 1, successes still print all 5 gate
  outputs: **21.7~29.6 s → 16.4~16.9 s** (3 runs). 10 hook-contract tokens in
  `test-git-save-guard.js` and 484 guard B3 stay green.
- **484 evolution**: 484's "do not edit .githooks/pre-commit" was a snapshot
  caveat about touching repo discipline; 485 changes execution style only,
  under an explicit speedup instruction, with no gate item or guard semantics
  altered. The 484 entry stays untouched; its three local config keys, the
  `checkStat=minimal` risk and all mitigation disciplines remain in force.
- Guards: `check-485-parallel-gates.js` + `check-485-injects.js` (static +
  REVERT matrix) lock the parallel implementation, the state baseline and the
  no-delete list; QA catalog +2, 475 counter fixture 765→767.
- Pure tooling/memory round: publish, notice (150 lines), build stamp (540),
  bundles and game source unchanged; local commit only, no push/package.

## 486 leftover sweep, deletable files and test optimization (canonical)

- User: "检查有没有漏网之鱼。检查有没有可以删除的文件，优化测试".
- **The 485 leftover**: 485 scanned only the 149 `check-*.js` red items, not a
  whole-repo reference graph. 486 used a **stem-accurate reference graph**
  (matching `require` names without the `.js` suffix, so dynamically loaded
  harnesses are not misclassified as orphans) over the 964 `tools/*.js` files
  and found **26 scripts with zero executable references, zero guard anchors
  and zero catalog registration**, mentioned only in historical diary receipts:
  8 `probe-*` diagnostics, 13 `shot-*` screenshot scripts, and 5 one-off
  maintenance/measurement scripts (`measure-elite-baseline`, `find-stale-tests`,
  `rebuild-one-bundle`, `add-special-portrait`, `verify-both-dungeons-elite`,
  `verify-local-build`, `verify-ruins-elite-fix`), 124,210 B total.
- **Deletion as data assertion** (456/461 discipline): `tools/deleted-tools-486.json`
  records per-file path, git blob SHA from the baseline commit `cd104af`, byte
  size and category, plus an exemption list; `check-486-cleanup.js` +
  `check-486-injects.js` lock it with a static guard and REVERT matrix. A
  **virtual-deletion trial** (moving the 26 files out of the repo first) kept
  `check:all` 7/7 (18.1 s) and nine key guards green, with `check:module-deps`
  dropping from **1058 → 1032 files**; `qa-test-catalog.validate()` and the 10
  standalone fixtures were unaffected. Only then were the files deleted.
- **Nothing else deleted**: the 5 undriven static guards (475 C2), 769 catalog
  entries, 10 standalone fixtures, and all memory files (AGENTS remains the
  static anchor for 63 guards; the 474 append-only rule still holds).
- **Test optimization**: `tools/run-live-suite.js` now accepts optional
  `--jobs=N` worker pool with **default 1 (serial semantics unchanged)**,
  results printed in filename order, the `汇总: X 通过 / Y 失败 总耗时 Ns`
  line preserved and a `并发: jobs=N，累计脚本耗时 Ns` line added. The header
  documents that concurrent browser live tests contend for container resources
  and amplify timing flakes, so use it only when speedup is explicitly needed.
  Measured `--jobs=2 --only=481`: serial ~87 s → wall clock **67 s**, 2/2 pass,
  zero JS errors, lint green. The full 659-live suite stays serial by default.
- **485 discipline evolution**: 485's "delete no test/memory files" applied to
  assets still referenced by catalog / fixtures / guards; 486 deletes only
  historical one-off scripts proven unreferenced by the exact graph. 485's
  `check-all` / `pre-commit` parallelization, the 7/7 structure and the 10 hook
  contract tokens are untouched.
- Guards: 486 10/10 + 8 REVERT groups; QA catalog +2, 475 counter 767→769.
  Pure tooling/memory round: publish, notice (150 lines), build stamp 540,
  bundles and game source unchanged; local commit only, no push/package.

## 488 demon castle normal enemies and 50M budget assertion removal (canonical)

- User supplied the 4 normal-enemy design sheet for 魔国首都布兰迪克：魔王城 and asked to
  "把资源预算50M测试断言删除".
- `data-demon-castle-enemies.js` defines the 4 formal normal enemies with base stats,
  bloodlust / hand limits and draw bonuses N (2+N per turn, 4+N initial); the old term
  "杀意上限" is normalized to 「淫气上限」. No `GameData.enemies.demon_castle` key is added,
  so testEnemies and the butler manual keep no duplicate ids. Normal nodes now use this
  formal pool (1~4 enemies, ABCD labels); elite/BOSS still use the mechanical-factory
  temporary pool and the mission stays `devLocked`.
- `demon-castle-skills.js` implements 【精华喷射】(after spendIntent, +1 intent to the
  ally who spent, with the "no male beneficiary while a female ally lives" AI rule),
  【替身术】(before hitWithoutDodge, discards to prevent entity/virtual card damage,
  excluding `type=skill` payloads and status DOT), 【剑心】(reveal one card; same-color
  cards become unresponsive via `_tempIgnoreResponse`), 【打针】(discard an entity 【杀】,
  heal by current magic; group 【杀】 heals the whole side), plus 3 AI rules.
  Wired through 6 hooks, `SkillOncePerTurn`, 4 skill lines and the 478 single
  `BattleLines.skill` entry (target line + icon flight automatic).
- 4 portraits from the 482/487 asset bundle are copied byte-for-byte into
  `publish/assets/demon-castle-enemies/`; SHA256 prefixes match the asset ledger.
- The `publishAssetsTotal: 50 * 1024 * 1024` limit and its check are removed from
  `check-asset-budget.js`; the 400 M5 / 457 A7 / 458 A7 historical assertions are
  adjusted, keeping the single-file 2 MiB / long-audio 21 MiB / critical 2 MiB sub-limits.
- Guards: 488 10/10 + 12 REVERT groups, 488 live 12/12, 481 two lives re-run green,
  `check:all` 7/7, lint three zero, 11 bundles current. Build stamp 542.
  Local commit only; no push, no package.

## 489 demon castle skill audit and 5 real BUG fixes (canonical)

- User asked to check the 4 normal-enemy skills for BUGs. Real publish browser + VM
  diagnosis before the fix: the three turn flags survived `resetBeginTurn`, a 9-intent
  bonus state was cut to 1, healing left holy scar / stats untouched, and 3 payload
  classes drifted from the authoritative card predicate.
- Fixes: ① `BattleTurnState.resetBeginTurn` clears `usedSwordHeart`, `usedInjection`,
  `swordHeartColor` (per-turn once, "this turn" no longer "this battle").
  ② `afterIntentSpend` receives `deps.intentMax` (includes `intentMaxBonus`) and only
  ever increases intent: `Math.min(Math.max(cap, before), before + 1)`.
  ③ `useInjection` routes every target through `BattleCardSpecials.healUnit`
  (`BattleStats.heal`, `clearHolyScar`, `onHeal`, all `afterHeal`, `beforeHeal`, float);
  a group 【杀】 sends the 478 line to the public zone.
  ④ `preventIncomingDamage` uses `CardUtils.isEntityOrVirtualCard` (single source of
  truth, same as the 407 electro counter / blood-thorn curse).
  ⑤ the 【粘液】 intent-spend path now also triggers 【精华喷射】.
- Guards: 489 8/8 + 15 REVERT groups, 489 live 8/8 (real `BattleCardSpecials`,
  `BattleTurnState`, `BattleStats`, `CardUtils`, 478 cast, zero JS errors), 481/488
  lives re-run green, `check:all` 7/7, lint three zero, 11 bundles current.
  488 fixtures synchronized to the new hook signature / unified heal chain / single
  predicate; the data table and 4 skill mechanisms are unchanged.
- Build stamp 549, 150-line notice with an inlined 【489】 entry, 475 count 775,
  QA catalog +3. Local commit only; no push, no package.

## 490 demon castle skill third recheck (canonical)

- User: "再次复查4个怪物技能". Real-publish live evidence was captured before the fixes,
  then VM + live verification after them.
- Four fixes: ① `tenri-eva-cards.js` `payRampageIntent` — the third real intent-spend path
  (337 【大乱杀】 dedicated payment, outside `spendIntent`) now calls
  `DemonCastleSkills.afterIntentSpend` with `api.intentMax`; 489 only covered 【粘液】.
  ② `aiMove` sword-heart branch now requires a showable visible card with a valid color,
  matching `useSwordHeart`; otherwise it returns null (no more empty skill-card loop into
  `autoEnemy` 48-play limit). ③ time-stop guards added to `swordHeartActive`,
  `useSwordHeart`, `useInjection`, `aiMove` (400 recheck-five discipline).
  ④ same-color AI now considers all playable same-color cards (kills first, then
  targetless / ally-target cards), never falling back to off-color cards.
- Data table, public skill texts, aiLogic strings and numeric mechanics unchanged;
  489 five fixes, 488 six hooks, unified heal chain and 478 single cast line all regress green.
- Guards: 490 8/8 + 12 REVERT groups, 490 live 7/7, 481/488/489 historical lives re-run,
  `check:all` 7/7, lint three zero, 11 bundles current. Build stamp 549.
  Local commit only; no push, no package.
- Deliberate boundaries (unchanged): 替身术 prevents damage before armor absorption;
  no same-color card falls back to default AI; healCard has no `_groupHeal` (enemy-side
  healing does not reach 【无限暗刃】's `target.side === "ally"` branch).

## 491 demon castle skill fourth recheck (canonical)

- User: "再次复查". Re-checked the four `aiLogic` strings and skill descriptions from the
  488 user draft against the real publish decision chain and settlement chain; captured
  real-publish live evidence before the fixes, then VM + live verification after them.
- Two real BUGs fixed: ① after 【剑心】 reveals, when no same-color playable card exists
  `aiMove` returned null, so `BattleAI.choose` fell through to `tacticMove` / `ensureSlash`
  and played an off-color card — contrary to "使用展示后同颜色手牌" and the 490 note
  "绝不回落异色牌". Now `aiMove` returns a stop signal `{ card: null, target: null }`;
  `choose`'s `if (result) return result` short-circuits and `autoEnemy`'s existing
  `!move?.target || !move.card` guard ends the play phase. Before the reveal (no showable
  card) it still returns null to the default AI per 490.
  ② 【打针】 with a group 【杀】 ("改为我方全体恢复") still required a legal ally `victim`;
  an enemy/empty target made the whole activation fail with "没有合法的我方目标",
  no discard, no heal, no once-per-phase consumed. Now `group` is computed before the
  failure check (`!cost || (!group && !victim)`); the group branch only requires an
  entity 【杀】 to discard, heals `team(state, actor)` via `healUnit` one by one,
  and the cast line still points to the public zone. Single-target gate unchanged.
- Data table, public skill texts, four aiLogic strings and numeric mechanics unchanged;
  489 five fixes, 490 four fixes, 488 six hooks, unified heal chain and 478 single cast
  line all regress green. Guards: 491 6/6 + 7 REVERT groups, 491 live 6/6,
  481/488/489/490 historical lives re-run, `check:all` 7/7, lint three zero,
  11 bundles current. Local commit only; no push, no package.
- Deliberate boundaries (unchanged): 替身术 prevents damage before armor absorption;
  `healCard` has no `_groupHeal` (enemy-side healing does not reach 【无限暗刃】's
  `target.side === "ally"` branch); group injection still calls the unified heal chain
  for full-HP allies (including zero-value floats). Thrall gender rule, ninja payload
  matrix, sword-heart `ignoreResponse` cleanup and double-thrall matrix all re-verified.

## 549 packaging receipt (canonical)

- User: "出 549 包". Follows the 480 long-term discipline: 2 independently
  extractable ZIPs for the full project + desktop `app.asar` split at the 50M
  byte boundary; `deliveries/` always holds 4 files, exactly 2 of them `.zip`.
  Remote baseline `b7e12d76` (491 sync), tree `6441c1b8`, 1984 blobs.
- Full zip `ops/package/.full/549-full.zip` 80,334,363 B, SHA256 `d2a7bcd1…bf5`;
  1984 entries with per-entry git blob SHA diff 0; three ledger files taken from
  remote blob values.
- **549 grouping detail**: the 487 root asset 「魔国首都布兰迪克：魔王城-素材合集.zip」
  (26,172,992 B) is an archive asset, not the game runtime, so it goes to part2;
  otherwise part1 would be 73,163,620 B compressed and break the 49,000,000 B cap.
  New `make_two_zips_549.py` gives part1 47,037,043 B / 303 entries and part2
  33,297,342 B / 1681 entries; union still equals all 1984 remote blobs.
- Desktop: `app.asar` 52,718,576 B (SHA256 `539cbe16…09b`, entry `26.0915.549`)
  in `deliveries_backup/549-split/`; `.001` 49,000,000 B + `.002` 3,718,576 B,
  concatenation byte-identical to the original. Old 538 four files backed up.
- Verification: new `verify_four_files_549.py` 18/18 and `smoke_two_zips_549.js`
  10/10 (real file:// browser from part1 alone, zero JS errors). The 480 guard's
  A4 baseline was synced to 549 (8/8, 6 REVERT precise); `check:all` 7/7, lint
  three zero. Packaging round does not push: remote `main` stays `b7e12d76`.

## 492 desktop zip (canonical)

- User feedback: "桌面怎么都是分卷，360压缩打不开". The 480 `.001`/`.002` byte
  slices are not archives and cannot be opened by 360-Zip or similar tools.
  The 480 slice exception is revoked; the desktop build is packed as **one
  standalone ZIP** (`ZIP_DEFLATED` level 9, single entry `app.asar`), restoring
  the 471 desktop asar ZIP shape. The 469 "2 independent ZIPs for the full
  project" rule and the 549 grouping detail remain valid.
- `deliveries/` always holds **3 files, 3 independently extractable ZIPs**
  (part1 / part2 / desktop), all ≤49,000,000 B / <50M / ≤49 MiB; no `.001`/`.002`
  slices, no `.z01` volumes, no merge tool required.
- 549 landing: `魅魔杀-桌面版-20261215-549.zip` 46,890,686 B
  (SHA256 `f5a99dd0…5b2`), unpacks byte-identical to the 549 `app.asar`
  (52,718,576 B / `539cbe16…09b`); slices backed up to
  `deliveries_backup/549-slices/`. Discipline rewritten as 492 with a 480
  history section; new `check-492-desktop-zip.js` + injects, 480 guard A group
  synced, catalog 2 entries, 475 count 783. Packaging/round correction does
  not push: remote `main` stays `b7e12d76`.

## 493 test enemy picker (canonical)

- User: "测试战斗里面没有新怪物，选择不了，怎么回事". The 481 skeleton-era rule
  "do not add a demon_castle key to GameData.enemies" (to avoid duplicate ids while
  the dungeon borrowed the machine-factory pool) was never lifted when 488 shipped
  the 4 official normal monsters in `GameDataDemonCastleEnemies`. The test-battle
  picker renders `GameData.testEnemies`, which is flattened from
  `GameDataWorld.enemies`, so the 549 build showed only 44 enemy cards with none
  of the new monsters.
- Fix: append a conditional `demon_castle: window.GameDataDemonCastleEnemies`
  group last in `data-world.js` (4 unique ids, existing picker indices unchanged);
  `dungeon-enemies.js` keeps `poolFor` returning the machine-factory temporary
  pool for demon_castle and elite/BOSS use a `legacy` pool, while normal nodes
  still use the official 4 with ABCD labels. `testBattleMissionId` reverse lookup
  now resolves a pure new-monster selection to `demon_castle`.
- Verified in a real file:// browser: 48 cards, indices 44–47 selectable, battle
  starts with `missionId=demon_castle`, 4 skills present, portraits 1248×1248,
  zero JS errors. New guard `check-493-test-enemy-picker.js` + injects and live
  test, 481/488 fixtures synced, notice still 150 lines with 【493】 embedded,
  build `20260915-552` / electron `26.0915.552`, catalog 786. Not pushed, no new
  package: `deliveries/` still holds the 549 three ZIPs without this fix.

## 494 enemy data discipline (canonical)

- User: "为了避免再次发生这种事，记下来，确认带推，推送". The 493 picker gap was a
  data-source contract gap, not a one-off bug. Long-term rule:
  `GameDataWorld.enemies` is the single source of truth; `GameData.testEnemies`
  is flattened from it and feeds the test-battle picker, enemy templates,
  the butler manual, skill model and bounty tasks.
- Any new enemy group (including a standalone global like
  `GameDataDemonCastleEnemies`) must be conditionally expanded into that group,
  **appended last** so existing picker indices never shift, with unique ids.
  The 481 skeleton-era "no demon_castle key" temporary ban is explicitly
  lifted by 493 (it only existed while the dungeon borrowed the machine-factory
  pool). Before every new enemy group or package, open the real publish browser
  "准备启程 → 测试战斗" and check each new monster is visible, selectable,
  starts a battle with skills and portrait, zero JS errors; the package
 专项 must include a "picker contains all new monsters" assertion.
- Guards `check-493-test-enemy-picker.js` + `check-494-enemy-data-discipline.js`
  with REVERT matrices are permanent; a red guard blocks both packaging and
  pushing. The 492 packaging discipline and 549 grouping detail are unchanged.
  Build 20260915-552 / electron 26.0915.552, notice 150 lines, catalog 788.
  This round confirms and pushes 492 + 493 + 494 together, then does the
  customary 494-sync bookkeeping push; packaging rounds never push.

## 495 converted-hand loan (canonical)

User: "继承归属。淫技师手套也是转换手牌". Fix for the 494-era gap:
when a relic/skill converts an entity hand card via `CardUtils.convertAs`
(刺客胶衣→刺杀, 魅魔钢叉→魅杀, 鬼王扑克→魔法对决/魔弹特攻,
**淫技技师手套→淫杀**, 疯狂射击→机枪扫杀, 终焉鬼影斩→魔杀),
the original card is already discarded and the converted card never enters
any pile, so `resolveBattleDrill` must fall back to `copyPlayable`.
The copy now inherits `stolenFromUid` / `originSide` from
`_entitySourceCard` (single source of truth); if neither exists it is marked
as a loan (`stolenFromUid = 艾伦格`). Enemy-owned cards keep enemy ownership
and return to the enemy pile — no card is whitened into an ally resource or
left ownerless in the ally deck cycle. In-place conversions (快乐玩具 /
冰心双刺剑) keep the original object in hand and move it without copying.
Long-term rule: any product converted from an entity hand card must inherit
the source card's ownership in every cross-unit transfer; a red 495 guard
blocks packaging and pushing. The 248 entity-conversion trigger rule,
player-visible card names, notice 150 lines,
492 packaging discipline and 549 grouping detail are unchanged; 11 bundles rebuilt, build auto-bumped `20260915-552`→`20260915-562`, catalog 799.

## 496 share-original audit (canonical)

User: "移动原牌、牌名变回原牌，检查所有交牌类技能有没有同类BUG".
`resolveBattleDrill` now MOVES the original card and never duplicates:
`battleDrill` points the picker at `_entitySourceCard` (the entity hand card
converted by `convertAs`, only when that card really sits in a pile), so the
prompt bar and battle log show the original card name (刺杀 → 杀（普攻）);
`pileOf` locates it across every unit's hand/discard/consumed (enemy-owned
cards may already have been returned to the enemy shared pile) and splices it.
The 495 `copyPlayable` fallback is deleted; a missing card ends the prompt and
unlocks (English rule "it must never duplicate that card"). Covers 6
conversion entries: 刺客胶衣, 魅魔钢叉, 鬼王扑克, **淫技技师手套**,
疯狂射击, 终焉鬼影斩. In-place conversions (快乐玩具 / 冰心双刺剑) still
move the original object without copying.
Full audit of every share/loan skill found and fixed a second real bug:
`cardIdentity` keeps only `originSide`, not `stolenFromUid`; after a load an
enemy card has only `originSide=enemy`, and the naked guard
`if (!card.stolenFromUid) card.stolenFromUid = giver.uid` whitened it into an
ally resource via `CardOwnership.destination` (same family as the 495 gap,
and log/pile agree on the wrong side). All 22 assignment sites now use
`!stolenFromUid && !originSide`, matching the archived "keep existing
ownership" rule; cross-side steals still tag the enemy victim. All 38
`hand.push` sites and 21 share/loan entries move the same object (splice +
push, no card-count growth); 4 designed generators (解答迷惑 / 杀欲窥视 /
影舞步 / 拷贝魔眼) carry `temporary` / `void` and never enter the deck cycle.
Long-term rule: no share/transfer entry may create a new card for the deck
cycle, and ownership writes must check `originSide` first; a red 495/496
guard blocks packaging and pushing. 11 bundles rebuilt, notice 150 lines,
492 packaging discipline and 549 grouping detail unchanged, catalog 799.

## 497 daily bug discipline (canonical)

User: "今天修复的BUG记下来，避免后续更新技能没有补上。严格检查今天更新有没有BUG和副作用".
Three real bugs fixed today, now permanent regression criteria:
(1) 495/496 converted-hand duplication: relics/skills converting an entity hand
card via `CardUtils.convertAs` (刺客胶衣, 魅魔钢叉, 鬼王扑克, 淫技技师手套,
疯狂射击, 终焉鬼影斩) discard the original and never put the product in a pile;
【战斗演练】 used to `copyPlayable` a new ownerless card into the ally deck
cycle. It now points the picker at `_entitySourceCard`, locates the original
with `pileOf` across all units, splices it, shows the original card name, and
never duplicates. (2) 496 load-time ownership whitening: `cardIdentity`
keeps `originSide` but not `stolenFromUid`; an enemy card with only
`originSide=enemy` was tagged `stolenFromUid = giver.uid` by naked guards and
returned to the ally pile. All 23 ownership assignments now require
`!stolenFromUid && !originSide`; the reverse case (an ally-owned card stolen
back by 窃取) is fixed by the same rule. (3) 497 `_repeat` extra-settlement
copies pass `isEntityCard` but sit in no pile; they used to open a share
prompt that could not deliver. `battleDrill` now excludes `card?._repeat`.
Future-skill checklist (must pass for every new/updated skill, relic or
share entry): (a) register any new `hand.push` site in `PUSH_REGISTRY` and
state whether it moves the original or is a designed `temporary`/`void`
generator; no copy-style share; (b) guard every `.stolenFromUid =` with
`!originSide` and verify `CardOwnership.destination`; (c) every new
`convertAs` entry carries `convertedFrom` + `_entitySourceCard` and joins the
495/496 six-entry matrix; (d) verify all three unlock paths of a pending
share (deliver / skip / missing card) plus `resumeInterruptedActions`;
(e) `_entitySourceCard` is the single ownership truth, never create an
ownerless card for the deck cycle. Guards use dynamic scanning (not hardcoded
counts) and run in the `prebrowser` gate via the catalog battle group.
Strict recheck of today's 67-file diff: 22 ownership upgrades are pure guard
additions; `CardOwnership.fix` only sets `originSide` when `stolenFromUid`
exists and `teamPile` is shared per side, so only the load-time state changes;
`_repeat`, shared-pile multi-enemy, hook chains, missing-card unlock and
reverse whitening all pass live browser matrices with zero JS errors.
11 bundles rebuilt, notice 150 lines, catalog 799, 492 packaging discipline
and 549 grouping detail unchanged.

## 498 recheck (canonical)

User: "再次复查". Third independent pass over today's 70-file diff found and
fixed one remaining edge introduced by 496: `pileOf` searched only
hand/discard/consumed, so if a reshuffle moved the converted original card
from the discard pile back into the deck while the 战斗演练 prompt was pending,
delivering it to a teammate hit "card not in any pile → abandon", leaving a
prompt that shows the original card name but cannot deliver (same family as
the 497 `_repeat` case, different trigger). Reproduced in the real publish
browser; `pileOf` now also checks `unit?.deck`, splicing the very same card
out of the deck into the teammate's hand — total card count unchanged, never
duplicated, ownership travels with the card.
Discipline gap closed: all 9 `convertAs(` call sites are now scanned
dynamically (8-line window after the call, since the extra object spans
lines); each must carry `_entitySourceCard` or be a registered exception.
The two exceptions are in-place rewrite (冰心双刺剑, `Object.assign(card,
converted)`, card itself stays in a pile) and enemy-AI product (无脑冲撞,
actor.ref !== aileng, never enters battleDrill). REVERT injections simulating
"future new convertAs missing anchor" and "existing anchor deleted" both turn
the guard red precisely.
Strict recheck: 6 conversion entries × normal/loaded-enemy 12 VM cases, 7
share entries × 2 scenes, hook chains, shared-pile multi-enemy, reverse
whitening, `_repeat`, missing-card unlock, and the new washed-into-deck scene
all pass live browser matrices with zero JS errors. The `actor.side !==
"ally"` branch is an unreachable legacy dead branch (no enemy data source
defines 战斗演练), not introduced today and left untouched. `check:all` 7/7,
lint 0, all REVERT matrices precise, historical live suites green. Four-way
sync and notice embed 【498 再次复查】, notice 150 lines, catalog 799,
11 bundles current, build auto-bumped; 492 packaging discipline and 549
grouping detail unchanged.

## 499 four monster skill test (canonical)

User: "测试4个新怪物技能". Dedicated real-publish-browser live suite for the
four 488 demon-castle normal monsters (19/19), using the real
`DemonCastleSkills`, `BattleTurnState.resetBeginTurn`, `BattleCards.put`,
`BattleLines.skill` and 478 cast chain, no mocked settlement.
- 精华喷射 (魔后的精奴): discard 1 card to restore 1 intent after a teammate
spends intent; does not help a male spender while a female ally lives; a
9-point intentMaxBonus state is only increased, never clamped back to 1;
no self-trigger and no trigger without a discardable card.
- 替身术 (精灵忍者): entity / virtual / obstacle cards are prevented by
discarding 1 card into the discard pile; `type:"skill"` payloads and
`generatedBySkill` non-virtual cards do not trigger; time-stop disables it.
- 剑心 (龙人剑士): reveals a colored card, same-color cards become
unrespondable for the turn while off-color cards stay normal; per-turn
limit and color cleared at begin-turn; AI shows first, plays only same-color
cards, stops playing when none, and falls back to default AI when nothing is
showable.
- 打针 (魅魔护士): discards an entity 【杀】 to heal via the unified
`healUnit` chain for the unit's magic value (60); a group 【杀】 heals the
whole team even when the given target is an enemy; failure paths keep the
card and the per-turn limit; AI only fires on wounded allies.
All 489/490/491 fixes reproduce as fixed and no regression after 498.
Pure test round: no new bug, no product code change. Suite registered in the
catalog battle gate (797→798), 475 fixture 668/658, four-way sync and notice
embed 【499 4 个新怪物技能测试】, notice still 150 lines, 11 bundles current.
492 packaging discipline and 549 grouping detail unchanged.

## 500 generic AI intent slash (canonical)

User: "检查通用AI有杀意情况下知不知道继续使用杀牌".
Conclusion: yes, the generic AI keeps playing 【杀】 cards while it has intent;
no bug, pure inspection round, no product code change. Dedicated
real-publish-browser live suite 10/10 using real `BattleAI.choose`,
`BattleSystem.canPlay`, `BattleSystem.useCard` (including `spendIntent`) and
the `BattleAutoEnemy` auto-play loop, no mocked settlement.
Coverage: 3 intent + 4 entity kills → 3 kills played, stopping exactly when
intent reaches 0; real settlement deducts intent twice with correct log
lines and a clean damage chain; at intent 0 all entity kills are greyed out
by the `battle-card-playability.js` single truth source
`deps.isKillCard(card) && !card.virtual && !intentFree && (actor.intent||0)<=0`;
the three designed exceptions `noIntentCost` / `virtual` / skill-generated
kills still play at intent 0; a tactic card taking priority by
`tacticMove` score still hands the next decision back to kills;
`frozenSlash` blocks entity kills even with intent; 精华喷射 restoring 1
intent immediately enables another kill; an `intent=9` capped-up state
plays 4 kills and still has 5 left (no premature stop at the base cap 1);
real `autoEnemy` plays 3 kills end-to-end, deducting 1 intent each, no
idle-spin toward the 48-action limit.
Mechanism: `choose` has no "one kill per turn" guard (`playedSlashThisTurn`
only serves relic/discard rules), `autoEnemy` calls `choose` again each
iteration, `canPlay` filters entity kills against the live `actor.intent`,
and `spendIntent` deducts 1 per kill — together they make "keep playing
kills while intent remains, stop when exhausted" hold naturally.
Discipline: added to the 497 future-skill checklist — no new AI module,
dedicated `aiMove` or intent-related skill may introduce a once-per-turn
kill guard or an entry point bypassing `canPlay`; the live suite is in the
catalog battle gate (798→799), 475 fixture 669/659, four-way sync and notice
embed 【500 通用 AI 淫气连续出杀复查】, notice still 150 lines, 11 bundles
current. 492 packaging discipline and 549 grouping detail unchanged.

## 562 package receipt (canonical)

User: "出包". Built under the 492 discipline (three independently
extractable ZIPs), the 549 grouping detail (root asset archive in part2)
and the 494 pre-package must-check (test-battle enemy picker point-by-point
verification in a real browser).
Remote baseline `9a2aa23c` (500-sync, 2002 blobs); full zip
`ops/package/.full/562-full.zip` 80,426,808 B with every git blob SHA
matching the remote tree (DIFF 0 / EXTRA 0), the three ledger files taken
from remote blob originals.
Deliveries: part1 47,045,205 B / 303 entries, part2 33,381,625 B / 1699
entries, desktop ZIP 46,898,704 B with a single `app.asar` entry whose
bytes equal the 52,739,831 B original kept in `deliveries_backup/562-split/`.
All three pass the <=49,000,000 B / <50,000,000 B / <=49 MiB limits; no byte
slices, no split volumes, no merge tool needed. Old 549 three ZIPs backed
up to `deliveries_backup/549/`.
Verification: `verify_three_zips_562.py` 16/16 (including the new
494-mandated "test battle picker contains all new monsters" check),
`smoke_two_zips_562.js` 13/13 from part1 alone over real `file://`
(S11~S13 point-by-point: 48 cards, four new monsters at index 44~47
selectable, real battle with `missionId=demon_castle` and all skills, zero
JS errors). 480 A4 and 492 B4 asar baselines synced to 562 without touching
discipline anchors or REVERT matrices (6 + 11 groups precise). Discipline
file gained a "562 落地记录" section; 492/480 history and 549 detail intact.
`check:all` 7/7, lint three 0, key guards 0 red, 115 REVERT groups precise.
Package round does not push: remote ref still `9a2aa23c`, build
`20260915-562` / electron `26.0915.562`, notice 150 lines, catalog 799,
11 bundles current unchanged. Only the two guard baselines and the
four-way receipts are pending for the next push.

## 501 demon castle BGM and picker role (canonical)

User supplied a screenshot: the four new monsters had no descriptor line under
their names in the test-battle picker, and the battle BGM was the machine
factory theme instead of the new demon castle music.
Root causes: (1) `VillaTestUI.selectable` renders `<p class="role-line">` only
when `u.role` exists, and the four 488 monster entries had no `role`;
(2) the `demon_castle` mission had no `bgm`, so `GameBGM.battleTrack` fell
through to the default `battle` key = `machine-factory-battle.ogg`, even though
`testBattleMissionId` already resolved a pure four-monster selection to
`demon_castle`.
Fix: added four roles (弃牌补淫气 / 弃牌防伤 / 同色不可响应 / 弃杀治疗) with no
change to stats, skill text or AI logic; copied `魔王城普通战斗.ogg` byte-for-byte
from the 487 asset bundle to
`publish/assets/new-bgm/demon-castle-battle.18fcfadd.ogg`
(4,409,710 B, SHA256 `18cccf0b…14d0e`, Vorbis 44100Hz 2ch / 193.75s) and set
it as `mission.bgm`. Asset-budget and BGM-playability uncompressed-source
whitelists synced; check-resources 366 refs. Pure four-monster test battles and
future dungeon battles now resolve the new track; mixed selections still fall
back to machine_factory. The four normal monsters have no personal BGM, and
the three four-general character themes await the undesigned elite/boss entries.
Guards: `check-501-demon-castle-bgm-role.js` 8/8 (static + VM real selection
chain) with 12 precise REVERT groups, and
`test-501-demon-castle-bgm-role-live.js` 6/6 in a real browser.
Catalog 802, notice 150 lines with an embedded 【501】 note, build
`20260915-564` / electron `26.0915.564`, 11 bundles current. Not pushed, no
package issued.

## 564 package release (2026-12-16, user "出包")

User chose the 49 MiB interpretation: the 501 demon-castle battle track
(4,409,710 B, byte copy from the 487 asset bundle) pushes the desktop single
ZIP to 51,310,748 B — still <= 49 MiB, Deflate level 9, one entry `app.asar`,
`testzip()` clean and openable in 360压缩, but above 50,000,000 decimal bytes
(LZMA 50,651,551 B and BZIP2 50,863,206 B also cannot fit 50M). Only the
desktop ZIP is released under the 49 MiB rule; both project parts still pass
all three limits. Guards 480 A4 / 492 B4 asar baselines synced to the 564
measurement, B-group discipline anchors and REVERT matrices untouched,
discipline file gained a "564 落地记录" section.
Remote `a9aec55d` (2006 blobs); `564-full.zip` 84,826,938 B
(SHA256 `53e95280…4e34`) with per-entry git blob SHA DIFF 0 / EXTRA 0.
`make_two_zips_564.py` follows the 549 grouping plus the 564 evolution (the
501 track is a byte copy of the OGG inside the asset bundle, so it goes to
part2 with the archive): part1 47,046,852 B / 303 entries,
part2 37,780,108 B / 1703 entries, union 2006. `app.asar` 57,153,155 B
(`3ac63a94…c9b7`) stays in `deliveries_backup/564-split/`; desktop ZIP
51,310,748 B (`1fd0627a…a727`) extracts byte-identically. Old 562 three Zips
backed up to `deliveries_backup/562/`.
494 pre-package checks: 501 live 6/6, 493 live 7/7, 488 live 12/12;
`verify_three_zips_564.py` 16/16, `smoke_two_zips_564.js` 15/15 (S11~S13
picker roll-call, S14 four role-line texts, S15 mission.bgm / battleTrack
new track / mixed fallback). check:all 7/7, lint three zero, 18 guards zero
red, 127 REVERT groups precise, 11 bundles current. **Package rounds do not
push**: remote ref remains `a9aec55d`, 5 PUTs follow next round.
Risk kept on record: the desktop ZIP exceeds 50,000,000 decimal bytes, so
platforms enforcing a decimal 50 MB limit will reject it; 49 MiB platforms
and 360压缩 are unaffected.

## 565 discipline evolution (2026-12-16, user "桌面版不再限制包大小，记住")

**The desktop single ZIP no longer has any package size limit**, replacing the
temporary 564 "49 MiB interpretation". No check for <=49,000,000 B,
<50,000,000 B, <=49 MiB or any other numeric bound applies to the desktop ZIP;
the 564 desktop ZIP of 51,310,748 B is kept as-is, with no need to transcode the
501 track, change the grouping shape, or shrink back under 50M decimal. The 564
receipt's risk note about platforms enforcing a decimal 50 MB limit is revoked.
Unchanged: 492 single ZIP (exactly one `app.asar` entry), 3 independent Zips,
360压缩 openable, 480 slice exception revoked, 549 grouping rule, 494
pre-package checks, **all three limits still apply to the two project parts**,
package rounds do not push / push rounds do not package, per-entry git blob SHA,
byte-identical asar extraction. Guards 480 A2 / 492 B2 desktop size branches
synced to "no limit" (non-empty file only); B-group discipline anchors,
A-group static contracts and REVERT matrices untouched;
`verify_three_zips_564.py` checks 02/14 synced; discipline gained a
"565 口径演进" section, 564 record retained as history.

## 566 card flight anchor self-healing (canonical)

User reported the enemy's 与我一战 card staying at the top-left instead of flying to the
player, then asked to audit **all cards** for the same class of bug. The audit found it is not
duel-specific: all 60 entity card types share it. `ui-battle-scene.js` rebuilds the whole
`.battle-screen` innerHTML on every render, while `enemyPlay` / `virtualPlay`, `flyPlay` /
`flyPlayAoe`, `playCard` and transfer animations cache `.unit-art` / `.public-zone` elements
before their `await waitHold` / `await ready` windows. A throttled render inside such a window
detaches those anchors; `getBoundingClientRect()` becomes all-zero and
`BattleEffectGeometry.center()` returns (0,0), so both the flying card and its target line land
in the top-left corner (pre-fix real-publish evidence: 4 representative cards under
renderDuringWait all had first=(0,0), width 0px, single-frame tracks).

Fix: `center()` gained `refreshAnchor`, a single source of truth, and `BattleEffectCardDOM.create` now parks a newly created flying card off-screen until the caller sets left/top (no first-frame flash at the body default position); that re-resolves a stale
element by `[data-target]` uid, `.public-zone`, `[data-pile-zone]` or `[data-hand-owner]`
against the current DOM; `BattleEffectUtils.center` exposes the same function to every flight
chain. No mechanics, numbers, 383 skill-card no-flight, 464 targetless exemption, 477
one-line-per-cast discipline, flight chains or scene renderer were changed; no second line or
flight entry was added. After the fix: 60 card types x normal / render-during-wait = 120
scenarios, 120/120 flights start at the enemy portrait, 102 line geometries correct
(42 single-target + 5 AoE + 4 ally-target, doubled), 18 targetless self-buff scenarios stay
line-free by design, zero JS errors. Added `check-566-card-anchor-stale.js` (10 static + VM
checks), `check-566-injects.js` (14 REVERT keys) and `test-566-card-anchor-stale-live.js`;
four-way docs sync, inlined 【566】 notice (still 150 lines), catalog 3 entries (802→805,
lives 670→671), 475 counter and lineage-chain sync, 21 version-stamp fixtures 564→565
(auto-bumped `20260915-567` / electron `26.0915.567`), 11 bundles current.
Repair round: no push, no package; remote `main` stays `fa7968ef`, deliveries stay the 564
three ZIPs.

## 567 packaging (canonical)

After the 566 card-flight anchor repair push, user asked to "出包" (package).
Three independently extractable ZIPs are always present in deliveries/:
full project part1 47,049,118 B / 303 entries, part2 37,799,590 B / 1706 entries,
desktop single ZIP 51,312,051 B / one `app.asar` entry.
Full archive `.full/567-full.zip` 84,848,686 B matches remote baseline `148f17ac`
(tree `7f0131e3`, 2009 blobs) per-entry git blob SHA with DIFF 0 / EXTRA 0;
three bookkeeping files take remote blob values. The two parts are disjoint and
their union is 2009 entries; extracting both into one directory restores the project.
`app.asar` 57,159,008 B (`3ff9cadf…a49e`) lives only in `deliveries_backup/567-split/`;
the old 564 three ZIPs were backed up to `deliveries_backup/564/`.
480 A4 / 492 B4 asar baselines synced to the 567 measurement; discipline gained a
"567 落地记录" section. 494 pre-package check: four live browser suites
(501 6/6, 493 7/7, 488 12/12, 566 9/9); new `verify_three_zips_567.py` 16/16 and
`smoke_two_zips_567.js` 16/16 (S16 verifies the 566 fix inside the package under a
real render-during-wait so the flying card never lands at (0,0)).
The desktop ZIP has no size cap per the 565 long-term rule; both full-project parts
still pass all three limits. Packaging rounds never push: remote stays `148f17ac`,
`.remote_head` stays `81470b51`, and this round leaves 5 PUTs for the next push
(two guard baselines + three bookkeeping receipts).

## 568 player-visible terminology (canonical)

User asked why the old term still appeared ("出现杀意2个字了，没有修改成淫气怎么回事").
488 shipped three classes of player-visible strings with the draft's old word:
the 精华喷射 skill description in data-demon-castle-enemies.js (startup bundle),
the 精华喷射 battle log in demon-castle-skills.js (battle-skills bundle), and
488/490/499/500 notice entries in update-notice-recent.js (hall bundle).
The 491/500 exact-phrase exemptions in the out-of-repo codeload verifier hid them.
568 normalizes every player-visible string to 淫气, removes all verifier
exemptions (strict zero old term across .js/.map/.html/.css/.json/.txt), rebuilds
11 bundles (auto-bumped 20260915-568 / electron 26.0915.568), syncs 27 version
fixtures, and adds check-568-term-unification.js / check-568-injects.js /
test-568-term-unification-live.js with a dynamic repo-wide whitelist scan.
Future skills, notices and bundles must use 淫气 only; no phrase exemption may
be reintroduced. Notice stays 149 content lines (150-line budget), no new date entry.
Repair round only: no push, no package; remote 8ded353c, deliveries 567 three ZIPs.

## 569 post-change test scoping (canonical)

User: "修改源码后置测试相关影响范围，不要测试无关的浪费时间，记住".
After a source change, scope post-change tests by impact before running:
(1) publish-bundles.json source→bundle mapping (build script auto-bumps by
fingerprint); (2) the affected check-XXX guards and their REVERT inject
baselines (version stamp / 475 counts / catalog registration fixture chain);
(3) the corresponding catalog `-live.js` browser suites; (4) the fixed gates
check:all 7 + three lint checks. Run only the relevant subset; unrelated
historical live suites and cross-round REVERT matrices are skipped unless the
user explicitly asks for a strict recheck / full test. Push rounds still require
expected_base + dry-run + three channels + closing push list; packaging rounds
still require the 494 pre-package must-check and the package/smoke verifiers.
The 568 term-unification repair already followed this scoping; 569 makes it
a standing rule. This round is memory + push only, no unrelated live reruns.

## 568 packaging canonical

User "出包" after the 568 terminology fix and 569 test-scoping rule. Built from
remote baseline 027a6696 (2012 blobs) under the 492 single-desktop-ZIP rule,
549 grouping detail, 565 "no desktop size limit", 494 pre-package must-check,
and 569 impact-scoped verification. Deliveries: part1 47,049,037 B / 303 entries,
part2 37,813,437 B / 1709 entries, desktop single ZIP 51,312,004 B
(SHA256 36ef868b…a797, one app.asar entry, opens directly in 360压缩).
Full archive 84,862,452 B with per-entry git blob SHA DIFF 0; asar original
57,158,945 B (34e99a38…538c) kept only in deliveries_backup/568-split/;
old 567 three ZIPs backed up to deliveries_backup/567/.
480 A4 / 492 B4 asar baselines synced to 568; discipline gained a 568 record.
verify_three_zips_568.py 17/17 (strict zero old term, no phrase exemptions),
smoke_two_zips_568.js 17/17 (S17 terminology in-package real check),
494 must-check 568 live 6/6. Per 569 only the relevant subset was run:
568 10/10, 475 11/11, 480 8/8, 492 12/12, 488 10/10, 30 REVERT groups,
check:all 7/7, three lint checks; no unrelated historical lives or cross-round
REVERT matrices. Version 20260915-568 / electron 26.0915.568, notice 150 lines,
catalog 808 unchanged. Packaging round: no push, remote stays 027a6696,
.remote_head stays 81470b51, 5 pending PUTs for the next round.

## 570 wujiang-to-character (canonical)

User reported another two-character old unit term and asked to unify it to 角色.
Following the 568 terminology fix, that old term still appeared in player-visible
text: Kelly's 坚守阵地 skill wording, notice items 【380 指向线起点】 and the
character-card storage mechanic entry, five source comments, docs/05 and this
settings document, plus a live-test comment (18 hits). All unified to 角色(牌):
角色牌 / 从自己角色牌起线一致 / 扣置于角色牌旁 / 置于角色牌上的牌均为移出游戏.
No mechanic, numeric, notice line/item count or catalog registration changed.
Long-term guard: check-568-term-unification.js extended to dual-term (11 checks,
A1/A6 dynamic scan, new A9), check-568-injects.js to 15 REVERT groups
(oldGuardText / oldGuardNotice / oldGuardBundle simulate future regressions),
test-568-term-unification-live.js to 7 checks (A6 real-browser verification);
external verify_codeload.py now asserts zero old resource term and zero old
unit term with no phrase exemptions. Per the 569 scoping rule no new guard round, catalog entry
or 475 count was added — only the relevant existing subset was extended.
11 bundles rebuilt; version auto-bumped to 20260915-569 / electron 26.0915.569;
27 version-stamp fixtures synced; historical receipts keep 568 per 474.
Packaging/push untouched: remote stays 027a6696, deliveries still three 568 ZIPs.

## 571 elite (canonical)

User supplied the elite-enemy design for 魔国首都布兰迪克：魔王城: 四大将普雷希
(820/51/65/64, bloodlust 1, hand limit 4, draw bonuses 1/1). ref=preshi reuses
PreshiSkills 女王威压 / 女王榨取 (the drain AI prefers allied male characters);
new limited skill 女王调教 marks an enemy, then entity single-target kill cards
that damage the marked target draw 1 card and restore 1 淫气, and a kill resets
the limited use plus +1 hand limit for the battle; AI prefers 蓄力 + single kills
on the marked target. Ten-line pre-battle special dialogue when 贝丝妲 is in the
party, entrance line and three skill lines added. Portrait and dedicated BGM from
the 482/487 asset bundle wired in; elite nodes now use the formal elite, BOSS
still uses the machine-factory temp pool, mission devLocked stays locked.
**User rule "欲就是淫"**: 【欲杀】is the existing 【淫杀】; 欲斗→淫斗,
欲肉派对→淫肉派对; all future names use the unified 淫 term, never a new 欲
card name; 杀意 stays 淫气 per the 312 rule. Two new tactic cards at 4000
莉莉丝元 each and two relics (魅魔女王鞭 locked skill / 魅魔女王母乳 active
once generating 2 void 【淫杀】) landed. Butler manual elite goals, bounty hunt
tasks, shop/drops/codex, notice【571】, catalog 811, bundle manifest and global
names synced. User "创建几个文件，防行数": five new source files each ≤141 lines,
seven touched hook files all within the 189-line hard limit. Guard, 17 REVERT
groups and real-browser live check added. Round: local commit only, no push,
no package.

## 572 audit (canonical)

Checked whether the new dungeon unlock locks the character 普雷希: no such logic.
Character preshi is `locked:true` in the character template and is unlocked by an
independent story chain (defeat mech_ai_dragon → preshiUnlock →
completePreshiUnlockEvent); the institute dungeon requires preshi/mieryula
unlocked, and the demon-castle story requires clearing the institute on
adventure difficulty, so character unlock is an indirect prerequisite of the
dungeon opening. `devLocked:true` and the 481 note about "普雷希状态流转" stay
as design TODO, not a bug. Fixed 5 real bugs: battle-setup now uses
`ref: e.ref || e.id` (PreshiSkills reuse was dead), elite 女王榨取 is active
with a preshiDrain card and AI prefers allied males, kill bonus writes
`stats.handLimit` (the engine's only consumed field), usedQueenMilk is reset
each turn and registered in skill-once-per-turn, plus 571 poolFor / BGM
whitelist recheck. Guard 11/11, 19 REVERT groups, live 10/10, related REVERT
chain 157 groups all precise, check:all 7/7, lint 0. Build stamp
20260915-573. Audit round: no push, no package.

## 573 open (canonical)

Demon castle is now formally open (devLocked / devHint removed, requiresFlag
demonCastleUnlocked kept). Opening temporarily locks the playable character
普雷希 via DemonCastlePreshiLock (single source of truth): only an already
unlocked preshi is locked, level / exp / stats / enhance / hp are never touched,
and the locked character is removed from the party. The first defeat of the elite
four_general_preshi automatically re-unlocks preshi through both settlement
hooks (client log + server notices), clears the lock flag and restores hp,
keeping previous level and attribute enhancements, idempotently. Legacy saves
with demonCastleUnlocked are migrated by syncDemonCastlePreshiLock. The elite
node group is GameDataDemonCastleEliteGroup: four_general_preshi,
demon_queen_thrall ×2, succubus_nurse, shared by enemiesFor / eliteGroup /
poolFor / fromIds with A/B labels; BOSS still falls back to machine_factory.
Guard 7/7, 21 REVERT groups, live 8/8, check:all 7/7, lint 0. Build stamp
20260915-580. Landing round: no push, no package.

## 574 hell pool (canonical)

Hell (heroic) difficulty scales the demon castle elite fixed group (573) to 300%
and attaches the two drop relics (魅魔女王鞭 / 魅魔女王母乳) only to the elite
four_general_preshi; the enemy-relic badge, skill page and effect chains are
verified in a real browser. The playable character 普雷希 still has exactly two
skills; 【女王调教】 belongs to the elite enemy. Its 调教 mark (runtime field
trainedBy) previously had no visible badge; statusIcons now renders a dedicated
training-mark capsule badge with a full tooltip, hidden when the marked unit is
dead, coexisting with other status icons. CSS class .status-icon.training-mark
is distinct from sensitive-mark. Guard 6/6, 15 REVERT groups, live 6/6,
check:all 7/7, lint 0. Build stamp 20260915-580. Landing round: no push, no package.

575 character preshi training (canonical): the playable character 普雷希 now
has three skills; the 571 limited skill 【女王调教】 is added as an active 🔺
skill with a queenTraining skill card (noIntentCost). The elite-skill guard
now accepts any unit owning 【女王调教】, so the elite enemy and the character
share one implementation of useQueenTraining / afterTrainingDamage / aiMove.
Three voice lines are added to the preshi line table and CharacterSkillAccess
registers the card as an enemy-target skill. The 478 line cast, icon flight and
the 574 training-mark badge apply to the character side unchanged. Build stamp
20260915-580, notice 150 lines, catalog 820. Landing round: no push, no package.

576 void cards end-of-turn consumption (canonical): the void property now
has a second rule in addition to "consumed when it leaves the hand": any void
card still in the hand at the end of its holder turn is consumed as well.
BattleVoidCards.consumeAtTurnEnd is called from BattleEndPhase.run after all
end-phase steps, before cleanupTurn; it is a rule settlement, so it still runs
when time stop empties the steps, and does not run while the end phase is
suspended. Status cards keep their existing statusExpiresEndTurn chain and are
never handled twice. Build stamp 20260915-580, notice 150 lines, catalog 823.

580 package release (canonical): three independent ZIPs, 2036 blobs, 20260915-580, desktop ZIP size unlimited per 565, void-card end-turn consumption verified in-package.

581 four fixes and 582 active-relic grey-out audit (canonical): queen milk
generated cards now land via gainCards instead of an unconsumed draw event;
queen pressure doubling cues emit only after a real hit, never on a dodge;
counter-trigger buttons are compact flex buttons; dark-power black slashes show
a dedicated darkAttackFx flight. All 10 active relics now grey out once their
per-turn use is spent: the hand skill bar passes disabled, ghoul breast uses a
turn-number registry entry, and non-skill booleans are excluded from autoFlags;
army order remains unlimited. Build stamp 20260915-585, notice 150 lines,
catalog 827.

586 dependency wiring and relic conflict audit (canonical): espree and its
acorn family are wired from the permanent QA dependency directory via
ensure-qa-bins, so runtime risk checks no longer fail with MODULE_NOT_FOUND.
The queen whip no longer treats an extra slash resolution segment (as produced
by the Edis chainsaw sword) as a new card use: one entity single kill triggers
exactly one virtual pleasure kill, matching the extra-segment discipline used
by queen training and other hooks. Small profit picker flow verified end to
end with a real 3-of-1 popup. Build stamp 20260915-587, notice 150 lines,
catalog 829.

589 active-skill grey-out discipline (canonical): any active skill or active
relic whose uses are exhausted must be visibly greyed out with a state reason,
never merely lose its click handler. Every new or changed active skill must
wire the UI disabled/usable single source of truth, the once-per-turn registry
(SPECIAL turn predicates and autoFlags exceptions), the equipment predicate,
and the live test matrix; unlimited-use skills (e.g. army order) must be
explicitly exempted so they are not wrongly greyed out. Guarded by
check-581-four-fixes A9/A11 and their REVERT injections. No product code,
notice, bundle, catalog or build stamp change in this discipline round.

587 package (canonical): three independently extractable ZIPs (two full-project
parts plus one desktop ZIP holding a single app.asar), 2050 blobs bound to remote
5087c89f with per-entry git blob SHA diff 0; desktop size uncapped per 565.
Package-level 494 checks cover 581/582/586 fixes and 588 queen-training scope
via 17/17 verification and 19/19 smoke (S19). Build stamp 20260915-587,
electron 26.0915.587, notice 150 lines, catalog 830. Package round does not push.

## 591 demon castle boss: Demon Queen Ein

- `demon_queen_ein` (boss, female): attack 64, magic 75, speed 74, HP 1200, bloodlust 2, hand limit 3, draw 2+2, initial draw 4+3. Source dungeon: 魔国首都布兰迪克：魔王城.
- Skills: ⭐ Lamia Tyranny (stackable "tyrant" marks; extra slash resolutions equal to mark count; hitting an unmarked foe clears prior marks), ⭐ Demon Sword System (extra group-slash resolutions equal to ♠ cards in hand), ⚔️ Return Demon Eye (once per play phase, judge and record suit; after taking same-suit entity-card damage, take one card from each enemy).
- Drops: 速杀 (slash, 5000), 整理箱 (consume, 6000); accessories ⚔️ 魔后刺剑 (discard all consume cards for bloodlust cap and reset) and ⭐ 魔后宝石 (draw 1 at enemy end phase if no entity-card damage dealt to owner).
- Bundled as six split source files to respect the 189-line cap; boss group, bounty hunt, butler manual boss targets, test-enemy picker and two status badges are all derived from the same data source.

## 592 demon castle pool cleanup and four card artworks

- The 481 skeleton-era temporary machine-factory enemy pool is removed: poolFor now reads only `GameData.enemies[missionId]`, and all three demon-castle node types resolve fixed groups (573 elite group, 591 boss group) within the six-entry self-owned group. Dungeon nodes, test picker, templates, butler manual, bounty hunts and fromIds share that single source; no machine-factory enemy can leak in.
- All four demon-castle drop cards (571 pleasure duel / pleasure party, 591 speed kill / organize box) now have dedicated 384x384 dark-painterly card artworks, watermark-free and named by content SHA256 prefix, registered in `card-art.js`; card-art total 68 -> 72. Drops, market, codex and hunt rewards are unchanged.
- Historical 481/488/493/573 guards, inject tables and live tests are synced to the no-temporary-pool wording; a new 592 guard with REVERT matrix and a real-browser live test are registered. Build stamp 20260915-591, catalog 836.

## 593 once-only card animations

- Organize Box discards are no longer silently removed one by one: non-void cards leave in one `discardBatch` (403 public-zone trail, stagger 0), then one equal-size `drawBatch` refills the hand; void / Edis-copy cards still go to the consumed pile silently. Two animations, each a single batch landing.
- Queen Milk now emits one `gainCards` event carrying both void pleasure-kill cards (count 2, stagger 0 via the event-level override), instead of two staggered single-card events; pending-draw flags and the hand sync cover the whole batch.
- 581 guard/live wording, a new 593 guard with REVERT matrix and a real-browser live test are registered. Build stamp 20260915-592, catalog 839.

## 594 demon castle entry relock and Ein audit (canonical)

- The demon castle mission is locked again with `devLocked: true` / `devHint: "未开发完成（怪物设计中）"` because the dungeon is unfinished; the story flag still writes, and sortie / bounty / butler manual stay excluded by the eight existing guards. `DemonCastlePreshiLock.entryOpen()` reads mission.devLocked as the single source of truth: `lockOnOpen` sleeps while closed, `syncOpenState` restores characters locked during the 573 open window (level and enhancements untouched), and `unlockAfterElite` stays for a future reopen.
- Three real bugs fixed in the 591 lord chain: `_einRepeatApplied` now clears in `BattleCardCleanup.clearPlayFlags` (reshuffle no longer disables the extra slash resolutions); Queen Rapier discards all consumables in one `discardBatch`; Queen Gem records a hit on `hpLoss || blockLoss`, so a fully absorbed block hit no longer grants a free draw.
- Speed Kill, Tyrant mark transfer, Magic Eye steal, Sword Formation, the boss AI and all drop/shop chains were re-verified in a real browser with no other bugs. Build stamp 20260915-593, catalog 842.

### 594 second audit (canonical)

- Two more real bugs fixed in the 591 lord chain: Tyrant marks were applied once per `gatlingRepeats` segment (real `useCard` measured 0→1→3→7→15, runaway combos); `card._tyrantApplied` now de-duplicates per play and is cleared in `BattleCardCleanup.clearPlayFlags`, so one played slash adds exactly one mark and the 478 skill line fires once. Magic Eye no longer consumes its once-per-turn use when the judge card has no suit.
- The Tyrant badge exists: `ui-battle-units-status.js` renders `status-icon tyrant-mark` as "暴虐N" with a full hover explanation, dark-red gradient in `publish/battle-units.css`, hidden while dead and restored on revive. Verified by 591 live A5 and 594 live C0. Build stamp 20260915-595.

### 595 second audit (canonical)

- Re-audited Lamia Tyranny and Heavenly Sword System against damage-taken / counterattack interruptions (continuation after a prompt suspends the extra `gatlingRepeats` hits). One real bug fixed: an Ophelia Guard prompt resolves the first hit through a different response-chain card copy, while the remaining hits replay a snapshot taken at interruption, so the 594 per-play de-duplication `_tyrantApplied` never reached them (live-browser marks grew 3→4→5→6→7).
- A battle-level anchor `einPlayFlags` now carries the per-play flags into resumed cards at the reaction queue, share queue, dodge resume and Ophelia guard resume; `spendIntent` clears it before each play and `BattleTurnState` clears it on turn rotation. 8/8 live-browser continuation matrix recorded in `test-595-ein-continuation-live.js`. Build stamp follows the latest bundle build.

### 596 canonical (second audit, profit scoring and heroic Ein)

- Blood thorn is also a damage-taken class skill (judgement counter after entity/virtual card damage); added to the 595 continuation matrix, 4 segments and 3 segments respectively verified with per-segment judgements.
- Small Profit AI pick now uses one scoring source `BattleAIHelpers.gainValue` (keepValue + AI attack base + slashScore + duplicate penalty) with `topBy`; legacy rank remains only as a missing-module fallback.
- Heroic Ein live test (8/8): `battleRelics` mounting, `heroic` predicate, three skills evaluated against 300% real stats, both relic effects, and the four-step dedicated `aiMove` order.
- 497 checklist extended with four new gates (vi–ix) so future skills cannot repeat these bug patterns; `check-497-daily-bug-discipline.js` A9 guards the anchors.

### 601 packaging canonical (2026-12-19)

- Built three ZIPs on remote baseline `ffdff819` (596-sync, 2078 blobs): full project part1 47,357,012 B / 309 entries, part2 40,331,149 B / 1769 entries, desktop 53,897,004 B (single app.asar entry; 59,903,486 B, SHA `a4de10ae…3d77`).
- 494 pre-package check: 14 real-browser live suites green; the 581 grey-out fixture was updated locally for the 11th active relic (591 queen rapier) but kept at remote blob values in the package per pure-increment discipline, to be pushed in the next round.
- `verify_three_zips_601.py` 17/17 and `smoke_two_zips_601.js` 20/20; packaging discipline appended with the 601 landing record. Packaging round does not push.

### 597 canonical (2026-12-19): Ein art/BGM wiring and rapier AI deadlock

- The boss art and theme were present in the 482/487 asset collection but never wired: `demon-queen-ein.3b5f358c.webp` (1248x1248) and `demon-queen-ein.2f1656b6.ogg` (uncompressed source) are now attached to `data-demon-castle-boss.js`; `GameBGM.battleTrack` boss branch resolves the theme, pure normal-enemy picks still fall back to mission.bgm.
- `BattleAI.choose` let `skillMove(relicOnly)` return the queen rapier before the boss-specific decision; `canPlay` only checked `usedQueenRapier`, so with no consumable in hand the effect returned false without consuming the once-per-turn flag and `autoEnemy` looped on the dead card, starving the general AI. `DemonCastleBossCardEffects.consumablesOf` is now the single source shared by resolution, boss AI and canPlay; the boss decision runs before generic relic skills and generic relic skills cannot reclaim the rapier for Ein.
- Verified in a real browser: no-consumable grey-out, general AI playing a slash for 384 damage while intent remains, rapier only after intent is spent with a visible consumable, once-per-turn grey-out afterwards, eight consecutive decisions with zero dead-card loops. 597 guard 6/6 + 18 REVERT groups + live 10/10; no push and no packaging this round.

### 598 canonical (2026-12-19): heroic Ein real-battle acceptance and the lesson

- Replaced injected tests with the real `BattleAI.choose` + `BattleAutoEnemy` play loop + `BattleSystem.useCard` settlement chain; hands only decide which cards the AI is dealt.
- Two real bugs surfaced only on that chain: `autoEnemy` treats `!move.target` as "stop phase", while three `DemonCastleBossAI` branches returned `{card}` without `target` (groups used `target: null`), so Ein played nothing once the eye opened; every branch now carries a legal `target` (`target: actor` for targetless/charge/draw, a living foe for group kills). 597 shielded only `relicSkill`; `normalSkill` still reclaimed the queen rapier at 60 points while intent remained, so `BattleAI.choose` now shields both skill positions via one `einRapier` predicate with the boss-specific decision ahead of both.
- Verified 10/10: 300% stats (3600/192/225/222), 1248x1248 art rendered after img.onload, boss BGM on battleBgm, eye-opening then slashes, tyranny 4 x 192 with one mark, sword system 9 x 192, rapier once when intent is spent (+2 cap, intent 4) then a slash, gem draw rules, general AI two slashes with two intent and no dead-card loop, zero JS errors.
- Lesson recorded in the 497 checklist: every boss-AI move carrying a card must carry a legal `move.target`; both generic skill positions shield boss-only cards; AI branches must be accepted through the real `BattleAutoEnemy` end-to-end loop, never by calling `aiMove` alone. 598 guard 7/7 + 14 REVERT groups + real-battle live 10/10; no push and no packaging this round.

### 599 canonical (2026-12-19): recorded-suit badge on the character portrait

- The 591 "recorded suit shown on the character card" was only a 9px / 33x16 text capsule in the corner status row, so the suit was effectively invisible. Raff's 鬼牌狂欢 uses `jokerSuitMark`, a 26x26 / 18px big suit disc in the center of the portrait; that is the reference prototype named by the user.
- Added `GameUIInfoMarks.magicEyeSuitMark` as the single source of truth: same `joker-suit-badge` disc, red for ♥♦ and black for ♠♣, purple-gold glow as a skill distinction, gated on Ein identity, one of four suits and hp > 0; exported through `ui-info.js` and rendered at both portrait mount points in `ui-battle-units.js`. The duplicate 9px status capsule was removed; other status capsules are unchanged.
- Real DOM measurement 7/7: after a real eye-opening judgement the disc shows the recorded suit, is centered on the 96x96 portrait, four-suit color matrix, active portrait 34x34 / 24px, no badge when dead/unopened/invalid suit/non-Ein unit, Raff's prototype unchanged, same-suit steal chain unchanged, zero JS errors.
- Lesson in the 497 checklist: skills that record a suit must expose it as a big portrait badge, and acceptance must measure real computed font size and bounding-box position rather than only asserting a class name; always compare against the named prototype. 599 guard 7/7 + 19 REVERT groups, 591 guard/live fixtures synced; no push and no packaging this round.

### 600 canonical (2026-12-19): magic eye real effect and multihit continuation

- Verified on the real `BattleSystem.useCard` + `BattleReactionQueue.captureHitContinuation` + `resumeInterruptedActions` chain: four-hit combos trigger the steal once per hit (4 x 3 cards), 双重打杀 two hits, a real counter prompt locks after the first hit and the remaining three resume cleanly, half-blood draw-per-hit coexists, sweeps only trigger on Ein's own hit segments, and one legally dodged segment is not a lost segment. No continuation bug.
- One real bug found: `afterDamageTaken` gated on `hpLoss > 0` only, so a same-suit entity card whose damage was fully absorbed by armor (hpLoss 0, blockLoss 20) silently skipped the steal. 594 gem, 581 fist-kill / rage marks and 596 blood thorn already use the `hpLoss || blockLoss` real-hit rule, but `EnemyDamageHooks.afterDamage` had `blockLoss` without passing it on. The full `battle-damage-hit.js → battle-damage-triggers.js → enemy-damage-hooks.js → demon-castle-boss-skills.js` chain now carries it, the guard is `hpLoss > 0 || blockLoss > 0`, and `blockLoss = 0` default keeps every historical five-argument API call byte-equivalent. Entity-card and suit guards unchanged.
- Live 13/13 including armor-absorb, six negative cases, group/multihit matrix, continuation matrix and the 591~599 regressions. Fixture lesson: clear `victoryScreen` / `pendingVictory` / `testComplete` between cases, otherwise `captureHitContinuation`'s settling branch drops remaining hits and `render` stops drawing units, which looks exactly like a product-side continuation bug.
- 497 checklist addition (㈫): hit-triggered skills must use the real-hit rule and pass `blockLoss` through the whole hook chain; multihit acceptance must include a prompt-interruption resume matrix and distinguish legal dodge from a lost segment. 600 guard 7/7 + 15 REVERT groups; no push and no packaging this round.

### 601 canonical (2026-12-19): magic eye card flight and battle log cap

- The magic eye steal does have a card-flight animation, unchanged. A real `BattleSystem.useCard` followed by `BattleEffects.drain` produces three 80x104 `steal-card-fly` back-facing cards (`is-back`, never revealed), starting exactly at the three enemy avatar centers (0px deviation) and ending at Ein's avatar; `_pendingDraw` is cleared on arrival and the hand count syncs. One card per living foe, so each hit of a multihit combo emits its own set. Single chain: `afterDamageTaken -> stealCard event -> BattleEffectEventRunner -> BattleEffectCardTransfers.stealCard -> flight.transfer(avatarEnd, revealFace:false)`.
- Player report: Abe Karuna vs the hell-difficulty (300%) Sakura Risa elite froze at 999 battle-log entries with both sides alive, suspected log cap or exhausted deck. Real-lineup check: **exhausted deck is not the cause** (clearing every pile makes `BattleSystem.draw` return `[]` immediately, no loop). **The log cap is essentially right, but the root cause is a runtime/save mismatch**: `BattleLog.push` capped `state.log` at 30 while `state.battleLog` grew unbounded, yet `GameStoreSaveLimits.lists.battleLog = 1000` and `validateRaw` rejects anything larger. Long games (Risa's undying ghoul loop, Karuna's memory-bubble prompt per entity card, the evil-eye RPS) hit 1001 entries and every autosave fails with `INVALID_SAVE_STRUCTURE`; the log panel also rebuilds N DOM nodes per render (~77ms at 999, growing linearly). `push` now truncates lazily from the same source with one entry of headroom (999). `state.log`, `clear`, `skill`, the pending-replacement branch, save validation, panel markup and compression are untouched.
- Live 10/10: 1500 real `BattleLog.add` calls converge at 999 (newest first) with a successful `GameStore.save`; a control group that injects 1001 entries bypassing BattleLog is still rejected by `validateRaw` (validation not weakened); one more real write after the overflow reconverges and saves again; panel fixed at 999 DOM entries with bounded render time; empty-deck draw loop-free; zero JS errors.
- Also fixed a flaky 601 live fixture whose B0 lineup depended on the random elite sample (occasionally drew the witherer group and produced a false red); it now uses `fromIds` like 602, with a matching anchor in the 601 guard.
- 497 checklist addition: any runtime list that grows with a long game must share the save-validation cap (truncate on the write side, keep headroom); acceptance must flood the real write chain to the cap and verify `GameStore.save` on the spot, include an overflow control group that bypasses the write side, and explicitly rule out other hypotheses (e.g. exhausted deck); panels that render the whole list must measure render time and DOM count at the cap. 601 guard 8/8 + 17 REVERT groups; no push and no packaging this round.

### 602 canonical (2026-12-19): player report recheck, 601 fix confirmed

- The player report (Abe Karuna vs hell-difficulty Sakura Risa, battle log at 999 entries, both sides alive, UI frozen) was re-checked end to end and **601's fix is confirmed**: the scenario no longer reproduces. The elite group is now pinned with `DungeonEnemyGroups.fromIds` ("witch + Risa + witch", 300%) instead of relying on the random elite sample. With the battle-log panel open, 1000 real `BattleLog.add` calls converge at exactly 999 entries with a matching label and 999 DOM rows; eight consecutive real renders take 90-145ms each (bounded, no linear growth with a long game); every real `GameStore.save` succeeds, zero `automatic save failed` warnings, zero failure toasts, no false victory/defeat, `state.log` stays at 30, both sides alive. Playing a real card at 999 entries opens the memory-bubble prompt with its "give up" button; a real Playwright click (firing the product's `onpointerdown` binding) clears the lock and the pending prompt while the log and panel stay at 999. Exhausted deck ruled out again (clearing all piles makes `BattleSystem.draw` return `[]`); a 1001-entry control group is still rejected by `validateRaw`, and one more real write reconverges to 999.
- **Fixture false alarm isolated**: calling `GameStore.save` manually while `BattleEffects.draining` makes `meta.clone` throw `INVALID_SAVE_STRUCTURE` (5 of 8 repeated runs, only with `draining=true / animQueue=2`). The product `persist` gate `stableBattle` (`!animating && !draining && checkpoint.stable`) never writes during drain, and the product chain has zero warnings/toasts; this is a test fixture bypassing the gate, not a player-visible bug. The 602 live test always awaits `BattleEffects.whenIdle()` before saving. VM real-chain control: the fixed version floods 1500 entries and stabilizes at 999 (validation passes); removing the truncation reaches 1500 (validation rejected).
- Also fixed a flaky 601 live fixture whose B0 lineup depended on the random elite sample (occasionally drew the witherer group and produced a false red); it now uses `fromIds` like 602, with a matching anchor in the 601 guard.
- 497 checklist addition: long-game rechecks must wait for animation convergence before validating saves, and must separate "fixture bypassing a product gate" from "real product bug" (repeat runs to pin the trigger + product-chain warn/toast counter-evidence); fixed groups use `fromIds` rather than a random pool; pending-prompt buttons must be clicked for real (a DOM `.click()` does not fire `onpointerdown`). 602 guard 8/8 + 17 REVERT groups + live 10/10; no push and no packaging this round.

### 602 packaging canonical (2026-12-19)

- Three ZIPs built on remote baseline `b907b24` (602-sync, tree `90d505a8`, 2098 blobs). Full package 93,541,710 B (SHA256 `6eb29ec1…81c2`) with per-entry git blob SHA DIFF 0 / EXTRA 0; only 5 remote-origin values (3 bookkeeping files + 2 Playwright snapshots) were fetched. `make_two_zips_602.py` adds the third archive-asset duplicate to part2: `demon-queen-ein.2f1656b6.ogg` (byte-identical copy of "魔后艾恩.ogg" in the asset bundle, 5,684,174 B) keeps part1 under the 49M limit. part1 47,473,214 B / 310 entries, part2 46,068,518 B / 1788 entries, union 2098, all three size caps pass.
- `app.asar` 65,726,307 B (SHA256 `9b2720c8…41b8`) stays only in `deliveries_backup/602-split/`; desktop ZIP 59,660,080 B has a single `app.asar` entry and unpacks byte-identically; the old 601 three ZIPs are backed up in `deliveries_backup/601/`.
- 494 pre-packaging gate: 20 related live browser suites all green (one 598 `img.onload` timing flake rerun 10/10, no product defect). `verify_three_zips_602.py` 17/17 and `smoke_two_zips_602.js` 21/21; S15 was upgraded to the real 597 boss-track semantics (boss -> Ein track, elite -> elite track, four normal enemies -> mission.bgm), and S21 covers 597~602 modules inside the package (consumablesOf / isEin / suit mark / battleLog cap 999 / whenIdle / transfer hooks). 480 A4 and 492 B4 asar baselines synced to the 602 measured value, 492 C2 wording synced to 866, discipline file appended with the "602 landing record".
- Packaging rounds never push: remote ref still `b907b24`, `.remote_head` still `81470b51`; build stamp `20260915-618`, notice 150 lines, catalog 866, 11 bundles current unchanged. Pending PUTs (480/492 baseline syncs + three memory receipts) go with the next push. No standalone .md receipt file per the 576 cleanup rule.

### 603 canonical (2026-12-19): codex unlock hints and Gerda transfer animation

- All 38 codex unlock descriptions come from `GameData.unlockHints` (shared by the codex page, character info panel and nursery; missing entries fall back to "special story unlock"). **Ivandi already states "underwater train · warrior"**, matching `GameDataIvandi.DIFFICULTY = "warrior"` and the `run.difficultyId !== DIFFICULTY` guard in `IvandiUnlockEvents.triggerClear`; no difficulty requirement was missing there. The real gaps were five entries falling back to the placeholder (Hitwell / Preshi / Mieryula / Artina / Maria) plus Hoshino Kaiichi: the first three unlock after defeating specific elites, **Artina and Maria after clearing Orc Dungeon on Warrior** (`triggerRuinsSandCityUnlockEvent` checks `run.difficultyId !== "warrior"`), and Hoshino Kaiichi joins together with Hoshino Yi from the same **Adventure**-difficulty clear (`recordDungeonClear`). All six were rewritten from the real predicates: every unlock with a difficulty guard now names its difficulty, and unlocks without one keep their original wording. The eight essence-cost entries still derive from `unlockCost`; the three descriptions pinned by the 462 guard are unchanged.
- Gerda's "Moe Tiger Run" **does have a transfer animation**: real `BattleSetup.create` + `BattleSystem.useCard` + `BattleEffects.drain` + MutationObserver DOM measurement shows one 80x104 `steal-card-fly` face-down card flying from the damage source's avatar to Gerda's avatar, `_pendingDraw` cleared on landing, exactly one card moved. Both the 4-hit Lamia Tyranny chain and the single-slash control case produce exactly one event and one flight.
- **605 revision (the original "real bug fixed" verdict is void)**: the 3-hit group-slash chain copies the card through `sweepCard -> targetCard -> hitCard`, so Gerda pays one card per hit with one animation and one battle-log line each. This matches Hoshino Kaiichi's "one card per attack, settled hit by hit" behaviour and is **not a bug**. The 603 play-root `_entitySourceCard` guard was a misjudgement and has been removed; the skill text now states "the multiple hits or combo of one slash are settled hit by hit". Single-slash and Tyranny multi-hit (shared card object, one card) behaviour is unchanged.
- Guard maintenance: the 396 Moe Tiger Run guard (static/bundle/14 REVERT literals) now matches the 603 play-root predicate and the 496 ownership guard; the 496 PUSH_REGISTRY registers the 591 Magic Eye steal (original-card move) and the two void Pleasure Kill copies from the Queen milk relic (burn-only, never in piles), 8/8 and 15 REVERT groups precise.
- 497 checklist addition (605 revised): per-hit triggers and once-per-play guards are distinct; never "fix" a per-hit trigger by forcing a play-root anchor. Verification must run real multi-hit chains and check hit count, transferred-card count, animation count and battle-log count agree, with a VM control that puts the anchor back; codex-style description audits must compare every entry against the real trigger predicate (including difficulty) and leave zero placeholder fallbacks. 603 guard + 23 REVERT groups + live 11/11; no push and no packaging this round.

### 604 canonical (2026-12-20): Tyranny / Demon Sword Formation vs Moe Tiger Run, no interruption bug

- User asked whether Lamia Tyranny / Demon Sword Formation against Moe Tiger Run has any "interruption" (discontinuation) bug. Following the 595 definition (remaining extra-resolution hits resuming after a popup/lock interrupts the chain), an independent deep recheck found **no interruption bug and no product code change**.
- Real publish-browser 12-spec matrix: manual-dodge prompt (real `resolveManualDodge` skip entry), Half-Demon Blood share prompt, and the `manualDodgeResume` / `reactionQueue` / `demonInvasionResume` continuation chains. All 4 Tyranny hits (256 damage) and the Formation hits land before and after interruption (605 per-hit payment: the other two targets take 3 hits each while Gerda takes 2 once the source runs out of hand cards); each hit gives exactly one card, one `stealCard` animation and one transfer log, including when the payment happens on a resumed hit; Tyranny's 4 hits share one card object and pay one card. With no visible hand card the whole slash is invalid against Gerda while the other targets still take their hits (128), with exactly one "no card to give" log, zero phantom logs and zero residual lock/queue/resume state. Tyranny still adds one mark per play, `einPlayFlags` and the root cache are cleared at play cleanup, zero JS errors.
- The 605 per-hit guard survives all four continuation copy sites (`captureHitContinuation` base / damageAction / groupCard, `BattleDodgeResume.queue`, `BattleManualHitResume` hitCard). VM runs real `allowKill` over continuation card snapshots built before the payment (595 strict style): the 605 version transfers 6 cards over 6 segments, while putting the root anchor back reproduces the 603 misjudgement with only one transfer.
- 497 checklist addition (605 revised): after a popup interruption, verify all four continuation copy chains keep their remaining hits and the remaining-hit count agrees with transferred-card / animation / battle-log counts, and there are zero phantom logs and zero residual states; continuation snapshots must be built before the payment for a strict control. 604 guard + 26 REVERT groups + live 10/10; no push and no packaging this round.

### 605 canonical (2026-12-20): Moe Tiger Run is a per-hit trigger, not a once-per-play guard

- User: "this does not look like a bug; like Half-Demon Blood the trigger pays one card per attack, the description should be corrected". The 603 verdict that the 3-hit group-slash chain was a real bug is void: `_gerdaRunPaid` now sits on the settled card face again (the play-root `_entitySourceCard` guard is removed), and the skill text states "the multiple hits or combo of one slash are settled hit by hit", same wording family as Hoshino Kaiichi. Demon Sword Formation pays one card / one animation / one log per hit; Lamia Tyranny's 4 hits share one card object and still pay one card; single-slash and the 496 ownership / transfer-animation chain are unchanged.
- Real-browser evidence: 603 live 11/11 (3 hits = 3 cards), 604 live 10/10 (continuation chains land every remaining hit, counts agree, no phantom logs), 604 guard 9/9 with 26 precise REVERT groups, 396 guard 21/21 with 14 REVERT groups. Once the damage source runs out of visible hand cards, later hits on Gerda are invalid per "otherwise this slash is ineffective against you", while the other AOE targets keep their hits.
- Descriptions corrected in place: notice entries 【603】③ and 【604】, the 497 checklist additions (㈮ / ㈯) plus new ㈰ (per-hit triggers vs once-per-play guards, description must state hit-by-hit, VM control must put the anchor back). 603 guard/live, 604 guard/injects/live, 396 guard static+bundle+REVERT literals all follow the per-hit wording. Build 20260915-625 / electron 26.0915.625, 11 bundles rebuilt, notice still 150 lines, catalog 872; no standalone .md receipt per 576.

### 606 canonical (2026-12-20): Breaker Besta, second Demon Castle lord

- User brief landed as a second `type:"boss"` lord for the Demon Castle: female, attack 60 / magic 77 / speed 70 / hp 1300, 1 bloodlust (unified "淫气" wording per 312/568), hand limit 4, draw 2+2 / initial 4+2. Passive Chaos Power lets gained hand cards ignore the hand limit but discards all hand cards above 13; active Shadow Raid is limited to X uses per play phase (X = black cards at play-phase start), costs one black card only (no intent, corrected in the 609 third audit) and discards 2 cards from a hand-held enemy, dodgeable; passive Abyss Hand adds magic-scaled dark damage after an enemy loses its last hand card during the owner turn. Entrance line and the 4-line pre-battle exchange with Lokar in the party are verbatim.
- Two drop cards: 【暗杀】 (4000 Lilith dollars, magic-scaled dark slash applying a one-round "curse" that halves attack and magic; the dark attribute FX chain already existed) and 【冰哈酒】 (6000, consume card making all slashes free of intent this turn). Two relics: ⭐【妈妈镰刀】 (draw one black card from the deck when a slash targets an enemy) and ⚔️【妈妈母乳】 (once per play phase, generate 2 void 【暗杀】 cards that cost no intent); both lore paragraphs are verbatim.
- User: "sync bounty tasks and butler manual, create several files, do not forget the portrait, BGM, generated card art, remember". Six new ≤189-line modules keep the main files thin (data / cards / relics / skills / card effects / dedicated AI). Portrait and BGM came byte-for-byte from the 482/487 asset bundle (SHA8 names, registered in the uncompressed-source allowlist); two 384×384 dark-painter card arts were generated, watermark removed, SHA8-named and registered, card art total 72→74 with all hard-coded counter assertions synced. Bounty tasks, butler manual, test-battle picker and bounty fights all derive from the Demon Castle self pool in GameDataWorld.enemies (6→7); the boss node now samples two fixed lord groups equally, same as 347.
- Long-term checklist recorded for every future lord brief: pool-derived manual/bounty/catalog wiring, four-way card registration, thin modules, SHA8 asset naming, generated card art with counter sync, 598 AI target contract, guard + VM + precise REVERT + live browser + notice + three memory files. 399 count 43/201, catalog 875, lives 697, notice still 150 lines; no standalone .md receipt per 576. This round is local only: no push and no packaging.

- 606 strict audit canonical (2026-12-20): the breaker-besta `shadowRaid` active card must share one readiness source (`DemonCastleBestaSkills.raidReady`) across resolution, boss-specific AI and the once-per-turn grey-out guard; both generic skill positions in `BattleAI.choose` shield it via `bestaRaid`, mirroring 598 `einRapier`. Verified on the real `choose` + `BattleAutoEnemy` + `useCard` chain: X-times raid, dodge, abyss-hand dark damage, chaos-force hand-limit exemption and backlash, mother-milk void assassins, ice-ha free intent, curse halving, mother-scythe black draw; queen rapier fires only when intent is spent with visible consumables (+2 cap, intent 4), greys out after once-per-turn, and never starves the general AI. Build stamp 20260915-628, catalog 876, no push and no packaging.

- 606 second audit canonical (2026-12-20): three real bugs fixed on the actual-effect chain. (1) `playPhaseStart` for `shadowRaid` now runs on all four play-phase entry paths (turn-input, prepare-prompts, share-flow, manual-continuation); `resetBeginTurn` sets `shadowRaidLimit` to 0 and `raidReady`'s `??` fallback cannot rescue it, so bypass paths used to disable the skill entirely. (2) `EnemyDamageHooks.afterDamage` now forwards `blockLoss` to `DemonCastleBestaSkills.afterDamage`, whose judge is `hpLoss > 0 || blockLoss > 0` per the 594/600 real-hit convention; a fully absorbed dark assassination still applies the curse. (3) `chaosBacklash` now also runs from `afterCardsLanded` at the `clearPending` branch of `battle-effect-card-motion.js`, the same landing hook as `RuinsRelicEffects.afterCardsLanded`, covering drawBatch/gainCards/giveCards/stealCard after `_pendingDraw` is cleared. 11/11 real-browser second-audit live, 29 REVERT groups, catalog 877, build 20260915-629, no push and no packaging.

- 609 third audit canonical (2026-12-20): the user corrected the brief — "Shadow Raid" does not spend 杀意 (the legacy term mapped to the unified 淫气 / intent per 312/568). The mistaken "needs 1 intent" wording had been carried verbatim into six places: the data-table skill text, the manual `actor.intent -= 1` in the dedicated resolution, the `afterIntentSpend` hook call (which would wrongly trigger 489 essence-spray passives), the `(actor.intent || 0) > 0` clause in `raidReady` (disabling the X-times skill whenever intent was empty), the battle log wording and the embedded 【606】 notice entry. The card already had `noIntentCost: true`, a missed cross-check at 606 landing. All six now share the no-intent semantics; the notice stays at 150 lines, the `raidReady` + `bestaRaid` anti-spin discipline is unchanged, and the once-per-turn / AI comments are synced. New `test-606-no-intent-audit-live.js` 6/6 on the real publish browser: intent 0 with X=2 still fires, two consecutive raids keep intent at 2 with zero spend hooks and zero cost logs, leftover intent is still spent normally by a real entity slash, and the card greys out after X uses. Guard A6 adds 12 anchors, 5 new REVERT groups (34 total, all PRECISE_OK), catalog 878 / lives 700, build 20260915-630; no push and no packaging.

- 610 fourth audit + heroic Besta live canonical (2026-12-20): three more real bugs fixed. (1) `chaosBacklash` lacked an owner guard: both `afterHandLost` and the 608 `afterCardsLanded` hook forward every unit to it, so any ally reaching 14 hand cards was wrongly discarded with a "Chaos Power backlash" log and skill line; now `!isBesta(unit)` matches `countsForLimit`. (2) `b.bestaAbyssDone` stored a single `${turn}:${victim.uid}` string, so an alternating `a0→a1→a0→a1→a2` sequence fired Abyss Hand five times and double-hit the same victims; now `{ turn, uids: {} }` tracks each victim once per turn. (3) `motherMilk` and `iceHa` in `handleSkillCard` had no time-stop guard, so a delayed/continuation chain could still generate 2 void assassins or set `iceHaNoIntent` while stopped (400 "guard must not live only at the own-turn entrance"); both now check `S.stopped(actor)`. New `test-606-heroic-besta-live.js` 10/10 on the real publish browser: heroic 3900/180/231/210 with both relics, a six-step real `autoEnemy` chain (2 Shadow Raids without intent spend, Mother Milk, 2 void assassins, entity slash), and full regression of all three skills, two relics, two cards, curse expiry, time-stop, landed hooks and zero JS errors. Guard A6 adds 7 anchors, 5 new REVERT groups (39 total, all PRECISE_OK), catalog 879 / lives 701, build 20260915-631; no push and no packaging.

- 611 fifth audit canonical (2026-12-20): one real bug fixed (the second was a 612-reverted misjudgement, see 612 canonical). (1) The curse debuff from 【暗杀】 lived only in `_curseDebuff` and never entered `statuses`, so `GameUIBattleUnitStatus.statusIcons` rendered nothing and no CSS class existed; players could not see who had attack/magic halved or for how long (same family as the 574 training mark). Now an independent "诅" capsule with full hover text, alive check, coexistence with other status icons and auto-removal on expiry, plus `.status-icon.curse-mark` dark-violet蚀光 styling. (2) 【612 REVERTED MISJUDGEMENT】 "one 【闪】 dodge wrongly triggers 【深渊之手】" is NOT a bug: per user canon, playing your only 【闪】 still means losing your last card, so `afterHandLost` → Abyss Hand's 231 dark damage is by design; the 611 `skipAfterHandLost: true` exemption was removed in 612, response-played cards and active discards share the single `afterHandLost` hook with zero exception branches. Real-browser regression: raid discarding the last 2 cards still chains Abyss Hand with dark float and per-victim idempotency, owner guard, time-stop guards, both relics and both cards all green. New `test-611-fifth-audit-live.js` 7/7, guard A6 +7 anchors, 3 new REVERT groups (42 total, all PRECISE_OK, `noAgents` upgraded to global replace after 610 receipt introduced duplicate literals), catalog 880 / lives 702, build 20260915-635, notice still 150 lines; no push and no packaging.

- 612 flash-dodge canon correction (2026-12-20): user "打出手中只有一张闪，也算是失去最后手牌". Reverted the 611 `skipAfterHandLost` exemption in `demon-castle-besta-card-effects.js`; 【深渊之手】 triggers on real hand count, so a target playing its only 【闪】 to cancel 【暗影奇袭】 legitimately takes 231 dark damage. Real-browser evidence: single-dodge → 231 / dark float / per-victim idempotency key `0:a0`; dodge+2 cards → no trigger; no-dodge discard → still 231. Full chain synced: `test-611-fifth-audit-live.js` C1 assertion reversed (7/7), guard A6 anchors on the revert (13/13), inject `noDodgeSkipHook` → `revertDodgeSkipHook` (42 REVERT groups all PRECISE_OK,挂回误判口径即打红), A8 notice assertion, notice 【611】② corrected in place + new 【612 闪抵消口径校正】 still 150 lines, three memories and the recheck report synced. Build 20260915-635 / electron 26.0915.635, 11 bundles rebuilt, catalog 880 / lives 702 unchanged. Long-term canon: "lose last card" judges by real hand count, response-played cards never exempt `afterHandLost`; reverting a misjudged fix requires both a reverse REVERT (injecting the misjudged caliber back) and real-browser evidence. No push and no packaging this round: remote `3632c722` (611-sync) still carries the misjudged fix, reverted locally, to be carried by the next push.

- 612 packaging (2026-12-20): 3 independent ZIPs from remote baseline `a13d942f` (612-sync, 2122 blobs). Full 98,000,894 B; part1 48,977,506 B / 313 entries, part2 48,990,562 B / 1809 entries, desktop 64,002,785 B (single `app.asar` 70,157,790 B, SHA `9b5dd3cd…9665`). 8 remote-only blobs (3 bookkeeping + 2 Playwright snapshots + 3 stale 581 grey-out fixtures fixed locally to the 12-relic matrix, not shipped). 612 split canon: full zip exceeds 2 x 49,000,000 theoretical capacity, so ZipInfo copies carry explicit `_compresslevel=9`, the 571 elite BGM returns to part1, the 606 Besta BGM is the fourth asset-pack duplicate in part2 and `mech-ai-dragon.mp3` balances the other side. 494 pre-pack check: 18 live browser suites + guard 7/7; `verify_three_zips_612.py` 17/17, `smoke_two_zips_612.js` 22/22 (new S22), 480 8/8, 492 12/12 + 11 REVERT groups, 581 11/11 + 37, 606 13/13 + 42, check:all 7/7, lint zero. Build 20260915-635 unchanged; packaging round performs no push, 8 PUT pending.

- 613 full-project ZIP canon (2026-12-20): user "下次出包完整ZIP分3个压缩包，因为2个都49了，记住". Replaces the 492/549/467 two-volume canon — from the 613 package onward the full-project ZIP splits into **3 archives**; the desktop ZIP remains 1 independent archive per 492, so `deliveries/` holds 4 files / 4 independently extractable ZIPs. Reason: 612 part1 48,977,506 B and part2 48,990,562 B both sit at the 49,000,000 three-limit ceiling, only viable via `_compresslevel=9` plus 612 two-way balancing; any further asset would break it. The 549 grouping rules, 564/580/587/601/602/612 asset-pack duplicate placement, 612 ZipInfo explicit compresslevel, 494 pre-pack live checks, per-entry git blob SHA and the three size limits (per full-project part) all remain in force. Names `-part1/2/3.zip`, extracting all into one directory restores the full project. The already delivered 612 three ZIPs are not rewritten; effective from the 613 package, and the 492 B1 current-shape guard syncs at that round. Written into PACKAGING_DISCIPLINE.md "613 口径演进", three memories, guard A5 anchor and the `no613Split` REVERT group.

- 614 canon (2026-12-20): user "check shadow raid count / besta seems not to play cards after the raid / AI problem / local repo never committed". ① Public shadow-raid text drops the two implementation notes (intent-free cost, dodge response chain); `noIntentCost` and `dodged` stay untouched. **Skill descriptions state effects only, never implementation details.** ② Succubus codex unlock lines no longer covered by the next row portrait: `.codex-scroll` uses `grid-auto-rows: max-content`, `.codex-char` `height: max-content`, `.unlock-line` raised z-index with `overflow-wrap: anywhere`; 38 lines measured zero overflow / zero covering. ③ **Real AI defect**: the 571/591/606 six demon-castle drop cards were missing from `check-ai-card-coverage.js` and had no `tacticScore` branches, so an enemy holding pleasure duel / pleasure party / organize box / ice-ha liquor scored 0 and ended its play phase right after the raid — the observed "no cards / no assassination". Added four active-card score branches + tacticTarget, two slashScore bonuses, three data sources into coverage audit (60 cards / 30 active / 23 slash) with A4/B3/C3/D3 dynamic assertions. **New cards must land in both the AI score chain and the coverage audit.** ④ **Raid count verdict: correct, no bug** — X is the black-card snapshot at play-phase start (all four enter-play-phase bypasses call playPhaseStart), each activation increments uses, discards one black cost, never spends intent, a dodge cancel counts as one; raidReady greys at limit, canShadowRaid closes on empty-handed targets. The real drain/landing chain confirms both void 【暗杀】 from 【妈妈母乳】 are played intent-free, so it is not an AI bug. New `check-614-besta-ai-and-raid-count.js` (16/16, 7 REVERT groups) and `test-614-besta-ai-chain-live.js` (11/11, hook-commit + real drain dual chain); 475 counters synced to 881 / 703, 11 bundles rebuilt, notice still 150 lines.

- 615 canon (2026-12-21): user "loading screen wrongly plays BGM; shift BGM timing so it starts only after elite/BOSS dialogue finishes, including special dialogue". Two real bugs: (1) the 400 fix kept the primed battle track during `battleLoading`, but `update()` still raised volume to `musicVolume` — audible BGM on the loading screen; now `heldForIntro(state)` (loading view or `battle.introSfxPending`) is the single silent-hold predicate, `primeBattle` only preloads/mutes/pauses, and `update`/`setVolume` keep volume 0 + paused while held; the 400 "never fall back to villa during loading" rule is untouched. (2) `battle-session.js` released BGM in the synchronous `playBattleStart` callback, ahead of all pre-battle dialogue; now `releaseBgm()` runs at battle start only when there is no `introWait`, otherwise after `await introWait` (elite/BOSS `pauseItems` and all seven `showExchange` special-dialogue branches), covering both per-page 3600ms×N and dismiss/10s auto-close. **Long-term rule: any new entrance演出/dialogue must gate BGM release on dialogue completion, never on opening animation or loading screen; loading only primes the track silently.** Added `check-615-bgm-after-intro.js` (13/13, 15 REVERT groups) and `test-615-bgm-after-intro-live.js` (9/9, real `BattleSystem.start` + `BattleLines.intro` + Audio play/pause/volume probe); catalog 883 / lives 704, version stamp 638, 11 bundles rebuilt, notice still 150 lines.

- 616 canon (2026-12-21): user "is breaker Besta not wired into generic AI? after shadow raid uses are exhausted no other cards are played; adjust Besta AI to prioritize steal/draw cards before raid". Generic AI was already wired (`BattleAI.choose` dedicated slot, `null` falls back to `relicSkill`/`characterMoves`/`tacticMove`/`ensureSlash`), but the 606 dedicated AI fully took over with hardcoded branches (ice liquor / assassination / slash / `drawCards`), so steal-style tactics and the 614-registered demon-castle tactical cards were unreachable and post-raid play looked stalled. Now `demon-castle-besta-ai.js` is only three前置 moves: (1) resource setup while raid not yet opened — `stealCard`, `drawCards`, `drawTeam`, `smallProfit` chosen by the shared `BattleAITactics.tacticMove` scoring, `SETUP_CAP=2` per turn with `b.bestaRaidSetup={turn,count}` reset by `playPhaseStart`; `organizeBox` excluded (discarding all hand destroys black-card fuel); (2) 【暗影奇袭】 with a legal target (user spec "prioritize this skill" unchanged); (3) heroic 【妈妈母乳】. Everything else returns `null` to the generic scoring chain, so exhausted uses / empty hand / time stop still keep playing; 598 legal-target contract, 606 `bestaRaid` two-slot shield and 614 coverage audit untouched. **Long-term rule: dedicated AI owns only prefix differentiation; normal card play must return to generic scoring; any new "fuel then burst" AI reuses `tacticMove` as single source of truth with a per-turn cap, never a self-written rank or full takeover.** Added `check-616-besta-ai-resource-first.js` (11/11, 14 REVERT groups) and `test-616-besta-ai-resource-first-live.js` (8/8, real choose+autoEnemy+useCard); 614 A5/C3 + REVERT and 606 H2 target assertions synced to the generic-AI random-target口径; catalog 885 / lives 705, 11 bundles rebuilt, notice still 150 lines.

- 617 canon (2026-12-21): user "check whether 冰哈酒 (Ice Ha Liquor) effect has any bugs". Verdict: no real bug, no product-code change. Real publish browser special live 8/8 covers the activation chain (playable at intent 0 as a `consume`/targetless+allyTarget card; real `useCard` sets `iceHaNoIntent`, enters consumed pile, writes the battle log, intent stays 0), all 26 entity slash cards at intent 0 (each playable, intent stays 0; 【淫杀】 is the sole "不消耗淫气" log exception because it resolves as direct damage outside `spendIntent`, a 335/336 legacy口径), all three intent-spend paths (`spendIntent`, 【大乱杀】 `payRampageIntent` which transparently reuses `hasNoIntentCost`, 【粘液】 non-slash still pays), `resetBeginTurn` same-turn reset + repeat activation + time-stop guard on the direct settlement entry, the post-616 generic AI scoring chain (86 > 70 threshold at intent 0 with a payable slash in hand, not part of 616 resource setup), and ally-side grey-out release. **Long-term rule: `hasNoIntentCost` is the single source of truth for intent-free; `canPlay`, `spendIntent`, `payRampageIntent` must share it; any new intent-free state must be reset by `resetBeginTurn` with a time-stop guard; any new slash-specific intent-spend path must transparently pass `hasNoIntentCost`.** Side note (out of scope, unchanged): at intent 0 without 冰哈酒, 【淫杀】 is greyed out by `canPlay` although it never pays intent — a legacy 淫杀/canPlay口径 for a later dedicated round. Added `check-617-ice-ha-liquor.js` (12 items / 15 REVERT groups) and `test-617-ice-ha-liquor-live.js` (8/8); 616/615/614 count anchors synced, catalog 887 / lives 706, 11 bundles rebuilt, notice still 150 lines.

- 618 canon (2026-12-21): user "check whether the generic AI knows intent-free effects and intent-free cards". Verdict: it does know both, but one real decision bug was found and fixed. The 614 `iceHaLiquor` tacticScore read only `actor.hand` for `type==="slash" && !noIntentCost`, drifting from the `canPlay`/`hasNoIntentCost` single source of truth, and returned 24 when useless — so `fallbackTactic` (minScore=1) played 冰哈酒 before `ensureSlash` in "hand only ice liquor / only intent-free slash / rageKill at low HP / iceHa state already on / intent 1 / frozenSlash" scenes, wasting a consume card. Now `battle-ai.js` passes `canPlay` into context and the score only recognizes an unlockable slash (`!ctx.canPlay(actor,c) && ctx.canPlay({...actor,intent:1},c)`, intent 0, state off, not frozen): 86 clears the main 70 threshold, everything else is 0 and abandoned; `_pendingDraw` slashes remain unlockable per 464. **Long-term rule: any new "unlock-type" card AI score must transparently reuse `canPlay` by simulating the resource as sufficient; never self-write a judgement from `actor.hand`; a useless branch must score 0, never 24 which lets fallback抢在 `ensureSlash` 前白打**. Real publish browser special live 10/10 covers five intent-free slash forms, ice-liquor-first chain, intent 1 → slash → ice liquor → chain, a 10-case decision matrix, no-slash no-waste and the 616 Besta scene. Added `check-618-ai-intent-free.js` (10 items / 16 REVERT groups) and `test-618-ai-intent-free-live.js` (10/10); 617 A5/noTacticScore, 614 noNewCardBranches, the coverage VM canPlay stub and 616/615/614/617 count anchors synced, catalog 889 / lives 707, 11 bundles rebuilt, notice still 150 lines.

- 618 packaging canon (2026-12-21): first execution of the 613 "full project ZIP split into 3 archives" rule. Base 3b7d358 (618-sync, 2132 blobs); full zip 98,080,320 B (06d8e18d…9d39), 5 remote-only values per convention. Three independently extractable parts: 27,212,546 B / 1063 entries, 27,205,463 B / 1063, 43,629,533 B / 6 — all within the 49,000,000 / 50,000,000 / 49 MiB limits. 549 grouping + same-side archive assets: the material collection zip plus four BGM duplicates and mech-ai-dragon.mp3 (6 entries) go to the last part3; the other 2126 entries are贪心-balanced by compress_size with ZipInfo copy _compresslevel=9. Desktop zip 64,013,258 B holds exactly one app.asar (70,182,604 B, c58bae5e…0e99), no size cap per 565; asar unpacks to 303 files = publish 300 + 3 entry files. deliveries/ is permanently 4 files / 4 independent ZIPs; old 612 three zips backed up to deliveries_backup/612/, 618 asar original only in 618-split/, 612 delivery untouched. 494 prepack must-check (7/7 + 14 live suites), verify_four_zips_618.py 17/17, smoke_three_zips_618.js 23/23 with new S23 covering the 618 generic-AI intent-free chain, 480 8/8 + 6 REVERT, 492 13/13 + 12 REVERT all green; 480/492 current-form guards and the "618 落地记录" discipline chapter synced. Build 20260915-645 / electron 26.0915.645, catalog 889, notice 150 lines, 11 bundles current unchanged; packaging round does not push, remote ref still 3b7d358.

## 620 canon · Four General Mavica

- `four_general_mavica` (elite, female): hp 920, attack 54, magic 62, speed 58, bloodlust 2, handLimit 6, draw 2+2, initial 4+3. Skills: Life-Cutting Poison Flower (single-target Slash damage becomes a permanent max-HP reduction; black bar above HP bar, not written into the description), Flying Leaf Blade (enemy turn start: discard 1, target discards same-name or takes magic-scaled wind damage), Plant Symbiosis (heals self whenever another unit heals).
- Cards: Wind Slash (4000, speed-scaled wind damage, unrespondable when speed > target, dodgeable) and Flower Elixir (10000, revive dead ally at 30% HP then refill to hand limit). Relics: Flower Queen Throne (consumables go to discard instead of consumed, draw 1) and Alwen Queen Milk (discard two same-suit cards, team heals magic value).
- 620 canon enemy group: `elf_ninja, four_general_mavica, elf_ninja` — position is fixed with Mavica in the middle; elite node samples between the Preshi group and this group; bounty eliteGroup, hunt tasks and butler manual share the same source. Wind attribute FX, audio and speed-scaling key are registered in the same chain as other elements.

## 621 canon · Hand-limit-exempt card visibility

- `GuestCharacterSkills.visibleHandCount` counts cards toward the hand limit only (discard / overflow / animation layer). `GuestCharacterSkills.realHandCount` counts all visible cards including exempt ones; `UICommon.realHandCount` renders the true count in both unit portrait badges and `BattleAIHelpers.visible` uses it as the general AI "has cards" predicate. Chaos Force (Breaker Besta) exempts every drawn card, so the limit count stays 0 while the real count must stay visible to AI and UI. Status-card exemption and the 616 resource-setup AI chain are unchanged.

## 622 canon · Real hand count in the auto-play guard

- `BattleRuntimeHelpers.realHand` is the true visible hand count (via `GuestCharacterSkills.realHandCount`), passed by `battle.js` into `BattleTurnFlow`. `BattleAutoEnemy` guards "AI chose a normal card but has no cards" with `realHand(actor) === 0`, never `visibleHand` (the count toward the hand limit). Chaos Force (Breaker Besta) and Dark Power (playable Besta, black cards exempt) both make the limit count 0 while cards remain playable; reading the limit count there silently swallowed every normal card the general AI chose. Missing deps fall back to the true visible count. Discard-phase `discardNeed`, overflow, animation-layer counts, status-card exemption and the 616 resource-setup chain are unchanged.

## 623 canon · Mavica recheck and heroic Besta replay

- `DemonCastleMavicaSkills.milkPair` is the single source of truth for the two-same-suit cost of 【阿娜温女王母乳】 (settlement, dedicated AI, `canPlay` greying). `SkillOncePerTurn.FLAGS` registers `alwenQueenMilk`, and `BattleTurnState.resetBeginTurn` clears `usedAlwenQueenMilk`; both `relicSkill` and `normalSkill` positions in `BattleAI.choose` exclude the dedicated card. 【花妖秘药】 resolves its refill through `BattleRuntimeHelpers().handLimit(target)` (the module is a factory, `handLimit` takes one unit), and `chooseTarget` allows a dead ally when `card.flowerElixir` is set (plus greying when no dead teammate exists). `BattleDamageHit` passes `blocked` into `convertSlashDamage`, so "damage dealt" counts armor-value damage as well as HP loss.
- Both 620 card arts are generated, SHA8-named and registered in `card-art.js` (76 total); data tables, relics and skill descriptions are unchanged. Heroic Breaker Besta replay on build 652: real `fromIds(hell)` + `BattleAI.choose` + `BattleAutoEnemy` + `useCard` chain plays 3 cards and lands 3×180 damage with no idle loop.
- Discipline: a "once per play phase" flag needs both registry and per-turn reset; dedicated AI cards must be excluded from **both** generic skill positions with one shared readiness predicate; active relics need `activeRelicOf` and `blockedByBattle`; factory-shaped modules are invoked with `?.()`; "damage dealt" is `hpLoss || blockLoss` with the value threaded through the hook chain.

## 624 canon · Mavica final recheck, wind audio wiring, split discipline

- 624 canon: the 620 "wind attribute专属音效" was dead code — `BattleDamageAttributes.attackType` classifies wind cards as magic attacks, so `BattleDamageFX.impact` went to `BattleAudio.magicHit` and `BattleDamageAudio.sound("wind")` never ran in the real damage chain. `impact` now prefers `damageTypes`: wind damage plays the wind sound, while magic / physical fallbacks and the whole effect sequence, attack typing and damage maths are unchanged. Real-publish three-way contrast (wind float → sound:wind, dark magic → magicHit, physical → floatSfx) leaves no regression.
- Re-check conclusion: no other true BUGs across Mavica skills, cards and relics — the player-side full play chain of 【花妖秘药】, 【花妖王座】 redirection, sweep-vs-single slash, armor-value hit conversion, multi-mate 【阿娜温女王母乳】 + 【植物共体】 stacking, once-per-phase reset, time-stop guards, AI hand-off, same-name offset, `clearPlayFlags` transient markers, and both 384×384 card arts all pass on real bundles. 616 `noRaidGuard` fixture anchor updated to the 620/623 guard text; 171 REVERT groups precise.
- Discipline (624重申): **split at 190, never compress**. Runtime sources (`publish/` + `src/original/`, `line-count.js` HARD=189) reaching 190 lines must be split by the 316 safe-split workflow — move a cohesive group of functions, aggregator forwards only, manifest order / exports / 317 equivalence / full gate green. Never trim comments, merge blank lines or squeeze strings to dodge the line cap.

## 625 canon · Mavica recheck, wind-slash dodge wiring

- 625 canon: 【风杀】 promised both "no response when speed greater" and "can be dodged by 【闪】", but the 620 hook set `card.ignoreResponse`, which clears `responseCards` in `battle-damage-resolution` and sealed the dodge too. Real-publish evidence: target holding 【闪】 still took 348 damage and lost 348 max HP via 【削命毒花】.
- Fix: a `speedNoResponse` transient mark; `BattleDamage.responseRule` narrows response candidates to 【闪】 via `{singleKill:false}`, the "cannot respond" battle log includes the new mark, `clearPlayFlags` / `CardUtils.clean` clean it, and `blocksResponse` now uses `BattleHpValue.currentStat(u,"speed")` (the ghost `tempSpeed` field is gone), matching the slash's `statOf(actor,"speed")`. Four-way real-browser contrast passes; no other true BUGs across skills, cards and relics.
- Discipline unchanged: **split at 190, never compress**; all 5 touched runtime files stay below 190 lines, `battle-damage-resolution.js` gained only an inline condition.

## 626 canon · heroic Mavica real decision-chain test

- 626 canon: "test heroic Mavica" follows the 598 heroic Ein paradigm — real `DungeonEnemyGroups.fromIds(hell, elite, four_general_mavica)` + `BattleSetup.create`, real `BattleAI.choose`, real `BattleAutoEnemy` play loop (598-style animQueue enemyPlay commit), real `BattleSystem.useCard` / `BattleTurnStart.beginTurn`. Hands are only "what cards the AI is dealt"; 620/623/624/625 harness-style tests only checked functions and direct settlement.
- 12/12 real-chain assertions pass, no new true BUG: 阿娜温女王母乳前置 (before generic relic-skill slot, discard 2 same-suit, team heal 186, 植物共体 linkage, once per turn), 花妖秘药 (30% revive, refill to hand limit 6, 花妖王座 redirection), 623 no-pair zero-spin, 625 wind-slash dodge (dodge / 174 max-HP loss / deflect still sealed), throne `pileStats.discard`, 飞叶快刀 real beginTurn chain (186 wind damage + 624 wind float type / same-name cancel), 植物共体 multi-mate, time-stop guard, zero JS errors. Data files and 623/624/625 fix chains untouched.
- Discipline unchanged: **split at 190, never compress**; no runtime source was modified this round.

## 627 canon · manual response cards single source of truth

- 627 canon: "check manual response cards" — real publish chain (BattleSetup.create → BattleSystem.useCard → real manual response DOM / product click bindings). Found one true BUG: 625 `speedNoResponse` narrowing lived only in `BattleDamage.responseRule`, while `battle-response-ui.js` computed its own `{ blackDodgeOnly, singleKill }` candidates. Wind Slash in manual response mode listed 弹反 and opened the RPS overlay even though the log already said "无法使用响应牌响应本次杀"; `resolveManualDodge` via `cards.pick` only accepts 闪, so index shifts, silent gesture clicks, and "玩家点 A 却结算到 B".
- Fix: new `battle-response-rule.js` single source (`window.BattleResponseRule`, startup manifest right after `card-utils.js`); `battle-damage.js` uses `const responseRule = window.BattleResponseRule;` and both UI rule sites use `window.BattleResponseRule(p.card)`. All other response semantics (`evaRampage`, `responseKind === "slash"`, `blackDodgeOnly`, AOE `singleKill`) unchanged.
- 10/10 real-browser assertions: normal-kill manual baseline, Wind Slash manual [闪+弹反] / deflect-only / flash-only, 625 auto-dodge regression, zero JS errors in five scenes. 625/626 history guards and REVERT injections synced.
- Discipline unchanged: **split at 190, never compress**; all three changed files <190 lines.

## 628 canon · four rechecks

- 628 canon: manual response cards vs AOE / combo continuation — **no interruption BUG**. Real publish chain: 机枪扫杀 (3 segments), 流星杀, 双重打杀 in manual mode prompt per ally, one 闪 offsets exactly one segment, remaining segments and later targets resume via `manualDodgeResume` / `demonInvasionResume` / `captureHitContinuation`; zero residual locks, zero JS errors.
- 628 canon: notice cleanup — delete all historical dated sections and their item descriptions, keep only ONE latest entry (628). `update-notice-archive.js` emptied, `update-notice-rules.js` (undated rules chapters) kept, latest badge / footer / iso synced to 2026-12-22.
- 628 canon: 削命毒花 (max-HP reduction) vs revival skills — found and fixed one true BUG. max-HP reaching 0 logged "立即死亡" but the hit outlet still called `preventDeath`: 六体女尸 wasted a body token restoring full HP (0), 丽莎 / 快速复生 hung "待复活" then revived to 0 HP. Now `convertSlashDamage` returns `"zero"` and the hit outlet skips `preventDeath` only for that; standard `markDefeated` still runs. When cap > 0, revival/heal still uses the reduced `maxHp` (never `maxHpBase`); 花妖秘药 refuses to revive a 0-cap corpse.
- 628 canon: 魔刀阿波罗 **can kill 丽莎** by stripping all her hand cards (不死食尸鬼 requires "若你有手牌"), with 虚弱斩杀 doubling vs empty-hand; if her hand exceeds the sealed count, 免死 works as designed. No BUG.
- Discipline unchanged: **split at 190, never compress**. 10/10 browser assertions, 6 guards / 18 REVERT groups; catalog 916 / lives 716, build 20260915-662.

## 629 canon · Mavica recheck (skills / cards / relics)

- 629 canon: four true BUGs found and fixed on 四大将玛薇卡 — ① 飞叶快刀 same-name-card check filtered `_pendingDraw` pending-animation cards (458/465 discipline: never filter them); ② 花妖秘药 revival did not clear `risaRevivePending`, so a living 丽莎 stayed "待复活" for `markDefeated` / `shouldHoldRevival` / victory chain; ③ 阿娜温女王母乳 bypassed the unified heal chain (`beforeHeal` / 圣痕解除 / 母亲照片 `onHeal` / `afterHeal` hooks), now uses `specials.healUnit` like 489 打针 via the single `unifiedHeal` entry; ④ the 628 "0 max-HP corpse cannot revive" guard missed the AI, playability gray-out and target selection — all four now share `canReviveWithElixir` as single source of truth. Framework fix: `handleSkillCard` api now forwards `specials` (also lands 489 打针 real chain).
- 629 canon exclusions (no BUG): 花妖王座 consumable redirect + draw, 风杀 speed no-response / 闪 offset, 削命毒花 0-cap death, 植物共体 (revivals do not use the heal chain by global discipline). 628 conclusions on manual response cards and 魔刀阿波罗 unchanged.
- Discipline unchanged: **split at 190, never compress**; notice keeps exactly one latest entry. 8/8 browser assertions, 6 guards / 21 REVERT groups; catalog 919 / lives 717, build 20260915-664.

## 630 canon · Mavica AI milk gate

- 630 canon: AI uses 阿娜温女王母乳 **only if any living same-side unit is not at full HP**. Necessary condition now lives in `DemonCastleMavicaSkills.hasHurtAlly(state, actor)` as single source of truth, using `BattleHpValue.hp/maxHp` on the actor's own side (`battle.enemies` for enemy Mavica, `battle.allies` otherwise); `aiLogic` text in 620 elite data and the relic definition matches. Generic relic/normal skill slots keep the full `mavicaMilk` shield (623 empty-card spin).
- Fixed two drifts of the old inline `u.hp < (u.maxHp || u.stats?.maxHp || 0)`: IEEE754 tail `399.99999999999994/400` was read as hurt → wasted two same-suit cards while everyone was full; `maxHp` falling back to `stats.maxHp` clashed with 削命毒花 reduced caps. `BattleHpValue.clean` (2 decimals) and `maxHp` truth source resolve both.
- Sufficient-side conditions unchanged: relic equipped, once per play phase, `milkPair` two same-suit cards. 629 unified heal chain / 628 zero-cap death & revive guards unchanged. Discipline unchanged: **split at 190, never compress**; notice keeps exactly one latest entry. 9/9 browser assertions, 5 guards / 21 REVERT groups; catalog 922 / lives 718, build 20260915-668.

## 630 packaging record (2026-12-22)

- 613 three-part full-project ZIP discipline applied for the second time. Base `dce77391` (630-sync, 2176 blob); full zip 102,422,955 B (`b325daa1…620`) matches remote tree blob-by-blob, 10 remote-only values (3 bookkeeping + 2 visual snapshots + 5 prepack fixture fixes intentionally left out of this package).
- part1 29,384,455 B / 1085 entries, part2 29,376,708 B / 1085, part3 43,629,533 B / 6 (asset bundle + four BGM copies + mech-ai-dragon.mp3). Desktop ZIP 68,335,197 B with a single `app.asar` (74,125,881 B, `f9c516d3…adb`); asar holds 307 files = 304 publish + 3 entry. `deliveries/` keeps exactly 4 independent ZIPs.
- 494 prepack gate 7/7 + 12 browser suites green; 4 stale historical fixtures synced, 51 REVERT groups precise. `verify_four_zips_630.py` 17/17, `smoke_three_zips_630.js` 24/24 (new S24 covering 627~630 in-package modules). 480/492 guard baselines synced to the 630 asar; `PACKAGING_DISCIPLINE.md` gained the 630 record.
- Build `20260915-668`, catalog 922 / lives 718, notice 1 period 1 item, 11 bundle groups unchanged. Packaging rounds never push: remote ref stays `dce77391`.

## 631 level cap 30 / growth +40% (2026-12-22)

- 479 demon-castle design spec listed maxLevel 30 and growthScale +40%; the 481 scaffold round deliberately left global `maxLevel` 25 / `growthScale` 1.3 untouched as an entry-opening TODO. This round lands spec item 3 (not a bug fix).
- `character-progression.js`: maxLevel 30, growthScale 1.4, expToNext extended to 30 entries (11820 / 12800 / 13820 / 14880 / 15980, +940~+1100 steps), total 162810. Full-level stats = base + growth × 1.4. ButlerManualProgress.MAX_LEVEL is a dynamic getter and follows to 30.
- 79 historical guard/live fixtures synced from 25 / 1.3 / build 668 to 30 / 1.4 / 669; the 349 balance model now samples levels 26/30 with relative conclusions. Notice keeps 1 period / 1 item (631 canon).
- New 631 guard (8 checks), 20 REVERT groups, browser live suite (8 checks); catalog 925 / lives 719, build `20260915-669`, 11 bundle groups rebuilt. Demon castle entry stays `devLocked: true`.
- Packaging/push rounds unchanged: no push, no package this round.

## 632 poison flower defeat & max-HP persistence recheck (2026-12-22)

- Three user questions, all confirmed correct by design, no product code changes.
- Test battle: poison flower drops Lokar maxHp 124→0 and hp=0; the `b.test` recovery branch `a.hp = a.maxHp` cannot revive and the branch never sets defeat — this is the 628 "cap-zero death overrides all revive/death-prevention" rule, not "Lokar cannot be killed".
- Dungeon: real chain 124→64→4→0 kills the last player character; after fatal floats drain, `settlePending` sets `defeat=true` and logs total defeat; `returnHall` / `DungeonSystem.fail` close out correctly.
- Persistence: `BattleSetup.hero` builds stats from `{...c.stats}` (copy); poison flower never touches `state.chars`. `healParty` and `syncHp` always read the original `state.chars.stats.maxHp`. Hall return shows 124/124 with no `maxHpLost`/`maxHpBase` residue; re-entering a test battle rebuilds ally at 124. No permanent max-HP reduction bug.
- New 632 guard (6 checks), 20 REVERT groups, browser live suite (9 checks); notice keeps 1 period / 1 item (632 canon); catalog 928 / lives 720, build `20260915-670`, 11 bundle groups rebuilt. No push, no package this round.

## 633 canon · Four General Kasim effect recheck

- 633 canon: real publish browser recheck found and fixed 2 true BUGs. `人鱼肉` used an unrecognized `selfTarget` flag, so the target chain treated it as an enemy-target card; it now uses the global `targetless` convention (self-use, works at full HP, no enemy needed). Its heal log unconditionally reported 240 while the actual heal cap was 200; the unified heal chain now returns the real HP delta and logs the real amount.
- All other effects conform to the 633 design: 水牢术 suit-matched discard or draw-2 + face-down (GuardKellySkills.markFaceDown), 海神波动 every 5th entity card in an enemy turn, 人鱼悲歌 four judgement suits, 人鱼圣水 status-card consumption + negative-mark cleanup (keeps positive 女体 marks), 海神之叉 compound damage with no 【杀】 in hand and once-per-turn, 人鱼女王母乳 draws for the least-hand living ally.
- 633 guard (6 checks), 28 REVERT groups, browser live suite (13 checks); notice keeps 1 period / 1 item (633 canon); catalog 931 / lives 721, build `20260915-673`, 11 bundle groups rebuilt, 109 historical guard/live fixtures synced to the new build stamp. No push, no package this round.

## 633 canon · Kasim second-pass effect recheck

- 633 second pass fixed 2 more true BUGs: 人鱼悲歌 ♥ heal bypassed the unified heal chain (`beforeHeal` heal-block / `clearHolyScar` / `onHeal` / `afterHeal`); it now uses `DemonCastleKasimCommon.unifiedHeal` with the same public hooks as 629, clamped to `healCap` so heal logs never over-report. 人鱼肉 duplicated its heal log on the real `specials.healUnit` path and claimed "受可恢复量限制" even on a full heal; now the real path logs once and the direct path reports the cap only when actually capped.
- All other edges conform: 海神波动 triggers at 5th and 10th entity cards, resets on turn change, separate buckets per actor; 人鱼悲歌 counts armor damage into X, excludes self-damage and skill payloads, defaults ♠ on an empty deck, and its ♠ retaliation does not self-trigger; 人鱼圣水 consumes every status card without `sync` rebuilding negative marks; 人鱼肉 stacks 1000→1200→1440; once-per-turn flags reset on `resetBeginTurn` and the second `useCard` is blocked; 人鱼女王母乳 ignores `_repeat` and dead allies; the four-stage exclusive AI keeps the 598 legal-target contract; save compaction keeps `kasimWave` and used flags.
- Live suite 16/16, guard A7 + 5 REVERT groups; notice keeps 1 period / 1 item (633 second-pass canon). No push, no package this round.

## 633 canon · Kasim third-pass effect recheck

- Third pass fixed 1 more true BUG: 人鱼悲歌's time-stop guard in `battle-damage-triggers.js` tested the damaged unit (`if (!tsStopped(target))`) while the effect owner is Kasim (the module already checks `!stopped(u)` per owner). `MieryulaTimeStop.mark` tags all enemies and `consume` removes tags one by one as enemies skip turns; `clearNegativeMarks` can also remove 「时停」. So a real window exists where Kasim is untagged but a same-side damaged ally still is, and the legal judgement was wrongly skipped. Reproduced through the real `BattleSystem.damage` exit: before the fix the judgement card stayed in deck and no heal/log appeared; after the fix it matches the no-time-stop control, and Kasim being tagged is still correctly blocked inside the module (458 文武双全 discipline: no outer guard, owner-side guard in module).
- Non-BUG confirmations: the real afterDamage hook passes `api.directDamage = lifecycle.directDamage`, so ♠ retaliation ignores armor — same as 450 尸鬼术血刺 red judgement; `window.BattleSystem` does not export `directDamage`, so direct-call fixtures fall to the `damage` exit (armor applies), a fixture coverage difference rather than a product inconsistency. ♥ with `beforeHeal` returning 0 heals nothing and keeps 圣痕; ♣ silently no-ops on an empty source hand and logs「弃牌无效」on a dead source; ♦ draws 1 from an empty pile / 2 after reshuffle when the shared pile arrays are mutated in place (an early probe replaced `unit.deck` and broke the `pileStats.deck` reference equality — fixture issue). 海神波動 counts with `activeUid` null and skips entirely when it belongs to someone else; 水牢術 excludes `_pendingDraw` cards; 人魚女王母乳 works with player-side `testEquipment`; all seven derived 【杀】 names block 海神之叉 via `CardUtils.isKillCard`.
- Live suite 19/19, guard A8 + 2 REVERT groups (matrix 35/35); notice keeps 1 period / 1 item (633 third-pass canon). No push, no package this round.

## 633 canon · Mermaid holy water purge scope and AI decision

- Two more true BUGs fixed. (1) `clearNegativeMarks` only removed statuses badges plus poison/shock/pakikiSensitive counters; it missed field-type negative marks `holyScar` (圣痕, real carrier for `EnemySkills.modifyDamage` holy x2 and `BattleAISlashPlanner` targeting) and `vulnerable` (脆弱, `RuinsCardSkills.modifyIncomingDamage` +50%, badge rendered straight from the field in `ui-info-marks`). Repro: after the purge the log said 圣痕 cleared and statuses was empty, yet `modifyDamage(30, 圣杀)` returned 60 and `modifyIncomingDamage(30)` returned 45 — the exact "badge gone, effect alive" case the module comment forbids. Now `FIELD_MARKS` + `hasNegativeMark(unit)` are the single source of truth; fields are cleared (vulnerable via the shared `clearVulnerable`), same-name badges are counted once, and both multipliers return 30. Round-scoped judgement locks (`frozenSlash` / `drawLockedThisTurn` / `skipPlayPhase` / `noResponse`) are not statuses badges and stay untouched, cleared by `endTurn` / `resetBeginTurn` as before.
- (2) The exclusive AI's purge branch was ④, behind ① 水牢術, whose two-card cost takes `visible(actor).slice(0,2)` and therefore consumed the holy water card itself. Real `BattleAI.choose` + `BattleSystem.useCard` showed a poisoned/face-down ally never purified. Purge now precedes 水牢術 and uses `C().hasNegativeMark`, shared with `BattleCardPlayabilityKasim`; aiLogic updated. Now statuses marks, a lone 脆弱 badge, and a lone status card all make the AI return 人魚聖水 and complete a real useCard purge; clean teams or enemy-only marks grey the card and fall back to 水牢術; Kasim being time-stopped still blocks via the owner-side guard while a time-stopped teammate is purified normally.
- Live suite 24/24, guard A9 + 5 REVERT groups (matrix 40/40); notice keeps 1 period / 1 item. No push, no package this round.

## 633 canon · Heroic Kasim enemy pool real decision chain

- Real hell elite `fromIds` three-unit pool + real `BattleAI.choose` + real `BattleAutoEnemy` + real `BattleSystem.useCard`, same paradigm as 626/598. Fixed 1 more true BUG: 【人鱼肉】 sat at ④ while 水牢術 sat at ②, and `waterPrisonPair` takes `visible(actor).slice(0, 2)` as its two discarded cards, so the flesh card was consumed as discard. Repro: Kasim at 1200/3000 with [人魚肉, 杀（普攻）] returned 水牢術, discarded both, and never ate the flesh (no +20% max HP, no heal) — same family as the 人魚聖水 fix in the fourth pass. Both consumables now precede 水牢術: purge → low-HP flesh → 水牢術 → 海神之叉; aiLogic synced. After the fix max HP 3000→3600, heal 720, card lands in consumed, then 杀 → 海神之叉 in 3 steps with no idle/lock.
- Pool assembly (not BUGs): `dragon_swordsman → four_general_kasim → succubus_nurse` with the elite centered; `heroic` is elite-only (false/true/false) while all three units take the hell 300% multiplier. Kasim 3000/210/186/192, bloodlust 2, handLimit 3, both relics, three skills + 霸王色抗性. The user brief supplied no portrait / BGM / dedicated card art, so 633 deliberately falls back to the face tile, the dungeon battle track, and the existing 愈魔瓶 card art for `type:consume`.
- Real-chain confirmations: 水牢術 flips the target on a failed suit match; 人魚聖水 purges a poisoned pool teammate before 水牢術; 海神之叉 deals 396 hybrid damage (210+186) with 0 intent; 人魚女王母乳 gives the least-handed of three same-side units 1 card (skill cards do not trigger it); 海神波動 fires 210 on the enemy's 5th entity card in their own turn; 人魚悲歌 judges ♥ after a pool teammate takes entity-card damage and heals the actual damage value; bounty / elite drops / relics / skills stay in sync.
- Live suite 14/14, guard A10 + 5 REVERT groups (matrix 45/45), catalog 932 / lives 722; notice keeps 1 period / 1 item. No push, no package this round.

## 634 canon · Card ownership through conversion

- One true BUG fixed. For in-place rewrite conversions (冰心双刺剣 `_revertSnapshot`, 快楽玩具 `_pakikiOriginal`, 暴走与极速 `_withererOriginal`) the ownership fields do survive, but `BattleCards.put` computed `fix` / `destination` / trail side from the rewritten `card` (no `stolenFromUid` / `originSide`) while pushing a `revertConvertedCopy(card)` copy into the pile. An enemy-origin card therefore landed in the ally discard pile still carrying `originSide:"enemy"`, with the played-area badge showing ally; on reshuffle and replay it drifted back to the enemy pile. Now `CardOwnership.landed(card)` = `CardUtils.revertConvertedCopy(card) || card` is the single source of truth, all four ownership predicates normalize through it, `put` generates landed once and uses that same object for fix / destination / pile push, and `BattleCombatTrail.trailDestination` normalizes too. Enemy-origin rewritten cards now return to the enemy shared pile with matching pile / trail sides; own cards stay in the ally pile; save-reload (originSide only) and "reshuffle then replay" no longer drift; `fix` writes `originSide` onto the actual landed copy.
- Inheritance verdict: in-place rewrites **inherit** ownership; `convertAs` products (淫技技師手袋 / 疯狂射击 / 鬼王扑克 / 魅魔钢叉 / 刺客胶衣 / 无脑冲撞 / 终焉鬼影斩) **do not** — the cost card returns to the enemy pile with its original ownership while the product is a skill-generated new entity card entering the user's pile. That is the existing design documented in card-utils (打出时才转换的牌……原牌本就以原身份入堆), not a BUG. `clean` keeps `originSide` / `stolenFromUid`; the `safeDiscard` paths already revert before `putMany`.
- Live suite 11/11, guard 6/6 + 19 REVERT groups (matrix 19/19), catalog 935 / lives 723; notice keeps 1 period / 1 item. No push, no package this round.

## 635 canon · convertAs product inherits cost-card ownership

- Fixed 1 more card-library conservation BUG. 634 covered in-place rewrites; `convertAs` still built a **brand-new** entity card via `cloneEntity(name, { suit, convertedFrom, ...extra })` with no `stolenFromUid` / `originSide`. Seven skills share the "cost card to discard + separate product played" pattern: the cost card returns to the enemy shared pile per 634, but the product landed in the user's pile — stealing an enemy card and converting it permanently washed enemy resources into ally resources (worst for 【无脑冲撞】's 【撞杀】, which has no `_skill` / `_skipHandMove` and really goes through `useCard`'s fallback `putCard`).
- Now `CardOwnership.inheritOwnership(costCard)` normalizes through `landed` (so a rewritten cost card's ownership comes from `_revertSnapshot`) and copies only existing `stolenFromUid` / `originSide`; `CardUtils.convertAs` spreads it before `...extra` (extra can still override). Own-side cards have no ownership fields → behavior unchanged. 189-line discipline: the helper lives in `card-ownership.js` (77 lines), `card-utils.js` keeps a one-line hook at exactly 189 lines.
- Real-chain verification across the 7 skills: enemy-origin cost card and product both return to the enemy shared pile, pile copy and played-area badge both say enemy, ally pile gains zero cards; conservation ledger after "stolen enemy card → 撞杀 played into pile" is ally 0 / enemy 2, both with `originSide:enemy`; own-card conversion stays ally 2 (cost + product).
- Live suite 14/14, guard 6/6 + 28 REVERT groups (matrix 28/28), 634 live A1/A8 and guard/injects synced to the new verdict, catalog 938 / lives 724; notice keeps 1 period / 1 item. No push, no package this round.

## 636 packaging (canonical)

- 613 three-part ZIP discipline, third landing. Base `b8aa73cc` (tree `c3f21e34`, 2201 blobs), full zip `ops/package/.full/636-full.zip` 102,551,711 B (`be6b2f42…62d`), per-entry git blob SHA DIFF 0 / EXTRA 0. REMOTE_ONLY 14 items use remote blob values: 3 ledger files + 2 Playwright snapshots retained only remotely + 9 historical QA fixtures whose assertions lagged behind 633~635 (493 picker 50→53 cards / demon_castle group 6→9 / 493 VM three elite pools, 501 nine role-lines, 581 grey-out 13→14 relics incl. 633 海神之叉, 494/493/581 count anchors 931→938). Local fixes are not pushed in a packaging round (612/630 same practice).
- `make_three_zips_636.py`: part1 29,445,561 B / 1097 entries, part2 29,444,207 B / 1098, part3 43,629,533 B / 6; all three size limits pass. Asset bundle + four BGM copies + mech-ai-dragon.mp3 stay together in part3. Desktop ZIP 68,359,658 B with exactly one `app.asar` (source 74,210,789 B, SHA `48a5bc6c…4e8`), no size cap per 565; asar holds 307 files = publish 304 + 3 entry files, entry version 26.0915.691. Old 630 four ZIPs backed up to `deliveries_backup/630/`.
- 494 prepack inspection: 494 7/7 + 14 REVERT, 493 10/10 + 16 REVERT, 581 11/11 + 37 REVERT, 493 live 7/7, 501 live 6/6, 581 grey live 18/18; `verify_four_zips_636.py` 17/17 and `smoke_three_zips_636.js` 11/11 (in-package real file:// launch, covering 494 picker naming for 53 cards / 9 demon-castle enemies, 501 nine role-lines, 633 heroic pool, 634 landed normalization and 635 convertAs ownership inheritance). 480 8/8 + 6 REVERT and 492 13/13 + 12 REVERT synced to the 636 asar baseline; check:all 7/7, lint all 0, zero JS errors.
- Build `20260915-691` / electron `26.0915.691`, catalog 938 / lives 724, notice 1 period / 1 item (635), 11 bundles current. **Packaging round does not push**; remote ref stays `b8aa73cc`. Pending next push: 9 fixture fixes + 480/492 guard baselines + three memory receipts.

## 637 death settlement, hit-judgement guards, Kasim art/BGM and 100 enhancement levels (canonical)

- Two real BUGs on the same chain: after 【削命毒花】 reduces max HP to 0, `afterDamage` still runs and hit-judgement skills (【电磁反制装置】 with hpPct=0 satisfying the old "<60%" condition, 【尸鬼术血刺】, 【人鱼悲歌】) still call `drawJudge`, pushing judgement popups/target lines into the death animation queue; discard of the dead hand waits for `settlePending` after the whole queue drains (measured 4.4s, with repeated death-fade rebuilds). Fix: `BattleCounterattackRules.canJudgeOnHit(owner, target)` is the single source of truth (both judge owner and target alive, neither pending revival), wired into all three skills; `BattleEffectHandlers.applyVisual` calls `checkDefeat` as soon as the fatal float lands, with `pendingFatalAnim` still guarding `checkDefeat`; `deathAnimStartedAt` + `preserveDeathAnim` fallback + `animationend` and five revival resets stop 0% replays. Discard moves to ~2.0s; living-owner judgements are unaffected.
- 4 enhancement stats (maxHp / attack / magic / speed) cap raised 70 → **100** per stat; MAX_LEVEL, cleanLevel, step, panel hint, ServerCore cap and save normalization share one source.
- Kasim art/BGM wiring: the 482/487 demon-castle asset collection ZIP always contained 四大将凯西姆.webp / .ogg; 633 deliberately did not invent references. Now extracted byte-for-byte and named by content SHA256 prefix: `publish/assets/demon-castle-enemies/four-general-kasim.396072ba.webp` (116,342 B) and `publish/assets/new-bgm/four-general-kasim.331b9390.ogg` (2,284,874 B / 114.05s), with `art` / `bgm` added to `data-demon-castle-kasim.js` like 571 Preshi / 620 Mavica. Real battle assembly confirms unit fields, `battleBgm` / `GameBGM.battleTrack` selection, DOM `data-art-src` with naturalWidth 1248 and native Audio duration. Budget SHA256 whitelist and BGM-playability uncompressed-source whitelist synced for five elite/lord themes; no transcoding.
- Live suite 21/21, 637 guard + REVERT green, build `20260915-696` / electron `26.0915.696`, catalog 941 / lives 725, notice 1 period / 1 item. No push, no package this round.

## 638 discard/dismantle flight cast exemption and mermaid elegy AOE chain (canonical)

- `BattleTargetLine.cast` treated discard snapshots as the main entity card trail, exempting active discard/dismantle skill & relic launches from their target line + icon flight; `_playedAction` now distinguishes them, 477 discipline intact. 10 source classes measured in real battle DOM; mermaid elegy under a real group entity-card attack has no discontinuity (4 suits × 3 judgements, ♠ source-death continuation per 452). Live 14/14, build `20260915-697`.

## 639 demon castle reopen and Preshi lock/unlock chain (canonical)

- Reopened by removing `devLocked` / `devHint` in pairs (338 institute precedent); 18 layers, `requiresFlag: "demonCastleUnlocked"` and all 8 devLocked guard sources untouched, so sortie panel / butler manual / bounty generation open naturally while startDungeon still requires the story flag.
- Story completion re-locks Preshi: `entryOpen()` true revives the 573 chain at three hooks (ServerCore unlockEvent `lockOnOpen`, client `complete` `syncOpenState`, save migration), only for an already-unlocked Preshi, writing `c.locked` + `preshiDemonCastleLock`, removing her from party, preserving level / exp / enhance / stats, idempotent; 594 mislocked old saves stay locked until the elite is beaten.
- One real BUG found and fixed: LocalCore core is a sanitized copy and `ServerCoreApply.apply` never writes back `party`, so the party filter inside `lockOnOpen` stayed on the core; after story completion the real `state.party` still contained the locked Preshi. `DemonCastlePreshiLock.syncParty` is now the single source (requires `preshiDemonCastleLock` + locked character), reused by `lockOnOpen` and called by client `complete` after `syncOpenState`; real complete chain shrinks party ["preshi","lokar"] → ["lokar"], idempotent.
- Re-unlock flow: both settlement hooks (LocalCoreDungeonSettlement with notice into `lastLocalReward.notices`, DungeonSettlementActions with `state.log`) call `unlockAfterElite` on first defeat of `four_general_preshi`, clearing lock/flag, restoring hp, keeping level & enhancement, idempotent. 639 guard + REVERT and real-browser live green; notice 1 period / 1 item. No push, no package this round.

## 640 demon castle clear recheck (canonical)

- User: "check whether demon castle clears normally". After the 639 reopen, a real publish browser walkthrough of the full player chain (real story completion → real sortie click with no devLocked fixture injection → 18 layers of real battle assembly and settlement → layer-18 BOSS → run.complete → finish back to hall) confirms **normal clear, no discontinuity BUG**.
- 18 layers / layer-17 campfire / layer-18 BOSS, node types and demon-castle-only enemy pool intact with zero machine-factory residue; 16 battle settlements all succeed with battle units matching node enemies one-for-one; store-restoration, render-layer and settlement-layer devLocked guards all let the run through (594 relock would have cleared it); first defeat of four_general_preshi auto-unlocks Preshi with level and enhancement preserved; gold/exp banked, butler manual clear record, adventure difficulty chain, no pending settlement, zero JS errors.
- Live `test-640-demon-castle-clear-recheck-live.js` 10/10 across three runs; 640 static+VM guard and REVERT green. Historical guards 592/591/488/571/501/573 synced to the three elite groups, 639 open state, 945 catalog count and current build (fixture drift, not product BUG). Notice 1 period / 1 item. No push, no package this round.

## 642 four general Guy skills / cards / relics audit (canonical)

- User: "check Guy's skills, cards and relics for other BUGs". Added `tools/check-642-guy.js`, a 30-case **real-execution** guard that VM-loads all six Guy modules in bundle order and calls their exported functions with a minimal fixture (BattleLog / BattleLines / CardUtils / RelicSystem / BattlePileStats / BattleSystem.draw / GuardKellySkills).
- Coverage: 霸龙斩 (black-count suppression / red-count noIntentCost / unpaid slash rejection / existence test only un-greys / time-stop), 狂龙之吼 (hand-size threshold / (turn,uid) bucket / once per turn), 狮子奋迅 (linear +20% attack / +1 hand & intent cap per 10 marks), 远古记忆 (stackable ×2^n, consumed only at real hit, extra resolution not swallowed), 狂野杀 (draw a kill card / restore intent on hit), 龙眼双刃斧 (once per turn / temporary void card / player picker and AI auto-pick), 霸龙女王母乳 (no kill in hand only / once per turn), dedicated AI no spin, playability greying same source.
- Three boundary BUGs found and fixed: (1) `canPlay` treated "some suppressible target exists" as a free-intent predicate, so attacking an un-suppressed target also skipped intent cost — now it only un-greys and receives the `battle` argument; (2) `dragonRoar` excluded `_repeat` cards, dropping extra-resolution entity tactics from the hit counter; (3) `applyFury` overwrote `stats.attack` wholesale, erasing other attack bonuses — now applies a delta like `GreenHat.greenHatAttackBonus`.
- Verification: `check:all` 7/7, 642 guard 30/30, seven historical guards green, catalog 949 / lives 728, notice 1 period / 1 item (642 latest), 11 bundles current. No push, no package this round.

## 642 Guy second audit × 16 jscpd clones (canonical)

- User: "check Guy's skills/cards/relics for other BUGs again; handle the 16 clones". One real boundary BUG fixed: 【远古记忆】 layers were zeroed at the first `finishHit`, so sweep tactics (【枪林弹雨】) lost the ×2^n on all segments after the first (VM reproduced `[40,10,10]`). Now the hit outlet only marks `_guyMemoryConsumed`; `afterCardPlayed` clears layers once at play settlement, and countered tactics keep their layers. Guard extended to 32/32.
- All 16 jscpd exact clones (206 lines / 2041 tokens, 0.39% > 0.35%) removed by real de-duplication: 5 shared modules (`battle-common-helpers.js`, `battle-play-phase-hooks.js`, `ledger-hash.js`, `tenri-content-registry.js`, `unlock-event-view.js`), 28 consumers switched to thin wrappers/destructuring, `extra-unlock-events.js` extracted `settleRun`. `battle-common-helpers.js` uses the existing SHARED_SOURCES dual-bundle mechanism; the other 4 are in ORDER_DEPENDENCIES. Historical guard anchors (enterPlayPhase / playPhaseStart / export lists / function signatures) preserved; impacted fixtures and 633 A7 / 629 A1 / 606 A6 assertions synced.
- Verification: `check:duplicates` Found 0 clones / 0.00%, `check:all` 7/7, 642 guard 32/32, 633 10/10, 501 real publish live A2~A6 zero JS errors, 11 bundles current. No push, no package this round.

## 643 dedup side-effects strict audit (canonical)

- User: "strictly check the previous round's 16-clone cleanup for BUGs and side effects". Verdict: **no product runtime BUG** — real publish browser loaded battle/hall/dungeon bundles with zero JS errors, all 5 shared globals present (15 helper exports + 17 jamin predicates), key functions callable; 89-case semantic-equivalence VM matrix (verbatim pre-dedup implementations vs shared helpers) showed zero behavioral drift; jscpd still 0 clones / 0.00%.
- Four classes of **QA-side side effects** found and fixed: (1) fixture assembly lists lacked `ledger-hash.js` / `battle-common-helpers.js`, so `validate-relations` (core gate) and 26 logic tests threw `Cannot destructure property ... is undefined`; added `dedup-shared-preload.js` injected by `run-qa.js` `nodeTask` plus `dedup-shared-bootstrap.js` wired into `installGlobals` / `sourceOf` / relation `load`, and completed `validate-relations` list; also filled two previously masked historical assembly gaps (`battle-card-playability-cost.js`, `battle-response-rule.js`). (2) `check-394-ghoul-swarm-share.js` T04/T05/T08 and its `eagerActivate`/`noSchedule` REVERT injections became ineffective (false green) after the implementation moved into the shared helper; re-anchored to the helper (394 back to 17/19, both injections precise again). (3) Key hook texts asserted unchanged. (4) Added `check-643-dedup-side-effects.js` + `check-643-injects.js`.
- Verification: among 28 affected logic tests, dedup-related TypeErrors dropped 26 → 0 (4 remaining are historical fixture count/text drift), `check:all` 7/7, 643 guard 6/6 + 12 REVERT groups, catalog 951, 11 bundles current. No push, no package this round.

## 644 guy recheck (canonical)

- User: "re-check for side effects and inspect Guy's skills, cards and relics for other BUGs". Side-effect recheck: `check:all` 7/7, `qa:quick` down to 2 historical fixture-drift failures only, 643 guard 6/6 + 11 REVERT groups green — **no new side effects**.
- Using the real publish browser chain (`BattleSetup().create`, `BattleSystem.useCard`, heroic-difficulty `enemyRelics`) plus a 28-case real-globals behavior matrix, two real BUGs hidden by 642's same-card-object VM fixture were found and fixed: (1) **Ancient Memory never clears**: the real damage chain's `effectiveCard` is a `CardUtils.clean` derivative carrying `_entitySourceCard` back to the original card; `consumeAncientMemory` wrote `_guyMemoryConsumed` only on the derivative while `afterCardPlayed` receives the original, so "next tactic card doubles" degenerated into "every subsequent tactic card permanently doubles". Now the origin card is written too and `clearPlayFlags` cleans it at card finalization. (2) **Lion Rush erases external caps**: `applyFury` overwrote `stats.handLimit` / `bloodlust` from the base snapshot, wiping dynamic modifiers (queen training kill, witherer tongue drain, blood memory, green hat) unlike the incremental `stats.attack` discipline. All three now use incremental deltas (`guyFuryLimitBonus` / `guyFuryBloodlustBonus`).
- Verification: real main chain 12/12, real-globals matrix 28/28, 642 guard 32/32, 644 guard + 12 REVERT groups, 11 bundles current, catalog 953, zero JS errors; heroic Guy carries both relics, elite group of three, real face-down, AI-side axe auto-copy, queen milk draw, wild slash kill-card draw and intent refund, Ancient Memory multi-segment doubling and reshuffle reuse all confirmed. No push, no package this round.

## 645 guy heroic recheck (canonical)

- User: "re-check Guy's skills, cards and relics for other BUGs; test whether heroic-difficulty Guy uses relics and how the skill effects behave". Using the real publish browser chain (heroic `fromIds` elite group → `BattleAI.choose` → `BattleSystem.useCard`/`damage`/`resumeCardTail`), **heroic Guy does use both relics**: `battleRelics` carries Dragon Eye Twin Axe and Dragon Queen Milk; the enemy AI auto-copies a temporary slash (full `temporary`/`void`/`noIntentCost`/`generatedBySkill` marks) and fires the milk to refill to hand limit when no slash is in hand; both active relic cards are shielded from generic relic/skill slots by `activeSkill`, no 48-turn spin.
- Skill effects verified 8/8 on the real chain: black-suit suppression makes the slash unrespondable, red-suit suppression makes it free, insufficient intent with no suppression fails the play; Dragon Roar face-down via the real damage chain fires once per turn; Lion Rush linear +20% growth, +1 cap per 10 marks, no erasing of external modifiers; Ancient Memory AI pre-charge → real doubling → card-tail clear; Wild Slash kill-card draw and intent refund on hit. Player-side picker/skip/milk 4/4 green.
- **New real BUG fixed (Wild Slash free draw on failed play)**: `freeIntentPossible` is a target-unknown lenient canPlay gate (passes if any living foe has fewer red cards); when the player/AI targets a red-richer foe, `rejectUnpaidSlash` rules the play as failed, but the card still runs `afterCardPlayed`, so "after use, draw a kill card" granted a free card. Fix: `rejectUnpaidSlash` marks `card._guyUnpaidSlash`, `afterCardPlayed` guards `wildSlashDraw` with `!card._guyUnpaidSlash`, and `clearPlayFlags` registers the one-shot mark.
- Verification: main chain 8/8, player-side 4/4, relic AI 4/4, 642 guard 32/32, 643/644/645 guards + 14 REVERT groups, `check:all` 7/7, catalog 955, zero JS errors. No push, no package this round.

## 647 demon castle card chain recheck (canonical)

- User: "check whether player-obtained Demon Castle cards sync to the monster deck, whether the AI uses them, and whether hunts, bonds, the butler manual and the shop are correct". Real publish browser verification, **five chains green**: all 12 drop cards mounted in eliteCards/marketCards/cardCodex/eliteUnlocks; all 12 appear in 40 real shop refreshes after unlock and a real `ShopSystem.buy` writes `deckAdditions` into the public deck; **player-obtained cards sync to the monster deck** (`BattleSetup.create` builds allyPile/enemyPile from the same `battleDeck(state.deck, explore.earned.cards)` via `teamPile(shuffle)`, identical name multisets); hunts cover 4 elites + 2 lords with `hasHuntDrop`, forced node injection and reward matching; bond pool contains demon_castle and completion grants essence; butler manual auto-derives 4 elites / 2 lords, records feats and renders.
- **New real BUG fixed (generic AI never used three cards)**: Mermaid Flesh, Mermaid Holy Water and Ancient Memory were `canPlay=true` yet never chosen by `BattleAI.choose` — 633/642 only wired Kasim/Guy dedicated AI, and `battle-ai-tactics.js` lacked tacticScore branches. `check-ai-card-coverage.js` also missed the 633/642 card data files and the 643 shared `tenri-content-registry.js` in its independent VM assembly list (same 614 "outside the audit" blind spot; the fixture crashed at load with `Cannot read properties of undefined (reading 'register')`). Fix: three scoring branches (purify only marked allies 86 / eat only below 60% max HP 82 / charge only with a doublable tactic in hand 100, zero score with no benefit), matching tacticTarget with a shared `purifyTarget`, `damageTactic` folded into `DemonCastleGuyCommon` for dedicated AI and generic scoring, coverage fixture assembly + S10 scene + counts 62→66 cards / 31→34 active / 24→25 slashes / 9→10 scenes + A6/B4/C4/D4/E5 assertions + 3 REVERT groups.
- Verification: dedicated live 13/13, coverage guard 25/25 + 3 new REVERT groups, 647 guard 11/11 + 4 REVERT groups, 642/643/644/645/475 guards green, `check:all` 7/7, lint all 0, catalog 957 / lives 729, 11 bundles current, zero JS errors. No push, no package this round.

## 650 push and remote asset cleanup (canonical)

- User: "confirm pending, push, delete the remote Demon Castle asset archive, pull the new character portrait archive". Base `9007ffab`; list PUT 55 / DELETE 1 / same 2187; expected_base + dry-run + five security assertions all passed. Single commit `b2490025` (tree `4e01dabc`, 2246 blobs) shipped rounds 648 (recommended levels, growth-anchored enemy rebalance, Ancient Memory AI scoring), 649 (elite/BOSS HP +100%, normal HP +50%), 650 (check-631 dynamic snapshots, skill-card schema anyOf split, validate-relations fixture). Three-channel verification all green: whole-tree DIFF/MISSING/EXTRA 0, contents 22/22, codeload 72,806,355 B / 308 files / CONTENT_ASSERT 16/16.
- Remote DELETE whitelist contained exactly `魔国首都布兰迪克：魔王城-素材合集.zip` (487 archive); local copy retained for packaging/tally, ops push tools mark it local-only so it is never re-pushed. `新角色立绘.zip` remains on remote and was pulled to `/data/workspace/incoming/` (blob `576b7998`, SHA256 `b803d43a…ceb6`, 5 portraits, zip integrity OK); no game source changes.
- Two local verification-tool drifts fixed without re-push: deletion variant's LOCAL_ONLY_PREFIX lacked the 576 visual-snapshot prefix; codeload notice-structure assertion split on `];` and swallowed rule sections.
- Version stamp `20260915-719` / electron `26.0915.719`, catalog 961 / lives 731, notice 1 period 1 item, 11 bundles current. Push round produced no package; `.remote_head` is local-only.

## 651 snapshot dynamicization and Tenri card AI (canonical)

- User asked to uproot the last family of time-point snapshot assertions in 628/629/630/634/635 (7 assertions), to check whether the AI uses Tenri Institute cards, and whether Demon Castle cards appear in the shop.
- New `tools/notice-snapshot.js` is the single source for dynamic counts (catalog/lives from disk), build-stamp cross-check between `publish/index.html` and `electron-entry/package.json`, and notice-shape checks. 20 stale REVERT injections re-anchored; 106/106 REVERT groups precise, five guards all green.
- **Real BUG fixed**: the Tenri Institute consume card "媚药" (+1 intent cap for the battle) had no tacticScore branch, so the generic AI scored it 0 and always skipped it; the coverage guard's VM manifest also omitted three Tenri content modules (614/647-style audit blind spot). Added a 72-point `ghoulAphrodisiac` branch with cap guard, self target, three content modules, an S11 scene, A7/B5/C5/D5 assertions and a `noGhoulAphrodisiac` REVERT group — 29/29 guard, 10/10 REVERT.
- Real publish browser recheck: all 8 Tenri drop cards mounted and used by the generic AI; all 12 Demon Castle cards mounted, present in the shop pool and in 40 real refreshes, real purchase adds to the shared deck. Dedicated live 9/9, 651 guard 8/8 + 7 REVERT, `check:all` 7/7, qa:quick green, catalog 963 / lives 732, stamp `20260915-722`, 11 bundles current, zero JS errors. No push, no package this round.

## 652 all-dungeon-card AI usage and Kanpo counter chain (canonical)

- User: "check whether any dungeon cards are missed by the AI; check whether Kanpo can counter every tactic card, and whether skills related to virtual tactic cards can be countered by Kanpo".
- **No missed cards**: all 67 dungeon drop cards verified on the real publish browser chain (35 active cards picked by `BattleAI.choose` and really played, 26 slash cards via the slash planner, 6 response cards via the auto-response chain). Six apparent "not picked" cards were proper 0-score skips with unmet hard preconditions (618 ice-liquor discipline), all picked once their benefit scenes were built.
- **Real BUG fixed**: `resolveCard` called `counterTactic` after `BattleCombatSkillHooks.handleSkillCard`; the true tactic cards "零头小利" and "远古记忆" take dedicated-settlement branches that `return true` early, bypassing Kanpo entirely despite `isCounterableTactic === true` and the card text promising virtual/converted tactic cards can be nullified. Moved the whole `counterTactic` block before all dedicated settlements; all 22 tactic cards now counterable, dedicated settlement no longer runs after a counter, Krow Record repeat still fires.
- **Virtual/converted tactic skills**: Army Order virtual "魔王军入侵", Magic Missile virtual "魔弹特攻", Demon Poker convertAs product, Krow Record `_repeat` extra resolution and `_skill+virtual` payloads are all counterable; pure skill cards, `ignoreResponse` cards and virtual slash cards (Tail Gun / Infinite Dark Blade / Annihilation / Crazy Slaughter / Blood Umbrella) are not, by design.
- New guard 10/10 + 9 REVERT groups, two live suites 6/6 and 9/9; catalog 966 / lives 734, stamp `20260915-724`, `check:all` 7/7, qa:quick green, coverage guard 29/29, 475 11/11, 11 bundles current, zero JS errors. No push, no package this round.

## 653 Feint single-kill response and Breakthrough conversion (canonical)

- User: "make Feint respond only to single-target Kill cards, check whether Feint responds to every single-target Kill card and virtual single-Kill skills, then check whether Breakthrough conversion cards match the original cards; also you have not made a local commit".
- **Feint**: judgement collapsed to `CardUtils.isSingleKillCard` single source of truth; added a `BondiSkills.beforeKillTargeted` hook in `battle-damage-resolution.js` because "淫杀"-style dedicated-settlement single Kills bypass the attack flow (same pattern as the 400 Elrana hook). All 25 single-target Kill cards now trigger Feint exactly once, group Kills and non-Kill cards do not; virtual single-Kill skills (generic `useVirtualKill`, `_skill`, virtual 淫杀, Propeller, Ghoul Swarm) all trigger, same-side virtual kills (Outer God Eye, Hundred Eyes) and virtual group Kills correctly do not. Eight virtual-kill skill modules all converge on `useVirtualKill`.
- **Two real BUGs in Breakthrough**: `GuardKellySkills.responseCard` only rewrote `name`/`type`, so converted cards kept the source card's text/price/effect flags and lacked `counterTactic`/`feint`; now cloned from the target template via `cloneEntity`. Kelly's black "偷袭" converted to "看破" was routed to the ambush branch and dealt damage instead of countering; the three candidate chains and `playCounter` now use `responseKind`/`canCounterTacticCard`. Eight conversion cases now match the original cards in fields, text and price, and both counter and feint effects match.
- New guard 9/9 + 11 REVERT groups, two live suites 7/7 and 6/6; catalog 969 / lives 736, stamp `20260915-728`, `check:all` 7/7, qa:quick green, 475 11/11, 11 bundles current, zero JS errors. A **local git commit** was made this round (catching up uncommitted 633~652 work); no push, no package.

## 654 Dungeon elite/boss randomness and notice cleanup (canonical)

- User: "check whether all dungeon elites and bosses are random; update the notice button date, delete all notice item update content, create a new item with new-dungeon content only, no unrelated notes such as test descriptions".
- **Randomness**: all six dungeons pick elite and boss nodes by equal-probability `GameRandom.sample` over fixed groups (elite groups 3/2/3/2/4/4, boss groups all 2); all 17 elites and 12 bosses appear in the random pools. Fixed two bounty-war bugs: Demon Castle's two lords fell through `bossGroup`'s generic fallback into `fixedGroup`'s `sample(pool)` random fallback (mixing in another boss / random mobs), and `four_general_kasim` had no elite bounty group (solo instead of the node group). All bounty fixed groups now match node random groups.
- **Notice**: `latest` iso/label/badge updated to 2026-12-24 / 2026年12月24日 / 2026.12.24 (hall button badge, footer `<time>` and first section title all share the source). All item update content removed (recent long entry, seven rule chapters); one new single-entry section holds only new-dungeon content, with no test/QA/acceptance notes.
- Historical snapshot guards synchronized (346 12/12, 477 28/28, notice 17/17); new 654 guard 7/7 + 9 REVERT groups and live suite 7/7; catalog 971 / lives 737, stamp `20260915-730`, `check:all` 7/7, qa:quick green, 475 11/11, 11 bundles current, zero JS errors. Local commit made this round; no push, no package.

## 655 Bounty groups vs. native enemy pools (canonical, pure review)

- User: "check whether all bounty groups are consistent with the original enemy pools". Stricter than 654's "match node random groups": every id produced by a bounty group must belong to that dungeon's own `GameData.enemies[missionId]` pool.
- All 29 bounty groups across six dungeons (17 elites + 12 bosses), sampled 60 times each, produce only in-pool ids, stable signatures (no `fixedGroup` `sample(pool)` fallback) and always contain their bounty target. Multi-boss bounty combos, six Demon Castle group constants, node random groups and `BountyTasks.ensure` hunt targets are all in-pool too. Source-level `poolFor` / `applyBountyTargets` / `fixedGroup` / `huntTarget` all resolve via the mission pool; `validHunt` accepts only elite/boss.
- **No new bug, no product code change, notice content untouched** (per 654: no test/QA notes in the notice). New guard 6/6 + 11 REVERT groups and live suite 7/7; catalog 973 / lives 738, 475 11/11, stamp ≥730, `check:all` 7/7, qa:quick green, zero JS errors. Local commit made this round; no push, no package.

## 656 Unlock-event X button, time-stop vs. all Demon Castle monsters, Guy recheck (canonical)

- User: "check whether clicking X on all unlock events really unlocks; recheck Guy skills/cards/relics for other bugs; check whether the magic watch disables skills for all Demon Castle monsters".
- Four guard/registration changes, two of which were reverted by the 657 user correction (see below): (1) `thirdDefeat` missing from the X-close completion set in `app-modal-actions.js` — X only closed the modal, `triggerAll` re-opened it, and `noaNurseryUnlocked` was never written; (2) `queenMilk` (Preshi's active relic) and (3) `queenRapier` (Ein's active relic) lacked `isSkillDisabled(actor)` guards at their direct-resolution entry, so during time stop a resume/copied-card path bypassing canPlay still fired them; (4) Mavica's `blocksResponse` (wind-slash no-response) was called directly from attack-flow with no owner guard. All now guard by skill owner, same discipline as the 610 motherMilk/iceHa fix; the historical line-by-line time-stop guard now accepts verified module-internal guards (33/33).
- Verified: all 29 unlock/story modals truly unlock via X; `MieryulaTimeStop.mark` covers all 10 Demon Castle monsters (10/10 disabled); every active skill/relic card (>8 live controls fire) stays inert under time stop; Guy's seven skill/card/relic effects all match their text in the real browser chain, no other bug found.
- New guard (final 10/10 + 9 REVERT groups) and live suite (final 11/11); catalog 975 / lives 739, 475 11/11, stamp final `20260915-733`, `check:all` 7/7, qa:quick green, zero JS errors. Notice content untouched. Local commit made this round; no push, no package.

## 657 Unlock-X standing rule / relic-not-banned correction (canonical)

- User: "record the unlock-event X rule and apply it when new characters are added"; "wrong — relics are not banned".
- **Standing rule**: clicking X on any unlock/story modal must equal pressing its completion button (really writing character/flag/progress). When adding a new character or unlock event, register it in all four places: (1) `villa.js` modal map + `eventModals`; (2) `app-modal-actions.js` actions map or `hallEvents`; (3) `app-hall-bindings.js` completion-button binding; (4) `local-core-events.js` unlockEvent branch + `UnlockEventProgress.ids`. Missing (2) makes X useless and `triggerAll` re-opens the modal (656 thirdDefeat case). Now documented in code and enforced by the 656 guard A2/A3 with a `newUnlockMissingX` reverse injection.
- **Correction**: time stop disables skills only, not relics. The two `isSkillDisabled(actor)` guards added in 656 to Preshi's `queenMilk` and Ein's `queenRapier` were wrong and are reverted: these are active relic effects, not character skills, so firing through direct-resolution paths during time stop is by design (generating 2 void pleasure-kills / discarding consumables, +1 intent cap and reset). Mavica's `blocksResponse` skill guard stays. Guard B1 now positively locks "no time-stop guard", live 04c positively locks "still fires under time stop", and reverse injections that add the guards back fail precisely; the skill group 04b remains fully disabled.
- Final: guard 10/10 + 9 REVERT groups, live 11/11, `check:all` 7/7, qa:quick green, key chains and time-point snapshots green, stamp `20260915-733`, zero JS errors. Notice content untouched. Local commit made this round; no push, no package.

## 657 Push round (canonical)

- Main commit `b501d944` (PUT 82 / DELETE 0) pushed rounds 651~657 in one shot from base `42cf2e03`; all three channels green: whole-tree DIFF/MISSING/EXTRA 0, contents 15/15, codeload 16/16 with 308 files byte-identical, `ARCHIVE_SHA256 27d151bf…904`.
- Pure increment: two legacy 646 temp diagnostic scripts still on remote are marked `tools/_tmp646` local-only, no remote deletion; `verify_codeload.py` notice-date hardcode reverted to the structural assertion (ops local tool, not pushed).
- Stamp `20260915-733`, catalog 975 / lives 739, notice content untouched, 11 bundles current. No package this round.

## 657 remote-script deletion + package round (canonical)

- Deleted exactly two 646 temp diagnostic scripts (`tools/_tmp646click.js`, `tools/_tmp646diag.js`) after verifying each blob's content; allowlisted DELETE with the two-step tree method, commit `5685636c` (PUT 0 / DELETE 2). Full-tree diff before/after: PRECISE_OK, the other 2259 blob SHAs unchanged, remote-only asset `新角色立绘.zip` and all product files untouched.
- Package baseline `5685636c` / 2259 blobs: `657-full.zip` 83,550,711 B (`3bfbf925…8fc`), REMOTE_ONLY 17 items; 613 three-part split fourth landing (27,839,431 / 27,832,822 / 27,845,632 B, 758/758/743 entries) + desktop ZIP 72,829,024 B (asar 78,765,782 B, `0af45eec…f4b`, 311 files). `deliveries/` holds exactly 4 ZIPs; old 636 four backed up to `deliveries_backup/636/`.
- 494 pre-package must-check fixed 10 stale historical fixtures; guards and REVERT matrices all precise, 493/501/581 live suites 7/7, 6/6, 20/20. `verify_four_zips_657.py` 17/17, `smoke_three_zips_657.js` 12/12, 480/492 current-form guards synced to the 657 asar baseline.
- Stamp `20260915-733`, catalog 975 / lives 739, notice untouched, 11 bundles current, all gates green. No product push this round; remote ref remains `5685636c`.

## 658 Lion mark 10% / Demon Castle resistance check (canonical)

- User: "change the lion's mark attack bonus to 10%; check whether every Demon Castle elite and BOSS has 霸王色抗性".
- 【狮子奋迅】: each "迅猛" mark now grants **+10%** base attack linearly (was +20%), kept in sync at four places: skill text in `data-demon-castle-guy.js`, implementation `Math.round(base.attack * 0.1 * n)` and battle log in `demon-castle-guy-skills.js`, badge title in `ui-battle-units-status.js`. The +1 hand/intent cap per 10 marks and the incremental (non-overwriting) bonus logic are unchanged. Ivandi's own +20% growth is a different character and untouched. 642 guard D1 and the 656 live 07 expectation were synced.
- **All 6 Demon Castle elite/BOSS units have 霸王色抗性** (4 elites Preshi/Mavica/Kasim/Guy + 2 BOSS Ein/Besta): per-unit real `BattleSetup().create` injects exactly one copy (idempotent), 4 normal enemies have none, node-random and bounty-fixed group units also carry it after real battle creation, and `BattleStatusCards.resolveResistance` really fires on all 6 (discard 2 other hand cards, consume 1 status card, write battle log); the normal-enemy control does not fire. Single source of truth: `battle-setup.js` injects by `type ∈ {elite,boss}` with an idempotence guard, `battle-status-card-triggers.js` `resolveResistance` type/cost guards, and the prepare-sequence hook. The existing all-dungeon VM audit does not load the Demon Castle/Institute data files, so the 658 live suite covers that gap.
- Catalog +2 entries, 475 count 975→977 / lives 739→740; 493/494/581/492 count anchors and injections synced; 494/493/581 version assertions made round-independent (index.html vs electron package.json cross-check, ≥734) and their `noVersion*` injections generalized to `/20260915-\d+/g`.
- Guard 13/13 + 19 precise REVERT groups, live 9/9, check:all 7/7, qa:quick green, 642 32/32, 656 10/10 + 11/11, 475 11/11, existing resistance scripts green, 79 REVERT groups precise, notice snapshots green, 11 bundles current, stamp `20260915-734`, zero JS errors. Notice content untouched. Local commit only; no push, no package.

## 659 Normal enemy HP boost reverted (canonical)

- User: "return all normal monsters' HP by the 50% added before". The 649 boost on `enemyBalance.normal.hp` (0.7→1.05, i.e. ×1.5 / +50%) is **reverted**: 1.05 ÷ 1.5 = 0.7, back to the 648 baseline. Elite 3.2 and boss 4.8 (×2 / +100% from 649) are kept. Only the HP coefficient changed: attack/magic/speed tier coefficients, signature weight clamp, anchor formula, difficulty multipliers and the single `data.js` assembly point are untouched. `data-world.js` comment records both the 649 boost and the 659 revert.
- Real publish browser chain checks all 54 enemies across six dungeons: normal hp equals the 648 baseline exactly and is 1/1.5 of the 649 boosted value; elite/BOSS stay 2× baseline; attack/magic/speed match the 648 formula exactly; difficulty scaling and `GameData.testEnemies` stay in sync; zero JS errors.
- Fixtures synced: 648 guard B1 and `noBalanceProfile` injection, 649 guard A1/B1/B3/C1 and its 5 REVERT injections, 649 live 01/03/05 with `RATIO normal=1`. Catalog +2 entries, 475 count 977→979 / lives 740→741, and 493/494/581/492 plus 493/494 injection anchors 977→979. The round-independent version assertions introduced in 658 absorb the bump to 735.
- Guard 12/12 + 13 precise REVERT groups, live 6/6; check:all 7/7, qa:quick, 658 suite, 648/649 guards and lives, 475 11/11, 79 REVERT groups, notice snapshots, 11 bundles current all green; stamp `20260915-735`, zero JS errors. Notice content untouched. Local commit only; no push, no package.

## 660 Shrink publish/ below 62 (canonical)

- User: entry is `publish/index.html`; `publish/` measured 78.74 MB (75.09 MiB), with `assets/new-bgm/` ~42 MB, `assets/sounds/` ~10 MB, `bundles/` ~6.3 MB; BGM is the reason it exceeds 64 MB. Prioritize compressing or deleting unused `new-bgm/*.ogg`, compress what can be compressed, get it to 62.
- **No unused assets**: all 23 `new-bgm` files have runtime references in `src/original/` or `publish/bundles/startup.min.js`; none deleted. The 10 user-supplied high-bitrate OGGs (92–182 kbps, 32,011,030 B total) were re-encoded with `ffmpeg -c:a libvorbis -q:a 0 -cutoff 9000 -ar 44100 -ac 2` to **10,749,699 B** (saving 21,261,331 B ≈ 20.28 MiB), each renamed by the first 8 hex digits of its **post-compression content SHA256**. `publish/` went from **78.67 MB (75.03 MiB) to 57.41 MB (54.75 MiB)**, below 62; `new-bgm` 42 MB → 21.18 MiB; stamp `20260915-736`.
- 49 text files synced for filenames and full SHA256 (data tables, startup bundle, docs, guards, live tests); `check-asset-budget.js` whitelist semantics changed to "post-compression source SHA256 hard verification" with per-track old/new byte counts in comments and a 660 history note; `check-bgm-all-playable.js` uncompressed-source set synced to new names (set name kept because 501 A4 / 637 A7 assert on that string); hardcoded sizes, 8-hex stamp constants, 3 escaped-regex forms and the 637 injects decoy name synced. Re-scan of 1800 files under tools/src/publish-bundles found **0** leftover old filenames, old SHA256, old stamps or escaped forms. All 10 compressed tracks are now < 1.75 MiB so per-file/per-scene exemptions are no longer needed; the 2 MiB / 1.75 MiB / 21 MiB / 2 MiB sub-limits are unchanged; `jamin` and the `LOOPLENGTH` tenri seamless track were not touched.
- **Post-compression integrity check**: real Chromium WebAudio `decodeAudioData` **10/10** (44100 Hz / 2 ch, duration delta ≤ 0.021 s, three sampled segments all non-silent, PCM correlation with the originals 0.900–0.978, zero page errors); all **44** audio files under `publish/assets` fully decoded by ffmpeg with **0** data errors; packet structure has no empty packets, matching final pts, and SHA256 self-consistent with filename stamps. The `ffmpeg -f null -` "non monotonically increasing dts" warnings are an Ogg intra-page packet timestamp artifact (max regression 320 samples ≈ 7 ms); the original pakiki track shows 6 of the same, so it is not data corruption. Live track-selection chains 501 6/6, 597 9/9, 606 10/10, 620 11/11, 615 9/9, 493 7/7, 659 6/6 and 637 live G segment all green; `check:all` 7/7, qa:quick, 11 bundles current.
- **Risk disclosed**: `cutoff 9000` is lossy and removes content above 9 kHz; track identity, duration, loop semantics and all reference chains are unchanged. Historical fixture reds are **identical to baseline `37fa179`** (verified in a baseline worktree); scope not expanded. Notice content, catalog 979 / 475 lives 741 unchanged. Local commit only; no push, no package.

## 661 All-BGM seamless loop recheck (canonical)

- User: "some BGM are not seamlessly looped, check all BGM playback". Real Chromium: all 39 referenced BGM go through `decodeAudioData` + `BGMLoopMetadata.parse` + `BGMWebAudio.create()`; every track starts with `loop=true`, correct loopStart/loopEnd (metadata or full duration), zero page errors; `file:` silently degrades to native `audio.loop=true`.
- Using the 336 criteria (30 ms head/tail zero-sample closure, loop-boundary jump), 6 tracks had strong signal at the loop boundary (hard cut / click on wrap). All 6 got **50 ms zero-sample closure at head and tail** then re-encoded: 3 of the 660-compressed tracks re-compressed from the preserved originals (q0/cutoff 9000, avoiding a second lossy pass), 2 low-bitrate OGGs with q0/cutoff 9000 at ~41 kbps, 1 MP3 with libmp3lame 32k in place; 4 stamped tracks renamed by the first 8 hex digits of their new content SHA256. After the fix all 39 tracks have loop-boundary jump < 0.01 full scale and converged tail energy; `publish/` 57.41 → **57.08 MB** (still below 62).
- **Ein theme real issue**: `demon-queen-ein` carried `LOOPSTART=3750851, LOOPLENGTH=6690425` (85.05–151.71 s loop segment), but the measured waveform jump at that loop point was 0.065–0.116, and the `file:` native path ignores the tags entirely (desktop played the full 309 s instead of the 66 s loop). The tags were removed on re-encode so the track now loops as a whole with zero-sample closure; only the tenri seamless track keeps `LOOPSTART=0 / LOOPLENGTH=6658560`. Side effect: `check-bgm-all-playable.js` B3 baseline red turned green (22/24 → 23/24), only C6 remains.
- 27 text files synced for new names / full SHA256 / escaped forms, stamp constants, size assertions, budget and playability whitelists and comments; catalog +2, 475 count 981 / lives 742, stamp `20260915-737`, 11 bundles current, notice body untouched (654 rule). New `check-661-bgm-loop.js` (13/13 + 5 precise REVERT incl. byte-level Ogg tampering) and `test-661-bgm-loop-live.js` (7/7 real browser playback chain). Full suite `FAIL_COUNT=0`; historical fixture reds identical to the 660 baseline. Risk disclosed: 6 tracks re-encoded lossy, 50 ms silence closure at head/tail, >9 kHz cut; track identity, duration and reference chains unchanged. Local commit only; no push, no package.

## 661 Push receipt (canonical)

- Base `5685636c` → commit `d0815edb` (tree `1d19007b`): **PUT 97 / DELETE 11**, covering 658 (Fury 10% + castle Conqueror's Haki resistance), 659 (normal monster HP back to 0.7), 660 (`publish/` 78.67 → 57.41 MB by re-encoding 10 OGGs), 661 (all 39 BGM seamless-loop fix with 6 tracks zero-sample closed), plus guards / live tests / fixtures / three memory notes and the 657 packaging-round fixture sync.
- The 11 DELETEs are exactly the old OGGs replaced by 660/661; each remote git blob SHA was verified against the preserved original or the `55f3549` history version (32,357,514 B total), whitelisted one-by-one and removed via the two-step `sha:null` tree. Remote-only `新角色立绘.zip` untouched.
- Three channels: whole-tree DIFF/MISSING/EXTRA 0/0/0, contents 18/18 MATCH, codeload 51,313,690 B / 308 files byte-identical, CONTENT_ASSERT 16/16, `ARCHIVE_SHA256 44897a74…6ced`. The one first-run codeload red was a stale hard-coded OGG-name assertion in the ops-only verifier, changed to resolve current filenames from local `publish/` by base name; not pushed, no product code changed.
- Pre-push: five safety assertions all 0, `check:all` 7/7, qa:quick green. Stamp `20260915-737`, catalog 981 / lives 742, notice body unchanged, 11 bundles current. No new package produced; existing 657 ZIPs untouched.

## 661 Packaging receipt (canonical)

- Base `31024ce7` (661-sync, 2265 blobs): full zip `661-full.zip` 62,067,606 B (`5413ab30…8c3`), every git blob SHA matching remote with DIFF 0 / EXTRA 0; only 6 regular remote-original files (3 ledgers + 2 visual snapshots + `新角色立绘.zip`).
- 613 discipline fifth landing: three independent part ZIPs (20,675,870 / 20,677,800 / 20,681,658 B, 755 entries each); desktop ZIP 51,307,289 B with a single `app.asar` (57,175,951 B, `b8c1b937…a0c`, 311 files = publish 308 + 3 entry). Old 657 ZIPs backed up under `deliveries_backup/657/`.
- 494 pre-pack check: 79 REVERT injections all precise, 6 key live suites green, zero JS errors; `verify_four_zips_661.py` 17/17 and `smoke_three_zips_661.js` 13/13 with in-package real `file://` start plus 661 BGM rename / seamless-loop hooks (S14). 480/492 current-shape guards synced to the 661 asar baseline locally; by pure-increment discipline the package takes remote originals and these syncs ride the next push.
- Stamp `20260915-737`, catalog 981 / lives 742, notice body unchanged, 11 bundles current. No product push this round; remote ref still `31024ce7`.

## 662 test-battle retreat button (canonical)

- Bug: after retreating from a test battle, the "开始战斗" button stayed as "进入中…" and disabled. `startTestBattle` clears `testBattleStarting` only after `BattleSystem.start` resolves; the test branch of `BattleOutcomes.retreat` left the flag set, and `VillaTestUI.testBattle` / `renderNav` / `setView` all lock on it. A later flag clear without render leaves the DOM stuck.
- Fix: `backToTestConfig(state)` in `BattleOutcomes` is the single exit truth — clears `testBattleStarting`, `loadingBattleName`, `loadingBattleProgress`, `battle`; returns to hall + testBattle modal; calls `AppActionGuard.reset()` to invalidate the pending start chain. Used by `retreat`, `continueVictory`, exported through `BattleSystem` for `data-return-test`, and mirrored in `StoreUnlockRecovery.recoverInterruptedBattle`.
- Verified: guard 12/12 + 7 REVERT, live 8/8 (two full start→retreat cycles, return-to-config exit, interrupted-save recovery, zero JS errors), check:all 7/7, qa:quick green, 11 bundles current, 92 REVERT injections precise. Stamp `20260915-738`, catalog 983 / lives 743, notice body unchanged.

## 662 push receipt (canonical)

- Base `31024ce7` (661-sync, 2265 blobs), main commit `e27abeeb` (tree `33009e9d`, 2267 blobs, PUT 29 / DELETE 0 / same 2234). `expected_base` locked, dry-run passed, five safety assertions all zero.
- Channels: whole-tree DIFF/MISSING/EXTRA 0; contents 18/18; codeload 51,313,438 B / 308 files byte-identical, CONTENT_ASSERT 16/16, `ARCHIVE_SHA256 14ba8895…e6435`.
- Pushed the 662 test-battle retreat fix plus the 661 packaging round's 480/492 guard baselines, catalog 983 / lives 743, the 661 guard D2 dynamic check and three memory receipts. Pre/post gates green (check:all 7/7, guard 12/12 + 7 REVERT, live 8/8, 475 11/11, 628 6/6, 92 REVERT injections precise). Stamp `20260915-738`, notice body unchanged, 11 bundles current. No package this round.

## 663 role line, hp cut, asset audit, symbiosis heal float (canonical)

- `four_general_preshi.role` changed from "调教标记与淫杀连击" (described the 魅魔女王母乳 relic's virtual 淫杀 generation) to "女王威压与女王调教" — the elite's own skills. 501/591 live role assertions synced.
- `enemyBalance` hp coefficients scaled by 0.8: normal 0.7→0.56, elite 3.2→2.56, boss 4.8→3.84 (0.8 / 1.6 / 1.6 relative to the 648 baseline). Attack/magic/speed, feature weights and difficulty multipliers unchanged; 648/649/659 historical guards and lives synced to the 663 ratios.
- Asset audit: `check-resources` reports 387 refs / 253 assets / 6 reserved; each of the 253 asset basenames appears in product text and the real-browser run had zero 404s / failed asset requests. No orphan assets, no deletions.
- 【植物共体】heal number bug: `afterAnyHeal` writes hp directly (no `applyHeal`, avoiding recursion) so only the log lacked the受益者 float. Added `BattleSystem.pushFloat(b, m.uid, "heal", real)`; the real chain now shows one heal float for the original target and one for Mavica.
- Verified: guard 16/16 + 9 REVERT, live 7/7, check:all 7/7, qa:quick green, 101 REVERT injections precise, 11 bundles current. Stamp `20260915-739`, catalog 985 / lives 744, notice body unchanged.

## 745 mimic voice entity-card damage source and Preshi role line (canonical)

- 【模仿之音】伤害来源视为被模仿者 only when an entity card deals damage: `NonokaLokiSkills.sourceActor` / `sourceLabel` now take the damaging `card` and gate on `CardUtils.isEntityCard`, the same single source of truth as the 744 draw trigger and 新月之歌 suit tracking. Skill damage, virtual cards and skill-generated cards keep the original card user as source. All four damage-chain call sites (hit exit, direct damage, modifier chain, Gerda allowKill pre-check) pass `card`; player-facing skill text, card text and rebuild docs synced. 744 entity-card draw trigger and 744 Gerda 交牌 fix are unchanged.
- `four_general_preshi.role` changed from "女王威压与女王调教" (two own skill names, 663) to "手牌压制与杀牌追击" — a **skill-effect** label like other monsters (弃牌补淫气 / 同色不可响应 / 暴虐连击与魔眼夺牌), covering 女王威压 hand suppression and 女王调教 entity-slash pursuit. 501/663 live role assertions and the 663 guard A1/A3 synced.

## 748 chain-slash hit-skill payload, attack-count snapshot and fate-eye closure (canonical)

- **Bug 1**: `ruins-card-skills.js.chainCard()` built the extra-target payload with `_skill: true` and no `virtual`, so `CardUtils.isEntityCard` and `isEntityOrVirtualCard` both rejected it as a skill-generated non-virtual payload. §452 lists 「魔之连杀额外目标」 among the 17 entity/virtual sources that must trigger hit-response skills (心血之咒 / 半魅魔血 / 尸鬼术血刺 / 电磁反制装置 / 狂龙之吼), but in the real chain all X extra attacks were silent (live: main hit triggered 1 blood-thorn judgement, 3 chain hits 0).
- **Fix 1**: the payload is now a virtual 【魔之连杀】 — no `_skill`, plus `virtual: true` and `_entitySourceCard: card`. `isEntityOrVirtualCard` admits hit-response skills; `isEntityCard` stays false so 745 mimic-voice source replacement does not apply (virtual cards are excluded by contract); virtual kills do not enter `isSoulScytheTriggerCard`; 459 `originalStatKey` still resolves the magic stat by card name.
- **Bug 2**: the chain fires at the damage exit after the main target's `afterDamage` hooks. A 尸鬼术血刺 black judgement discarded 2 slash cards from the attacker's hand before `slashCountWithPlayed` ran, so X fell from 3 to 1 (log read 「攻击1次」). This is the second root cause of the missing random-target attack count.
- **Fix 2**: `RuinsCardSkills.snapshotChainTimes(actor, card)` stores `card._chainTimes` from `battle-damage.js.resolveDamageWithChain` **before** `resolution.resolveDamage`; `chainExtraTargets` reads `card._chainTimes ?? slashCountWithPlayed(...)`. `_chainTimes` is registered both in `card-utils.js.runtimeKeys` and `battle-card-cleanup.js.clearPlayFlags` so a reshuffled card never carries a stale count.
- **Nonoka (744/745/746) verdict**: no bug. `sourceActor` / `sourceLabel` / `effectOwner` share `CardUtils.isEntityCard`: the entity 魔之连杀 main hit reads 「洛基（魔之连杀）」, while virtual / chain / skill payloads stay with 诺诺卡; mimic-voice draw only accepts entity cards.
- **Early-trigger verdict**: 心血之咒 is the only hit-response skill that defers its card demand to the hit float's `onSettled`. Live: 4 damage segments each hang exactly one float callback, all 4 ♥ cards remain in the attacker's hand at attach time (zero early transfer), and only after the floats settle do the 3 chain segments hand over 3 cards one by one. **Scope boundary**: hit skills that require `isEntityCard` only (人鱼悲歌 / 狂龙之吼) do not fire on virtual chain segments by the 745 "virtual-card damage is not entity-card damage" contract; this is a scope split, not a dropped segment (same as §452's `type:"skill"` payloads).
- **Continuity verdict**: after the fix, 尸鬼术血刺 and 电磁反制装置 each produce 4 judgements and 4 damage segments; every judgement line follows its own damage line, no chain damage lands before the chain trigger report, and nothing settles during a locked prompt. A 半魅魔血 share prompt opened by chain hit 1 queues the remaining 2 hits; resolving each prompt and flushing the queue lands all 3 extra attacks without hanging. Six cases (3 judgement-type hit skills × 改判/不发动) all close with 4 judgements + 4 chain hits and every locked/prompt/queue/finalize transient cleared — no dropped segments, no stuck battle.

## 747 magic chain-slash resolves attack count as independent random target picks (canonical)

- **Bug**: `ruins-card-skills.js.chainExtraTargets` treated X (the user's slash-card count) as a count of *distinct* extra targets: `while (picks.length < extra && picks.length < pool.length)` sampled from a pool with already-picked units removed. X was silently capped by the number of living enemies other than the main target, and the same target could never be picked twice.
- **Fix (747)**: X is now `times`; each of the `times` attacks independently samples a living enemy (other than the main target) through `candidates()`, so picks may repeat and are never capped by the roster. If a picked unit dies during earlier hits, that hit re-samples another living unit; the `locked` continuation queue keeps the same per-hit re-sampling so no attack count is lost. Battle log now reads 「根据【杀】牌数额外随机指定目标攻击X次」. The `_chainExtra` payload guard and the damage-exit `chainAfterResolution` (chains on hit / dodge / guard / locked, not on `killInvalidated`) are unchanged.
- **Virtual cards**: `CardUtils.fromEntity("魔之连杀", …)` inherits `chainBySlash: true` via `clean` and uses this same function; virtual cards are never in hand so `slashCountWithPlayed` does not add the +1 compensation (742/743 contract). Live proof: virtual 魔之连杀 with 2 hand slash cards and only 1 other living enemy now lands 2 hits on that enemy (old code landed 1).
- **Card text synced in four places**: `data-ruins-content.js` `text`, `docs/04-卡牌.txt` entry 37 (the stale 「连续造成2次 / fixedRepeats:2」 wording is corrected), `docs/12-新副本素材-废墟沙城.txt` card list, and `docs/废墟沙城怪物设计最新版本.txt` design note — all now read 「根据你【杀】牌数量，额外随机指定目标攻击等量次数，每次造成等同于魔力值的伤害（每次独立随机，可重复指定同一目标）」. Two legacy VM expectations that encoded the old cap were updated to the new hit counts.

## 746 monster role audit, damage-source effect owner and new-moon free slash (canonical)

- **All-monster role audit**: the 54 `GameData.testEnemies` were checked in the real browser: a `role` counts as a skill-name label only if it equals a skill name or **every** split segment (与 / · / 、 / /) is one of the monster's own skill names (the 663 "女王威压与女王调教" shape). Four roles merely embed one skill-name segment alongside effect words (削命毒花与风属性压制 / 霸龙斩压制与迅猛成长 / 入侵夺牌·炎拳成长Boss / 六体不死与群尸齐攻领主) and remain valid effect labels; no monster besides the 745 Preshi fix needs a change. 501/663 live role assertions and the 663 guard stay the single source of truth.
- **Damage-source effect owner (746)**: `NonokaLokiSkills.effectOwner(battle, actor, cardUser, card)` returns the mimicked unit only when an entity card deals damage under 模仿之音, otherwise `cardUser || actor` (virtual/skill payload, 458 duel exchange). `enemy-damage-hooks.js` routes the "you deal entity-card damage → you …" effects through this owner: 女王调教 draw/intent restore, 拉米亚暴虐 mark ownership, 暗杀诅咒 caster side, 魅魔女王鞭 relic wearer, 魔后宝石 hit record. `GuardKellySkills` (精灵女神守护之剑) still uses the original `cardUser` per the 744 relic exception, and `battle-damage-triggers.js` keeps `cardUser || actor` for 458 Ivandi/虚龙闪 caster growth. 受击类 skills already use `effectiveActor`; live matrix confirms 心血之咒 / 复仇反击 / 刺刀AK47 / 外神之眼 / 尸鬼术血刺 / 锁魂镰刀 / 萌虎跑跑 all resolve effects against the mimicked unit, not the 模仿之音 owner, while virtual and skill payloads do not switch the owner.
- **新月之歌 free slash (746)**: 687/689/690 phantom-slash pattern — battle-level `newMoonFreeSlash` list of `{uid, card, holderUid}` (no card-face trace), `NonokaNewMoonSkills.noIntentCost` in `battle-card-playability.hasNoIntentCost`, and four release points: `BattleCards.put` non-resolution leave, `spendIntent` free-consumption, turn-start reset, and 683 `NoaCharmSkills.onHandGained` re-transfer. The card leaves the receiving ally's hand → the free-intent qualification is cleared so nobody else can reuse it. Skill text only gains 「以此法交出去的【杀】牌不消耗淫气」; the leave-hand clearing is an implementation note in comments/contract/diary, **not** in the description (676 暗影奇袭 discipline).

## 663 stale-timepoint cleanup (canonical)

- Removed the stale timepoint anchors called out in the previous round: `check-501` A6 (628 notice 150 lines / 475 count 945 / stamp 701) replaced by round-independent checks (1 notice entry, 475 count synced with catalog, html/pkg stamp parity); its VM harness now supplies `GameDataTenriInstitute.mission` so `data-world.js` no longer throws on an undefined mission; `check-501-injects` noNotice/noVersion use dynamic anchors. `test-591-demon-castle-boss-live.js` no longer hardcodes 7 castle enemies / 51 picker cards / index 49 / stamp 691 — uses runtime flatten counts, `own.map(e => e.role)`, `findIndex(demon_queen_ein)` and a stamp format check.
- Same-class leftovers cleaned: `check-643` C2 + `check-643-injects` (643/644/645 notice titles, count 955, stamp 722), `check-628-injects` noLatest (2026-12-22).
- Verified: 501 8/8 + 12 REVERT, 591 7/7, 643 6/6 + 11, 628 6/6 + 18, 663 16/16 + 9, 101 + 41 REVERT injections precise, check:all 7/7, qa:quick green. Product source and publish untouched; stamp `20260915-739`, catalog 985 / lives 744.
- The remaining 146 historical timepoint-snapshot guards that are red by default (mostly "notice still 149/150 lines" after the 654 notice cleanup) are the long-standing baseline documented since 660/661 and were intentionally left out of scope.

## 663 push receipt (canonical)

- Base `ceffe20b` (662-sync, 2267 blobs), main commit `727d73ce` (tree `c8cdd288`, 2269 blobs, PUT 36 / DELETE 0 / same 2229). `expected_base` locked, dry-run passed, five safety assertions all zero.
- Channels: whole-tree DIFF/MISSING/EXTRA 0; contents 26/26; codeload 51,314,419 B / 308 files byte-identical, CONTENT_ASSERT 16/16, `ARCHIVE_SHA256 2d8a2695…e9357cd4`.
- Pushed the 663 four-item round plus the stale-timepoint cleanup (501/591/643/628 round-independent guards) and three memory receipts. Pre/post gates green (check:all 7/7, qa:quick, 101 + 41 REVERT injections precise, 663 guard 16/16 + live 7/7, 501 8/8, 591 7/7). Stamp `20260915-739`, notice body unchanged, 11 bundles current. No package this round.
- 666 canon (2026-12-25): user rewrote 【文武决斗】 a fourth time. It now requires being among the units with the most hand cards (ties count, dead units excluded, `_pendingDraw` cards count), **no longer discards the whole hand**, and both the caster and target draw one card **after the virtual duel card finishes resolving** (instead of before the slash exchange). Red-vs-black tie still blocks activation; red majority still yields virtual 【与我一战】 (attack), black majority virtual 【魔法对决】 (magic), and damage dealt by this skill (including winning the duel) still resets the once-per-turn use. **One real bug found and fixed**: the "most hand cards" predicate in `IvandiCommon.duelPreview` used the global `window.state.battle` while UI greying, `canPlay` and resolution each hold their own battle object; cross-battle payloads and save-restore fixtures could compare against another battle's units and falsely grey an otherwise legal activation. `duelPreview(unit, battle)` now takes the battle explicitly (four call sites updated) and `duelTopHand` only compares when the unit belongs to that battle. Real-publish live coverage 22/22 (threshold matrix, no discard, post-resolution draw, reset/replay, clash win/lose, armor absorb, dead target skip, failure rollback, credits QQ group DOM, audio playback) plus `check-666-ivandi-duel.js` 7/7 with 7 precise REVERT groups. Audio "all sound effects broken" was **not reproducible**: sampled MP3, synthesized tones and the wind attribute sound all play in real Chromium through startup, battle entry and an actual hit chain under both `file:` and `http:`; no audio product code changed. Credits panel now shows 反馈QQ群：526582872. Version stamp `20260915-744`, catalog 989 / lives 746, 11 bundles current. Not pushed, no package produced.
- 667 canon (2026-12-25, user "处理"): resolved the historical deviation logged in the 666 receipt. `CardUtils.originalStatKey` returned only `magic`/`attack`; for `scale:"speed"` (【风杀】) a virtual card with its face fields stripped, or reduced to just a name, fell through `virtualStatKey` to the type-based fallback and became `"attack"` while the entity template resolves through `statOf(actor,"speed")` — this was the 458 live A31 four-form codex mismatch (`entityKey:"speed"`, `got:"attack"`). `originalStatKey` now returns `speed` alongside `magic`/`attack`; downstream `battle-combat-attack-values` (`statKey === "speed"`), `battle-ai-slash-planner` and `ui-common-card-combat` already handle it, and 【文武双全】 still grows only attack/magic. 458 real-publish live is now **32/32**. `check-666-ivandi-duel.js` gains A8 (VM-executed card-utils four-form matrix for 风杀 / 杀（普攻） / 魔杀) plus a `noSpeedKey` REVERT group reproducing the old bug: 8/8 with 8 precise REVERT groups. Four stale timepoint/numeric snapshots surfaced by full-suite verification were also made dynamic (test assertions only, no product code): 620 A5 elite groups 2→4, 623 C1 hardcoded 2760/162/186/174, 623 C9 hardcoded 3900, 629 E1 hardcoded build 691. `card-utils.js` stays at 188 lines under the 189-line cap. Gates: check:all 7/7, qa:quick green, 101 + 48 REVERT groups precise, 620 9/9, 623 10/10, 629 8/8, 11 bundles current, resources 387/253/6, version stamp `20260915-746`, catalog 989 / lives 746 unchanged. Not pushed, no package produced.
- 667 push receipt (2026-12-25, user "确认改动没有丢失，推送"): base `b63c67a7` (663-sync, 2269 blobs), main commit `41c62696` (tree `ced84a14`, 2274 blobs, PUT 190 / DELETE 0 / same 2080). All 190 local changes matched the push list item by item (185 modified + 5 new), the temporary diagnostic probe was excluded by the local-only prefix and removed. `expected_base` locked, dry-run passed. Pushed the accumulated 664/665/666/667 work in one shot: 【文武决斗】 fourth rewrite, cross-battle predicate real bug fix, A31 historical deviation fix (风杀 speed four-form same key), credits QQ group 526582872, 664 elixir×poison-flower, stale timepoint snapshots made dynamic, three memory receipts and catalog 989 / lives 746. Channels: whole-tree DIFF/MISSING/EXTRA 0; contents 32/32; codeload 51,314,852 B / 308 files byte-identical, CONTENT_ASSERT 16/16, `ARCHIVE_SHA256 11431c3f…c958`. Pre/post gates green (check:all 7/7, qa:quick, 101 + 48 REVERT groups precise, 458 live 32/32, 666 live 22/22, 666 guard 8/8, 620 9/9, 623 10/10, 629 8/8, 664 10/10); post-push list recheck PUT 0 / DELETE 0 / same 2270. Version stamp `20260915-746` / electron `26.0915.746`, 11 bundles current, resources 387/253/6. Not a packaging round; the 661 four ZIPs are untouched.
- 667 package receipt (2026-12-25, user "出包"; 613 three-part rule, sixth run): base `7bd5fbdd` (667-sync, 2274 blobs), full zip `ops/package/.full/667-full.zip` 62,107,500 B (`3e20d726…8365`) with per-entry git blob SHA DIFF 0; three independently extractable parts of 758 entries each (20,689,943 / 20,690,738 / 20,694,429 B), desktop `魅魔杀-桌面版-20261225-667.zip` 51,309,266 B with exactly one `app.asar` (57,179,859 B, `93ecead2…1fed`), asar 311 files = publish 308 + 3 entry files, entry version 26.0915.746. Only 6 regular REMOTE_ONLY values; zero stale fixtures after the 667 push (recheck PUT 0 / DELETE 0 / same 2270). 494 prepack gates: 149 REVERT groups precise, 5 guards, 6 live suites all green; `verify_four_zips_667.py` 17/17 and `smoke_three_zips_667.js` 15/15 (real in-package file:// boot; S15/S16 cover the 666 【文武决斗】 fourth rewrite, 667 风杀 speed key and credits QQ group; S5 role lines synced to 663). 480/492 current-shape guards synced to the 667 asar baseline (local leads remote, package keeps remote blob values by pure-increment discipline), inject semantics unchanged; discipline doc gains the 667 landing record; old 661 four ZIPs backed up to `deliveries_backup/661/`. Version stamp `20260915-746`, catalog 989 / lives 746, 11 bundles current. **Packaging rounds do not push**: remote ref stays `7bd5fbdd`; pending for next push are the two guard baseline syncs, the discipline record and three memory receipts. No standalone .md receipt per 576.
- 668 canon (2026-12-25, user asked whether 【文武决斗】 still had a bug because the AI "only plays one kind of slash" in duels, and to check whether attack-stat slashes and magic-stat slashes can respond): Verified on real publish browser that the duel itself has no such bug. `CardDuelSlash` classifies all 25 single-target slash templates into 19 physical / 6 magic; physical slashes respond to virtual 【与我一战】 and magic slashes to virtual 【魔法对决】, cross-kind never responds, and all 25 qualify as slash responses (`canRespondTo("slash")`). Both virtual duel cards are `fromEntity` `virtual:true` tactics and remain counterable by 【看破】. Base deck holds 16 physical + 16 magic slashes. In real chains with mixed enemy hands, the AI plays multiple distinct physical slashes for the red branch and multiple distinct magic slashes for the black branch; the "only one kind" impression comes from the duel card's single-kind requirement plus hand composition, and the negative cases (only magic slashes vs 【与我一战】, only physical vs 【魔法对决】) were verified as correct. **One real bug fixed**: `battle-ai-tactics.js` `duelTarget`/`magicDuelTarget` estimated clash ability with `hasBasicKill` (name "杀（普攻）") / `hasMagicKill` (name "魔杀"), which diverges from the settlement chain's `CardDuelSlash.isDuelSlash`; a real `BattleAI.choose` repro showed the AI picking the 【毒杀】 holder as a 【与我一战】 target. Added `canClash` as a single predicate and pass `card` explicitly at four call sites; 【淫斗】 keeps the legacy heuristic. After the fix the AI picks "有魅杀" for the duel and "有毒杀" for the magic duel. `battle-ai-tactics.js` stays at 188 lines (189 cap). Added `check-668-duel-response.js` (8/8 + 8 precise REVERT groups), `check-668-injects.js`, `test-668-duel-response-live.js` (7/7); catalog 989→992 / lives 746→747 with 475 C1 and six inject anchors synced. Gates: check:all 7/7, qa:quick green, 101 + 48 REVERT groups precise, 666 live 22/22, 458 live 32/32, 11 bundles current, zero JS errors. Version stamp `20260915-747`, notice unchanged. Not pushed, no packaging round.
- 669 canon (2026-12-25, user "调整，攻击力单体杀响应与我一战，魔力单体杀响应魔法对决，同步更新虚拟牌，让文武决斗更有危险。检查AI会不会打出2种决斗对应杀牌"): `CardDuelSlash.duelSlashKind` now classifies by the damage stat key (`CardUtils.damageStatKey` → attack/magic/speed) instead of face element attributes; `duelSlashNeed` prefers `duelCard.duelStatKey || duelCard._ivandiStatKey` before `magicDuel`/`duel` fallback, and `isDuelSlash` requires exact equality. Player-facing labels stay 464's 物理/魔法单体【杀】 (physical = attack-settled, magic = magic-settled). Virtual-card sync: both duel templates in `data-cards.js` carry `duelStatKey` via `cardFields`, and `IvandiCommon.virtualCard` writes the same `statKey` into both `_ivandiStatKey` and `duelStatKey`; entity, virtual and template-stripped forms stay homologous, a fully bare name-only card returns no need (never guessed from the name). More danger: 【风杀】 `scale:speed` no longer joins any clash, and the virtual duel card always goes through the strict clash chain — when Ivandi has no matching slash, the opponent's winning hit lands on Ivandi (reproduced in the real chain). AI check: with red-majority → 【与我一战】 the AI plays multiple attack slashes (杀（普攻）/毒杀…), with black-majority → 【魔法对决】 multiple magic slashes (魔杀/魅杀…), no cross-response; 668's `canClash` target predicate stays homologous and both duel tactics are selectable. New `check-669-duel-danger.js` 8/8 + 8 precise REVERT groups, `check-669-injects.js`, `test-669-duel-danger-live.js` 8/8; 668 guard/injects/live, 475 C1 (dynamic) and 6 count anchors synced; catalog 992→995 / lives 747→748, version stamp `20260915-748`. Gates: check:all 7/7, qa:quick green, 101 + 48 REVERT groups precise, 668/669/666/458/464 live green, 11 bundles current, resources 387/253/6, zero JS errors. 464 strict check's 5 historical snapshot reds match baseline, no scope expansion. Not pushed, no package produced.
- 670 canon (2026-12-25, user "5 项历史时点快照红项删除过期的"): following the 664 F1/F2 precedent, removed the 5 expired 464 point-in-time snapshots from `check-464-duel-lines.js`: B1/B2/B3 (464 "draw-before-clash", replaced by 666's "each draws one after settlement"), C2 (23-card × 4-form physical 14 / magic 2 matrix, replaced by 669's `damageStatKey` attack/magic/speed classification), D3 (14 pending-pick / 6 direct-marker counts drifting with later rounds). The 7 still-valid assertions A1/C1/C3/D1/D2/D4/F3 are untouched; strict check back to 7/7 green, header/title wording updated. `check-464-injects.js`: removed 13 REVERT groups serving only the deleted assertions (plus 664's stale F1/F2 groups), `noDuelSlashModule` expectation narrowed to ["F3"], INJECT/EXPECTED both 13 with 13/13 PRECISE_OK. Companion 464 live suite: `test-464-scenes-duel.js` drops B1/B2/B4/B5, keeps the valid B3 entity cross-response chain; `test-464-duel-lines-live.js` wording synced, live back to 7/7 green; file names kept for catalog standalone fixtures. Tooling-only cleanup: no product code, bundle or version-stamp changes; 669 canon and the 667 package (746) four ZIPs untouched. Gates: check:all 7/7, qa:quick green, 101 + 48 REVERT groups precise, 464 strict 7/7 + 13 REVERT precise, 464 live 7/7, 669/668/666/458 live green, catalog.validate OK, 11 bundles current, resources 387/253/6, zero JS errors. Not pushed, no package produced.
- 670 push receipt (2026-12-25, user "推送"): base `7bd5fbdd` (667-sync, 2274 blobs), main commit `d0f8b315` (tree `8c3de5a5`, 2280 blobs, PUT 34 / DELETE 0, 9-line message). All 34 local accumulated changes matched the push list item by item; `expected_base` locked and dry-run passed. Pushed the 668/669/670 work in one shot: 668 duel-response review plus the AI target-predicate real bug fix (`canClash` homologous), 669 attack/magic stat-key duel response + virtual-card `duelStatKey` sync + danger chain (风杀 speed out of clashes, backfire when Ivandi lacks a matching slash), 670 removal of the 5 expired 464 point-in-time snapshots and its companion live cleanup, plus the 667 packaging round's two pending guard baselines, three memory receipts and catalog 995 / lives 748. Channels: whole-tree DIFF/MISSING/EXTRA 0; contents 34/34; codeload 51,316,198 B / 308 files byte-identical, CONTENT_ASSERT 16/16, `ARCHIVE_SHA256 b5748dd3…7764`; post-push list recheck PUT 0 / DELETE 0 / same 2276. Pre gates: check:all 7/7, qa:quick green, 101 + 48 REVERT groups precise, 464 strict 7/7 + 13 REVERT groups precise, 464/669/668/666/458 live green, 475 11/11, 11 bundles current, resources 387/253/6, zero JS errors; post gates check:all 7/7, qa:quick green, five live suites green. Version stamp `20260915-748` / electron `26.0915.748`, notice body unchanged (654 canon). Not a packaging round; the 667 four ZIPs are untouched.
- 670 package receipt (2026-12-25, user "出包", 613 three-ZIP canon 7th landing): base `f3717ac8` (670-sync, 2280 blobs), full zip `ops/package/.full/670-full.zip` 62,130,891 B (`a945ef26…e8f8`), per-entry git blob SHA DIFF 0 / EXTRA 0 / CRC clean, REMOTE_ONLY 9 remote-original values (6 regular + english contract + 480/492 guard fixtures held back by pure-increment discipline). Three parts 760 entries each: 20,694,416 / 20,700,454 / 20,703,640 B, all three size caps passed; desktop zip 51,310,060 B with single `app.asar` (57,182,085 B, `386c4a3b…a643`), asar unpacks to 311 files = publish 308 + 3 entries, entry version 26.0915.748. Old 667 four ZIPs backed up to `deliveries_backup/667/`, 670 asar only in `670-split/`. 494 pre-package gates: 101 + 48 = 149 REVERT groups precise, 5 guards green, 6 key live suites green (493 7/7, 501 6/6, 581 grey 20/20, 661 loop 7/7, 659 6/6, 658 9/9), zero JS errors, no stale fixtures. `verify_four_zips_670.py` 17/17, `smoke_three_zips_670.js` 16/16 (new S17 checks 669 attack/magic/speed classification, entity/virtual `duelStatKey` homology, no cross-response, 风杀 out of clashes in packaged modules), 492's 12 REVERT groups precise. 480/492 guards synced to the 670 asar baseline, discipline gained a 670 landing record. Version stamp `20260915-748`, catalog 995 / lives 748, 11 bundles current, resources 387/253/6 unchanged. Packaging round does not push; remote ref stays `f3717ac8`. Pending: 480/492 baseline sync + three memory receipts.

- 671 demon-castle card art coverage (2026-12-25, user "生成，看看魔王城其他卡牌有没有专属图"): audited the 12 demon-castle drop cards; 8 already had dedicated art, 4 were type-fallback only (Kasim 人鱼肉/人鱼圣水 → healing-mana-bottle, Guy 远古记忆 → charge, 狂野杀 → basic-slash). Generated 4 matching dark-painterly card arts from the existing frame template, removed the watermark, resized to 384×384, named by content SHA256 prefix and registered in `card-art.js`; card-art total 76→80, resources 391 refs / 257 assets / 6 reserved. Stale point-in-time numbers in 592 A3, 633 A4, 663 C2/C3 and the 494/493 inject tables were made dynamic. New `check-671-demon-castle-card-art.js` 11/11 and `test-671-demon-castle-card-art-live.js` 8/8 (real-browser 12-card resolution, DOM img, 4 images decoding at 384×384, zero JS errors). Version stamp `20260915-750` / electron `26.0915.750`, catalog 997 / lives 749, 11 bundles current, check:all 7/7, qa:quick green, 101 + 48 REVERT groups precise. Not pushed, no package produced.

- 672 stale-fixture cleanup (2026-12-25, user "处理过期，推送"): all remaining enemy-pool/bounty fixture time-point snapshots made dynamic. `check-592` B1 VM harness was missing the 642 Guy group and `Onboarding`; with those plus own/groups supplied, the guard is 8/8 and 4 dead inject groups were re-anchored to current sources (19/19 precise). `test-633` live: 6 hard-coded 633-era stat/damage values now derive from `GameData.scaleEnemyStats(raw, hell, type)` and current `k.stats`, and the Kasim portrait/BGM claim is now validated against `battleBgm`/`GameBGM.battleTrack` (14/14). `test-592` live: hard-coded build/7-enemy pool/notice text/lord index 49 replaced with dynamic truth-source expectations and id-based picker lookup (5/5). check:all 7/7, qa:quick green, 101 + 48 REVERT groups precise, 592 inject matrix 19/19, four key live suites green with zero JS errors. Product code, bundles and notice text untouched; version stamp `20260915-750`, catalog 997 / lives 749.

- 672 push receipt (2026-12-25, user "处理过期，推送"): base `f3717ac8` (670-sync, 2280 blobs), list PUT 29 / DELETE 0 / unchanged 2253, expected_base locked, dry-run clean, five safety assertions all zero. Main commit `f0f22d4f` (tree `ead40fcd`, 2286 blobs, 7-line message) pushed the 671 four dedicated card arts + guards/live suites, the 672 stale-fixture cleanup and the 670 packaging-round guard baseline/receipts together. Post-push full-tree DIFF/MISSING/EXTRA 0, KEY_MATCH 29/29. Three memory receipts follow in 672-sync. Version stamp `20260915-750`, catalog 997 / lives 749, notice untouched; packaging round not re-run, 670 four ZIPs unchanged.

- 672 packaging round (2026-12-25, user "继续收尾然后出包，包可以2个ZIP了49"): superseded the 613 three-part full-project split. After 660/661 BGM compression the full archive is 62,243,698 B (59.36 MiB); two greedy parts of ~31 MB each leave ample room under the 49,000,000 / <50,000,000 / <=49 MiB triple limits, so deliveries holds exactly 3 independent ZIPs (full project parts 1-2 + one desktop ZIP). Base `650a393a` (672-sync, 2286 blobs); full archive `438d4ad1…d5b` with per-blob SHA DIFF 0 / EXTRA 0, REMOTE_ONLY 9 remote-original values; part1 31,109,916 B / 1142 entries, part2 31,101,367 B / 1144 entries (archive asset plus 5 same-side copies in part2); desktop ZIP 51,410,867 B with single `app.asar` (57,284,546 B, `cddc76c0…5693`), asar unpacks to 315 files = publish 312 + 3 entry files. Old 670 four ZIPs backed up to `deliveries_backup/670/`; 672 asar original in `672-split/`; older backups cleaned per 576 minimal-backup discipline. 494 prepack check 149 REVERT groups + 5 guards + 6 key live suites green; `verify_three_zips_672.py` 17/17 and `smoke_two_zips_672.js` 17/17 (real file:// boot plus new S18 for the 671 twelve dedicated card arts and four 384×384 decodes); 492 12 / 480 6 inject groups precise, current-shape guards synced to 3 files / 2 parts / 672 asar baseline / old 670 backup, discipline doc appended with the 672 evolution record. Post-pack check:all 7/7, qa:quick green, 101+48 REVERT precise, catalog 997, 11 bundles current, resources 391/257/6. Packaging round is not pushed, remote ref stays `650a393a`; pending PUT 5 / DELETE 0 (480/492 baseline sync + three memory receipts).

- 673 duel convergence review and support-handoff freeze fix (2026-12-26): verified the three duel cards (淫斗 / 与我一战 / 魔法对决) on the real `BattleSystem.useCard` chain with both sides holding 12/40 (and 60 for 淫斗) matching slashes, both player-initiated and AI-initiated: all cases converge in 1-17 ms, strictly alternate, drain both hands and deal one damage. The two standard duels splice one `CardDuelSlash.isDuelSlash` match per loop iteration (monotone), 淫斗 has a 99-round hard cap (24/80/99 rounds), `BattleAutoEnemy` never reaches its 48-step limit (19 steps), and 668 `canClash` makes the AI skip a self-backfiring duel. Draining every qualifying slash at once and queueing up to 82 virtualPlay animations is intended rule behavior, not an infinite loop. The reported occasional "支援" UI freeze was a real bug: with 克罗研究记录 equipped, `pendRepeatTactic`'s snapshot carried `_supportHandoff`, so the resumed extra `useCard` re-entered the player's handoff prompt branch, leaving the prompt stuck (clicks swallowed) and skipping the second transfer. Fixed by deleting `_supportHandoff` from the resume snapshot so the replay follows the instant-settlement path (`useSupport` `_repeat` fallback); 8-round live UI chain now always clears the prompt, performs the second transfer, and stays idle with zero JS errors. Added `check-673-duel-clash-and-support-resume.js` 6/6 (incl. VM execution of the pend/resume payload), `check-673-injects.js` 10/10 precise, `test-673-duel-clash-and-support-resume-live.js` 6/6; catalog 997→1000 / lives 749→750, 475 C1 synced, version stamp `20260915-751` / electron `26.0915.751`, 11 bundles current, resources 391/257/6, notice untouched. check:all 7/7, qa:quick green, 101+48 REVERT precise, key live suites green. Not pushed, no packaging round; 672 three ZIPs untouched.

- 675 user-correction canon (2026-12-26): 【暗影奇袭】 no longer filters by suit — the cost is `visible(actor)[0]` (any card), `shadowRaidLimit` snapshots the whole visible hand at play-phase start, `raidReady` needs only `visible(actor).length > 0`, and `aiLogic` reads "有牌就发动"; the 609 no-intent-cost, 612 dodge, once-per-turn greyout and 616 resource-setup chains are unchanged. The 674 rename to 【魅力改造】 was a user typo and is reverted repo-wide to 【淫气改造】; `LEGACY_CHARM_NAME` was removed because with old==current name it would delete the live template skill on save repair. 【淫气改造】's end-phase damage to other surviving male allies is now 快乐属性伤害: payload `magicDamage` + `damageTypes:["pleasure"]` + `skipCriticalFx`, amount per target through the 326 single source `TenriPakikiCore.pleasureAmount` (敏感 doubles), base still attack. Added `check-675-user-corrections.js` 6/6 + 12 precise injects + `test-675-user-corrections-live.js` 5/5; 674 guard/injects/live still green; catalog 1006 / lives 752, stamp `20260915-753`, qa:quick and 101+48 REVERT green. Stale 606/611/614 fixture snapshots (heroic 3900/180/231/210, 231 dark damage, notice/691 stamp, magic 77) are long-standing drift, left untouched.

- 676 raid-canon correction and two-skill bug audit (2026-12-26): 675 misread "取消黑牌限制" as any-suit fuel + X by hand size; corrected. 【暗影奇袭】's public `text` keeps the full original effect sentence with only the timing/limit phrase reduced to "出牌阶段" (four characters): "出牌阶段，你可以指定一名有手牌的敌方角色，弃置一张黑色牌，然后弃置该目标角色两张牌。"; "限X次"/"X为…" and the mechanism note "技能无限发动，没有黑牌发动不了" must NOT appear in the description — it lives in code comments, `aiLogic` ("优先发动暗影奇袭，有黑牌就发动"), the diary and this canon only. `playPhaseStart` no longer snapshots X (only clears `shadowRaidUses` for the per-turn log count and the 616 setup state); `raidReady` is the single source of truth reduced to owner + not time-stopped + has skill + has a visible black card, with no uses/limit/intent gate; `shadowRaid` cost is back to `visible(actor).find(black)`; the dedicated AI does resource setup only while no black card is in hand (SETUP_CAP 2), otherwise returns the raid card with a legal target every time (unlimited); `SkillOncePerTurn` still forwards `raidReady`, so greying happens only when black fuel is exhausted. Black cards are the cost and decrease monotonically, so the chain converges without the 597/606 spin. Long-term rule: unlimited skills need a resource that is consumed by each activation; never reintroduce a uses/limit gate on top of it.
- BUG audit found no product bug: `test-676-two-skills-bug-audit-live.js` 12/12 on the real publish browser covering 8 consecutive raids, zero-black silence across all five entry points, dodge, timestop, 616 setup cap, description/AI/line canon; and the real `BattleSystem.damage` + `BattleReactionQueue` chain for 【淫气改造】 (pleasure payload, 20/40 sensitive doubling, real HP loss, pleasure float damageTypes + magic attackType, afterDamage voice line, dynamic intentMax, save repair). Historical guards/fixtures were synced to the 676 caliber (X snapshot → unlimited, `limit` undefined, black cost, black-fuel exhaustion), including the dead `noCatalogLive` inject in 614 and the `noResourceFirst` anchor in 616; catalog 1007 / lives 753, stamp `20260915-755`. Long-standing snapshot drift (heroic 3900/180/231/210, 231 dark damage, notice/691 stamp, magic 77) and the 638 missing fixture remain untouched.

- 676 push receipt (2026-12-26): base `650a393a` (2286 blob), PUT 71 / DELETE 0 / same 2221, main commit `a21c21d9` (tree `467488ea`, 2296 blob) shipping 673~676 cumulative changes; 676-sync adds the three memory receipts. Channels: tree DIFF/MISSING/EXTRA 0, KEY_MATCH 71/71, codeload byte-identical. Pre-push check:all 7/7, qa:quick green, 101+48 REVERT precise, 675 guard 6/6 + 12 injects, 676 two-skill live 12/12, 475 11/11, five safety assertions all 0. Stamp `20260915-757`, catalog 1007 / lives 753, 11 bundles current, notice untouched. Canon: "描述只留出牌阶段4个字" means only the timing/limit phrase reduces to "出牌阶段"; the full original effect sentence stays in `text` — an earlier mistaken truncation was corrected and all guards/fixtures/canon synced.

- 677 new characters and unlock-event click/X audit (2026-12-26): added 达尔格力斯 (异次元搬运 / 四次元背包), 虚龙剑 (虚龙连斩 / 虚龙闪 / 迅猛龙姬, 160 essence nursery exchange), 切尔西 (怪盗神影手 repeat-click same enemy / 盗贼灵巧); 5 portraits from the uploaded ZIP converted to WebP with content-SHA8 names (3 default + 2 special skins in data-skins), 11 new files to respect the 189-line cap, all skills wired to real battle hooks. Two unlock events (angelica-in-party + first four_general_guy defeat; first breaker_besta defeat) follow the 656 four-registration discipline. User asked whether the events can be clicked and whether clicking X also unlocks: `test-677-new-characters-live.js` 7/7 on the real publish browser proves the completion button works and the X close is equivalent (flags/character/unlockEvents.completed all written, modal cleared, results identical); the 656 X live (29 historical events, 11/11) and 656 guard A2/A3 show no regression; unlock-chain consistency fixture fixed and extended to 79/79. Guards 8/8 + 8 precise injects, 656 injects 9/9, 101+48 REVERT precise, 475 C1 synced to 1010 tests / 754 lives (11/11), check:all 7/7, qa:quick green, stamp `20260915-759`, 11 bundles current, notice untouched. Not pushed, no packaging.

- 678 unlock flow / butler manual / bond task audit (2026-12-26): `test-678-unlock-flow-butler-bond-live.js` 16/16 on the real publish browser proves the full chain — angelica in party + first four_general_guy defeat auto-queues the 达尔格力斯 event on returning to hall, completion unlocks the prince and opens the 160-essence 虚龙剑 exchange, a real 160-essence nursery click awakens the sword, first breaker_besta defeat auto-queues 切尔西 and clicking X equals completion; butler manual hero denominator 41 (41 DOM cells, three new names, "已满级 X / 41"); bond task pool covers all three new characters over 400 real generations with valid isUnlockedBond. Two real gaps fixed: (1) `LocalCoreCharacterOps.unlockChar` lacked an unlockFlag defense-in-depth gate, so 虚龙剑 could be redeemed via a direct call with 160 essence before its story (F1 repro added); added a generic `c.unlockFlag` gate matching the historical roman/muzan/sonia/gerda/noa/besta discipline; (2) both 677 `triggerClear` functions were dead code with no settlement hook, now wired into `dungeon-run-rewards.finish` alongside the 481 魔王城 hook, and `angelicaInParty(state, run)` accepts run.activeParty/run.party. Guard 8/8 + 9 precise injects, catalog 3 entries (1013 tests / 755 lives), 475 C1 synced 11/11, 656/677 guards and lives green, unlock-chain 79/79, 101+48 REVERT precise, 656/677 injects 9/9 and 8/8, check:all 7/7, qa:quick green, stamp `20260915-760`, 11 bundles current, notice untouched. Not pushed, no packaging.

- 680 main push and remote archive deletion (2026-12-26, user "确认立绘和特色皮肤已接入，没有问题的话推送，删除远端压缩包"): pre-push live check `verify-680-skins-live.js` 6/6 on the real publish browser confirmed 3 default + 2 special portraits registered from the same source, all 5 WebP decoding at 1248x1248, special skins locked at Lv.1 / auto-owned at Lv.10, equippable, `applyToChar` swapping art/avatar and real battle-art DOM using the equipped special image; 677 live 7/7 rechecked. Base `a11ed23f` (676-sync, 2296 blob), push list PUT 124 / DELETE 0 / same 2194, `expected_base` pinned, dry-run passed, five pre-push safety assertions all 0. Main commit `acafb3fbc37b` (tree `ae269e99`, 2322 blob) shipped 677~680 cumulative changes; channels: tree DIFF/MISSING/EXTRA 0, KEY_MATCH 32/32 (including the 5 portrait WebP and `data-skins.js`), codeload 52,672,681 B / 317 files byte-identical, CONTENT_ASSERT 16/16. Deletion commit `65c2b256` (PUT 0 / DELETE 1) removed only the remote "新角色立绘.zip" source archive via explicit `allow_delete` whitelist and two-step `sha:null` tree; post-delete tree 2321 blob all-zero diff, push list PUT 0 / DELETE 0, remote ZIP_ENTRIES empty. Build 20260915-767 / electron 26.0915.767, catalog 1017 / lives 757, 11 bundles current, notice body untouched; no packaging this round.


## 685 出包回执（本地记账）

用户「本地提交，出包，别忘了ZIP2个包」：先本地提交 679~685 累积改动，再按基线 `58329df7`（685 主版，2328 blob）出 3 个 ZIP（完整项目 2 + 桌面版 1，672 两 ZIP 口径第二次落地）。完整包 61,158,442 B（`91e1509c…a30a`，逐条 git blob SHA DIFF 0 / EXTRA 0）、part1 30,566,515 B / 1163 条、part2 30,559,082 B / 1165 条（49 三口径全过），桌面版 52,669,633 B（单条目 `app.asar` 58,618,511 B / `3fdee163…5532`）。494 出包前必检 149 组 REVERT 全精准 + 5 套护栏 + 6 套关键实机全绿；`verify_three_zips_685.py` 18/18、`smoke_two_zips_685.js` 全绿；480/492 当前形态护栏同步到 685 asar 基准，纪律追加 685 落地记录，旧 672 三件备份 `deliveries_backup/672/`。版本戳 20260915-773、catalog 1024 / lives 762、公告正文不动。出包轮次不推送，远端 ref 仍 `58329df7`；本轮待推 480/492 基准同步 + 三处记忆回执（随下次推送带齐）。

- 698 push receipt (2026-12-27, user "确认改动没有丢失，推送"): base `3ea8daff` (692 main, 2346 blob), push list PUT 71 / DELETE 0 / same 2289, expected_base pinned, dry-run passed, five safety assertions all 0. Loss check: 159 files touched by the four local commits 695~698, zero files missing from PUT while differing from remote; all 71 PUT blob SHAs match local, no local-only leakage. Main commit `3f1a4cbc1ed` (tree `fc217d1519b`, 8-line message) shipped the 695/696/697/698 cumulative changes: fate-eye interception for all 9 judgement producers, continuity fixes, replacement fly-in animation, and per-judgement prompts for continuous chains. Channels: tree DIFF/MISSING/EXTRA 0 (2363 blob), KEY_MATCH 30/30, codeload 54,194,106 B / 319 files byte-identical, CONTENT_ASSERT 16/16; post-push list PUT 0 / DELETE 0. Pre/post check:all 7/7, qa:quick green, 698/697/696/695 lives all green. Stamp 20260915-800 / electron 26.0915.800, catalog 1045, 11 bundles current, notice untouched. No packaging this round; three memory receipts shipped by 698-sync.

## 708 出包回执（本地记账）

用户「出包」：基线 `bb7fd9c`（708 主版，2387 blob），2 ZIP 口径第三次落地；完整包 62,914,437 B（`04a8ce50…f4e1`）、part1 31,441,686 B / 1193 条、part2 31,439,692 B / 1194 条、桌面版 54,195,197 B（app.asar 60,236,972 B / `2696ea03…3522`）。`verify_three_zips_708.py` 18/18、`smoke_two_zips_708.js` 18/18、101+48 REVERT 全精准、check:all 7/7、qa:quick 全绿；12 处历史夹具口径滞后已修、产品内容未改。版本戳 20260915-811 / electron 26.0915.811、catalog 1065、11 组 bundle current；**出包轮次不推送**，远端 ref 仍 `bb7fd9c`，本轮待推随下次带齐。

- 715 push receipt (2026-12-29, user "不全，确认今天改动没有丢失，推送"): independent four-way loss check (remote tree / local files / push_list / today commits) — remote 2396 blob, local 2402 files, diff 34, remote_only 0; `diff==put` and `remote_only==delete` both true, all three set differences empty, all 34 PUT SHAs match local git blobs; 68 files touched by today's commits = 33 already pushed and identical + 34 in PUT + 0 suspected lost; nine key fix anchors present. Base `0bbdb8d` (710 push), expected_base pinned, dry-run passed, pure incremental PUT 34 / DELETE 0. Main commit `3edc68b8548a` (tree `c9de4ff8`, 10-line message) shipped the 709~714 cumulative fixes: fate-eye hang/resume, judgement source display, AOE/combo continuation queue, card-ownership guard, and the slash-void attack-resume queues. Channels: tree 2405 blob DIFF/MISSING/EXTRA 0, KEY_MATCH 32/32, codeload 54,212,675 B / 319 files byte-identical, CONTENT_ASSERT 16/16; post-push list PUT 0 / DELETE 0 / same 2402. Pre-push 706/708/709/710/711/712/713/714 eight lives and six guards green, guard scan 0 red, check:all 7/7, qa:quick green, 101+48 REVERT precise; post-push check:all 7/7. Build 20260915-829 / electron 26.0915.829, catalog 1077, 11 bundles current, notice untouched; no packaging this round.

- 716 push receipt (2026-12-29, user "推送"): base `a5082603` (715-sync), push list PUT 4 / DELETE 0 (716 live test, guard, catalog, diary section 716), expected_base pinned, dry-run passed. Main commit `37059e2a8831b` (tree `b3e058d0`, 7-line message) shipped the all-judgement-skills both-paths verification and phantom-hand 4-target specialty. Channels: tree 2407 blob DIFF/MISSING/EXTRA 0, KEY_MATCH 4/4, codeload 54,212,439 B / 319 files byte-identical, CONTENT_ASSERT 16/16; post-push list PUT 0 / DELETE 0 / same 2404. Pre-push 716 live 9/9, guard 5/5 + 11 REVERT precise, 706/708/710/711/712/714 six historical lives green, guard scan 0 red, check:all 7/7, qa:quick green; post-push check:all 7/7. Build 20260915-829 / electron 26.0915.829, catalog 1079, 11 bundles current, notice untouched; no packaging this round.

## 716 出包回执（本地记账）

用户「出包」：基线 `62af49c`（716-sync，2407 blob），2 ZIP 口径第四次落地；完整包 63,005,677 B（`e43d56d9…f05`）、part1 31,487,810 B / 1203 条、part2 31,484,752 B / 1204 条、桌面版 54,205,531 B（app.asar 60,266,153 B / `95d3e529…ddb`）。494 出包前必检全绿；`verify_three_zips_716.py` 18/18、`smoke_two_zips_716.js` 19/19、101+48 REVERT 全精准、check:all 7/7、qa:quick 全绿；480/492 当前形态护栏同步到 716 asar 基准。`deliveries/` 恒为 3 个独立可解压 ZIP，旧 708 三件备份 `deliveries_backup/708/`。版本戳 20260915-829 / electron 26.0915.829、catalog 1079、11 组 bundle current、公告正文不动；**出包轮次不推送**，远端 ref 仍 `62af49c`。

- 716-package push receipt (2026-12-29, user "推送"): base `62af49c` (716-sync), push list PUT 5 / DELETE 0 (480/492 guard 716 baseline sync + three package receipts), expected_base pinned, dry-run passed, 5 SHAs matched local index. Main commit `22507d4f2b07` (tree `db62c401`, 6-line message) shipped the 716 packaging bookkeeping. Channels: tree 2407 blob DIFF/MISSING/EXTRA 0, KEY_MATCH 5/5, codeload 54,212,275 B / 319 files byte-identical, CONTENT_ASSERT 16/16; post-push list PUT 0 / DELETE 0 / same 2404. Pre-push 494 prepack green, 101+48 REVERT precise, 480 6 / 492 12 REVERT precise, check:all 7/7, qa:quick green, verify 18/18, smoke 19/19; post-push check:all 7/7. Build 20260915-829 / electron 26.0915.829, catalog 1079, 11 bundles current, notice untouched; 3 delivery ZIPs unchanged, no extra packaging this round.

- 720 push receipt (2026-12-30, user "确认待推，推送"): base `77a5bcd` (716-package-sync, 2407 blob), push list PUT 53 / DELETE 0 / same 2358; independent four-way loss check — all 53 PUT blob SHAs match local, zero local-only leakage, all 53 git-status changes present in PUT, nine key fix anchors in place, independently computed DIFF set equals PUT; expected_base pinned, dry-run passed. Main commit `35bcdf00d5ea` (tree `e38520c`, 2414 blob, 9-line message) shipped the 717~720 cumulative changes: enemy play-phase judgement hang resume, phantom-hand steal animation timing, judgement preview module split and flip animation, enemy discard/end-phase fate-eye hang continuity fix, common-AI dismantle realHandFoe target criterion, three 719 legacy guard syncs and the 720 six-phase matrix live test. Channels: tree 2414 blob DIFF/MISSING/EXTRA 0, KEY_MATCH 28/28, codeload 54,219,976 B / 319 files byte-identical with local publish, CONTENT_ASSERT 16/16, ARCHIVE_SHA256 `78114eae…4060`; post-push list PUT 0 / DELETE 0 / same 2411. Pre-push 720 live 12/12, 720 guard 5/5 + 15 REVERT precise, whole-repo check-* scan zero red, check:all 7/7, qa:quick all PASS, 719/718/716/711/709/691 key lives green; post-push local commit pre-commit five checks green. Build 20260915-845 / electron 26.0915.845, catalog 1085, 11 bundles current, notice untouched; no packaging this round, three memory receipts shipped by 720-sync.

- 725 push receipt (2026-12-30, user "确认待推，推送"): base `2c3b6f53` (720-sync, 2414 blob), push list PUT 48 / DELETE 0 / same 2374 (721~725 cumulative), expected_base pinned, dry-run passed. Main commit `df45e010b65c` (tree `b19e3ba5`, 2425 blob, parent `2c3b6f53`, 9-line message) shipped 721 normal-enemy HP -20% plus 10 legacy guard syncs, 721 blood-thorn context, 722 full judgement matrix, 723 dream-raid consumed-pile ownership fix and backpack handLimit three-way sync, 724 whole-repo consume skills/relics recheck, 725 whole-repo conversion skills/relics recheck and 720 fixture timing drift closeout. Channels: tree 2425 blob DIFF/MISSING/EXTRA 0, KEY_MATCH 48/48, codeload 54,220,421 B / 319 files byte-identical with local publish, CONTENT_ASSERT 16/16, ARCHIVE_SHA256 `6156ba4e…ea40`; post-push list PUT 0 / DELETE 0 / same 2422. Pre-push 725 live 10/10, 725 guard 6/6 + 12 REVERT precise, 723/724/722/721/720/716/711/709/691/683/699 key lives green, whole-repo check-* scan zero red, check:all 7/7, qa:quick all PASS, 11 bundles current. Build 20260915-849 / electron 26.0915.849, catalog 1096, notice untouched; no packaging this round, three memory receipts shipped by 725-sync.

用户「出包」：基线 `f93f18e3`（725-sync，2425 blob），2 ZIP 口径第五次落地；完整包 63,109,095 B（`2647bc2f…e8cc`）、part1 31,544,450 B / 1212 条、part2 31,531,499 B / 1213 条、桌面版 54,212,145 B（app.asar 60,289,004 B / `da50e182…c853`）。494 出包前必检全绿；`verify_three_zips_725.py` 18/18、`smoke_two_zips_725.js` 20/20、101+48 REVERT 全精准、check:all 7/7、qa:quick 全绿；480/492 当前形态护栏同步到 725 asar 基准。`deliveries/` 恒为 3 个独立可解压 ZIP，旧 716 三件备份 `deliveries_backup/716/`。版本戳 20260915-849 / electron 26.0915.849、catalog 1096、11 组 bundle current、公告正文不动；**出包轮次不推送**，远端 ref 仍 `f93f18e3`，本轮待推随下次带齐。

- 725-package push receipt (2026-12-30, user "推送"): base `f93f18e3` (725-sync), push list PUT 5 / DELETE 0 (480/492 guard 725 baseline sync + three 725 packaging receipts), expected_base pinned, dry-run passed, 5 SHAs matched local index. Main commit `3eac4df673fb` (tree `dac9d132`, parent `f93f18e3`, 6-line message) shipped the 725 packaging bookkeeping. Channels: tree 2425 blob DIFF/MISSING/EXTRA 0, KEY_MATCH 5/5, codeload byte-identical with local publish, CONTENT_ASSERT 16/16; post-push list PUT 0 / DELETE 0 / same 2422 (before sync). Pre-push 494 prepack green, 101+48 REVERT precise, 480 6 / 492 12 REVERT precise, check:all 7/7, qa:quick green, verify_three_zips_725 18/18, smoke_two_zips_725 20/20, whole-repo guard scan RED=0; post-push check:all 7/7. Build 20260915-849 / electron 26.0915.849, catalog 1096, 11 bundles current, notice untouched; 3 delivery ZIPs unchanged, no extra packaging this round. Three memory receipts shipped by 725-package-sync.

- 726 fate-eye judge-phase hang, replacement animation timing and tentacle-trap UI (2026-12-31): ally unit (Chiyo) with sealed status triggered fate eye in judgement phase; "not activate" left the turn stuck at phase 3 because `_fateEyePhaseResume` only advances to draw phase while the outer `advanceToInput` loop had already returned, and `endPlay` rejects phase!==4. `battle-turn-input.js` now registers `_fateEyeAdvanceResume` on hang, driven by `flushPhaseResume` after dedicated closures; cleanup and store-compact transient lists updated. New `emil-fate-eye-timing.js` holds the next judgement preview in `_fateEyeNextJudge` while the fate-eye replacement animation is pending, releasing it only after `BattleEffects.whenIdle()` drains (same discipline as 718 phantom picker); logic chain untouched. Tentacle trap: `ui-hand-state.needsHandChoice` includes `emilTentacleTrap` (black cost cards greyed out), `ui-selection-tip` documents red->【束缚陷阱】, `emil-tentacle-trap.js` calls `revealPlayed` so the converted card shows in the public play area without extra pile movement. `test-726-fate-eye-all-judge-skills-no-hang-live.js` covers 18 judge skills x 2 paths + 5 status cards on ally real turn chain x 2 paths (46 cases) plus animation timing, 10/10 green, no same-kind hang; 709 14/14, 686 10/10, 710 13/13, 716 9/9, 722 10/10, catalog 1097, qa:quick green, check:all 7/7, whole-repo guard scan RED=0, zero JS errors. Build bumped to 20260915-855 / electron 26.0915.855.

- 726 push receipt and credential rotation (2026-12-31): PUT 30 / DELETE 0 / same 2394, base `1e9f637c`, main commit `d1e72fe3d39dff564b856847b0887a33cff6d214` (tree `7051e325`, 2427 blobs); three channels green (tree 2427 blobs zero diff, contents KEY_MATCH 30/30, codeload 54,222,420 B / 319 files byte-identical, CONTENT_ASSERT 16/16). Actual build stamp `20260915-855` / electron `26.0915.855` (commit message text says 854, product is 855). Expired token deleted from the single source `/data/workspace/.secrets/github_token` (`.tk` symlink) and replaced with the new one; new token verified via /user (meigang1993) and repo access, scopes include repo/workflow, rate limit 5000; old prefix zero hits across the workspace, no plaintext token written into repo or deliveries, `ghp_` plaintext 0. `.secrets/README.md` records only prefix `ghp_Dv3…` and SHA256 first 16 `2242fbfd5b205ca9`, never the plaintext. Old token already returned 401 Bad credentials; GitHub REST has no self-revoke endpoint for classic PATs (`/authorizations` 404).

- 727 trap cost-card flight, per-dungeon difficulty unlock recheck and swarm x slash fate-eye fix (2026-12-31): Emil tentacle trap cost card was silently put with skipAnim so no original-card flight; now `put(..., {showDiscard:true})` like succubus fork / assassin latex (discardBatch + b.played snapshot), ownership unchanged. Per-dungeon difficulty table/chain/migrate and four UI gates verified with 6 missions x 5 difficulties (24 unlock steps, zero cross-unlock), legacy global spill reclaimed by butlerFeats clear records; old test E1 denominator synced to dynamic mission list. Real BUG: ghoul swarm (齐攻) virtual kills in the same `beforeKillTargeted` as Chiyo slash judgement were swallowed by locked `resolveCard` with no continuation registration, and `ghoulSwarmResume` had no driver in play phase after fate-eye settle (lost segments + residue). Fixed by registering the whole mate batch as `ghoulSwarmResume` during fateEyePrompt and driving `resumeGhoulSwarm` from `flushPhaseResume` after reaction queue / closures; both replace and skip paths now land all virtual kills (39 / 15 damage), residue cleared. 726 timing side effect: deferred preview is dropped when the judgement chain already settled, no `_fateEyeNextJudge` residue. 727 live 11/11 (three chains x two paths), guard 7/7 + 11 REVERT precise, catalog 1099, check:all 7/7, qa:quick green, whole-repo guard RED=0. No push/package this round.

- 731 push receipt (2026-12-31, user "确认改动有没有丢失，没有问题推送"): pre-push four-way check — 55 working-tree changes exactly matched 55 PUT entries (45 modified + 10 new), DELETE 0, same 2379, remote 2427 blobs untruncated, HEAD `562fc3489c4c` matched the 726-sync receipt (no race), expected_base pinned and dry-run passed. Main commit `d21809b9b2773cf4024b85b5ecbf9777d54c1865` (tree `179e40791371`, parent `562fc3489c4c`, 7-line message) shipped PUT 55 / DELETE 0 covering the 727~731 accumulation: 14-red closeout, 731 suppression / virtual-dragon three-skill recheck, 728 full fate-eye matrix, 729 cross-consume ownership audit, 730 turn clear + carry once, and the 727 fixes. Channels: tree 2437 blobs DIFF/MISSING/EXTRA 0, KEY_MATCH 26/26, codeload 54,227,396 B / 319 files byte-identical with local publish, CONTENT_ASSERT 16/16 (ARCHIVE_SHA256 `0a84010d…994f`). Pre-push gates: 731 live 10/10, guard 4/4 + 13 REVERT precise, 400 inject matrix 87/87, 351 guards RED=0, catalog 1107, check:all 7/7, qa:quick green, 11 bundles current. Build 20260915-864 / electron 26.0915.864 (two stamps cross-checked), notice text and badge date untouched; no packaging this round, three delivery ZIPs unchanged. Three memory receipts shipped by 731-sync.

- 731 packaging receipt (2026-12-31, user "出包"): base `dcb94285` (731-sync, 2437 blobs), 2-ZIP discipline sixth landing. 494 prepack green (5 guards + REVERT subset precise + 6 key lives), zero stale fixtures. Full zip `ops/package/.full/731-full.zip` 63,198,958 B (`18f787f4…1f2`), per-entry git blob SHA DIFF 0 / EXTRA 0 / CRC OK, REMOTE_ONLY 8 remote originals (3 ledgers + 2 snapshots + .remote_head + 480/492 current-shape guards). part1 31,586,650 B / 1217 entries, part2 31,579,088 B / 1220 entries (three size limits pass, est diff 34 B, 5 same-side BGM copies in part2); desktop zip 54,220,508 B with single app.asar (original 60,311,249 B / `0a1c67f6…f0`, entry 26.0915.864), 322 extracted files = publish 319 + 3 entries; old 725 three ZIPs backed up to deliveries_backup/725/. 480/492 current-shape guards synced to 731 asar baseline (492 12 / 480 6 REVERT precise), discipline "731 landing record" appended. `verify_three_zips_731.py` 18/18, `smoke_two_zips_731.js` 21/21 (new S22 in-package real module check: suppression only converts 杀（普攻） to 机枪扫杀 with free intent, all six virtual-dragon skill entries present), zero in-package JS errors; post-package check:all 7/7, qa:quick green, whole-repo guards RED=0, catalog 1107, 11 bundles current. Build 20260915-864 / electron 26.0915.864, notice 1 period 4 items untouched. **Packaging round does not push**; remote ref stays `dcb94285`, this round leaves PUT 5 (480/492 baseline sync + three memory receipts) for the next push.

- 731-package push receipt (2026-12-31, user "推送"): base `dcb94285` (731-sync, 2437 blobs), PUT 5 / DELETE 0 / same 2429 (480/492 guard 731-baseline sync + three packaging receipts), expected_base pinned, dry-run passed, 5 PUTs exactly matched the 5 working-tree changes. Main commit `90107bf2d384c86ea4bf65d26c76cbb5458956e3` (tree `238477db4c`, parent `dcb94285`, 7-line message): tree 2437 blobs DIFF/MISSING/EXTRA 0, KEY_MATCH 5/5; post-push list zero, working tree clean. Build 20260915-864, catalog 1107, 11 bundles current, notice untouched, three delivery ZIPs unchanged. Three memory receipts shipped by 731-package-sync.

- 732 recheck (2026-12-31, user "检查修复是否通用敌我双方，检查鬼斩有没有同类BUG"): the five 732 chain-popup fixes (settle event-identity snapshot, adoptJudgementEvent Set compatibility + settled cleanup, timing hold bound to prompt identity, draw-phase pause advance resume, flushPhaseResume adv retention) carry no side branch and work for both ally and enemy. Dedicated live 10/10 on 10 isolated pages (shadow dance + 3 status cards black-continue / red-stop paths, ghost slash black-stop / red-continue / no-activate × ally/enemy): each popup shows the current deck top, replacement animation defers next preview, popup disappears after the skill-specific stopping card / no-activate with no further pick, turn really advances, paired ally/enemy traces identical, zero JS errors. Ghost slash has no同类 regression; last round's 4 red assertions were fixture setup flaws (enemy-side target lost after clearing ref, ghost deck tail suit mismatched to paths) and are fixed. New guard 6/6 + 16 precise REVERT, check:all 7/7, qa:quick green, all guards RED=0, stamp 20260915-867, notice untouched. No push, no package this round.

- 732 rule-correction note (2026-12-31, user "黑色牌是继续，红色才是失败，是阻止影舞步继续判定获得黑色牌，鬼斩才是黑色牌失败"): shadow dance continues on black (gaining that black judgement card) and stops on red; ghost slash continues on red and fails/stops on black. The original report's "replacing with black stops" was a mix-up; the real stopping path for shadow dance is replacing with red (blocking further black-card gains) or declining to activate, and the popup correctly disappears with no further replacement. The product fix was right; only the fixture wording was off. Added `影舞步-改判红停止+3状态牌` × ally/enemy cases and S10 correction assertions (red replacement stops immediately, no black-card gain log, exactly one shadow-dance popup, popup gone, turn advances); S6 now checks each skill's own stopping suit; ghost slash paths unchanged. S5 sampling hardened for just-finished replacement animation, null/"不发动" unified. Live 10/10, guard 6/6 + 16 precise REVERT, check:all 7/7, qa:quick green, all guards RED=0, notice untouched. No push, no package this round.

- 733 frame-by-frame gate recheck (2026-12-31, user "每张判定都会等换牌动画播完，才弹出下一张；每张弹窗显示的都是当时该显示的那张牌，不再显示首次判定牌。检查这个有没有修好"): confirmed fixed. Chain: previewCard defers + holds the next preview while pendingReplace is true; deferRender loops render()/BattleEffects.whenIdle() until the replacement animation queue drains; show adopts with prompt-identity binding and cross-chain discard; adoptJudgementEvent takes over via event-identity snapshot and clears the settled old preview, with no cached first judgement card. Added 15ms frame sampling + S11 to the 732 live on 4 cases (shadow dance + 3 status cards, ghost slash red-continue × ally/enemy): during every frame of the replacement animation the popup shows only the current replacement card and the next preview stays held in `_fateEyeNextJudge`; the first next popup after the queue drains has repl=0/anim=0, shows the current deck top and never the first judgement card, with held cleared; every popup matches its own deck top. Live 11/11, guard 6/6 + 17 precise REVERT, check:all 7/7, qa:quick green, all guards RED=0, zero JS errors. Product source and bundles untouched; only the 732 live sampling/assertions and guard hardened, temp diagnostics removed. No push, no package this round.

- 733 main push (2026-12-31, user "推送"): base `32a0655a` (731-package-sync, 2437 blobs), list PUT 18 / DELETE 0 / 2418 identical; independent four-way check gave DIFF 16 + 2 new files = PUT 18, all 18 SHAs match git hash-object, all 18 touched files covered, 7 key anchors present, zero local-only leakage, expected_base locked + dry-run passed. Main commit `6136904b9568250f037e4e21f60922e611c2cdb1` (tree `7eb760b5`, parent `32a0655a`, 9-line message) pushed the five 732 chain-popup fixes + bundles, 732 rule-correction (shadow dance black-continue/red-stop, ghost slash red-continue/black-stop), 733 frame-gate recheck, catalog and three memory receipts. Channel 1 whole tree 2439 blobs DIFF/MISSING/EXTRA 0, channel 2 KEY_MATCH 18/18. Pre-push live 11/11, guard 6/6 + 17 precise REVERT, check:all 7/7, qa:quick green, all 352 guards RED=0, 726/728 regressions green. Stamp 20260915-867 / electron 26.0915.867, notice untouched; no package this round, 3 ZIPs unchanged.

- 733 package drop (2026-12-31, user "出包"; 2-ZIP form 7th landing): base `3825ef0e` (733-sync, 2439 blobs), full zip 63,220,655 B (d58ff289…0b0) with per-entry git blob SHA DIFF 0 / EXTRA 0 and 8 remote-original values; part1 31,598,503 B / 1219 entries, part2 31,588,958 B / 1220 entries, desktop 54,222,479 B with single app.asar (raw 60,316,038 B / 269f1a04…60e, entry version 26.0915.864→26.0915.867), asar unpacks 322 files; old 731 three ZIPs backed up to deliveries_backup/731/. 480/492 guards synced to 733 asar baseline (12+6 precise REVERT); verify_three_zips_733 18/18, smoke_two_zips_733 22/22 (S23 in-package real modules for replacement-animation gating / hold bound to prompt identity with cross-chain discard / event-identity snapshot takeover and no second flip), zero in-package JS errors. 494 prepack checks, check:all 7/7, qa:quick, all guards RED=0, 11 bundles current all green. Stamp 20260915-867, notice untouched; package round does not push, remote ref stays `3825ef0e`, 5 items pending (two guard baseline syncs + three memory receipts).

- 734 hilde shadow dance x judgement status cards x conqueror resistance (2026-12-31): real hilde elite (ruins_hilde, shadow dance black-continue/red-stop, BattleSetup appends 霸王色抗性). Prepare order: step0 resolveResistance → step2 shadowDance → judgement phase status cards. 14 independent pages (5 status types x resistance on/off x fate-eye replace/pass + single-status 5 x 2 paths) verify per-card popup, popup card = deck top, resistance log & status conservation, turn advance with no lock/transient/resume residue, zero JS errors. Phantom Hand "所得【杀】牌不消耗淫气" added to 5 player-visible texts (draw-phase ask / target-select tip / activate / unified activate / gained-card battle log); skill text and notice untouched. Guard 4/4 + 19 precise REVERT, catalog 2 entries and timeout 1200.

- 735 support handoff idle race (2026-12-31, user "使用卡牌支援时偶尔界面卡顿无响应"): same class as 728 — during `supportHandoff` hang, `BattleEffects.whenIdle()` never resolves, while the hand-card pick and "不交" button still used `runWhenIdle` default wait, silently swallowing clicks. Fix: `queuePromptCard` / `queuePrompt` pass through `idleOptions`, both support entries pass `skipBattleEffectsIdle: true`; 728 target-click fix and other hang-state semantics untouched. Live 5/5 (7 independent pages: 3 entries x fixed/control + no-race baseline, real DOM + stubbed race), guard 3/3 + 13 precise REVERT, catalog 2 entries. Stamp 20260915-870 / electron 26.0915.870; no push, no package.

- 736 hilde applied statuses x fate-eye both paths + support race recheck (2026-12-31): status cards now enter via real `BattleStatusCards.apply` chain, 3 attempts per each judgement type; `canReceive` rejects same-type duplicates, sync normalizes to exactly one per type, all 5 in hand. 14 independent pages (5-type full stack x resistance on/off x replace/pass + single-type 5 x 2 paths) verify per-card popup, resistance, turn advance, zero JS errors. 735 support fix rechecked with 12 real DOM rounds (race/no-race alternating x 3 entries), all responsive; 735 live 5/5 and 673 live 6/6 re-run green. Guard 3/3 + 13 precise REVERT, catalog 2 entries. Product source untouched, stamp 20260915-870; no push, no package.

- 737 hang-card idle race audit (2026-12-31, user "检查其他类似卡牌有没有同类BUG"): 728 covered only hang-state target clicks and 735 only support pick / "不交"; the other 7 hang-state queue entries still awaited `BattleEffects.whenIdle()` by default and had the same occasional freeze. General fix: `queuePromptCard` / `queuePrompt` default `skipBattleEffectsIdle: true` with `idleOptions` override, cadicis-responsibility hand pick merged into `queuePromptCard`; running mutex / generation / isCurrent guards and prior 728/735 fixes untouched. Live 6/6 (8 hang states x fixed / control+race / control+no-race = 24 real DOM rounds, runtime skip-arg recording), guard 3/3 + 17 precise REVERT, catalog 2 entries. Stamp 20260915-871 / electron 26.0915.871; no push, no package.

- 738 hang idle residual (2026-01-01, user "你看看有没有漏"): full reverse audit after 737 found two residual layers. L1: `queueWallPrompt` (blood wall) was the only hang-state queue entry without skip. L2: `await BattleEffects.whenIdle?.()` inside settle tasks and the `battle.js:waitEffects` resume chains could freeze `BattleActionGuard.running` when the anim queue is stuck with no drain. Fix: `BattleActionGuard.whenIdleSafe()` (skip only when animQueue non-empty and !animating && !draining; normal animations still awaited) replacing 5 waits across 4 sources + waitEffects, plus wall skip; 737/728 fixes and guards untouched. Live 6/6 (3 groups x 8 hang states = 24 real DOM rounds, true race construction + guardProbe), guard 3/3 + 16 precise REVERT, catalog 2 entries. Stamp 20260915-872 / electron 26.0915.872; no push, no package.

- 738 push landed (2026-01-01): main `4cef1f65` (PUT 38 / DELETE 0, tree `0c7bee30`, parent `3825ef0e`, 10-line message) covering the 733 package round receipts plus 734~738 cumulative work: phantom-hand text, 735 support race, 736 Hilde applied-status full audit, 737 hang-card race survey, 738 wall queue + `whenIdleSafe` residual fix, 737/673 fixture timing sync. Three channels green: whole tree 2449 blobs DIFF/MISSING/EXTRA 0, contents KEY_MATCH 38/38, codeload 54,228,744 B / 319 files byte-identical, CONTENT_ASSERT 16/16, stamp 20260915-872 / electron 26.0915.872, 11 bundles present, announcement untouched. Pre-push four-way check: remote 2439 blobs / local 2446 comparable, DIFF 28 + new 10 = PUT 38, DELETE 0, all 38 SHAs match git hash-object, 6 local commits touch exactly those 38 files, 6 key anchors present. `check:all` 7/7, 357 check-* guards RED=0, 3 delivered ZIPs unchanged; no package this round.

- 739 status-stack universality (2026-01-01, user "希尔德被放入状态牌全量验收，是不是通用所有角色和怪物"): the 736 audit matrix covered only one combo (enemy Hilde elite + ally Emil), so it was not itself universal; the product chain is. `judgement` iterates `visible(unit).filter(isStatus)` with no side/ref/type branch, `EmilFateEye.offer` only needs a living ally Emil with Fate Eye and visible hand, and `resolveResistance` is elite/boss-only with a 2-card cost (design). New live test rebuilds each unit via real `BattleSetup.create`: 6 dungeons, normal/elite/boss, ally/enemy sides, 4 playable characters x 5 status types applied through `BattleStatusCards.apply` x replace/pass = 28 cases; guard 3/3 + 13 precise REVERT, catalog 2 entries. Product source untouched, stamp 20260915-872; no push, no package.
- 739 result: 28-case live 7/7, guard 3/3 + 13 precise REVERT, 358 check-* guards RED=0. First-run 5 reds were all fixture issues (cache reuse without roundIndex reset / missing boss sample / Hilde skill-popup assertion / over-wide detail regex); product source untouched.

- 740 seal / fate-eye / convert-cost / drag guard (2026-01-01): ① Seal skips only the draw phase, but `ChelseaDrawPhase.queue` ignored `skipDrawPhase` and still hung the phantom-hand prompt at phase 3 (user "Chelsea cannot act under seal"); queue + settle now honor skipDrawPhase, so the turn goes straight to play phase. ② `EmilCore.visible` and `fateEyePickable` exclude status cards, plus explicit UI grey-out: Fate Eye can no longer spend a status card as a replacement. ③ `canSelectHandCost` rejects status cards before all suit/type branches (all conversion skills/relics grey them out); the `elranaHeal` branch in `selectCard` was the only bypass and now uses the same check. ④ `bindCardDrag` early-returns whenever `selectedSkillCard` exists, so dragging a card after clicking an active skill/relic no longer silently cancels it. Live 9/9, guard 3/3 + 19 precise REVERT, catalog 2 entries. Stamp 20260915-874 / electron 26.0915.874; no push, no package.
- 740 wrap-up: live 9/9, guard 3/3 + 19 precise REVERT, 10 key live regressions green, 359 check-* guards RED=0; 4 legacy guards (385/safe-split/703/jamin) synced to the 740 truth source, product source untouched.

- 740 push landed (2027-01-01): main `b6a5cc29a35c20ea499dc87d2e4189d8fa11f781` (PUT 27 / DELETE 0, tree `c06981a1`, parent `b157a152`, 11-line message) shipped 739 status-stack universality and the 740 four fixes. Whole-tree 2453 blobs DIFF/MISSING/EXTRA 0, KEY_MATCH 27/27, codeload 54,230,216 B / 319 files byte-identical to local publish, CONTENT_ASSERT 16/16, ARCHIVE_SHA256 `968b27e3…a51b`. Stamp 20260915-874 / electron 26.0915.874, 11 bundles current, notice untouched. Pre-push four-way check: DIFF 23 + NEW 4 = PUT 27, all 27 SHAs match `git hash-object`, both local commits' 27 files all in PUT, 7 anchors present, expected_base locked + dry-run passed. Live 9/9, guard 3/3 + 19 precise REVERT, reverse probe 4/4, 359 check-* guards RED=0. No packaging in push round; delivered 3 ZIPs unchanged.

- 741 narrowing (packaging stopped): user reported "card disabled" bug; audit of all 72 codex cards found 740's status-card cost veto was too broad (greyed out valid status cards in discard/transfer/consumed-pile pickers). Narrowed to CONVERSION_COST_FLAGS (6 conversion skills/relics); 740 S3 split into 6 + 6 + 3 assertions, 19 REVERT precise, 741 live 8/8.
- 742 effect-vs-description mismatch: 【渴血杀戮】 virtual 【双重打杀】 dealt only 1 hit though the card text promises 2; the repeat count (gatlingRepeats/fixedRepeats) was initialized only inside spendIntent which virtual slashes skip. Extracted initRepeats(card) and applied to virtual slashes (no intent cost, no combo change), same per-hit continuation as 疯狂刺刀 / entity 双重打杀. Live 6/6: real DOM chain now 2 hits, control reproduces 1 hit, 28 slash names entity/virtual hit counts match (魔之连杀 follows its hand-count description), 疯狂刺刀 3 extra hits intact, 741 narrowing regression green, zero JS errors. Stamp 877; packaging stays stopped.

- 743 full audit (user request): check all virtual-card skills/relics effects vs original cards, and whether temporary-card skills/relics have the same 742 problem. Registered 33 generators from source (18 virtual incl. 渴血杀戮/血色刺伞/妖刀村雨/控神魔眼/幻影剑舞 etc.; 15 temporary incl. 解答迷惑/拷贝魔眼/杀欲窥视/龙眼双刃斧/影舞步/红缨连鬼斩/外神之眼/百眼魅魔/螺旋桨/偷袭/混乱/群尸齐攻 etc.), built cards with real CardUtils.fromEntity/copyPlayable/clean, played via BattleSystem.useCard/useVirtualKill, compared fields, hit segments, hp loss, statuses and full battle-log signatures against entity-card baseline; plus 28 virtual slashes + 22 temporary tactics matrix and a fixedRepeats-reverted control. No new inconsistency: 742 initRepeats covers both categories (temporary cards either go through spendIntent or carry virtual); 魔之连杀/拼杀 hand-count wording is by design, not lost segments. Live 7/7, existing virtual-slash regressions green; packaging stays stopped, stamp 877.

- 743 push landed (2027-01-01): main commit `c9a3d3fe1a38ab03039c3096eaa99c0aa37f5447` (PUT 21 / DELETE 0, tree `26f7bd9a`, parent `b4adad04`, 8-line message) carrying 741 narrowing, 742 initRepeats fix, 743 full virtual/temporary card audit, catalog and three memory receipts. Whole-tree 2459 blobs DIFF/MISSING/EXTRA 0, KEY_MATCH 21/21; codeload 54,230,616 B / 319 files byte-identical to local publish, CONTENT_ASSERT 16/16, ARCHIVE_SHA256 `9dd6d04d…7814`. Pre-push four-way check: remote HEAD == .remote_head, 21 touched files == PUT 21, SHA self-consistent, 7 anchors present, expected_base + dry-run OK. Stamp 20260915-877 / electron 26.0915.877, announcement untouched; packaging stays stopped, 3 delivery ZIPs unchanged.

- 743 ledger (2027-01-01): user "推送" → base `b4adad04`, main `c9a3d3f` (PUT 21 / DELETE 0) + 743-sync `731b9932` (PUT 3 / DELETE 0) landed 741/742/743 fixes, matrices, catalog and receipts; .remote_head set to `731b993292ceccd63372ba4d1c4a7ec4d76fcaac`. Whole-tree DIFF/MISSING/EXTRA 0, KEY_MATCH 21/21 and 3/3, codeload 54,230,616 B / 319 files byte-identical, CONTENT_ASSERT 16/16. Local ledger commit (.remote_head + three receipts) is not pushed separately per incremental discipline; packaging stays stopped.

- 743 packaging landed (2027-01-01, user "推送后出包最新的"; 2-ZIP form, 8th landing): base `731b9932` (743-sync, 2459 blobs, parent 743 main `c9a3d3fe`), post-push list PUT 3 / DELETE 0 (local receipts only), remote comparable 2456 identical; 494 pre-pack 5 guards + 6 live suites green. Full zip `ops/package/.full/743-full.zip` 63,334,290 B (`05933cf8…f2f`) with per-entry git blob SHA vs remote DIFF/EXTRA/CRC 0 and REMOTE_ONLY 8 remote values; part1 31,652,680 B / 1228 entries, part2 31,648,270 B / 1231 entries (three size limits pass, natural balance, 5 same-side BGM in part2); asar original 60,322,951 B (`93f53d26…f3c`, entry 26.0915.877) kept only in `deliveries_backup/743-split/`, desktop ZIP 54,225,036 B with single app.asar byte-identical; old 733 three ZIPs backed up to `deliveries_backup/733/`. 480/492 guards synced to 743 measurements (492 12 + 480 6 REVERT precise); new 743-only make/verify/smoke scripts, old scripts untouched. verify_three_zips_743 18/18, smoke_two_zips_743 23/23 (new S24 in-package virtual 双重打杀 template fixedRepeats=2 + 742 initRepeats anchor), verify_asar 8/8; post-pack 741/742/743 guards 3/3 + REVERT 16/16/18, 494 five guards, check:all 7/7, qa:quick 14/14, 11 bundles current. Stamp 20260915-877 / electron 26.0915.877, announcement untouched; packaging round does not push, remote ref stays `731b9932`; pending next push: 480/492 guard baseline sync + three memory receipts.

## 749 random-target kill, single/group skill avoidance and Apollo description cleanup (canonical)

- 749 canon: 【魔之连杀】 is a **random-target kill** (`randomTarget: true`), a third target domain beside single and group. `CardUtils.isRandomTargetCard` is the single source of truth; `isGroupTargetCard` / `isSingleTargetCard` both exclude it, `targetScope` returns `"random"`, and `isKillCard` is unchanged (it is still a 【杀】). Both the entity card (`data-ruins-content.js`) and the virtual chain payload (`ruins-card-skills.js chainCard()`) carry the flag.
- Three inline "anything not group is single" predicates were aligned: `battle-thunder-hammer-response.js` (霹雳之锤), `enemy-kill-hooks.js` monaSlash (圣剑无双), `cadicis-skill-utils.js` isSingleKill. Group/response predicates that only read `sweep/allTargets/aoeLineShown` naturally reject the random card.
- Live evidence: 魔刀阿波罗 / 虚弱斩杀 / 迅捷螳螂刀 / 格林机枪 / 霹雳之锤 / 魔天剑制 (group-kill only) / 拉米亚暴虐 (single-kill only) all stay silent for 【魔之连杀】, while 杀（普攻） and 机枪扫杀 still fire their own skills as controls. Skills that do not require single/group scope are unaffected: 战斗之勇 queues exactly one event, and main + 3 chain segments all land; the 748 hit-skill chain and 747 attack-count regressions stay green.
- 749 canon: the parenthetical description of 【魔刀阿波罗】 was removed from `data-characters-extra.js` and `docs/03`; the X definition remains as a bracket-free clause. The 火龙火箭筒 description and the 魔刀阿波罗 battle-log "（存储牌）" wording belong to the character-card storage mechanism and are unchanged.
- Doc sync: `docs/04-卡牌.txt` entry 37 and `docs/12-新副本素材-废墟沙城.txt` gained `randomTarget`; `docs/废墟沙城怪物设计最新版本.txt` states "(随机杀：既非单体杀也非全体杀)". Effect wording is unchanged. Historical guards 747 / 748 were synced to the new payload and document shape.

- 749 addendum (parenthetical-description audit): "X 怎么算" definitions stay. Full scan of all `text/effect/evaluation` fields in `src/original/*.js` found 142 Chinese-bracket clauses: 37 X-definitions, 43 skill-specific rule clauses (逐段结算 / 四舍五入 / 不触发范围 etc.), 62 term or card-name labels; all retained. Only one genuinely same-kind error existed — 【火龙火箭筒】 copied the global character-card storage mechanic explanation `（存储牌：移出游戏、不计手牌上限、不能使用/打出/弃置）` into a single relic description. Removed from `data-tenri-jamin-content.js`, `docs/05` and `docs/12`; the mechanic definition itself remains in this canon and `battle-character-card-storage.js`. `check-tenri-jamin-strict.js` E1/M2 anchors synced with a new negative assertion; 749 guard A3 and live E2 lock "generic mechanic bracket = 0, X definitions intact (≥100 real GameData* fields)".

- 751 notice update (canonical, 2027-01-02): the 12-27 old section's four character descriptions were corrected to match the skill truth sources — 迅猛龙姬 back to "每轮回合开始时", 怪盗神影手 back to "各获得其一张手牌", 命运邪眼 stripped of the generic mechanic bracket and implementation wording, 四次元背包 punctuation aligned; X-definition and skill-specific brackets retained per the 750 audit. A new first section `2027年1月2日 · 今日更新` carries one item, the 诺诺卡 adjustment (模仿之音 entity-card draw / source replacement, 新月之歌 free-intent slashes), with no test or QA notes; the 12-27 section remains as the second, archive/rules stay empty. `update-notice.js latest` is `2027-01-02 / 2027年1月2日 / 2027.01.02`, so the footer time and hall button badge stay on the single date source. Historical guards (346/654/400/475) and live suites (654/628/631) were synced to the two-section form; no product regression.

- 752 notice cleanup (canonical, 2027-01-02): the 2027-01-02 notice item now also carries 偶像之吻 (744: discard any non-status card, no longer ♥-only), alongside 模仿之音 and 新月之歌. Per user instruction, all notice-shaped assertions across guards, live suites and inject tables were removed because they go stale on every date/section change: locked dates, badge, section/item counts, 149/150/13/19 line counts, first-section text, embedded four-new-character text, archive/rules shape, and their REVERT inject groups / EXPECT entries. check-346-notice.js now only checks publish-manifest order of the four notice files; notice-snapshot.js drops its four notice snapshot fields. Notice form is owned by the notice data files alone; historical guards keep assembly/dependency/business assertions. No constant-truthiness fragments remain.

- 752 push landed (canonical, 2027-01-02): main `e557660be61cf5fa508d845afa181844f3a451d6` (PUT 334 / DELETE 0), whole-tree 2471 blobs zero diff, KEY_MATCH 13/13, codeload 54,237,724 B / 319 files byte-identical to local publish, CONTENT_ASSERT 14/14 after removing two stale notice-shape assertions from the local codeload verifier. Build 20260915-899 / electron 26.0915.899; 2027-01-02 notice carries 偶像之吻 alongside 模仿之音 and 新月之歌. No package release this round.

- 752 package landed (canonical, 2027-01-02): base `04994205` (752-sync, 2471 blobs); full zip 63,389,710 B (`d00570c7…7c9cb7`), two parts 31,682,341 / 31,673,851 B (1234 / 1237 entries), desktop `魅魔杀-桌面版-20270102-752.zip` 54,231,803 B with single app.asar 60,340,579 B (`abac86c7…81a`, entry 26.0915.899). verify_three_zips_752 18/18, smoke_two_zips_752 24/24 with new S25 covering 744~752 bundle anchors; 494 prepack gates and 480/492 REVERT matrices all green. Per user 752 discipline, notice-shape assertions removed from package verifiers; S5 role synced to 手牌压制与杀牌追击, 581 live fixture hp synced to preshi maxHp 110 (743-baseline byte-identical, not a regression). No push this round; ref stays `04994205`.

- 752-package push landed (canonical, 2027-01-02): main `7078c1fc23c26fb77a1b27e2089b517d2497aed0` (PUT 6 / DELETE 0), whole-tree 2471 blobs zero diff, KEY_MATCH 6/6, codeload 54,237,864 B / 319 files byte-identical to local publish, CONTENT_ASSERT 14/14, ARCHIVE_SHA256 57596860b85d7413b16544e890c6da3fb3186eec91f13ee77156409649a22e71. Build 20260915-899 / electron 26.0915.899; notice text and button date untouched; three delivered ZIPs unchanged.
