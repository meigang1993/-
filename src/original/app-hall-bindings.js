window.AppHallBindings = (() => {
  function bind(ctx) {
    const { getState, lockControl, preserveClickedCardScroll, preserveInteractionScroll, updateModalState } = ctx;
    document.querySelectorAll("[data-start]").forEach(b => b.onclick = () => AppActionGuard.run("出征失败", ({ isCurrent }) => startMission(b.dataset.start, b.dataset.difficulty, isCurrent), { control: b, busyText: "出征中…", captureRun: false }));
    document.querySelectorAll("[data-test-ally]").forEach(b => b.onclick = e => { if (e.target.closest("[data-open-relic-equip], .relic-inline-picker")) return; preserveClickedCardScroll(b, "data-test-ally", b.dataset.testAlly, () => toggleTestPick("testAllies", b.dataset.testAlly)); });
    document.querySelectorAll("[data-test-enemy]").forEach(b => b.onclick = () => preserveClickedCardScroll(b, "data-test-enemy", b.dataset.testEnemy, () => toggleTestPick("testEnemies", Number(b.dataset.testEnemy))));
    document.querySelectorAll("[data-test-difficulty]").forEach(b => b.onclick = () => { if (lockControl(b)) setTestDifficulty(b.dataset.testDifficulty); });
    document.querySelectorAll("[data-test-card]").forEach(b => b.onclick = () => preserveInteractionScroll(() => { if (lockControl(b)) toggleTestLoose("testCards", b.dataset.testCard); }));
    document.querySelectorAll("[data-test-relic]").forEach(b => b.onclick = () => preserveInteractionScroll(() => { if (lockControl(b)) toggleTestLoose("testRelics", b.dataset.testRelic); }));
    document.querySelectorAll("[data-test-cards-all]").forEach(b => b.onclick = () => preserveInteractionScroll(() => { if (lockControl(b)) setAllTestCards(b.dataset.testCardsAll === "add"); }));
    document.querySelectorAll("[data-test-relics-all]").forEach(b => b.onclick = () => preserveInteractionScroll(() => { if (lockControl(b)) setAllTestRelics(b.dataset.testRelicsAll === "add"); }));
    document.querySelector("[data-start-test-battle]")?.addEventListener("click", e => AppActionGuard.run("测试战斗启动失败", ({ isCurrent }) => startTestBattle(isCurrent), { control: e.currentTarget, busyText: "进入中…", captureRun: false }));
    document.querySelectorAll("[data-unlock]").forEach(b => b.onclick = () => AppActionGuard.run("角色孕育失败", ({ state, isCurrent }) => unlockChar(b.dataset.unlock, state, isCurrent), { control: b, captureRun: false, key: `unlock:${b.dataset.unlock}` }));
    bindUnlockCompletes();
    bindAdvDialogue();
    document.querySelectorAll("[data-deck-filter]").forEach(b => b.onclick = () => updateModalState(() => { getState().deckFilter = b.dataset.deckFilter; }, { persist: false }));
    document.querySelectorAll("[data-card-codex]").forEach(b => b.onclick = e => {
      e.preventDefault();
      e.stopPropagation();
      updateModalState(() => {
        const state = getState();
        state.cardCodex = b.dataset.cardCodex === "close" ? false : !state.cardCodex;
        if (state.cardCodex && !state.selectedCodexCard) {
          state.selectedCodexCard = GameData.cardCodex?.[0]?.name || null;
        }
      }, { persist: false });
    });
    document.querySelectorAll("[data-codex-card]").forEach(b => { b.onclick = () => preserveClickedCardScroll(b, "data-codex-card", b.dataset.codexCard, () => updateModalState(() => { getState().selectedCodexCard = b.dataset.codexCard; }, { persist: false })); });
    document.querySelector(".card-codex-overlay")?.addEventListener("click", e => {
      if (e.target !== e.currentTarget) return;
      updateModalState(() => { getState().cardCodex = false; }, { persist: false });
    });
    document.querySelectorAll("[data-skin-filter]").forEach(b => b.onclick = () => updateModalState(() => { getState().skinFilterChar = b.dataset.skinFilter || null; }, { persist: false }));
    document.querySelectorAll("[data-test-skin]").forEach(b => b.onclick = () => preserveInteractionScroll(() => updateModalState(() => { SkinSystem.testEquip(getState(), b.dataset.testSkinChar, b.dataset.testSkin); })));
    bindShopAndBounty(ctx);
    document.querySelectorAll("[data-equip-relic]").forEach(b => b.onclick = () => { if (lockControl(b)) updateModalState(() => equipRelic(Number(b.dataset.equipRelic), true)); });
    document.querySelectorAll("[data-smelt-relic]").forEach(b => b.onclick = () => AppActionGuard.run("饰品拆解失败", ({ state }) => smeltRelic(Number(b.dataset.smeltRelic), false, state), { control: b, captureRun: false, key: "inventory-operation" }));
    document.querySelectorAll("[data-toggle-party]").forEach(c => c.onclick = e => { if (e.target.closest("[data-open-skin-char]")) return; e.stopPropagation(); if (lockControl(c)) toggleParty(c.dataset.toggleParty); });
    document.querySelectorAll("[data-open-skin-char]").forEach(b => b.onclick = e => { e.stopPropagation(); updateModalState(() => { const state = getState(); state.hallModal = "skins"; state.skinFilterChar = b.dataset.openSkinChar; }, { persist: false }); });
    window.bindBattleActionButtons?.();
  }
  function bindUnlockCompletes() {
    const bind = (selector, action) => document.querySelector(selector)?.addEventListener("click", e => {
      AppActionGuard.run("剧情完成失败", () => action?.(), {
        control: e.currentTarget, busyText: "保存中…",
        captureRun: false, key: "unlock-event-completion",
      });
    });
    bind("[data-first-defeat-complete]", () => window.HallUnlockEvents?.complete("firstDefeat"));
    bind("[data-second-defeat-complete]", () => window.HallUnlockEvents?.complete("secondDefeat"));
    bind("[data-third-defeat-complete]", () => window.HallUnlockEvents?.complete("thirdDefeat"));
    bind("[data-miller-unlock-complete]", () => window.HallUnlockEvents?.complete("millerUnlock"));
    bind("[data-gerlot-unlock-complete]", () => window.HallUnlockEvents?.complete("gerlotUnlock"));
    bind("[data-cadicis-unlock-complete]", () => window.HallUnlockEvents?.complete("cadicisUnlock"));
    bind("[data-luka-unlock-complete]", () => window.HallUnlockEvents?.complete("lukaUnlock"));
    bind("[data-little-elrana-unlock-complete]", window.completeLittleElranaUnlockEvent);
    bind("[data-abe-karuna-unlock-complete]", window.completeAbeKarunaUnlockEvent);
    bind("[data-ace-unlock-complete]", window.completeAceUnlockEvent);
    bind("[data-underwater-train-unlock-complete]", window.completeUnderwaterTrainUnlockEvent);
    bind("[data-ophelia-unlock-complete]", window.completeOpheliaUnlockEvent);
    bind("[data-besta-nursery-unlock-complete]", window.completeBestaNurseryUnlockEvent);
    bind("[data-orc-dungeon-unlock-complete]", window.completeOrcDungeonUnlockEvent);
    bind("[data-sonia-nursery-unlock-complete]", window.completeSoniaNurseryUnlockEvent);
    bind("[data-chiyo-recruit-unlock-complete]", window.completeChiyoRecruitUnlockEvent);
    bind("[data-gerda-nursery-unlock-complete]", window.completeGerdaNurseryUnlockEvent);
    bind("[data-hoshino-family-unlock-complete]", window.completeHoshinoFamilyUnlockEvent);
    bind("[data-ruins-sand-city-unlock-complete]", window.completeRuinsSandCityUnlockEvent);
    bind("[data-hitwell-unlock-complete]", window.completeHitwellUnlockEvent);
    bind("[data-preshi-unlock-complete]", window.completePreshiUnlockEvent);
    bind("[data-mieryula-unlock-complete]", window.completeMieryulaUnlockEvent);
    bind("[data-tenri-institute-unlock-complete]", window.completeTenriInstituteUnlockEvent);
    // 481：魔王城剧情结尾按钮，漏绑时对话能看、点了没反应、永不写剧情标记。
    bind("[data-demon-castle-unlock-complete]", () => window.DemonCastleUnlockEvents?.complete?.());
    // 400：罗曼剧情结尾按钮。漏绑时对话能渲染、按钮能点但无响应，
    // romanNurseryUnlocked 永远不写 → 孕育殿堂永不开放兑换（400 复查补）。
    bind("[data-roman-nursery-unlock-complete]", window.completeRomanNurseryUnlockEvent);
    // 450：无零剧情结尾按钮，漏绑时对话能看、点了没反应、永不开放兑换。
    bind("[data-muzan-ghoul-unlock-complete]", window.completeMuzanGhoulUnlockEvent);
    // 458：伊万迪剧情结尾按钮，漏绑时对话能看、点了没反应、永不入队。
    bind("[data-ivandi-unlock-complete]", window.completeIvandiUnlockEvent);
    // 677 两个新角色剧情结尾按钮（漏绑时对话能看、点了没反应、永不入队）。
    bind("[data-dargalis-caravan-unlock-complete]", window.completeDargalisCaravanUnlockEvent);
    bind("[data-chelsea-arrival-unlock-complete]", window.completeChelseaArrivalUnlockEvent);
    // 686 埃米尔解锁事件结尾按钮（开放孕育殿堂 100 精华宝珠兑换）。
    bind("[data-emil-awakening-unlock-complete]", window.completeEmilAwakeningUnlockEvent);
    bind("[data-new-game-intro-complete]", window.completeNewGameIntroEvent);
    bind("[data-first-victory-complete]", window.completeFirstVictoryEvent);
  }
  let advKeysBound = false;
  /* ADV 对话框：一次一句，点对话框/继续/空格推进，结尾才出现解锁按钮。
     点击与按键都只改 state.adv.index 后重绘，不触碰解锁逻辑。 */
  function bindAdvDialogue() {
    const advance = document.querySelector("[data-adv-advance]");
    if (advance) {
      advance.onclick = e => { if (e.target.closest("button")) return; window.AdvDialogue?.next(); };
      // 每次重绘后把焦点收回对话框，空格/回车才会推进而不是被上次的按钮吃掉。
      if (!advance.contains(document.activeElement)) advance.focus({ preventScroll: true });
    }
    const click = (selector, action) => document.querySelector(selector)?.addEventListener("click", e => {
      e.stopPropagation();
      action();
    });
    click("[data-adv-next]", () => window.AdvDialogue?.next());
    click("[data-adv-prev]", () => window.AdvDialogue?.prev());
    click("[data-adv-skip]", () => window.AdvDialogue?.skip());
    if (advKeysBound) return;
    advKeysBound = true;
    document.addEventListener("keydown", e => {
      if (!document.querySelector("[data-adv-next]")) return;
      if (e.target?.closest?.("button, input, textarea, select")) return;
      if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); window.AdvDialogue?.next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); window.AdvDialogue?.prev(); }
    });
  }
  function bindShopAndBounty({ getState, render, persist, lockControl, preserveInteractionScroll, updateModalState, askGameConfirm, log }) {
    document.querySelectorAll("[data-shop-refresh]").forEach(b => b.onclick = () => preserveInteractionScroll(() => AppActionGuard.run("商店刷新失败", async ({ state, isCurrent }) => { const ok = await ShopSystem.refresh(state); if (!isCurrent()) return false; log(ok ? "商店库存已刷新。" : "商店刷新失败，请稍后重试。"); render(); if (ok) await persist({ flush: true }); return ok; }, { control: b, busyText: "刷新中…", captureRun: false, key: "shop-operation" })));
    document.querySelectorAll("[data-shop-paid-refresh]").forEach(b => b.onclick = () => preserveInteractionScroll(() => AppActionGuard.run("刷新商品失败", async ({ state, isCurrent }) => { const ok = await ShopSystem.refreshShop(state); if (!isCurrent()) return false; log(ok ? `已花费${ShopSystem.REFRESH_COST}莉莉丝元刷新商品。` : "莉莉丝元不足或商品没有变化，刷新未完成。"); render(); if (ok) await persist({ flush: true }); return ok; }, { control: b, busyText: "刷新中…", captureRun: false, key: "shop-operation" })));
    document.querySelectorAll("[data-shop-buy]").forEach(b => b.onclick = () => preserveInteractionScroll(() => AppActionGuard.run("商店购买失败", async ({ state, isCurrent }) => { await ShopSystem.buy(state, Number(b.dataset.shopBuy)); if (!isCurrent()) return false; render(); await persist({ flush: true }); return true; }, { control: b, captureRun: false, key: "shop-operation" })));
    document.querySelectorAll("[data-shop-delete]").forEach(b => b.onclick = () => preserveInteractionScroll(() => AppActionGuard.run("商店删牌失败", async ({ state, isCurrent }) => { await ShopSystem.deleteCard(state, Number(b.dataset.shopDelete), { inventoryRecovery: b.dataset.inventoryRecovery === "1" }); if (!isCurrent()) return false; render(); await persist({ flush: true }); return true; }, { control: b, captureRun: false, key: "inventory-operation" })));
    document.querySelectorAll("[data-buy-skin]").forEach(b => b.onclick = () => { const skin = SkinSystem.byId(b.dataset.buySkin); if (!skin) return; askGameConfirm({ title: `兑换皮肤：${skin.name}`, text: `消耗 ${SkinSystem.price(skin)} 精华宝珠兑换“${skin.name}”？兑换后会立即装备。`, confirmText: "兑换", previewArt: skin.art, previewName: skin.name, onConfirm: () => preserveInteractionScroll(() => AppActionGuard.run("皮肤兑换失败", async ({ state, isCurrent }) => { const ok = await window.ServerCore.call("buySkin", { id: skin.id }, state); if (!isCurrent()) return false; if (ok.changed) { SkinSystem.markAppearance(state); log(`已兑换并装备皮肤：${skin.name}。`); await persistAppearanceNow(state); await persist({ flush: true }); } else log(ok.message || "皮肤兑换未生效。"); render(); return ok.changed; }, { captureRun: false })) }); });
    document.querySelectorAll("[data-equip-skin]").forEach(b => b.onclick = () => preserveInteractionScroll(() => AppActionGuard.run("皮肤装备失败", async ({ state, isCurrent }) => { const skin = SkinSystem.byId(b.dataset.equipSkin); if (!skin) return false; const ok = await window.ServerCore.call("equipSkin", { id: skin.id }, state); if (!isCurrent()) return false; if (ok.changed) { SkinSystem.markAppearance(state); log(`已装备皮肤：${skin.name}。`); await persistAppearanceNow(state); await persist(); } else log(ok.message || "皮肤装备未生效。"); render(); return ok.changed; }, { control: b, captureRun: false })));
    document.querySelectorAll("[data-bounty-refresh]").forEach(b => b.onclick = () => preserveInteractionScroll(() => AppActionGuard.run("刷新任务失败", async ({ state, isCurrent }) => { const cost = window.BountyRender?.refreshCost?.() || 500; const res = await window.ServerCore.call("refreshBounty", {}, state); if (!isCurrent()) return false; const ok = res?.ok === true && res.changed === true; log(ok ? `已花费${cost}莉莉丝元刷新任务。` : res?.message || "刷新任务未生效。"); render(); if (ok) await persist({ flush: true }); return ok; }, { control: b, busyText: "刷新中…", captureRun: false, key: "bounty-operation" })));
    document.querySelectorAll("[data-bounty-accept]").forEach(b => b.onclick = () => preserveInteractionScroll(() => { if (!lockControl(b, "已接取")) return; updateModalState(() => { const task = BountySystem.acceptTask(getState(), b.dataset.bountyAccept); if (task) log(`已接取任务：${BountySystem.title(task)}。`); }); }));
    document.querySelectorAll("[data-bounty-abandon]").forEach(b => b.onclick = () => { const state = getState(), task = state.bounties?.find(x => x.id === b.dataset.bountyAbandon); if (!task) return; askGameConfirm({ title: "放弃任务", text: `放弃任务“${BountySystem.title(task)}”？`, confirmText: "放弃", danger: true, onConfirm: () => preserveInteractionScroll(() => updateModalState(() => { BountySystem.abandonTask(getState(), b.dataset.bountyAbandon); log(`已放弃任务：${BountySystem.title(task)}。`); })) }); });
  }
  return { bind };
})();
