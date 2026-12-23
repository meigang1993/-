process.env.PLAYWRIGHT_BROWSERS_PATH=process.env.PLAYWRIGHT_BROWSERS_PATH||'/data/workspace/.pw-browsers';
const path=require('path');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,'/data/workspace/repo']}));
const HELP=require(path.join(__dirname,'..','tests','helpers','preview-game.js'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const br=await chromium.launch({headless:true,args:['--no-sandbox']});const p=await br.newPage({viewport:{width:1600,height:1000}});
await p.addInitScript(()=>{let v=2971485;Math.random=()=>{v=(v*1664525+1013904223)>>>0;return v/4294967296};try{Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true})}catch(e){}});
await p.context().setOffline(true);await p.goto('file:///data/workspace/repo/publish/index.html');await p.locator('#view').waitFor({state:'visible'});await sleep(1600);
await p.locator('[data-start-game]').click();await HELP.dismissOpeningStory(p);await p.locator('.villa-hall').waitFor({state:'visible'});
await p.evaluate(()=>Promise.all(['battle','dungeon','hall'].map(n=>window.GameBundles.load(n))));
const o=await p.evaluate(async()=>{const W=window,st=W.state;
  await W.BattleSetup().create(st,'demon_castle',()=>{},{test:true,enemies:[W.GameData.enemies.demon_castle[0]],allyIds:['lokar','manny']});
  const b=st.battle,a=b.allies[0],g=b.enemies[0];
  const mk=(n,t,s,e={})=>({name:n,type:t,suit:s,...e});
  b.phase=4;b.locked=false;b.activeUid=a.uid;b.animQueue=[];b.turn=1;
  const out={};
  out.before={hl:C().handLimit(a),statsHL:a.stats?.handLimit,deck:a.deck.length,hand:a.hand.length,
    drawLocked:!!a.drawLockedThisTurn,piles:Object.keys(b).filter(k=>/pile|deck/i.test(k))};
  function C(){return W.DemonCastleGuyCommon;}
  a.battleRelics=['霸龙女王母乳'];a.hand=[mk('闪','response','♥')];
  a.deck=[mk('杀','slash','♠'),mk('闪','response','♥'),mk('杀','slash','♣'),mk('看破','response','♦'),mk('杀','slash','♦')];
  a.discard=[];st.log=[];
  // 直接调 draw 看返回
  const got=W.BattleSystem.draw(a,3,b);
  out.directDraw={got:got.map(c=>c.name),len:got.length,deckAfter:a.deck.length,handAfter:a.hand.length,
    pending:a.hand.filter(c=>c._pendingDraw).length,logs:(st.log||[]).map(x=>String(x.text||x))};
  // 重置再走真实点击链的 useCard
  a.hand=[mk('闪','response','♥')];
  a.deck=[mk('杀','slash','♠'),mk('闪','response','♥'),mk('杀','slash','♣'),mk('看破','response','♦'),mk('杀','slash','♦')];
  a.discard=[];delete a.usedDragonQueenMilk;st.log=[];
  const card={...W.RelicSystem.data('霸龙女王母乳').activeCard,_skill:true};
  const ok=W.BattleSystem.useCard(st,a,a,card);
  out.useCard={ok,hl:C().handLimit(a),deck:a.deck.length,hand:a.hand.map(c=>({name:c.name,pending:!!c._pendingDraw})),
    discard:a.discard.map(c=>c.name),logs:(st.log||[]).map(x=>String(x.text||x)),
    animQueue:b.animQueue?.map(e=>e.type)};
  return out;});
await br.close();console.log(JSON.stringify(o,null,2));})().catch(e=>{console.error('FATAL',e);process.exit(1)});
