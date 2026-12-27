/* Classic scripts keep the packaged site usable from file:// as well as Pages. */
(() => {
  "use strict";

  function loadAsset(url, style = false) {
    return new Promise((resolve, reject) => {
      const asset = document.createElement(style ? "link" : "script");
      function finish(ok) {
        clearTimeout(timeout);
        asset.onload = asset.onerror = null;
        if (!style || !ok) asset.remove();
        if (ok) resolve(asset);
        else reject(new Error("资源加载失败"));
      }
      const timeout = setTimeout(() => finish(false), 15000);
      asset.onload = () => finish(true);
      asset.onerror = () => finish(false);
      if (style) {
        asset.rel = "stylesheet";
        asset.href = url;
      } else asset.src = url;
      document.head.append(asset);
    });
  }

  // The offline scripts only define functions. Nothing binds to the page until all are ready.
  const bookAssets = new Map();
  async function loadHandbook({ style, scripts, studyStyle, studyScripts }, study = false) {
    const names = [style, ...scripts.split(" ")];
    if (study) names.push(studyStyle, ...studyScripts.split(" "));
    await Promise.all(names.map(name => {
      if (!bookAssets.has(name)) {
        const load = loadAsset("handbook/" + name, name.endsWith(".css"));
        bookAssets.set(name, load.catch(error => { bookAssets.delete(name); throw error; }));
      }
      return bookAssets.get(name);
    }));
    if (!window.HANDBOOK_2026?.articles || !window.Lab || !window.mountLessons ||
        !window.mountTransfer || !window.mountHandbook ||
        (study && (!window.HANDBOOK_STUDIES || !window.mountStudies))) {
      for (const name of names) if (name.endsWith(".js")) bookAssets.delete(name);
      throw new Error("专题数据不完整");
    }
  }

  // Bind each response to its own request, even when two reads finish out of order.
  window.registerProblemDetail = detail => { document.currentScript.detail = detail; };
  const pending = new WeakMap();
  function loadDetail(problem) {
    if (!problem.detailUrl) return Promise.resolve();
    if (!pending.has(problem)) {
      const task = loadAsset(problem.detailUrl).then(({ detail }) => {
        if (detail?.id !== problem.id || !Array.isArray(detail.codes) ||
            detail.codes.length !== problem.sources.length ||
            !detail.codes.every(code => typeof code === "string")) {
          throw new Error("题目详情与索引不匹配");
        }
        problem.statement = detail.statement;
        problem.sources.forEach((source, index) => { source.code = detail.codes[index]; });
        delete problem.detailUrl;
      }).finally(() => pending.delete(problem));
      pending.set(problem, task);
    }
    return pending.get(problem);
  }

  let loadingHighlight;
  async function highlight(container) {
    if (!container.querySelector("pre code[class^=language-]:not([data-highlighted])")) return;
    if (!window.hljs) {
      try {
        loadingHighlight ||= loadAsset("vendor/highlight/highlight.min.js");
        await loadingHighlight;
      } catch (_) {
        // Plain code is already readable. Try again when a code tab is reopened.
        loadingHighlight = null;
        return;
      }
    }
    for (const node of container.querySelectorAll("pre code[class^=language-]:not([data-highlighted])")) {
      const language = node.classList[0].slice("language-".length);
      if (window.hljs?.getLanguage(language)) window.hljs.highlightElement(node);
    }
  }

  window.ExplorerAssets = { loadHandbook, loadDetail, highlight };
})();
