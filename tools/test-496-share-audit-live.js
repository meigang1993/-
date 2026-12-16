// 496 实机：所有交牌类技能同类 BUG 复查
// 用户「移动原牌、牌名变回原牌，检查所有交牌类技能有没有同类BUG」。
// Part 1：7 个交牌/借牌/窃取入口 × 普通牌 / 读档后只剩 originSide=enemy 的牌，
//         验证交出的必须是原牌对象、全场牌数不增、归属不被洗白、destination 落点正确。
// Part 2：6 类 convertAs 转换手牌经【战斗演练】交出，验证挂起与交出的都是被转换的
//         实体原牌、牌名变回原牌、牌堆不增、敌方归属归还敌方堆。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, total = 0;
const T = (name, cond, extra) => {
  total++;
  if (cond) pass++;
  console.log(`${cond ? "✅" : "❌"} ${name}`
    + (cond ? "" : `  ← ${JSON.stringify(extra || {})}`));
  return cond ? 1 : 0;
};

const DRIVE = `
(() => {
  const st = window.state, b = st.battle;
  function base() {
    b.animQueue=[];b.locked=false;b.pendingVictory=false;b.played=[];st.log=[];
    ['ailengDrillPicker','cadicisResponsibility','kaiichiShare','newMoonShare','millerShare',
     'gerdaComfort','catherineStealPicker','supportHandoff','bakarInvasionCapture','wendyTutorPicker',
     'millerSlot','supportCardIndex'].forEach(k=>b[k]=null);
    b.allies.concat(b.enemies).forEach(u=>{u.hp=80;u.maxHp=100;u.block=0;u.hand=[];
      u.pileStats={deck:[],discard:[],consumed:[],draw:[]};
      u.deck=u.pileStats.deck;u.discard=u.pileStats.discard;u.consumed=u.pileStats.consumed;
      delete u.usedAceContribution;});
    const a0=b.allies[0],a1=b.allies[1],e0=b.enemies[0];
    a0.ref="aileng";a0.skills=[{name:"战斗演练",type:"passive"}];
    a1.ref="lokar";e0.ref="enemy";
    return {a0,a1,e0};
  }
  const totalCards = () => new Set(b.allies.concat(b.enemies)
    .flatMap(u=>[u.hand,u.discard,u.consumed,u.deck]).flat()).size;
  const where = card => {
    const out=[];
    b.allies.forEach((u,i)=>{if(u.pileStats.discard.includes(card))out.push("ally"+i);});
    b.enemies.forEach((u,i)=>{if(u.pileStats.discard.includes(card))out.push("enemy"+i);});
    return out;
  };

  // ---------- Part 1：交牌类入口矩阵 ----------
  const DRIVES=['ace','kaiichi','newmoon','miller','cadicis','aileng','catherine'];
  const part1=[];
  for(const drive of DRIVES) for(const enemyOrigin of [false,true]) {
    const {a0,a1,e0}=base();
    const c=window.CardUtils.cloneEntity("拆解",{suit:"♥"});
    if(enemyOrigin)c.originSide="enemy"; // 读档压缩后 stolenFromUid 不保留
    let ok=false;
    if(drive==='ace'){
      a0.hand.push(c);
      ok=window.AceSkills({alive:u=>u&&u.hp>0,visible:u=>u.hand.filter(x=>!x._pendingDraw),
        takeVisible:u=>u.hand.splice(0),singleKill:()=>false,line:()=>{}}).contribution(st,a0,a1);
    } else if(drive==='kaiichi'){
      a0.hand.push(c); b.kaiichiShare={unitUid:a0.uid,indexes:[0],maxCount:1,sourceUid:a0.uid};
      ok=window.HoshinoKaiichiShareResolution({alive:u=>u&&u.hp>0,
        allUnits:x=>x.allies.concat(x.enemies),queue:()=>{}}).resolveShare(st,a1.uid).ok;
    } else if(drive==='newmoon'){
      a0.hand.push(c); b.newMoonShare={unitUid:a0.uid,indexes:[0],count:1};
      ok=window.NonokaNewMoonSkills.resolveShare(st,a1.uid);
    } else if(drive==='miller'){
      a0.hand.push(c); b.millerShare={unitUid:a0.uid,cards:[c]};
      ok=window.MillerSkills.resolveShare(st,a1.uid).ok;
    } else if(drive==='cadicis'){
      a0.hand.push(c); b.cadicisResponsibility={cadicisUid:a0.uid,targetUid:a1.uid};
      ok=window.CadicisResponsibility.resolveResponsibility(st,0);
    } else if(drive==='aileng'){
      a0.hand.push(c); b.ailengDrillPicker={actorUid:a0.uid,card:c};
      ok=window.GuestCharacterSkills.resolveBattleDrill(st,a1.uid);
    } else {
      e0.hand.push(c); b.catherineStealPicker={actorUid:a0.uid,targetUid:e0.uid};
      ok=window.CatherineSkills.resolveSteal(st,a0,e0,{receiverUid:a1.uid},c);
    }
    const got=a1.hand.find(x=>x===c)||null;
    // 真实弃置：交出的牌进入哪个阵营堆
    if(got){a1.hand.splice(a1.hand.indexOf(got),1);
      window.BattleCards.put(b,a1,got,"discard",{skipAnim:true});}
    const dest=got?window.CardOwnership.destination(b,a1,got):null;
    part1.push({drive,enemyOrigin,ok,moved:got===c,
      stolen:got?.stolenFromUid||null,origin:got?.originSide||null,
      destSide:dest?.side||null,landed:where(got),
      total:totalCards(),a0:a0.uid,a1:a1.uid,e0:e0.uid});
  }

  // ---------- Part 2：6 类转换手牌 × 战斗演练 ----------
  const ENTRIES=[
    {relic:"刺客胶衣",out:"刺杀",from:"杀（普攻）",suit:"♠",entityConversion:true},
    {relic:"魅魔钢叉",out:"魅杀",from:"闪",suit:"♥",entityConversion:true},
    {relic:"鬼王扑克",out:"魔法对决",from:"杀（普攻）",suit:"♠",entityConversion:true},
    {relic:"淫技技师手套",out:"淫杀",from:"闪",suit:"♥",entityConversion:true},
    {relic:"疯狂射击",out:"机枪扫杀",from:"杀（普攻）",suit:"♣",entityConversion:false},
    {relic:"终焉鬼影斩",out:"魔杀",from:"杀（普攻）",suit:"♠",entityConversion:false},
  ];
  const part2=[];
  for(const e of ENTRIES) for(const stolen of [false,true]) {
    const {a0,a1,e0}=base();
    const src=window.CardUtils.cloneEntity(e.from,{suit:e.suit});
    if(stolen){src.stolenFromUid=e0.uid;src.originSide="enemy";}
    (stolen?e0:a0).pileStats.discard.push(src);
    const converted=window.CardUtils.convertAs(e.out,src,{
      ...(e.entityConversion?{_skill:true,_relicSkill:true,_skipHandMove:true,_entityConversion:true}:{}),
      _entitySourceCard:src,
    });
    window.GuestCharacterSkills.afterCardPlayed(st,a0,e0,converted,{});
    const picker=b.ailengDrillPicker?.card||null;
    const promptName=picker?.name||null;
    const ok=window.GuestCharacterSkills.resolveBattleDrill(st,a1.uid);
    const got=a1.hand.find(x=>x===src)||null;
    if(got){delete got._pendingDraw;a1.hand.splice(a1.hand.indexOf(got),1);
      window.BattleCards.put(b,a1,got,"discard",{skipAnim:true});}
    const dest=got?window.CardOwnership.destination(b,a1,got):null;
    part2.push({relic:e.relic,out:e.out,from:e.from,stolen,ok,
      pickerIsSource:picker===src,promptName,
      movedIsSource:got===src,gotName:got?.name||null,
      movedStolen:got?.stolenFromUid||null,movedOrigin:got?.originSide||null,
      destSide:dest?.side||null,landed:where(got),total:totalCards(),
      a0:a0.uid,a1:a1.uid,e0:e0.uid});
  }
  return {part1,part2};
})()
`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(String(e.message || e)));
  await startRegressionBattle(page);
  const R = await page.evaluate(DRIVE);

  for (const A of R.part1) {
    const tag = `${A.drive}${A.enemyOrigin ? "·读档敌方牌" : "·普通牌"}`;
    T(`${tag}：交出的是同一张原牌、全场牌数恒为 1（移动而非复制）`,
      A.ok && A.moved && A.total === 1, A);
    if (A.drive === "catherine") {
      T(`${tag}：窃取转移的是敌方原牌、归属记敌方受害者、弃置归还敌方堆`,
        A.origin !== "ally" && A.stolen !== A.a0 && A.destSide === "enemy"
        && A.landed.join() === "enemy0", A);
    } else if (A.enemyOrigin) {
      T(`${tag}：归属不被洗白，弃置归还敌方堆`,
        A.origin === "enemy" && A.stolen !== A.a0 && A.destSide === "enemy"
        && A.landed.join() === "enemy0", A);
    } else {
      T(`${tag}：无归属牌按「借」标记交出者、弃置回我方堆`,
        A.stolen === A.a0 && A.destSide === "ally" && A.landed.join() === "ally0", A);
    }
  }
  for (const A of R.part2) {
    const tag = `${A.relic}${A.stolen ? "·敌方偷来牌" : "·普通牌"}`;
    T(`${tag}：挂起与交出的都是被转换原牌、牌名变回原牌、牌堆不增`,
      A.ok && A.pickerIsSource && A.promptName === A.from
      && A.movedIsSource && A.gotName === A.from && A.total === 1, A);
    if (A.stolen) {
      T(`${tag}：敌方原牌归还敌方堆，不洗成我方资源`,
        A.movedOrigin === "enemy" && A.movedStolen === A.e0 && A.destSide === "enemy"
        && A.landed.join() === "enemy0", A);
    } else {
      T(`${tag}：借牌原主为艾伦格、弃置回艾伦格堆`,
        A.movedStolen === A.a0 && A.destSide === "ally" && A.landed.join() === "ally0", A);
    }
  }
  T("无页面 JS 错误", errors.length === 0, errors.slice(0, 3));
  await browser.close();
  console.log(`\n通过 ${pass}/${total}`);
  if (pass !== total) process.exit(1);
})().catch(e => {
  console.error("FATAL", e && e.stack);
  process.exit(1);
});
