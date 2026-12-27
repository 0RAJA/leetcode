/* Classic scripts keep the packaged site usable from file:// as well as Pages. */
(() => {
  "use strict";

  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      function finish(ok) {
        clearTimeout(timeout);
        script.onload = script.onerror = null;
        script.remove();
        if (ok) resolve(script);
        else reject(new Error("资源加载失败"));
      }
      const timeout = setTimeout(() => finish(false), 15000);
      script.onload = () => finish(true);
      script.onerror = () => finish(false);
      script.src = url;
      document.head.append(script);
    });
  }

  // Bind each response to its own request, even when two reads finish out of order.
  window.registerProblemDetail = detail => { document.currentScript.detail = detail; };
  const pending = new WeakMap();
  function loadDetail(problem) {
    if (!problem.detailUrl) return Promise.resolve();
    if (!pending.has(problem)) {
      const task = loadScript(problem.detailUrl).then(({ detail }) => {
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
        loadingHighlight ||= loadScript("vendor/highlight/highlight.min.js");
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

  window.ExplorerAssets = { loadDetail, highlight };
})();
