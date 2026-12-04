// 379 指向线浏览器实机：真实 publish bundle + 真实战斗 DOM。
// 口径：取消悬停预览线与群体选中态预览线；只保留「点击 / 拖放指定目标后」的指向线。
// 覆盖：全库卡牌选中态 / hover / 点击 / 切换 / 多选 / 自我目标 / 取消 /
//       群体与技能出牌目标线资产保留 / 零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/repo/.playwright-browsers";
require("./repository-toolchain");
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle } = require(
  path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, fail = 0;
const check = (name, ok, extra = "") => {
  if (ok) { pass += 1; console.log(`✅ ${name}${extra ? " — " + extra : ""}`); }
  else { fail += 1; console.log(`❌ ${name}${extra ? " — " + extra : ""}`); }
};

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await startRegressionBattle(page);

  // 页面内公共探针：线图元 / 终点几何 / 状态快照
  await page.evaluate(() => {
    const W = window;
    W.__tl = {
      lineEls: () => [...document.querySelectorAll(".target-line.show")]
        .concat([...document.querySelectorAll(".target-line.aoe-line.show")])
        .filter((el, i, arr) => arr.indexOf(el) === i),
      centers: () => {
        const out = {};
        document.querySelectorAll(".unit[data-target] .unit-art").forEach(art => {
          const r = art.getBoundingClientRect();
          out[art.closest("[data-target]").dataset.target] =
            { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        });
        return out;
      },
      ends: () => W.__tl.lineEls().map(el => {
        const left = parseFloat(el.style.left) || 0, top = parseFloat(el.style.top) || 0;
        const width = parseFloat(el.style.width) || 0;
        const m = /rotate\(([-0-9.]+)rad\)/.exec(el.style.transform || "");
        const ang = m ? parseFloat(m[1]) : 0;
        const x = left + width * Math.cos(ang), y = top + width * Math.sin(ang);
        const cs = W.__tl.centers();
        let best = null, bd = 1e9;
        for (const [uid, c] of Object.entries(cs)) {
          const d = Math.hypot(c.x - x, c.y - y);
          if (d < bd) { bd = d; best = uid; }
        }
        return { uid: bd <= 45 ? best : null, dist: Math.round(bd),
          enemy: el.classList.contains("enemy-line"),
          from: { x: Math.round(left), y: Math.round(top) } };
      }),
      // 380：指向线的起点（style.left/top）应落在行动者头像中心
      originOk: (lines, uid, tol = 6) => {
        const c = W.__tl.centers()[uid];
        return !!c && lines.length > 0 && lines.every(l =>
          Math.hypot((l.from?.x ?? 1e9) - c.x, (l.from?.y ?? 1e9) - c.y) <= tol);
      },
      snap: () => ({ lines: W.__tl.ends(),
        pending: W.state.battle?.pendingTargetUid ?? null,
        pendings: W.state.battle?.pendingTargetUids ?? null,
        chosen: [...document.querySelectorAll(".chosen-target[data-target]")]
          .map(el => el.dataset.target) }),
      clear: () => {
        const b = W.state.battle;
        b.pendingTargetUid = null; b.pendingTargetUids = null;
        b.comboPartnerUid = null; b.mantisExtraPickable = false;
        W.BattleEffectUtils.hideLine();
        document.querySelectorAll(".chosen-target")
          .forEach(el => el.classList.remove("chosen-target"));
      },
      // 选中一张真实牌并走完整 render → sync
      select: (name, card) => {
        const W2 = window, b = W2.state.battle, actor = W2.BattleSystem.active(b);
        const c = card || W2.CardUtils.fromEntity(name || "杀（普攻）",
          { suit: "♠", virtual: false });
        actor.hand = [c];
        actor.intent = 9;
        b.selectedCardIndex = 0; b.selectedSkillCard = null;
        b.pendingTargetUid = null; b.pendingTargetUids = null;
        b.comboPartnerUid = null; b.mantisExtraPickable = false;
        b.locked = false; b.phase = 4; b.activeUid = actor.uid;
        W2.BattleEffectUtils.hideLine();
        try { W2.render(); } catch (_) {}
        W2.BattleEffects.sync(W2.state);
        return { selected: !!document.querySelector(".play-card.selected, .skill.selected"),
          card: c.name };
      },
    };
  });

  const env = await page.evaluate(() => ({
    baseLine: !!document.querySelector(".target-line:not(.aoe-line)"),
    units: document.querySelectorAll(".unit[data-target]").length,
    enemies: window.state.battle.enemies.map(u => u.uid),
    allies: window.state.battle.allies.map(u => u.uid),
    hoverBinds: [...document.querySelectorAll(".unit[data-target] .unit-art")]
      .filter(a => a.onpointerenter || a.onpointerleave).length,
    bindExport: Object.keys(window.BattleActionTargetBindings || {}),
    hasSync: typeof window.BattleEffects.sync,
    hasChoose: typeof window.BattleEffects.choose,
  }));
  check("01 环境：真实战斗 DOM / 目标线基准元素 / choose·sync 齐备",
    env.baseLine && env.units >= 3 && env.enemies.length >= 2
    && env.hasSync === "function" && env.hasChoose === "function",
    JSON.stringify(env));
  check("02 所有单位头像均无 pointerenter / pointerleave 绑定",
    env.hoverBinds === 0
    && JSON.stringify(env.bindExport) === JSON.stringify(["bindTargetActions"]),
    `hover绑定 ${env.hoverBinds} / 导出 ${JSON.stringify(env.bindExport)}`);

  const e0 = env.enemies[0], e1 = env.enemies[1];

  // ---------- 选中态：全库卡牌（含 5 张群体牌 + 技能卡）一律不画线 ----------
  const selection = await page.evaluate(() => {
    const W = window, G = W.GameDataCards || {}, out = [];
    const FLAGS = ["targetless", "sweep", "allTargets", "allyTarget", "bloodPact",
      "elranaBag", "armyOrder", "elranaHeal", "idolKiss", "crazyShooting",
      "demonPoker", "succubusFork", "assassinLatex", "pakikiGlove",
      "mariaHonorBlessing", "supportChoice", "comboAttack", "borrowSlash",
      "soulChain", "discardTarget", "stealCard", "statusKey", "mimicVoice",
      "speedAssault", "extract", "magicBullet", "demonInvasion", "aoeLineShown"];
    // 全库卡牌按「名称 + 关键标记」去重（baseDeck / eliteCards / cardCodex 三表）
    const seen = new Map();
    for (const list of [G.cardCodex, G.baseDeck, G.eliteCards])
      for (const c of (list || [])) if (c && c.name) {
        const key = c.name + "|" + FLAGS.filter(k => c[k]).join(",");
        if (!seen.has(key)) seen.set(key, c);
      }
    const test = (label, card) => {
      const r = W.__tl.select(null, card);
      const s = W.__tl.snap();
      const sel = [...document.querySelectorAll(".unit[data-target].selectable-target")];
      let hoverLines = 0, hoverUid = null;
      if (sel.length) {
        const art = sel[0].querySelector(".unit-art");
        art?.dispatchEvent(new PointerEvent("pointerenter", { bubbles: false }));
        art?.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
        hoverLines = W.__tl.snap().lines.length;
        hoverUid = sel[0].dataset.target;
      }
      // 点击指定敌方目标：能成功指定的卡必须立刻出现 1 条指向该目标的线
      const enemyUid = sel.find(el => W.state.battle.enemies
        .some(u => u.uid === el.dataset.target && u.hp > 0))?.dataset.target
        || W.state.battle.enemies.find(u => u.hp > 0)?.uid || null;
      const actorUid = W.BattleSystem.active(W.state.battle)?.uid;
      let clickOk = false, clickLines = 0, clickEnd = null, originOk = false,
        clickFrom = null;
      if (enemyUid) {
        clickOk = W.BattleEffects.choose(W.state, enemyUid);
        const c = W.__tl.snap();
        clickLines = c.lines.length;
        clickEnd = c.lines[0]?.uid || null;
        clickFrom = c.lines[0]?.from || null;
        originOk = W.__tl.originOk(c.lines, actorUid);
      }
      out.push({ label, card: r.card, selected: r.selected,
        lines: s.lines.length, pending: s.pending, hoverLines, hoverUid,
        clickOk, clickLines, clickEnd, clickTarget: enemyUid,
        originOk, clickFrom });
      W.__tl.clear();
    };
    for (const c of seen.values()) test("全库:" + c.name,
      Object.assign({}, c, { suit: c.suit || "♠" }));
    const groupNames = [...new Set([...seen.values()]
      .filter(c => c.targetless && (c.sweep || c.allTargets
        || c.demonInvasion || c.aoeLineShown)).map(c => c.name))];
    return { rows: out, groupNames, totalInstances:
      (G.cardCodex || []).length + (G.baseDeck || []).length + (G.eliteCards || []).length };
  });
  const badSelection = selection.rows.filter(r =>
    r.lines > 0 || r.pending || r.hoverLines > 0);
  check("03 全库卡牌（三表去重）选中态与悬停态零线，pending 未预置",
    selection.rows.length >= 50 && badSelection.length === 0
    && selection.rows.filter(r => r.selected).length >= selection.rows.length - 2,
    `${selection.rows.length} 唯一定义 / ${selection.totalInstances} 实例，异常 ${JSON.stringify(badSelection.slice(0, 3))}`);
  const clickedRows = selection.rows.filter(r => r.clickOk);
  const badClick = clickedRows.filter(r =>
    r.clickLines !== 1 || r.clickEnd !== r.clickTarget);
  check("03b 全库中凡能成功指定目标的卡，点击后都恰好 1 条指向该目标的线",
    clickedRows.length >= 15 && badClick.length === 0,
    `可指定 ${clickedRows.length} 张，异常 ${JSON.stringify(badClick.slice(0, 3))}`);
  const badOrigin = clickedRows.filter(r => !r.originOk);
  check("03c 380 全库起点：所有点击后的指向线均从行动者自己头像中心起",
    badOrigin.length === 0, `异常 ${JSON.stringify(badOrigin.slice(0, 3))}`);
  check("04 5 张「选中即画全体线」的群体牌已归入零线集合",
    ["机枪扫杀", "流星杀", "枪林弹雨", "魔王军入侵", "大乱杀"]
      .every(n => selection.groupNames.includes(n))
    && selection.rows.filter(r => selection.groupNames.includes(r.label.slice(3)))
      .every(r => r.lines === 0 && r.hoverLines === 0),
    selection.groupNames.join("/"));

  // ---------- hover：真实派发 pointerenter / pointerleave 后仍零线 ----------
  const hoverRes = await page.evaluate(e0 => {
    const W = window;
    W.__tl.select(); // 选中普通杀
    const before = W.__tl.snap();
    const art = document.querySelector(`.unit[data-target="${e0}"] .unit-art`);
    art?.dispatchEvent(new PointerEvent("pointerenter", { bubbles: false }));
    art?.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
    const during = W.__tl.snap();
    art?.dispatchEvent(new PointerEvent("pointerleave", { bubbles: false }));
    art?.dispatchEvent(new PointerEvent("pointerout", { bubbles: true }));
    const after = W.__tl.snap();
    W.__tl.clear();
    return { before: before.lines.length, during: during.lines.length,
      after: after.lines.length, pendingDuring: during.pending };
  }, e0);
  check("05 悬停头像不再预览画线（pointerenter/over/leave/out 全程 0 线）",
    hoverRes.before === 0 && hoverRes.during === 0 && hoverRes.after === 0
    && hoverRes.pendingDuring === null, JSON.stringify(hoverRes));

  // ---------- 点击指定目标后：指向线出现且终点正确 ----------
  const clicked = await page.evaluate(({ e0, e1 }) => {
    const W = window;
    W.__tl.select();
    const ok0 = W.BattleEffects.choose(W.state, e0);
    const first = W.__tl.snap();
    // 鼠标移开后指向线应保持（三国杀口径：已指定的目标）
    const art = document.querySelector(`.unit[data-target="${e0}"] .unit-art`);
    art?.dispatchEvent(new PointerEvent("pointerleave", { bubbles: false }));
    const afterLeave = W.__tl.snap();
    const ok1 = W.BattleEffects.choose(W.state, e1);
    const second = W.__tl.snap();
    const actorUid = W.BattleSystem.active(W.state.battle)?.uid;
    // 380：起点必须是行动者头像，且明显不是选中的手牌图标
    const actorCenter = W.__tl.centers()[actorUid];
    const cardEl = document.querySelector(".play-card.selected, .skill.selected");
    const cr = cardEl?.getBoundingClientRect();
    const cardCenter = cr ? { x: cr.left + cr.width / 2, y: cr.top + cr.height / 2 } : null;
    const origins = {
      first: W.__tl.originOk(first.lines, actorUid),
      leave: W.__tl.originOk(afterLeave.lines, actorUid),
      second: W.__tl.originOk(second.lines, actorUid),
      actorCenter, cardCenter,
      cardDist: cardCenter && actorCenter
        ? Math.round(Math.hypot(cardCenter.x - actorCenter.x,
          cardCenter.y - actorCenter.y)) : null,
      from: first.lines[0]?.from || null,
    };
    W.__tl.clear();
    return { ok0, ok1, first, afterLeave, second, origins };
  }, { e0, e1 });
  check("06 chooseTarget 指定第 1 个目标 → 1 条指向线且终点是该目标、起点是自己头像",
    clicked.ok0 === true && clicked.first.lines.length === 1
    && clicked.first.lines[0].uid === e0
    && clicked.first.pending === e0 && clicked.origins.first,
    JSON.stringify(clicked.first.lines));
  check("06b 380 起点不是选中的手牌图标（牌面与头像中心明显分离）",
    clicked.origins.cardDist !== null && clicked.origins.cardDist > 20
    && clicked.origins.from !== null,
    `牌面距头像 ${clicked.origins.cardDist}px / 起点 ${JSON.stringify(clicked.origins.from)}`);
  check("07 移开鼠标后指向线保持（不再随 hover 收线），起点仍是自己头像",
    clicked.afterLeave.lines.length === 1
    && clicked.afterLeave.lines[0].uid === e0 && clicked.origins.leave,
    JSON.stringify(clicked.afterLeave.lines));
  check("08 切换目标 → 仍 1 条线且终点更新为新目标、起点不变",
    clicked.ok1 === true && clicked.second.lines.length === 1
    && clicked.second.lines[0].uid === e1 && clicked.origins.second,
    JSON.stringify(clicked.second));

  // ---------- 多选态 / 自我目标 / 取消选择 ----------
  const multi = await page.evaluate(({ e0, e1 }) => {
    const W = window, b = W.state.battle;
    W.__tl.select();
    b.mantisExtraPickable = true;
    b.pendingTargetUids = [e0, e1];
    b.pendingTargetUid = e0;
    W.BattleEffects.sync(W.state);
    const two = W.__tl.snap();
    const twoOrigin = W.__tl.originOk(two.lines,
      W.BattleSystem.active(b)?.uid);
    // 自我目标（疯狂射击等 15 个 target:"self"）：不得连回自己头像
    W.__tl.clear();
    const actor = W.BattleSystem.active(b);
    b.pendingTargetUid = actor.uid;
    W.BattleEffects.sync(W.state);
    const self = W.__tl.snap();
    // 取消选择
    W.__tl.clear();
    W.BattleEffects.clearTarget(W.state);
    const cleared = W.__tl.snap();
    return { two, twoOrigin, self, cleared, actorUid: actor.uid };
  }, { e0, e1 });
  check("09 多选态：指定 2 个目标画 2 条指向线，终点一一对应且都从自己头像起",
    multi.two.lines.length === 2 && multi.twoOrigin
    && [e0, e1].every(uid => multi.two.lines.some(l => l.uid === uid)),
    JSON.stringify(multi.two.lines));
  check("10 自我目标技能不画指向自己的线",
    multi.self.lines.length === 0 && multi.self.pending === multi.actorUid,
    JSON.stringify(multi.self));
  check("11 取消选择后指向线收起、pending 清空",
    multi.cleared.lines.length === 0 && multi.cleared.pending === null
    && multi.cleared.chosen.length === 0, JSON.stringify(multi.cleared));

  // ---------- 出牌 / 技能发动的目标线资产完整保留 ----------
  const assets = await page.evaluate(() => {
    const W = window, b = W.state.battle, actor = W.BattleSystem.active(b);
    const foes = b.enemies.filter(u => u.hp > 0);
    const group = W.BattleEffectPlay.groupTargetUids(actor,
      { name: "机枪扫杀", type: "slash", sweep: true, targetless: true },
      null, b, foes);
    // 真实发动目标线事件（334/373 资产）
    b.animQueue = [];
    const rec = W.BattleTargetLine.record(W.state, actor, foes[0],
      { name: "测试技能", type: "tactic", _skill: true, skillName: "测试技能" });
    const events = (b.animQueue || []).filter(e => e.type === "targetLine");
    // 群体飞牌线 DOM 能力
    W.BattleEffectUtils.hideLine();
    const cs = W.__tl.centers();
    W.BattleEffectUtils.setLines({ x: 600, y: 700 },
      foes.map(u => cs[u.uid]).filter(Boolean), true, false);
    const flightLines = W.__tl.snap().lines;
    W.BattleEffectUtils.hideLine();
    b.animQueue = [];
    return { group, foes: foes.map(u => u.uid), rec, events: events.length,
      flightLines: flightLines.length,
      hasMark: typeof W.BattleTargetLine.mark,
      hasFx: typeof W.BattleEffectTargetLine };
  });
  check("12 出牌路径仍绘制全体目标线（groupTargetUids 覆盖全部存活敌方）",
    assets.foes.length > 0 && assets.foes.every(u => assets.group.includes(u)),
    JSON.stringify({ foes: assets.foes, group: assets.group }));
  check("13 群体飞牌线 DOM 仍可一次画多条",
    assets.flightLines === assets.foes.length, `飞行线 ${assets.flightLines}`);
  check("14 334/373 技能发动目标线仍在（record / mark / 动画事件处理器）",
    assets.events >= 1 && assets.hasMark === "function"
    && assets.hasFx === "function", JSON.stringify(assets));

  // DOM 真实点击链路仍绑定（不因删 hover 而丢失 onclick）
  const onclick = await page.evaluate(() =>
    [...document.querySelectorAll(".unit[data-target]")]
      .filter(el => typeof el.onclick === "function").length);
  check("15 所有目标头像仍保留点击指定目标的 onclick 绑定",
    onclick >= 3, `onclick ${onclick} 个`);

  check("16 全程零 JS 错误", errors.length === 0, errors.slice(0, 3).join(" | "));
  console.log(`\n379/380 指向线（取消悬停预览 / 只保留已指定目标的指向线 / 起点为行动者头像）浏览器实机  通过 ${pass} / ${pass + fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error("FATAL", e); process.exit(2); });
