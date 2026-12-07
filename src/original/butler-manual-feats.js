// 400 复查 · 316 安全拆分：管家手册「成果记录」底座。
// 从 butler-manual-progress.js 整体搬出（不切函数体），导出接口由主模块严格转发；
// 主模块装配点显式抛错，缺失时不会静默退化为 || {}。
window.ButlerManualFeats = (() => {
  const DIFFS = ["normal", "adventure", "warrior", "king", "hell"];
  // 成果记录形如 "boss:mechanical_bull_king@normal"，三类前缀：boss / elite / clear。
  const KINDS = ["boss", "elite", "clear"];

  function feats(state) {
    const raw = Array.isArray(state?.butlerFeats) ? state.butlerFeats : [];
    const seen = new Set();
    return raw.filter(item => {
      const key = String(item || "");
      if (!valid(key)) return false;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  function valid(key) {
    const [head, diff] = String(key).split("@");
    const [kind, id] = String(head).split(":");
    return KINDS.includes(kind) && !!id && DIFFS.includes(diff);
  }
  function key(kind, id, difficulty) { return `${kind}:${id}@${difficulty}`; }

  function has(state, kind, id, difficulty) {
    return feats(state).includes(key(kind, id, difficulty));
  }
  function record(state, kind, id, difficulty) {
    if (!KINDS.includes(kind) || !id || !DIFFS.includes(difficulty)) return false;
    if (!Array.isArray(state.butlerFeats)) state.butlerFeats = [];
    const k = key(kind, id, difficulty);
    if (state.butlerFeats.includes(k)) return false;
    state.butlerFeats.push(k);
    return true;
  }
  // 老存档只有"是否击败过"，回填为普通级，避免手册从全空白开始。
  function legacy(state, kind, id) {
    return (state?.defeatedElites || []).includes(id) ? ["normal"] : [];
  }
  function doneDiffs(state, kind, id) {
    const set = new Set(legacy(state, kind, id));
    feats(state).forEach(item => {
      const [head, diff] = item.split("@");
      const [k, i] = head.split(":");
      if (k === kind && i === id) set.add(diff);
    });
    return DIFFS.filter(d => set.has(d));
  }

  return { DIFFS, KINDS, feats, valid, key, has, record, legacy, doneDiffs };
})();
