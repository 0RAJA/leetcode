"""在临时副本运行第 78、90 题，核对子集研读的保存顺序与回溯步骤。"""

import os
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def replace_once(src, anchor, replacement):
    if src.count(anchor) != 1:
        raise ValueError(f"子集实现已变化，请核对源码锚点 {anchor!r}")
    return src.replace(anchor, replacement)


GO = r"""package main

import (
    "encoding/json"
    "os"
    "slices"
    "sort"
)

var events []any

func record(kind string, idx, i int, path []int) {
    events = append(events, []any{kind, idx, i, append([]int{}, path...)})
}

func main() {
    out := json.NewEncoder(os.Stdout)
    type solve func([]int) [][]int
    run := func(mode string, plain, traced solve, nums []int) {
        values := slices.Clone(nums)
        results := plain(values)
        events = []any{}
        traced(slices.Clone(nums))
        if err := out.Encode([]any{mode, nums, values, results, events}); err != nil { panic(err) }
    }
    for _, nums := range [][]int{{0}, {1,2}, {1,2,3}, {3,0,2,1}, {1,2,2}, {2,1,2}, {2,1,2,1}, {0,0,0,0}} {
        sorted := slices.Clone(nums)
        slices.Sort(sorted)
        if len(slices.Compact(sorted)) == len(nums) {
            run("subset", subset, trace_subset, nums)
            run("wrong", wrong, trace_wrong, nums)
        }
        run("dedup", dedup, trace_dedup, nums)
        run("binary", binary, trace_binary, nums)
    }
}
"""


def read_function(file, name):
    src = (ROOT / "leetcode/editor/cn" / file).read_text(encoding="utf-8")
    start = src.index(f"func {name}(")
    return src[start:src.index("\n}", start) + 2] + "\n"


def implementations():
    subset = read_function("p0078/solution.go", "subsets")
    yield "subset", subset
    yield "wrong", replace_once(subset, "dfs(i + 1)", "dfs(idx + 1)")
    yield "dedup", read_function("_legacy/root/[90]子集 II.go", "subsetsWithDup")
    yield "binary", read_function("_legacy/root/90子集 II.go", "subsetsWithDup")


def instrument(mode, body):
    # 循环去重版给子调用单独分配 next，返回时父层 path 自然保留。
    if mode == "dedup":
        choose, undo = "res = append(res, next)", "dfs(next, i+1)"
        picked, restored = "idx, i, next", "idx, i, path"
    elif mode == "binary":
        choose, undo = "result = append(result, nums[index])", "result = result[:len(result)-1]"
        picked = restored = "index, index, result"
    else:
        choose, undo = "path = append(path, nums[i])", "path = path[:len(path)-1]"
        picked = restored = "idx, i, path"
        entry = "dfs = func(idx int) {"
        body = replace_once(body, entry, entry + '\nrecord("record", idx, -1, path)')
    body = replace_once(body, choose, choose + f'\nrecord("choose", {picked})')
    return replace_once(body, undo, undo + f'\nrecord("undo", {restored})')


def go_trace():
    src = GO
    for mode, body in implementations():
        signature = body[:body.index("(")]
        src += replace_once(body, signature, "func " + mode)
        src += replace_once(instrument(mode, body), signature, "func trace_" + mode)
    cache = ROOT / ".cache"
    cache.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=cache) as tmp:
        (Path(tmp) / "main.go").write_text(src, encoding="utf-8")
        env = {**os.environ, "GOROOT": "", "GOCACHE": str(cache / "go-build")}
        return subprocess.check_output([os.getenv("GO", "go"), "run", "main.go"],
                                       cwd=tmp, env=env, timeout=60)


CHECK = r"""
const assert = require("assert").strict;
const model = require("./docs/explorer/handbook/subsets-model.js");
const examples = {};
let cases = 0, steps = 0;
for (const row of require("fs").readFileSync(0, "utf8").trim().split("\n")) {
  const [mode, nums, actual, results, events] = JSON.parse(row);
  const {values, frames} = model.trace(nums, mode);
  const label = mode + " [" + nums + "]";
  const decode = path => path.map(i => values[i]);
  assert.deepEqual(values, actual, label);
  assert.deepEqual(frames[frames.length - 1].results.map(decode), results, label + " 返回值");
  assert.deepEqual(frames.filter(f => f.kind === "record").map(f => decode(f.path)), results, label + " 保存顺序");

  const loop78 = mode === "subset" || mode === "wrong";
  const trace = [];
  for (const f of frames) {
    if (loop78 && f.kind === "choose") {
      // 实测的下一层入口能区分 i+1 和 idx+1，即便两次保存的值仍相同。
      assert.equal(f.next, events[trace.length + 1][1], label + " 递归起点");
    }
    if (f.kind === "choose" || f.kind === "undo" || (loop78 && f.kind === "record")) {
      trace.push([f.kind, f.idx, f.i ?? -1, decode(f.path)]);
    }
  }
  assert.deepEqual(trace, events, label + " 回溯步骤");
  if (loop78 && nums.join() === "1,2,3") examples[mode] = events;
  cases++;
  steps += events.length;
}
const {subset, wrong} = examples;
const {isDeepStrictEqual} = require("util");
const first = subset.findIndex((event, i) => !isDeepStrictEqual(event, wrong[i]));
assert.deepEqual([subset[first], wrong[first]], [["record", 3, -1, [1,3]], ["record", 2, -1, [1,3]]]);
console.log("Go / subsets-model.js", {cases, steps});
"""


if __name__ == "__main__":
    subprocess.run([os.getenv("NODE", "node"), "-e", CHECK], cwd=ROOT,
                   input=go_trace(), check=True, timeout=30)
