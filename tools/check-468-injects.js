// 468 文武决斗描述标签修正：REVERT 注入表（每组精确打红对应断言）。
const P = {
  DATA: "src/original/data-ivandi.js",
  NOTICE: "src/original/update-notice-recent.js",
  G399: "tools/check-399-skill-description-style.js",
  G458: "tools/check-458-ivandi.js",
  LIVE458: "tools/test-458-ivandi-live.js",
  QA: "tools/qa-test-catalog.js",
  AGENTS: ".ohmyagent/AGENTS.md",
  DIARY: "docs/开发日记.md",
  GS: "docs/original/game-settings.md",
};
const INJECT = {
  restorePrefix: { [P.DATA]: [[
    'text: "出牌阶段限一次，若你手牌数是全场最多',
    'text: "非锁定技，出牌阶段限一次，若你手牌数是全场最多']] },
  restoreNoticeLabel: { [P.NOTICE]: [[
    '⚔️【文武决斗】', '⚔️【文武决斗】非锁定技，']] },
  no468Notice: { [P.NOTICE]: [[
    '【468 文武决斗描述标签修正】', '【467 出包分卷长期口径】']] },
  no399Count: { [P.G399]: [[
    'dataFiles.length === 37 && skills.length === 195',
    'dataFiles.length === 32 && skills.length === 185']] },
  no458Guard: { [P.G458]: [[
    `&& has(D, 'text: "出牌阶段限一次，若你手牌数是全场最多，你可以视为对一名敌方角色使用一张虚拟牌。')`,
    `&& has(D, 'text: "非锁定技，出牌阶段限一次，若你手牌数是全场最多，你可以视为对一名敌方角色使用一张虚拟牌。')`]] },
  no458Live: { [P.LIVE458]: [[
    'const WANT_TEXT = "出牌阶段限一次，若你手牌数是全场最多',
    'const WANT_TEXT = "非锁定技，出牌阶段限一次，若你手牌数是全场最多']] },
  noQa: { [P.QA]: [['"check-468-duel-label.js"', '"check-466-blood-wall-prompt.js"']] },
  noDocs: {
    [P.AGENTS]: [['468 文武决斗描述标签（', '467 出包分卷长期纪律（']],
    [P.DIARY]: [['【468 文武决斗描述标签修正】', '【467 出包分卷长期口径】']],
    [P.GS]: [['468 duel label fix (canonical)', '467 split-volume delivery (canonical)']],
  },
};
const EXPECTED = {
  restorePrefix: ["A1", "A8"],
  restoreNoticeLabel: ["A3"],
  no468Notice: ["A3"],
  no399Count: ["A2"],
  no458Guard: ["A4"],
  no458Live: ["A4"],
  noQa: ["A6"],
  noDocs: ["A6"],
};
module.exports = { INJECT, EXPECTED };
