/* 挂载演示后再注入源码。前进和回退只读取模型产生的快照。 */
window.mountLessons = function mountLessons() {
  "use strict";
  const $ = id => document.getElementById(id);
  if (!window.Lab) return;
  const { merge, coins, enumerate } = window.Lab;
  for (const button of document.querySelectorAll("[data-go]")) {
    button.onclick = () => {
      const heading = $(button.dataset.go);
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView();
    };
  }

  function player(id, title, body, source) {
    const box = $(id);
    box.innerHTML = `<div class="figure-title"><strong>${title}</strong><small></small></div>
      ${body}
      <div class="frame"></div>
      <div class="controls">
        <button type="button" data-to="start">重来</button>
        <button type="button" data-to="prev">← 上一步</button>
        <button type="button" data-to="next" class="action">下一步 →</button>
        <button type="button" data-to="end">看结果</button>
      </div>
      <p class="caption" aria-live="polite" aria-atomic="true"></p>
      ${source ? `<details class="code" data-source="${source}"><summary>对照我的 Go 实现 · ${source}</summary><div>正在读取代码…</div></details>` : ""}`;
    // 表格和控制栏保持在上方，说明、执行语句与枚举结果可以向下自然换行。
    const description = box.querySelector(".caption");
    const frame = box.querySelector(".frame");
    const button = name => box.querySelector(`[data-to="${name}"]`);
    let at, end, draw;
    function display(index) {
      at = Math.max(0, Math.min(index, end));
      box.dataset.step = String(at);
      box.querySelector("small").textContent = `第 ${at} / ${end} 步`;
      const { graphic, caption, line } = draw(at);
      frame.innerHTML = graphic;
      description.innerHTML = caption;
      button("start").disabled = button("prev").disabled = !at;
      button("next").disabled = button("end").disabled = at === end;
      if (source) {
        const block = box.querySelector(".code");
        block.dataset.active = line;
        block.querySelectorAll("[data-row]").forEach(el => el.classList.toggle("lit", el.dataset.row === line));
      }
    }
    box.querySelector(".controls").addEventListener("click", event => {
      const to = event.target.dataset.to;
      if (!to) return;
      const focused = document.activeElement === event.target;
      display({ start: 0, prev: at - 1, next: at + 1, end }[to]);
      if (focused && event.target.disabled) button(at ? "prev" : "next").focus({ preventScroll: true });
    });
    return (steps, render, initial = 0) => {
      end = steps - 1;
      draw = render;
      display(initial);
    };
  }

  const named = x => `${x.value}<sub>${x.id}</sub>`;
  function tiles(items, size, active = -1, consumed = 0) {
    return `<div class="tiles">${Array.from({ length: size }, (_, i) => {
      const item = items[i];
      if (!item) return '<span class="blank"></span>';
      return `<span class="side${item.side}${i < consumed ? " used" : ""}${i === active ? " active" : ""}">${named(item)}</span>`;
    }).join("")}</div>`;
  }
  const result = (text, step, size, selected = step.output.length - 1) =>
    `<div class="result"><small>${text}</small>${tiles(step.output, size, selected)}</div>`;
  const base = [[1, 3, 5], [2, 3, 4]];
  const original = merge(...base);
  const startMerge = player("merge-demo", "合并两个有序段", "", "148");
  startMerge(original.steps.length, i => {
    const { rows, steps } = original;
    const s = steps[i], side = s.side ? "右" : "左";
    const inputs = rows.map((row, j) => `<div><small>${j ? "右" : "左"}段</small>
      ${tiles(row, row.length, s.pos[j], s.pos[j])}</div>`).join("");
    let caption = "字母标记身份。比较两边的段首 1 和 2，先把较小的 1 接到结果里。";
    let line = "dummy :=";
    if (s.kind === "take") {
      caption = s.tie
        ? `${named(s.a)} 和 ${named(s.b)} 相等。左边的 ${s.a.id} 原本在前，所以先接它。`
        : `比较 ${named(s.a)} 和 ${named(s.b)}，取较小的${side}节点 ${named(s.output.at(-1))}。${s.pos[s.side] === rows[s.side].length ? side + "段已空。" : "只移动" + side + "边的指针。"}`;
      line = s.side ? "right = right.Next" : "left = left.Next";
    } else if (s.kind === "tail") {
      caption = `一次接上${side}段剩余的 ${s.count} 个节点。两个 3 的次序依然是 B、E。`;
      line = "tail current.Next = " + (s.side ? "right" : "left");
    }
    return {
      graphic: `<div class="inputs">${inputs}</div><div class="join">↓</div>` + result("已接入", s, 6),
      caption, line
    };
  });

  const changed = player("merge-change", "相同输入，两种规则", `
    <label class="picker">输入
      <select id="merge-input">
        <option>原例 · 两边各有一个 3</option>
        <option>最小反例 · 两个 3</option>
        <option>对照 · 没有相等的值</option>
      </select>
    </label>`);
  function compareMerges() {
    const pair = [base, [[3], [3]], [[1, 3], [2, 4]]][$("merge-input").selectedIndex];
    const a = merge(...pair), b = merge(...pair, true);
    const size = pair.flat().length, tie = a.steps.findIndex(s => s.tie);
    changed(Math.max(a.steps.length, b.steps.length), i => {
      const left = a.steps[i] || a.steps.at(-1), right = b.steps[i] || b.steps.at(-1);
      const diff = left.output.findIndex((x, j) => right.output[j]?.id !== x.id);
      const caption = diff >= 0
        ? `第 ${diff + 1} 个位置开始不同。原式先接 ${named(left.output[diff])}，改后先接 ${named(right.output[diff])}。两个值相等，顺序却反了。`
        : tie < 0 ? "两段没有相同的值，两种写法的选择始终一致。这个输入无法检验稳定性。"
        : i === tie - 1 ? "下一步遇到相同的值。这里是唯一改变的决策。" : "还没遇到相等的值，两条路径的输出相同。";
      return {
        graphic: `<div class="sample">左段 ${a.rows[0].map(named).join(" ")}　/　右段 ${a.rows[1].map(named).join(" ")}</div>` +
          result("原式　≤ 取左", left, size, diff) + result("改后　&lt; 取左", right, size, diff),
        caption
      };
    }, tie < 0 ? a.steps.length - 1 : tie - 1);
  }
  $("merge-input").addEventListener("change", compareMerges);
  compareMerges();

  const paths = (items, mode) => items.map(a =>
    `<code>${a.join(mode === "order" ? " → " : "+")}</code>`).join(" ");

  function countMeaning(s, mode, values) {
    if (mode === "order") {
      const used = values.slice(0, values.indexOf(s.w) + 1);
      const pending = values.slice(used.length).filter(w => w <= s.i);
      if (!pending.length) return `金额 ${s.i} 的所有可选结尾都已算完，共 ${s.dp[s.i]} 条序列。`;
      const counted = enumerate(values, s.i, mode).filter(path => used.includes(path.at(-1)));
      return `目前只统计了以 ${used.join("、")} 结尾的序列。还没检查以 ${pending.join("、")} 结尾的情况。` +
        (counted.length && counted.length <= 6 ? `<span class="ways">${paths(counted, mode)}</span>` : "");
    }
    if (mode === "once") {
      const reuse = s.source === s.w
        ? `若正向更新，先写入的 dp[${s.source}] 会包含这枚 ${s.w}，再拿它凑 ${s.i} 就会重复使用。` : "";
      const previous = s.read ? `这 ${s.read} 种组合都没用过这枚 ${s.w}。` : "上一轮凑不出这个金额，不能新增组合。";
      return `倒序时，金额 ${s.source} 还没在本轮更新。${previous}${reuse}`;
    }
    return (s.old ? `金额 ${s.i} 原有的 ${s.old} 种都不用 ${s.w}。` : `不用 ${s.w} 时，之前的面额凑不出 ${s.i}。`) +
      (s.source >= s.w ? `金额 ${s.source} 在本轮已处理，允许再用 ${s.w}。` : `金额 ${s.source} 小于 ${s.w}，无需更新。`) +
      `给这 ${s.read} 种组合各补一枚 ${s.w}，就是本轮新增的组合。`;
  }

  function coinFrame(s, mode, values) {
    const graphic = `<div class="table" style="--cells:${s.dp.length}"><small>金额 i</small>${s.dp.map((_, i) => `<small>${i}</small>`).join("")}
      <small>dp[i]</small>${s.dp.map((x, i) =>
        `<span class="${i === s.source ? "read" : i === s.i && s.kind === "write" ? "write" : ""}">${x}</span>`).join("")}</div>`;
    let caption = mode === "min" ? "金额 0 需要零枚。其余格的 0 暂时表示凑不出。"
      : "金额 0 有一种空方案，其余金额还没有方案。";
    let line = "dp[0] =";
    if (s.kind === "skip") {
      const tooLarge = s.w > s.i;
      caption = tooLarge ? `金额 ${s.i} 小于面额 ${s.w}，跳过，表格不变。`
        : `用 ${s.w} 凑 ${s.i}，还差 ${s.source}。dp[${s.source}] 为 0，` +
          (mode === "min" ? "正金额不可达，不能把它当成零枚再加 1。" : "没有组合可接上这枚硬币，跳过。");
      line = mode === "min" ? (tooLarge ? "continue-size" : "continue-empty") : "continue";
    } else if (s.kind === "write") {
      if (mode === "min") {
        const candidate = s.read + 1;
        const prefix = s.source === 0 ? "dp[0] 为 0，空方案可用" : `凑出 ${s.source} 最少需要 ${s.read} 枚`;
        caption = `凑 ${s.i}，最后投 ${s.w}。${prefix}，接上这一枚共 ${candidate} 枚。` +
          (s.old ? `和已有的 ${s.old} 枚取较小值，留下 <strong>${s.dp[s.i]}</strong> 枚。` : "这是第一种可行选择，直接写入。");
        line = s.old ? "dp[i] = min(dp[i], dp[i-coin]+1)" : "dp[i] = dp[i-coin] + 1";
      } else {
        const action = mode === "order" ? `凑出 ${s.source} 有 ${s.read} 条序列，末尾各接一枚 ${s.w}` : `处理面额 ${s.w}，凑 ${s.i}`;
        caption = `${action}。<strong>dp[${s.i}] = ${s.old} + ${s.read} = ${s.dp[s.i]}</strong>。` +
          `<span class="meaning">${countMeaning(s, mode, values)}</span>`;
        line = "dp[i] +=";
      }
    }
    return { graphic, caption, line };
  }

  function showExecution(box, mode, code) {
    const direction = {
      combo: "先选面额 · 金额递增",
      order: "金额递增 · 枚举最后一枚",
      min: "金额递增 · 枚举最后一枚",
      once: "先选面额 · 金额递减（示意）"
    };
    const execution = document.createElement("div");
    execution.className = "execution";
    execution.innerHTML = `<small>${direction[mode]}</small><code></code>`;
    box.querySelector(".controls").after(execution);
    const statement = execution.querySelector("code");
    if (!code) {
      statement.textContent = "for i := target; i >= coin; i-- { … }";
      return;
    }
    // book.js 稍后注入原始 Go 代码，收起对照区时仍跟随同一行。
    const sync = () => {
      const active = code.querySelector("[data-row].lit");
      statement.textContent = active ? active.textContent.split("//")[0].trim() : "暂无对应源码";
    };
    new MutationObserver(sync).observe(code, { childList: true, subtree: true, attributeFilter: ["class"] });
    sync();
  }

  const presets = ["1,2", "2,3", "1,3,4", "1"];
  const targets = [1, 2, 3, 4, 5, 6];
  const experiments = [
    ["coins-demo", "组合 · 先固定面额", "combo", "518"],
    ["coins-change", "序列 · 先固定金额", "order", "377"],
    ["coins-min", "最少枚数 · 比较成本", "min", "322"],
    ["coins-once", "限用一次 · 倒序更新", "once"]
  ].map(([id, title, mode, source]) => {
    const inputs = `<div class="picker">
      <label>面额 <select data-values>${presets.map(v => `<option value="${v}">${v.replaceAll(",", "、")}</option>`).join("")}</select></label>
      <label>目标 <select data-target>${targets.map(n => `<option>${n}</option>`).join("")}</select></label>
      <span class="input-state"><small>讲解例 · 四表联动</small>
      <button type="button" class="reset-example" data-restore-example disabled>恢复讲解例</button></span></div>`;
    const start = player(id, title, inputs, source);
    const box = $(id);
    const values = box.querySelector("[data-values]"), target = box.querySelector("[data-target]");
    values.onchange = target.onchange = () => compareCoins({ values: values.value, target: Number(target.value) });
    const code = box.querySelector(".code");
    showExecution(box, mode, code);
    const reset = box.querySelector("[data-restore-example]");
    reset.onclick = () => {
      compareCoins();
      values.focus({ preventScroll: true });
    };
    return { box, mode, start, values, target, reset, label: box.querySelector(".picker small") };
  });

  function compareCoins(state = {}) {
    const preset = presets.includes(state.values) ? state.values : presets[0];
    const values = preset.split(",").map(Number);
    const target = targets.includes(state.target) ? state.target : 4;
    const example = preset === presets[0] && target === 4;
    const results = [];
    for (const demo of experiments) {
      const { mode, start } = demo;
      demo.values.value = preset;
      demo.target.value = target;
      demo.label.textContent = example ? "讲解例 · 四表联动" : "自选输入 · 四表联动";
      demo.reset.disabled = example;
      const { steps, result } = coins(values, target, mode);
      const all = enumerate(values, target, mode);
      const answer = mode === "min" ? result === -1 ? "凑不出，返回 −1" : result + " 枚" : result + " 种";
      results.push(result);
      start(steps.length, i => {
        const frame = coinFrame(steps[i], mode, values);
        if (i === steps.length - 1) {
          if (steps.length === 1) frame.caption = "所有面额都超过目标，金额循环没有执行。";
          const list = paths(all, mode) || "无";
          const name = mode === "min" ? "最短用量组合" : "独立枚举";
          frame.caption += `<span class="ways"><strong>结果 · ${answer}</strong>　${name}　${list}</span>`;
        }
        return frame;
      });
    }
    const [combo, order, min, once] = results;
    $("comparison").textContent = `用 ${values.join("、")} 凑 ${target}。不限次数时，组合有 ${combo} 种，记顺序有 ${order} 种，${min === -1 ? "凑不出，最少枚数返回 −1" : "最少用 " + min + " 枚"}。每种限用一次时，组合有 ${once} 种。`;
  }
  compareCoins();

  $("counter").innerHTML = ["combo", "plus"].map((mode, i) => {
    const s = coins([1], 1, mode).steps.at(-1);
    return `<div><small>${i ? "按注释试算" : "按代码执行"}</small>
      <code>dp[1] = ${s.old} + ${s.read}${i ? " + 1" : ""} = ${s.dp[1]}</code></div>`;
  }).join("");
};
