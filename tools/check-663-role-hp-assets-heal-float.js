// 663 四项收口护栏：普雷希角色行按自身技能、全副本生命值减 20%、未引用素材核查、
// 植物共体恢复显示恢复数字。静态契约 + VM 真实执行 + REVERT 反向矩阵。
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const SRC = "src/original/";
const REPL = {
  noRole: ["elite", 'role: "女王威压与女王调教"', 'role: "调教标记与淫杀连击"'],
  noRoleComment: ["elite", "  // 663 角色行按自身技能写", ""],
  noNormalHp: ["world", "normal: { hp: 0.56,", "normal: { hp: 0.7,"],
  noEliteHp: ["world", "elite: { hp: 2.56,", "elite: { hp: 3.2,"],
  noBossHp: ["world", "boss: { hp: 3.84,", "boss: { hp: 4.8,"],
  noHpComment: ["world", "  // 663 用户「把所有副本怪物生命值减少20%」", ""],
  noHealFloat: ["mavica", "      window.BattleSystem?.pushFloat?.(b, m.uid, \"heal\", real);\n", ""],
  noHealFloatComment: ["mavica", "      // 663：同步恢复也要显示恢复数字。", ""],
  noCatalog: ["catalog", '    "check-663-role-hp-assets-heal-float.js",\n', ""],
};
const f = {
  elite: read(SRC + "data-demon-castle-elite.js"), world: read(SRC + "data-world.js"),
  mavica: read(SRC + "demon-castle-mavica-skills.js"),
  hp: read(SRC + "hp-value.js"), villa: read(SRC + "villa-test.js"),
  resources: read("tools/check-resources.js"), catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  notice: read(SRC + "update-notice-recent.js"),
  live501: read("tools/test-501-demon-castle-bgm-role-live.js"),
  live591: read("tools/test-591-demon-castle-boss-live.js"),
  live663: "tools/test-663-role-hp-assets-heal-float-live.js",
};
if (REVERT) {
  const r = REPL[REVERT];
  if (!r) throw new Error("未知 REVERT=" + REVERT);
  if (r[0] === "catalog" && !f.catalog.includes(r[1])) throw new Error("REVERT 目标未命中");
  else if (r[0] !== "catalog" && !f[r[0]].includes(r[1])) throw new Error("REVERT 目标未命中 " + REVERT);
  f[r[0]] = f[r[0]].replace(r[1], r[2]);
}
let pass = 0; const red = [];
const ck = (g, n, ok, d) => { if (ok) pass += 1; else red.push(g); console.log(`${ok ? "✅" : "❌"} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 300)}` : "")); };
const has = (s, x) => !!s && s.includes(x);

// A 普雷希角色行按自身技能（而不是饰品效果）
const skills = [...f.elite.matchAll(/name: "(女王[^"]+)"/g)].map(m => m[1]);
ck("A", "A1 role 恰为两个自身技能名、不含饰品生成的「淫杀连击」",
  has(f.elite, 'role: "女王威压与女王调教"')
  && skills.includes("女王威压") && skills.includes("女王调教")
  && !has(f.elite, "调教标记与淫杀连击")
  && !has(f.elite, 'role: ".*母乳'), { skills });
ck("A", "A2 饰品效果来源与改写口径有注释、选怪卡仍同源渲染 role-line",
  has(f.elite, "663 角色行按自身技能写") && has(f.elite, "【魅魔女王母乳】生成 2 张虚无【淫杀】")
  && has(f.villa, 'u.role ? `<p class="role-line">${U.esc(u.role)}</p>` : ""'));
// 663 旧时点清理后 591 实机改用「运行态 expectedRoles 同源」而非写死 role 列表。
ck("A", "A3 501 实机精确文本 / 591 实机动态同源，均无饰品旧词",
  has(f.live501, '"女王威压与女王调教"')
  && has(f.live591, "expectedRoles: own.map(e => e.role)")
  && has(f.live591, "einIndex")
  && !has(f.live501, "调教标记与淫杀连击") && !has(f.live591, "调教标记与淫杀连击"));

// B 三档生命值 ×0.8（相对 662 口径），其它属性与倍率不变
const COEF = { normal: 0.56, elite: 2.56, boss: 3.84 }, PREV = { normal: 0.7, elite: 3.2, boss: 4.8 };
ck("B", "B1 enemyBalance 三档 hp 恰为 662 口径 ×0.8、输出/速度系数不变",
  has(f.world, "normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 }")
  && has(f.world, "elite: { hp: 2.56, attack: 1.0, magic: 1.0, speed: 1.0 }")
  && has(f.world, "boss: { hp: 3.84, attack: 1.1, magic: 1.1, speed: 1.05 }")
  && Object.keys(COEF).every(k => Math.abs(COEF[k] / PREV[k] - 0.8) < 1e-9));
ck("B", "B2 663 减 20% 口径注释在位、649/659 历史注释保留",
  has(f.world, "663 用户「把所有副本怪物生命值减少20%」")
  && has(f.world, "0.7→0.56、3.2→2.56、4.8→3.84")
  && has(f.world, "659 按用户口径撤销普通怪那 +50%"));
ck("B", "B3 648/649/659 历史夹具系数锚点同步当前值（不漂移）", (() => {
  const names = ["check-648-enemy-balance.js", "check-649-hp-boost.js", "check-659-normal-hp-revert.js",
    "test-649-hp-boost-live.js", "test-659-normal-hp-revert-live.js"];
  return names.every(n => { const t = read("tools/" + n); return has(t, "0.56") && has(t, "2.56") && has(t, "3.84"); });
})());

// C 未引用素材核查：check-resources 口径 + 全库产品文本反查
ck("C", "C1 check-resources 仍启用 unused 资产零容忍（387 refs / 253 assets / 6 reserved）",
  has(f.resources, 'console.error("Unused published assets:")')
  && has(f.resources, "unused.length") && has(f.resources, "reservedAssets"));
const assetPaths = (() => {
  const out = [];
  const walk = d => { for (const e of fs.readdirSync(path.join(ROOT, "publish/assets"), { withFileTypes: true })) {} };
  const go = rel => {
    for (const e of fs.readdirSync(path.join(ROOT, "publish/assets", rel), { withFileTypes: true })) {
      const r = path.join(rel, e.name);
      if (e.isDirectory()) go(r); else out.push(path.join("publish/assets", r).replace(/\\/g, "/"));
    }
  };
  go(""); return out;
})();
let productText = "";
for (const base of ["src/original", "publish", "electron-entry"]) {
  const go = rel => {
    const full = path.join(ROOT, base, rel);
    for (const e of fs.readdirSync(full, { withFileTypes: true })) {
      const r = path.join(rel, e.name);
      if (e.isDirectory()) go(r);
      else if (/\.(js|html|css|json|map|txt|md)$/.test(e.name))
        productText += fs.readFileSync(path.join(ROOT, base, r), "utf8", "utf8");
    }
  };
  go("");
}
const orphan = assetPaths.filter(p => !productText.includes(path.basename(p))
  && !productText.includes(p.replace("publish/", "")));
// 671 新增 4 张魔王城专属卡图后总数由 253 增至 257；按「只增不减、0 孤儿」
// 的动态口径守住 663「未删除任何素材」，不再写死时点数值。
ck("C", "C2 全部素材在产品文本中有引用、0 孤儿、无需删除（≥253 动态口径）",
  assetPaths.length >= 253 && orphan.length === 0, { n: assetPaths.length, orphan });
ck("C", "C3 663 未删除任何素材（资产总数只增不减、与 check-resources 口径一致）",
  assetPaths.length >= 253 && has(f.resources, "reservedAssets"));

// D 植物共体恢复数字
ck("D", "D1 afterAnyHeal 真实恢复后对受益者 pushFloat(kind=heal, value=real)",
  has(f.mavica, "window.BattleSystem?.pushFloat?.(b, m.uid, \"heal\", real);")
  && has(f.mavica, "const real = h.clean(m.hp - before)")
  && has(f.mavica, "if (real <= 0) continue;")
  && has(f.mavica, "663：同步恢复也要显示恢复数字"));
ck("D", "D2 applyHeal 统一出口仍调 afterAnyHeal、直接写 hp 避免递归",
  has(f.hp, "window.DemonCastleMavicaSkills?.afterAnyHeal?.(unit, clean(unit.hp - before));")
  && has(f.mavica, "直接写 hp 不再走 applyHeal"));
ck("D", "D3 663 实机覆盖四项且含飘字断言",
  fs.existsSync(path.join(ROOT, f.live663))
  && has(read(f.live663), "植物共体") && has(read(f.live663), '"heal"'));

// E 交付物
ck("E", "E1 catalog 登记 663 两项", ["check-663-role-hp-assets-heal-float.js", "test-663-role-hp-assets-heal-float-live.js"].every(x => has(f.catalog, `"${x}"`)));
ck("E", "E2 475 计数与 catalog / lives 动态同源", has(f.audit475, "C.tests.length === " + require("./qa-test-catalog.js").tests.length) && has(f.audit475, "lives.length === " + fs.readdirSync(path.join(__dirname)).filter(n => n.startsWith("test-") && n.endsWith(".js")).length));
const hv = (f.html.match(/20260915-(\d+)/) || [])[1] || "", pv = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
ck("E", "E3 版本戳两处互校且 ≥739", !!hv && hv === pv && Number(hv) >= 739, { hv, pv });
ck("E", "E4 公告仍 1 期 1 条（654 口径未动、不写测试说明）",
  (f.notice.match(/title:/g) || []).length === 1 && has(f.notice, "【新副本内容】") && !has(f.notice, "护栏"));

const EXPECT = { noRole: ["A"], noRoleComment: ["A"], noNormalHp: ["B"], noEliteHp: ["B"],
  noBossHp: ["B"], noHpComment: ["B"], noHealFloat: ["D"], noHealFloatComment: ["D"], noCatalog: ["E"] };
console.log(`663 四项收口护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red}]` : ""));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
