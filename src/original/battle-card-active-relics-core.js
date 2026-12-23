window.BattleCardActiveRelicsCore = (deps, ctx) => {
  const log = (state, text) => window.BattleLog.add(state, text);
  const isRepeat = card => !!card?._repeat;
  const alreadyUsed = (actor, flag, card) => actor[flag] && !isRepeat(card);
  const markUsed = (actor, flag, card) => {
    if (!isRepeat(card)) actor[flag] = true;
  };
  const { teamOf, validRelicActor, livingOpponent } = window.BattleCommonHelpers;
  const run = (first, second) => {
    const done = first();
    if (typeof second === "function" && done !== false) second();
    return true;
  };
  return {
    log, isRepeat, alreadyUsed, markUsed,
    teamOf, validRelicActor, livingOpponent, run,
  };
};
