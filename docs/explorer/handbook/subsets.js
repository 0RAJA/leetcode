// The trace is a replay model. Displayed Go lines are resolved from the same files as the reader.
window.mountSubsets = function mountSubsets(root, context) {
  "use strict";
  const { app, byId, source, steps, noteLink, esc, index } = context;
  const model = window.SubsetsModel;
  const record = id => source(steps.find(([key]) => key === id));
  const notes = byId.get("78");
  function excerpt(entry, text) {
    if (!entry || !text) return "";
    return `<blockquote><p>${esc(text)}</p><a href="${noteLink(entry)}">我的笔记 · ${esc(entry.section.title)} · 第 ${entry.line} 行 ↗</a></blockquote>`;
  }
  const revisit = notes.find(e => e.note.includes("idx"));
  const rule = revisit?.note.split("\n").find(line => line.includes("idx"))?.replaceAll("**", "");
  const permute = window.StudyModel.studyFor("46", index);
  root.innerHTML = `
    <nav class="lesson-nav" aria-label="子集学习顺序">
      <button data-stage="78">按下标选</button><button data-stage="90">允许重复值</button>
      <button data-stage="practice">独立迁移 ↓</button>
    </nav>
    ${record("78")}
    <h2>为什么退回来，已经写下的答案还在？</h2>
    ${excerpt(notes[0], notes[0].note)}
    <p>把 <code>path</code> 当成随手改的草稿。进入递归时，用 <code>append</code> 把它复制到新切片里。回到上一层只缩短草稿，已经保存的副本不会被下一次选择覆盖。连空路径也存一次，所以不会漏掉空集。</p>
    <p>为什么这样不会漏？任取一个子集，把下标从小到大写下来。每一个下标都在上一层选中位置的右边，循环一定能走出这条路径。反过来，同一组下标只有一种递增顺序，所以也不会重复。</p>
    <p>互异的 n 个数各有选与不选两种可能，答案共有 2ⁿ 个。复制所有答案共需 Θ(n·2ⁿ) 的时间与输出空间。临时路径和递归栈另占 O(n) 空间。</p>
    ${record("90")}
    <h2>把去重规则翻译成另一种写法</h2>
    <p>固定同一个前缀，选第一个 2 能接上的后缀，至少包含选第二个 2 能接上的所有后缀。因此循环版只保留这一层最靠左的 2。进入下一层后，第二个 2 又成了这层的第一个候选。</p>
    <p>换成「选或不选」，相同的值只能从左往右取连续的前几份。跳过甲后禁止选乙，选了甲后仍可选乙。两份代码的保存时机不同，结果顺序可能不同。去掉身份后得到的子集相同。</p>
    <section class="practice" data-transfer><h2>自己推一遍 · 哪些选择算同一种方案？</h2></section>
    <details class="guide"><summary>回到我的 77 和 46，看实现差在哪</summary>
      <p>组合按下标递增，长度到 k 才记录。第 77 题从数字 1 开始枚举，还能提前剪掉凑不齐 k 个的位置。全排列在每一层都从头考察，只排除路径已用的数。第 46 题用值作标记，依赖输入互异。</p>
      <p>把任务数从两个增到全部，就得到第 46 题的停止条件。若所有长度都要记录，取回第 78 题的入口保存。</p>
      <div class="sources"><a href="#study=subset-start&focus=77">77 · 组合 →</a>
        ${permute ? `<a href="#study=${permute.key}&focus=46">46 · 全排列 →</a>` : ""}</div>
    </details>`;

  function stage(id) {
    return id === "practice" ? root.querySelector("[data-transfer]") : root.querySelector(`[data-entry="${id}"]`);
  }
  for (const button of root.querySelectorAll("[data-stage]")) button.onclick = () => {
    const section = stage(button.dataset.stage);
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
    section.scrollIntoView();
  };

  const guides = {
    "78": `<p><code>idx</code> 是这一层从哪里开始找，<code>i</code> 是这次实际拿了谁。从 ∅ 顺着蓝线读，沿途的数拼成当前路径。先走到 [1, 2]，再退到空集，看看直接拿 2 时两个下标怎样分开。</p>`,
    "90": `<p>先排序，再给同值的位置标甲、乙。橙色的「跳过」表示这条分支不会写入答案。<strong>同一层</strong>选过 2甲，就跳过以 2乙 开头的重复分支。<strong>下一层</strong>已经拿了 2甲，仍可以接上 2乙。</p>`
  };
  const after = {
    "78": `<h2>只改一行，什么时候第一次出错？</h2>
      ${excerpt(revisit, rule)}
      <p>用开头的 [1, 2] 看。根上先拿 1 时，<code>idx</code> 和 <code>i</code> 都是 0，两种写法都从 1 继续。退到根直接拿 2 时，<code>idx</code> 仍是 0，<code>i</code> 已是 1。正确起点 2 已越过数组，错误起点 1 却会让同一个 2 再进来。</p>
      <button data-replay="wrong">重放这处分歧 ↑</button>`,
    "90": `<p>甲乙只用于追踪排序后的位置，写入结果时只看数值。可以切换上面两份历史实现，对照它们各自在什么时候保存。</p>`
  };
  for (const id of ["78", "90"]) {
    const section = stage(id);
    section.querySelector(".sources").insertAdjacentHTML("beforebegin",
      guides[id] + `<div class="demo subset-demo" data-lab="${id}"></div>` + after[id]);
    mountPlayer(section, id);
  }

  function describe(mode, frame, values, names) {
    const { kind, path, i, idx, next, results } = frame;
    const binary = mode === "binary", dedup = mode === "dedup";
    const name = names[i], n = values.length;
    const val = list => "[" + list.map(k => values[k]).join(", ") + "]";
    if (kind === "start") return "从位置 0 开始。每个位置向左先不选，回来再向右试选。只有决定完全部位置才保存。";
    if (kind === "done") {
      const bad = results.filter(p => p.some((k, j) => j && p[j - 1] >= k));
      if (bad.length) return `写入 ${results.length} 次，${bad.length} 条路径下标没有严格递增。第一条是 ${val(bad[0])}，下标为 [${bad[0]}]。`;
      if (mode === "wrong") return "只有一个位置，idx 和 i 还没有机会分开。换两个互异的数再试。";
      return `遍历结束，共 ${results.length} 个子集。${binary || dedup ? "换一种写法，比较保存顺序与最终集合。" : "每条路径的下标严格递增。试试把 i + 1 改成 idx + 1。"}`;
    }
    if (kind === "pass") return `暂不选 ${name}，路径不变。${next === n ? "所有位置都已决定，接下来保存" : "继续决定下一个位置，回来后才判断能否选它"}。`;
    if (kind === "skip") return binary
      ? `上一位 ${names[i - 1]} 没选。此时再单独选 ${name} 会得到重复方案，这个分支到此为止。`
      : `i = ${i} 大于 idx = ${idx}，${names[i-1]} 已在本层试过。跳过 ${name}，不会漏掉新子集。`;
    if (kind === "undo") return dedup
      ? `从 ${name} 的分支返回。子调用使用独立的 next，父层的 path 仍是 ${val(path)}。`
      : `撤下 ${name}，回到 ${val(path)}。已保存的 ${results.length} 份副本不受这次回退影响。`;
    if (kind === "record") {
      if (binary) return `全部位置都决定完了，复制 ${val(path)}。内部节点还有未决定的位置，不能提前保存。`;
      if (!path.length) return dedup ? "循环开始前先单独保存空集。接下来每选一个位置，先保存新路径再递归。" : "刚进入 dfs(0)，还没拿任何数。先复制这条空路径，空集也是一个答案。";
      if (dedup) return `在父层保存新切片 ${val(path)}，再让下一层从下标 ${next} 开始。`;
      return `进入 dfs(${idx})，复制 ${val(path)}。${idx === n ? "右边没有候选了，下一步返回。" : "下一次从下标 " + idx + " 开始尝试。"}`;
    }
    if (binary) return `不选的分支已走完。${i && values[i-1] === values[i] ? "上一位也选了，" : ""}现在选 ${name}，再决定后面的位置。`;
    if (dedup && i === idx && i && values[i] === values[i - 1]) return `这是新一层的第一个候选，i = idx = ${i}。前面的 ${names[i-1]} 在上一层选过，所以本层仍能拿 ${name}。`;
    if (mode === "wrong" && path.slice(0, -1).includes(i)) return `下标 ${i} 又被使用了一次。看路径中的两个 ${name}，它们来自同一格。下一步就会把这条错误路径写进答案。`;
    if (mode === "wrong" && i !== idx) return `选了下标 ${i}，却从 idx + 1 = ${next} 继续。应从 i + 1 = ${i + 1} 开始。位置 ${i} 还在候选里。`;
    return `这一层从 ${idx} 开始，实际选了下标 ${i} 的 ${name}。${i !== idx ? "两者分开了。" : ""}${dedup ? "先用它创建新切片。" : "下一层从 i + 1 = " + next + " 开始。"}`;
  }

  const lines = {
    subset: { record: "res = append(res, append(", choose: "dfs(i + 1)", undo: "path = path[:", done: "return" },
    dedup: { choose: "next := append(", record: "res = append(res, next)", skip: "continue", undo: "dfs(next, i+1)", done: "return" },
    binary: { start: "dfs(false, 0)", pass: "dfs(false, index+1)", choose: "dfs(true, index+1)", skip: "if !isChoose",
      record: "ret = append(", undo: "result = result[:", done: "return" }
  };
  function mountPlayer(section, id) {
    const initial = id === "78", base = initial ? "subset" : "dedup", other = initial ? "wrong" : "binary";
    const sample = initial ? [1, 2] : [1, 2, 2];
    const box = section.querySelector(".subset-demo");
    const find = selector => box.querySelector(selector);
    const problem = app.problem(id);
    const read = section.querySelector('[data-tab="solution"]');
    box.innerHTML = `
      <div class="subset-head">
        <div class="tabs" role="group" aria-label="第 ${id} 题实现">
          <button data-mode="${base}">${initial ? "原版 · i + 1" : "循环枚举"}</button>
          <button data-mode="${other}">${initial ? "改成 idx + 1" : "选或不选"}</button>
        </div>
        <small class="counter"></small>
      </div>
      <div class="frame">
        <div class="tree"></div>
        <div class="registers">
          <div class="array"></div>
          <div class="cursor"></div>
          <div class="remaining"></div>
          <div class="path"><small>当前路径</small><b></b></div>
          <div class="total"><small>已保存</small><b></b></div>
        </div>
      </div>
      <div class="controls">
        <button data-to="start">重来</button><button data-to="prev">← 上一步</button>
        <button data-to="next" class="action">下一步 →</button><button data-to="end">看结果</button>
      </div>
      <div class="caption" aria-live="polite" aria-atomic="true"></div>
      <div class="saved" aria-label="已保存的子集"></div>
      <div class="landmarks"></div>
      <details class="compare-runs"><summary></summary><div></div></details>
      <details class="code"><summary></summary><div></div></details>
      <form class="try-input">
        <label>输入 <input type="text" maxlength="15" value="${sample}" aria-label="第 ${id} 题输入数组" autocomplete="off"></label>
        <button type="submit">应用</button><button type="button" data-reset>恢复原例</button>
        <small>1 到 3 个一位非负整数，逗号分隔。${initial ? "数值互异。" : "两版代码都会先排序。"}</small>
        <div role="alert"></div>
      </form>`;

    let mode, trace, at, draw, names, codeRows = [], nums = sample;
    const modes = box.querySelectorAll("[data-mode]");
    const [start, prev, next, end] = box.querySelectorAll("[data-to]");
    const code = find(".code"), listing = find(".code div");
    const jump = find(".landmarks");
    const typed = find("input");
    const error = find('[role="alert"]');
    function sourceIndex() {
      if (!problem) return -1;
      if (initial) return problem.sources.findIndex(s => s.kind === "current" && s.path.endsWith("/p0078/solution.go"));
      const filename = mode === "binary" ? "/90子集 II.go" : "/[90]子集 II.go";
      return problem.sources.findIndex(s => s.path.endsWith(filename));
    }
    function markLine() {
      if (!codeRows.length || !code.open) return;
      const frame = trace.frames[at];
      const key = mode === "wrong" ? base : mode;
      const anchor = mode === "dedup" && !at ? "res = append(res, []int{})"
        : mode === "wrong" && frame.kind === "choose" ? "dfs(idx + 1)" : lines[key][frame.kind];
      const row = frame.kind === "done" ? codeRows.findLast(r => r.textContent.trim() === "return")
        : codeRows.find(r => r.textContent.trim().startsWith(anchor));
      for (const el of codeRows) el.classList.toggle("lit", row === el);
      listing.querySelector("small").textContent = !row ? "源码已变化，这一步暂不标行。"
        : mode === "wrong" ? "实验副本 · 仅将 dfs(i + 1) 换成 dfs(idx + 1)。原版可在「查看题解」中核对。" :
          mode === "dedup" && frame.kind === "undo" ? "子调用从这里返回，父层的 path 没有被修改。" : "";
      if (row) {
        const pre = row.parentElement;
        pre.scrollTop = row.offsetTop - (pre.clientHeight - row.offsetHeight) / 2;
      }
    }
    async function showCode() {
      if (!code.open) return;
      const version = mode;
      const pos = sourceIndex();
      listing.textContent = "正在读取离线题解…";
      try {
        if (pos < 0) throw Error();
        await window.ExplorerAssets.loadDetail(problem);
        if (mode !== version) return;
        const src = problem.sources[pos];
        const fn = src.code.match(/^func subsets(?:WithDup)?\(.*?^\}/ms);
        if (!fn) throw Error();
        const body = version === "wrong" ? fn[0].replace("dfs(i + 1)", "dfs(idx + 1)") : fn[0];
        if (version === "wrong" && body === fn[0]) throw Error();
        listing.innerHTML = `<small></small><pre>${body.split("\n").map(s => `<span>${esc(s)}</span>`).join("\n")}</pre><small>${esc(src.path)}</small>`;
        codeRows = [...listing.querySelectorAll("span")];
        markLine();
      } catch {
        if (mode === version) listing.textContent = "这一版源码暂时无法读取，可重新展开或点下方「查看题解」。";
      }
    }
    code.addEventListener("toggle", showCode);

    // Only explicit jumps reframe the diagram. Step controls stay under the pointer.
    function revealBranch() {
      if (find(".tree").getBoundingClientRect().top < 0 ||
          find(".caption").getBoundingClientRect().bottom > innerHeight) box.scrollIntoView();
    }

    function show(step) {
      const frames = trace.frames;
      at = Math.max(0, Math.min(step, frames.length - 1));
      const frame = frames[at], { idx, i, next: from, path, results, kind } = frame;
      box.dataset.step = at;
      box.dataset.mode = mode;
      draw(at);
      find(".counter").textContent = `${at + 1} / ${frames.length}`;
      const binary = mode === "binary";
      find(".cursor").textContent = kind === "done" ? "遍历结束" : binary
        ? `index = ${idx} · ${!idx ? "首个位置" : frame.isChoose ? "前一位已选" : "前一位未选"}`
        : `idx = ${idx}　i = ${i ?? "–"}${from === null ? "" : "　下层 " + from}`;
      const startAt = from ?? (i === null ? idx : i + 1);
      const rest = names.slice(startAt);
      find(".remaining").textContent = kind === "done" ? "已返回根节点"
        : binary ? (kind === "skip" || kind === "undo" ? "当前分支结束" : rest.length ? "待决定　" + rest.join("、") : "所有位置已决定")
        : (from === null ? "本层余下" : "下层范围") + "　" + (rest.length ? rest.join("、") : "空");
      find(".array").innerHTML = names.map((name, j) =>
        `<span class="${path.includes(j) ? "picked" : ""} ${i === j ? "here" : ""}"><small>下标 ${j}</small><b>${name}</b></span>`).join("");
      find(".path b").textContent = "[" + path.map(j => names[j]).join(", ") + "]";
      find(".total b").textContent = results.length + " 份";
      find(".caption").textContent = describe(mode, frame, trace.values, names);
      find("svg").setAttribute("aria-label", "递归树，当前路径 " + find(".path b").textContent);
      find(".saved").innerHTML = results.map((r, k) => {
        const bad = r.some((n, j) => j && n <= r[j - 1]);
        const current = k === results.length - 1 && kind === "record";
        return `<code class="${bad ? "invalid" : current ? "fresh" : ""}">${bad ? "× " : ""}[${r.map(j => trace.values[j])}]</code>`;
      }).join("");
      start.disabled = prev.disabled = !at;
      next.disabled = end.disabled = at === frames.length - 1;
      if (box.contains(document.activeElement) && document.activeElement.disabled) (at ? prev : next).focus({preventScroll:true});
      markLine();
    }

    function play(which, compare = false) {
      mode = which;
      trace = model.trace(nums, mode);
      const { values, frames } = trace;
      names = values.map((v, i) => String(v) + (values.indexOf(v) === values.lastIndexOf(v) ? "" : "甲乙丙"[i-values.indexOf(v)]));
      draw = window.mountSubsetTree(find(".tree"), trace, mode);
      for (const button of modes) button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
      if (read) read.dataset.sourceIndex = Math.max(0, sourceIndex());
      code.querySelector("summary").textContent = initial
        ? mode === "wrong" ? "实验副本 · 改过一行的 Go 代码" : "跟着看我的 Go 代码"
        : mode === "dedup" ? "历史 Go · 循环版" : "历史 Go · 选或不选版";
      // A closed disclosure keeps its old DOM. Never flash the previous version on reopen.
      codeRows = [];
      listing.replaceChildren();
      jump.replaceChildren();
      function landmark(text, pos) {
        if (pos < 0) return;
        const button = document.createElement("button");
        button.textContent = text;
        button.onclick = () => { show(pos); revealBranch(); };
        jump.append(button);
      }
      const split = frames.findIndex(f => f.kind === "choose" && f.idx !== f.i);
      if (initial) {
        landmark("看 idx 和 i 分开", split);
        if (mode === "wrong") landmark("看第一次重复", frames.findIndex(f => new Set(f.path).size !== f.path.length));
      } else {
        landmark("看两个相同值入选", frames.findIndex(f => f.kind === "choose" && f.path.length === 2 && values[f.path[0]] === values[f.path[1]]));
        landmark("看跳过的位置", frames.findLastIndex(f => f.kind === "skip"));
      }
      show(initial && compare && split >= 0 ? split : 0);
      const comparison = find(".compare-runs");
      comparison.querySelector("summary").textContent = initial ? "对照两种起点的结果" : "对照两版的保存顺序";
      comparison.querySelector("div").innerHTML = [base, other].map((variant, k) => {
        const run = variant === mode ? trace : model.trace(nums, variant);
        const output = run.frames.at(-1).results.map(path => "[" + path.map(i => values[i]) + "]");
        return `<p><strong>${modes[k].textContent}</strong> · ${output.length} 份</p><p>${output.join("　")}</p>`;
      }).join("");
      showCode();
    }
    start.onclick = () => show(0);
    end.onclick = () => show(trace.frames.length - 1);
    prev.onclick = () => show(at - 1);
    next.onclick = () => show(at + 1);
    for (const button of modes) button.onclick = () => {
      if (mode !== button.dataset.mode) {
        play(button.dataset.mode, true);
        revealBranch();
      }
    };
    const restore = () => {
      nums = sample;
      error.textContent = "";
      typed.value = nums.join(",");
      play(base);
    };
    find("[data-reset]").onclick = restore;
    find("form").onsubmit = event => {
      event.preventDefault();
      const input = typed.value.trim().split(/[,，]/).map(s => s.trim());
      if (input.length > 3 || !input.every(s => /^[0-9]$/.test(s))) {
        error.textContent = "请输入 1 到 3 个一位非负整数，用逗号分开。";
      } else if (initial && new Set(input).size < input.length) {
        error.textContent = "第 78 题的数要互异。可在第 90 题试重复值。";
      } else {
        error.textContent = "";
        nums = input.map(Number);
        play(mode);
        box.scrollIntoView();
      }
    };
    if (initial) section.querySelector("[data-replay]").onclick = () => {
      restore();
      play("wrong", true);
      box.scrollIntoView();
    };
    play(base);
  }

  const practice = stage("practice");
  const scenarios = [
    ["一起处理", "有 A、B、C 三个互不相同的任务。恰好挑两个一起处理，各用一次，写入批次的先后无关。", "给字母规定从小到大的顺序。先挑 C，后面还有能选的吗？"],
    ["依次执行", "仍然从 A、B、C 中挑两个，各用一次。只改一个约束，先执行谁会影响结果。", "把第一步固定成 C，想想剩下的任务里谁还没用过。"],
    ["兑换券", "四张券按面额排好，下标从 0 开始。A、B 各 2 元，C、D 各 5 元。恰好拿两张，不能重复用同一张。面额组合相同只算一次。每种组合用任意一对券的字母表示。", "从根选 C 时，idx 是 0，实际选中的 i 是 2。下一层能拿哪一张？回到根时 A 和 B 又是什么关系？"]
  ];
  practice.insertAdjacentHTML("beforeend", `<div class="tabs" role="group" aria-label="任务规则">
      ${scenarios.map(([name], j) => `<button data-task="${j}">${j+1} · ${name}</button>`).join("")}</div>
    ${scenarios.map(([, prompt, hint], j) => `
      <form data-case="${j}" hidden>
        <p>${prompt}</p>
        <label>列出所有方案 <small>每组两个字母，各组用空格隔开</small>
          <input name="plans" autocomplete="off" maxlength="120" spellcheck="false"></label>
        <div class="decisions">
          ${j === 2 ? `<label>按下标递增，先拿 C 后从哪里继续
            <select name="after"><option value="">请选择</option><option value="idx">下标 1 · B</option><option value="self">下标 2 · C</option><option value="next">下标 3 · D</option><option value="empty">没有候选</option></select></label>
          <label>根上试完 A，还要单独从 B 开始吗
            <select name="save"><option value="">请选择</option><option value="yes">要，位置不同</option><option value="no">不用，同层面额重复</option></select></label>` :
          `<label>按 A 到 C 的顺序枚举，先选 C 后还能选
            <select name="after"><option value="">请选择</option><option value="free">A 或 B</option><option value="empty">没有候选</option><option value="all">A、B 或 C</option></select></label>
          <label>什么时候写入一份结果
            <select name="save"><option value="">请选择</option><option value="each">每进入一层</option><option value="two">刚选满两个</option><option value="end">用完三个任务</option></select></label>`}
        </div>
        <textarea rows="2" maxlength="1000" aria-label="${scenarios[j][0]}的推导" placeholder="可选 · 为什么能排除其他分支？只在本页保留。"></textarea>
        <div class="controls"><button type="submit" class="action">核对推导</button><button type="reset">清空本题</button></div>
        <p role="status"></p>
        <details><summary>一点提示</summary>${hint}</details>
        <details><summary>展开完整推理</summary>
        ${j === 2 ? "AB、AC、CD 分别代表两张 2 元、一张 2 元配一张 5 元、两张 5 元。选中 C 后，下一层从 i + 1 = 3 的 D 开始。回到根层，A 和 B 的面额相同，从 B 能得到的组合在 A 的分支中都能找到。" : j ? "C 先执行后，A 和 B 都没用过。每层从全部未用任务中选择，到长度 2 就保存。AB、AC、BA、BC、CA、CB 是 6 条不同顺序。"
          : "按字母递增只向右选，C 之后没有候选。选够两个才保存，得到 AB、AC、BC 三批。逆序写同一批也可以，但同一批只能列一次。"}
        </details>
      </form>`).join("")}
      <small>只核对方案和两个决定。文字推导留给自己复读，不写入自评。</small>`);
  const tasks = practice.querySelectorAll("[data-task]");
  function selectTask(index) {
    tasks.forEach((b, i) => b.setAttribute("aria-pressed", String(i === index)));
    practice.querySelectorAll("form").forEach((form, i) => { form.hidden = i !== index; });
  }
  tasks.forEach((button, i) => { button.onclick = () => selectTask(i); });
  selectTask(0);
  practice.querySelectorAll("form").forEach((form, j) => {
    const status = form.querySelector('[role="status"]');
    form.oninput = () => { status.textContent = ""; };
    form.onreset = () => {
      status.textContent = "";
      for (const panel of form.querySelectorAll("details")) panel.open = false;
    };
    form.onsubmit = event => {
      event.preventDefault();
      const { plans, after, save } = form.elements;
      const tickets = j === 2;
      const result = model.checkPlans(plans.value, j === 1, tickets);
      const feedback = {
        empty: "先试着列出一组，再核对。",
        format: tickets ? "每组写出 A、B、C、D 中两个字母，用空格分组。" : "每组只用 A、B、C 中的两个字母，组与组之间留空格。",
        reuse: tickets ? `同一张券不能用两次。试试找另一张面额相同的券。` : `${result.plan} 用了两次同一个任务。顺序改变也不能放宽这个限制。`,
        duplicate: tickets ? `${result.first} 和 ${result.plan} 的面额组合相同。保留一种代表就足够了。` : `${result.plan} 对应的方案已经写过了。${j ? "完全相同的顺序只算一次。" : "把两个字母交换，批次并没有变。"}`,
        missing: tickets ? `已找到 ${result.count} 组。再分别检查两张面额相同和不同的情况。` : `已有 ${result.count} 组合法方案。${j ? "试着把每个字母分别放在第一位，再检查剩余选择。" : "逐个固定首字母，核对它右边的候选。"}`
      };
      let message = feedback[result.error];
      if (tickets) {
        if (!message && (!after.value || !save.value)) message = "组合齐了。再检查选择 C 和退回根层时的两个决定。";
        if (!message && after.value !== "next") message = {
          idx: "从 B 开始相当于 idx + 1。这一层实际拿的是 C，试着用它的下标推下一层起点。",
          self: "从 C 开始会重用同一张券。想想第 78 题错误版中的两个 2。",
          empty: "两张面额相同的券也能同时使用。这一层已经换了前缀。"
        }[after.value];
        if (!message && save.value !== "no") message = "退回根后，把 B 能搭配的券逐一试着配给 A。会漏掉哪种面额组合吗？";
        status.textContent = message || "三种组合和两个决定都吻合。选 C 后可以拿同面额的 D，根层试过 A 后却可以跳过同面额的 B。";
        return;
      }
      if (!message && (!after.value || !save.value)) message = "方案齐了。还要说明第一次选 C 后的候选，以及何时保存。";
      if (!message && after.value !== (j ? "free" : "empty")) {
        message = after.value === "all" ? "C 已经用过了，再选它会违反哪条约束？" :
          j ? "只向右找会漏掉以 C 开头的执行顺序。试试标记已用任务。" : "试着把 C 和 A 调换。为每一批保留一种递增写法即可。";
      }
      if (!message && save.value !== "two") message = save.value === "each"
        ? "进入根节点时路径为空。此刻就保存，会不会多出一批？" : "恰好要两个任务。等三个都用完，路径已经过长了。";
      status.textContent = message || `${result.count} 组都找到了，候选与记录时机也吻合。${j ? "这次变的是候选范围，保存长度仍然是 2。" : "接着试试「依次执行」，只改变顺序的意义。"}`;
    };
  });
};
