const test = require('node:test');
const assert = require('node:assert/strict');
const { trace, checkPlans } = require('../docs/explorer/handbook/subsets-model.js');

test('按批次或顺序核对任务，允许逆序代表与中文分隔符', () => {
  assert.deepEqual(checkPlans('CA，ba、bc', false), {count: 3});
  assert.deepEqual(checkPlans('AB AC BC BA CA CB', true), {count: 6});
  assert.equal(checkPlans('AB AC BC', true).error, 'missing');
  assert.equal(checkPlans('AB BA BC', false).error, 'duplicate');
  assert.equal(checkPlans('BA AB BA', true).error, 'duplicate');
  assert.equal(checkPlans('AA', true).error, 'reuse');
  assert.equal(checkPlans('ABC', true).error, 'format');
  assert.equal(checkPlans(' ', false).error, 'empty');
});

test('兑换券按位置判断能否使用，按面额判断是否重复', () => {
  const check = text => checkPlans(text, false, true);
  assert.deepEqual(check('AB BD DC'), {count: 3});
  assert.deepEqual(check('AB CB AD'), {error: 'duplicate', first: 'CB', plan: 'AD'});
  assert.equal(check('AB CC AC').error, 'reuse');
  assert.equal(check('AB AC').error, 'missing');
  assert.equal(check('AB AC DE').error, 'format');
});

function masks(n) {
  const indices = Array.from({ length: n }, (_, i) => i);
  return Array.from({ length: 2 ** n }, (_, mask) => indices.filter(i => mask & (1 << i)));
}

function lastResults(nums, mode) {
  return trace(nums, mode).frames.at(-1).results;
}

test('穷举长度 1 至 4 的所有相对顺序和重复关系，与位掩码枚举对照', () => {
  for (let n = 1; n <= 4; n++) {
    const all = masks(n);
    // 错误版第 d 层每个位置独立取 [d, n)，按长度做笛卡尔积。
    let layer = [[]];
    const wrong = [[]];
    for (let d = 0; d < n; d++) {
      layer = layer.flatMap(path => Array.from({ length: n - d }, (_, j) => [...path, d + j]));
      wrong.push(...layer);
    }
    for (let code = 0; code < 4 ** n; code++) {
      const nums = Object.freeze(Array.from({ length: n }, (_, i) => (code >> (2 * i)) & 3));
      const sorted = [...nums].sort((a, b) => a - b);
      const key = path => path.map(i => sorted[i]).join(',');
      const unique = [...new Set(all.map(key))].sort();
      for (const mode of ['subset', 'wrong', 'dedup', 'binary']) {
        const { values, frames } = trace(nums, mode);
        const end = frames.at(-1);
        assert.equal(end.kind, 'done');
        assert.deepEqual(end.path, []);
        if (mode === 'subset' || mode === 'wrong') {
          assert.deepEqual(values, nums);
          assert.deepEqual(end.results.slice().sort(), (mode === 'subset' ? all : wrong).slice().sort());
        } else {
          assert.deepEqual(values, sorted);
          assert.deepEqual(end.results.map(key).sort(), unique);
          for (const path of end.results) {
            assert.ok(path.every((i, j) => !j || i > path[j - 1]));
          }
        }
      }
    }
  }
});

test('第 78 题递归入口保存，idx+1 会重复使用下标 1', () => {
  assert.deepEqual(lastResults([1, 2], 'subset'), [[], [0], [0, 1], [1]]);
  const { frames } = trace([1, 2], 'wrong');
  assert.deepEqual(frames.at(-1).results, [[], [0], [0, 1], [1], [1, 1]]);
  const k = frames.findIndex(f => f.kind === 'choose' && f.i === 1 && f.idx === 0);
  assert.equal(frames[k].next, 1);
  assert.equal(frames[k + 1].idx, 1);
  assert.equal(frames[k + 1].i, null);
  assert.deepEqual(frames[k + 2].path, [1, 1]);
  assert.deepEqual(frames[k + 4].path, [1]);
});

test('第 90 题循环版先保存再递归，同层跳过而下一层可以选相同值', () => {
  const { frames } = trace([2, 1, 2], 'dedup');
  assert.deepEqual(frames.at(-1).results, [[], [0], [0, 1], [0, 1, 2], [1], [1, 2]]);
  assert.deepEqual(frames.filter(f => f.kind === 'skip').map(f => [f.idx, f.i]), [[1, 2], [0, 2]]);
  assert.equal(frames[0].kind, 'record');
  for (const [k, f] of frames.entries()) {
    if (f.kind !== 'choose') continue;
    const r = frames[k + 1];
    assert.equal(r.kind, 'record');
    assert.deepEqual([r.idx, r.i, r.next], [f.idx, f.i, f.i + 1]);
    assert.deepEqual(r.results.at(-1), f.path);
    assert.equal(r.results.length, f.results.length + 1);
  }
});

test('二叉版先不选，只有叶子保存，前项未选才禁止选择相同项', () => {
  const { frames } = trace([9, 9], 'binary');
  assert.deepEqual(frames.map(f => f.kind), [
    'start', 'pass', 'pass', 'record', 'skip', 'choose', 'pass', 'record',
    'choose', 'record', 'undo', 'undo', 'done',
  ]);
  assert.deepEqual(frames.at(-1).results, [[], [0], [0, 1]]);
  assert.equal(frames[4].isChoose, false);
  assert.equal(frames[8].isChoose, true);
  assert.ok(frames.filter(f => f.kind === 'record').every(f => f.idx === 2));
  assert.deepEqual(lastResults([2, 1, 2], 'binary'), [[], [1], [1, 2], [0], [0, 1], [0, 1, 2]]);
});

test('输入、轨迹和每帧的路径与结果彼此独立', () => {
  const nums = [9, 0];
  const { values, frames } = trace(nums, 'subset');
  values[0] = 1;
  frames[2].path.push(1);
  assert.deepEqual(nums, [9, 0]);
  assert.deepEqual(frames[2].results, [[], [0]]);
  frames[2].results[1].push(1);
  frames[2].results.pop();
  assert.deepEqual(frames[1].path, [0]);
  assert.deepEqual(frames[3].results, [[], [0]]);
});

test('拒绝越界、空位、非整数和未知模式', () => {
  for (const nums of [[], [0, 1, 2, 3, 4], [10], [-1], [1.2], [NaN], ['1'], Array(2), null]) {
    assert.throws(() => trace(nums, 'subset'), RangeError);
  }
  assert.throws(() => trace([0], 'unknown'), RangeError);
});
