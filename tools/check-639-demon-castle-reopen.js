// 639 魔王城重新开放 · 普雷希重新锁定 / 重新解锁链复查护栏（静态 + VM 真实执行 + REVERT 反向矩阵）
// 用户「开放魔王城。检查魔王城解锁是否重新锁定普雷希，检查普雷希重新解锁流程」：
// 成对去掉 mission 的 devLocked / devHint（338 研究所开放同款口径），573 锁链复活；
// 剧情完成（服务端 unlockEvent + 客户端 complete + 老档迁移）暂时锁定普雷希，
// 首次击败四大将普雷希由两处结算挂点自动重新解锁，等级 / exp / 强化一字不动。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  future: read(S + "data-future-dungeons.js"),
  lock: read(S + "demon-castle-preshi-lock.js"),
  core: read(S + "local-core-events.js"),
  unlock: read(S + "demon-castle-unlock-events.js"),
  migration: read(S + "store-unlock-migrations.js"),
  coreSettle: read(S + "local-core-dungeon-settlement.js"),
  settleActions: read(S + "dungeon-settlement-actions.js"),
  villaTeam: read(S + "villa-team.js"),
  manual: read(S + "butler-manual-progress.js"),
  bounty: read(S + "bounty-task-generator.js"),
  hallActions: read(S + "hall-party-actions.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  live: read("tools/test-639-demon-castle-reopen-live.js"),
};
const INJECTS = require("./check-639-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1200)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);
const GUARDS = ["villa-team.js", "local-core-dungeon.js", "local-core-dungeon-settlement.js",
  "app-render-state.js", "hall-party-actions.js", "store-migration-runs.js",
  "bounty-task-generator.js", "butler-manual-progress.js"];

// ---------- A 静态 ----------
check("A1 639 入口开放：mission 成对去掉 devLocked / devHint、639 注释、requiresFlag 与 18 层不动、8 处守卫源码仍在",
  !has(f.future, "devLocked: true,") && !has(f.future, 'devHint: "未开发完成（怪物设计中）"')
  && has(f.future, "639 副本做完按用户「开放魔王城」成对去掉 devLocked / devHint 重新开放")
  && has(f.future, "573 正式开放") && has(f.future, 'requiresFlag: "demonCastleUnlocked"')
  && has(f.future, "layers: 18, rest: [17], boss: [18]")
  && GUARDS.every(n => has(read(S + n), "devLocked")));
check("A2 重新锁定链：entryOpen 以 mission 为准、剧情完成三挂点（服务端/客户端/迁移）、只锁已解锁角色且不碰等级强化",
  has(f.lock, "function entryOpen()") && has(f.lock, "return !!mission && !mission.devLocked;")
  && has(f.lock, "if (!entryOpen()) return false;")
  && has(f.lock, "if (!state?.flags?.[OPEN_FLAG] || state.flags[LOCK_FLAG] || defeated(state)) return false;")
  && has(f.lock, "c.locked = true;") && has(f.lock, "state.flags[LOCK_FLAG] = true;")
  && has(f.lock, "state.party = state.party.filter(id => id !== \"preshi\")")
  && has(f.core, "window.DemonCastlePreshiLock?.lockOnOpen?.(core)")
  && has(f.unlock, "window.DemonCastlePreshiLock?.syncOpenState?.(window.state)")
  && has(f.unlock, "window.DemonCastlePreshiLock?.syncParty?.(window.state)")
  && has(f.lock, "function syncParty(state)")
  && has(f.lock, "lockOnOpen, syncParty, syncOpenState, unlockAfterElite")
  && has(f.migration, "window.DemonCastlePreshiLock?.syncOpenState?.(state)")
  && has(f.unlock, "魔王城剧情已完成，副本入口开放；普雷希暂时锁定")
  && has(f.unlock, "首次击败四大将普雷希后自动重新解锁（之前等级与属性强化全部保留）")
  && !has(f.unlock, "副本尚未做完，入口暂不开放，普雷希不会被锁定"));
check("A3 重新解锁流程：两处结算挂点认 four_general_preshi、unlockAfterElite 只认本副本标记、清锁回满 hp、通知文案",
  has(f.coreSettle, 'if (id === "four_general_preshi") window.DemonCastlePreshiLock?.unlockAfterElite?.(core, text => notices.push(text));')
  && has(f.settleActions, 'if (id === "four_general_preshi") window.DemonCastlePreshiLock?.unlockAfterElite?.(state);')
  && has(f.lock, "function unlockAfterElite(state, notify)")
  && has(f.lock, "if (!state?.flags?.[LOCK_FLAG]) return false;")
  && has(f.lock, "if (!c || !c.locked) { delete state.flags[LOCK_FLAG]; return false; }")
  && has(f.lock, "c.locked = false;") && has(f.lock, "c.hp = c.stats?.maxHp || c.hp;")
  && has(f.lock, "delete state.flags[LOCK_FLAG];")
  && has(f.lock, "if (notify) notify(TEXT); else state.log?.unshift?.(TEXT);")
  && has(f.lock, "首次击败四大将普雷希：普雷希重新解锁，之前等级与属性强化全部保留。"));
check("A4 四处同步：公告 639 / AGENTS 639 / 开发日记 §639 / 英文契约 / catalog 3 项 / 475 计数 / 版本戳",
  has(f.notice, "window.UpdateNoticeRecent = [{ title:") && (f.notice.match(/title: "/g) || []).length === 1
  && has(f.agents, "639 魔王城重新开放") && has(f.diary, "## §639 魔王城重新开放")
  && has(f.english, "639 demon castle reopen")
  && ["check-639-demon-castle-reopen.js", "check-639-injects.js",
    "test-639-demon-castle-reopen-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length ===") && has(f.live, "unlockAfterElite"));

// ---------- B VM 真实执行：真实 data-future-dungeons + demon-castle-preshi-lock ----------
function vmRun() {
  const notices = [];
  const ctx = { window: { GameEconomy: { missionRewards: { orc_dungeon: {}, demon_castle: {} } },
    GameDataRuinsSandCity: null, GameDataTenriInstitute: null } };
  vm.createContext(ctx);
  vm.runInContext(f.future, ctx);
  vm.runInContext(f.lock, ctx);
  // 真实运行态：startup 把 GameDataFutureDungeons 聚合进 GameData.missions。
  ctx.window.GameData = { missions: ctx.window.GameDataFutureDungeons };
  const W = ctx.window, L = W.DemonCastlePreshiLock;
  const mission = W.GameData.missions.find(m => m.id === "demon_castle");
  const state = () => ({
    flags: { demonCastleUnlocked: true }, party: ["preshi", "lokar"],
    chars: [{ id: "preshi", locked: false, level: 12, exp: 37,
      enhance: { maxHp: 2, attack: 3, magic: 1, speed: 0 },
      stats: { maxHp: 160, attack: 20 }, hp: 120 }],
    defeatedElites: [], log: [],
  });
  const frozen = s => JSON.stringify({ level: s.chars[0].level, exp: s.chars[0].exp,
    enhance: s.chars[0].enhance, stats: s.chars[0].stats });
  const R = {};
  R.entryOpen = L.entryOpen() && !mission.devLocked && !mission.devHint;

  // ① 剧情完成 → 服务端挂点 lockOnOpen（与 local-core-events 同一函数）
  let s = state(); const before = frozen(s);
  R.serverLock = L.lockOnOpen(s) && s.chars[0].locked === true
    && s.flags.preshiDemonCastleLock === true
    && JSON.stringify(s.party) === JSON.stringify(["lokar"])
    && frozen(s) === before;
  R.lockIdempotent = L.lockOnOpen(s) === false && L.syncOpenState(s) === false;

  // ② 老档迁移 / 客户端 complete 的 syncOpenState：开放态同样进入锁定期
  s = state();
  R.migrationLock = L.syncOpenState(s) === true && s.chars[0].locked
    && s.flags.preshiDemonCastleLock === true && frozen(s) === before;
  // 客户端 complete 链：服务端 apply 不回写 party 时 syncParty 补一次收口
  const client = state(); L.syncOpenState(client);
  client.party = ["preshi", "lokar"];
  R.clientParty = L.syncParty(client) === true
    && JSON.stringify(client.party) === JSON.stringify(["lokar"])
    && L.syncParty(client) === false;

  // ③ 首次击败四大将普雷希 → 重新解锁（notify 分支与日志分支各一次）
  s.chars[0].hp = 5;
  const unlocked = L.unlockAfterElite(s, t => notices.push(t));
  R.eliteUnlock = unlocked === true && !s.chars[0].locked
    && !s.flags.preshiDemonCastleLock && s.chars[0].hp === 160
    && frozen(s) === before && notices[0] === L.TEXT
    && L.unlockAfterElite(s) === false;

  // 日志分支（dungeon-settlement-actions 走 state.log.unshift）
  s = state(); L.syncOpenState(s); s.log = [];
  R.clientUnlock = L.unlockAfterElite(s) === true && !s.chars[0].locked
    && s.log[0] === L.TEXT;

  // ④ 误伤护栏：无本副本标记不解锁；角色未获得 / 已击败精英不误锁
  s = state(); s.chars[0].locked = true; delete s.flags.preshiDemonCastleLock;
  R.noFlagNoUnlock = L.unlockAfterElite(s) === false && s.chars[0].locked === true;
  s = state(); s.chars[0].locked = true;
  R.noRelockUnlocked = L.lockOnOpen(s) === false && !s.flags.preshiDemonCastleLock;
  s = state(); s.defeatedElites = ["four_general_preshi"];
  R.defeatedNoLock = L.syncOpenState(s) === false && !s.chars[0].locked;
  s = state(); s.flags.demonCastleUnlocked = false;
  R.pendingNoLock = L.syncOpenState(s) === false && !s.chars[0].locked;

  // ⑤ 594 回锁期兼容：注入 devLocked 后链休眠（新档不新增锁定）、误锁老档由 syncOpenState 恢复
  s = state(); L.lockOnOpen(s); mission.devLocked = true;
  const fresh = state();
  R.closedSleep = L.entryOpen() === false && L.syncOpenState(fresh) === false
    && !fresh.chars[0].locked && !fresh.flags.preshiDemonCastleLock
    && s.chars[0].locked === true;
  const closed = state(); closed.flags.preshiDemonCastleLock = true;
  closed.chars[0].locked = true; closed.chars[0].hp = 1;
  R.closedRestore = L.syncOpenState(closed) === true && !closed.chars[0].locked
    && !closed.flags.preshiDemonCastleLock && closed.chars[0].hp === 160;
  delete mission.devLocked;
  return R;
}
const VM = vmRun();
check("B1 VM 开放态剧情完成重新锁定普雷希：服务端 lockOnOpen / 老档迁移 syncOpenState、编队移出、等级 exp 强化 stats 一字不动、幂等",
  VM.entryOpen && VM.serverLock && VM.migrationLock && VM.lockIdempotent
  && VM.clientParty, VM);
check("B2 VM 重新解锁流程：两处挂点同款 unlockAfterElite 清锁 / 清标记 / 回满 hp / 保留等级强化 / 通知文案 / 幂等",
  VM.eliteUnlock && VM.clientUnlock, VM);
check("B3 VM 误伤护栏：无标记不误解锁、未解锁角色与已击败精英不误锁、剧情标记未写不锁、594 回锁态休眠与恢复兼容",
  VM.noFlagNoUnlock && VM.noRelockUnlocked && VM.defeatedNoLock
  && VM.pendingNoLock && VM.closedSleep && VM.closedRestore, VM);

console.log(`\n639 魔王城重新开放与普雷希锁链护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
process.exit(red.length ? 1 : 0);
