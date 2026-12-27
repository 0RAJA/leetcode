const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loader() {
  const scripts = [];
  const window = {};
  const document = {
    createElement: () => ({remove() {}}),
    head: {append(script) { scripts.push(script); }}
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../docs/explorer/assets.js"), "utf8"),
    {window, document, setTimeout, clearTimeout});
  function deliver(index, data) {
    document.currentScript = scripts[index];
    window.registerProblemDetail(data);
    document.currentScript.onload();
    document.currentScript = null;
  }
  return {scripts, deliver, ...window.ExplorerAssets};
}

test("different detail requests may finish in either order, repeated reads share one request", async () => {
  const {scripts, deliver, loadDetail} = loader();
  const a = {id: "518", sources: [{}, {}], detailUrl: "details/first.js"};
  const b = {id: "377", sources: [{}], detailUrl: "details/second.js"};
  const first = loadDetail(a);
  assert.equal(loadDetail(a), first);
  const second = loadDetail(b);
  assert.deepEqual(scripts.map(x => x.src), ["details/first.js", "details/second.js"]);
  deliver(1, {id: "377", codes: ["order"]});
  await second;
  assert.equal(b.sources[0].code, "order");
  assert.equal(a.sources[0].code, undefined);
  deliver(0, {id: "518", codes: ["combo", "archive"], statement: {text: "example"}});
  await first;
  await loadDetail(a);
  assert.equal(scripts.length, 2);
  assert.equal(a.statement.text, "example");
  assert.deepEqual(a.sources, [{code: "combo"}, {code: "archive"}]);
});

test("failed, mismatched and incomplete responses leave the detail retryable", async () => {
  const {scripts, deliver, loadDetail} = loader();
  const p = {id: "148", sources: [{}], detailUrl: "details/sample.js"};
  const failed = loadDetail(p);
  scripts[0].onerror();
  await assert.rejects(failed);
  for (const detail of [{id: "518", codes: ["wrong"]}, {id: "148", codes: []}]) {
    const retry = loadDetail(p);
    deliver(scripts.length - 1, detail);
    await assert.rejects(retry);
    assert.equal(p.sources[0].code, undefined);
  }
  const final = loadDetail(p);
  deliver(3, {id: "148", codes: ["merge"]});
  await final;
  assert.equal(p.sources[0].code, "merge");
});

test("the offline catalog needs no detail script", async () => {
  const {scripts, loadDetail} = loader();
  const p = {id: "卡码网 58", sources: [{code: "original"}]};
  await loadDetail(p);
  assert.equal(scripts.length, 0);
  assert.equal(p.sources[0].code, "original");
});
