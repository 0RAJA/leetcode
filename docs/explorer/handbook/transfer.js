window.mountTransfer = function mountTransfer() {
  "use strict";
  const box = document.getElementById("transfer");
  const stretch = document.getElementById("stretch");
  const Lab = window.Lab;
  if (!box || !Lab || box.querySelector("form")) return;

  const cases = [
    { values: [2, 3], target: 10 },
    { values: [2, 3, 5], target: 8 },
    { values: [1, 4, 6], target: 9 }
  ];
  const questions = [
    "仓库只记每种长度各用了几块。能留下几种记录？",
    "设备按写入先后记下每块的长度。能留下几种记录？",
    "每写一块都要调用一次接口。最少调用几次？",
    "现在每种长度只剩一块。按仓库的记法，能留下几种记录？"
  ];
  const list = (paths, separator = "+") =>
    paths.map(path => `<code>${path.join(separator)}</code>`).join("、") || "无";

  function hint(i, value, answers, target) {
    if (i === 0) return value === answers[1]
      ? "这个数和设备记录数相同。交换两块的位置，仓库能看出区别吗？"
      : "把每条记录从小到大排，看有没有两行变得一样。";
    if (i === 1) return value === answers[0]
      ? "这个数和仓库记录数相同。找两块不同长度的块，交换位置后再数。"
      : "试着按最后写入的长度分组，同长度的块互换没有区别。";
    if (i === 2) {
      if (target === 9 && value === 2) return "两块是按最大长度估出的下界。把 1、4、6 两两相加，允许重复，有哪一对恰好凑出 9？";
      if (target === 9 && value === 4) return "先选最大的 6，剩下的 3 只能拆成三个 1。改用两块 4，还差多少？";
      if (value < answers[2]) return "这么多块还填不满。试着列出它们能凑出的长度。";
      return "还有更短的写法。比较每条记录里的块数，看看能否少调用一次或更多。";
    }
    if (target === 8 && value === 0) return "先拿一块 5，还差多少？有一块恰好能补上吗？";
    return value === answers[0] ? "这是允许重复取用时的数量。检查有没有重复的长度。"
      : "从仓库的用量表里划掉所有重复使用同一长度的记录，再数剩下的行。";
  }

  function exercise({ values, target }) {
    const [combo, order, min, once] = ["combo", "order", "min", "once"]
      .map(mode => Lab.enumerate(values, target, mode));
    const answers = [combo.length, order.length, min[0].length, once.length];
    const mixed = combo.find(path => new Set(path).size > 1);
    const repeated = combo.find(path => new Set(path).size < path.length);
    const form = document.createElement("form");
    form.noValidate = true;
    form.autocomplete = "off";
    form.innerHTML = `
      <p>用长度为 <strong>${values.join("、")}</strong> 的数据块，恰好写满长度为 <strong>${target}</strong> 的缓冲区。块不能拆分，同长度的块没有编号。前三问每种块都能重复取用。</p>
      ${questions.map((question, i) => `<div class="transfer-row">
        <label>${i + 1}. ${question} <input type="number" min="0" inputmode="numeric" aria-describedby="transfer-msg-${i}"></label>
        <small id="transfer-msg-${i}"></small></div>`).join("")}
      <label>推导草稿（选填）<textarea rows="3" maxlength="2000" placeholder="可以列出记录，或写下每一格表示什么。"></textarea></label>
      <p>只核对数字，不批改草稿，也不写入自评。切换条件会保留本页各组作答，重试会清空当前组和草稿。</p>
      <div class="controls">
        <button type="button" data-retry>重试本组</button>
        <button class="action" type="submit">核对答案</button>
        <button type="button" data-switch>换条件</button>
      </div>
      <p role="status"></p>
      <details><summary>提示一 · 从一条记录开始</summary>
        <p>先找一种写满的方法。交换其中两块不同长度的块，仓库和设备各能看出区别吗？</p></details>
      <details><summary>提示二 · 如何避免遗漏</summary>
        <p>按长度从小到大列出每种用量，再为每种用量列出不同的写入顺序。第三问比较每行的块数，第四问回到用量表，划掉出现同一长度多次的行。</p></details>
      <details><summary>查看枚举结果与反例</summary>
        <p>逐块尝试所有能放下的长度，剩余空间恰好为 0 才记一条。</p>
        <ol>
          <li>仓库有 <strong>${answers[0]}</strong> 种记录。按非递减顺序列出，每组用量恰好出现一次。<br>${list(combo)}</li>
          <li>设备有 <strong>${answers[1]}</strong> 种记录。每次都可以从所有长度中选下一块。<br>${list(order, "→")}</li>
          <li>最少调用 <strong>${answers[2]}</strong> 次。例如 ${list(min.slice(0, 1))}。${target === 9 ? "两块只能凑出 2、5、7、8、10、12。先拿最大的 6 又会得到 6+1+1+1，多用一块。" : ""}</li>
          <li>每种仅一块时有 <strong>${answers[3]}</strong> 种记录。按长度严格递增列举，既能去重，也能排除重复取用。${once.length ? "剩下 " + list(once) + "。" : "没有符合条件的记录。"}</li>
        </ol>
        <p>例如 ${list([mixed, mixed.slice().reverse()], "→")} 在设备上分两条，仓库只记一条。若第四问沿用第一问的规则，就会误收 ${list([repeated])}，其中长度 ${repeated[0]} 用了多次。</p>
      </details>`;

    const inputs = Array.from(form.querySelectorAll("input"));
    const messages = form.querySelectorAll("small");
    const status = form.querySelector('[role="status"]');
    form.onsubmit = event => {
      event.preventDefault();
      let count = 0;
      inputs.forEach((input, i) => {
        const valid = /^\d+$/.test(input.value);
        const correct = valid && input.valueAsNumber === answers[i];
        if (correct) count++;
        input.setAttribute("aria-invalid", String(!correct));
        messages[i].textContent = correct ? "正确" : !valid ? "请填非负整数。"
          : hint(i, input.valueAsNumber, answers, target);
      });
      status.textContent = count === questions.length
        ? "四个数都对了。再问自己，每一问的状态分别记录了什么？"
        : `答对 ${count} / 4 项，可以修改后再次核对。`;
    };
    inputs.forEach((input, i) => {
      input.oninput = () => {
        status.textContent = messages[i].textContent = "";
        input.removeAttribute("aria-invalid");
      };
    });
    return form;
  }

  // 每组只创建一次。切换时保留原表单，输入、反馈和展开的提示一起保留。
  box.innerHTML = `<h3>独立练习 · 写满一段缓冲区</h3>
    <div class="controls"><label>选择题组 <select>${cases.map(({ values, target }, i) =>
      `<option>第 ${i + 1} 组 · ${values.join("、")} 凑 ${target}</option>`).join("")}</select></label></div>`;
  const picker = box.querySelector("select");
  const forms = cases.map(exercise);
  box.append(forms[0]);
  function showGroup() {
    box.querySelector("form").replaceWith(forms[picker.selectedIndex]);
  }
  picker.onchange = showGroup;
  box.addEventListener("click", event => {
    const index = picker.selectedIndex;
    if (event.target.hasAttribute("data-switch")) {
      picker.selectedIndex = (index + 1) % cases.length;
    } else if (event.target.hasAttribute("data-retry")) {
      forms[index] = exercise(cases[index]);
    } else return;
    showGroup();
    picker.focus({ preventScroll: true });
    picker.scrollIntoView({ block: "nearest" });
  });

  if (!stretch) return;
  const { allowed, rejected } = Lab.bufferRuns(10);
  const ending = n => list(allowed.filter(path => path.at(-1) === n), "→");
  stretch.innerHTML = `
    <h3>再改一个条件 · 设备不能连续写两个 3</h3>
    <p>回到第一组的设备题。长度 2、3 的块仍可重复使用，设备仍按写入顺序记一条记录。原先写到长度 5 的两条记录都能再接 3。加上新限制，哪些还能接？勾出所有可行的记录。</p>
    <div class="controls">
      <label><input type="checkbox"><code>2 → 3</code></label>
      <label><input type="checkbox"><code>3 → 2</code></label>
      <button type="button" class="action">核对选择</button>
    </div>
    <p role="status"></p>
    <p class="caption">现在要恰好写满长度 10。先想想，写到同一长度的记录，哪些可以合在一起数？</p>
    <form class="controls">
      <label>设备能留下几条记录？<input type="number" min="0" inputmode="numeric" required></label>
      <button class="action">核对条数</button>
    </form>
    <p role="status"></p>
    <details><summary>提示一 · 写到 5 时，哪些信息不能丢？</summary>
      <p>看最后一块。末尾是 2，可以接 2 或 3。末尾是 3，只能接 2。更早的块不会影响下一步。</p>
    </details>
    <details><summary>提示二 · 从哪里接到 10？</summary>
      <p>把长度 i、末尾为 2 和 3 的记录数分别记为 A(i)、B(i)。接 2 得到 A(10) = A(8) + B(8)，接 3 得到 B(10) = A(7)。从单块的 A(2) = B(3) = 1 开始，长度 1 到 3 的其余格为 0。</p>
    </details>
    <details><summary>查看枚举结果与反例</summary>
      <p>先枚举写满 10 的全部顺序，再划掉连续写两个 3 的记录。</p>
      <p>末尾为 2 的有 ${ending(2)}。末尾为 3 的有 ${ending(3)}。合计 <strong>${allowed.length} 条</strong>。</p>
      <p>沿用原来的计数，会把 ${list(rejected, "→")} 也算进去。它们都出现了连续的 3。</p>
    </details>`;

  const [first, second, count] = stretch.querySelectorAll("input");
  const [selection, answer] = stretch.querySelectorAll('[role="status"]');
  stretch.querySelector("button").onclick = () => {
    selection.textContent = first.checked ? "把第一条接长，得到 2 → 3 → 3。最后两块符合新限制吗？"
      : !second.checked ? "把第二条接长，得到 3 → 2 → 3。两个 3 紧挨着吗？"
      : "对，只有 3 → 2 能接。两条记录都写到了 5，但能接的块不同。只知道总长度，就分不清谁能接 3。";
  };
  first.onchange = second.onchange = () => { selection.textContent = ""; };
  count.oninput = () => { answer.textContent = ""; };
  stretch.querySelector("form").onsubmit = event => {
    event.preventDefault();
    const n = count.valueAsNumber;
    answer.textContent = n === allowed.length ? "条数正确。试着分两组核对，最后写 2 和最后写 3 的各有几条？"
      : n === allowed.length + rejected.length ? "这是没有新限制时的条数。检查 2 → 2 → 3 → 3 能否保留。"
      : n < allowed.length ? "还有遗漏。检查只写 2 的记录，以及两个 3 被隔开的不同写法。"
      : "多算了。除了检查开头和结尾，也看看中间有没有相邻的 3。";
  };
};
