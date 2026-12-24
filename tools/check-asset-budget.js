const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const repository = path.resolve(__dirname, "..");
const root = path.join(repository, "publish");
const sourceDir = path.join(repository, "src", "original");
const assets = path.join(root, "assets");
const limits = {
  criticalTotal: 2 * 1024 * 1024,
  singleFile: 2 * 1024 * 1024,
  sceneAudio: 1.75 * 1024 * 1024,
  longAudioTotal: 21 * 1024 * 1024,
  // 347 第二位领主【被合体的食尸鬼少女们】按用户要求逐字节接入未压缩 BGM
  // （1,850,335 B）与立绘（472,361 B），publish/assets 由 39.21 MiB 增至 41.42 MiB；
  // BGM 不得压缩转码，故总预算同步 +2 MiB，单文件 / 长音频 / critical 约束不变。
  // 457 女大臣高清立绘按 401/456 纪律转 VP8L lossless WebP（1248×1248、
  // 1,514,030 B，解码 RGBA 像素与源图逐字节等价），换掉原 68,382 B 的旧立绘，
  // 净增 1,445,648 B ≈ 1.38 MiB，publish/assets 由 41.76 MiB 增至 43.13 MiB。
  // 与 347 同款：用户素材增量不做有损压缩，总预算再 +2 MiB；单文件（2 MiB）、
  // 长音频（21 MiB）、critical（2 MiB）三项约束全部不变，增量只来自这一张图，
  // 由 check-457-minister-art.js 的 A7 逐项锁死（不随 HEAD 漂移）。
  // 458 新角色【伊万迪】：用户明确要求「预算调到 50 MiB」。本轮不新增素材
  // （立绘复用 457 已接入的 WebP），当前 publish/assets 仍为 43.13 MiB，
  // 上调是为后续高清素材留余量；三段增量（347 +2 / 457 +2 / 458 +6）全部
  // 记在注释里，单文件 2 MiB / 长音频 21 MiB / critical 2 MiB 三项约束不变。
  // 457 A7 仍锁死「去掉那张女大臣立绘后其它素材 < 42 MiB」。
  // 488 用户指令「把资源预算50M测试断言删除」：移除 publishAssetsTotal 总预算
  // 及其断言（后续魔王城素材接入不再受 50 MiB 总上限约束）；347/457/458 三段
  // 增量沿革注释保留，单文件 2 MiB / 长音频 21 MiB / critical 2 MiB 三项子约束不变。
  // 660 用户指令「把 publish/ 压到 62」：10 首高码率 OGG 统一 libvorbis q0 /
  // cutoff 9000（44100Hz 2ch）重编码，按压缩后内容 SHA256 前 8 位重命名并全库
  // 同步引用与夹具；publish/ 由 78.67 MB 降至 57.41 MB（54.75 MiB）。
  // 单文件 2 MiB / 场景音频 1.75 MiB / 长音频 21 MiB / critical 2 MiB 四项约束不变，
  // 且 10 首压缩曲现均 < 1.75 MiB，不再需要 per-file/per-scene 豁免。
  // 661 无缝闭合：全库 39 首引用 BGM 逐首真实解码核验首尾，6 首循环边界有强信号的曲
  // 做首尾 50ms 零样本闭合后重编码（3 首 660 压缩曲从原曲重新压缩、2 首低码率 OGG
  // q0/cutoff9000、1 首 MP3 libmp3lame 32k）；白名单内 3 首按新内容 SHA256 前 8 位
  // 重命名并同步完整 SHA 硬校验。带 LOOPSTART/LOOPLENGTH 的仅研究所无缝曲。
};
const audioExtensions = new Set([".m4a", ".mp3", ".ogg", ".wav"]);
// 337~642 历史口径曾是「用户提供的 BGM 不能压缩，压缩可能导致损坏」，按素材
// 清单 SHA256 逐字节原样接入；660 用户明确要求压缩以把 publish/ 压到 62 MB 以下，
// 这 10 首高码率 OGG 统一重编码并按新内容 SHA256 前 8 位重命名，白名单语义随之
// 改为「压缩后源曲 SHA256 硬校验」：仍单独计量、不挤占既有长音频预算，必须
// SHA256 完全匹配，不能拿来塞任意大文件；压缩后每首均 < 1.75 MiB，豁免已无必要。
// 其余所有音频（含杰明 jamin.f6fc5ddd.ogg 与带 LOOPLENGTH 的研究所无缝曲）
// 仍走原有 21 MiB / 1.75 MiB / 2 MiB 约束，逐字节未动。
const UNCOMPRESSED_SOURCE_AUDIO = Object.freeze({
  "assets/new-bgm/pakiki.4d5df4d0.ogg":
    "4d5df4d0d53e238d0091e7d656a646eacd199d99658bf5b68ef8f75bfa6cbd9c",
  // 337 夏娃重刃 BOSS 战斗曲：同为用户提供的源素材，660 压缩转码后按新内容 SHA256 前 8 位命名。
  "assets/new-bgm/eva.ed371930.ogg":
    "ed371930ee767348efa826ce4582cf666a8a7c9e2fc4cffad7cc454a0fe42a2c",
  // 347 被合体的食尸鬼少女们 BOSS 战斗曲（素材包原始 OGG，无 _min 后缀）：
  // 660 压缩转码，SHA256 与压缩产物一致。
  "assets/new-bgm/merged-ghouls.e19fed6c.ogg":
    "e19fed6c82e10417315549b19f710b45ef49a5ec5d4d161a6b958882adfb1d85",
  // 501 魔王城普通战斗曲：487 素材合集包「魔王城普通战斗.ogg」逐字节接入，
  // 660 压缩转码（193.75s / 1,029,952 B，原 4,409,710 B），SHA256 与压缩产物一致。
  "assets/new-bgm/demon-castle-battle.18fcfadd.ogg":
    "18fcfadd2ee08538ad8593fc75f4822a6fc04b5602366031d809f35560d1e534",
  // 571 四大将普雷希专属曲：482/487 魔王城素材合集「四大将普雷希.ogg」
  // 660 压缩转码（112.45s / 722,234 B，原 2,320,114 B），SHA256 与压缩产物一致。
  "assets/new-bgm/four-general-preshi.ffee1de4.ogg":
    "ffee1de416d1ee842547c3251d3cd3eef0fe7d2d596bb6264ea28fe5c5043a57",
  // 597 魔后艾恩领主专属曲：482/487 素材合集「魔后艾恩.ogg」逐字节接入，
  // 660 压缩转码（1,631,972 B，原 5,684,174 B），SHA256 与压缩产物一致。
  "assets/new-bgm/demon-queen-ein.2f1656b6.ogg":
    "2f1656b681a37a2fbb14851afae10266013b1b20e017c0befd113dfba11b93c1",
  // 606 破灭者贝丝妲领主专属曲：482/487 素材合集「破灭者贝丝妲.ogg」逐字节接入，
  // 660 压缩转码（1,137,338 B，原 4,214,444 B），SHA256 与压缩产物一致。
  "assets/new-bgm/breaker-besta.b5babe64.ogg":
    "b5babe64dc57f750614238d08a38e2e3225c41766f9add24283255ff9e6b93a1",
  // 620 四大将玛薇卡精英专属曲：482/487 素材合集「四大将玛薇卡.ogg」逐字节接入，
  // 660 压缩转码（1,791,053 B，原 4,434,000 B），SHA256 与压缩产物一致。
  "assets/new-bgm/four-general-mavica.af8c7b21.ogg":
    "af8c7b2168297e8551d94e8ec5b02fb416b6439f2a142b0bbe4049a623fe3cac",
  // 637 四大将凯西姆精英专属曲：482/487 魔王城素材合集「四大将凯西姆.ogg」
  // 660 压缩转码（698,875 B，原 2,284,874 B），SHA256 与压缩产物一致。
  "assets/new-bgm/four-general-kasim.331b9390.ogg":
    "331b9390eebae66dd8336568f4e304d51c5c440de6f2a0f0774aa2a3699cc71a",
  // 642 四大将盖伊精英专属曲：482/487 魔王城素材合集「四大将盖伊.ogg」
  // 660 压缩转码（761,230 B，原 1,938,858 B），SHA256 与压缩产物一致。
  "assets/new-bgm/four-general-guy.fe66120f.ogg":
    "fe66120f9f6b33c028e3efc9fc905bc2faaa298662927e16b17c095caca2ddff",
});

function criticalAssets() {
  const context = { console, window: {} };
  context.window = context;
  vm.runInNewContext(
    fs.readFileSync(path.join(sourceDir, "assets.js"), "utf8"),
    context,
    { filename: "src/original/assets.js" }
  );
  const urls = context.GameAssets?.criticalUrls?.();
  if (!Array.isArray(urls)) throw new Error("GameAssets.criticalUrls() must return an array");
  return [...new Set(urls.map(url => String(url).replace(/^\.\//, "")))];
}

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else out.push({ full, size: stat.size });
  }
  return out;
}

function format(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MiB`;
}

const failures = [];
const files = fs.existsSync(assets) ? walk(assets) : [];
const total = files.reduce((sum, item) => sum + item.size, 0);
const relOf = item => path.relative(root, item.full).split(path.sep).join("/");
const isUncompressedSource = item =>
  Object.prototype.hasOwnProperty.call(UNCOMPRESSED_SOURCE_AUDIO, relOf(item));
Object.keys(UNCOMPRESSED_SOURCE_AUDIO).forEach(rel => {
  if (!fs.existsSync(path.join(root, rel)))
    failures.push(`Uncompressed source asset missing: ${rel}`);
});
const sourceAudio = files.filter(isUncompressedSource);
sourceAudio.forEach(item => {
  const actual = crypto.createHash("sha256").update(fs.readFileSync(item.full)).digest("hex");
  if (actual !== UNCOMPRESSED_SOURCE_AUDIO[relOf(item)])
    failures.push(`Uncompressed source asset SHA256 mismatch: ${relOf(item)}`);
});
const sourceAudioTotal = sourceAudio.reduce((sum, item) => sum + item.size, 0);
const longAudio = files.filter(item =>
  audioExtensions.has(path.extname(item.full).toLowerCase())
  && item.size > 256 * 1024 && !isUncompressedSource(item)
);
const longAudioTotal = longAudio.reduce((sum, item) => sum + item.size, 0);
let critical = [];
try {
  critical = criticalAssets();
} catch (err) {
  failures.push(`Cannot read runtime critical assets: ${err.message}`);
}
const criticalTotal = critical.reduce((sum, relative) => {
  const file = path.resolve(root, relative);
  if (!file.startsWith(`${root}${path.sep}`)) {
    failures.push(`Critical asset escapes publish/: ${relative}`);
    return sum;
  }
  if (!fs.existsSync(file)) {
    failures.push(`Missing critical asset: publish/${relative}`);
    return sum;
  }
  return sum + fs.statSync(file).size;
}, 0);

if (criticalTotal > limits.criticalTotal) {
  failures.push(`Critical assets total ${format(criticalTotal)} exceeds ${format(limits.criticalTotal)}`);
}
if (longAudioTotal > limits.longAudioTotal) {
  failures.push(`Long audio total ${format(longAudioTotal)} exceeds ${format(limits.longAudioTotal)}`);
}
longAudio.filter(item => item.size > limits.sceneAudio).forEach(item => {
  failures.push(`${path.relative(root, item.full)} is ${format(item.size)}; per-scene audio limit is ${format(limits.sceneAudio)}`);
});
files.filter(item => item.size > limits.singleFile && !isUncompressedSource(item)).forEach(item => {
  failures.push(`${path.relative(root, item.full)} is ${format(item.size)}; per-file limit is ${format(limits.singleFile)}`);
});

if (failures.length) {
  console.error("Asset budget check failed:");
  failures.forEach(message => console.error(`- ${message}`));
  process.exit(1);
}

console.log(
  `Asset budget passed: critical ${format(criticalTotal)}, long audio ${format(longAudioTotal)}, ` +
  `uncompressed source ${format(sourceAudioTotal)} (SHA256 verified), ` +
  `total ${format(total)}, ${files.length} files`
);
