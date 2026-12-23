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
};
const audioExtensions = new Set([".m4a", ".mp3", ".ogg", ".wav"]);
// 用户提供的研究所素材明确要求「BGM 不能压缩，压缩可能导致损坏」，按素材清单
// SHA256 逐字节原样接入。这类文件单独计量：不挤占既有长音频预算，per-file /
// per-scene 上限对它豁免，但必须 SHA256 完全匹配，白名单不能拿来塞任意大文件。
// 其余所有音频（含杰明 jamin.f6fc5ddd.ogg）仍走原有 21 MiB / 1.75 MiB / 2 MiB 约束。
const UNCOMPRESSED_SOURCE_AUDIO = Object.freeze({
  "assets/new-bgm/pakiki.fc9e11ec.ogg":
    "fc9e11ecfb87bc6836301b7ca94dae516bc586762d31aeec217756e7cc7b1b6f",
  // 337 夏娃重刃 BOSS 战斗曲：同为用户提供的未压缩源素材，逐字节接入。
  "assets/new-bgm/eva.c7fe06c3.ogg":
    "c7fe06c35340ca97b7849c3211cf87c7070c421b7fd6bdbc19ba3ef42993c0d2",
  // 347 被合体的食尸鬼少女们 BOSS 战斗曲（素材包原始 OGG，无 _min 后缀）：
  // 逐字节接入，未压缩未转码，SHA256 与素材清单一致。
  "assets/new-bgm/merged-ghouls.c9517ec8.ogg":
    "c9517ec8fb8573dd3bf1368dd06d737362f98e967e0cfd64acf70f4265a1def6",
  // 501 魔王城普通战斗曲：487 素材合集包「魔王城普通战斗.ogg」逐字节接入，
  // 未压缩未转码，SHA256 与素材清单/台账一致（193.75s / 4,409,710 B）。
  "assets/new-bgm/demon-castle-battle.18cccf0b.ogg":
    "18cccf0b9a0836012f1ead089eff29dd29f36ee2ac23ef108f80a1bd65c14d0e",
  // 571 四大将普雷希专属曲：482/487 魔王城素材合集「四大将普雷希.ogg」
  // 逐字节接入，未压缩未转码，SHA256 与素材清单一致（112.45s / 2,320,114 B）。
  "assets/new-bgm/four-general-preshi.59804ca1.ogg":
    "59804ca1429343288dc9ea325f01edaffe709f73ddee3e86884a2514873c804a",
  // 597 魔后艾恩领主专属曲：482/487 素材合集「魔后艾恩.ogg」逐字节接入，
  // 未压缩未转码，SHA256 与素材台账一致（5,684,174 B）。
  "assets/new-bgm/demon-queen-ein.01391996.ogg":
    "013919967c00694d8d4857d538b4ae77624e29f21aa879141726097466ecba95",
  // 606 破灭者贝丝妲领主专属曲：482/487 素材合集「破灭者贝丝妲.ogg」逐字节接入，
  // 未压缩未转码，SHA256 与素材台账一致（4,214,444 B）。
  "assets/new-bgm/breaker-besta.b79ed5e5.ogg":
    "b79ed5e50d1e57fbd1912d12510c02ae3a122ef2f8439f30b737d1291cf66988",
  // 620 四大将玛薇卡精英专属曲：482/487 素材合集「四大将玛薇卡.ogg」逐字节接入，
  // 未压缩未转码，SHA256 与素材台账一致（4,434,000 B）。
  "assets/new-bgm/four-general-mavica.c2dec02f.ogg":
    "c2dec02f275ade8f5809cd72234943b457ca7feb1b6f876671696c7e37324f2a",
  // 637 四大将凯西姆精英专属曲：482/487 魔王城素材合集「四大将凯西姆.ogg」
  // 逐字节接入，未压缩未转码，SHA256 与素材合集一致（2,284,874 B）。
  "assets/new-bgm/four-general-kasim.1cb2b504.ogg":
    "1cb2b504b99adad5786f4f3daa2a25d27e8ba68c313f0b4b210d60d4e22a84e1",
  // 642 四大将盖伊精英专属曲：482/487 魔王城素材合集「四大将盖伊.ogg」
  // 逐字节接入，未压缩未转码，SHA256 与素材合集一致（1,938,858 B）。
  "assets/new-bgm/four-general-guy.31ab0606.ogg":
    "31ab060655f5ac5feef4922e90887cf0d0b4310bf3dab2177754c31b57c97350",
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
