// 500 专项：检查通用 AI 有淫气（杀意）时知不知道继续使用杀牌
// 真实 publish 浏览器、真实 BattleAI.choose / BattleSystem.canPlay / BattleSystem.useCard
// （含 spendIntent 扣淫气）/ BattleAutoEnemy 自动出牌循环，不 mock 结算。
// 覆盖：决策层连续出杀、结算层淫气扣减、淫气耗尽停止、免淫气/虚拟/技能生成杀例外、
// 战术牌抢先后仍回到杀牌、frozenSlash 守卫、精华喷射补淫气后再出杀、上限加成态、
// autoEnemy 端到端三连杀。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const { chromium } = require("playwright");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const { dismissOpeningStory, collectErrors } = require(
  path.join(ROOT, "tests", "helpers", "preview-game.js"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => {
  ok ? pass++ : fail++;
  console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 340) : ""}`);
};

(async () => {
  const br = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await br.newPage();
  const errs = collectErrors(page);
  try {
    await page.goto("file://" + path.join(ROOT, "publish", "index.html"));
    await page.locator("#view").waitFor({ state: "visible" });
    await sleep(2000);
    await page.locator("[data-start-game]").click();
    await dismissOpeningStory(page);
    await page.locator(".villa-hall").waitFor({ state: "visible" });
    await page.evaluate(() => Promise.all([
      window.GameBundles.load("battle"), window.GameBundles.load("dungeon"),
    ]));
    await sleep(300);

    const R = await page.evaluate(`(async () => {
  const W=window,out={},isKill=c=>W.CardUtils.isKillCard(c);
  const K=(n,s,extra={})=>Object.assign(W.CardUtils.cloneEntity(n,{suit:s}),extra);
  const mk=(id,x={})=>Object.assign({id,name:id,uid:id,side:"enemy",hp:300,maxHp:400,block:0,
    stats:{attack:20,magic:20,bloodlust:1},intent:0,hand:[],discard:[],consumed:[],skills:[],
    gender:"female",ref:"enemy"},x);
  const foe=id=>Object.assign({id,name:id,uid:id,side:"ally",hp:400,maxHp:400,block:0,hand:[],
    stats:{attack:20,magic:20,bloodlust:1},intent:1});
  const kill=(name,suit,extra={})=>Object.assign({name,suit,type:"slash"},extra);
  const tactic=(name,suit,extra={})=>Object.assign({name,suit,type:"tactic"},extra);
  function battle(es,as){const b={allies:as||[foe("a0")],enemies:es,animQueue:[],discard:[],played:[],
    locked:false,phase:4,turn:1,roundNo:1,activeUid:es[0].uid,combo:0,hitFxId:0,
    lastHitUid:null,lastArmorBreakUid:null};W.state.battle=b;return b;}
  const canPlay=(a,c)=>W.BattleSystem.canPlay(a,c,W.state.battle);
  const choose=a=>W.BattleAI.choose(W.state.battle,a,canPlay);
  const logOf=fn=>{const L=[],o=W.BattleLog.add;W.BattleLog.add=(s,t)=>L.push(t);
    try{return {v:fn(),L}}finally{W.BattleLog.add=o;}};

  // A 决策层：intent=3、4 张实体杀 → 连续出 3 张，淫气耗尽即停
  {
    const a=mk("eA",{intent:3,hand:[kill("杀（普攻）","♠"),kill("火杀","♥"),
      kill("雷杀","♣"),kill("毒杀","♦")]});battle([a]);
    const rows=[];
    for(let i=0;i<6;i++){
      const m=choose(a);
      rows.push({intent:a.intent,card:m?.card?.name||null,kill:m?.card?isKill(m.card):false,
        playableKills:a.hand.filter(c=>canPlay(a,c)).length});
      if(!m?.card)break;
      if(isKill(m.card))a.intent=Math.max(0,a.intent-1); // 等同 spendIntent 扣 1 点
      const idx=a.hand.indexOf(m.card);if(idx>=0)a.hand.splice(idx,1);
    }
    out.A=rows;
  }
  // B 结算层：真实 useCard + spendIntent，淫气 2→1→0，第三次不返回杀牌
  {
    const a=mk("eB",{intent:2,hand:[K("杀（普攻）","♠"),K("火杀","♥")]});
    const f=foe("aB");battle([a],[f]);
    const rows=[];
    const {L}=logOf(()=>{
      for(let i=0;i<4;i++){
        const m=choose(a);
        rows.push({intent:a.intent,card:m?.card?.name||null,kill:m?.card?isKill(m.card):false});
        if(!m?.card||!m.target)break;
        W.BattleSystem.useCard(W.state,a,m.target,m.card);
        rows[rows.length-1].postIntent=a.intent;
      }
    });
    out.B={rows,spend:L.filter(t=>/淫气消耗/.test(t)),nan:L.some(t=>/NaN/.test(t)),
      hp:f.hp,hand:a.hand.length};
  }
  // C intent=0：实体杀牌全部置灰，choose 不返回实体杀
  {
    const a=mk("eC",{intent:0,hand:[kill("杀（普攻）","♠"),kill("火杀","♥")]});battle([a]);
    out.C={canPlay:a.hand.map(c=>canPlay(a,c)),move:choose(a)?.card?.name||null};
  }
  // D intent=0 的三类既有例外：免淫气 / 虚拟 / 技能生成杀仍可出
  {
    out.D=[];
    for(const [t,c] of [["noIntentCost",kill("杀（普攻）","♠",{noIntentCost:true})],
      ["virtual",kill("杀（普攻）","♠",{virtual:true})],
      ["_skill",kill("机枪扫杀","♠",{_skill:true,noIntentCost:true,sweep:true})]]){
      const a=mk("eD",{intent:0,hand:[c]});battle([a]);
      out.D.push({t,canPlay:canPlay(a,c),move:choose(a)?.card?.name||null});
    }
  }
  // E 战术牌抢先（drawCards 68 分走 fallback 门槛）后仍继续出杀
  {
    const a=mk("eE",{intent:2,hand:[kill("杀（普攻）","♠"),kill("火杀","♥"),
      tactic("拆解","♣",{drawCards:2})]});battle([a]);
    const rows=[];
    for(let i=0;i<6;i++){
      const m=choose(a);rows.push({intent:a.intent,card:m?.card?.name||null,
        kill:m?.card?isKill(m.card):false});
      if(!m?.card||!m.target)break;
      if(isKill(m.card))a.intent=Math.max(0,a.intent-1);
      const idx=a.hand.indexOf(m.card);if(idx>=0)a.hand.splice(idx,1);
    }
    out.E=rows;
  }
  // F frozenSlash：有淫气也按既有口径不出实体杀
  {
    const a=mk("eF",{intent:2,frozenSlash:true,hand:[kill("杀（普攻）","♠")]});battle([a]);
    out.F={canPlay:canPlay(a,a.hand[0]),move:choose(a)?.card?.name||null};
  }
  // G 精华喷射补回 1 点淫气后继续出第二张杀
  {
    const a=mk("eG",{intent:1,hand:[kill("杀（普攻）","♠"),kill("火杀","♥")]});
    const th=mk("tG",{gender:"male",skills:[{name:"精华喷射"}],hand:[tactic("拆解","♥")]});
    battle([a,th]);const rows=[];
    const {L}=logOf(()=>{
      for(let i=0;i<3;i++){
        const m=choose(a);rows.push({intent:a.intent,card:m?.card?.name||null});
        if(!m?.card||!m.target)break;
        W.BattleSystem.useCard(W.state,a,m.target,m.card);
        rows[rows.length-1].postIntent=a.intent;
      }
    });
    out.G={rows,restore:L.filter(t=>/精华喷射|淫气消耗/.test(t))};
  }
  // H 上限加成态 intent=9：连出 4 张杀后仍剩 5 点，不提前停
  {
    const a=mk("eH",{intent:9,intentMaxBonus:8,
      hand:[kill("杀（普攻）","♠"),kill("火杀","♥"),kill("雷杀","♣"),kill("毒杀","♦")]});
    battle([a]);const rows=[];
    for(let i=0;i<6;i++){
      const m=choose(a);rows.push({intent:a.intent,card:m?.card?.name||null});
      if(!m?.card)break;
      if(isKill(m.card))a.intent=Math.max(0,a.intent-1);
      const idx=a.hand.indexOf(m.card);if(idx>=0)a.hand.splice(idx,1);
    }
    out.H=rows;
  }
  // I 真实 BattleAutoEnemy 端到端：3 点淫气连打 3 张杀牌
  {
    const a=mk("eI",{intent:3,hand:[kill("杀（普攻）","♠"),kill("火杀","♥"),
      kill("雷杀","♣")]});const f=foe("aI");battle([a],[f]);
    let nextAnim=1;
    const inst=W.BattleAutoEnemy({combat:W.BattleSystem,record:()=>{},
      wait:async()=>{},waitEffects:async()=>{},isCurrentState:()=>true,
      reactionPending:()=>false,visibleHand:u=>u.hand.filter(c=>!c._pendingDraw).length,
      isKillCard:isKill,nextAnim:()=>nextAnim++});
    const plays=[];
    const origPush=W.state.battle.animQueue.push;
    W.state.battle.animQueue.push=function(...es){
      const r=origPush.apply(this,es);
      for(const e of es)if(e.type==="enemyPlay"&&e.commit){
        plays.push({card:e.card?.name,intentBefore:a.intent});
        e.commit();plays[plays.length-1].intentAfter=a.intent;
        const i=this.indexOf(e);if(i>=0)this.splice(i,1);
      }
      return r;
    };
    await inst(W.state,a,null,null);
    out.I={plays,finalIntent:a.intent,hand:a.hand.length};
  }
  out.meta=document.querySelector('meta[name="game-build"]')?.content||"";
  return out;
})()`);

    ck("A 决策层：有 3 点淫气连出 3 张杀牌，淫气耗尽立即停止（不留第 4 张）",
      R.A.length === 4 && R.A.slice(0, 3).every((x, i) =>
        x.kill === true && x.intent === 3 - i && x.playableKills === 4 - i)
      && R.A[3].card === null && R.A[3].intent === 0 && R.A[3].playableKills === 0,
      R.A);
    ck("B 结算层：真实 useCard + spendIntent 扣 2 次淫气（2→1→0），第三次不再出杀",
      R.B.rows.length === 3 && R.B.rows[0].postIntent === 1
      && R.B.rows[1].postIntent === 0 && R.B.rows[2].card === null
      && R.B.spend.join("|") === "淫气消耗1点，剩余1。|淫气消耗1点，剩余0。"
      && R.B.hand === 0 && !R.B.nan, R.B);
    ck("C 淫气为 0：实体杀牌全部置灰、通用 AI 不返回杀牌（canPlay 单一真相源）",
      R.C.canPlay.every(x => x === false) && R.C.move === null, R.C);
    ck("D 既有例外：noIntentCost / virtual / 技能生成杀在淫气 0 时仍可出",
      R.D.every(x => x.canPlay === true && x.move !== null), R.D);
    ck("E 战术牌抢先后仍回到杀牌：拆解 → 杀（普攻）→ 火杀，淫气 2→1→0",
      R.E.length === 4 && R.E[0].card === "拆解" && !R.E[0].kill
      && R.E[1].kill && R.E[2].kill && R.E[3].card === null, R.E);
    ck("F frozenSlash：有淫气也按既有口径拦下实体杀",
      R.F.canPlay === false && R.F.move === null, R.F);
    ck("G 精华喷射补回 1 点淫气后，通用 AI 继续打出第二张杀牌",
      R.G.rows.length === 3 && R.G.rows[1].card === "火杀"
      && R.G.rows[1].intent === 1 && R.G.rows[1].postIntent === 0
      && R.G.restore.some(t => /精华喷射/.test(t)), R.G);
    ck("H 上限加成态 intent=9：连出 4 张杀后仍剩 5 点，不因基础上限 1 提前停",
      R.H.filter(x => x.card).length === 4 && R.H[4].intent === 5
      && R.H[4].card === null, R.H);
    ck("I 真实 autoEnemy 端到端：3 点淫气连打 3 张杀牌、每次扣 1 点、不空转",
      R.I.plays.length === 3 && R.I.plays.every((x, i) =>
        x.intentBefore === 3 - i && x.intentAfter === 2 - i)
      && R.I.finalIntent === 0 && R.I.hand === 0, R.I);
    ck("全程零 JS 错误", errs.length === 0, errs.slice(0, 3));
  } finally {
    await br.close();
  }
  console.log(`\n500 通用 AI 淫气连续出杀专项实机 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => {
  console.error("FATAL", e && e.stack);
  process.exit(1);
});
