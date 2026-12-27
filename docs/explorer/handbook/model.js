/* 手册和早期原型共用决策快照，回退不需要反向执行。 */
(function (root) {
  "use strict";

  function merge(left, right, flip = false) {
    const rows = [left, right].map((values, side) => values.map((value, index) => ({
      value, side, id: String.fromCharCode(65 + index + (side ? left.length : 0))
    })));
    const pos = [0, 0], output = [], steps = [];
    const save = (event) => steps.push({ ...event, pos: [...pos], output: [...output] });
    save({ kind: "start" });
    while (pos[0] < left.length && pos[1] < right.length) {
      const a = rows[0][pos[0]], b = rows[1][pos[1]];
      const side = Number(flip ? b.value <= a.value : b.value < a.value);
      output.push(rows[side][pos[side]++]);
      save({ kind: "take", a, b, side, tie: a.value === b.value });
    }
    // p0148 一次接上余链，数组版批量追加。保留这一操作的粒度。
    const side = Number(pos[0] === left.length);
    const tail = rows[side].slice(pos[side]);
    if (tail.length) {
      output.push(...tail);
      pos[side] += tail.length;
      save({ kind: "tail", side, count: tail.length });
    }
    return { rows, steps, result: output.map(x => x.id).join(""), tie: steps.find(s => s.tie) };
  }

  // combo、order、min 分别对应 518、377、322。once 是受控变式，plus 仅改 518 的加法。
  function coins(values, target, mode) {
    const dp = Array(target + 1).fill(0);
    const min = mode === "min", steps = [];
    dp[0] = min ? 0 : 1;
    const save = (e) => steps.push({ ...e, dp: [...dp] });
    save({ kind: "start" });
    function visit(i, w) {
      const source = i - w, old = dp[i], read = dp[source];
      const e = { i, w, source, old, read };
      if (w > i || (min && i !== w && !read) || (["combo", "plus"].includes(mode) && !read)) {
        save({ ...e, kind: "skip" });
        return;
      }
      if (min) dp[i] = old ? Math.min(old, read + 1) : read + 1;
      else dp[i] += read + Number(mode === "plus");
      save({ ...e, kind: "write" });
    }
    if (mode === "order" || min) {
      for (let i = 1; i <= target; i++) for (const w of values) visit(i, w);
    } else {
      for (const w of values) {
        if (mode === "once") {
          for (let i = target; i >= w; i--) visit(i, w);
        } else {
          for (let i = w; i <= target; i++) visit(i, w);
        }
      }
    }
    const result = min && target && !dp[target] ? -1 : dp[target];
    return { steps, result };
  }

  // 单独列举可行选择，绝不从 dp 表反推“正确答案”。
  function enumerate(values, target, mode) {
    const solutions = [];
    function build(left, from, path) {
      if (!left) { solutions.push(path); return; }
      for (let k = from; k < values.length; k++) {
        if (values[k] <= left) build(left - values[k],
          mode === "order" ? 0 : k + Number(mode === "once"), path.concat(values[k]));
      }
    }
    build(target, 0, []);
    if (mode !== "min") return solutions;
    const length = Math.min(...solutions.map(a => a.length));
    return solutions.filter(a => a.length === length);
  }

  // 先列出原题的所有写入顺序，再按新规则分组，保留被排除的反例。
  function bufferRuns(target) {
    const allowed = [], rejected = [];
    for (const path of enumerate([2, 3], target, "order")) {
      const consecutive = path.some((n, i) => n === 3 && path[i - 1] === 3);
      (consecutive ? rejected : allowed).push(path);
    }
    return { allowed, rejected };
  }

  function smallestDifference(mode) {
    // 面额互异，升序输入。依次最小化目标、面额数、字典序。
    for (let t = 0; t <= 8; t++) {
      for (let n = 1; n <= 2; n++) {
        for (let a = 1; a <= 5; a++) {
          for (let b = a + 1; b <= 6; b++) {
            const values = n === 1 ? [a] : [a, b];
            if (coins(values, t, "combo").result !== coins(values, t, mode).result)
              return { values, target: t };
          }
        }
      }
    }
  }
  const model = { merge, coins, enumerate, bufferRuns, smallestDifference };
  if (typeof module === "object") module.exports = model;
  else root.Lab = model;
})(globalThis);
