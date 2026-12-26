// 675/676 用户稿校正护栏：①【暗影奇袭】时机只留「出牌阶段」、完整效果描述保留、无限发动、没有黑牌
// 发动不了，限次与机制说明不写进描述 ②技能名改回【淫气改造】③对男角色快乐属性伤害。
// 静态契约 + VM 真实执行 + REVERT 反向矩阵。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const S = path.join(ROOT, "src", "original");
const read = f => fs.readFileSync(f, "utf8");
const has = (s, x) => s.includes(x);
const REVERT = process.env.REVERT || "";
const INJECTS = require("./check-675-injects.js");
const f = {
  besta: read(path.join(S, "data-demon-castle-besta.js")),
  bestaSkills: read(path.join(S, "demon-castle-besta-skills.js")),
  bestaEffects: read(path.join(S, "demon-castle-besta-card-effects.js")),
  bestaAI: read(path.join(S, "demon-castle-besta-ai.js")),
  once: read(path.join(S, "skill-once-per-turn.js")),
  chars: read(path.join(S, "data-new-characters.js")),
  lineData: read(path.join(S, "new-character-line-data.js")),
  noa: read(path.join(S, "noa-side-effect-skills.js")),
  docs: read(path.join(ROOT, "docs", "03-角色与角色技能.txt")),
  repair: read(path.join(S, "store-merged-skills-repair.js")),
  catalog: read(path.join(ROOT, "tools", "qa-test-catalog.js")),
  audit475: read(path.join(ROOT, "tools", "check-475-memory-test-audit.js")),
  html: read(path.join(ROOT, "publish", "index.html")),
  pkg: read(path.join(ROOT, "electron-entry", "package.json")),
  notice: read(path.join(S, "update-notice-recent.js")),
};
if (REVERT) {
  if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  INJECTS[REVERT](f);
}
let pass = 0; const red = [];
const check = (name, ok, note) => {
  if (ok) { pass += 1; console.log(`✅ ${name}`); }
  else { red.push(name.slice(0, 2)); console.log(`❌ ${name}${note !== undefined ? "  ← " + JSON.stringify(note).slice(0, 420) : ""}`); }
};

// ---------- A1 暗影奇袭公开口径 ----------
check("A1 暗影奇袭时机只留「出牌阶段」四字、原有完整效果描述保留，限次/机制说明不进描述",
  has(f.besta, 'text: "出牌阶段，你可以指定一名有手牌的敌方角色，弃置一张黑色牌，然后弃置该目标角色两张牌。",')
  && !/限X次|X为|无限发动|没有黑牌发动不了/.test(
    (f.besta.match(/\{ name: "暗影奇袭"[^\n]*text: "([^"]*)"/) || [])[1] || "")
  && has(f.besta, "优先发动暗影奇袭，有黑牌就发动；")
  && !has(f.besta, "有牌就发动")
  && !/无限发动|没有黑牌发动不了/.test(f.besta));
// ---------- A2 四处实现同源 ----------
check("A2 无限发动四处同源：无 limit 闸门、raidReady 只认黑牌、代价牌按花色、AI 无限次优先",
  has(f.bestaSkills, "return visible(actor).some(black);")
  && !/shadowRaidUses \|\| 0\) < limit|shadowRaidLimit = visible/.test(f.bestaSkills)
  && has(f.bestaSkills, "unit.shadowRaidUses = 0;")
  && !/shadowRaidLimit|raidPending/.test(f.bestaAI)
  && has(f.bestaAI, "!S().visible(actor).some(S().black) && setup")
  && has(f.bestaEffects, "const cost = visible(actor).find(black);")
  && has(f.bestaEffects, "弃置1张黑色牌，不消耗淫气")
  && has(f.once, "676 起出牌阶段无限发动、无黑牌发动不了"));
// ---------- A3 技能名改回 ----------
const legacy = (() => {
  const src = fs.readdirSync(S).filter(n => n.endsWith(".js"));
  const bad = src.filter(n => read(path.join(S, n)).includes("魅力改造"));
  return { bad, count: bad.reduce((n, file) => n + (read(path.join(S, file)).match(/魅力改造/g) || []).length, 0) };
})();
check("A3 技能名改回【淫气改造】：数据表/台词表/docs/旧档迁移一致，全库无魅力改造残留、无改名迁移常量",
  has(f.chars, 'name: "淫气改造", type: "passive", icon: "⭐"')
  && has(f.chars, 'role: "淫气改造者"')
  && has(f.lineData, '"淫气改造": "全部！全部进来！！"')
  && has(f.docs, "1. 淫气改造（锁定技）")
  && has(f.repair, 'unit.skipPlayReason = "淫气改造";')
  && !has(f.repair, "LEGACY_CHARM_NAME")
  && legacy.count === 0, legacy);
// ---------- A4 快乐属性伤害 ----------
check("A4 淫气改造结束阶段伤害改为快乐属性：pleasure 载荷 + 敏感翻倍单一真相源 + 描述/评价/docs 同步",
  has(f.noa, 'magicDamage: true, damageTypes: ["pleasure"], skipCriticalFx: true,')
  && has(f.noa, "window.TenriPakikiCore?.pleasureAmount?.(state, target, base) ?? base;")
  && has(f.noa, "pleasureAmount(target, amount)")
  && has(f.noa, "各造成${amount}点快乐属性伤害")
  && has(f.chars, "各造成等同于你攻击力的快乐属性伤害；")
  && has(f.chars, "各造成等同于攻击力的快乐属性伤害")
  && has(f.docs, "各造成等同于你攻击力的快乐属性伤害；")
  && has(f.docs, "各造成等同于攻击力的快乐属性伤害")
  && has(f.noa, "noaMaleHit: true"));
// ---------- A5 VM 真实执行 ----------
const vmRes = (() => {
  try {
    // ① 暗影奇袭：零黑牌不能发动；补黑牌后连续发动（无限发动，无 X 闸门）
    const box = { console, Object, Array, Math, Set, Map, JSON, window: {} };
    box.window.window = box.window;
    vm.createContext(box);
    vm.runInContext(`
      window.BattleLog = { add: (s,t) => LOGS.push(t) };
      window.BattleLines = { skill: () => {} };
      window.BattleCards = { put: (b,u,c) => PILE.push(c), putMany: (b,u,cs) => PILE.push(...cs) };
      window.CardUtils = { canRespondTo: (p,c) => c?.type === "response" };
      window.MieryulaTimeStop = { isSkillDisabled: () => false };
    `, box);
    const LOGS = [], PILE = []; box.LOGS = LOGS; box.PILE = PILE;
    vm.runInContext(f.bestaSkills, box, { filename: "besta-skills.js" });
    vm.runInContext(f.bestaEffects, box, { filename: "besta-effects.js" });
    const raidRes = vm.runInContext(`(() => {
      const S = window.DemonCastleBestaSkills, W = window;
      const K = suit => ({ name: "杀（普攻）", suit, type: "slash" });
      const actor = { uid:"e0", side:"enemy", name:"破灭者贝丝妲", ai:"breaker_besta",
        hp:1300, intent:2, stats:{ magic:77 }, hand:[K("♥"),K("♦")],
        skills:[{name:"混沌之力"},{name:"暗影奇袭"},{name:"深渊之手"}] };
      const target = { uid:"a0", side:"ally", name:"玩家", hp:100,
        hand:Array(20).fill("♥").map(K) };
      const state = { battle:{ turn:1, animQueue:[], activeUid:"e0",
        allies:[target], enemies:[actor] } };
      W.state = state;
      S.playPhaseStart(state, actor);
      const noBlack = { ready:S.raidReady(actor), can:S.canShadowRaid(state,actor,target),
        ok:S.shadowRaid(state,actor,target,{name:"暗影奇袭",type:"skill",shadowRaid:true}),
        uses:actor.shadowRaidUses, limit:actor.shadowRaidLimit };
      actor.hand.push(K("♠"),K("♣"),K("♠"));
      const ready = S.raidReady(actor), uses=[];
      for (let i=0;i<6;i++) {
        if (!S.canShadowRaid(state,actor,target)) break;
        S.shadowRaid(state,actor,target,{name:"暗影奇袭",type:"skill",shadowRaid:true});
        uses.push(actor.shadowRaidUses);
      }
      return { noBlack, ready, uses, limit:actor.shadowRaidLimit,
        hand:actor.hand.map(c=>c.suit), targetHand:target.hand.length, intent:actor.intent,
        costSuits:PILE.filter(c=>c.suit==="♠"||c.suit==="♣").map(c=>c.suit),
        log:LOGS.filter(t=>/发动暗影奇袭/.test(t)).join(" | ") };
    })()`, box);
    // ② 淫气改造：快乐载荷 + 敏感翻倍
    const nb = { console, Object, Array, Math, Set, Map, JSON,
      window: { BattleLines: { skill: () => {} },
        BattleLog: { add: (s, t) => (s.log ||= []).push(t) },
        BattleTargetLine: { mark: () => {} },
        BattleReactionQueue: { damageAction: (a, t, amt, src, card) => ({ kind:"damage",
          actorUid:a.uid, targetUid:t.uid, amount:amt, source:src, card }),
          enqueue: (s, acts) => { (s.battle.reactionQueue ||= []).push(...acts); return true; },
          flush: (s, dmg) => { s.battle.reactionQueue.forEach(a => dmg(s,
            s.battle.allies.find(u => u.uid === a.targetUid), a.amount, a.source,
            s.battle.allies[0], a.card)); s.battle.reactionQueue = []; } },
        TenriPakikiCore: { pleasureAmount: (s, u, base) => {
          const x = (u?.pakikiSensitive || 0) > 0 ? base * 2 : base;
          (s.log ||= []).push("敏感翻倍:" + x); return x; } },
        GameData: { characters: [{ id: "noa", stats: { handLimit: 4 } }] } } };
    nb.window.window = nb.window;
    vm.createContext(nb);
    vm.runInContext(f.noa, nb, { filename: "noa-side-effect-skills.js" });
    const noaRes = vm.runInContext(`(() => {
      const N = window.NoaSideEffectSkills, W = window;
      const mk = (uid, gender, sensitive) => ({ uid, ref:"x", gender, side:"ally",
        hp:100, name:uid, hand:[], stats:{ attack:6, bloodlust:1, handLimit:4 },
        ...(sensitive ? { pakikiSensitive:2 } : {}) });
      const noa = mk("noa","female",false); noa.ref = "noa";
      noa.skills = [{ name:"淫气改造", type:"passive" }];
      const m1 = mk("m1","male",false), m2 = mk("m2","male",true);
      const st = { battle:{ allies:[noa,m1,m2], enemies:[], turn:1, phase:4 }, log:[] };
      W.state = st;
      const seen = [];
      N.endTurn(st, noa, { damage: (s,t,amt,src,actor,card) => seen.push({
        uid:t.uid, amt, src, types:card?.damageTypes, magic:card?.magicDamage,
        mark:card?.noaMaleHit }) });
      return { seen, log:st.log.join(" | "), x:N.intentMaxBonus(noa) };
    })()`, nb);
    return { raid: raidRes, noa: noaRes };
  } catch (e) { return { err: String(e.message || e) }; }
})();
check("A5 VM 真实执行：零黑牌全链静默、补 3 黑牌连发 3 次（无限发动）、弃黑牌；快乐载荷含 pleasure、敏感者翻倍",
  vmRes.raid?.noBlack?.ready === false && vmRes.raid?.noBlack?.can === false
  && vmRes.raid?.noBlack?.ok === false && vmRes.raid?.noBlack?.uses === 0
  && vmRes.raid?.ready === true && vmRes.raid?.uses.join() === "1,2,3"
  && vmRes.raid?.limit === undefined
  && vmRes.raid?.hand.join() === "♥,♦" && vmRes.raid?.costSuits.join() === "♠,♣,♠"
  && vmRes.raid?.targetHand === 14 && vmRes.raid?.intent === 2
  && /本回合第3次/.test(vmRes.raid?.log || "")
  && vmRes.noa?.seen?.length === 2
  && vmRes.noa.seen.every(d => d.types?.includes("pleasure") && d.magic === true && d.mark === true)
  && vmRes.noa.seen[0].amt === 6 && vmRes.noa.seen[1].amt === 12
  && /快乐属性伤害/.test(vmRes.noa?.log || ""), vmRes);
// ---------- A6 登记与红线 ----------
check("A6 catalog 675 三项 / 475 计数同源 / 版本戳两处互校 / 公告 1 期 1 条 / 行数红线",
  has(f.catalog, '"check-675-user-corrections.js",')
  && has(f.catalog, '"check-675-injects.js",')
  && has(f.catalog, '"test-675-user-corrections-live.js",')
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && (() => { const a = (f.html.match(/20260915-(\d+)/) || [])[1] || "",
    b = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
    return !!a && a === b && Number(a) >= 752; })()
  && (f.notice.match(/title: "/g) || []).length === 1 && has(f.notice, "【新副本内容】")
  && [f.bestaSkills, f.bestaEffects, f.bestaAI, f.noa]
    .every(x => x.split(/\r?\n/).length <= 189));

console.log(`\n675 用户稿校正护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
