/* 从仓库根目录运行 node docs/handbook-study/check_model.cjs。 */
const assert = require("assert").strict;
const Lab = require("../explorer/handbook/model.js");
global.window = {};
require("../explorer/data.js");
const sources = window.LEETCODE_DATA.problems;
for (const [id, anchor] of [[148,"if left.Val <= right.Val"], [518,"dp[i] += dp[i-coin]"],
  [377,"dp[i] += dp[i-num]"], [322,"if i != coin && dp[i-coin] == 0"]]) {
  const s = sources.find(x => x.id === String(id)).sources.find(x => x.kind === "current");
  assert(s.code.split("\n").some(l => l.trim().startsWith(anchor)), id + " 的原实现已变动");
}
const rows = [];
function grow(a) {
  rows.push(a);
  if (a.length < 4) for (let x = a[a.length-1] || 0; x <= 3; x++) grow([...a,x]);
}
grow([]);
let merges = 0, checks = 0;
for (const a of rows) for (const b of rows) for (const flip of [false,true]) {
  const { steps, rows, result } = Lab.merge(a,b,flip);
  const order = rows.flat().sort((x,y) => x.value-y.value || (flip?y.side-x.side:x.side-y.side));
  assert.equal(result,order.map(x=>x.id).join(""));
  for (const s of steps) {
    assert.deepEqual(s.output,order.slice(0,s.pos[0]+s.pos[1]));
    assert.deepEqual(s.output.map(x=>x.side).reduce((r,k)=>{r[k]++;return r;},[0,0]),s.pos);
  }
  merges++;
}
for (let mask=1; mask<64; mask++) {
  const a = [1,2,3,4,5,6].filter(x => mask & (1<<(x-1)));
  if (a.length > 4) continue;
  for (const values of [a,[...a].reverse()]) for (let t=0;t<=8;t++) {
    for (const mode of ["once","order","combo","min"]) {
      const {steps,result} = Lab.coins(values,t,mode);
      const all = Lab.enumerate(values,t,mode);
      assert.equal(result, mode==="min" ? (all.length ? all[0].length : -1) : all.length);
      if (mode === "min") {
        assert.deepEqual(steps[0].dp, Array(t + 1).fill(0));
        assert.equal(steps.length, 1 + t * values.length);
      }
      for (let i=1;i<steps.length;i++) {
        const s=steps[i], before=steps[i-1].dp;
        if (mode === "min") {
          assert.equal(s.i, Math.floor((i - 1) / values.length) + 1);
          assert.equal(s.w, values[(i - 1) % values.length]);
          assert.equal(s.source, s.i - s.w);
          // 面额过大与正金额不可达都跳过。恰好用一枚时，来源 0 可用。
          if (s.source < 0 || (s.source > 0 && before[s.source] === 0)) {
            assert.equal(s.kind, "skip");
          } else {
            assert.equal(s.kind, "write");
            assert.equal(s.dp[s.i], Math.min(before[s.i] || Infinity, before[s.source] + 1));
          }
        }
        assert.equal(s.read,before[s.i-s.w]);
        assert.equal(s.old,before[s.i]);
        if (s.kind==="skip") assert.deepEqual(s.dp,before);
        assert(s.dp.every((v,j)=>s.i===j || v===before[j]));
      }
      checks++;
    }
  }
}
// 同一输入下依次核验 518、377、322 和每种仅用一次的变式。
for (const [values, target, answers] of [
  [[1,2], 3, [2,3,2,1]],
  [[1,2], 4, [3,5,2,0]],
  [[2], 0, [1,1,0,1]],
  [[2], 3, [0,0,-1,0]],
  [[2,3], 10, [2,7,4,0]],
  [[2,3,5], 8, [3,6,2,1]],
]) {
  const modes = ["combo", "order", "min", "once"];
  assert.deepEqual(modes.map(mode => Lab.coins(values, target, mode).result), answers);
  assert.deepEqual(modes.map(mode => {
    const paths = Lab.enumerate(values, target, mode);
    return mode === "min" ? (paths.length ? paths[0].length : -1) : paths.length;
  }), answers);
}
for (const [mode,values,target] of [["plus",[1],1],["once",[1],2],["order",[1,2],3]]) {
  assert.deepEqual(Lab.smallestDifference(mode),{values,target});
}
assert.equal(Lab.coins([1],1,"plus").result,2);
assert.equal(Lab.coins([2],3,"plus").result,0);
console.log("已核验归并", merges, "组，凑数", checks, "组，三类最小分歧及四处源码锚点。");
