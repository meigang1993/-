window.UpdateNotice = (() => {
  // 最新更新日期：公告标题、页脚时间与大厅按钮徽标统一以此为准，修改时只改这里。
  const latest = { iso: "2026-12-22", label: "2026年12月22日", badge: "2026.12.22" };
    // 公告条目按「常改 / 归档 / 规则」拆成数据文件，避免单文件超过 189 行硬约束：
  //   update-notice-recent.js  —— 628 起只保留最新条目内容（新内容替换本条）
  //   update-notice-archive.js —— 628 起历史条目内容已清空，模块保留供装配校验
  //   update-notice-rules.js   —— 无日期的规则说明类章节
  // 按期章节按时间由新到旧排列，拼接顺序 recent → archive → rules（与拆分前一致）。
  // 三个数据文件任一漏加载都不允许静默少章节：一律快速失败，msg 与拆分装配护栏同口径。
  // 面板顶部不再放固定说明段落：新增 / 修改公告只改上面三个数据文件，内容一律进入
  // .update-notice-list 的可滚动分期列表（长摘要会挤压列表可视高度，此写法不再使用）。
  if (!window.UpdateNoticeRules) throw new Error("[update-notice-rules] 模块未装配：update-notice-rules.js 必须先于 update-notice.js 加载");
  if (!window.UpdateNoticeRecent) throw new Error("[update-notice-recent] 模块未装配：update-notice-recent.js 必须先于 update-notice.js 加载");
  if (!window.UpdateNoticeArchive) throw new Error("[update-notice-archive] 模块未装配：update-notice-archive.js 必须先于 update-notice.js 加载");
  const updates = [
    ...window.UpdateNoticeRecent,
    ...window.UpdateNoticeArchive,
    ...window.UpdateNoticeRules,
  ];
  const esc = value => String(value ?? "").replace(/[&<>"]/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
  }[char]));

  function render() {
    const sections = updates.map(section => `
      <section class="update-notice-section">
        <h3>${esc(section.title)}</h3>
        <ul>${section.items.map(item => `<li>${esc(item)}</li>`).join("")}</ul>
      </section>
    `).join("");
    return `
      <section class="update-notice" aria-labelledby="update-notice-title">
        <header class="update-notice-head">
          <div>
            <span class="update-notice-kicker">版本更新</span>
            <h2 id="update-notice-title">更新公告</h2>
          </div>
        <time datetime="${latest.iso}">更新至${latest.label}</time>
      </header>
        <div class="update-notice-list">${sections}</div>
      </section>
    `;
  }
  return { render, latest: () => latest.badge, latestDate: () => latest };
})();
