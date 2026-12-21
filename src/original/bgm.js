window.GameBGM = (() => {
  const tracks = {
    op: "./assets/sounds/op.ogg",
    villa: "./assets/sounds/villa.ogg",
    dungeon: "./assets/sounds/dungeon-map.ogg",
    battle: "./assets/sounds/machine-factory-battle.ogg",
  };
  // 优先 WebAudio 采样级无缝（按 Ogg LOOPSTART/LOOPLENGTH 精确设 loopStart/loopEnd）；
  // 不支持或解码失败时 create() 会返回 null / 内部自动降级，退回原生 audio.loop。
  // 适配器与 HTMLAudioElement 同构，下面所有淡入淡出 / 切曲 / 挂起逻辑无需改动。
  const audio = window.BGMWebAudio?.create?.() || new Audio();
  audio.loop = true; audio.volume = 0.42; audio.preload = "auto";
  let current = "", pending = "", enabled = false, fadeId = 0;
  // 400 复查六：primeBattle 预置的战斗曲。battleLoading 阶段 state.battle 还没建好，
  // 但战斗曲已经选中；记录它让加载界面继续播战斗曲，不被 update() 按
  // 「非 battle 视图 → villa」切回大厅 BGM（罗曼+普雷希开局觉醒 / 素材预加载
  // 越慢，开场放大厅曲的窗口越明显）。
  // 615 时机调整：「继续播战斗曲」改为「只预置曲目、不发声」——加载界面与
  // 精英/BOSS/特殊对话期间保持静音，对话放行后由 update() 统一淡入。
  let primedBattle = "";
  // 时停等效果可临时挂起 BGM：按 reason 计数，最后一个解除时恢复。
  const suspends = new Set();
  let lastState = null;
  function loadSrc(src) {
    audio.loop = true;
    audio.src = src;
  }
  function battleTrack(missionId, enemies = []) {
    const mission = window.GameData?.missions?.find(m => m.id === missionId);
    return enemies.find(e => e.type === "boss" && e.bgm)?.bgm
      || enemies.find(e => e.type === "elite" && e.bgm)?.bgm
      || enemies.find(e => e.bgm)?.bgm
      || mission?.bgm
      || "battle";
  }
  function keyFor(state) {
    if (window.startOpen) return "op";
    // 400 复查六：战斗加载界面属于战斗态，必须沿用 primeBattle 预置的曲子
    // （或当前正在播放的曲子），绝不回退到 villa。否则每次进战斗都会先把
    // BGM 切成大厅曲、开场动画结束后才切回战斗曲，玩家听到的是大厅 BGM。
    if (state?.view === "battleLoading") {
      return primedBattle || current || state.battle?.bgmOverride
        || state.battle?.battleBgm || "battle";
    }
    if (state?.view === "battle") {
      if (state.battle?.victoryScreen || state.battle?.testComplete) return "";
      return state.battle?.bgmOverride || state.battle?.battleBgm || fallbackBattleBgm(state) || "battle";
    }
    if (state?.view === "dungeon" || state?.view === "dungeonInventory") return "dungeon";
    return "villa";
  }
  function fallbackBattleBgm(state) {
    const enemies = state?.battle?.enemies || [];
    return battleTrack(state?.battle?.missionId, enemies);
  }
  function playCurrent() {
    if (!enabled || !current) return;
    const token = fadeId, src = audio.src;
    audio.play().catch(err => {
      if (token !== fadeId || audio.src !== src) return;
      console.warn("BGM播放失败:", err.message);
    });
  }
  function clampVolume(value) {
    return Math.max(0, Math.min(1, Number(value) || 0));
  }
  function unlock() {
    enabled = true;
    document.removeEventListener("pointerdown", unlock);
    document.removeEventListener("click", unlock);
    if (!current && pending) {
      current = pending; pending = "";
      loadSrc(tracks[current] || current);
      audio.currentTime = 0;
    }
    playCurrent();
  }
  function setVolume(value) {
    const targetVolume = clampVolume((Number(value) || 0) / 100 * .9);
    const next = pending;
    ++fadeId;
    if (next) {
      current = next; pending = "";
      loadSrc(tracks[next] || next);
      audio.currentTime = 0;
    }
    if (!current) {
      audio.volume = 0;
      if (!audio.paused) audio.pause();
      if (audio.src) { audio.removeAttribute("src"); audio.load(); }
      return;
    }
    // 615：加载界面 / 战前对话期间即使改音量设置也不得发声。
    if (heldForIntro(lastState)) {
      audio.volume = 0; if (!audio.paused) audio.pause(); return;
    }
    audio.volume = targetVolume;
    playCurrent();
  }
  function primeBattle(track = "battle") {
    enabled = true;
    const key = track || "battle", src = tracks[key] || key;
    if (!src) return;
    primedBattle = key;
    current = key; pending = ""; ++fadeId;
    // 615：只预置曲目与静音、不在加载界面起播；对话放行后 update() 统一淡入。
    if (audio.src && audio.src.endsWith(src.replace(/^\.\//, ""))) {
      audio.volume = 0; if (!audio.paused) audio.pause(); return;
    }
    loadSrc(src); audio.currentTime = 0; audio.volume = 0;
    if (!audio.paused) audio.pause();
  }
  // 615：加载界面（battleLoading）与战前对话放行前（introSfxPending）统一静音挂起。
  function heldForIntro(state) {
    return state?.view === "battleLoading" || !!state?.battle?.introSfxPending;
  }
  function update(state) {
    lastState = state || lastState;
    // 加载阶段结束后清掉预置标记，避免下次误用旧曲；battleLoading 内保留。
    if (state?.view && state.view !== "battleLoading") primedBattle = "";
    if (suspends.size) { if (!audio.paused) pauseForSuspend(); return; }
    const targetVolume = clampVolume((Number(state?.settings?.musicVolume ?? 80) || 0) / 100 * .9);
    const key = keyFor(state), src = tracks[key] || key;
    if (!src) return stopCurrent();
    if (!enabled) {
      pending = key;
      return;
    }
    if (heldForIntro(state)) {
      if (key !== current) { current = key; pending = ""; loadSrc(src); audio.currentTime = 0; }
      audio.volume = 0;
      if (!audio.paused) audio.pause();
      return;
    }
    if (key === current) { pending = ""; audio.volume = targetVolume; if (audio.paused) playCurrent(); return; }
    if (key === pending) return;
    pending = key; const token = ++fadeId;
    const switchNow = () => { if (token !== fadeId) return; current = key; pending = ""; loadSrc(src); audio.currentTime = 0; playCurrent(); fadeTo(targetVolume, 250, token); };
    if (!current || audio.paused) return switchNow();
    fadeTo(0, 250, token, switchNow);
  }
  function pauseForSuspend() {
    const token = ++fadeId;
    fadeTo(0, 200, token, () => {
      if (token === fadeId && suspends.size) audio.pause();
    });
  }
  function suspend(reason) {
    const had = suspends.size;
    suspends.add(reason || "default");
    if (!had && !audio.paused) pauseForSuspend();
  }
  function resume(reason) {
    if (!suspends.delete(reason || "default")) return;
    if (!suspends.size) update(lastState);
  }
  function stopCurrent() {
    pending = ""; current = ""; const token = ++fadeId;
    if (audio.paused) return;
    fadeTo(0, 250, token, () => { if (token !== fadeId) return; audio.pause(); audio.removeAttribute("src"); audio.load(); });
  }
  function fadeTo(target, ms, token, done) {
    const start = audio.volume, t0 = performance.now();
    function step(now) { if (token !== fadeId) return; const p = Math.max(0, Math.min(1, (now - t0) / ms)); audio.volume = clampVolume(start + (target - start) * p); if (p < 1) requestAnimationFrame(step); else done?.(); }
    requestAnimationFrame(step);
  }
  document.addEventListener("pointerdown", unlock, { once: true });
  document.addEventListener("click", unlock, { once: true });
  return { update, setVolume, unlock, playCurrent, primeBattle, battleTrack, suspend, resume, heldForIntro };
})();
