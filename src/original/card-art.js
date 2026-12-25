window.CardArt = (() => {
  const art = Object.freeze({
    "杀": "./assets/generated/cards/card-art-basic-slash.9b6ab50a.webp",
    "杀（普攻）": "./assets/generated/cards/card-art-basic-slash.9b6ab50a.webp",
    "魔杀": "./assets/generated/cards/card-art-magic-slash.2d2353e6.webp",
    "毒杀": "./assets/generated/cards/card-art-poison-slash.cd28909a.webp",
    "雷杀": "./assets/generated/cards/card-art-thunder-slash.9263b699.webp",
    "火杀": "./assets/generated/cards/card-art-fire-slash.ef14e210.webp",
    "圣杀": "./assets/generated/cards/card-art-holy-slash.be1aee92.webp",
    "机枪扫杀": "./assets/generated/cards/card-art-gatling-slash.295b69b7.webp",
    "咬杀": "./assets/generated/cards/card-art-bite-slash.dfedb10d.webp",
    "双重打杀": "./assets/generated/cards/card-art-double-slash.d35ca482.webp",
    "暴走杀": "./assets/generated/cards/card-art-berserk-slash.583b7fb8.webp",
    "仇杀": "./assets/generated/cards/card-art-revenge-slash.1d4ac914.webp",
    "撞杀": "./assets/generated/cards/card-art-armored-ram.861c5fef.webp",
    "追杀": "./assets/generated/cards/card-art-pursue-slash.755fc82a.webp",
    "刺杀": "./assets/generated/cards/card-art-assassinate.301115bf.webp",
    "勒杀": "./assets/generated/cards/card-art-strangle-slash.8eceb00c.webp",
    "怒杀": "./assets/generated/cards/card-art-rage-slash.197f7838.webp",
    "狼牙杀": "./assets/generated/cards/card-art-wolf-fang-slash.26e93535.webp",
    "闪": "./assets/generated/cards/card-art-dodge.d22afef8.webp",
    "看破": "./assets/generated/cards/card-art-see-through.4a555450.webp",
    "后空翻": "./assets/generated/cards/card-art-backflip.3d28ebcf.webp",
    "弹反": "./assets/generated/cards/card-art-deflect.0f1ce181.webp",
    "无谋冲拳": "./assets/generated/cards/card-art-reckless-punch.04233f97.webp",
    "佯攻": "./assets/generated/cards/card-art-feint.75a2b623.webp",
    "蓄力": "./assets/generated/cards/card-art-charge.bfb8fcb9.webp",
    "与我一战": "./assets/generated/cards/card-art-duel.1138c5e7.webp",
    "伤口处理": "./assets/generated/cards/card-art-wound-treatment.8b07ca7b.webp",
    "魔力提炼": "./assets/generated/cards/card-art-magic-refining.d40d78c6.webp",
    "拆解": "./assets/generated/cards/card-art-dismantle.2996df87.webp",
    "束缚陷阱": "./assets/generated/cards/card-art-binding-trap.338b9450.webp",
    "封印术": "./assets/generated/cards/card-art-seal-spell.124beeb0.webp",
    "借刀杀人": "./assets/generated/cards/card-art-borrowed-blade.de60cf28.webp",
    "魔王军入侵": "./assets/generated/cards/card-art-demon-invasion.82db049e.webp",
    "组合进攻": "./assets/generated/cards/card-art-combo-attack.ab59d9c0.webp",
    "灵魂锁链": "./assets/generated/cards/card-art-soul-chain.80890b9b.webp",
    "魔弹特攻": "./assets/generated/cards/card-art-magic-bullet.39bbad19.webp",
    "魔法对决": "./assets/generated/cards/card-art-magic-duel.521c2b95.webp",
    "战争号角": "./assets/generated/cards/card-art-war-horn.4727c9d2.webp",
    "放血": "./assets/generated/cards/card-art-bloodletting.f0182817.webp",
    "武装": "./assets/generated/cards/card-art-arm-self.887b5a75.webp",
    "偷窃": "./assets/generated/cards/card-art-steal.639a0455.webp",
    "愈魔瓶": "./assets/generated/cards/card-art-healing-mana-bottle.218ba846.webp",
    "物资补给": "./assets/generated/cards/card-art-supply-drop.4b31a930.webp",
    "生命之泉": "./assets/generated/cards/card-art-fountain-of-life.7458b046.webp",
    "眩晕": "./assets/generated/cards/card-art-stun-status-new.62b67f60.webp",
    "封魔": "./assets/generated/cards/card-art-magic-seal-status.d02d4678.webp",
    "粘液": "./assets/generated/cards/card-art-slime-status.7f86dfcc.webp",
    "混乱": "./assets/generated/cards/card-art-confusion-status.91da7313.webp",
    "冰冻": "./assets/generated/cards/card-art-freeze-status.89522a97.webp",
    "地雷": "./assets/generated/cards/card-art-mine-status.57ad08f3.webp",
    "拼杀": "./assets/generated/cards/card-art-clash.6898834c.webp",
    "魔之连杀": "./assets/generated/cards/card-art-magic-multi-kill.fc4aef40.webp",
    "魅惑术": "./assets/generated/cards/card-art-charm.b510209d.webp",
    "魅杀": "./assets/generated/cards/card-art-succubus-slash.3516d2f9.webp",
    "偷袭": "./assets/generated/cards/card-art-ambush.ae1a83e8.webp",
    "冰冻术": "./assets/generated/cards/card-art-freeze-spell.3821d462.webp",
    "流星杀": "./assets/generated/cards/card-art-meteor-slash.1581f246.webp",
    "吸魔杀": "./assets/generated/cards/card-art-mana-steal.8cec64c9.webp",
    "物资私分": "./assets/generated/cards/card-art-supply-sharing.b5524d4c.webp",
    "枪林弹雨": "./assets/generated/cards/card-art-bullet-storm.1f9c87b3.webp",
    // 309：两张掉落战术牌专属卡图（暗黑厚涂、384×384、与既有 59 张同画风）。
    "嘲讽": "./assets/generated/cards/card-art-taunt.644e8837.webp",
    "支援": "./assets/generated/cards/card-art-support.5c145717.webp",
    // 312：帕琦琦掉落 2 张牌专属卡图（暗黑厚涂、384×384、去水印后按内容 SHA256 命名）。
    "淫杀": "./assets/generated/cards/card-art-pleasure-kill.2c5d20bb.webp",
    "零头小利": "./assets/generated/cards/card-art-small-profit.e6a5cbda.webp",
    // 337：夏娃重刃掉落 2 张牌专属卡图（暗黑厚涂、384×384、去水印后按内容 SHA256 命名）。
    "拳斗杀": "./assets/generated/cards/card-art-fist-kill.bcb753f8.webp",
    "大乱杀": "./assets/generated/cards/card-art-rampage-kill.c3356f77.webp",
    // 347：被合体的食尸鬼少女们掉落 2 张牌专属卡图（暗黑厚涂、384×384、去水印后按内容 SHA256 命名）。
    "投掷粪球": "./assets/generated/cards/card-art-poop-ball.15aa6f96.webp",
    "媚药": "./assets/generated/cards/card-art-aphrodisiac.a8cf0c91.webp",
    // 347 收尾：【大便】状态牌与其它 6 张状态牌同规格，补专属卡图（CSS 褐色边框 / 「便」图标保留）。
    "大便": "./assets/generated/cards/card-art-poop-status.f4dc0676.webp",
    // 592：魔王城 4 张掉落牌专属卡图（暗黑厚涂、384×384、去水印后按内容 SHA256 命名）。
    // 571 精英掉落【淫斗】【淫肉派对】与 591 领主掉落【速杀】【整理箱】此前只走类型兜底图。
    "淫斗": "./assets/generated/cards/card-art-pleasure-duel.b282fece.webp",
    "淫肉派对": "./assets/generated/cards/card-art-pleasure-party.afc971ac.webp",
    "速杀": "./assets/generated/cards/card-art-speed-kill.8a405472.webp",
    "整理箱": "./assets/generated/cards/card-art-organize-box.cd9e4514.webp",
    // 606：破灭者贝丝妲两张新牌专属卡图（暗黑厚涂、384×384、去水印后按内容 SHA256 命名）。
    "暗杀": "./assets/generated/cards/card-art-dark-assassination.221b7ab3.webp",
    "冰哈酒": "./assets/generated/cards/card-art-ice-ha-liquor.b41f4623.webp",
    // 620 四大将玛薇卡掉落【风杀】【花妖秘药】两张专属卡图（384×384 去水印）。
    "风杀": "./assets/generated/cards/card-art-wind-slash.c65a3a8b.webp",
    "花妖秘药": "./assets/generated/cards/card-art-flower-elixir.7b632d47.webp",
    // 671 补齐魔王城最后 4 张掉落牌专属卡图（暗黑厚涂、384×384、去水印后按内容 SHA256 前 8 位命名）：
    // 633 凯西姆【人鱼肉】【人鱼圣水】、642 盖伊【远古记忆】【狂野杀】此前只走类型兜底图。
    "人鱼肉": "./assets/generated/cards/card-art-mermaid-flesh.2113c3c6.webp",
    "人鱼圣水": "./assets/generated/cards/card-art-mermaid-holy-water.eee653ec.webp",
    "远古记忆": "./assets/generated/cards/card-art-ancient-memory.91810cd8.webp",
    "狂野杀": "./assets/generated/cards/card-art-wild-slash.07661112.webp",
  });
  const fallback = Object.freeze({
    slash: "杀（普攻）",
    response: "闪",
    tactic: "蓄力",
    consume: "愈魔瓶",
    obstacle: "灵魂锁链",
    status: "眩晕",
  });
  // 2026-11-25：按需求删除全部技能牌图（skill-art-*.webp）出牌区也不再显示技能牌。
  // 卡牌图案（card-art-*.webp）全部保留，只供实体牌 / 状态牌 / 战术牌使用。
  // 技能牌（_skill / skillName）不再解析任何卡图，url 与 fallbackUrl 一律返回空串，
  // UICommonCardArt.html 收到空串就不会渲染 <img>，避免出现空 <img src=""> 或破图。
  const isSkill = card => !!card && !card.virtual && !card.convertedFrom
    && !!(card._skill || card.skillName);

  function url(cardOrName) {
    const card = typeof cardOrName === "string" ? { name: cardOrName } : cardOrName || {};
    if (isSkill(card)) return "";
    if (art[card.name]) return art[card.name];
    return art[fallback[card.type] || "蓄力"];
  }
  function fallbackUrl(cardOrName) {
    const card = typeof cardOrName === "string" ? { name: cardOrName } : cardOrName || {};
    return isSkill(card) ? "" : art[fallback[card.type] || "蓄力"];
  }

  function className(card = {}) {
    return [
      card.name === "狼牙杀" ? "colorless-card" : "",
      card.type === "status" ? "status-card" : "",
      card.poop ? "poop-status" : "",
      card.void ? "void-status-card" : "",
    ].filter(Boolean).join(" ");
  }

  return { className, fallbackUrl, isSkill, url };
})();
