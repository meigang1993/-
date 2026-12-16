// 497 实机：今日更新的严格副作用复查
// 用户「严格检查今天更新有没有BUG和副作用」。真实 publish 浏览器、真实共享 pile：
//   A. _repeat（克罗研究记录额外结算）展开副本不再挂起交牌提示，且不置锁、不生牌
//   B. 找不到原牌分支：点队友后解锁、清 picker、不生牌、续跑链可调用
//   C. 读档后 originSide=enemy 的牌经 6 个交牌入口，落真实敌方共享堆且牌数守恒（多敌方单位）
//   D. 反向洗白：敌方手里 originSide=ally 的牌经【窃取】夺回，应归还我方共享堆
//   E. 钩子链：giveCards 事件、_pendingDraw、onHandGained / syncStatusCards / afterHandLost 无异常
//   F. 转换手牌提示条牌名变回原牌（6 类入口的 _entitySourceCard 锚点）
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
  const st=window.state,b=st.battle,out={};
  const n=()=>new Set(b.allies.concat(b.enemies)
    .flatMap(u=>[u.hand,u.discard,u.consumed,u.deck]).flat()).size;
  function base(){
    b.animQueue=[];b.locked=false;b.pendingVictory=false;
    ['ailengDrillPicker','cadicisResponsibility','kaiichiShare','newMoonShare','millerShare',
     'gerdaComfort','catherineStealPicker','supportHandoff','bakarInvasionCapture','wendyTutorPicker',
     'supportCardIndex','krowRepeatResume'].forEach(k=>b[k]=null);
    b.allies.concat(b.enemies).forEach(u=>{u.hp=80;u.maxHp=100;u.block=0;u.hand=[];});
    const a0=b.allies[0],a1=b.allies[1],e0=b.enemies[0];
    a0.ref='aileng';a0.skills=[{name:'战斗演练',type:'passive'}];
    return {a0,a1,e0};
  }
  // A) _repeat 展开副本
  {
    const {a0,a1,e0}=base();
    const src=window.CardUtils.cloneEntity('杀（普攻）',{suit:'♠'});
    const conv=window.CardUtils.convertAs('刺杀',src,{_skill:true,_relicSkill:true,
      _skipHandMove:true,_entityConversion:true,_entitySourceCard:src});
    const repeat={...conv,_entitySourceCard:conv,_skill:true,_repeat:true};
    const before=n();
    window.GuestCharacterSkills.afterCardPlayed(st,a0,e0,repeat,{});
    out.repeat={before,after:n(),picker:!!b.ailengDrillPicker,locked:b.locked,
      anim:b.animQueue.length,repeatName:repeat.name};
  }
  // B) 找不到原牌
  {
    const {a0,a1,e0}=base();
    const ghost=window.CardUtils.cloneEntity('拆解',{suit:'♥'});
    b.ailengDrillPicker={actorUid:a0.uid,card:ghost};b.locked=true;
    const before=n();
    const ok=window.GuestCharacterSkills.resolveBattleDrill(st,a1.uid);
    out.missing={ok,before,after:n(),locked:b.locked,pickerCleared:!b.ailengDrillPicker,
      mateHand:a1.hand.length};
  }
  // C) 真实共享 pile / 多敌方 / 读档态 6 入口
  {
    const rows=[];
    for(const d of ['ace','kaiichi','newmoon','miller','cadicis','aileng']){
      const {a0,a1,e0}=base();
      const c=window.CardUtils.cloneEntity('拆解',{suit:'♥'});c.originSide='enemy';
      a0.hand.push(c); // 测试牌先计入基准，前后差值只反映入口是否生牌
      const before=n();let ok=false;
      if(d==='ace'){ok=window.AceSkills({alive:u=>u&&u.hp>0,
        visible:u=>u.hand.filter(x=>!x._pendingDraw),takeVisible:u=>u.hand.splice(0),
        singleKill:()=>false,line:()=>{}}).contribution(st,a0,a1);}
      else if(d==='kaiichi'){b.kaiichiShare={unitUid:a0.uid,indexes:[0],maxCount:1,sourceUid:a0.uid};
        ok=window.HoshinoKaiichiShareResolution({alive:u=>u&&u.hp>0,
          allUnits:x=>x.allies.concat(x.enemies),queue:()=>{}}).resolveShare(st,a1.uid).ok;}
      else if(d==='newmoon'){b.newMoonShare={unitUid:a0.uid,indexes:[0],count:1};
        ok=window.NonokaNewMoonSkills.resolveShare(st,a1.uid);}
      else if(d==='miller'){b.millerShare={unitUid:a0.uid,cards:[c]};
        ok=window.MillerSkills.resolveShare(st,a1.uid).ok;}
      else if(d==='cadicis'){
        b.cadicisResponsibility={cadicisUid:a0.uid,targetUid:a1.uid};
        ok=window.CadicisResponsibility.resolveResponsibility(st,0);}
      else {b.ailengDrillPicker={actorUid:a0.uid,card:c};
        ok=window.GuestCharacterSkills.resolveBattleDrill(st,a1.uid);}
      const got=a1.hand.find(x=>x===c)||null;
      if(got){delete got._pendingDraw;a1.hand.splice(a1.hand.indexOf(got),1);
        window.BattleCards.put(b,a1,got,'discard',{skipAnim:true});}
      rows.push({d,ok,before,after:n(),enemyDiscard:b.enemies[0].pileStats.discard.includes(c),
        allyDiscard:b.allies[0].pileStats.discard.includes(c),
        origin:got?.originSide||null,stolen:got?.stolenFromUid||null,enemies:b.enemies.length});
    }
    out.shared=rows;
  }
  // D) 反向洗白：敌方持我方 originSide 牌，窃取夺回
  {
    const {a0,a1,e0}=base();
    const c=window.CardUtils.cloneEntity('拆解',{suit:'♥'});c.originSide='ally';
    e0.hand.push(c);
    const ok=window.CatherineSkills.resolveSteal(st,a0,e0,{receiverUid:a1.uid},c);
    const got=a1.hand.find(x=>x===c)||null;
    if(got){delete got._pendingDraw;a1.hand.splice(a1.hand.indexOf(got),1);
      window.BattleCards.put(b,a1,got,'discard',{skipAnim:true});}
    out.reverse={ok,origin:got?.originSide||null,stolen:got?.stolenFromUid||null,
      enemyDiscard:b.enemies[0].pileStats.discard.includes(c),
      allyDiscard:b.allies[0].pileStats.discard.includes(c)};
  }
  // E) 钩子链
  {
    const {a0,a1,e0}=base();
    const c=window.CardUtils.cloneEntity('拆解',{suit:'♥'});
    a0.hand.push(c);b.ailengDrillPicker={actorUid:a0.uid,card:c};
    const ok=window.GuestCharacterSkills.resolveBattleDrill(st,a1.uid);
    const ev=b.animQueue.filter(e=>e.type==='giveCards');
    out.hooks={ok,events:ev.length,cardSame:ev[0]?.cards?.[0]===c,
      fromUid:ev[0]?.fromUid,toUid:ev[0]?.toUid,count:ev[0]?.count,
      pending:!!c._pendingDraw,stolen:c.stolenFromUid||null};
  }
  // H) 498 再次复查：原牌洗回摸牌堆 / convertAs 锚点纪律
  {
    // H1 挂起→洗回 deck→点队友：仍移动同一原牌
    const {a0,a1,e0}=base();
    [b.allies,b.enemies].flat().forEach(u=>{
      u.pileStats.deck.length=0;u.pileStats.discard.length=0;u.pileStats.consumed.length=0;});
    const src=window.CardUtils.cloneEntity('杀（普攻）',{suit:'♠'});
    a0.pileStats.discard.push(src);
    const conv=window.CardUtils.convertAs('刺杀',src,{_skill:true,_relicSkill:true,
      _skipHandMove:true,_entityConversion:true,_entitySourceCard:src});
    window.GuestCharacterSkills.afterCardPlayed(st,a0,e0,conv,{});
    const p=b.ailengDrillPicker?.card||null;
    // 模拟真实 reshuffle：原牌从弃牌堆洗进摸牌堆
    const d=a0.pileStats.discard,i=d.indexOf(src);
    if(i>=0)d.splice(i,1);a0.pileStats.deck.push(src);
    const before=n(),ok=window.GuestCharacterSkills.resolveBattleDrill(st,a1.uid);
    out.deck={promptName:p?.name||null,pickerIsSource:p===src,ok,before,after:n(),
      deckHas:a0.pileStats.deck.includes(src),delivered:a1.hand[0]===src,
      locked:b.locked,pickerCleared:!b.ailengDrillPicker};
  }
  {
    // H2 敌方 AI 产物（无锚点）由敌方单位打出：不进 battleDrill
    const {a0,a1,e0}=base();
    const src=window.CardUtils.cloneEntity('杀（普攻）',{suit:'♠'});
    e0.pileStats.discard.push(src);
    const ram=window.CardUtils.convertAs('撞杀',src,{noIntentCost:true,ramKill:true});
    const before=n();
    window.GuestCharacterSkills.afterCardPlayed(st,e0,a0,ram,{});
    out.enemyAI={picker:!!b.ailengDrillPicker,locked:b.locked,before,after:n()};
  }
  {
    // H3 构造的无锚点产物经我方艾伦格打出：保守放弃、绝不生牌（纪律必要性留证）
    const {a0,a1,e0}=base();
    const src=window.CardUtils.cloneEntity('杀（普攻）',{suit:'♠'});
    a0.pileStats.discard.push(src);
    const noAnchor=window.CardUtils.convertAs('刺杀',src,{_skill:true,_relicSkill:true,
      _skipHandMove:true,_entityConversion:true});
    window.GuestCharacterSkills.afterCardPlayed(st,a0,e0,noAnchor,{});
    const p=b.ailengDrillPicker?.card||null;
    const before=n(),ok=window.GuestCharacterSkills.resolveBattleDrill(st,a1.uid);
    out.noAnchor={promptName:p?.name||null,ok,before,after:n(),
      mateHand:a1.hand.length,locked:b.locked,pickerCleared:!b.ailengDrillPicker};
  }
  // F) 6 类转换入口提示牌名回原牌
  {
    const ENTRIES=[
      {out:'刺杀',from:'杀（普攻）',suit:'♠',entityConversion:true},
      {out:'魅杀',from:'闪',suit:'♥',entityConversion:true},
      {out:'魔法对决',from:'杀（普攻）',suit:'♠',entityConversion:true},
      {out:'淫杀',from:'闪',suit:'♥',entityConversion:true},
      {out:'机枪扫杀',from:'杀（普攻）',suit:'♣',entityConversion:false},
      {out:'魔杀',from:'杀（普攻）',suit:'♠',entityConversion:false},
    ];
    out.names=[];
    for(const e of ENTRIES){
      const {a0,a1,e0}=base();
      const src=window.CardUtils.cloneEntity(e.from,{suit:e.suit});
      a0.pileStats.discard.push(src);
      const conv=window.CardUtils.convertAs(e.out,src,{
        ...(e.entityConversion?{_skill:true,_relicSkill:true,_skipHandMove:true,_entityConversion:true}:{}),
        _entitySourceCard:src});
      window.GuestCharacterSkills.afterCardPlayed(st,a0,e0,conv,{});
      const p=b.ailengDrillPicker?.card||null;
      out.names.push({out:e.out,from:e.from,promptName:p?.name||null,
        pickerIsSource:p===src,cardCount:n()});
    }
  }
  return out;
})()
`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(String(e.message || e)));
  await startRegressionBattle(page);
  const R = await page.evaluate(DRIVE);

  T("A _repeat 额外结算副本不挂起、不置锁、不生牌",
    R.repeat.picker === false && R.repeat.locked === false
    && R.repeat.after === R.repeat.before, R.repeat);
  T("B 找不到原牌：点队友后解锁、清 picker、不生牌",
    R.missing.ok === true && R.missing.locked === false && R.missing.pickerCleared
    && R.missing.mateHand === 0 && R.missing.after === R.missing.before, R.missing);
  for (const A of R.shared) {
    T(`C ${A.d}：读档敌方牌在真实共享堆（${A.enemies} 名敌方）归还敌方、牌数守恒`,
      A.ok && A.after === A.before && A.enemyDiscard && !A.allyDiscard
      && A.origin === "enemy" && !A.stolen, A);
  }
  T("D 反向洗白：我方 originSide 牌被敌方夺走后窃取夺回，归还我方堆",
    R.reverse.ok && R.reverse.origin === "ally" && !R.reverse.stolen
    && R.reverse.allyDiscard && !R.reverse.enemyDiscard, R.reverse);
  T("E 钩子链：giveCards 事件完整、原牌同一对象、pending 与借主标记正确",
    R.hooks.ok && R.hooks.events === 1 && R.hooks.cardSame
    && R.hooks.count === 1 && R.hooks.pending === true
    && R.hooks.stolen === R.hooks.fromUid, R.hooks);
  for (const A of R.names) {
    T(`F ${A.out}：提示条牌名变回原牌 ${A.from}、挂起指向原牌`,
      A.promptName === A.from && A.pickerIsSource, A);
  }
  T("H1 498 洗回摸牌堆：提示仍指原牌、点队友从 deck 移动同一原牌、总数守恒、解锁",
    R.deck.pickerIsSource && R.deck.promptName === "杀（普攻）" && R.deck.ok
    && !R.deck.deckHas && R.deck.delivered && R.deck.after === R.deck.before
    && !R.deck.locked && R.deck.pickerCleared, R.deck);
  T("H2 498 敌方 AI 的无锚点转换产物不进战斗演练、不挂起、不生牌",
    R.enemyAI.picker === false && R.enemyAI.locked === false
    && R.enemyAI.after === R.enemyAI.before, R.enemyAI);
  T("H3 498 无锚点构造产物：保守放弃发动、绝不复制生牌、干净解锁",
    R.noAnchor.ok === true && R.noAnchor.mateHand === 0
    && R.noAnchor.after === R.noAnchor.before && !R.noAnchor.locked
    && R.noAnchor.pickerCleared, R.noAnchor);
  T("无页面 JS 错误", errors.length === 0, errors.slice(0, 3));
  await browser.close();
  console.log(`\n通过 ${pass}/${total}`);
  if (pass !== total) process.exit(1);
})().catch(e => {
  console.error("FATAL", e && e.stack);
  process.exit(1);
});
