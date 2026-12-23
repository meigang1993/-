process.env.PLAYWRIGHT_BROWSERS_PATH=process.env.PLAYWRIGHT_BROWSERS_PATH||'/data/workspace/.pw-browsers';
const path=require('path');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,'/data/workspace/repo']}));
const HELP=require(path.join(__dirname,'..','tests','helpers','preview-game.js'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1600,height:1000}});
  const errors=HELP.collectErrors(page);
  await page.addInitScript(()=>{let v=2971485;Math.random=()=>{v=(v*1664525+1013904223)>>>0;return v/4294967296};
    try{Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true})}catch(e){}});
  await page.context().setOffline(true);
  await page.goto('file:///data/workspace/repo/publish/index.html');
  await page.locator('#view').waitFor({state:'visible'});await sleep(1600);
  await page.locator('[data-start-game]').click();await HELP.dismissOpeningStory(page);
  await page.locator('.villa-hall').waitFor({state:'visible'});
  await page.evaluate(()=>Promise.all(['battle','dungeon','hall'].map(n=>window.GameBundles.load(n))));
  const setup=await page.evaluate(async()=>{
    const W=window,st=W.state;
    const src=W.GameData.enemies.demon_castle;
    await W.BattleSetup().create(st,'demon_castle',()=>{},{test:true,enemies:[src[0]],allyIds:['lokar','manny']});
    st.view='battle';st.startOpen=false;
    const mk=(name,type,suit,extra={})=>({name,type,suit,...extra});
    window.__T={
      mk,
      reset(relic,hand,opts={}){
        const W=window,st=W.state,b=st.battle,a=b.allies[0];
        b.phase=4;b.locked=false;b.animQueue=[];b.activeUid=a.uid;b.turn=1;b.roundNo=1;
        b.selectedCardIndex=null;b.selectedCostCardIndex=null;b.selectedSkillCard=null;
        b.pendingTargetUid=null;b.pendingTargetUids=null;b.comboPartnerUid=null;
        b.guyAxePicker=null;b.cardResumeQueue=null;b.guyRoar=null;b._damageDepth=0;
        b.introSfxPending=false;b.victoryScreen=null;b.testComplete=false;b.defeat=false;
        st.log=[];st.battleLog=[];
        const flags=['usedQueenMilk','usedMotherMilk','usedQueenRapier','usedDragonEyeAxe',
          'usedDragonQueenMilk','usedSeaGodFork','usedAlwenQueenMilk','usedWaterPrison'];
        [...b.allies,...b.enemies].forEach(u=>{
          u.hand=[];u.block=0;u.statuses=[];u.noResponse=false;
          // 产品口径：unit.deck 与 pileStats.deck 是同一数组引用，夹具不得解耦
          if(u.pileStats){u.pileStats.deck.length=0;u.pileStats.discard.length=0;
            u.deck=u.pileStats.deck;u.discard=u.pileStats.discard;}
          else{u.deck=[];u.discard=[];}
          u.battleRelics=[];u.hp=u.maxHp||u.hp||100;u.intent=u.stats?.bloodlust||1;
          flags.forEach(k=>delete u[k]);
          delete u.guyAncientMemory;delete u.guyFuryMarks;delete u.guyAxePicker;
        });
        a.battleRelics=[relic];
        a.hand=hand.map(c=>({...c}));a.deck.push(...(opts.deck||[]).map(c=>({...c})));
        if(opts.hurtAlly)a.hp=Math.max(1,(a.maxHp||a.hp)-40);
        const deckBeforeRender=a.deck.length;
        W.render();W.bindBattleSelect?.();
        const deckAfterRender=a.deck.length;
        const skills=W.UICommon.skillsOf(a);
        const idx=skills.findIndex(s=>s.name===relic&&s.type==='active');
        const stateInfo=idx>=0?W.UICommon.skillState(a,skills[idx],b):null;
        const btns=[...document.querySelectorAll('.hand-skills [data-skill-index]')].map(x=>({
          idx:String(x.dataset.skillIndex),title:x.title,disabled:x.getAttribute('aria-disabled'),cls:x.className}));
        const canPlay=idx>=0?W.BattleSystem.canPlay(a,{...skills[idx].card,_skill:true},b):null;
        return {idx,stateInfo,btns,canPlay,skills:skills.map(s=>({name:s.name,type:s.type,source:s.source})),
          aUid:a.uid,eUid:b.enemies[0].uid,hand:a.hand.map(c=>c.name),intent:a.intent,hp:a.hp,
          deckBeforeRender,deckAfterRender,pileDeck:a.pileStats?.deck?.length,animQ:b.animQueue?.length,
          maxHp:a.maxHp,hl:W.BattleRuntimeHelpers?.handLimit?.(a),targetBtns:document.querySelectorAll('[data-target]').length};
      },
      snap(){
        const W=window,st=W.state,b=st.battle,a=b.allies[0],e=b.enemies[0];
        return {phase:b.phase,activeUid:b.activeUid,locked:b.locked,
          selectedSkillCard:b.selectedSkillCard?{name:b.selectedSkillCard.name,skill:!!b.selectedSkillCard._skill,
            targetless:!!b.selectedSkillCard.targetless,seaGodFork:!!b.selectedSkillCard.seaGodFork}:null,
          picker:b.guyAxePicker?{uid:b.guyAxePicker.uid}:null,
          pendingTargetUid:b.pendingTargetUid,animQueue:b.animQueue?.length,
          hand:a.hand.map(c=>({name:c.name,type:c.type,suit:c.suit,void:!!c.void,temporary:!!c.temporary,
            noIntentCost:!!c.noIntentCost,gen:c.generatedBySkill||''})),
          discard:a.discard.map(c=>c.name),deck:a.deck.length,intent:a.intent,
          hp:a.hp,allyHps:b.allies.map(u=>u.hp),enemyHp:e.hp,
          used:{usedQueenMilk:!!a.usedQueenMilk,usedMotherMilk:!!a.usedMotherMilk,
            usedQueenRapier:!!a.usedQueenRapier,usedDragonEyeAxe:!!a.usedDragonEyeAxe,
            usedDragonQueenMilk:!!a.usedDragonQueenMilk,usedSeaGodFork:!!a.usedSeaGodFork,
            usedAlwenQueenMilk:!!a.usedAlwenQueenMilk},
          logs:(st.log||[]).map(x=>String(x.text||x)),
          btns:[...document.querySelectorAll('.hand-skills [data-skill-index]')].map(x=>({
            idx:String(x.dataset.skillIndex),title:x.title,disabled:x.getAttribute('aria-disabled')})),
          disabledBtns:[...document.querySelectorAll('.hand-skills button.disabled')].map(x=>x.title)};
      },
      rerender(){window.render();window.bindBattleSelect?.();}
    };
    return {enemy:src[0].name,allies:st.battle.allies.map(u=>u.name),enemies:st.battle.enemies.map(u=>u.name)};
  });
  const C=(name,type,suit,extra={})=>({name,type,suit,...extra});
  const cases=[
    {relic:'魅魔女王母乳',flag:'usedQueenMilk',
     hand:[C('杀','slash','♠'),C('闪','response','♥')],deck:[],opts:{}},
    {relic:'妈妈母乳',flag:'usedMotherMilk',
     hand:[C('杀','slash','♠'),C('闪','response','♥')],deck:[],opts:{}},
    {relic:'魔后刺剑',flag:'usedQueenRapier',
     hand:[C('消耗牌测试','consume','♠'),C('闪','response','♥')],deck:[],opts:{}},
    {relic:'龙眼双刃斧',flag:'usedDragonEyeAxe',extra:'axe',
     hand:[C('杀','slash','♠'),C('闪','response','♥')],deck:[],opts:{}},
    {relic:'霸龙女王母乳',flag:'usedDragonQueenMilk',
     hand:[C('闪','response','♥')],
     deck:[C('杀','slash','♠'),C('闪','response','♥'),C('杀','slash','♣'),C('看破','response','♦'),C('杀','slash','♦')],opts:{}},
    {relic:'海神之叉',flag:'usedSeaGodFork',extra:'target',
     hand:[C('闪','response','♥')],deck:[],opts:{}},
    {relic:'阿娜温女王母乳',flag:'usedAlwenQueenMilk',
     hand:[C('闪','response','♥'),C('看破','response','♥')],deck:[],opts:{hurtAlly:true}},
  ];
  const out=[];
  for(const c of cases){
    const pre=await page.evaluate(([r,h,o])=>window.__T.reset(r,h,o),[c.relic,c.hand,{...c.opts,deck:c.deck||[]}]);
    let err=null,s1=null,s2=null,extraStep=null;
    try{
      await page.click(`.hand-skills [data-skill-index="${pre.idx}"]`,{timeout:5000});
      await sleep(350);
      await page.evaluate(async()=>{await window.BattleEffects?.whenIdle?.();});
      s1=await page.evaluate(()=>window.__T.snap());
      if(c.extra==='axe'&&s1.picker){
        await page.click('[data-guy-axe="0"]',{timeout:5000});
        extraStep='guy-axe-click';
      } else if(c.extra==='target'&&s1.selectedSkillCard?.seaGodFork){
        await page.click(`[data-target="${pre.eUid}"]`,{timeout:5000});
        extraStep='target-click';
      }
      await sleep(350);
      await page.evaluate(async()=>{await window.BattleEffects?.whenIdle?.();});
      s2=await page.evaluate(()=>window.__T.snap());
      // 二次点击：本回合限一次应被置灰
      await page.evaluate(()=>window.__T.rerender());
      const after=await page.evaluate(()=>window.__T.snap());
      s2.after=after;
    }catch(e){err=String(e).slice(0,300);}
    out.push({relic:c.relic,flag:c.flag,extra:c.extra||null,err,pre,s1,s2,extraStep});
  }
  await browser.close();
  console.log(JSON.stringify({setup,out,errors:HELP.relevantErrors(errors)},null,2));
})().catch(e=>{console.error('FATAL',e);process.exit(1)});
