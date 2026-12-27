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
      for (let i=1;i<steps.length;i++) {
        const s=steps[i], before=steps[i-1].dp;
        assert.equal(s.read,before[s.i-s.w]);
        assert.equal(s.old,before[s.i]);
        if (s.kind==="skip") assert.deepEqual(s.dp,before);
        assert(s.dp.every((v,j)=>s.i===j || v===before[j]));
      }
      checks++;
    }
  }
}
for (const [mode,values,target] of [["plus",[1],1],["once",[1],2],["order",[1,2],3]]) {
  assert.deepEqual(Lab.smallestDifference(mode),{values,target});
}
assert.equal(Lab.coins([1],1,"plus").result,2);
assert.equal(Lab.coins([2],3,"plus").result,0);
console.log("已核验归并", merges, "组，凑数", checks, "组，三类最小分歧及四处源码锚点。");
