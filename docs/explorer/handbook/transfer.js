(() => {
  "use strict";
  const box = document.getElementById("transfer");
  if (!box || !window.Lab) return;

  const cases = [{ values: [2, 3], target: 10 }, { values: [2, 3, 5], target: 8 }];
  const questions = [
    ["仓库只记每种长度各用了几块。能留下几种记录？", "交换两块的位置，用量会变吗？"],
    ["设备按写入先后记下每块的长度。能留下几种记录？", "试着按最后写入的长度分组，同长度的块互换没有区别。"],
    ["每写一块都要调用一次接口。最少调用几次？", "比较每条记录里的块数，不用统计最短记录有几条。"],
    ["现在每种长度只剩一块。按仓库的记法，能留下几种记录？", "删掉所有重复使用同一长度的记录，可能一条也不剩。"]
  ];
  const list = paths => paths.map(path => `<code>${path.join("+")}</code>`).join("、") || "无";
  let current, inputs, notes, panels, status, checked, answers;

  function check() {
    checked = true;
    let count = 0;
    inputs.forEach((input, i) => {
      const valid = /^\d+$/.test(input.value);
      const correct = valid && Number(input.value) === answers[i];
      if (correct) count++;
      input.setAttribute("aria-invalid", String(!correct));
      let hint = questions[i][1];
      if (i === 0 && Number(input.value) === answers[1]) hint = "这个数包含了同一组块的不同写入顺序。仓库能区分它们吗？";
      if (i === 1 && Number(input.value) === answers[0]) hint = "这个数只算了用量。找一组长度不同的块，交换两块后再数。";
      if (i === 3 && Number(input.value) === answers[0]) hint = "这是允许重复取用时的数量。检查每条记录中有没有重复的长度。";
      document.getElementById(input.getAttribute("aria-describedby")).textContent =
        correct ? "正确" : !valid ? "请填非负整数。" : hint;
    });
    status.textContent = count === questions.length ? "四项都对了。试试换条件，看看哪些记录还能保留。" : `答对 ${count} / 4 项，可以修改后再次核对。`;
  }

  function restore(state) {
    current = state?.index === 1 ? 1 : 0;
    const { values, target } = cases[current];
    const [combo, order, min, once] = ["combo", "order", "min", "once"]
      .map(mode => window.Lab.enumerate(values, target, mode));
    answers = [combo.length, order.length, min[0].length, once.length];
    const mixed = combo.find(path => new Set(path).size > 1);
    const repeated = combo.find(path => new Set(path).size < path.length);

    box.innerHTML = `<h3>独立练习 · 写满一段缓冲区</h3>
      <p>有长度为 <strong>${values.join("、")}</strong> 的数据块，要恰好写满长度为 <strong>${target}</strong> 的缓冲区。块不能拆分，同长度的块没有编号。前三问每种块都能重复取用。</p>
      <form autocomplete="off" novalidate>
        ${questions.map(([question], i) => `<div class="transfer-row">
          <label>${i + 1}. ${question} <input type="number" min="0" inputmode="numeric" aria-describedby="transfer-msg-${i}"></label>
          <small id="transfer-msg-${i}"></small></div>`).join("")}
        <label>推导草稿（选填）<textarea rows="3" maxlength="2000" placeholder="可以列出记录，或写下每一格表示什么。"></textarea></label>
        <div class="controls">
          <button type="button" data-retry>重试</button>
          <button class="action" type="submit">核对答案</button>
          <button type="button" data-switch>换条件</button>
        </div>
        <p role="status"></p>
      </form>
      <details><summary>提示一 · 从一条记录开始</summary>
        <p>先找一种写满的方法。把其中两块不同长度的块交换位置，仓库和设备各能看出区别吗？</p></details>
      <details><summary>提示二 · 如何避免遗漏</summary>
        <p>按长度从小到大列出每种用量，再为每种用量列出不同的写入顺序。第三问比较每行的块数，第四问回到用量表，划掉出现同一长度多次的行。</p></details>
      <details><summary>查看枚举结果与反例</summary>
        <p>逐块尝试所有能放下的长度，剩余空间恰好为 0 才记一条。以下结果直接枚举得到。</p>
        <ol>
          <li>仓库有 <strong>${answers[0]}</strong> 种记录。只按非递减顺序列出，每组用量恰好出现一次。<br>${list(combo)}</li>
          <li>设备有 <strong>${answers[1]}</strong> 种记录。每次都可以从所有长度中选下一块。<br>${list(order)}</li>
          <li>最少调用 <strong>${answers[2]}</strong> 次。取块数最少的一行，例如 ${list(min.slice(0, 1))}。</li>
          <li>每种仅一块时有 <strong>${answers[3]}</strong> 种记录。按长度递增列举，既能去重，也能排除重复取用。${once.length ? "剩下 " + list(once) + "。" : "没有符合条件的记录。"}</li>
        </ol>
        <p>例如 ${list([mixed, mixed.slice().reverse()])} 在设备上分两条，仓库只记一条。若第四问沿用第一问的规则，就会误收 ${list([repeated])}，其中长度 ${repeated[0]} 用了多次。</p>
      </details>`;

    inputs = Array.from(box.querySelectorAll("input"));
    notes = box.querySelector("textarea");
    panels = Array.from(box.querySelectorAll("details"));
    status = box.querySelector('[role="status"]');
    checked = false;
    inputs.forEach((input, i) => {
      const value = Array.isArray(state?.values) && state.values[i];
      if (typeof value === "string") input.value = value.slice(0, 32);
    });
    if (typeof state?.notes === "string") notes.value = state.notes.slice(0, notes.maxLength);
    panels.forEach((panel, i) => panel.open = Array.isArray(state?.open) && state.open[i] === true);
    if (state?.checked === true) check();
  }

  function read() {
    return { index: current, values: inputs.map(input => input.value), notes: notes.value,
      open: panels.map(panel => panel.open), checked };
  }

  box.addEventListener("submit", event => {
    event.preventDefault();
    check();
  });
  box.addEventListener("input", event => {
    if (!checked || event.target === notes) return;
    checked = false;
    status.textContent = "";
    inputs.forEach(input => input.removeAttribute("aria-invalid"));
    box.querySelectorAll("small").forEach(message => message.textContent = "");
  });
  box.addEventListener("click", event => {
    const swap = event.target.hasAttribute("data-switch");
    if (!swap && !event.target.hasAttribute("data-retry")) return;
    restore({ index: swap ? 1 - current : current });
    inputs[0].focus();
  });
  window.Transfer = { read, restore };
  restore();
})();
