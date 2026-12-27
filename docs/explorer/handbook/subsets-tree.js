(function () {
  "use strict";

  function element(tag, attributes) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  // 二叉树的「不选」也会深入一层，不能单凭已选路径识别节点。
  function buildTree({ values, frames }, mode) {
    const root = { first: 0, depth: 0, label: "∅", children: [] };
    const stack = [root];
    const nodes = [root];
    const current = frames.map(({ kind, idx, i, path }, first) => {
      // 循环的 idx 是候选起点，只有二叉模式下它才等于当前深度。
      const depth = mode === "binary" ? idx : path.length - (kind === "choose" ? 1 : 0);
      if (kind === "record" || kind === "undo") return stack[depth];
      if (kind === "start" || kind === "done") return root;

      const parent = stack[depth];
      const value = values[i];
      const start = values.indexOf(value);
      const suffix = start === values.lastIndexOf(value) ? "" : "甲乙丙"[i - start];
      const child = {
        first, parent, depth: depth + 1, children: [],
        label: kind === "pass" ? "不选" : value + suffix,
        skip: kind === "skip",
        wrong: mode === "wrong" && path.some((index, j) => j > 0 && index <= path[j - 1]),
      };
      parent.children.push(child);
      nodes.push(child);
      stack[child.depth] = child;
      return child;
    });

    // 按叶子均分宽度，父节点居中。所有帧共用坐标，回放时只改变颜色和文字。
    let leaves = 0;
    function place(node) {
      const children = node.children;
      children.forEach(place);
      node.x = children.length ? (children[0].x + children[children.length - 1].x) / 2 : leaves++ + 0.5;
    }
    place(root);
    for (const node of nodes) {
      node.x = node.x / leaves * 100 + "%";
      node.y = 20 + node.depth * (170 / values.length);
    }
    return { nodes, current };
  }

  window.mountSubsetTree = function (container, trace, mode) {
    const { nodes, current } = buildTree(trace, mode);
    const svg = element("svg", {
      width: "100%", height: 220, display: "block", "text-anchor": "middle", "font-weight": 600,
      role: "img", "aria-label": "子集递归树",
    });
    for (const node of nodes.slice(1)) {
      node.edge = element("line", {
        x1: node.parent.x, y1: node.parent.y, x2: node.x, y2: node.y,
      });
      svg.append(node.edge);
    }
    for (const node of nodes) {
      const { x, y } = node;
      node.circle = element("circle", { cx: x, cy: y, r: 14 });
      node.text = element("text", { x, y: y + 4, "font-size": node.label.length > 1 ? 12 : 14 });
      node.text.textContent = node.label;
      svg.append(node.circle, node.text);
      if (node.skip) {
        node.note = element("text", { x, y: y + 27, "font-size": 11, fill: "#984521" });
        node.note.textContent = "跳过";
        svg.append(node.note);
      }
    }
    container.replaceChildren(svg);

    function show(index) {
      const focus = current[index];
      const path = new Set();
      for (let node = focus; node; node = node.parent) path.add(node);
      for (const node of nodes) {
        const seen = index >= node.first;
        const active = path.has(node);
        const warning = node.wrong || node.skip;
        const ink = warning ? "#984521" : "#245dc1";
        const pale = warning ? "#f8e7d3" : "#edf3ff";
        const stroke = !seen ? "#cdd5df" : active ? ink : warning ? "#ce9466" : "#a2bce9";
        if (node.edge) {
          node.edge.setAttribute("stroke", stroke);
          node.edge.setAttribute("stroke-width", active ? 2.5 : 1.5);
          node.edge.setAttribute("stroke-dasharray", seen ? "none" : "4 4");
        }
        node.circle.setAttribute("stroke", stroke);
        node.circle.setAttribute("stroke-width", active ? 2 : 1);
        node.circle.setAttribute("fill", !seen ? "#f6f8fa" : node === focus ? ink : pale);
        node.text.setAttribute("fill", node === focus ? "#fff" : ink);
        node.text.setAttribute("visibility", seen ? "visible" : "hidden");
        if (node.note) node.note.setAttribute("visibility", seen ? "visible" : "hidden");
      }
    }
    show(0);
    return show;
  };
})();
