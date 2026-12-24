// 477 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
// 每项撤销一处 477 修复，要求对应断言组精准打红、其它组保持绿。
const expected = {
  noCastHook: ["A1", "F2"], noHasSkillGuard: ["A1", "F3"],
  noPushLine: ["B1", "D1", "D2", "D3", "D4", "D6", "D7", "F2"],
  noZone: ["B2", "D1", "D3"],
  noZoneLineHandler: ["C1"], noHandlerFly: ["C1", "F2"], noPlayCast: ["C2"],
  noInfer: ["D4"], noAttachedGuard: ["B4", "D5", "D6"],
  noUpgrade: ["B3", "D3"], noDedup: ["B4", "D2", "D3"],
  noIconFields: ["B1", "D1", "D3", "D7"],
  no383Wait: ["E6"], noCatalog: ["E2"], noNotice: ["E3"], noDocs: ["E4"],
  noRuleChapter: ["F1"], noRuleExempt: ["F3"], noUniqueFly: ["F2"],
  noElectroMark: ["F2", "F4"], noCanonical: ["F5"],
  noNotice478: ["F5"], noDocs478: ["F5"],
};
const injects = {
  noCastHook: f => { f.caption = f.caption.replace(
    "      window.BattleTargetLine?.cast?.(state, unit, name, target);\n", ""); },
  noHasSkillGuard: f => { f.caption = f.caption.replace(
    "    if (hasSkill(unit, name))\n", ""); },

  noPushLine: f => { f.record = f.record.replace(
    'const pushLine = (b, fields) => b.animQueue.push({ type: "targetLine", id: nextId(), ...fields });',
    "const pushLine = () => {};"); },
  noZone: f => { f.record = f.record.replace(
    "targetUid: null, targetUids: null, zoneLine: true",
    "targetUid: null, targetUids: null, zoneLine: false"); },
  noZoneLineHandler: f => { f.handler = f.handler.replace(
    "event.zoneLine ? publicZone?.() : null", "null"); },
  noHandlerFly: f => { f.handler = f.handler.replace(
    "iconFlight.fly(state, event, active)", "false"); },
  noPlayCast: f => { f.play = f.play.replace(
    "    window.BattleTargetLine.cast(state, actor,\n      card?.name || card?.skillName || icon.name, null);",
    "    // 477 cast 接线被撤销\n    void 0;"); },
  noInfer: f => { f.record = f.record.replace(
    "const units = live ? [target] : inferredTargets(b, actor);",
    "const units = live ? [target] : [];"); },
  noAttachedGuard: f => { f.record = f.record.replace(
    '      && b.animQueue.some(e => e?.type === "discardBatch")) return false;',
    "      && false) return false;"); },
  noUpgrade: f => { f.record = f.record.replace(
    "if (pending) Object.assign(pending, fields);", "if (pending) pushLine(b, fields);"); },
  noDedup: f => { f.record = f.record.replace(
    'if (b.animQueue.some(e => e?.type === "targetLine" && e.uid === actor.uid)) return false;',
    "if (false) return false;"); },
  noIconFields: f => { f.record = f.record.replaceAll(
    "      icon: icon.text, iconHtml: icon.html, iconKind: icon.kind,\n", ""); },
  no383Wait: f => { f.live383 = f.live383.replace("setTimeout(r, 1400)",
    "setTimeout(r, 500)"); },
  noRuleChapter: f => { f.rules = f.rules.replace(
    'window.UpdateNoticeRules = [];', 'window.UpdateNoticeRules = [{}];'); },
  noRuleExempt: f => { f.rules = f.rules.replace("654 按用户指令删除公告所有条目更新内容",
    "654 旧口径说明"); },
  noUniqueFly: f => { f.handler = f.handler.replace(
    "iconFlight.fly(state, event, active)",
    "iconFlight.fly(state, event, active) || iconFlight.fly(state, event, active)"); },
  noElectroMark: f => { f.machine = f.machine.replace(
    '    window.BattleTargetLine?.mark?.(state, target, actor, "电磁反制装置");\n', ""); },
  noCanonical: f => { f.settings = f.settings.replace(
    "478 skill activation presentation rule (canonical)",
    "478 removed note"); },
  noNotice478: f => { f.notice = f.notice.replace("【新副本内容", "【654X 新副本内容"); },
  noDocs478: f => { f.agents = f.agents.split("478 技能发动表现规则写入").join("477 技能发动表现规则写入"); },
  noCatalog: f => { f.catalog = f.catalog.replace(
    '"check-477-skill-cast-line.js",', '"check-477-removed.js",'); },
  noNotice: f => { f.notice = f.notice.replace("六大副本", "654X 副本清单"); },
  noDocs: f => { f.agents = f.agents.replace(/477/g, "476"); },
};
module.exports = injects;
module.exports.expected = expected;
