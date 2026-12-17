// 499 专项：测试魔王城 4 只新普通怪的技能（真实 publish 浏览器、真实模块，不 mock 结算）
// 按「魔后的精奴·精华喷射 / 精灵忍者·替身术 / 龙人剑士·剑心 / 魅魔护士·打针」
// 四组逐项跑发动链、AI 决策、回合清理、上限口径、时停守卫与失败边界；
// 复现 489/490/491 四轮修复点并验证 498 后无回归。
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
  console.log(`${ok ? "OK" : "FAIL"} ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 320) : ""}`);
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

    const R = await page.evaluate(`(() => {
  const W=window, K=W.DemonCastleSkills, out={};
  const mk=(id,x={})=>Object.assign({id,name:id,uid:id,side:"enemy",hp:300,maxHp:400,
    stats:{magic:60,bloodlust:1},intent:0,hand:[],discard:[],consumed:[],skills:[],gender:"female"},x);
  const card=(name,suit,type)=>Object.assign({name,suit},type?{type}:{});
  function battle(es,as=[]){W.state.battle={allies:as,enemies:es,animQueue:[],discard:[],played:[],
    locked:false,phase:4,turn:1,roundNo:1};return W.state.battle;}
  function logs(fn){const L=[],o=W.BattleLog.add;W.BattleLog.add=(s,t)=>L.push(t);
    try{return {v:fn(),L}}finally{W.BattleLog.add=o;}}
  // ===== A 魔后的精奴·精华喷射 =====
  out.A=[];
  { const thrall=mk("thrall",{gender:"male",skills:[{name:"精华喷射"}],
      hand:[card("拆解","♥","tactic")]});
    const spender=mk("sp",{gender:"male",intent:1});
    battle([thrall,spender]);
    const r=logs(()=>K.afterIntentSpend(W.state,spender,1,()=>3));
    out.A.push({t:"A1 正常",spenderIntent:spender.intent,thrallHand:thrall.hand.length,
      discard:thrall.discard.length,log:r.L.filter(t=>/精华喷射/.test(t)),
      anim:W.state.battle.animQueue.length}); }
  { const thrall=mk("t2",{gender:"male",skills:[{name:"精华喷射"}],
      hand:[card("拆解","♥","tactic")]});
    const male=mk("m",{gender:"male"}),female=mk("f",{gender:"female"});
    battle([thrall,male,female]);
    K.afterIntentSpend(W.state,male,1,()=>3);
    out.A.push({t:"A2 女性存活≠男性",intent:male.intent,hand:thrall.hand.length}); }
  { const thrall=mk("t3",{gender:"male",skills:[{name:"精华喷射"}],
      hand:[card("拆解","♥","tactic")]});
    const sp=mk("s3",{gender:"male",intent:9,intentMaxBonus:8});
    battle([thrall,sp]);K.afterIntentSpend(W.state,sp,1,()=>9);
    out.A.push({t:"A3 9点加成态",intent:sp.intent,hand:thrall.hand.length}); }
  { const thrall=mk("t4",{gender:"male",skills:[{name:"精华喷射"}],hand:[]});
    const sp=mk("s4",{gender:"male"});battle([thrall,sp]);
    K.afterIntentSpend(W.state,thrall,1,()=>3);
    K.afterIntentSpend(W.state,sp,1,()=>3);
    out.A.push({t:"A4 自己消耗+无牌",thrallIntent:thrall.intent,
      spIntent:sp.intent,hand:thrall.hand.length}); }
  // ===== B 精灵忍者·替身术 =====
  out.B=[];
  const shapes=[
    ["实体牌",card("杀（普攻）","♠","slash")],
    ["虚拟牌",Object.assign(card("杀（普攻）","♠","slash"),{virtual:true})],
    ["技能载荷",{name:"魔王千影杀",type:"skill"}],
    ["障碍牌",{name:"束缚陷阱",type:"obstacle"}],
    ["generatedBySkill",{name:"杀（普攻）",generatedBySkill:true}],
  ];
  for(const [t,c] of shapes){
    const ninja=mk("ninja",{skills:[{name:"替身术"}],hand:[card("闪","♥","response")]});
    const foe=mk("foe",{side:"ally"});battle([ninja],[foe]);
    const ok=K.preventIncomingDamage(W.state,ninja,c,foe);
    out.B.push({t,ok,hand:ninja.hand.length,discard:ninja.discard.length,
      consumed:ninja.consumed.length});
  }
  { const ninja=mk("ninja2",{skills:[{name:"替身术"}],hand:[card("闪","♥","response")]});
    battle([ninja]);const old=W.MieryulaTimeStop?.isSkillDisabled;let ok;
    try{ if(W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled=()=>true;
      ok=K.preventIncomingDamage(W.state,ninja,card("杀（普攻）","♠","slash"),null); }
    finally{ if(W.MieryulaTimeStop) W.MieryulaTimeStop.isSkillDisabled=old; }
    out.B.push({t:"时停禁用",ok,hand:ninja.hand.length}); }
  // ===== C 龙人剑士·剑心 =====
  out.C=[];
  { const ds=mk("ds",{skills:[{name:"剑心"}],hand:[card("火杀","♥","slash")]});
    battle([ds]);const ok=K.useSkillCard(W.state,ds,ds,{demonCastleSwordHeart:true},{});
    out.C.push({t:"C1 发动+同色不可响应",ok,used:!!ds.usedSwordHeart,
      color:ds.swordHeartColor,same:K.swordHeartActive(ds,card("杀（普攻）","♦","slash")),
      diff:K.swordHeartActive(ds,card("杀（普攻）","♠","slash")),
      reveal:W.state.battle.animQueue.filter(e=>e.type==="revealCards").length,
      lines:W.state.battle.animQueue.filter(e=>e.type==="targetLine").length}); }
  { const ds=mk("ds2",{skills:[{name:"剑心"}],hand:[card("火杀","♥","slash")]});
    battle([ds]);K.useSkillCard(W.state,ds,ds,{demonCastleSwordHeart:true},{});
    const before={used:ds.usedSwordHeart,color:ds.swordHeartColor};
    K.useSkillCard(W.state,ds,ds,{demonCastleSwordHeart:true},{});
    const twice={used:ds.usedSwordHeart,color:ds.swordHeartColor};
    W.BattleTurnState?.resetBeginTurn?.(ds,W.state.battle,1);
    out.C.push({t:"C2 限一次+回合清零",before,twice,
      after:{used:ds.usedSwordHeart,color:ds.swordHeartColor}}); }
  { const ctx={slashTarget:()=>mk("f",{side:"ally"}),slashScore:()=>1},canPlay=()=>true;
    const mkDS=h=>mk("ds3",{ai:"dragon_swordsman",skills:[{name:"剑心"}],hand:h});
    let d=mkDS([card("火杀","♥","slash")]);battle([d]);
    const show=K.aiMove(W.state,d,[],[],[...d.hand],canPlay,ctx);
    d.usedSwordHeart=true;d.swordHeartColor="red";
    const same=K.aiMove(W.state,d,[],[mk("f",{side:"ally"})],[...d.hand],canPlay,ctx);
    const none=K.aiMove(W.state,d,[],[],[card("杀（普攻）","♠","slash")],canPlay,ctx);
    let e=mkDS([]);battle([e]);
    const empty=K.aiMove(W.state,e,[],[],[],canPlay,ctx);
    out.C.push({t:"C3 AI 四态",showCard:show?.card?.name,sameCard:same?.card?.name,
      noneStop:!!none&&none.card===null,emptyNull:empty===null}); }
  // ===== D 魅魔护士·打针 =====
  out.D=[];
  { const nurse=mk("n1",{skills:[{name:"打针"}],hand:[card("杀（普攻）","♠","slash")]});
    const hurt=mk("h1",{hp:100});battle([nurse,hurt]);const calls=[];
    const ok=K.useSkillCard(W.state,nurse,hurt,{demonCastleInjection:true},
      {specials:{healUnit:(s,a,u,c)=>calls.push({u:u.id,heal:c.heal})}});
    out.D.push({t:"D1 单体",ok,calls,hand:nurse.hand.length,discard:nurse.discard.length,
      used:!!nurse.usedInjection,lines:W.state.battle.animQueue.filter(e=>e.type==="targetLine").length}); }
  { const nurse=mk("n2",{skills:[{name:"打针"}],hand:[
      {name:"机枪扫杀",type:"slash",suit:"♠",sweep:true,targetless:true}]});
    const mate=mk("m2",{hp:100}),foe=mk("f2",{side:"ally",hp:100});
    battle([nurse,mate],[foe]);const calls=[];
    const ok=K.useSkillCard(W.state,nurse,foe,{demonCastleInjection:true},
      {specials:{healUnit:(s,a,u)=>calls.push(u.id)}});
    out.D.push({t:"D2 群体 target=敌方",ok,calls,hand:nurse.hand.length,
      zone:W.state.battle.animQueue.filter(e=>e.type==="targetLine"&&e.zoneLine).length}); }
  { const nurse=mk("n3",{skills:[{name:"打针"}],hand:[card("拆解","♥","tactic")]});
    battle([nurse]);
    const r=logs(()=>K.useSkillCard(W.state,nurse,null,{demonCastleInjection:true},{specials:{healUnit:()=>{}}}));
    const nurse2=mk("n4",{skills:[{name:"打针"}],hand:[card("杀（普攻）","♠","slash")]});
    const foe=mk("f3",{side:"ally",hp:100});battle([nurse2],[foe]);
    const r2=logs(()=>K.useSkillCard(W.state,nurse2,foe,{demonCastleInjection:true},{specials:{healUnit:()=>{}}}));
    out.D.push({t:"D3 失败边界",v:r.v,hand:nurse.hand.length,used:!!nurse.usedInjection,
      v2:r2.v,hand2:nurse2.hand.length,used2:!!nurse2.usedInjection,
      log:r.L.concat(r2.L).filter(t=>/打针/.test(t))}); }
  { const nurse=mk("n5",{ai:"succubus_nurse",skills:[{name:"打针"}],
      hand:[card("杀（普攻）","♠","slash")]});
    const full=mk("f4",{hp:400});battle([nurse,full]);
    const no=K.aiMove(W.state,nurse,[full],[],[...nurse.hand],()=>true,{});
    const hurt=mk("h4",{hp:100});
    const yes=K.aiMove(W.state,nurse,[hurt],[],[...nurse.hand],()=>true,{});
    out.D.push({t:"D4 AI 满血/不满血",fullNull:no===null,
      hurtCard:yes?.card?.name,hurtTarget:yes?.target?.id}); }
  // ===== 数据表接线 =====
  const D=W.GameDataDemonCastleEnemies||{};
  out.data={};
  const list=Array.isArray(D)?D:[].concat(...Object.values(D).filter(Array.isArray));
  out.data.names=list.map(x=>x.name);
  out.data.skills=list.map(x=>(x.skills||[]).map(k=>k.name).join("/"));
  out.data.meta=document.querySelector('meta[name="game-build"]')?.content||"";
  return out;
})()`);

    for (const A of R.A) {
      if (A.t === "A1 正常")
        ck("A1 精华喷射：消耗淫气后弃 1 牌、回 1 点淫气、战报与动画齐",
          A.spenderIntent === 2 && A.thrallHand === 0 && A.discard === 1
          && A.log.length === 1 && A.anim >= 1, A);
      else if (A.t === "A2 女性存活≠男性")
        ck("A2 精华喷射：女性存活时不照顾男性消耗者（AI 逻辑）",
          A.intent === 0 && A.hand === 1, A);
      else if (A.t === "A3 9点加成态")
        ck("A3 精华喷射：上限加成态只增不减、不砍回 1 点",
          A.intent === 9 && A.hand === 0, A);
      else
        ck("A4 精华喷射：自己消耗 / 无牌可弃均不发动",
          A.thrallIntent === 0 && A.spIntent === 0 && A.hand === 0, A);
    }
    for (const B of R.B) {
      if (B.t === "实体牌" || B.t === "虚拟牌" || B.t === "障碍牌")
        ck(`B ${B.t}：替身术弃 1 牌防止伤害`,
          B.ok === true && B.hand === 0 && B.discard === 1 && B.consumed === 0, B);
      else if (B.t === "技能载荷" || B.t === "generatedBySkill")
        ck(`B ${B.t}：非实体/虚拟牌载荷不触发、不弃牌`,
          B.ok === false && B.hand === 1 && B.discard === 0, B);
      else
        ck("B 时停禁用：替身术不发动、不弃牌", B.ok === false && B.hand === 1, B);
    }
    for (const C of R.C) {
      if (C.t === "C1 发动+同色不可响应")
        ck("C1 剑心：展示有颜色牌、本回合同色不可响应、异色正常、478 表现齐",
          C.ok === true && C.used === true && C.color === "red"
          && C.same === true && C.diff === false && C.reveal === 1 && C.lines >= 1, C);
      else if (C.t === "C2 限一次+回合清零")
        ck("C2 剑心：出牌阶段限一次、回合开始清零「本回合」同色",
          C.before.used === true && C.twice.color === "red"
          && C.after.used === false && C.after.color === null, C);
      else
        ck("C3 剑心 AI：先展示、只打同色、无同色停止出牌、无可展示交回默认 AI",
          C.showCard === "剑心" && C.sameCard === "火杀"
          && C.noneStop === true && C.emptyNull === true, C);
    }
    for (const D of R.D) {
      if (D.t === "D1 单体")
        ck("D1 打针：弃实体【杀】按魔力值 60 走统一治疗链、限一次、指向线",
          D.ok === true && D.calls.length === 1 && D.calls[0].heal === 60
          && D.hand === 0 && D.discard === 1 && D.used === true && D.lines >= 1, D);
      else if (D.t === "D2 群体 target=敌方")
        ck("D2 打针：群杀改全体恢复、target 为敌方也成立、公共区指向线",
          D.ok === true && D.calls.join() === "n2,m2" && D.hand === 0
          && D.zone === 1, D);
      else if (D.t === "D3 失败边界")
        ck("D3 打针：无实体杀 / 单体无合法目标都不弃牌、不消耗限一次、不治疗",
          D.v === true && D.v2 === true && D.hand === 1 && D.hand2 === 1
          && !D.used && !D.used2 && D.log.length === 2, D);
      else
        ck("D4 打针 AI：满血不发动、对不满血我方角色发动",
          D.fullNull === true && D.hurtCard === "打针" && D.hurtTarget === "h4", D);
    }
    ck("数据表 4 只新怪与 4 个技能全部接线",
      ["魔后的精奴", "精灵忍者", "龙人剑士", "魅魔护士"].every(n => R.data.names.includes(n))
      && ["精华喷射", "替身术", "剑心", "打针"].every(n =>
        R.data.skills.some(s => s.includes(n))), R.data);
    ck("全程零 JS 错误", errs.length === 0, errs.slice(0, 3));
  } finally {
    await br.close();
  }
  console.log(`\n499 四技能专项实机 通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => {
  console.error("FATAL", e && e.stack);
  process.exit(1);
});
