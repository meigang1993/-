// 599 回归魔眼头像花色徽章 · 静态 + VM + REVERT
// 用户「回归魔眼，角色头像好像没有显示花色，参考拉芙技能，鬼牌狂欢」。
// 591 把「记录花色显示在角色牌上」做成状态栏里 9px 的「魔眼♥」文字胶囊
// （33×16，头像右上角），花色小到玩家看不见；591 护栏 / 实机只验类名存在，
// 从未量过真实 DOM 的字号与位置，一路漏到实机。现按拉芙【鬼牌狂欢】
// jokerSuitMark 同款做头像中央大花色圆牌，并把 DOM 量测与必检清单写进护栏。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const f = {
  marks: read(S + "ui-info-marks.js"), info: read(S + "ui-info.js"),
  units: read(S + "ui-battle-units.js"), status: read(S + "ui-battle-units-status.js"),
  css: read("publish/battle-units.css"),
  skills: read(S + "demon-castle-boss-skills.js"),
  data: read(S + "data-demon-castle-boss.js"),
  live599: read("tools/test-599-magic-eye-suit-badge-live.js"),
  check591: read("tools/check-591-demon-castle-boss.js"),
  live591: read("tools/test-591-demon-castle-boss-live.js"),
  notice: read(S + "update-notice-recent.js"),
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  agents: read(".ohmyagent/AGENTS.md"), diary: read("docs/开发日记.md"),
  english: read("docs/original/game-settings.md"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
const INJECTS = require("./check-599-injects.js");
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const check = (name, ok, detail) => {
  const id = name.slice(0, name.indexOf(" ")).trim();
  if (ok) pass += 1; else red.push(id);
  console.log(`${ok ? "✅" : "❌"} ${name}` + (!ok && detail ? `  ← ${JSON.stringify(detail).slice(0, 1000)}` : ""));
};
const has = (s, x) => !!s && s.includes(x);

// ── A 静态 ──
check("A1 magicEyeSuitMark 单一真相源：同款 joker-suit-badge 大圆牌、四花色/红黑/存活/艾恩判据、完整悬停说明、两处头像挂点、状态栏不再重复",
  has(f.marks, "function magicEyeSuitMark(u)")
  && has(f.marks, '["♥", "♦", "♠", "♣"].includes(u.magicEyeSuit)')
  && has(f.marks, 'u?.ai === "demon_queen_ein"')
  && has(f.marks, "u.hp <= 0")
  && has(f.marks, 'const red = u.magicEyeSuit === "♥" || u.magicEyeSuit === "♦"')
  && has(f.marks, "joker-suit-badge magic-eye-suit-badge")
  && has(f.marks, "与记录花色相同的实体牌伤害后，你获得所有敌方角色各1张手牌")
  && has(f.marks, "jokerSuitMark, magicEyeSuitMark, artinaSuitMark")
  && has(f.info, "jokerSuitMark, magicEyeSuitMark, artinaSuitMark")
  && has(f.info, "14 个状态标记")
  && (f.units.match(/I\.magicEyeSuitMark\(/g) || []).length === 2
  && !has(f.status, "status-icon magic-eye-suit")
  && has(f.status, "599 起改由 GameUIInfoMarks.magicEyeSuitMark")
  && has(f.css, ".joker-suit-badge.magic-eye-suit-badge")
  && has(f.css, ".joker-suit-badge.red") && has(f.css, ".joker-suit-badge.black")
  && has(f.css, ".active-portrait-shell .joker-suit-badge"));
check("A2 591 历史护栏/实机同步到新徽章口径：不再只验状态栏类名，改验真实 DOM 大圆牌",
  has(f.check591, "function magicEyeSuitMark(u)")
  && has(f.check591, "!has(f.units, \"status-icon magic-eye-suit\")")
  && has(f.check591, "599：回归魔眼花色徽章按拉芙【鬼牌狂欢】同款")
  && has(f.live591, ".joker-suit-badge.magic-eye-suit-badge")
  && has(f.live591, "C.eyeMark.text === C.suit")
  && has(f.live591, "!C.badges.some(x => /magic-eye-suit/.test(x))"));
check("A3 599 实机走真实 DOM 量测：computedStyle / getBoundingClientRect、四花色矩阵、死亡与非法花色负向、大头像、拉芙鬼牌狂欢对照、零机制回归",
  ["getComputedStyle", "getBoundingClientRect", "status-icon.magic-eye-suit",
    "回归魔眼记录花色", "active-portrait-shell", "raff_assassin",
    "鬼牌狂欢判定", "afterDamageTaken", "回归魔眼记录花色",
    "26×26", "18px", "34×34", "24px"]
    .every(k => has(f.live599, k))
  && has(f.live599, "599 回归魔眼头像花色徽章实机")
  && has(f.live599, "for (const suit of [\"♥\", \"♦\", \"♠\", \"♣\"])"));
check("A4 497 必检清单补强：判定记录花色类技能必须头像大花色徽章显示，写入 AGENTS 与公告内嵌【628 四项复查 / 公告清理】",
  has(f.agents, "599 回归魔眼头像花色徽章")
  && has(f.agents, "头像中央大花色圆牌")
  && has(f.notice, "【628 四项复查 / 公告清理】") && f.notice.split("\n").length === 6
  && has(f.notice, "鬼牌狂欢") && has(f.notice, "9px"));
check("A5 版本戳与 electron 一致 / catalog 3 项 / 475 计数 857 / 四处记忆 / 技能描述口径未改",
  (() => {
    const V = (f.html.match(/20260915-\d+/) || [])[0];
    return !!V && has(f.pkg, `"version": "26.0915.${V.split("-")[1]}"`);
  })()
  && ["check-599-magic-eye-suit-badge.js", "check-599-injects.js",
    "test-599-magic-eye-suit-badge-live.js"].every(x => has(f.catalog, `"${x}"`))
  && has(f.audit475, "C.tests.length === 922")
  && has(f.agents, "599 回归魔眼头像花色徽章") && has(f.diary, "## §599")
  && has(f.english, "599 canonical")
  && has(f.data, "记录的花色显示在角色牌上")
  && has(f.skills, "useMagicEye") && has(f.skills, "actor.magicEyeSuit = judge.card.suit"));

// ── B VM 真实执行 ui-info-marks.js ──
function vmRun() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(f.marks, ctx, { filename: "ui-info-marks.js" });
  const M = ctx.window.GameUIInfoMarks();
  const ein = hp => ({ ai: "demon_queen_ein", id: "demon_queen_ein",
    ref: "demon_queen_ein", hp, magicEyeSuit: undefined });
  const out = { rows: [], cases: {} };
  for (const suit of ["♥", "♦", "♠", "♣"]) {
    const u = ein(100); u.magicEyeSuit = suit;
    const s = M.magicEyeSuitMark(u) || "";
    out.rows.push({ suit, text: (s.match(/>([^<]+)<\/span>/) || [])[1] || "",
      red: /\bred\b/.test(s), black: /\bblack\b/.test(s),
      joker: /joker-suit-badge/.test(s), eye: /magic-eye-suit-badge/.test(s),
      title: /回归魔眼记录花色/.test(s) && /获得所有敌方角色各1张手牌/.test(s) });
  }
  const show = u => M.magicEyeSuitMark(u);
  out.cases = {
    dead: show(Object.assign(ein(0), { magicEyeSuit: "♠" })),
    noEye: show(ein(100)),
    badSuit: show(Object.assign(ein(100), { magicEyeSuit: "★" })),
    other: show({ ai: "someone", id: "someone", ref: "someone", hp: 100,
      magicEyeSuit: "♥" }),
    raff: M.jokerSuitMark({ ai: "raff_assassin", hp: 100,
      jokerSuit: "♥", jokerMode: "red" }),
    raffNoEye: M.magicEyeSuitMark({ ai: "raff_assassin", hp: 100,
      jokerSuit: "♥" }),
  };
  return out;
}
let V = null, vmErr = "";
try { V = vmRun(); } catch (e) { vmErr = e.message + " " + (e.stack || "").slice(0, 300); }
check("B1 VM 四花色徽章：文本=花色、♥♦ 红 / ♠♣ 黑、复用 joker 大圆牌类、悬停说明完整",
  !vmErr && V.rows.length === 4 && V.rows.every((r, i) =>
    r.text === ["♥", "♦", "♠", "♣"][i]
    && (i < 2 ? r.red && !r.black : r.black && !r.red)
    && r.joker && r.eye && r.title),
  { vmErr, rows: V?.rows });
check("B2 VM 负向与对照：死亡 / 未开眼 / 非法花色 / 非艾恩单位零徽章，拉芙鬼牌狂欢不串徽章",
  !vmErr && Object.values(V.cases).filter(x => x === "").length === 5
  && V.cases.dead === "" && V.cases.noEye === "" && V.cases.badSuit === ""
  && V.cases.other === "" && V.cases.raffNoEye === ""
  && /鬼牌狂欢判定/.test(V.cases.raff) && />♥<\/span>/.test(V.cases.raff)
  && !/magic-eye-suit-badge/.test(V.cases.raff),
  { vmErr, cases: V?.cases });

console.log(`\n599 回归魔眼头像花色徽章护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red.join(", ")}]` : ""));
if (REVERT) {
  const want = INJECTS.expected[REVERT];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? "PRECISE_OK" : `PRECISE_FAIL want=[${want}] got=[${red}]`);
  if (!ok) process.exitCode = 1;
} else if (red.length) process.exitCode = 1;
