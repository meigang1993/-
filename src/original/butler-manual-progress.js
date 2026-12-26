window.ButlerManualProgress = (() => {
  const BUTLER_NAME = "凯瑟琳";
  // 400 复查 · 316 安全拆分：成果记录（feats/valid/key/has/record/legacy/doneDiffs）
  // 整体搬到 butler-manual-feats.js，本文件只做严格转发聚合。
  // 装配缺失时显式抛错而非 || {} 兜底：兜底会让讨伐/通关记录静默不落盘。
  const F = window.ButlerManualFeats;
  if (!F || typeof F.feats !== "function") {
    throw new Error("butler-manual-progress: 缺少子模块 ButlerManualFeats");
  }
  const { DIFFS } = F;
  // 等级上限跟随成长模块，避免手册与成长表各自硬编码（631 起 30 级由 character-progression.js 提供）。
  const maxLevel = () => Math.floor(Number(window.CharacterProgression?.maxLevel)) || 25;

  function missions() {
    // devLocked 副本不进手册：入口锁着时无目标可完成；去掉标记后自动纳入。338 起研究所已去掉 devLocked，作为第 5 个正式副本纳入（自有怪物池，无重名）。
    return (window.GameData?.missions || []).filter(m => m?.kind === "dungeon" && !m?.devLocked);
  }
  function enemiesOf(missionId, type) {
    const group = window.GameData?.enemies?.[missionId];
    if (!Array.isArray(group)) return [];
    return group.filter(e => e?.type === type);
  }
  function difficulties() {
    return DIFFS.map(id => ({ id, name: window.GameData?.difficulties?.[id]?.name || id }));
  }

  function recordBattle(state, defeatedIds, difficulty) {
    const diff = DIFFS.includes(difficulty) ? difficulty : "normal";
    const ids = Array.isArray(defeatedIds) ? defeatedIds : [];
    let added = 0;
    missions().forEach(m => {
      ["boss", "elite"].forEach(kind => {
        enemiesOf(m.id, kind).forEach(e => {
          if (ids.includes(e.id) && F.record(state, kind, e.id, diff)) added += 1;
        });
      });
    });
    return added;
  }
  function recordClear(state, missionId, difficulty) {
    const diff = DIFFS.includes(difficulty) ? difficulty : "normal";
    return F.record(state, "clear", missionId, diff);
  }

  function bossGroups(state) {
    return missions().map(m => ({
      id: m.id, name: m.name,
      list: enemiesOf(m.id, "boss").map(e => ({
        id: e.id, name: e.name,
        diffs: difficulties().map(d => ({ ...d, done: F.doneDiffs(state, "boss", e.id).includes(d.id) })),
      })),
    })).filter(g => g.list.length);
  }
  function eliteGroups(state) {
    return missions().map(m => ({
      id: m.id, name: m.name,
      list: enemiesOf(m.id, "elite").map(e => ({
        id: e.id, name: e.name,
        diffs: difficulties().map(d => ({ ...d, done: F.doneDiffs(state, "elite", e.id).includes(d.id) })),
      })),
    })).filter(g => g.list.length);
  }
  // 以角色模板为基准列出全部可培养魅魔：未解锁的也要占位（灰剪影），
  // 保证「已满级 X / 总数」的分母恒为全部可培养角色（当前 41），而不是随解锁进度增长。
  // 458：伊万迪入表后分母 37 → 38；677：达尔格力斯/虚龙剑/切尔西入表 38 → 41，
  // 羁绊任务池与管家手册「魅魔目标」均按 GameData.characters 模板自动纳入。
  function heroList(state) {
    const cap = maxLevel();
    const chars = Array.isArray(state?.chars) ? state.chars : [];
    const byId = new Map(chars.filter(c => c && c.id).map(c => [c.id, c]));
    const tpls = Array.isArray(window.GameData?.characters) ? window.GameData.characters : [];
    const ids = tpls.map(t => t.id);
    // 存档里比模板多出的角色（旧档等）也要列出，避免条目丢失
    chars.forEach(c => { if (c?.id && !ids.includes(c.id)) ids.push(c.id); });
    return ids.map(id => {
      const tpl = tpls.find(x => x.id === id) || byId.get(id) || {};
      const c = byId.get(id);
      const level = c ? Math.max(0, Math.floor(Number(c.level) || 0)) : 0;
      return {
        id, name: tpl.name || c?.name || id, level, maxed: level >= cap,
        unlocked: !!c && !c.locked, art: tpl.avatar || tpl.art || "", face: tpl.face || "?",
      };
    });
  }
  // 新手引导首战并入「探索目标」，作为该页签的第一条。
  // 只有真正打完首战才计完成：Onboarding.complete 在首战奖励确认时调用，
  // 而跳过引导（skipped）不会置 completed，因此会一直保持未完成。
  function tutorialDone(state) {
    const o = state?.flags?.onboarding;
    return !!o && o.completed === true;
  }
  function exploreList(state) {
    const tutorial = {
      id: "onboarding_first_win", name: "完成新手引导首战", tutorial: true,
      diffs: [{ id: "done", name: "完成", done: tutorialDone(state) }],
    };
    return [tutorial, ...missions().map(m => ({
      id: m.id, name: m.name,
      diffs: difficulties().map(d => ({ ...d, done: F.doneDiffs(state, "clear", m.id).includes(d.id) })),
    }))];
  }

  function ratio(done, total) { return total > 0 ? done / total : 0; }
  function countDone(groups) {
    let done = 0, total = 0;
    groups.forEach(g => g.list.forEach(item => item.diffs.forEach(d => { total += 1; if (d.done) done += 1; })));
    return { done, total };
  }
  function countExplore(list) {
    let done = 0, total = 0;
    list.forEach(m => m.diffs.forEach(d => { total += 1; if (d.done) done += 1; }));
    return { done, total };
  }
  function overall(state) {
    const boss = countDone(bossGroups(state)), elite = countDone(eliteGroups(state));
    const explore = countExplore(exploreList(state));
    const heroes = heroList(state), maxed = heroes.filter(h => h.maxed).length;
    const parts = [ratio(boss.done, boss.total), ratio(elite.done, elite.total), ratio(explore.done, explore.total), ratio(maxed, heroes.length)];
    const pct = Math.round(parts.reduce((a, b) => a + b, 0) / parts.length * 100);
    return { pct, boss, elite, explore, heroes: { done: maxed, total: heroes.length } };
  }

  function line(state) {
    const { pct } = overall(state);
    if (pct >= 70) return "您比我想象的更有趣，主人。";
    if (pct >= 25) return "做得不错，但还有更多Boss需要讨伐。";
    return "主人，深渊的目标还在等着您。";
  }
  function comment(state) {
    const { pct } = overall(state);
    if (pct >= 90) return "主人，深渊的名单已经所剩无几了。";
    if (pct >= 70) return "主人的脚步，已经很少有人能跟上了。";
    if (pct >= 40) return "进展过半，剩下的都是硬骨头。";
    if (pct >= 15) return "主人，您还有很长的路要走。";
    return "主人，先从最简单的目标开始吧。";
  }

  return {
    BUTLER_NAME, get MAX_LEVEL() { return maxLevel(); }, DIFFS,
    feats: F.feats, has: F.has, record: F.record, doneDiffs: F.doneDiffs,
    recordBattle, recordClear,
    missions, enemiesOf, difficulties, bossGroups, eliteGroups, heroList, exploreList, tutorialDone,
    overall, line, comment,
  };
})();
