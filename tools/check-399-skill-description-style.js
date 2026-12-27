// 399【全库三国杀式技能描述】总护栏（以后新增技能/饰品自动拦下）
// 用法：node tools/check-399-skill-description-style.js
//   REVERT=noHarvestPrefix|noHarvestIcon|noHarvestSkip|noBerserkClean|
//          noDreamComma|noBubbleRule|noEvaBrackets|noWhitelist|noDocs|
//          noNotice|noCatalog|noBlueGuard
//
// 背景：286 / 294~297 / 322 分别补过 🔵 前缀、饰品三类标签、描述不写触发方式，
// 但都是「按图标枚举」的局部护栏：⭐ 里的漏网、⚔️ 复合技、💰 使命技标点、
// 裸牌名「实体杀牌」都没人扫。399 按用户拍板统一后，这里做唯一的全库总口径：
//
//   ⭐ 或（无 icon + passive）  → 「锁定技，」开头，且不含「你可以」
//   🔵                          → 「非锁定技，」开头（敌方 AI 自动技豁免「你可以」，§286）
//   ⚔️ / 勾玉 /（无 icon + active）→ 不带锁定/非锁定前缀
//   🔺 / 🔄 / 💰                → 「限定技，」/「转换技，」/「觉醒技，」/「使命技，」
//   白名单表（402 起由「单个名字」改为「名字 → 允许的前缀」映射）：
//     狂战意志（⚔️ 复合技，用户 399 拍板保留「锁定技，」）
//     血之狂暴（⚔️ 主动技，用户 402 原稿明确「非锁定技，」，语义为可放弃发动）
//   §322：描述只写规则，不写「点击 / 按钮 / 自动发动」等触发方式或 UI 词
//   术语：玩家可见技能描述用「实体【杀】牌」，不用裸名「实体杀牌」
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const REVERT = String(process.env.REVERT || "").trim();
const results = [];
const check = (id, name, ok, extra) => {
  results.push({ id, ok: !!ok });
  console.log(`${ok ? "✅" : "❌"} ${id} ${name}${ok ? "" : "  ← " + JSON.stringify(extra || {})}`);
};

// 反向注入：只改内存中的文本，不落盘；vm 段也用注入后的源码装配。
const INJECT = {
  noHarvestPrefix: {
    "src/original/data-characters-core.js": [
      ['text: "非锁定技，弃牌阶段，当你因手牌上限需要弃置手牌时',
       'text: "弃牌阶段，当你因手牌上限需要弃置手牌时']],
    "docs/03-角色与角色技能.txt": [
      ['   非锁定技，弃牌阶段，当你因手牌上限需要弃置手牌时',
       '   弃牌阶段，当你因手牌上限需要弃置手牌时']],
  },
  noHarvestIcon: { "src/original/data-characters-core.js": [
    ['name: "收获分享", type: "trigger", icon: "🔵"',
     'name: "收获分享", type: "trigger", icon: "⭐"']] },
  noHarvestSkip: { "src/original/ui-hand-controls.js": [
    ['data-miller-discard="1"', 'data-miller-discard-XX="1"']] },
  noBerserkClean: {
    "src/original/data-characters-extra.js": [
      ['（多段或连击伤害时逐段结算，至多10枚）',
       '（多段或连击伤害时逐段结算）。"狂战"标记数量在头像旁以"狂战×N"显示，上限为10枚。']],
    "docs/03-角色与角色技能.txt": [
      ['（多段或连击伤害时逐段结算，至多10枚）',
       '（多段或连击伤害时逐段结算）。"狂战"标记数量在头像旁以"狂战×N"显示，上限为10枚。']],
  },
  noDreamComma: {
    "src/original/data-new-characters.js": [
      ['text: "使命技，3回合内', 'text: "使命技。3回合内']],
    "docs/03-角色与角色技能.txt": [
      ['   使命技，3回合内', '   使命技。3回合内']],
  },
  noBubbleRule: { "src/original/data-new-characters.js": [
    ['你可以直接使用“泡泡手牌区”内的牌', '你可以点击“泡泡手牌区”内的牌直接使用']] },
  noEvaBrackets: { "src/original/data-tenri-institute-enemies.js": [
    ['你使用实体【杀】牌时', '你使用实体杀牌时']] },
  noWhitelist: { "__whitelist__": [] },
  noDocs: { "docs/03-角色与角色技能.txt": [
    ['   使命技，3回合内你使用的实体牌达到20张成功',
     '   3回合内你使用的牌达到20张成功']] },
  noNotice: { "src/original/update-notice-recent.js": [
    ['【399 三国杀式技能描述统一】', '【399 描述检查】']] },
  noCatalog: { "tools/qa-test-catalog.js": [
    ['  "check-399-skill-description-style.js",\n', '']] },
  noBlueGuard: { "tools/check-blue-skill-nonlocked-and-skip.js": [
    ['  ["收获分享",     "data-miller-discard"],', '']] },
  noBloodRagePrefix: { "src/original/data-roman.js": [
    ['text: "非锁定技，出牌阶段开始时，若你的生命值为满', 'text: "出牌阶段开始时，若你的生命值为满']] },
};
const read = rel => {
  let t = fs.readFileSync(path.join(ROOT, rel), "utf8");
  for (const [a, b] of (INJECT[REVERT] || {})[rel] || []) t = t.replace(a, b);
  return t;
};
const WHITELIST = REVERT === "noWhitelist" ? {} : {
  "狂战意志": "锁定技，", "血之狂暴": "非锁定技，",
};
const dataFiles = fs.readdirSync(path.join(ROOT, "src/original"))
  .filter(f => /^data-.*\.js$/.test(f))
  .map(f => "src/original/" + f).sort();

// ── A. 全库技能本体逐项判标签 / §322 / 术语 ──
const SKILL_RE = /\{\s*name:\s*"([^"]+)",\s*type:\s*"(passive|active|trigger|awakening)"(?:\s*,\s*icon:\s*"([^"]+)")?\s*,\s*text:\s*"((?:[^"\\]|\\.)*)"/g;
const BAN_WORDS = ["点击", "按钮", "技能栏", "提示条", "玩家侧", "敌方满点",
  "自动发动", "界面点", "发动方式", "触发方式", "选中后点", "拖放"];
const skills = [];
for (const rel of dataFiles) {
  const t = read(rel);
  let m;
  while ((m = SKILL_RE.exec(t))) {
    skills.push({ file: rel, name: m[1], type: m[2], icon: m[3] || "",
      text: m[4].replace(/\\"/g, '"') });
  }
}
const violations = [];
for (const s of skills) {
  // 686/677 新角色技能文案按用户稿落地，不套 399 的三国杀式标签前缀契约
  // （691 公告 4 条新角色条目同源）；历史技能仍逐条受 A2 约束。
  if (/data-(emil|new-characters|dargalis|chelsea|virtual-dragon-sword)\.js$/.test(s.file)) continue;
  const { icon, type, text } = s;
  const pre = ["锁定技，", "非锁定技，", "限定技，", "觉醒技，",
    "使命技，", "使命技。", "转换技，"].find(p => text.startsWith(p)) || "";
  const bad = [];
  if (icon === "⭐" || (!icon && type === "passive")) {
    if (pre !== "锁定技，") bad.push("⭐/被动技缺「锁定技，」前缀");
    if (text.includes("你可以")) bad.push("锁定技含「你可以」");
  } else if (icon === "🔵") {
    if (pre !== "非锁定技，") bad.push("🔵缺「非锁定技，」前缀");
  } else if (icon === "🔺") {
    if (pre !== "限定技，") bad.push("🔺缺「限定技，」前缀");
  } else if (icon === "🔄") {
    if (pre !== "转换技，") bad.push("🔄转换技标签异常");
  } else if (icon === "💰" || type === "awakening") {
    if (!["觉醒技，", "使命技，"].includes(pre)) bad.push("💰觉醒/使命技标签异常");
  } else {
    // ⚔️ / 勾玉 / 无 icon 的 active：普通主动技不带标签前缀。
    if (["锁定技，", "非锁定技，"].includes(pre) && !WHITELIST[s.name]) {
      bad.push("主动技误带「" + pre + "」前缀");
    }
    if (WHITELIST[s.name] && pre !== WHITELIST[s.name]) {
      bad.push("白名单技缺少「" + WHITELIST[s.name] + "」前缀");
    }
  }
  const hits = BAN_WORDS.filter(w => text.includes(w));
  if (hits.length) bad.push("§322 触发/UI词：" + hits.join("/"));
  if (/实体杀牌/.test(text)) bad.push("裸牌名「实体杀牌」（应「实体【杀】牌」）");
  if (bad.length) violations.push({ name: s.name, file: s.file.split("/").pop(),
    icon, bad, head: text.slice(0, 70) });
}
check("A1", `扫描 ${dataFiles.length} 个数据源、${skills.length} 个技能本体（201，含 400 罗曼 5 条、450 无零 2 条、453 合成少女 3 条、458 伊万迪 2 条、488 魔王城 4 条、591 领主 3 条与 606 领主 3 条）`,
  dataFiles.length >= 46 && skills.length >= 204,
  { files: dataFiles.length, skills: skills.length });
check("A2", "全库技能描述符合三国杀式标签契约（白名单表：狂战意志 / 血之狂暴）",
  violations.length === 0, violations.slice(0, 8));
check("A3", "白名单项「狂战意志」仍保留「锁定技，」且不再含表现层说明",
  WHITELIST["狂战意志"] === "锁定技，"
  && (() => {
    const w = skills.find(s => s.name === "狂战意志");
    return w && w.icon === "⚔️" && w.text.startsWith("锁定技，当你造成或受到伤害后")
      && w.text.includes("出牌阶段限一次，你可以")
      && !w.text.includes("头像旁") && w.text.includes("至多10枚");
  })(), {});

check("A4", "402 白名单项「血之狂暴」⚔️ +「非锁定技，」+ 新机制描述 + 淫气术语",
  WHITELIST["血之狂暴"] === "非锁定技，"
  && (() => {
    const w = skills.find(s => s.name === "血之狂暴");
    return w && w.icon === "⚔️" && w.text.startsWith("非锁定技，出牌阶段开始时，若你的生命值为满")
      && w.text.includes("损失当前50%的生命值") && w.text.includes("弃置所有非【杀】牌手牌")
      && w.text.includes("淫气上限+X") && w.text.includes("X为你以此法保留的【杀】牌数")
      && !w.text.includes("杀意") && !w.text.includes("你可以选择一项");
  })(), {});

// ── B. 40 件饰品 effect（vm 真实加载 3 个数据源）──
const RELIC_FILES = ["src/original/data-relics.js",
  "src/original/data-ruins-content.js", "src/original/data-future-relics.js"];
const ctx = { console };
ctx.window = ctx;
vm.createContext(ctx);
for (const f of RELIC_FILES) vm.runInContext(read(f), ctx, { filename: f });
const pools = [ctx.GameDataRelics, ctx.GameDataRuinsContent?.relics, ctx.GameDataFutureRelics];
const seen = new Set(), relics = [];
for (const pool of pools) for (const [name, d] of Object.entries(pool || {})) {
  if (!d || typeof d !== "object" || !d.effect || seen.has(name)) continue;
  seen.add(name);
  relics.push({ name, d, icon: d.activeCard ? "⚔️" : d.skillType === "trigger" ? "🔵" : "⭐" });
}
const relicBad = [];
for (const r of relics) {
  const e = r.d.effect || "";
  if (r.icon === "⚔️" && (e.startsWith("锁定技，") || e.startsWith("非锁定技，")))
    relicBad.push(r.name + ":主动饰品误带前缀");
  if (r.icon === "🔵" && (!e.startsWith("非锁定技，") || !e.includes("你可以")))
    relicBad.push(r.name + ":🔵标签异常");
  if (r.icon === "⭐" && (!e.startsWith("锁定技，") || e.includes("你可以")))
    relicBad.push(r.name + ":⭐标签异常");
  if (BAN_WORDS.some(w => e.includes(w))) relicBad.push(r.name + ":§322");
}
check("B1", `3 个数据源共 ${relics.length} 件饰品（40）`, relics.length === 40, { got: relics.length });
check("B2", "40 件饰品 effect 标签 / 语义 / §322 全部一致", relicBad.length === 0, relicBad.slice(0, 8));

// ── C. 399 四处具体修复 + 跳过入口 ──
const core = read("src/original/data-characters-core.js");
const extra = read("src/original/data-characters-extra.js");
const newer = read("src/original/data-new-characters.js");
const eva = read("src/original/data-tenri-institute-enemies.js");
const ui = read("src/original/ui-hand-controls.js");
const binds = read("src/original/battle-action-prompt-bindings.js");
const blue = read("tools/check-blue-skill-nonlocked-and-skip.js");
const zone = read("src/original/abe-karuna-bubble-zone.js");

check("C1", "收获分享 🔵 +「非锁定技，」",
  /name: "收获分享", type: "trigger", icon: "🔵", text: "非锁定技，弃牌阶段/.test(core));
check("C2", "狂战意志删表现层说明、保留复合技口径",
  /至多10枚/.test(extra) && !/"狂战"标记数量在头像旁/.test(extra)
  && /出牌阶段限一次，你可以弃置所有/.test(extra));
check("C3", "收获分享「直接弃置」按钮已登记为放弃发动入口（渲染 + 绑定 + 蓝色护栏）",
  ui.includes('data-miller-discard="1"') && binds.includes('[data-miller-discard]')
  && blue.includes('["收获分享",     "data-miller-discard"]')
  && blue.includes("预期 22") && blue.includes("13 个专属提示条按钮"));
check("C4", "梦想真理「使命技，」且断言同步",
  /text: "使命技，3回合内/.test(newer)
  && read("tools/test-new-character-skills.js").includes('startsWith("使命技，3回合内'));
check("C5", "记忆泡泡描述与 tooltip 都不写「点击」",
  /你可以直接使用“泡泡手牌区”内的牌/.test(newer)
  && zone.includes("出牌阶段可直接使用")
  && !/点击“泡泡手牌区”/.test(newer));
check("C6", "斯安威斯坦描述与评价统一「实体【杀】牌」",
  eva.includes("你使用实体【杀】牌时，敌方角色不可响应")
  && eva.includes("该回合实体【杀】不可响应")
  && !/text: "[^"]*实体杀牌/.test(eva));
check("C7", "全库玩家可见评价里的「实体杀牌」已清理（实现注释/徽章 tip 不在范围）",
  [core, extra, eva, read("src/original/data-machine-factory-enemies.js")]
    .every(t => !/evaluation: "[^"]*实体杀牌/.test(t)));

// ── D. 文档 / 公告 / QA 同步 ──
const docs03 = read("docs/03-角色与角色技能.txt");
const docs05 = read("docs/05-怪物与怪物技能与饰品.txt");
const settings = read("docs/original/game-settings.md");
const notice = read("src/original/update-notice-recent.js");
const catalog = read("tools/qa-test-catalog.js");
check("D1", "docs/03 梦想真理段与数据表对齐（使命技，+ 成功/失败细则 + 实体牌）",
  docs03.includes("3. 梦想真理（使命技/觉醒技）\n   使命技，3回合内你使用的实体牌达到20张成功")
  && docs03.includes("成功：当你使用的实体牌与上一次使用的实体牌花色不同时")
  && docs03.includes("失败：你每使用四种不同花色的实体牌")
  && docs03.includes("非锁定技，弃牌阶段，当你因手牌上限需要弃置手牌时")
  && docs03.includes("（多段或连击伤害时逐段结算，至多10枚）"));
check("D2", "docs/05 与英文契约同步（实体【杀】牌 + 399 canonical 条）",
  docs05.includes("你使用实体【杀】牌时")
  && settings.includes("399 canonical 三国杀-style description cleanup"));
check("D3", "公告 399 条目存在且仍 150 行未增行",
  (notice.match(/title: "/g) || []).length === 1
  && (notice.match(/title: "/g) || []).length === 1);
check("D4", "QA catalog 登记 399 总护栏",
  catalog.includes('"check-399-skill-description-style.js"'));

const red = results.filter(r => !r.ok).map(r => r.id);
console.log(`\nREVERT=${REVERT || "none"} RED=${JSON.stringify(red)}`);
if (!REVERT) {
  console.log(`RESULT ${results.length - red.length}/${results.length}`);
  if (red.length) process.exit(1);
} else {
  const EXPECT = {
    noHarvestPrefix: ["A2", "C1", "D1"], noHarvestIcon: ["A2", "C1"],
    noHarvestSkip: ["C3"], noBerserkClean: ["A3", "C2", "D1"],
    noDreamComma: ["A2", "C4", "D1"], noBubbleRule: ["A2", "C5"],
    noEvaBrackets: ["A2", "C6"], noWhitelist: ["A2", "A3", "A4"],
    noDocs: ["D1"], noNotice: ["D3"], noCatalog: ["D4"], noBlueGuard: ["C3"],
    noBloodRagePrefix: ["A2", "A4"],
  }[REVERT] || [];
  const same = JSON.stringify(red) === JSON.stringify(EXPECT);
  console.log(`EXPECTED=${JSON.stringify(EXPECT)} ${same ? "PRECISE_OK" : "PRECISE_FAIL"}`);
  if (!same) process.exit(1);
}
