/* 路线来自原笔记。题号用于复用资料，章节和出现位置决定阅读顺序。 */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const url = (key, value) => "#" + new URLSearchParams({ [key]: value });
  const data = window.HANDBOOK_2026;
  const entries = data?.sections.flatMap(section => section.entries.map(
    (item, index) => ({ ...item, section, index }))) || [];
  const files = id => data?.sources[id] || [];
  const byId = new Map();
  for (const entry of entries) {
    if (!byId.has(entry.id)) byId.set(entry.id, []);
    byId.get(entry.id).push(entry);
  }
  const paths = (window.LEETCODE_PATHS?.paths || []).filter(p => p.steps.every(s => byId.has(s.id)));
  const reader = $("reader");
  document.querySelector(".skip").addEventListener("click", event => {
    event.preventDefault();
    $("content").focus();
    $("content").scrollIntoView();
  });
  const blob = (path, line) => {
    if (data?.localFiles?.includes(path)) return null;
    const name = path.split("/").map(encodeURIComponent).join("/");
    const plain = line && path.endsWith(".md") ? "?plain=1" : "";
    return `https://github.com/0RAJA/leetcode/blob/${data?.revision || "master"}/${name}${plain}${line ? "#L" + line : ""}`;
  };
  const out = (href, text) => href
    ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(text)} ↗</a>`
    : `<small>${esc(text)}（本地改动）</small>`;
  const pack = paths.find(path => path.id === "knapsack-state")?.steps || [];
  const inPack = id => pack.some(step => step.id === id);
  const lesson = id => id === "148" ? "merge" : inPack(id) ? "coins" : null;
  const readerUrl = id => `../index.html#problem=${encodeURIComponent(id)}&path=knapsack-state&resumeReader=1`;
  $("review-links").innerHTML = pack.map(({ id }) =>
    `<a href="../index.html#problem=${encodeURIComponent(id)}&amp;path=knapsack-state&amp;from=coins">${esc(id)} · ${esc(byId.get(id)[0].title)}</a>`).join("");
  const name = section => section.title.replace(/^top 100$/i, "Top 100");
  const number = n => String(n).padStart(2, "0");
  const missing = `目录未能加载。<a href="">重新加载</a> 或 ${out(blob("2026/README.md"), "阅读原笔记")}。
    <p>本地首次使用请在仓库根目录运行 <code>python3 scripts/build_handbook.py</code>。</p>`;

  $("chapters").innerHTML = data ? data.sections.map(section => `<a href="${url("section", section.title)}">
    ${esc(name(section))}<small>${section.entries.length}</small></a>`).join("") : missing;
  for (const block of document.querySelectorAll("[data-source]")) {
    const snip = data?.snippets[block.dataset.source];
    if (!snip) {
      block.querySelector("div").textContent = "当前版本未提取到此函数，请查看原题文件。";
      continue;
    }
    const lines = snip.code.split("\n").map((line, index, source) => {
      let prefix = line.trim().replace(/^(dummy :=|dp\[0\] =|dp\[i\] \+=).*/, "$1");
      if (prefix === "continue" && block.dataset.source === "322") {
        prefix = source[index - 1].includes("coin > i") ? "continue-size" : "continue-empty";
      }
      // 合并循环内和接上余链各有一次相同赋值，用 Go 的缩进层级区分。
      if (/^\t\tcurrent\.Next = /.test(line)) prefix = "tail " + prefix;
      return `<span data-row="${esc(prefix)}" class="${block.dataset.active === prefix ? "lit" : ""}">${esc(line)}</span>`;
    });
    block.querySelector("div").innerHTML = `<pre>${lines.join("\n")}</pre>${out(blob(snip.path, snip.line), "查看源文件")}`;
  }

  function noteLink(item) {
    return "#" + new URLSearchParams({ note: item.id, from: item.section.title, line: item.line });
  }
  function status(e) {
    if (e.kind === "concept") return "概念";
    if (e.kind === "unresolved") return "待核对题号";
    const sources = files(e.id);
    const kind = sources.some(s => s.kind === "current") ? "当前实现" : sources.length ? "历史实现" : "未关联代码";
    return (e.note && !/^todo$/i.test(e.note) ? "笔记" : "待补笔记") + " · " + kind;
  }
  function row(e, showSection = false) {
    return `<a class="entry" href="${noteLink(e)}">
      <small>${esc(e.kind === "problem" ? e.id : "—")}</small>
      <span>${esc(e.title)}${lesson(e.id) ? '<b>讲解</b>' : ""}</span>
      <small>${showSection ? esc(name(e.section)) + " · " : ""}${status(e)}</small><i>→</i></a>`;
  }
  function comparison(path, here = null) {
    return `<div class="path"><h3>${esc(path.title)}</h3><p>${esc(path.description)}</p>
      ${path.steps.map((step, i) => {
        const entry = byId.get(step.id)[0];
        return `<div class="step">${i ? '<span aria-hidden="true">↓</span>' : ""}
          <a href="${noteLink(entry)}"${step.id === here ? ' aria-current="page"' : ""}>${esc(entry.id)} · ${esc(entry.title)}</a>
          <small>${esc(step.connection || step.focus)}</small></div>`;
      }).join("")}</div>`;
  }
  function catalog(params) {
    const concepts = entries.filter(e => e.kind === "concept").length;
    reader.innerHTML = `<p class="kicker">2026 <i></i> ${out(blob("2026/README.md"), "我的原笔记")}</p>
      <h1>练习目录</h1>
      <p class="lead">${data.sections.length} 章 · ${entries.length} 条记录，含 ${concepts} 条概念笔记。保留每次重访的思路，同一道题共用实现。</p>
      <div class="find"><input type="search" id="query" aria-label="搜索练习" placeholder="搜索题号、题名或笔记内容" autocomplete="off">
        <select id="scope" aria-label="筛选记录"><option value="">全部记录</option><option value="repeat">多次出现</option>
        <option value="missing">待补笔记</option><option value="check">待核对代码</option></select></div>
      <div id="results" aria-live="polite"></div>
      <div id="overview"><h2>按笔记顺序读</h2><div class="toc">${data.sections.map((s, i) =>
        `<a href="${url("section", s.title)}"><small>${number(i + 1)}</small>${esc(name(s))}<small>${s.entries.length} 条　→</small></a>`).join("")}</div>
      ${paths.length ? '<h2>沿着一个变化读</h2>' : ""}${paths.map(p =>
        `<details class="route"><summary>${esc(p.title)} <small>${p.steps.length} 题</small></summary>${comparison(p)}</details>`).join("")}
      <p class="foot">仅收录 2026 年笔记中列出的内容。出现次数和代码记录都不表示通过或掌握。</p></div>`;
    const query = $("query"), scope = $("scope");
    query.value = params.get("q") || "";
    scope.value = params.get("scope") || "";
    function search() {
      const text = query.value.trim().toLowerCase();
      const filter = scope.value;
      const active = Boolean(text || filter);
      $("overview").hidden = active;
      const list = entries.filter(e => {
        if (filter === "repeat" && byId.get(e.id).length < 2) return false;
        if (filter === "missing" && e.note && !/^todo$/i.test(e.note)) return false;
        if (filter === "check" && (e.kind === "concept" || files(e.id).length)) return false;
        return [e.id, e.title, name(e.section), e.note].some(x => x.toLowerCase().includes(text));
      });
      $("results").innerHTML = active ? `<p class="foot">${list.length ? "找到 " + list.length + " 条记录" : "没有匹配的记录，试试题号或更短的关键词。"}</p>
        ${list.map(e => row(e, true)).join("")}` : "";
      const state = new URLSearchParams();
      if (text) state.set("q", query.value);
      if (filter) state.set("scope", filter);
      history.replaceState(null, "", active ? "#catalog&" + state : "#catalog");
    }
    query.oninput = scope.onchange = search;
    if (query.value || scope.value) search();
  }
  // 导读是手写补充。新增章节即使还没有导读，也会列出笔记中的全部条目。
  const guides = {
    "数组": ["何时可以放心缩小窗口", ["209"],
      "正数数组中，右端扩张只会让和变大，左端缩进只会让和变小。允许负数后，用 [1, −1, 3] 凑至少 3，删掉开头的 1 就停下来，会漏掉更短的 [3]。"],
    "链表": ["找到相遇点，再找入口", ["142", "141"],
      "快慢指针在环内相遇就足以证明有环。再要求定位入口，需要让一个指针回到表头，另一个留在相遇点。两者同速前进，第一次重合的位置才是入口。"],
    "哈希表": ["相同的和该算几次", ["454", "18"],
      "从四个数组各取一个下标，相同的值也可能贡献不同的组合，哈希表要保留次数。换成在一个数组中列出不重复的四元组，同一组值就只能输出一次。"],
    "字符串": ["把一次匹配换成重复拼接", ["28", "459"],
      "KMP 利用相同的前后缀跳过已经比较的部分。对非空字符串，长度减去最长相等真前后缀的长度，就是最短周期。周期比串短且能整除串长，才可以完整重复。例如 abab 可以，ababa 不行。"],
    "栈与队列": ["过期的是哪一个最大值", ["239"],
      "窗口长度为 2，沿 [5, 5, 1] 滑动。第一个 5 离开后，第二个 5 仍然有效。队列里保存下标，就能分清值相等的候选各自在何时过期。"],
    "二叉树": ["最浅的叶子在哪里", ["104", "111"],
      "最大深度取两侧较大者。换成最小深度，不能直接把最大值改成最小值。根只有一个左孩子时，右侧空指针不算叶子，从根到叶子的最短路径仍有两个节点。"],
    "回溯": ["同一个值，在哪一层跳过", ["78", "90"],
      "枚举 [2, 2] 的子集，第一层选任意一个 2 都能得到 [2]，所以同层只开一个分支。进入下一层后，第二个 2 仍然可选，否则会漏掉 [2, 2]。"],
    "贪心算法": ["两个端点刚好碰在一起", ["435", "452"],
      "把 [1, 2] 和 [2, 3] 放在一起。安排互不重叠的区间时，前一个结束就可以开始下一个。换成射气球，两段都是闭区间，一支落在 2 的箭就能同时命中。"],
    "单调栈": ["把终点接回起点", ["496", "503"],
      "按从左到右的顺序，栈里留下还没等到更大值的位置。对于 [3, 1, 2]，末尾的 2 在单趟扫描中没有答案。首尾相接后，再看到开头的 3 就能补上它的答案。"],
    "Top 100": ["同样是零钱，答案的单位变了", ["322", "518", "377"],
      "用 1 和 2 凑出 4，最少需要 2 枚，共有 3 种用量组合。再把每次投入的先后记下来，就有 5 种序列。先给答案加上单位，再决定怎样更新同一格。"]
  };
  function guide(section) {
    const intro = guides[name(section)];
    if (!Array.isArray(intro)) return "";
    const [heading, ids, body] = intro;
    const links = ids.map(id => {
      const group = byId.get(id);
      const item = group?.find(x => x.section === section) || group?.[0];
      return item ? `<a href="${noteLink(item)}">${id} · ${esc(item.title)} →</a>` : "";
    });
    return `<div class="guide"><small>手册导读</small><h3>${heading}</h3><p>${body}</p>
      <div class="sources">${links.join("")}</div></div>`;
  }
  function chapter(section) {
    reader.innerHTML = `<p class="kicker"><a href="#catalog">← 练习目录</a><i></i> 第 ${number(data.sections.indexOf(section) + 1)} 章</p>
      <h1>${esc(name(section))}</h1>
      <p class="sources">${section.entries.length} 条记录 ${section.links.map((link, i) =>
        out(link.url, link.title === section.title ? "原题单" : "理论基础" + (i ? " " + (i + 1) : ""))).join("")}</p>
      ${guide(section)}
      <div class="listing">${entries.filter(e => e.section === section).map(e => row(e)).join("")}</div>`;
  }
  // 只处理仓库笔记使用的代码围栏和行内代码，不直接插入 Markdown 中的 HTML。
  function prose(text) {
    if (!text) return '<p class="foot">这里暂时只记了题名。</p>';
    return text.split(/^\s*```[^\n]*$/gm).map((part, i) => i % 2
      ? `<pre>${esc(part.trimEnd().replace(/^\n/, ""))}</pre>`
      : `<div class="excerpt">${esc(part.trim()).replace(/`([^`\n]+)`/g, "<code>$1</code>")}</div>`).join("");
  }
  function note(group, from, line, params) {
    const e = group.find(x => x.section.title === from && x.line === line) ||
      group.find(x => x.section.title === from) || group[0];
    const nearby = entries.filter(x => x.section === e.section);
    const sources = files(e.id);
    const link = lesson(e.id);
    const fromReader = link === "coins" && params.get("reader") === e.id;
    const fromLesson = link === "coins" && params.get("fromLesson") === "1";
    const suffix = fromReader ? "&amp;reader=" + encodeURIComponent(e.id) : fromLesson ? "&amp;resume=1" : "";
    const toCode = "../index.html#problem=" + encodeURIComponent(e.id) +
      (fromLesson ? "&amp;path=knapsack-state&amp;tab=solution&amp;from=coins" : "");
    const related = paths.filter(path => path.steps.some(step => step.id === e.id));
    const ordered = [e, ...group.filter(x => x !== e)];
    reader.innerHTML = `<p class="kicker"><a href="${url("section", e.section.title)}">← ${esc(name(e.section))}</a>
      <i></i>${e.kind === "problem" ? esc(e.id) : status(e)}</p>
      <h1>${esc(e.title)}</h1>
      ${link ? `<a class="jump" href="#${link}${suffix}">${fromLesson ? "← 返回实验" : "读交互讲解 · " + (link === "merge" ? "归并排序与稳定性" : "背包与状态定义") + " →"}</a>` : ""}
      ${fromReader ? `<a class="jump" href="${esc(readerUrl(e.id))}">返回题库阅读位置 →</a>` : ""}
      ${ordered.map(item => `<h2>我的笔记 · ${esc(name(item.section))}</h2>
        ${prose(item.note)}<p class="foot">${out(blob("2026/README.md", item.line), "原文 · 第 " + item.line + " 行")}</p>`).join("")}
      ${sources.length ? `<h2>我的实现</h2><p class="sources">
        <a href="${toCode}">在题解库中阅读 →</a>
        ${sources.map(s => out(blob(s.path), (s.kind === "current" ? "当前" : "历史") + " · " + s.path.split("/").slice(-2).join("/"))).join("")}</p>`
        : e.kind === "concept" ? "" : `<p class="foot">${e.kind === "unresolved" ? "题号还需核对，暂不关联代码。" : "题库中暂未找到对应的代码记录。"}</p>`}
      ${related.map(p => comparison(p, e.id)).join("")}
      <nav class="around" aria-label="按原文顺序">${[[-1, "← 上一条"], [1, "下一条 →"]].map(([delta, label]) => {
        const item = nearby[e.index + delta];
        return item ? `<a href="${noteLink(item)}"><small>${label}</small>${esc(item.title)}</a>` : "<span></span>";
      }).join("")}</nav>`;
  }
  // 只在离开实验时暂存。后退使用该历史条目，跨页的「返回实验」使用本标签页快照。
  const lessonKey = "raja-leetcode-coins-v1";
  let origin, lastVisit;
  function remember() {
    if ($("coins").hidden) return;
    lastVisit = { origin, y: window.scrollY, lesson: window.CoinsLesson?.read(), exercise: window.Transfer?.read() };
    try { history.replaceState({ coins: lastVisit }, ""); } catch (_) { /* 文件模式可能禁用历史 API。 */ }
    try { sessionStorage.setItem(lessonKey, JSON.stringify(lastVisit)); } catch (_) { /* 仍可页内返回。 */ }
  }
  function previousVisit(params) {
    if (history.state?.coins) return history.state.coins;
    if (params.get("resume") !== "1") return null;
    if (lastVisit) return lastVisit;
    try { return JSON.parse(sessionStorage.getItem(lessonKey)); } catch (_) { return null; }
  }
  document.addEventListener("click", event => {
    if (event.target.closest("a[href]")) remember();
  });
  window.addEventListener("pagehide", remember);
  function navigate(initial = false) {
    const hash = location.hash.slice(1) || "merge";
    if (hash === "content") return;
    const params = new URLSearchParams(hash);
    const coins = params.has("coins");
    const article = coins || hash === "merge";
    $("merge").hidden = hash !== "merge";
    $("coins").hidden = !coins;
    reader.hidden = article;
    const group = byId.get(params.get("note"));
    const section = data?.sections.find(s => s.title === (params.get("section") || params.get("from")));
    const visit = coins && previousVisit(params);
    if (coins) {
      if (visit) {
        window.CoinsLesson?.restore(visit.lesson);
        window.Transfer?.restore(visit.exercise);
      }
      origin = visit?.origin || params.get("reader");
      const back = $("return-reader");
      back.hidden = !inPack(origin);
      if (!back.hidden) {
        back.href = readerUrl(origin);
        back.textContent = "← 返回第 " + origin + " 题的阅读位置";
      }
    } else if (!article) {
      if (!data) reader.innerHTML = missing;
      else if (group) note(group, params.get("from"), Number(params.get("line")), params);
      else if (section) chapter(section);
      else catalog(params);
    }
    const active = coins ? "#coins" : article ? "#merge" : section ? url("section", section.title) : "#catalog";
    document.querySelectorAll("header nav a, aside a").forEach(a => {
      if (a.getAttribute("href") === active) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    document.title = (document.querySelector("main > :not([hidden]) h1")?.textContent || "练习目录") + " · 2026 算法手册";
    if (!initial) {
      window.scrollTo(0, 0);
      $("content").focus({ preventScroll: true });
    }
    if (Number.isFinite(visit?.y)) requestAnimationFrame(() => {
      if (!$("coins").hidden) window.scrollTo(0, visit.y);
    });
  }
  window.addEventListener("hashchange", () => navigate());
  navigate(true);
})();
