/* Only the directory and short studies need this bundle. Personal notes stay in the annual route. */
window.mountStudies = function mountStudies(context) {
  "use strict";
  const { app, studies, index, byId, noteLink, noteBody, status, readButton, esc } = context;
  const lessons = window.StudyModel.lessons.map(lesson => ({
    ...lesson, group: "交互实验", ids: lesson.steps.map(([id]) => id), href: "#" + lesson.key
  }));
  const groups = new Map();
  for (const unit of [...lessons, ...index]) {
    if (!groups.has(unit.group)) groups.set(unit.group, []);
    groups.get(unit.group).push(unit);
  }
  const order = ["交互实验", "数组与查找", "链表", "哈希与位运算", "字符串", "栈与队列", "二叉树", "回溯", "贪心", "图与搜索", "动态规划"];
  const rank = group => order.includes(group) ? order.indexOf(group) : order.length;
  const sections = [...groups].sort(([a], [b]) => rank(a) - rank(b));
  const ordered = sections.flatMap(([, items]) => items);
  const pages = new Map();
  const num = n => String(n).padStart(2, "0");
  const href = item => item.href || "#study=" + item.key;
  // Keep the subset chapter in the backtracking sequence, also find it via the lab filter.
  const subsetLab = item => item.key === "subset-start";
  const label = id => {
    const item = byId.get(id)?.[0];
    if (!item) return id;
    return item.kind === "problem" ? id + " · " + item.title : item.title;
  };
  const route = filters => "#topics" + (filters.size ? "&" + filters : "");
  // Prefer what the chapter actually explains over alternative methods listed in problem tags.
  function matchUnit(item, query) {
    if (!query) return { item, rank: 0 };
    const contains = text => text.toLowerCase().includes(query);
    const { ids } = item;
    if (byId.has(query)) return ids.includes(query) ? { item, rank: 0, focus: query } : null;
    const focus = ids.find(id => byId.get(id).some(e => e.title.toLowerCase() === query));
    if (focus) return { item, rank: 0, focus };
    const title = ids.find(id => contains(label(id)));
    if (title) return { item, rank: 1, sample: title };
    if (/^\d+$/.test(query)) return null;
    const chapter = ids.find(id => byId.get(id).some(e => contains(e.section.title)));
    if (chapter || contains(item.title) || contains(item.group) || (subsetLab(item) && contains("交互实验"))) {
      return { item, rank: 1, sample: chapter };
    }
    const text = window.HANDBOOK_STUDIES[item.key];
    const step = text?.steps.find(([, explanation]) => contains(explanation));
    if (step || (text && contains(text.lead))) return { item, rank: 2, sample: step?.[0] };
    const tag = ids.find(id => app.problem(id)?.topics.some(contains));
    return tag ? { item, rank: 3, group: "仅题库标签匹配", sample: tag } : null;
  }

  let back = "#topics";
  function directory(params) {
    const filter = params.get("group");
    studies.innerHTML = `<h1>专题研读</h1>
      <p class="lead">从一道熟悉的题出发，改一个条件，看看原来的推理还能走多远。</p>
      <div class="find"><input type="search" aria-label="搜索专题、题号或题名" placeholder="搜索专题、题号或题名">
        <select aria-label="研读分类"><option value="">全部分类</option>${sections.map(([group]) =>
          `<option>${esc(group)}</option>`).join("")}</select></div>
      <div class="unit-count" role="status"></div><div class="unit-list"></div>`;
    const search = studies.querySelector("input"), picker = studies.querySelector("select");
    search.value = params.get("q") || "";
    if (groups.has(filter)) picker.value = filter;
    function update() {
      const query = search.value.trim().toLowerCase(), filters = new URLSearchParams();
      if (query) filters.set("q", search.value);
      if (picker.value) filters.set("group", picker.value);
      back = route(filters);
      if (location.hash !== back) app.replaceCatalog(back);
      const matches = ordered.filter(item => !picker.value || item.group === picker.value ||
        (picker.value === "交互实验" && subsetLab(item)))
        .map(item => matchUnit(item, query)).filter(Boolean).sort((a, b) => a.rank - b.rank);
      const results = new Map();
      for (const { item, focus, sample, group = item.group } of matches) {
        if (!results.has(group)) results.set(group, []);
        const id = focus || sample;
        const caption = id ? label(id) : item.ids.slice(0, 2).map(key => byId.get(key)?.[0].title || key).join("、") +
          (item.ids.length > 2 ? " 等 " + item.ids.length + " 条" : "");
        const target = href(item) + (focus ? "&focus=" + encodeURIComponent(focus) : "");
        results.get(group).push(`<a href="${esc(target)}"><span>${esc(item.title)}${subsetLab(item) ? ' <b class="lab-tag">实验</b>' : ""}</span>
          <small>${esc(caption)}</small><i aria-hidden="true">→</i></a>`);
      }
      const count = matches.length;
      studies.querySelector(".unit-count").textContent = count
        ? `${count} 个专题 · 按思路阅读　/　按原文顺序可查年度笔记` : "没有匹配的专题，试试题号或更短的关键词。";
      studies.querySelector(".unit-list").innerHTML = [...results].map(([group, links]) =>
        `<section><h2>${esc(group)}</h2><div class="unit-links">${links.join("")}</div></section>`).join("");
    }
    search.oninput = picker.onchange = update;
    search.onkeydown = event => {
      if (event.key !== "Enter" || event.isComposing) return;
      const links = studies.querySelectorAll(".unit-links a");
      if (links.length === 1) links[0].click();
    };
    update();
  }

  function examplePlayer(node, example) {
    const [title, frames] = example;
    // All snapshots occupy one grid cell. Even the longest explanation reserves its space.
    node.innerHTML = `<div class="figure-title"><strong>${esc(title)}</strong><small></small></div>
      <div class="study-frames" aria-live="polite">${frames.map(([state, why]) =>
        `<div aria-hidden="true"><code>${esc(state)}</code><p>${esc(why)}</p></div>`).join("")}</div>
      <div class="controls"><button data-to="start">重来</button><button data-to="prev">← 上一步</button>
        <button data-to="next" class="action">下一步 →</button><button data-to="end">看结果</button></div>`;
    const panels = node.querySelectorAll(".study-frames > div");
    const [start, prev, next, end] = node.querySelectorAll("button");
    function show(at) {
      const focused = document.activeElement;
      panels.forEach((panel, i) => panel.setAttribute("aria-hidden", String(i !== at)));
      node.querySelector("small").textContent = `${at + 1} / ${frames.length}`;
      start.disabled = prev.disabled = at === 0;
      next.disabled = end.disabled = at === frames.length - 1;
      if (node.contains(focused) && focused.disabled) (at ? prev : next).focus({ preventScroll: true });
      prev.onclick = () => show(at - 1);
      next.onclick = () => show(at + 1);
    }
    start.onclick = () => show(0);
    end.onclick = () => show(frames.length - 1);
    show(0);
  }

  function source([id, explanation]) {
    const entries = byId.get(id), problem = app.problem(id);
    return `<section class="study-source" data-entry="${esc(id)}">
      <h3>${esc(label(id))}</h3><p>${esc(explanation)}</p>
      <div class="sources">${readButton(id, "题面与练习")}${readButton(id, "查看题解", "solution")}
        ${problem ? `<button class="save" data-star="${esc(id)}"></button>` : `<small>${esc(status(entries[0]))}</small>`}
      </div><details><summary>我的笔记${entries.length > 1 ? " · " + entries.length + " 次记录" : ""}</summary>
        ${entries.map(entry => `<a href="${noteLink(entry)}">${esc(entry.section.title)} · 第 ${entry.line} 行 →</a>${noteBody(entry)}`).join("")}
      </details></section>`;
  }

  function article(item) {
    const { lead, steps, example, change, practice } = window.HANDBOOK_STUDIES[item.key];
    const node = document.createElement("article"), pos = ordered.indexOf(item);
    const adjacent = (delta, text) => {
      const near = ordered[pos + delta];
      return near ? `<a href="${href(near)}"><small>${text}</small>${esc(near.title)}</a>` : "<span></span>";
    };
    const subsets = subsetLab(item);
    const appendix = `
      <div class="demo study-example"></div>
      <h2>改一个条件</h2><p>${esc(change[0])}</p>
      <details class="guide"><summary>看看哪里发生了变化</summary><p>${esc(change[1])}</p></details>
      <h2>对照我的记录</h2>${steps.filter(([id]) => !subsets || !["78", "90"].includes(id)).map(source).join("")}
      <h2>自己推一遍</h2><p>${esc(practice[0])}</p>
      <textarea rows="3" maxlength="2000" aria-label="独立推导草稿" placeholder="写下推理或反例，草稿仅在本页保留"></textarea>
      <details><summary>提示</summary><p>${esc(practice[1])}</p></details>
      <details><summary>核对推理</summary><p>${esc(practice[2])}</p></details>`;
    node.innerHTML = `<p class="kicker"><a href="#topics">← 全部专题</a><i></i>${esc(item.group)} · ${num(pos + 1)}</p>
      <h1>${esc(item.title)}</h1><p class="lead">${esc(lead)}</p>
      ${subsets ? `<div class="subsets"></div><details class="subset-more"><summary>继续变式 · 限定个数与目标和（77、216、39、40）</summary>${appendix}</details>` : appendix}
      <nav class="around" aria-label="相邻专题">${adjacent(-1, "← 上一篇")}${adjacent(1, "下一篇 →")}</nav>`;
    examplePlayer(node.querySelector(".study-example"), example);
    if (subsets) window.mountSubsets(node.querySelector(".subsets"), { ...context, source, steps });
    for (const details of node.querySelectorAll(".study-source details")) {
      details.ontoggle = () => { if (details.open) window.ExplorerAssets.highlight(details); };
    }
    return node;
  }
  return (params, unit) => {
    if (!unit) {
      directory(params);
      return null;
    }
    if (!pages.has(unit.key)) pages.set(unit.key, article(unit));
    const node = pages.get(unit.key);
    node.querySelector(".kicker a").href = back;
    studies.replaceChildren(node);
    const target = [...node.querySelectorAll("[data-entry]")].find(section => section.dataset.entry === params.get("focus"));
    const appendix = target?.closest(".subset-more");
    if (appendix) appendix.open = true;
    node.querySelector(".study-source .kicker")?.remove();
    if (target) target.insertAdjacentHTML("afterbegin",
      `<p class="kicker"><a href="${href(unit)}">↑ 从头读《${esc(unit.title)}》</a></p>`);
    return target;
  };
};
