// 379 指向线严格护栏（源码契约 + REVERT 精准）。
//
// 口径（用户 379）：取消「选中手牌 → 鼠标悬停头像」的预览线与群体牌选中态
// 自动画出的全体线；只保留三国杀式「已经点击 / 拖放指定目标」后的指向线，
// 以及出牌飞行线、技能发动目标线（334/373 资产一律不动）。
// 默认：node tools/check-379-pointer-line.js
// 反向：REVERT=<组> node ...
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const DIR = path.join(ROOT, "src", "original");
const REVERT = String(process.env.REVERT || "").trim();
const raw = n => fs.readFileSync(path.join(DIR, n), "utf8");

// REVERT：把某一条契约改回 379 之前的状态，验证护栏能精准打红。
const REPL = {
  hoverBack: ["battle-action-target-bindings.js",
    "  function bindTargetActions() {\n    document.querySelectorAll(\"[data-target]\")",
    "  function bindTargetActions() {\n    document.querySelectorAll(\".selectable-target .unit-art\").forEach(art => {\n      art.onpointerenter = () => previewTarget(art);\n      art.onpointerleave = clearTargetPreview;\n    });\n    document.querySelectorAll(\"[data-target]\")"],
  groupPreview: ["battle-effects.js",
    "      pendingUids = b?.pendingTargetUids || [],\n      uids = (pendingUids.length ? pendingUids\n        : b?.pendingTargetUid ? [b.pendingTargetUid] : [])",
    "      groupUids = P.groupTargetUids?.(actor, selected, source, b, foes) || [],\n      pendingUids = b?.pendingTargetUids || [],\n      uids = pendingUids.length ? pendingUids : groupUids"],
  selfLine: ["battle-effects.js",
    "        .filter(uid => uid !== actor?.uid),\n      arts = uids.map(targetArt).filter(Boolean),",
    "      arts = uids.map(targetArt).filter(Boolean),"],
  cardOrigin: ["battle-effects.js",
    "      origin = unitArt(actor?.uid) || card;",
    "      origin = card;"],
  noNotice: ["update-notice-recent.js", "【379 指向线】", "【379】"],
  noNotice380: ["update-notice-recent.js", "【380 指向线起点】", "【380】"],
  flightOrigin: ["battle-effect-play.js",
    '    const from = actor?.side === "ally" ? card || unitArt(actor?.uid) : unitArt(actor?.uid) || card;',
    "    const from = unitArt(actor?.uid) || card;"],
  noDiary: ["../../../docs/开发日记.md", "§379", "§378"],
};
const EXPECT = {
  hoverBack: ["A1", "A3"],
  groupPreview: ["B1", "B2"],
  selfLine: ["B2"],
  cardOrigin: ["B6"],
  noNotice: ["C1"], noNotice380: ["C1"], flightOrigin: ["C4"],
  noDiary: ["C2"],
};
const patched = n => {
  let s = n === "../../../docs/开发日记.md"
    ? fs.readFileSync(path.join(ROOT, "docs", "开发日记.md"), "utf8") : raw(n);
  const r = REPL[REVERT];
  if (r && r[0] === n && s.includes(r[1])) s = s.split(r[1]).join(r[2]);
  return s;
};
const results = [];
const check = (id, name, ok, d = "") => {
  results.push({ id, ok: !!ok });
  if (!ok) console.log(`❌ ${id} ${name}  ← ${JSON.stringify(d || {}).slice(0, 300)}`);
};

// ---------- A 悬停预览线彻底移除 ----------
const binds = patched("battle-action-target-bindings.js");
check("A1", "目标绑定不再注册 pointerenter / pointerleave 悬停预览",
  !/onpointerenter|onpointerleave|pointerenter\s*=|previewTarget|clearTargetPreview/.test(binds),
  (binds.match(/onpointerenter|onpointerleave|previewTarget|clearTargetPreview/g) || []));
check("A2", "目标绑定只导出 bindTargetActions，且仍保留点击指定目标的 onclick 链路",
  /return \{\s*bindTargetActions\s*\};/.test(binds)
  && /target\.onclick\s*=/.test(binds)
  && /selectBattleTarget\(targetUid\)/.test(binds));
const runtimeFiles = fs.readdirSync(DIR).filter(f => f.endsWith(".js"));
const hoverRefs = runtimeFiles.filter(f =>
  /previewTarget\(|clearTargetPreview\(/.test(patched(f)));
check("A3", "全库运行时源码零悬停预览调用（函数与绑定一并删除，不留死代码）",
  hoverRefs.length === 0, hoverRefs);

// ---------- B 指向线只认已指定的目标 ----------
const fx = patched("battle-effects.js");
check("B1", "sync 不再调用 groupTargetUids（群体选中态预览线已取消；注释提及不算）",
  !/P\.groupTargetUids\?\.\(/.test(fx) && !/\bgroupUids\b/.test(fx),
  (fx.match(/P\.groupTargetUids\?\.\(|\bgroupUids\b/g) || []));
check("B2", "sync 的 uids 只由 pendingTargetUids / pendingTargetUid 构造并过滤自我目标",
  /pendingUids = b\?\.pendingTargetUids \|\| \[\]/.test(fx)
  && /b\?\.pendingTargetUid \? \[b\.pendingTargetUid\] : \[\]/.test(fx)
  && /\.filter\(uid => uid !== actor\?\.uid\)/.test(fx));
check("B3", "sync 仍保留点击后的单目标 / 多目标指向线，与出牌动画保留线",
  /setLine\(center\(origin\), center\(arts\[0\]\), false, enemyLine\)/.test(fx)
  && /setLines\(center\(origin\), arts\.map\(center\), false, enemyLine\)/.test(fx)
  && /setComboLines\(center\(origin\), center\(partnerArt\), center\(art\), false\)/.test(fx)
  && /setLine\(center\(origin\), center\(art\), false, enemyLine\)/.test(fx)
  && /if \(heldLine\)/.test(fx)
  && /if \(!uid \|\| !card \|\| !art \|\| uid === actor\?\.uid\) return hideLine\(\)/.test(fx));
check("B6", "380 三国杀口径：指向线起点是行动者头像（unitArt(actor.uid)），四条画线路径统一",
  /origin = unitArt\(actor\?\.uid\) \|\| card;/.test(fx)
  && (fx.match(/center\(origin\)/g) || []).length === 4
  && (fx.match(/center\(card\)/g) || []).length === 0,
  { originCalls: (fx.match(/center\(origin\)/g) || []).length,
    cardCalls: (fx.match(/center\(card\)/g) || []).length });
const selection = raw("battle-action-selection.js");
const actions = raw("battle-actions.js");
check("B4", "点击 / 拖放指定目标仍走 BattleEffects.choose，render 仍经 sync 重画指向线",
  /BattleEffects\.choose\(state, targetUid\)/.test(selection)
  && /BattleEffects\.sync\(state\)/.test(actions)
  && /BattleEffects\.choose\(state, target\)/.test(raw("battle-drag-actions.js")));
check("B5", "取消选择仍清空 pending 并收线",
  /state\.battle\.pendingTargetUid = null/.test(fx)
  && /hideLine\(\)/.test(fx));

// ---------- C 出牌 / 技能发动目标线（334/373 资产）必须原样保留 ----------
check("C1", "公告 379/380 并入最新日期条目且仍 149 行，历史日期条目零改动",
  /【379 指向线】/.test(patched("update-notice-recent.js"))
  && /【380 指向线起点】/.test(patched("update-notice-recent.js"))
  && patched("update-notice-recent.js").trimEnd().split("\n").length === 149);
const diary = patched("../../../docs/开发日记.md");
check("C2", "开发日记 §379/§380 / AGENTS 纪律 / 英文契约 / QA 目录登记齐全",
  /§379/.test(diary) && /§380/.test(diary)
  && /379 指向线/.test(fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8"))
  && /380 指向线起点/.test(fs.readFileSync(path.join(ROOT, ".ohmyagent", "AGENTS.md"), "utf8"))
  && /379 pointer-line contract/.test(fs.readFileSync(
    path.join(ROOT, "docs", "original", "game-settings.md"), "utf8"))
  && /380 pointer-line origin/.test(fs.readFileSync(
    path.join(ROOT, "docs", "original", "game-settings.md"), "utf8"))
  && /check-379-pointer-line\.js/.test(fs.readFileSync(
    path.join(ROOT, "tools", "qa-test-catalog.js"), "utf8"))
  && fs.existsSync(path.join(ROOT, "tools", "test-379-pointer-line-live.js")));
check("C3", "334/373 目标线记录与动画挂点仍在（未被本次误删）",
  /window\.BattleTargetLine\?\.record\?\./.test(raw("battle-combat.js"))
  && /window\.BattleTargetLine\?\.record\?\./.test(raw("battle-damage-utils.js"))
  && /function groupTargetUids/.test(raw("battle-effect-play.js"))
  && /setLines\(center\(from\), arts\.map\(center\), true/.test(raw("battle-effect-play.js"))
  && /handlers\.targetLine\(state, event, renderStep, active\)/.test(
    raw("battle-effect-event-runner.js")));
const play = patched("battle-effect-play.js");
const tlf = patched("battle-effect-target-line.js");
check("C4", "380 边界：出牌飞牌线仍从牌面起飞、技能发动目标线仍从发动者头像起",
  /skipTargetLine/.test(play)
  && /function targetLine\(state, event, renderStep, active/.test(tlf)
  && /const from = actor\?\.side === "ally" \? card \|\| unitArt\(actor\?\.uid\)/.test(play)
  && /const from = unitArt\(event\.uid\)/.test(tlf));

const red = results.filter(r => !r.ok).map(r => r.id);
if (REVERT) {
  const want = EXPECT[REVERT] || [];
  const precise = want.length > 0 && want.every(id => red.includes(id))
    && red.every(id => want.includes(id));
  console.log(`REVERT=${REVERT} RED=[${red.join(",")}] ${precise ? "PRECISE_OK" : "IMPRECISE"}`);
  process.exit(precise ? 0 : 1);
}
console.log(`379/380 指向线（取消悬停预览 / 只保留已指定目标的指向线 / 起点为行动者头像）严格检查  通过 ${results.length - red.length} / ${results.length}`);
process.exit(red.length ? 1 : 0);
