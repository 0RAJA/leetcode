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
  return {scripts, window, deliver, ...window.ExplorerAssets};
}

test("the notebook is lazy, shares concurrent loads and retries only failed files", async () => {
  const { scripts, window, loadHandbook } = loader();
  const assets = {style: "book-ab12.css", scripts: "book-cd34.js"};
  assert.equal(scripts.length, 0);
  const first = loadHandbook(assets);
  const next = loadHandbook(assets);
  assert.deepEqual(scripts.map(item => item.href || item.src),
    ["handbook/book-ab12.css", "handbook/book-cd34.js"]);
  scripts[0].onload();
  scripts[1].onerror();
  await Promise.all([assert.rejects(first), assert.rejects(next)]);
  const retry = loadHandbook(assets);
  assert.equal(scripts.length, 3);
  assert.equal(scripts[2].src, "handbook/book-cd34.js");
  Object.assign(window, {HANDBOOK_2026: {articles: "<article></article>"}, Lab: {},
    mountLessons() {}, mountHandbook() {}, mountTransfer() {}});
  scripts[2].onload();
  await retry;
  await loadHandbook(assets);
  assert.equal(scripts.length, 3);
});

test("study assets load only on demand and a failed study does not block existing lessons", async () => {
  const { scripts, window, loadHandbook } = loader();
  const files = {style: "book.css", scripts: "book.js", studyStyle: "studies.css", studyScripts: "studies.js"};
  Object.assign(window, { HANDBOOK_2026: {articles: "<article></article>"}, Lab: {},
    mountLessons() {}, mountHandbook() {}, mountTransfer() {} });
  const basic = loadHandbook(files);
  assert.equal(scripts.length, 2);
  scripts[0].onload();
  scripts[1].onload();
  await basic;
  const extra = loadHandbook(files, true);
  assert.equal(scripts.length, 4);
  scripts[2].onload();
  scripts[3].onerror();
  await assert.rejects(extra);
  await loadHandbook(files);
  Object.assign(window, { HANDBOOK_STUDIES: {}, mountStudies() {} });
  const retry = loadHandbook(files, true);
  assert.equal(scripts.length, 5);
  scripts[4].onload();
  await retry;
});

test("the offline script list must deliver a complete notebook", async () => {
  const { scripts, loadHandbook } = loader();
  const request = loadHandbook({style: "book.css", scripts: "route.js model.js book.js"});
  assert.equal(scripts.length, 4);
  for (const item of scripts) item.onload();
  await assert.rejects(request, /专题数据不完整/);
});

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
