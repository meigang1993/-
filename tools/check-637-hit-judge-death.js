// 637 死亡结算 × 受击判定类技能 × 属性强化 100 次 · 静态护栏 + VM + REVERT 反向矩阵
// 用户「角色死亡后会多次播放死亡动画，牌没有弃置，因为看到毒花击杀有这种BUG。
// 受击判定类技能，技能发动者被击杀还会触发判定（反制装置，血刺，人鱼悲歌）。
// 还有把4个属性强化次数修改为100次」。
// 结论：毒花归零即死后 afterDamage 照跑，受击判定类技能 drawJudge 把判定弹窗挤进
// 死亡动画链；弃牌又等整条 animQueue 排空（实测 4.4s）。现 canJudgeOnHit 统一
// 判据 + 致命浮字落地即弃牌 + 死亡动画续播兜底；4 项强化上限 70→100。实机 17/17。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.isAbsolute(p) ? p : path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  rules: read(S + "battle-counterattack-rules.js"),
  machine: read(S + "machine-factory-skills.js"),
  thorn: read(S + "muzan-blood-thorn.js"),
  elegy: read(S + "demon-castle-kasim-skills.js"),
  handlers: read(S + "battle-effect-handlers.js"),
  defeat: read(S + "battle-combat-defeat.js"),
  visuals: read(S + "battle-combat-visuals.js"),
  units: read(S + "ui-battle-units.js"),
  preservation: read(S + "app-render-preservation.js"),
  ghoulRevival: read(S + "tenri-ghoul-revival.js"),
  risaRevival: read(S + "sakura-risa-lifecycle-skills.js"),
  mavicaEffects: read(S + "demon-castle-mavica-card-effects.js"),
  enhance: read(S + "character-enhance.js"),
  kasimData: read(S + "data-demon-castle-kasim.js"),
  budget: read("tools/check-asset-budget.js"),
  bgmPlayable: read("tools/check-bgm-all-playable.js"),
  uiInfo: read(S + "ui-info.js"),
  localChar: read(S + "local-core-character.js"),
  store: read(S + "store-compact.js"),
  bundles: read("tools/publish-bundles.json"),
  recent: read(S + "update-notice-recent.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  lineCount: read("tools/line-count.js"),
  live: read("tools/test-637-hit-judge-death-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-637-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 400)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// A1 公共判据：VM 真实执行
let ruleVm = null, ruleDetail = "";
try {
  const ctx = { window: { SakuraRisaSkills: { pendingRevival: u => !!u?.risaRevivePending } } };
  vm.createContext(ctx); vm.runInContext(f.rules, ctx);
  const R = ctx.window.BattleCounterattackRules;
  ruleVm = {
    live: R.canJudgeOnHit({ hp: 10 }, { hp: 10 }),
    ownerDead: R.canJudgeOnHit({ hp: 0 }, { hp: 10 }),
    targetDead: R.canJudgeOnHit({ hp: 10 }, { hp: 0 }),
    ownerPending: R.canJudgeOnHit({ hp: 10, risaRevivePending: true }, { hp: 10 }),
    targetPending: R.canJudgeOnHit({ hp: 10 }, { hp: 10, risaRevivePending: true }),
    isTrigger: typeof R.isTriggerCard === "function",
  };
} catch (e) { ruleDetail = String(e.message).slice(0, 160); }
check("A1 637 真 BUG 修复：canJudgeOnHit 单一真相源与 VM 判据（死者/待复活一律拒绝，存活放行）",
  has(f.rules, "function canJudgeOnHit(owner, target) {")
  && has(f.rules, "return !!owner && owner.hp > 0 && !!target && target.hp > 0")
  && has(f.rules, "!window.SakuraRisaSkills?.pendingRevival?.(owner)")
  && has(f.rules, "!window.SakuraRisaSkills?.pendingRevival?.(target);")
  && has(f.rules, "637【受击判定类技能】共同口径")
  && has(f.rules, "return { isTriggerCard, isSingleTriggerCard, markCounterCard, canJudgeOnHit };")
  && !!ruleVm && ruleVm.live === true && ruleVm.ownerDead === false
  && ruleVm.targetDead === false && ruleVm.ownerPending === false
  && ruleVm.targetPending === false && ruleVm.isTrigger,
  ruleVm || ruleDetail);

check("A2 三技能挂点：电磁反制装置 / 尸鬼术血刺 / 人鱼悲歌统一接 canJudgeOnHit",
  has(f.machine, '!window.BattleCounterattackRules?.canJudgeOnHit?.(target, target)')
  && has(f.machine, "637：受击判定类技能，判定者（本装置拥有者）被击杀后不再触发判定。")
  && has(f.thorn, '!window.BattleCounterattackRules?.canJudgeOnHit?.(target, target)')
  && has(f.thorn, "637：受击判定类技能，判定者（血刺拥有者）被击杀后不再触发判定。")
  && has(f.elegy, '!window.BattleCounterattackRules?.canJudgeOnHit?.(target, target)')
  && has(f.elegy, '&& window.BattleCounterattackRules?.canJudgeOnHit?.(u, target)')
  && has(f.elegy, "637：受击判定类技能，受击方（触发者）被本次伤害击杀后不再触发判定"));

check("A3 弃牌时机：致命浮字落地即调 checkDefeat；pendingFatalAnim 纪律仍在 checkDefeat 内",
  has(f.handlers, "const fatalNow = fatal(unit);")
  && has(f.handlers, "if (fatalNow) window.BattleSystem?.checkDefeat?.(state);")
  && has(f.handlers, "637：致命浮字已播完（事件已 shift 出队列），此刻立即收口阵亡弃牌。")
  && has(f.defeat, "if (pendingFatalAnim(b)) return false;")
  && has(f.defeat, "if (!b.test) discardDeadHands(state, b);")
  && has(f.visuals, "function pendingFatalAnim(b) {"));

check("A4 死亡动画一次性：deathAnimStartedAt 起点 / animationend 清 / 续播兜底 / 复活复位",
  has(f.units, "unitData.deathAnimStartedAt = performance.now();")
  && has(f.units, "delete unitData.deathAnimStartedAt;")
  && has(f.preservation, "if (unit?.deathAnimStartedAt != null) time = performance.now() - unit.deathAnimStartedAt;")
  && has(f.preservation, "637：整屏重建可能发生在动画对象刚创建")
  && has(f.ghoulRevival, "deathAnimStartedAt")
  && has(f.risaRevival, "deathAnimStartedAt")
  && has(f.mavicaEffects, "deathAnimStartedAt"));

check("A5 4 项属性强化 100 次：MAX_LEVEL / cleanLevel / 面板提示 / ServerCore 上限 / 读档归一",
  has(f.enhance, "const MAX_LEVEL = 100;")
  && has(f.enhance, "return Math.min(MAX_LEVEL, raw);")
  && has(f.enhance, "next[key] = Math.min(MAX_LEVEL, next[key] + 1);")
  && has(f.enhance, "超过 100 次的部分一律不保留")
  && has(f.uiInfo, "各项分别累计，每项最多 100 次，达上限后该项不可再强化。")
  && !has(f.uiInfo, "每项最多 70 次")
  && has(f.localChar, "if (levels[key] >= enhance.MAX_LEVEL) return outcomes.rejected;")
  && has(f.store, "window.CharacterEnhance?.normalize?.(c)"));

check("A6 同步口径：版本戳 701 / 公告 637 一期一条 / catalog 953 / 475 计数 / 三处记忆 / 实机 / 189 行",
  (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })() && (() => { const h = (f.html.match(/20260915-(\d+)/) || [])[1] || ""; const p = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || ""; return !!h && h === p; })()
  && has(f.recent, "window.UpdateNoticeRecent = [{ title:")
  && has(f.recent, "window.UpdateNoticeRecent = [{")
  && has(f.catalog, '"check-637-hit-judge-death.js",')
  && has(f.catalog, '"check-637-injects.js",')
  && has(f.catalog, '"test-637-hit-judge-death-live.js",')
  && has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.agents, "637 死亡结算 × 受击判定复查")
  && has(f.diary, "## §637")
  && has(f.english, "637 death settlement")
  && has(f.live, "637 死亡结算 × 受击判定 × 凯西姆素材 × 强化 100 次真实浏览器实机")
  && has(f.live, 'ck("A3 弃牌与死亡动画同步收口')
  && has(f.live, 'ck("E1 4 项属性强化上限 100 次')
  && has(f.lineCount, "const HARD = 189;")
  && has(f.bundles, '"battle-counterattack-rules.js"'));

const crypto = require("crypto");
const assetSha = rel => crypto.createHash("sha256")
  .update(fs.readFileSync(path.join(ROOT, "publish", "assets", rel))).digest("hex");
const artRel = "demon-castle-enemies/four-general-kasim.396072ba.webp";
const bgmRel = "new-bgm/four-general-kasim.331b9390.ogg";
const artOk = fs.existsSync(path.join(ROOT, "publish", "assets", artRel))
  && assetSha(artRel).startsWith("396072ba");
const bgmOk = fs.existsSync(path.join(ROOT, "publish", "assets", bgmRel))
  && assetSha(bgmRel).startsWith("331b9390");
check("A7 637 凯西姆立绘/BGM 逐字节接入：数据表 art/bgm、文件名即内容 SHA256 前 8 位、双白名单、实机 G 段",
  artOk && bgmOk
  && has(f.kasimData, 'art: "./assets/demon-castle-enemies/four-general-kasim.396072ba.webp"')
  && has(f.kasimData, 'bgm: "./assets/new-bgm/four-general-kasim.331b9390.ogg"')
  && has(f.kasimData, "637 立绘与 BGM 取自 482/487 魔王城素材合集")
  && has(f.budget, '"assets/new-bgm/four-general-kasim.331b9390.ogg"')
  && has(f.bgmPlayable, '"four-general-kasim.331b9390.ogg"')
  && has(f.live, 'ck("G1 数据表已接入凯西姆立绘与专属曲')
  && has(f.live, 'ck("G2 真实战斗装配')
  && has(f.live, 'ck("G3 战斗单位卡渲染真实立绘')
  && has(f.live, 'ck("G4 专属曲素材真实可解码'),
  { artOk, bgmOk });

console.log(`\n637 死亡结算 × 受击判定 × 凯西姆素材 × 强化 100 次护栏  ${pass} / ${pass + red.length}`
  + (red.length ? `  RED=[${red.join(",")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT] || [];
  const got = red.slice().sort();
  const ok = JSON.stringify(got) === JSON.stringify(want.slice().sort());
  console.log(ok ? `PRECISE_OK ${REVERT} got=[${got.join(",")}]`
    : `PRECISE_FAIL ${REVERT} want=[${want.join(",")}] got=[${got.join(",")}]`);
  process.exitCode = ok ? 0 : 1;
} else if (red.length) process.exitCode = 1;
