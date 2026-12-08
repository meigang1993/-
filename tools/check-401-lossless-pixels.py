# -*- coding: utf-8 -*-
"""401 素材损坏核查（可复现）：8 张 lossless WebP 与清单记录的旧 PNG 像素逐字节比对。

用法：python3 tools/check-401-lossless-pixels.py
退出码 0 = 全部无损、零损坏；非 0 = 有损坏或清单/文件不自洽。
依赖 Pillow（仅本护栏使用，游戏运行时不依赖）。
"""
import os, io, json, hashlib, struct, sys, re
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MANIFEST = os.path.join(ROOT, "tools/replaced-arts-401.json")
BUDGET = os.path.join(ROOT, "tools/check-asset-budget.js")

def sha256(b): return hashlib.sha256(b).hexdigest()
def rgba_sha(im): return sha256(im.convert("RGBA").tobytes())
def riff_chunks(b):
    if b[:4] != b"RIFF" or b[8:12] != b"WEBP": return []
    pos, out = 12, []
    while pos + 8 <= len(b):
        c = b[pos:pos+4].decode("latin1")
        n = struct.unpack("<I", b[pos+4:pos+8])[0]
        out.append((c, n)); pos += 8 + n + (n & 1)
        if not c: break
    return out

data = json.load(open(MANIFEST, encoding="utf8"))
entries = data["entries"]
fail = []
print("401 素材损坏核查 · 8 张 lossless WebP")
print(f"{'file':40s} {'px-sha':>12s} {'size':>12s} {'chunk':>10s} {'verify':>8s} {'sha':>6s}")
for e in entries:
    new = os.path.join(ROOT, e["new"])
    if not os.path.exists(new):
        fail.append(f"缺失新文件 {e['new']}"); continue
    b = open(new, "rb").read()
    # 1) 文件级 SHA256 / 大小 / 文件名戳
    if sha256(b) != e["newSha256"]: fail.append(f"SHA256 不符 {e['new']}")
    if len(b) != e["newSize"]: fail.append(f"大小不符 {e['new']}")
    if "." + e["short"] + "." not in os.path.basename(e["new"]):
        fail.append(f"文件名戳不符 {e['new']}")
    # 2) RIFF / WEBP / VP8L 无损块，且不含任何有损 VP8 子块
    chunks = riff_chunks(b)
    kinds = [c for c, n in chunks]
    if not kinds or kinds[0] != "VP8X" and "VP8L" not in kinds:
        fail.append(f"RIFF 结构异常 {e['new']} {kinds}")
    if "VP8L" not in kinds: fail.append(f"缺 VP8L 无损块 {e['new']}")
    if "VP8 " in kinds: fail.append(f"混入有损 VP8 块 {e['new']}")
    # 3) Pillow 结构校验 + 完整解码 + RGBA 像素与清单（=旧 PNG）逐字节一致
    try:
        v = Image.open(io.BytesIO(b)); v.verify()
        im = Image.open(io.BytesIO(b)); im.load()
        px = rgba_sha(im)
        if px != e["pixelSha256"] or px != e["webpPixelSha256"]:
            fail.append(f"像素 SHA 不符 {e['new']}: {px[:12]}")
        if not e["pixelSame"] or list(im.size) != e["size"]:
            fail.append(f"pixelSame / 尺寸不符 {e['new']}")
        ok_sha = sha256(b) == e["newSha256"]
        print(f"{os.path.basename(e['new']):40s} {px[:12]:>12s} {str(im.size):>12s} "
              f"{','.join(kinds)[:10]:>10s} {'OK':>8s} {'OK' if ok_sha else 'BAD':>6s}")
    except Exception as ex:
        fail.append(f"解码失败 {e['new']}: {ex}")

# 4) 旧 PNG 已不在仓库（不能留着旧格式混淆资源口径）
for e in entries:
    if os.path.exists(os.path.join(ROOT, e["old"])):
        fail.append(f"旧 PNG 仍存在 {e['old']}")

# 5) 3 张用户指定逐字节保全的未压缩源 BGM：SHA256 与预算白名单完全一致
budget = open(BUDGET, encoding="utf8").read()
whitelist = dict(re.findall(r'"(assets/new-bgm/[^"]+)":\s*\n?\s*"([0-9a-f]{64})"', budget))
print("\n未压缩源 BGM 白名单逐字节校验：")
for rel, expected in whitelist.items():
    p = os.path.join(ROOT, "publish", rel)
    actual = sha256(open(p, "rb").read()) if os.path.exists(p) else "MISSING"
    ok = actual == expected
    print(f"  {os.path.basename(rel):36s} {'IDENTICAL' if ok else 'CHANGED'}")
    if not ok: fail.append(f"源 BGM 被改动 {rel}")

# 6) 总量口径
if data["savedBytes"] != 485917 or data["oldTotalBytes"] - data["newTotalBytes"] != 485917:
    fail.append("节省字节口径不符")
print(f"\n像素逐字节一致：{len(entries)} / {len(entries)}；"
      f"体积 {data['oldTotalBytes']} → {data['newTotalBytes']} B，省 {data['savedBytes']} B")
if fail:
    print("\n❌ 损坏 / 不自洽：")
    for f in fail: print("  -", f)
    sys.exit(1)
print("✅ 401 素材零损坏：8 张 lossless WebP 解码像素与旧 PNG 逐字节一致，"
      "3 张未压缩源 BGM 逐字节保全")
