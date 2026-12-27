/* 交互图先于目录数据运行。图和两个变式都只向前读取模型产生的快照。 */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  if (!window.Lab) return;
  const { merge, coins, enumerate } = window.Lab;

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
      ${source ? `<details class="code" data-source="${source}"><summary>对照我的 Go 实现 · ${source}</summary><div>正在读取代码…</div></details>` : ""}`;
    const frame = box.querySelector(".frame");
    const button = name => box.querySelector(`[data-to="${name}"]`);
    let at, end, draw;
    function display(index) {
      at = Math.max(0, Math.min(index, end));
      box.querySelector("small").textContent = `第 ${at} / ${end} 步`;
      const { graphic, caption, line } = draw(at);
      frame.innerHTML = graphic + `<p class="caption">${caption}</p>`;
      button("start").disabled = button("prev").disabled = !at;
      button("next").disabled = button("end").disabled = at === end;
      if (source) {
        const block = box.querySelector(".code");
        block.dataset.active = line;
        block.querySelectorAll("[data-row]").forEach(el => el.classList.toggle("lit", el.dataset.row === line));
      }
    }
    frame.setAttribute("aria-live", "polite");
    box.querySelector(".controls").addEventListener("click", event => {
      const to = event.target.dataset.to;
      if (to) display({ start: 0, prev: at - 1, next: at + 1, end }[to]);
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
        graphic: `<div class="sample">左段　${a.rows[0].map(named).join("　")}　 /　右段　${a.rows[1].map(named).join("　")}</div>` +
          result("原式　≤ 取左", left, size, diff) + result("改后　&lt; 取左", right, size, diff),
        caption
      };
    }, tie < 0 ? a.steps.length - 1 : tie - 1);
  }
  $("merge-input").addEventListener("change", compareMerges);
  compareMerges();

  function coinFrame(s, ordered) {
    const graphic = `<div class="table" style="--cells:${s.dp.length}"><small>金额 i</small>${s.dp.map((_, i) => `<small>${i}</small>`).join("")}
      <small>dp[i]</small>${s.dp.map((x, i) =>
        `<span class="${i === s.source ? "read" : i === s.i ? "write" : ""}">${x}</span>`).join("")}</div>`;
    let caption = "初始化。金额 0 有一种空方案，其余金额还没有方案。";
    let line = "dp[0] =";
    if (s.kind === "skip") {
      caption = `金额 ${s.i} 小于面额 ${s.w}，这种结尾不可行，跳过。`;
      line = "continue";
    } else if (s.kind === "write") {
      const action = ordered ? `固定金额 ${s.i}，最后投入 ${s.w}` : `处理面额 ${s.w}，凑出 ${s.i}`;
      caption = `${action}。从金额 ${s.source} 读到 ${s.read} 种，和原有的 ${s.old} 种相加，得到 <strong>${s.dp[s.i]}</strong> 种。`;
      line = "dp[i] +=";
    }
    return { graphic, caption, line };
  }
  const startCoins = player("coins-demo", "组合 · 先固定面额", "<small>面额 1、2　/　目标 3　/　绿色为读取，橙色为写入</small>", "518");
  const combo = coins([1, 2], 3, "combo");
  startCoins(combo.steps.length, i => coinFrame(combo.steps[i], false));

  const changeCoins = player("coins-change", "排列 · 先固定金额", `
    <label class="picker">面额 1、2　目标
      <select id="target">${[1, 2, 3, 4, 5].map(n => `<option${n === 3 ? " selected" : ""}>${n}</option>`).join("")}</select>
    </label>`, "377");
  function compareCoins() {
    const target = Number($("target").value);
    const order = coins([1, 2], target, "order");
    const lists = ["combo", "order"].map((mode, index) => {
      const all = enumerate([1, 2], target, mode);
      return `<div><small>${index ? "记顺序" : "只看用量"} · ${all.length} 种</small>
        <div>${all.map(a => `<code>${a.join("+")}</code>`).join(" ")}</div></div>`;
    });
    changeCoins(order.steps.length, i => {
      const frame = coinFrame(order.steps[i], true);
      frame.graphic = `<div class="ways">${lists.join("")}</div>` + frame.graphic;
      if (i === order.steps.length - 1)
        frame.caption += target < 3 ? " 这次两种计数相同，试试把目标改成 3。" : " 最后一格与上方独立列举的序列数一致。";
      return frame;
    });
  }
  $("target").addEventListener("change", compareCoins);
  compareCoins();

  $("counter").innerHTML = ["combo", "plus"].map((mode, i) => {
    const s = coins([1], 1, mode).steps.at(-1);
    return `<div><small>${i ? "按注释试算" : "按代码执行"}</small>
      <code>dp[1] = ${s.old} + ${s.read}${i ? " + 1" : ""} = ${s.dp[1]}</code></div>`;
  }).join("");
})();
