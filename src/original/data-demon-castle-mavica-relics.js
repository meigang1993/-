// 620 四大将玛薇卡掉落饰品（用户稿）
// 与 591/606 同款：并入 data-relics.js 的 GameDataRelics 之后再被 relics.js 的
// special 快照消费，故本文件在 publish-bundles.json 的 startup-app 组里夹在
// 两者之间。lore 为用户稿背景逐字落地；effect 用全库统一「淫气」口径。
window.GameDataDemonCastleMavicaRelics = (() => {
  const source = "【魔国首都布兰迪克：魔王城】四大将玛薇卡 (精英)";
  const relics = {
    "花妖王座": { icon: "座", stats: {},
      effect: "锁定技，你使用的消耗牌不会被消耗（改为弃入弃牌堆），且你使用消耗牌时摸一张牌。",
      lore: "阿娜温族一向爱好和平，不与其他魔物种族纷争。他们拥有极高的治疗技术和农业技术，几天就能产出几十吨粮食，跟人类做粮食贸易一直很好。但阿娜温与人类的粮食贸易触动了世界贵族的利益，世界贵族从生物实验室释放了大量生化蝗虫袭击了阿娜温生活的森林，导致大量阿娜温和精灵族难民死亡。",
      source, enemy: "four_general_mavica" },
    "阿娜温女王母乳": { icon: "乳", skillType: "active", stats: {},
      effect: "出牌阶段限一次，你可以弃置两张同花色牌，使我方全体角色恢复等同于你魔力值的生命值。",
      lore: "阿娜温快被灭亡时，魔王军出现抵抗生化蝗虫军，还有各路冒险者和勇者一同参战，经过几天大战生化蝗虫才被消灭。阿娜温女王玛薇卡为了感谢魔王巴卡尔，便加入了魔王军队。",
      source, enemy: "four_general_mavica",
      activeCard: { name: "阿娜温女王母乳", type: "tactic", alwenQueenMilk: true,
        targetless: true, noIntentCost: true, icon: "⚔️" },
      aiLogic: "只有我方任意角色不满血时才弃两张同花色牌为全队恢复。" },
  };
  Object.assign(window.GameDataRelics, relics);
  return { source, relics };
})();
