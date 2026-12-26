// 684 护栏：所有交牌类技能/交牌饰品的「角色间移牌」必须转发【盗贼灵巧】，
// 并守住神影手/搬运两条移牌动画。全库扫描而非手写白名单，防止后续再漏挂点。
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const R = process.env.REVERT;
const INJ = R ? require("./check-684-injects.js") : null;
const S = "src/original/";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const files = {};
fs.readdirSync(path.join(ROOT, S)).filter(f => f.endsWith(".js"))
  .forEach(f => { files[f] = read(S + f); });
const fixed = {
  catalog: read("tools/qa-test-catalog.js"),
  audit475: read("tools/check-475-memory-test-audit.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
  live: read("tools/test-684-transfer-dexterity-live.js"),
  diary: read("docs/开发日记.md"),
};
const F = { ...files, ...fixed };
if (R && INJ[R]) INJ[R](F);
const has = (s, x) => !!s && s.includes(x);
let pass = 0; const red = [];
const check = (name, ok) => { if (ok) pass += 1; else red.push(name.slice(0, name.indexOf(" "))); };

// 角色间移牌事件（带 fromUid）的文件必须能把来源和牌转发给灵巧。
// 白名单两项的 fromUid 恒等于获得者本人（生成牌/摸牌给自己），不是交牌。
const WHITELIST = new Set(["abe-mike-skills.js", "angelica-luka-skills.js"]);
const HOOK = /onHandGained\?\.\([^)]*,[^)]*,[^)]*,|ChelseaSkills\?\.onHandGained\?\.\(/;
const transferFiles = Object.keys(files).filter(f => has(files[f], "fromUid:"));
const missing = transferFiles.filter(f => !WHITELIST.has(f) && !HOOK.test(F[f]));
check("A1 全库角色间移牌文件均挂【盗贼灵巧】转发（含凯瑟琳窃取/知识吸收、责任心、解答迷惑、魔眼等）",
  transferFiles.length >= 24 && missing.length === 0);

// 从公共区/弃牌堆获得他人用过的牌（无 fromUid 事件字段）仍属交牌链。
const EXTRA = ["bondi-skills.js"];
check("A6 无 fromUid 但属交牌链的挂点也在位（以牙还牙）",
  EXTRA.every(f => HOOK.test(F[f])));

check("A2 单一真相源：onHandGained 转发 / 牌级去重 / 入堆剥除标记",
  has(F["noa-charm-skills.js"], "window.ChelseaSkills?.onHandGained?.(state, unit, from, cards)")
  && has(F["chelsea-skills.js"], "function onHandGained(state, unit, from, cards)")
  && has(F["chelsea-skills.js"], "card._chelseaDexDone = true")
  && has(F["battle-cards-system.js"], "delete landed._chelseaDexDone"));

check("A3 神影手 stealCard / 搬运 giveCards 两条移牌动画在位",
  has(F["chelsea-skills.js"], 'b.animQueue?.push({ type: "stealCard"')
  && has(F["dargalis-skills.js"], 'b?.animQueue?.push({ type: "giveCards"')
  && has(F["dargalis-skills.js"], "cards: unique.slice(), stagger: 0")
  && has(F["battle-effect-card-transfers.js"], '"draw-card-fly give-card-fly"')
  && has(F["battle-effect-card-transfers.js"], '"draw-card-fly steal-card-fly"'));

check("A4 吸魔邪眼摸牌重定向（交牌型）两处直转灵巧，不嵌套 balanceHand",
  has(F["battle-session.js"], "window.ChelseaSkills?.onHandGained?.(window.state, recipient, unit, batch)")
  && has(F["witherer-relic-skills.js"], "window.ChelseaSkills?.onHandGained?.(state, recipient, unit, [card])")
  && has(F["battle-session.js"], "不调 balanceHand"));

check("A5 实机 / catalog / 475 计数 / 版本戳 / 日记同步",
  has(F.catalog, '"test-684-transfer-dexterity-live.js"')
  && has(F.catalog, '"check-684-transfer-dexterity.js"')
  && has(F.catalog, '"check-684-injects.js"')
  && has(F.audit475, "1024 tests") && has(F.audit475, "762 lives")
  && has(F.live, 'ck("S1 怪盗神影手有真实 stealCard 移牌动画')
  && has(F.live, 'ck("S2 异次元搬运有真实 giveCards 整批动画')
  && has(F.live, 'ck("S4 凯瑟琳【窃取】')
  && has(F.diary, "## §684")
  && (() => {
    const h = Number((F.html.match(/20260915-(\d+)/) || [])[1] || 0);
    const p = Number((F.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || 0);
    return h > 770 && h === p;
  })());

console.log(`\n684 交牌类技能/饰品 × 盗贼灵巧护栏  ${pass} / 6`
  + (red.length ? `  RED=[${red.join(",")}]` : ""));
if (R) {
  const want = INJ.expected[R] || [];
  const got = red.slice().sort();
  const ok = JSON.stringify(got) === JSON.stringify(want.slice().sort());
  console.log(ok ? `PRECISE_OK ${R} got=[${got.join(",")}]`
    : `PRECISE_FAIL ${R} want=[${want.join(",")}] got=[${got.join(",")}]`);
  process.exitCode = ok ? 0 : 1;
} else if (red.length) process.exitCode = 1;
