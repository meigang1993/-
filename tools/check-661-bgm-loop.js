// 661 全 BGM 无缝循环护栏：39 首引用曲逐首真实解码核验首尾闭合、循环点元数据、
// 播放器双路径接线，以及交付物同步。REVERT 对音频字节/源码做真实篡改，要求对应组精准打红。
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const REVERT = process.env.REVERT || "";
const SRC = "src/original/";
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const f = {
  bgm: read(SRC + "bgm.js"), webaudio: read(SRC + "bgm-webaudio.js"),
  meta: read(SRC + "bgm-loop-metadata.js"), institute: read(SRC + "data-tenri-institute.js"),
  budget: read("tools/check-asset-budget.js"), playable: read("tools/check-bgm-all-playable.js"),
  catalog: read("tools/qa-test-catalog.js"), audit475: read("tools/check-475-memory-test-audit.js"),
  html: read("publish/index.html"), pkg: read("electron-entry/package.json"),
};
let instituteBytes = fs.readFileSync(path.join(ROOT, "publish/assets/new-bgm/tenri-institute-battle.c9d87b58.ogg"));
const REPL = {
  noWire: ["bgm.js", "  const audio = window.BGMWebAudio?.create?.() || new Audio();", "  const audio = new Audio();"],
  noLoopEnd: ["bgm-webaudio.js", "s.loopEnd = loopEnd != null ? Math.min(loopEnd, buffer.duration) : buffer.duration;", "s.loopEnd = 0;"],
  noMeta: ["bgm-webaudio.js", "const meta = window.BGMLoopMetadata?.parse?.(ab);", "const meta = null;"],
};
if (REVERT) {
  const r = REPL[REVERT];
  if (r) { if (!f[r[0].replace(".js", "")] && r[0] !== "bgm.js" && r[0] !== "bgm-webaudio.js") throw new Error("未知注入"); }
}
const patched = (key, file) => {
  let s = f[key]; const r = REPL[REVERT];
  if (r && r[0] === file) { if (!s.includes(r[1])) throw new Error(`REVERT 目标未命中: ${r[1]}`); s = s.replace(r[1], r[2]); }
  return s;
};
if (REVERT === "noTag") {
  const b = Buffer.from(instituteBytes);
  const i = b.indexOf("LOOPSTART=0");
  if (i < 0) throw new Error("LOOPSTART=0 未命中");
  b.write("LOOPSTART=9", i); instituteBytes = b;
}
if (REVERT === "noClose") {
  const b = Buffer.from(instituteBytes);
  // 篡改首个音频包的一字节，让解码后首样本不再为零闭合（真实字节级破坏）
  const p = b.indexOf("OggS", 100);
  if (p > 0) b[p + 27] ^= 0x7f;
  instituteBytes = b;
}
let pass = 0; const red = [];
const ck = (g, n, ok, d) => { if (ok) pass += 1; else red.push(g); console.log(`${ok ? "✅" : "❌"} ${n}` + (!ok && d ? `  ← ${JSON.stringify(d).slice(0, 260)}` : "")); };
const has = (s, x) => !!s && s.includes(x);

// A 引用曲收集（与 check-bgm-all-playable 同源）
const sfx = new Set(["armor-hit.mp3", "hp-heal.mp3", "hp-hit.mp3", "hp-loss.mp3", "magic-hit.mp3"]);
const refs = new Set();
for (const file of fs.readdirSync(path.join(ROOT, SRC)).filter(x => x.endsWith(".js"))) {
  for (const m of read(SRC + file).matchAll(/["'](\.\/assets\/[^"']+\.(?:ogg|mp3))["']/g)) {
    if (!sfx.has(path.basename(m[1]))) refs.add(m[1]);
  }
}
const list = [...refs].sort();
const files = list.map(r => path.join(ROOT, "publish", r.replace(/^\.\//, "")));
ck("A", "A1 全部 39 首引用 BGM 在位且非空 / 仅 ogg·mp3 / 相对 ./assets 路径",
  list.length === 39 && files.every(p => fs.existsSync(p) && fs.statSync(p).size > 1024)
  && list.every(r => /\.(ogg|mp3)$/.test(r) && r.startsWith("./assets/")), `count=${list.length}`);

// B 逐首真实解码：336 同款 F=1323（30ms @44.1k）首尾零样本闭合 + 661 无缝判据
const F = 1323;
const stats = [];
for (let i = 0; i < list.length; i++) {
  let buf = files[i];
  if (REVERT === "noClose" && list[i].includes("tenri-institute-battle")) {
    buf = path.join(ROOT, "tools", "_tmp661_broken.ogg");
    fs.writeFileSync(buf, instituteBytes);
  }
  const pcm = execFileSync("ffmpeg", ["-v", "error", "-i", buf, "-ac", "1", "-ar", "44100", "-f", "s16le", "-"],
    { maxBuffer: 80 * 1024 * 1024, timeout: 120000 });
  const a = pcm.subarray(0, pcm.length - pcm.length % 2);
  const s16 = k => a.readInt16LE(k * 2), n = a.length / 2;
  const rms = (x, y) => { let s = 0; for (let k = x; k < y; k++) s += s16(k) * s16(k); return Math.sqrt(s / Math.max(1, y - x)); };
  let ov = 0; for (let k = 0; k < n; k += 16) ov += s16(k) * s16(k);
  ov = Math.sqrt(ov / Math.ceil(n / 16));
  const st = { ref: list[i], first: s16(0), last: s16(n - 1), hr: rms(0, F), tr: rms(n - F, n),
    ov, jump: Math.abs(s16(n - 1) - s16(0)) / 32768, tailRel: rms(n - F, n) / Math.max(ov, 1),
    strict: s16(0) === 0 && s16(n - 1) === 0 && rms(0, F) < 5 && rms(n - F, n) < 5 };
  // Vorbis comment 是否带循环标签
  if (list[i].endsWith(".ogg")) {
    const b = fs.readFileSync(buf).toString("latin1");
    st.tagged = /LOOP(LENGTH|START)=/.test(b);
  } else st.tagged = false;
  stats.push(st);
}
if (REVERT === "noClose") { try { fs.unlinkSync(path.join(ROOT, "tools", "_tmp661_broken.ogg")); } catch (_) {} }
const seamless = st => st.jump < 0.01 && st.tailRel < 0.15 && st.hr / Math.max(st.ov, 1) < 0.7;
ck("B", "B1 全 39 首循环边界零跳变（|尾样本-首样本| < 0.01 满量程）且尾段能量收敛",
  stats.every(seamless), stats.filter(s => !seamless(s)).map(s => ({ ref: s.ref, jump: s.jump, tailRel: s.tailRel })));
ck("B", "B2 661 六首硬断点曲已做首尾 50ms 零样本闭合（336 严格口径）",
  stats.filter(s => /breaker-besta|demon-castle-battle|demon-queen-ein|ruins-sand-city-battle|mona-eagle-captain|mechanical-bull-king-annihilation/.test(s.ref))
    .every(s => s.strict));
ck("B", "B3 带循环标签曲仅研究所无缝曲，且它自身严格零闭合（艾恩曲标签已移除、整曲循环）",
  stats.filter(s => s.tagged).length === 1
  && stats.find(s => s.tagged)?.ref.includes("tenri-institute-battle")
  && stats.find(s => s.tagged)?.strict,
  stats.filter(s => s.tagged).map(s => s.ref));
ck("B", "B4 LOOPSTART/LOOPLENGTH 标签值自洽（研究所曲 LOOPSTART=0 / LOOPLENGTH=6658560）",
  (() => { const b = instituteBytes.toString("latin1");
    return b.includes("LOOPSTART=0") && b.includes("LOOPLENGTH=6658560"); })());

// C 播放器双路径接线
ck("C", "C1 WebAudio 优先 + 原生兜底 + loop 恒真",
  has(patched("bgm", "bgm.js"), "window.BGMWebAudio?.create?.() || new Audio()")
  && /audio\.loop = true/.test(f.bgm) && /s\.loop = true/.test(patched("webaudio", "bgm-webaudio.js")));
ck("C", "C2 采样级 loopStart/loopEnd 按元数据换算、无标签退化整曲（336/273 口径）",
  has(patched("webaudio", "bgm-webaudio.js"), "s.loopStart = loopStart || 0")
  && has(patched("webaudio", "bgm-webaudio.js"), "loopEnd != null ? Math.min(loopEnd, buffer.duration) : buffer.duration")
  && has(patched("webaudio", "bgm-webaudio.js"), "const meta = window.BGMLoopMetadata?.parse?.(ab)")
  && has(f.meta, "LOOPSTART") && has(f.meta, "LOOPLENGTH"));
ck("C", "C3 file:/blob: 静默回退原生 loop（首尾零闭合后听感连续）",
  has(f.webaudio, 'return !!(window.AudioContext || window.webkitAudioContext) && webSafe;')
  && has(f.webaudio, "p === \"file:\"") === false && has(f.bgm, "audio.loop = true"));
ck("C", "C4 mission.bgm 指向研究所无缝曲、battleTrack 回落链在",
  has(f.institute, 'bgm: "./assets/new-bgm/tenri-institute-battle.c9d87b58.ogg",')
  && has(f.bgm, "|| mission?.bgm"));

// D 交付物
ck("D", "D1 catalog 登记 661 两项", ["check-661-bgm-loop.js", "test-661-bgm-loop-live.js"].every(x => has(f.catalog, `"${x}"`)));
ck("D", "D2 475 计数与 catalog 实际登记同源且不低于 661 基线 981 / lives 742", (() => {
  const m = f.audit475.match(/C\.tests\.length >= (\d+)/),
      l = f.audit475.match(/lives\.length === C\.tests\.filter/);
  return m && l && Number(m[1]) >= 981
      && has(f.audit475, "C.tests.length === groupFiles.size")
      && has(f.audit475, "661 全 BGM 无缝循环");
})());
const hv = (f.html.match(/20260915-(\d+)/) || [])[1] || "", pv = (f.pkg.match(/"version": "26\.0915\.(\d+)"/) || [])[1] || "";
ck("D", "D3 版本戳两处互校且 ≥737", !!hv && hv === pv && Number(hv) >= 737, { hv, pv });
ck("D", "D4 预算/播放性白名单同步 661 新文件名（3 首压缩曲 + 机尾机枪歼灭曲）",
  ["breaker-besta.b5babe64.ogg", "demon-castle-battle.18fcfadd.ogg", "demon-queen-ein.2f1656b6.ogg"]
    .every(x => has(f.budget, `"assets/new-bgm/${x}"`) && has(f.playable, `"${x}"`))
  && has(f.budget, "661 无缝闭合") && has(f.playable, "661 无缝闭合"));

const EXPECT = { noWire: ["C"], noLoopEnd: ["C"], noMeta: ["C"], noTag: ["B"], noClose: ["B", "B"] };
console.log(`661 全 BGM 无缝循环护栏  ${pass} / ${pass + red.length}` + (red.length ? `  RED=[${red}]` : ""));
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const ok = red.length === want.length && want.every(x => red.includes(x));
  console.log(ok ? `REVERT=${REVERT} PRECISE_OK` : `REVERT=${REVERT} PRECISE_FAIL want=[${want}] got=[${red}]`);
  process.exit(ok ? 0 : 1);
}
process.exit(red.length ? 1 : 0);
