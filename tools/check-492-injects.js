// 492 桌面版 ZIP 口径护栏 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const expected = {
  no492Title: ["A1"], noSingleZip: ["A2"], noHistory: ["A3"], noStep4: ["A4"],
  noThreeZips: ["B1"], noAsarMatch: ["B4"],
  noAgents: ["C1"], noDiary: ["C1"], noEnglish: ["C1"],
  noCatalog: ["C2"], noGuard480: ["C3"], no613Split: ["A5"],
};
const injects = {
  no492Title: f => { f.discipline = f.discipline.replace(
    "# 出包长期口径（492 起", "# 出包长期口径（480 起"); },
  noSingleZip: f => { f.discipline = f.discipline.replace(
    "**桌面版不是 2 个压缩包，也不是字节分卷**", "**桌面版不是 2 个压缩包**"); },
  noHistory: f => { f.discipline = f.discipline.replace(
    "## 480 历史口径留档（已被 492 取代，勿再执行）", "## 480 历史口径留档（已删除）"); },
  noStep4: f => { f.discipline = f.discipline.replace(
    "4. **桌面版压成 1 个独立 ZIP**（492 核心，取代 480 切片）",
    "4. **桌面版按 50M 界限切片**（480 核心）"); },
  noThreeZips: f => { const a = f.filesList.split("\n"); a.splice(1, 1); f.filesList = a.join("\n"); },
  noAsarMatch: f => { f.asarSha = "0000000000000000000000000000000000000000000000000000000000000000"; },
  noAgents: f => { f.agents = f.agents.replace("- **492 桌面版", "- **492X 桌面版"); },
  noDiary: f => { f.diary = f.diary.replace("## §492 桌面版", "## §492X 桌面版"); },
  noEnglish: f => { f.english = f.english.replace(
    "492 desktop zip (canonical)", "492X desktop zip"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-492-desktop-zip.js",', '"check-492-desktop-zipX.js",'); },
  noGuard480: f => { f.guard480 = f.guard480.replace(
    "492 口径夹具同步", "480 口径夹具"); },
  no613Split: f => { f.discipline = f.discipline.replace(
    "自 613 起，完整项目 ZIP 分 3 个压缩包", "自 613 起，完整项目 ZIP 分 2 个压缩包"); },
};
module.exports = injects;
module.exports.expected = expected;
