// 383 技能牌飞牌动画删除 · 真实浏览器回归
//   A 技能牌三种形态判据；B 主动技能发动零技能牌飞行；
//   C 回合回收 trailExit 不飞技能牌、实体牌照飞；D 消耗/回收显式守卫；
//   E 实体牌飞牌动画仍在；F 指向线（点击目标 + targetLine 事件）仍在；
//   G 零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle, collectErrors } =
  require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, total = 0;
const T = (name, cond, extra) => {
  total += 1; if (cond) pass += 1;
  console.log(`${cond ? "✅" : "❌"} ${name}` + (cond ? "" : `  ← ${JSON.stringify(extra || {})}`));
  return !!cond;
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  try {
    await startRegressionBattle(page);
    const hook = await page.evaluate(() => {
      window.__flightCards = [];
      const meta = card => ({
        name: card?.name || "", skillName: card?.skillName || "",
        _skill: !!card?._skill, virtual: !!card?.virtual,
        convertedFrom: card?.convertedFrom || "", type: card?.type || "",
        skill: !!window.BattleEffectCardDOM?.isSkillFlightCard?.(card),
      });
      ["front", "back"].forEach(key => {
        const orig = window.BattleEffectCardDOM[key];
        window.BattleEffectCardDOM[key] = function (card, ...rest) {
          window.__flightCards.push({ key, ...meta(card) });
          return orig.call(this, card, ...rest);
        };
      });
      return { hooked: true };
    });
    T("A0 飞行 DOM 创建点已挂钩", hook.hooked, hook);

    const judge = await page.evaluate(() => {
      const D = window.BattleEffectCardDOM;
      const skillA = { name: "偶像之吻", type: "tactic", _skill: true, skillName: "偶像之吻", idolKiss: true };
      const skillB = { name: "偶像之吻", type: "tactic", skillName: "偶像之吻" }; // clean 后的出牌区快照
      const skillC = { name: "星光拔刀斩", type: "skill", ignoreResponse: true }; // AI 纯技能载荷
      const virtualKill = { name: "杀（普攻）", type: "slash", virtual: true, _skill: true };
      const converted = { name: "刺杀", type: "slash", convertedFrom: "杀", _skill: true };
      const normal = { name: "杀（普攻）", type: "slash", suit: "♠" };
      return {
        skillA: D.isSkillFlightCard(skillA), skillB: D.isSkillFlightCard(skillB),
        skillC: D.isSkillFlightCard(skillC), virtualKill: D.isSkillFlightCard(virtualKill),
        converted: D.isSkillFlightCard(converted), normal: D.isSkillFlightCard(normal),
        strip: (() => {
          const r = D.stripSkillFlightCards({ cards: [normal, skillA, skillB], count: 3, extra: 1 });
          return { cards: r.cards.length, count: r.count, extra: r.extra };
        })(),
      };
    });
    T("A1 技能栏牌 / 快照 / type:skill 三种形态都判为技能牌",
      judge.skillA && judge.skillB && judge.skillC, judge);
    T("A2 虚拟杀、转换牌、普通实体牌不误判（仍可飞牌）",
      !judge.virtualKill && !judge.converted && !judge.normal, judge);
    T("A3 批量过滤只剔技能牌并同步收窄 count",
      judge.strip.cards === 1 && judge.strip.count === 1 && judge.strip.extra === 1, judge.strip);

    // B 真实发动玩家主动技能，技能牌零飞行
    const skills = await page.evaluate(async () => {
      const st = window.state, b = st.battle, ally = b.allies[0];
      b.activeUid = ally.uid; b.phase = 4; b.locked = false;
      b.animQueue = []; ally.intent = 9; ally.hp = ally.maxHp = 300;
      const list = window.UICommon.skillsOf(ally)
        .map((s, i) => ({ s, i })).filter(x => x.s.type === "active");
      const fired = [];
      for (const { s, i } of list) {
        window.__flightCards.length = 0;
        b.selectedCardIndex = null; b.selectedSkillCard = null;
        b.pendingTargetUid = null; b.pendingTargetUids = null;
        b.locked = false; b.animQueue = [];
        ally.hand = [{ name: "杀（普攻）", type: "slash", suit: "♥", scale: "attack" }];
        const ok = window.BattleSystem.selectSkill(st, i);
        if (!ok) { fired.push({ name: s.name, select: false }); continue; }
        const card = b.selectedSkillCard;
        if (!card?.targetless && !card?.allyTarget) {
          const foe = b.enemies.find(u => u.hp > 0);
          if (foe) window.BattleSystem.chooseTarget(st, foe.uid);
        }
        try {
          await window.BattleEffects.play(st, () => window.BattleSystem.playSelectedCard(st));
        } catch (e) { fired.push({ name: s.name, err: e.message }); continue; }
        // 477：技能发动线 + 图标飞行排在虚拟牌动画之前，等整段成对动画播完
        // 再验收「技能生成的虚拟牌飞牌表现未被误删」（383 纪律本身未变）。
        await new Promise(r => setTimeout(r, 1400));
        fired.push({ name: s.name, card: card?.name,
          skill: !!window.BattleEffectCardDOM.isSkillFlightCard(card),
          flights: window.__flightCards.length,
          skillFlights: window.__flightCards.filter(x => x.skill).length });
        b.animQueue = []; window.BattleEffects?.cancel?.(st); window.render?.();
      }
      return { count: list.length, fired };
    });
    T("B1 全部主动技能都成功发动", skills.count >= 1
      && skills.fired.every(x => !x.select && !x.err), skills);
    // 技能牌本身零飞行；技能效果生成的虚拟 / 实体牌（如「狂风绝息斩」依次
    // 使用的杀）不是技能牌，飞牌表现按原样保留。
    T("B2 技能牌发动时零技能牌飞行",
      skills.fired.every(x => x.skillFlights === 0), skills);
    T("B3 技能生成的虚拟牌飞牌表现未被误删",
      skills.fired.some(x => x.flights > 0 && x.skillFlights === 0), skills);

    // C 回合回收：played 同时含技能牌与实体牌，trailExit 只飞实体牌
    const trail = await page.evaluate(async () => {
      const st = window.state, b = st.battle;
      b.animQueue = [];
      b.played = [
        { name: "偶像之吻", type: "tactic", skillName: "偶像之吻",
          _playedByName: b.allies[0].name, _playedAction: "发动了",
          _destinationPile: "discard", _destinationSide: "ally" },
        { name: "杀（普攻）", type: "slash", suit: "♠",
          _playedByName: b.allies[0].name, _playedAction: "使用了",
          _destinationPile: "discard", _destinationSide: "ally" },
      ];
      window.BattleCardAnimationEvents.queueTurnTrailExit(b, b.allies.concat(b.enemies));
      const evt = b.animQueue.find(e => e.type === "trailExit");
      window.__flightCards.length = 0;
      if (evt) await window.BattleEffectHandlers.trailExit(evt, () => {}, () => true);
      return {
        entries: evt?.entries?.length || 0,
        names: (evt?.entries || []).map(e => e.card?.name),
        flights: window.__flightCards.length,
        skillFlights: window.__flightCards.filter(x => x.skill).length,
        flyingNames: window.__flightCards.map(x => x.name),
      };
    });
    T("C1 trailExit 事件只收实体牌，不含技能牌", trail.entries === 1
      && trail.names[0] === "杀（普攻）", trail);
    T("C2 回收动画实体照飞、技能牌零飞行",
      trail.flights >= 1 && trail.skillFlights === 0, trail);

    // D burnCard 显式守卫：技能牌不飞，实体牌飞
    const burn = await page.evaluate(async () => {
      const st = window.state, b = st.battle;
      const skill = { name: "星光拔刀斩", type: "skill", _playedByName: b.allies[0].name };
      const normal = { name: "杀（普攻）", type: "slash", suit: "♠" };
      window.__flightCards.length = 0;
      await window.BattleEffectHandlers.burnCard(st, { card: skill, uid: b.allies[0].uid,
        side: "ally" }, () => {}, () => true);
      const skillFlights = window.__flightCards.length;
      window.__flightCards.length = 0;
      await window.BattleEffectHandlers.burnCard(st, { card: normal, uid: b.allies[0].uid,
        side: "ally" }, () => {}, () => true);
      return { skillFlights, normalFlights: window.__flightCards.length };
    });
    T("D1 消耗动画：技能牌零飞行、实体牌照飞",
      burn.skillFlights === 0 && burn.normalFlights >= 1, burn);

    // E 实体牌出牌飞牌动画仍在
    const play = await page.evaluate(async () => {
      const st = window.state, b = st.battle, ally = b.allies[0];
      b.activeUid = ally.uid; b.phase = 4; b.locked = false; b.animQueue = [];
      b.selectedSkillCard = null; b.selectedCardIndex = null;
      ally.intent = 9; ally.hp = ally.maxHp = 300;
      ally.hand = [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }];
      b.selectedCardIndex = 0;
      window.__flightCards.length = 0;
      await window.BattleEffects.play(st, () => window.BattleSystem.playSelectedCard(st));
      await new Promise(r => setTimeout(r, 400));
      return { flights: window.__flightCards.length,
        names: window.__flightCards.map(x => x.name) };
    });
    T("E1 实体杀牌飞牌动画保留", play.flights >= 1, play);

    // F 指向线仍在：选目标画线 + 结算层 targetLine 事件
    const line = await page.evaluate(() => {
      const st = window.state, b = st.battle, ally = b.allies[0];
      b.activeUid = ally.uid; b.phase = 4; b.locked = false;
      b.selectedCardIndex = null; b.selectedSkillCard = null;
      b.pendingTargetUid = null; b.animQueue = [];
      ally.hand = [{ name: "杀（普攻）", type: "slash", suit: "♠", scale: "attack" }];
      window.BattleSystem.selectCard(st, 0);
      const foe = b.enemies.find(u => u.hp > 0);
      window.BattleEffects.choose(st, foe.uid);
      const visible = !!document.querySelector(".target-line.show");
      const before = b.animQueue.length;
      const target = b.allies.concat(b.enemies).find(u => u.uid === foe.uid);
      window.BattleTargetLine?.mark?.(st, ally, target, "383 指向线复查");
      const marked = b.animQueue.slice(before).some(e => e.type === "targetLine");
      window.BattleEffects.clearTarget?.(st);
      return { visible, marked };
    });
    T("F1 点击目标仍画指向线", line.visible, line);
    T("F2 技能/虚拟牌结算层 targetLine 事件仍在", line.marked, line);

    T("G1 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } catch (e) {
    console.error("383 实机异常", e.stack);
    T("FATAL 未抛异常", false, { message: e.message });
  } finally {
    await browser.close();
  }
  console.log(`383 技能牌飞牌删除 · 实机  通过 ${pass} / ${total}`);
  if (pass !== total) process.exit(1);
})();
