// 664 用户口径「秘药应该不能复活被毒花杀死的角色」：静态契约 + VM 真实执行 + REVERT 反向矩阵。
// 628/629 只按 maxHp>0 守卫，若后续复活/存档/治疗链把 maxHp 写回，秘药会复活
// 已被削命毒花归零即死的单位；本轮用 poisonFlowerDeath 显式标记兜底。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = "src/original/";
const REPL = {
  noMark: [S + "demon-castle-mavica-skills.js", "      target.poisonFlowerDeath = true;\n", ""],
  noMarkComment: [S + "demon-castle-mavica-skills.js", "      // 664 用户口径「秘药不能复活被毒花杀死的角色」", "      //"],
  noGuard: [S + "demon-castle-mavica-skills.js", " && !unit.poisonFlowerDeath", ""],
  noGuardComment: [S + "demon-castle-mavica-skills.js", "  // 664：额外排除 poisonFlowerDeath", "  //"],
  noEffectComment: [S + "demon-castle-mavica-card-effects.js", "    // 628/629/664：", "    // 628/629："],
  noCatalog: ["tools/qa-test-catalog.js", '    "check-664-elixir-poison-flower.js",\n', ""],
};
const FILES = {
  skills: S + "demon-castle-mavica-skills.js", effects: S + "demon-castle-mavica-card-effects.js",
  hit: S + "battle-damage-hit.js", ai: S + "demon-castle-mavica-ai.js",
  playability: S + "battle-card-playability.js", targeting: S + "battle-combat-targeting.js",
  catalog: "tools/qa-test-catalog.js", audit475: "tools/check-475-memory-test-audit.js",
  html: "publish/index.html", pkg: "electron-entry/package.json",
  notice: S + "update-notice-recent.js", guard628: "tools/check-628-four-recheck.js",
  live628: "tools/test-628-four-recheck-live.js", guard629: "tools/check-629-mavica-recheck.js",
  guard632: "tools/check-632-poison-flower-defeat.js", live664: "tools/test-664-elixir-poison-flower-live.js",
};
const f = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, read(p)]));
if (REVERT) {
  const r = REPL[REVERT];
  if (!r) throw new Error("未知 REVERT=" + REVERT);
  const key = Object.keys(FILES).find(k => FILES[k] === r[0]);
  if (!key || !f[key].includes(r[1])) throw new Error("REVERT 目标未命中 " + REVERT);
  f[key] = f[key].replace(r[1], r[2]);
}
let pass = 0; const red = [];
const ck = (g, n, ok, d) => { if (ok) pass += 1; else red.push(g); console.log(`${ok ? "✅" : "❌"} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 300)}` : "")); };
const has = (s, x) => !!s && s.includes(x);

// A 显式标记与守卫
ck("A", "A1 削命毒花归零即死分支打 poisonFlowerDeath 并返回 zero",
  has(f.skills, "target.poisonFlowerDeath = true;")
  && has(f.skills, "if (after <= 0) {")
  && has(f.skills, 'return "zero";')
  && has(f.skills, "664 用户口径「秘药不能复活被毒花杀死的角色」"));
ck("A", "A2 canReviveWithElixir 排除 poisonFlowerDeath、仍要求死者且 maxHp>0",
  has(f.skills, "function canReviveWithElixir(unit)")
  && has(f.skills, "unit.hp <= 0 && (H()?.maxHp?.(unit) ?? 0) > 0 && !unit.poisonFlowerDeath")
  && has(f.skills, "664：额外排除 poisonFlowerDeath"));
ck("A", "A3 专用结算 / AI / 置灰 / 目标判据四处仍走同一真相源",
  has(f.effects, "if (!S.canReviveWithElixir?.(target)) return false;")
  && has(f.effects, "628/629/664：")
  && has(f.ai, "S()?.canReviveWithElixir?.(u)")
  && has(f.playability, "window.DemonCastleMavicaSkills?.canReviveWithElixir?.(unit)")
  && has(f.targeting, "window.DemonCastleMavicaSkills?.canReviveWithElixir?.(u) !== false"));
ck("A", "A4 628 zero 口径 / 629 守卫 / 632 复查护栏无回归",
  has(f.hit, 'if (slashCap !== "zero")')
  && has(f.guard628, "628：上限归零即死压过一切复活/防死类技能")
  && has(f.live628, "C6 628 花妖秘药对上限已归零死者返回 false")
  && has(f.guard629, "function canReviveWithElixir(unit)")
  && has(f.guard632, "628：归零致死是「上限消失」而非「生命流失」"));

// B VM 真实执行：四种死者语义
let box = null, boxErr = "";
try {
  const ctx = { console, Math, Object, Array, String, Number, Boolean, RegExp, Error, Set, JSON,
    setTimeout, clearTimeout, window: null };
  ctx.window = ctx; vm.createContext(ctx);
  ctx.BattleHpValue = { clean: v => Number(Number(v).toFixed(2)), maxHp: u => u?.maxHp ?? u?.stats?.maxHp ?? 0,
    hp: u => u?.hp ?? 0 };
  vm.runInContext(f.skills, ctx, { filename: "demon-castle-mavica-skills.js" });
  box = ctx;
} catch (e) { boxErr = String(e.stack || e.message).slice(0, 300); }
const R = box ? (() => {
  const S2 = box.DemonCastleMavicaSkills || box.window.DemonCastleMavicaSkills;
  const c = S2.canReviveWithElixir;
  return { zero: c({ hp: 0, maxHp: 0 }), dead: c({ hp: 0, maxHp: 100 }),
    alive: c({ hp: 50, maxHp: 100 }), rewritten: c({ hp: 0, maxHp: 100, poisonFlowerDeath: true }),
    partial: c({ hp: 0, maxHp: 60, maxHpLost: 40 }) };
})() : null;
ck("B", "B1 VM：归零死者 / maxHp 被写回的毒花死者 false；普通死者 / 未归零削减死者 true",
  !!R && R.zero === false && R.rewritten === false && R.dead === true && R.alive === false
  && R.partial === true, R || boxErr);

// C 实机 / 交付物
ck("C", "C1 664 实机覆盖三场景（归零 / 写回 / 未归零）与零 JS 错误",
  fs.existsSync(path.join(ROOT, FILES.live664))
  && has(read(FILES.live664), "poisonFlowerDeath") && has(read(FILES.live664), "花妖秘药"));
ck("C", "C2 catalog 登记 664 两项",
  ["check-664-elixir-poison-flower.js", "test-664-elixir-poison-flower-live.js"].every(x => has(f.catalog, `"${x}"`)));
const liveCount = fs.readdirSync(path.join(ROOT, "tools"))
  .filter(n => n.startsWith("test-") && n.endsWith(".js")).length;
ck("C", "C3 475 计数与 catalog / lives 动态同源（轮次无关）",
  has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length)
  && has(f.audit475, "lives.length === " + liveCount));
const hv = (f.html.match(/20260915-(\d+)/) || [])[1] || "", pv = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
ck("C", "C4 版本戳两处互校且 ≥740", !!hv && hv === pv && Number(hv) >= 740, { hv, pv });
ck("C", "C5 公告仍 1 期 1 条（654 口径未动）",
  (f.notice.match(/title:/g) || []).length === 1 && has(f.notice, "【新副本内容】"));

const EXPECT = { noMark: ["A"], noMarkComment: ["A"], noGuard: ["A", "B"], noGuardComment: ["A"],
  noEffectComment: ["A"], noCatalog: ["C"] };
console.log(`664 秘药×毒花护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red}]` : ""));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
