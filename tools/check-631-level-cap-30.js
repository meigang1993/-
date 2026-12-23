// 631 等级上限 30 级 / 属性成长 +40% 落地 · 静态 + VM + REVERT 反向矩阵
// 用户「不是30级吗？制作新副本时候没有更新等级上限？」：479 魔王城设计稿参数表
// 写明 30 级 / +40%，481 骨架轮把全局 maxLevel 25 / growthScale 1.3 列为正式
// 开放轮次待办，入口 devLocked 使触发条件未到；本轮按设计稿待办清单第 3 项落地。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  prog: read(S + "character-progression.js"),
  butler: read(S + "butler-manual-progress.js"),
  design: read("docs/reference/魔国首都布兰迪克-魔王城设计.md"),
  brandik: read("docs/original/demon-castle-brandik.md"),
  world: read(S + "data-future-dungeons.js"),
  recent: read(S + "update-notice-recent.js"),
  notice: read(S + "update-notice.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  g481: read("tools/check-481-demon-castle.js"), i481: read("tools/check-481-injects.js"),
  g349: read("tools/check-349-tenri-balance.js"), g400: read("tools/check-400-roman.js"),
  g627: read("tools/check-627-manual-response.js"), g628: read("tools/check-628-four-recheck.js"),
  g629: read("tools/check-629-mavica-recheck.js"), g630: read("tools/check-630-mavica-ai-milk.js"),
  stats: read("tools/test-all-stats-integer.js"),
  tags: read("tools/test-tenri-strict-recheck.js"),
  scaff: read("tools/test-tenri-institute-scaffold.js"),
  live: read("tools/test-631-level-cap-30-live.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  lineCount: read("tools/line-count.js"), safeSplit: read("tools/check-safe-split.js"),
};
const INJECTS = require("./check-631-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 500)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

check("A1 631 源码口径：maxLevel 30 / growthScale 1.4 / 26~30 级经验递推 +940~+1100 / 末项 15980",
  has(f.prog, "const maxLevel = 30;") && has(f.prog, "const growthScale = 1.4;")
  && has(f.prog, "11820, 12800, 13820, 14880, 15980,")
  && has(f.prog, "26~30 级继续递推：+940 / +980 / +1020 / +1060 / +1100")
  && !has(f.prog, "const maxLevel = 25;") && !has(f.prog, "const growthScale = 1.3;")
  && /const expToNext = Object\.freeze\(\[([\s\S]*?)\]\);/.test(f.prog)
  && (f.prog.match(/const expToNext = Object\.freeze\(\[([\s\S]*?)\]\);/)[1].match(/\d+/g) || []).length === 30);

check("A2 VM 真实模块：30 项经验 / need(30)=0 / 递推差值 / statsAt(30) 罗卡尔 516/104/40/52 / grant 封顶 / 31 溢出收敛",
  (() => { try {
    const ctx = { console, Math, Number, Object, Array, String, JSON };
    ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
    vm.runInContext(f.prog, ctx, { filename: "character-progression.js" });
    const r = vm.runInContext(`(() => {
      const P = window.CharacterProgression;
      const tpl = { id: "lokar", stats: { maxHp: 124, attack: 10, magic: 5, speed: 11 } };
      const stats = Array.from({ length: 31 }, (_, lv) => P.statsAt(tpl, lv));
      const diffs = P.expToNext.slice(25).map((v, i) => v - (i ? P.expToNext[24 + i] : P.expToNext[24]));
      const hero = { id: "lokar", level: 29, exp: 0, stats: { ...tpl.stats }, locked: false };
      const gained = P.grant(hero, 999999, tpl);
      return {
        cap: P.maxLevel, scale: P.growthScale, n: P.expToNext.length,
        last: P.expToNext[29], diffs, need30: P.need(30), need29: P.need(29),
        total: P.expToNext.reduce((a, b) => a + b, 0),
        full: stats[30], base: stats[0],
        mono: P.statKeys.every(k => stats.every((s, i) => !i || s[k] >= stats[i - 1][k])),
        integer: stats.every(s => P.statKeys.every(k => Number.isSafeInteger(s[k]))),
        overflow: JSON.stringify(P.statsAt(tpl, 31)) === JSON.stringify(stats[30]),
        grant: { level: gained.level, exp: hero.exp,
          eq: JSON.stringify(hero.stats) === JSON.stringify(stats[30]) },
      };
    })()`, ctx);
    return r.cap === 30 && r.scale === 1.4 && r.n === 30 && r.last === 15980
      && r.diffs.join() === "940,980,1020,1060,1100" && r.need30 === 0 && r.need29 === 15980
      && r.total === 162810 && r.full.maxHp === 516 && r.full.attack === 104
      && r.full.magic === 40 && r.full.speed === 52 && r.base.maxHp === 124
      && r.mono && r.integer && r.overflow
      && r.grant.level === 30 && r.grant.exp === 0 && r.grant.eq;
  } catch (e) { console.error("A2 VM", e.message); return false; } })());

check("A3 VM 管家手册 MAX_LEVEL 动态跟随成长模块：30 判满级 / 29 不判 / 改 31 后跟随 / 恢复",
  (() => { try {
    const ctx = { console, Math, Number, Object, Array, String, JSON };
    ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
    vm.runInContext(f.prog, ctx, { filename: "character-progression.js" });
    vm.runInContext(read(S + "butler-manual-feats.js"), ctx, { filename: "butler-manual-feats.js" });
    ctx.window.GameData = { characters: [], missions: [], enemies: {}, difficulties: {} };
    vm.runInContext(f.butler, ctx, { filename: "butler-manual-progress.js" });
    const r = vm.runInContext(`(() => {
      const P = window.ButlerManualProgress, Q = window.CharacterProgression;
      const st = lv => ({ butlerFeats: [], flags: {}, chars: [{ id: "lokar", level: lv, locked: false }] });
      const out = { max: P.MAX_LEVEL, at30: P.heroList(st(30))[0].maxed,
        at29: P.heroList(st(29))[0].maxed };
      const saved = Q.maxLevel; Q.maxLevel = 31;
      out.dyn31 = P.MAX_LEVEL === 31 && P.heroList(st(31))[0].maxed === true;
      Q.maxLevel = saved; out.restored = P.MAX_LEVEL === 30;
      return out;
    })()`, ctx);
    return r.max === 30 && r.at30 === true && r.at29 === false && r.dyn31 && r.restored;
  } catch (e) { console.error("A3 VM", e.message); return false; } })());

check("A4 VM 30 级全库极值：星野海一 878 生命 / 米尔尤拉 123 攻 122 速 / 奥菲莉亚与贝丝妲 127 魔",
  (() => { try {
    const ctx = { console, Math, Number, Object, Array, String, JSON };
    ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
    for (const name of ["data-characters-core.js", "data-characters-extra.js",
      "data-future-characters.js", "data-new-characters.js", "data-roman.js",
      "data-muzan.js", "data-fused-girl.js", "data-ivandi.js", "data-characters.js"])
      vm.runInContext(read(S + name), ctx, { filename: name });
    vm.runInContext(f.prog, ctx, { filename: "character-progression.js" });
    const r = vm.runInContext(`(() => {
      const C = window.GameDataCharacters, P = window.CharacterProgression;
      const rows = C.map(c => ({ id: c.id, ...P.statsAt(c, 30) }));
      const top = k => [...rows].sort((a, b) => b[k] - a[k])[0];
      return { n: rows.length, hp: top("maxHp"), atk: top("attack"),
        mag: top("magic"), spd: top("speed"),
        mags: rows.filter(x => x.magic === 127).map(x => x.id) };
    })()`, ctx);
    return r.n === 38 && r.hp.id === "hoshino_kaiichi" && r.hp.maxHp === 878
      && r.atk.id === "mieryula" && r.atk.attack === 123
      && r.spd.id === "mieryula" && r.spd.speed === 122
      && r.mag.magic === 127 && r.mags.includes("ophelia") && r.mags.includes("besta");
  } catch (e) { console.error("A4 VM", e.message); return false; } })());

check("A5 479 设计稿参数与待办第 3 项落地；639 魔王城入口成对去掉 devLocked 已开放",
  has(f.design, "| 等级上限 | 提高至 30 级 |") && has(f.design, "| 属性成长幅度 | 增加 40% |")
  && has(f.design, "30 级经验曲线延续既有「每级所需经验按 +40 等差递增」的末段规律")
  && has(f.design, "3. 30 级经验曲线、`growthScale` 与 6 倍经验倍率落地；")
  && has(f.brandik, "| 等级上限 | 30 级 | 25 级 |")
  && !has(f.world, "devLocked: true") && has(f.world, "demon_castle: 6") === false
  && has(f.prog, "demon_castle: 6"));

check("A6 历史护栏与实机夹具同步 30 级口径（349 取样 26/30、481 A3、tenri 系列、all-stats C6、butler 三套）",
  has(f.g349, "const p21 = partyAt(26), p25 = partyAt(30);")
  && has(f.g349, "prog.maxLevel === 30 && prog.growthScale === 1.4")
  && has(f.g349, "prog.expToNext[29] === 15980")
  && has(f.g481, "631 落地全局 maxLevel 30 与 growthScale 1.4")
  && has(f.i481, 'replace("const maxLevel = 30;", "const maxLevel = 25;")')
  && has(f.g400, "c2.CharacterProgression = { maxLevel: 30 };")
  && has(f.tags, "上限 30 / 成长 1.4") && has(f.tags, "const stats = Array.from({ length: 31 }")
  && has(f.scaff, "等级上限 30（631 口径）")
  && has(f.stats, '"C6 罗曼满级插值') && has(f.stats, "0~30 级插值（等级上限 30 / 成长 ×1.4")
  && has(f.prog, "631 魔国首都布兰迪克：魔王城设计稿参数落地（479 待办清单第 3 项）"));

// 650 收拾 631 时点快照：公告每轮替换、catalog 每轮登记、版本戳每轮递增，
// 把 A7/A8 里写死的「计数 928 / lives 719 / 版本戳 669 / 承接 639」换成
// 动态一致性断言（计数跟 catalog 实测、版本戳 html 与 pkg 互校、公告只查结构），
// 既保住 631 的登记/记忆/实机清单口径，也不会再随轮次推进必然打红。
const catalogTests = require("./qa-test-catalog.js").tests.length;
const liveCount = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(name => name.startsWith("test-") && name.endsWith(".js")).length;
const htmlVer = (f.html.match(/20260915-(\d+)/) || [])[1] || "";
const pkgVer = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
const noticeItems = (f.recent.match(/items: \["/g) || []).length;

check("A7 631 公告结构 / 三处记忆 / catalog 登记 / 475 计数动态同步 / 版本戳一致 / 实机清单",
  has(f.recent, "window.UpdateNoticeRecent = [{ title:")
  && has(f.recent, "只保留本条最新内容")
  && (f.recent.match(/title: "/g) || []).length === 1
  && noticeItems === 1
  && /badge: "\d{4}\.\d{2}\.\d{2}"/.test(f.notice)
  && has(f.agents, "631 等级上限 30 级") && has(f.diary, "## §631")
  && has(f.english, "631 canon")
  && ["check-631-level-cap-30.js", "check-631-injects.js",
    "test-631-level-cap-30-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, `C.tests.length === ${catalogTests}`)
  && has(f.audit475, `lives.length === ${liveCount}`)
  && htmlVer && htmlVer === pkgVer && Number(htmlVer) >= 669
  && ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "E1"]
    .every(x => has(f.live, `ck("${x}`))
  && has(f.live, "631 等级上限30级真实浏览器实机"));

check("A8 既有口径无回归：628 公告清理 / 630 母乳 / 627 响应规则 / 189 行安全拆分 / 11 组 bundle",
  has(f.g628, "628 四项复查护栏") && has(f.g629, "629 再次复查玛薇卡护栏")
  && has(f.g630, "630 调整玛薇卡AI护栏") && has(f.g627, "627 手动响应牌护栏")
  && has(f.lineCount, "const HARD = 189;") && has(f.safeSplit, "316/317 严格检查")
  && !has(f.recent, "【630 调整玛薇卡AI / 母乳发动口径】用户")
  && has(f.recent, "window.UpdateNoticeRecent = [{ title:")
  && noticeItems === 1);

console.log(`\n631 等级上限30级护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
