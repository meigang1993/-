// 392 群尸齐攻虚报战报 / 技能载荷误触发 · 静态护栏 + REVERT
// 用法：node tools/check-392-ghoul-swarm-audit.js [REVERT=noSkillExclude|noMainAliveGuard|noResumeAliveGuard|catalog|notice]
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "src", "original");
const REVERT = process.env.REVERT || "";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = {
  core: read("tenri-ghoul-core.js"),
  cleanup: read("battle-card-cleanup.js"),
  resume: read("battle-manual-continuation-resume.js"),
  catalog: fs.readFileSync(path.join(__dirname, "qa-test-catalog.js"), "utf8"),
  notice: read("update-notice-recent.js"),
  diary: fs.readFileSync(path.join(__dirname, "..", "docs", "开发日记.md"), "utf8"),
  agents: fs.readFileSync(path.join(__dirname, "..", ".ohmyagent", "AGENTS.md"), "utf8"),
  settings: fs.readFileSync(path.join(__dirname, "..", "docs", "original", "game-settings.md"), "utf8"),
};
const revert = {
  noSkillExclude: () => {
    files.core = files.core.replace(
      '    if (card.type === "skill" || card._evaShadowSlash) return;\n', "");
  },
  noMainAliveGuard: () => {
    files.core = files.core.replace("      if (!alive(target)) break;\n", "");
  },
  noResumeAliveGuard: () => {
    files.core = files.core.replace("      if (!alive(target)) return;\n", "");
  },
  catalog: () => {
    files.catalog = files.catalog.replace(/"check-392-ghoul-swarm-audit.js",\n/, "")
      .replace(/"test-392-ghoul-swarm-live.js",\n/, "");
  },
  notice: () => {
    files.notice = files.notice.replace("【392 群尸齐攻】", "【已撤销】");
  },
};
if (REVERT) {
  if (!revert[REVERT]) throw new Error("未知 REVERT=" + REVERT);
  revert[REVERT]();
}
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });
const idx = (s, needle) => s.indexOf(needle);

// ---------- A 技能伤害载荷排除（口径漂移） ----------
const exclude = 'if (card.type === "skill" || card._evaShadowSlash) return;';
check("A1 beforeKillTargeted 排除 type:\"skill\" / _evaShadowSlash 载荷",
  files.core.includes(exclude));
check("A2 排除写在 _ghoulSwarmDone 赋值之前（不污染原牌标记）",
  idx(files.core, exclude) >= 0
  && idx(files.core, exclude) < idx(files.core, "card._ghoulSwarmDone = true;"));
check("A3 排除写在 isEntitySingleKill 判定之前（先排除再判实体）",
  idx(files.core, exclude) >= 0
  && idx(files.core, exclude) < idx(files.core, "C?.isEntitySingleKill?.(card)"));
check("A4 与 341 撕裂伤口 / 391 千影杀计数同款口径（不另造判据）",
  /card\.type === "skill" \|\| card\._evaShadowSlash/.test(files.core)
  && !/isGhoulSkillPayload|__ghoulPayload/.test(files.core));
check("A5 341 / 391 两处同款排除仍在（全库单一真相源）",
  /card\.type === "skill" \|\| card\._evaShadowSlash/.test(read("tenri-eva-skill-effects.js")));

// ---------- B 目标存活守卫（虚报战报） ----------
const mainGuard = "if (!alive(target)) break;";
const resumeGuard = "if (!alive(target)) return;";
const mainLog = "群尸齐攻触发，${mate.name}";
const resumeLog = "群尸齐攻续算，对${target.name}";
check("B1 主循环每段前判目标存活（break）",
  files.core.includes(mainGuard));
check("B2 主循环守卫写在「视为使用」战报之前",
  idx(files.core, mainGuard) >= 0
  && idx(files.core, mainGuard) < idx(files.core, mainLog));
check("B3 385 续算链循环内同样判目标存活（return）",
  files.core.includes(resumeGuard));
check("B4 续算守卫写在续算战报之前",
  idx(files.core, resumeGuard) >= 0
  && idx(files.core, resumeGuard) < idx(files.core, resumeLog));
check("B5 续算入口 target.hp > 0 守卫仍在（两道防线都在）",
  /units\.find\(u => u\.uid === pending\.targetUid && u\.hp > 0\)/.test(files.core));
check("B6 主循环守卫用 break 而非 return（不跳过 385 挂起收口的既有语义）",
  files.core.includes(mainGuard) && !files.core.includes("if (!alive(target)) return;\n      log(state, `${actor.name} 的群尸齐攻触发"));

// ---------- C 既有口径未改坏 ----------
check("C1 385 受击挂起 ghoulSwarmResume / break 收口保留",
  /state\.battle\.ghoulSwarmResume = \{/.test(files.core)
  && /const left = mates\.slice\(i \+ 1\)/.test(files.core)
  && /if \(b\.locked\) \{\s*const left = pending\.mateUids\.slice/.test(files.core));
check("C2 虚拟杀载荷两处属性一致（virtual / _ghoulSwarmVirtual / 群尸齐攻来源）",
  (files.core.match(/generatedBySkill: "群尸齐攻"/g) || []).length === 2
  && (files.core.match(/_ghoulSwarmVirtual: true/g) || []).length === 2);
check("C3 主循环 useVirtualKill 与续算 ctx.useVirtualKill 均保留",
  /window\.BattleSystem\?\.useVirtualKill\?\.\(state, mate, target, virtual\)/.test(files.core)
  && /ctx\?\.useVirtualKill\?\.\(state, mate, target, virtual\)/.test(files.core));
check("C4 六体女尸 / 尸鬼飞袭关键逻辑仍在（同文件未改坏）",
  /unit\.ghoulBodies = bodies\(unit\) - 1;/.test(files.core)
  && /GameRandom\?\.sample\?\.\(\[0, 1, 2\], state\)/.test(files.core));
check("C5 _ghoulSwarmDone 随出牌收尾清除（同牌重洗可再触发）",
  /delete card\._ghoulSwarmDone;/.test(files.cleanup)
  && /delete card\._ghoulSwarmVirtual;/.test(files.cleanup));
check("C6 385 挂点 resumeInterruptedActions → resumeGhoulSwarm 保留",
  /battle\.ghoulSwarmResume/.test(files.resume)
  && /TenriGhoulSkills\?\.resumeGhoulSwarm/.test(files.resume));

// ---------- D 收口登记 / 行数 ----------
check("D1 QA 目录登记 392 两个脚本",
  files.catalog.includes("check-392-ghoul-swarm-audit.js")
  && files.catalog.includes("test-392-ghoul-swarm-live.js"));
check("D2 公告含【628 四项复查 / 公告清理】条目",
  (files.notice.match(/title: "/g) || []).length === 1);
check("D3 开发日记含 §392",
  files.diary.includes("§392 群尸齐攻"));
check("D4 AGENTS 含 392 纪律",
  files.agents.includes("392："));
check("D5 英文契约含 392",
  files.settings.includes("392"));
check("D6 tenri-ghoul-core.js 不超过 189 行硬约束",
  files.core.split("\n").length <= 189, files.core.split("\n").length);

const fail = results.filter(r => !r.ok);
results.forEach(r => console.log(`  ${r.ok ? "OK" : "FAIL"} ${r.name}${r.detail ? " — " + JSON.stringify(r.detail) : ""}`));
console.log(`392 群尸齐攻 · 严格检查  ${results.length - fail.length} / ${results.length}`);
if (fail.length) process.exit(1);
