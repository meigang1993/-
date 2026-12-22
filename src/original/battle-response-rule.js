// 627 手动响应牌：响应判据单一真相源。
// 625 的 speedNoResponse 收窄只落在 BattleDamage.responseRule（结算侧），
// battle-response-ui 自己另写一套 { blackDodgeOnly, singleKill } 算手动面板
// 候选，风杀（速度大于目标）手动模式下仍把【弹反】列进面板、弹猜拳框，
// 而 resolveManualDodge 的 cards.pick 按结算侧判据只认【闪】——玩家点弹反
// 却错位打出【闪】或卡在猜拳面板。UI 与结算、cards.pick/count 现共用本模块。
window.BattleResponseRule = card =>
  card?.speedNoResponse ? { singleKill: false }
  : card?.evaRampage ? { slashAndDodge: true }
  : card?.responseKind === "slash" ? "slash"
  : {
    blackDodgeOnly: card?.blackDodgeOnly,
    singleKill:
      !(card?.sweep || card?.targetless || card?.allTargets || card?.aoeLineShown),
  };
