// 649 生命加压护栏（659 按用户口径撤销普通怪 +50%）：精英/BOSS ×2 保留、普通怪回 648 基线 0.7，且只动生命值（REVERT 精准打红）。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const S = "src/original/";
const REVERT = process.env.REVERT || "";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const f = { world: read(S + "data-world.js"), data: read(S + "data.js"),
  guard648: read("tools/check-648-enemy-balance.js"), live648: read("tools/test-648-enemy-balance-live.js") };
const INJECTS = {
  noNormalHp: x => { x.world = x.world.replace("normal: { hp: 0.56,", "normal: { hp: 1.05,"); },
  noEliteHp: x => { x.world = x.world.replace("elite: { hp: 2.56,", "elite: { hp: 1.6,"); },
  noBossHp: x => { x.world = x.world.replace("boss: { hp: 3.84,", "boss: { hp: 2.4,"); },
  noAtkUnchanged: x => { x.world = x.world.replace("normal: { hp: 0.56, attack: 0.9,", "normal: { hp: 0.56, attack: 0.5,"); },
  noGuardSync: x => { x.guard648 = x.guard648.replace('"normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 }"', '"normal: { hp: 1.05, attack: 0.9, magic: 0.9, speed: 0.95 }"'); },
};
if (REVERT) { if (!INJECTS[REVERT]) throw new Error("未知 REVERT=" + REVERT); INJECTS[REVERT](f); }
let pass = 0; const red = [];
const ck = (n, ok, d) => { if (ok) pass += 1; else red.push(String(n)[0]); console.log(`${ok ? "✅" : "❌"} ${n}` + (!ok && d ? ` ← ${String(JSON.stringify(d)).slice(0, 250)}` : "")); };
const has = (s, x) => !!s && s.includes(x);

// A 系数：以 648 基线为分母，659 撤销普通怪 ×1.5（回 0.7）、精英/领主保留 ×2
const NORMAL_OLD = 0.7, ELITE_OLD = 1.6, BOSS_OLD = 2.4;
ck("A1 663 全档减20%：生命系数 0.7→0.56（普通怪，相对 648 基线 0.8）", has(f.world, "normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 }")
  && Math.abs(0.56 / NORMAL_OLD - 0.8) < 1e-9);
ck("A2 精英生命系数 1.6→2.56（+100% 后 663 再减20%）", has(f.world, "elite: { hp: 2.56, attack: 1.0, magic: 1.0, speed: 1.0 }")
  && Math.abs(2.56 / ELITE_OLD - 1.6) < 1e-9);
ck("A3 领主生命系数 2.4→3.84（+100% 后 663 再减20%）", has(f.world, "boss: { hp: 3.84, attack: 1.1, magic: 1.1, speed: 1.05 }")
  && Math.abs(3.84 / BOSS_OLD - 1.6) < 1e-9);
ck("A4 注释写明 649 加压与 659 撤销口径", has(f.world, "649 生命值专项加压")
  && has(f.world, "659 按用户口径撤销普通怪那 +50%") && has(f.world, "只动生命值"));

// B 改动范围：攻击/魔力/速度系数与 648 一致，装配点仍单一
ck("B1 三档攻击/魔力/速度系数保持 648 原值（0.9/0.9/0.95、1.0/1.0/1.0、1.1/1.1/1.05）",
  has(f.world, "normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 }")
  && has(f.world, "elite: { hp: 2.56, attack: 1.0, magic: 1.0, speed: 1.0 }")
  && has(f.world, "boss: { hp: 3.84, attack: 1.1, magic: 1.1, speed: 1.05 }"));
ck("B2 balanceEnemyStats 公式/特色权重/锚点未改，仍由 data.js 单一装配",
  has(f.world, "Math.max(k === \"hp\" ? 10 : 1, Math.round(ref[k] * tier[k] * weight))")
  && has(f.world, "Math.min(1.25, Math.max(0.8")
  && has(f.data, "enemies: window.GameDataWorld.balanceEnemyStats(window.GameDataWorld.enemies)"));
ck("B3 无 649 普通怪 1.05 加压系数 / 648 精英领主旧系数残留",
  !has(f.world, "hp: 1.05,") && !has(f.world, "hp: 1.6,") && !has(f.world, "hp: 2.4,")
  && has(f.world, "hp: 0.56,") && has(f.world, "hp: 2.56,") && has(f.world, "hp: 3.84,"));

// C 648 护栏同步（B1 期望与 REVERT 注入字符串都换成新系数）
ck("C1 648 护栏 B1 与 REVERT 注入已同步 0.7/3.2/4.8",
  has(f.guard648, '"normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 }"')
  && has(f.guard648, '"elite: { hp: 2.56, attack: 1.0, magic: 1.0, speed: 1.0 }"')
  && has(f.guard648, '"boss: { hp: 3.84, attack: 1.1, magic: 1.1, speed: 1.05 }"')
  && has(f.guard648, "normal: { hp: 0.56, attack: 0.9, magic: 0.9, speed: 0.95 },"));
ck("C2 648 实机仍以运行态 enemyBalance 动态反推，不写死旧系数",
  has(f.live648, "G.enemyBalance[t]") && !has(f.live648, "0.7 * tier"));

const EXPECT = { noNormalHp: ["A"], noEliteHp: ["A"], noBossHp: ["A"],
  noAtkUnchanged: ["A", "B"], noGuardSync: ["C"] };
console.log(`649 生命加压 / 659 撤销普通怪 +50% 护栏  ${pass} / ${pass + red.length}`);
if (REVERT) {
  const hit = red.some(r => EXPECT[REVERT]?.includes(r));
  console.log(hit ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL`);
  process.exit(hit ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
