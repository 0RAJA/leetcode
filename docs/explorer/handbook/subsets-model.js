(function (root, factory) {
  const model = factory();
  if (typeof module === "object" && module.exports) module.exports = model;
  else root.SubsetsModel = model;
})(typeof window === "object" ? window : globalThis, function () {
  "use strict";

  function trace(nums, mode) {
    if (!["subset", "wrong", "dedup", "binary"].includes(mode)) {
      throw new RangeError("未知的子集模式");
    }
    if (!Array.isArray(nums) || nums.length < 1 || nums.length > 4 ||
        [...nums].some(n => !Number.isInteger(n) || n < 0 || n > 9)) {
      throw new RangeError("请输入 1 至 4 个一位非负整数");
    }
    const values = nums.slice();
    if (mode === "dedup" || mode === "binary") values.sort((a, b) => a - b);

    // 用下标区分相同值的不同位置，也能展示错误递归重复使用同一位置。
    const frames = [];
    const results = [];
    function emit(kind, idx, path, i = null, next = null, isChoose = null) {
      if (kind === "record") results.push(path);
      frames.push({
        kind, idx, i, next, isChoose,
        path: path.slice(),
        results: results.map(item => item.slice()),
      });
    }

    function loop(idx, path) {
      if (mode !== "dedup") emit("record", idx, path);
      for (let i = idx; i < values.length; i++) {
        if (mode === "dedup" && i > idx && values[i] === values[i - 1]) {
          emit("skip", idx, path, i);
          continue;
        }
        const child = [...path, i];
        const next = mode === "wrong" ? idx + 1 : i + 1;
        emit("choose", idx, child, i, next);
        // 第 90 题在父层保存新切片，递归返回时原路径仍在。
        if (mode === "dedup") emit("record", idx, child, i, next);
        loop(next, child);
        emit("undo", idx, path, i);
      }
    }

    function binary(idx, path, isChoose) {
      if (idx === values.length) {
        emit("record", idx, path, null, null, isChoose);
        return;
      }
      emit("pass", idx, path, idx, idx + 1, isChoose);
      binary(idx + 1, path, false);
      if (!isChoose && idx > 0 && values[idx] === values[idx - 1]) {
        emit("skip", idx, path, idx, null, isChoose);
        return;
      }
      const child = [...path, idx];
      emit("choose", idx, child, idx, idx + 1, isChoose);
      binary(idx + 1, child, true);
      emit("undo", idx, path, idx, null, isChoose);
    }

    if (mode === "binary") {
      emit("start", 0, [], null, null, false);
      binary(0, [], false);
    } else {
      if (mode === "dedup") emit("record", 0, []);
      loop(0, []);
    }
    emit("done", 0, [], null, null, mode === "binary" ? false : null);
    return { values, frames };
  }

  // Accept any representative of an unordered batch, even if a learner walks right to left.
  function checkPlans(text, ordered, tickets = false) {
    const plans = text.trim().toUpperCase().split(/[\s,，、;；]+/).filter(Boolean);
    if (!plans.length) return { error: "empty" };
    const valid = tickets ? /^[ABCD]{2}$/ : /^[ABC]{2}$/;
    const seen = new Map();
    for (const plan of plans) {
      if (!valid.test(plan)) return { error: "format", plan };
      if (plan[0] === plan[1]) return { error: "reuse", plan };
      const values = tickets ? plan.replace(/[AB]/g, "2").replace(/[CD]/g, "5") : plan;
      const key = ordered ? values : [...values].sort().join("");
      if (seen.has(key)) return { error: "duplicate", plan, first: seen.get(key) };
      seen.set(key, plan);
    }
    const expected = ordered ? 6 : 3;
    return seen.size === expected ? { count: expected } : { error: "missing", count: seen.size };
  }
  return { trace, checkPlans };
});
