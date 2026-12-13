// 477 技能图标飞行 + 指向线全量补齐 · 真实浏览器实机
// A 台词单一挂点全技能覆盖；B 无目标成对事件；C 升级 / 去重 / 推断 / 豁免；
// D 真实点技能链；E 334 G1 实体牌口径；F 383 纪律；G 零 JS 错误。
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH
  || "/data/workspace/.pw-browsers";
const path = require("path");
const { chromium } = require("playwright");
const { startRegressionBattle, collectErrors } =
  require(path.join(__dirname, "..", "tests", "helpers", "preview-game.js"));

let pass = 0, fail = 0;
const T = (name, ok, extra) => {
  if (ok) pass += 1; else fail += 1;
  console.log(`${ok ? "✅" : "❌"} ${name}` + (ok ? "" : `  ← ${JSON.stringify(extra || {})}`));
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = collectErrors(page);
  try {
    await startRegressionBattle(page);
    // A 台词挂点：全库技能发动名逐个真实调 BattleLines.skill
    const A = await page.evaluate(async (names) => {
      const W = window, st = W.state, b = st.battle, actor = b.allies[0], out = [];
      const origSkills = actor.skills, origCast = W.BattleTargetLine.cast;
      W.__477OrigSkills = origSkills;
      for (const name of names) {
        b.animQueue = []; b.pendingTargetUid = null; b.pendingTargetUids = null;
        b.played = []; actor.skills = [{ name, type: "active", icon: "⚔️" }];
        // 台词系统会触发 render，动画队列随后被正常消费；在 cast 推入瞬间抓快照。
        let snap = null, pushed = 0;
        W.BattleTargetLine.cast = (...args) => {
          const ret = origCast(...args);
          const e = b.animQueue.find(x => x.type === "targetLine");
          if (e) snap = { zone: !!e.zoneLine, icon: e.icon || null,
            html: !!e.iconHtml, cast: e.castName || null };
          pushed = b.animQueue.filter(x => x.type === "targetLine").length;
          return ret;
        };
        W.BattleLines.skill(st, actor, name, null);
        W.BattleTargetLine.cast = origCast;
        out.push({ name, ok: !!snap, zone: !!snap?.zone, icon: snap?.icon || null,
          html: !!snap?.html, cast: snap?.cast || null, n: pushed });
      }
      actor.skills = origSkills;
      return { total: names.length, rows: out };
    }, (() => {
      const fs = require("fs"), p = require("path");
      const SRC = p.join(__dirname, "..", "src", "original");
      const set = new Set();
      for (const f of fs.readdirSync(SRC).filter(x => x.endsWith(".js")
        && x !== "update-notice-recent.js")) {
        const s = fs.readFileSync(p.join(SRC, f), "utf8");
        for (const m of s.matchAll(/BattleLines\??\.skill\??\(\s*([^;]{0,300}?)\)\s*;/g)) {
          const q = m[1].match(/"([^"]+)"/g) || [];
          if (q.length) set.add(q[q.length - 1].replace(/"/g, ""));
        }
      }
      return [...set];
    })());
    const badA = A.rows.filter(r => !r.ok || !r.icon || !r.html || r.cast !== r.name || r.n !== 1);
    T("A1 全库技能发动台词名逐个真实触发都补上「指向线 + 图标」且只一条",
      A.total >= 90 && badA.length === 0, { total: A.total, bad: badA.slice(0, 5) });
    T("A2 无目标台词一律是公共区成对事件（zoneLine 带图标）",
      A.rows.length >= 90 && A.rows.every(r => r.zone === true), A.rows.slice(0, 2));

    // A3/A4 无台词的主动技能卡 / 饰品技能卡：走 334 record 挂点也必带图标
    const AD = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle,
        actor = b.allies[0], target = b.enemies.find(x => x.hp > 0),
        T = W.BattleTargetLine;
      const row = (name, extra) => {
        b.animQueue = []; b.pendingTargetUid = null; b.pendingTargetUids = null;
        b.played = [];
        const ok = T.record(st, actor, target, { name, type: "tactic",
          _skill: true, skillName: name, ...extra });
        const e = b.animQueue.find(x => x.type === "targetLine");
        return { name, ok, icon: e?.icon || null, html: !!e?.iconHtml,
          kind: e?.iconKind || null, n: b.animQueue.filter(
            x => x.type === "targetLine").length };
      };
      const defs = (W.CharacterSkillAccess?.definitions || []).map(d => d.name);
      const relics = (W.RelicSystem?.all(st) || [])
        .filter(r => r.skillType === "active").map(r => r.name);
      return { defs: defs.map(n => row(n, {})),
        relics: relics.map(n => row(n, { _relicSkill: true })) };
    });
    const badAD = [...AD.defs, ...AD.relics].filter(r =>
      !r.ok || !r.icon || !r.html || !r.kind || r.n !== 1);
    T("A3 全库技能定义 + 全部 active 饰品技能卡经 record 也各带一条图标线",
      AD.defs.length >= 30 && AD.relics.length >= 5 && badAD.length === 0,
      { defs: AD.defs.length, relics: AD.relics.length, bad: badAD.slice(0, 5) });


    // B 无目标技能牌真实 playCard → 事件 + handler 真播线和图标
    const B = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, u = b.allies[0], U = W.BattleEffectUtils;
      b.animQueue = []; b.locked = false; b.pendingTargetUid = null;
      b.pendingTargetUids = null; b.selectedSkillCard = null; b.selectedCardIndex = 0;
      b.played = []; W.__skillIconFlights = [];
      const sc = { name: "尸鬼术血墙", type: "skill", _skill: true,
        skillName: "尸鬼术血墙", targetless: true, noIntentCost: true };
      b.selectedSkillCard = sc; u.hand = [sc]; b.activeUid = u.uid;
      b.phase = 4; b.locked = false;
      await W.BattleEffectPlay.playCard(st, () => true, () => {}, () => {}, () => {}, () => true);
      const e = b.animQueue.find(x => x.type === "targetLine");
      const seen = { setLine: 0, icons: 0, cards: 0 };
      const o = U.setLine;
      U.setLine = (...a) => { seen.setLine++; return o?.(...a); };
      const obs = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
        if (n.nodeType !== 1) return;
        if (n.classList?.contains("skill-icon-flight")) seen.icons++;
        if (n.classList?.contains("flying-card")) seen.cards++;
      })));
      obs.observe(document.body, { childList: true });
      await W.BattleEffectTargetLine(U).targetLine(st, e, () => {}, () => true);
      obs.disconnect(); U.setLine = o;
      return { ev: e ? { zone: !!e.zoneLine, icon: e.icon, cast: e.castName,
        hold: e.holdMs } : null, seen, flights: W.__skillIconFlights.slice(),
        leftover: document.querySelectorAll(".skill-icon-flight").length };
    });
    T("B1 无目标技能牌推出 zoneLine 事件（图标字段齐全）",
      !!B.ev && B.ev.zone === true && !!B.ev.icon
      && B.ev.cast === "尸鬼术血墙" && !!B.ev.hold, B.ev);
    T("B2 handler 真画出指向线 + 真飞图标，且零 .flying-card 牌面",
      B.seen.setLine === 1 && B.seen.icons === 1 && B.seen.cards === 0
      && B.flights.length === 1 && B.leftover === 0, B);

    // C cast / mark 升级、去重、推断目标、附属豁免
    const C = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, u = b.allies[0],
        f = b.enemies.find(x => x.hp > 0), T = W.BattleTargetLine, R = {};
      const reset = () => { b.animQueue = []; b.played = [];
        b.pendingTargetUid = null; b.pendingTargetUids = null; };
      reset(); u.skills = [{ name: "热血契约", type: "active", icon: "⚔️" }];
      R.cast = T.cast(st, u, "热血契约", null);
      R.afterCast = b.animQueue.length;
      R.upgrade = T.mark(st, u, f, "热血契约");
      R.upEv = b.animQueue.find(e => e.type === "targetLine");
      R.afterUpgrade = b.animQueue.length;
      R.dup = T.cast(st, u, "热血契约", null);
      reset(); b.pendingTargetUid = f.uid;
      R.infer = T.cast(st, u, "热血契约", null);
      R.inferEv = b.animQueue.find(e => e.type === "targetLine");
      reset(); b.played = [{ name: "杀（普攻）", type: "slash" }];
      b.animQueue = [{ type: "discardBatch" }];
      R.attached = T.cast(st, u, "战斗之勇", null);
      R.attachedLines = b.animQueue.filter(e => e.type === "targetLine").length;
      reset();
      R.revenge = T.cast(st, u, "以牙还牙", f);
      R.revengeEv = b.animQueue.find(e => e.type === "targetLine");
      return R;
    });
    T("C1 待播公共区事件被有目标 mark 升级成指向目标的唯一一条线",
      C.cast === true && C.afterCast === 1 && C.upgrade === true
      && C.afterUpgrade === 1 && C.upEv?.zoneLine === false
      && C.upEv?.targetUid != null && !!C.upEv?.icon,
      { ev: C.upEv, n: C.afterUpgrade });
    T("C2 同发动者重复 cast 不叠第二条", C.dup === false);
    T("C3 台词无 target 时按选目标态推断真实目标",
      C.infer === true && C.inferEv?.targetUid != null
      && C.inferEv?.zoneLine === false, C.inferEv);
    T("C4 实体牌出牌链内附属台词豁免、带 target 的反制台词仍补线",
      C.attached === false && C.attachedLines === 0
      && C.revenge === true && C.revengeEv?.targetUid != null,
      { attached: C.attached, revenge: C.revenge });

    // D 真实点技能按钮链（不直接调 handler）
    const D = await page.evaluate(async () => {
      const W = window, st = W.state, b = st.battle, ally = b.allies[0];
      // 前序台词挂点触发的 targetLine 事件仍在动画队列里播，等它收敛再点技能。
      const settle = async () => {
        for (let i = 0; i < 12 && (W.BattleEffects?.animating
          || b.animQueue?.length); i++)
          await new Promise(r => setTimeout(r, 120));
      };
      await settle();
      ally.skills = W.__477OrigSkills;
      b.selectedSkillCard = null; b.selectedCardIndex = null;
      b.pendingTargetUid = null; b.pendingTargetUids = null;
      b.animQueue = []; b.played = [];
      b.activeUid = ally.uid; b.phase = 4; b.locked = false;
      ally.hp = ally.maxHp = 300; ally.intent = 9;
      ally.hand = [{ name: "杀（普攻）", type: "slash", suit: "♥", scale: "attack" }];
      W.render?.();
      const list = W.UICommon.skillsOf(ally)
        .map((s, i) => ({ s, i })).filter(x => x.s.type === "active");
      const rows = [];
      const origCast = W.BattleTargetLine.cast;
      let hooks = [], castCalls = 0;
      W.BattleTargetLine.cast = (...args) => {
        castCalls++;
        const before = b.animQueue.length;
        const ret = origCast(...args);
        const e = b.animQueue.slice(before).find(x => x.type === "targetLine");
        if (e) hooks.push({ name: e.castName || null, icon: e.icon || null,
          zone: !!e.zoneLine, card: e.cardName || null });
        return ret;
      };
      for (const { s, i } of list.slice(0, 3)) {
        b.selectedCardIndex = null; b.selectedSkillCard = null;
        b.pendingTargetUid = null; b.pendingTargetUids = null;
        b.locked = false; b.animQueue = []; b.played = [];
        ally.intent = 9; ally.hp = ally.maxHp = 300;
        ally.hand = [{ name: "杀（普攻）", type: "slash", suit: "♥", scale: "attack" }];
        await settle();
        W.__skillIconFlights = []; hooks = []; castCalls = 0;
        const ok = W.BattleSystem.selectSkill(st, i);
        if (!ok) { rows.push({ name: s.name, select: false }); continue; }
        const card = b.selectedSkillCard;
        if (!card?.targetless && !card?.allyTarget) {
          const foe = b.enemies.find(u => u.hp > 0);
          if (foe) W.BattleSystem.chooseTarget(st, foe.uid);
        }
        try {
          await W.BattleEffects.play(st, () => W.BattleSystem.playSelectedCard(st));
        } catch (e) { rows.push({ name: s.name, err: e.message }); continue; }
        await new Promise(r => setTimeout(r, 520));
        rows.push({ name: s.name, hooks: hooks.slice(),
          ok: hooks.length === 1 && !!hooks[0].icon
            && hooks[0].name === s.name,
          n: hooks.length, castCalls, flights: W.__skillIconFlights.length });
        b.animQueue = []; W.BattleEffects?.cancel?.(st); W.render?.();
      }
      W.BattleTargetLine.cast = origCast;
      return { count: list.length, rows };
    });
    T("D1 真实点技能按钮链每次发动都有且仅有一条带图标的成对事件",
      D.count >= 1 && D.rows.length >= 1
      && D.rows.every(r => r.ok && r.n === 1 && r.flights >= 1), D);
    T("D2 真实链无 JS 异常", D.rows.every(r => !r.err && r.select !== false), D.rows);

    // E 334 G1 口径 + 383 纪律
    const E = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle;
      b.animQueue = []; b.played = []; b.locked = false; b.phase = 4; b.turn = 3;
      const a = b.allies[0], e = b.enemies[0];
      a.hp = 300; e.hp = 300; a.intent = 5;
      a.skills = [{ name: "战斗之勇", type: "passive", icon: "⭐" }];
      W.BattleSystem.useCard(st, a, e,
        { name: "杀（普攻）", type: "slash", noIntentCost: true });
      return { n: b.animQueue.filter(x => x.type === "targetLine").length,
        skillFlight: !!W.BattleEffectCardDOM?.stripSkillFlightCards };
    });
    T("E1 普通实体【杀】不产生 targetLine（334 G1 口径，飞牌动画负责）",
      E.n === 0, E);
    T("E2 383 纪律：技能牌牌面不飞、出牌区过滤仍在", E.skillFlight, E);

    // A4~A7 · 478 规则：动态派生武器 / 台词别名豁免 / 电磁反制真实链 / 规则章节
    const AR = await page.evaluate(() => {
      const W = window, st = W.state, b = st.battle, a = b.allies[0],
        foe = b.enemies.find(u => u.hp > 0), T = W.BattleTargetLine;
      const origWeapon = a.mannyWeapon, origSkills = a.skills;
      const clean = () => { b.animQueue = []; b.pendingTargetUid = null;
        b.pendingTargetUids = null; b.played = []; };
      // A4 曼妮四种重火器：MannySkills.skills 动态派生技能放行 hasSkill
      const weapons = [["ak47", "刺刀AK47"], ["barrett", "巴特雷"],
        ["cannon", "反坦克炮"], ["flamer", "聚焦喷火器"]];
      const derived = weapons.map(([id, name]) => {
        clean(); a.mannyWeapon = id;
        W.BattleLines.skill(st, a, name, null);
        const e = b.animQueue.find(x => x.type === "targetLine");
        return { name, ok: !!e, icon: e?.icon || null,
          cast: e?.castName || null,
          n: b.animQueue.filter(x => x.type === "targetLine").length };
      });
      // A5 台词别名（技能发动流程中的对白）按规则豁免，不重复画线
      a.mannyWeapon = null;
      const aliases = ["半魅魔精华回应", "半魅魔血治疗", "梦想真理成功",
        "梦想真理失败", "梦想真理揭露", "梦想真理亲子"];
      const exempt = aliases.map(name => {
        clean();
        W.BattleLines.skill(st, a, name, null);
        return { name, n: b.animQueue.filter(x => x.type === "targetLine").length };
      });
      // A6 电磁反制装置：真实 afterDamage 伤害链补 mark（target → 伤害来源）
      clean();
      const bull = { uid: "e478", side: "enemy", ai: "mechanical_bull_king",
        hp: 100, maxHp: 270, stats: { attack: 16 }, annihilationMode: true,
        skills: [], statuses: [], hand: [], discard: [],
        deck: [{ suit: "♠", name: "判定" }] };
      b.enemies.push(bull);
      let electro;
      try {
        W.EnemySkills.afterDamage(st, a, bull,
          { name: "杀（普攻）", type: "slash" }, 5, () => {});
        const e = b.animQueue.find(x => x.type === "targetLine");
        electro = e ? { uid: e.uid, targetUid: e.targetUid,
          icon: e.icon || null, cast: e.castName || null,
          card: e.cardName || null, n: b.animQueue.filter(
            x => x.type === "targetLine").length } : { none: true };
      } catch (err) { electro = { err: err.message }; }
      bull.hp = 0;
      b.enemies = b.enemies.filter(u => u !== bull);
      // A7 规则章节在运行时公告数据里可见
      const chapter = (W.UpdateNoticeRules || [])
        .find(c => c.title === "技能发动表现");
      const rules = chapter ? { title: chapter.title,
        items: chapter.items.length,
        hasPair: chapter.items.some(x => x.includes("一条指向线")
          && x.includes("技能图标飞行")),
        hasFace: chapter.items.some(x => x.includes("不飞牌面")),
        hasExempt: chapter.items.some(x => x.includes("不重复画线")) } : null;
      clean();
      W.BattleEffects?.cancel?.(st);
      a.mannyWeapon = origWeapon; a.skills = origSkills;
      return { derived, exempt, electro, rules, allyUid: a.uid };
    });
    T("A4 曼妮 4 种动态派生重火器台词都经 hasSkill 补上成对事件",
      AR.derived.length === 4 && AR.derived.every(r =>
        r.ok && !!r.icon && r.cast === r.name && r.n === 1), AR.derived);
    T("A5 技能流程对白别名按规则豁免、不重复画线",
      AR.exempt.length === 6 && AR.exempt.every(r => r.n === 0), AR.exempt);
    T("A6 电磁反制装置真实伤害链补出指向伤害来源的唯一一条图标线",
      !!AR.electro && !AR.electro.none && !AR.electro.err
      && AR.electro.uid === "e478"
      && AR.electro.targetUid === AR.allyUid
      && !!AR.electro.icon && AR.electro.n === 1, AR.electro);
    await page.addScriptTag({ path: path.join(__dirname, "..", "src",
      "original", "update-notice-rules.js") });
    const chapterLive = await page.evaluate(() => {
      const c = (window.UpdateNoticeRules || [])
        .find(x => x.title === "技能发动表现");
      return c ? { items: c.items.length,
        hasPair: c.items.some(x => x.includes("一条指向线")
          && x.includes("技能图标飞行")),
        hasFace: c.items.some(x => x.includes("不飞牌面")),
        hasExempt: c.items.some(x => x.includes("不重复画线")) } : null;
    });
    T("A7 规则说明章节「技能发动表现」4 条在真实浏览器公告数据里可见",
      !!chapterLive && chapterLive.items === 4
      && chapterLive.hasPair && chapterLive.hasFace && chapterLive.hasExempt,
      { chapterLive, inBattleScene: AR.rules });

    T("G1 全程零 JS 错误", errors.length === 0, errors.slice(0, 3));
  } finally { await browser.close(); }
  console.log(`\n477 技能图标飞行 + 指向线全量补齐 · 实机  通过 ${pass} / ${pass + fail}`);
  if (fail) process.exit(1);
})().catch(e => { console.error("FATAL", e.stack); process.exit(1); });
