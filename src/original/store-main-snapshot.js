window.GameStoreMainSnapshot = ({ meta }) => {
  const { stripTemporaryCards, compactSaveData } = window.GameStoreCompact;
  const { validateRaw, validateMigrated } = window.GameStoreSaveLimits;

  function invalidSnapshot() {
    const error = new Error("INVALID_SAVE_STRUCTURE");
    error.code = "INVALID_SAVE_STRUCTURE";
    return error;
  }

  function safeNumber(value) {
    const number = Number(value || 0);
    return Number.isFinite(number) ? number : 0;
  }

  function cloneRuntimeState(state, options = {}) {
    if (!options.trusted && !validateMigrated(state)) throw invalidSnapshot();
    try {
      return meta.clone(state);
    } catch (_) {
      throw invalidSnapshot();
    }
  }

  function finalizeSaveSnapshot(snapshot) {
    const battle = window.BattleSaveCheckpoint?.snapshot?.(snapshot, { inPlace: true });
    if (battle) delete snapshot.battle;
    const data = compactSaveData(stripTemporaryCards(snapshot));
    if (battle) {
      // checkpoint 的 battle 是整块深拷贝（played 需保留完整模板供读档直接渲染），
      // 但瞬时动画/挂起态与压缩路径同口径清空，避免运行时 uid 随存档固化。
      window.GameStoreCompact.stripBattleTransientCards(battle);
      data.battle = battle;
      // 681：checkpoint 的 battle 是整块深拷贝、不走 compactCards，压缩链的
      // fixBattleOwnership 因 snapshot.battle 已被 delete 看不到它。挂回后补跑
      // 一次（幂等），把偷取/转交后未入堆的牌固化成阵营级 originSide，避免
      // 读档后只剩运行时 stolenFromUid、原主离场就回落 holder 造成牌库失衡。
      window.GameStoreCompact.fixBattleOwnership(data);
    }
    if (!validateRaw(data)) throw invalidSnapshot();
    return data;
  }

  function prepareSaveSnapshot(state, options = {}) {
    const updatedAt = Math.max(Date.now(), safeNumber(state.updatedAt) + 1);
    const saveVersion = Math.max(
      meta.version() + 1,
      safeNumber(state._saveVersion) + 1,
    );
    const snapshot = cloneRuntimeState(state, options);
    delete snapshot._saveHeads;
    // 存档纪元在写入时强制标记，避免任何写入路径漏掉（否则新档下次启动会被误判为旧档）
    window.GameSaveEpoch?.mark?.(snapshot);
    snapshot.updatedAt = updatedAt;
    snapshot._saveVersion = saveVersion;
    const data = finalizeSaveSnapshot(snapshot);
    meta.reserveVersion(saveVersion);
    state.updatedAt = updatedAt;
    state._saveVersion = saveVersion;
    return data;
  }

  return { cloneRuntimeState, finalizeSaveSnapshot, prepareSaveSnapshot };
};
