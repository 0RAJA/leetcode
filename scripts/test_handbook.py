"""Regression checks for the README-scoped offline handbook."""

import json
from pathlib import Path
import tempfile
import unittest

import build_catalog as catalog
import build_handbook as handbook


class HandbookTests(unittest.TestCase):
    def test_study_outline_reuses_repeated_notes_and_checks_sources(self):
        entries = [{"id": "53"}, {"id": "53"}, {"id": "卡码网 58"}]
        unit = dict(key="range", title="连续区间", group="数组", lead="先确认区间端点。",
                    steps=[["53", "保留连续段"], ["卡码网 58", "对照前缀和"]],
                    example=["两步", [["0", "起点"], ["1", "终点"]]],
                    change=["改变端点", "调整边界"], practice=["问题", "提示", "推理"])
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "ranges.json"
            path.write_text(json.dumps([unit]))
            outline, bodies = handbook.collect_studies(path.parent, entries)
            self.assertEqual(outline[0]["ids"], ["53", "卡码网 58"])
            self.assertNotIn("lead", outline[0])
            self.assertEqual(bodies["range"]["example"], unit["example"])
            for invalid in [[unit, unit], [unit, dict(unit, key="duplicate")],
                            [dict(unit, steps=[["58", "跨平台编号"]])], [dict(unit, example=["题", []])]]:
                path.write_text(json.dumps(invalid))
                with self.assertRaises(ValueError):
                    handbook.collect_studies(path.parent, entries)

    def test_appending_notes_and_later_adding_code(self):
        temp_parent = catalog.ROOT / "tmp"
        temp_parent.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=temp_parent) as work:
            root = Path(work)
            (root / "2026").mkdir()
            practice = root / "2026/README.md"
            practice.write_text("# 数组\n1. 704 二分查找\n", encoding="utf-8")
            path = "leetcode/editor/cn/p0768/solution.go"
            (root / path).parent.mkdir(parents=True)
            (root / path).write_text("package p0768\nfunc solve() {}\n", encoding="utf-8")
            (root / "catalog.config.json").write_text(json.dumps({
                "repository": "https://example.com/notes", "branch": "master"
            }), encoding="utf-8")
            (root / "leetcode/editor/cn/all.json").write_text(json.dumps([
                {"questionId": str(internal), "frontendQuestionId": str(frontend), "title": title,
                 "titleSlug": slug, "level": 2}
                for internal, frontend, title, slug in [
                    (792, 704, "二分查找", "binary-search"), (768, 763, "划分字母区间", "partition-labels")
                ]
            ]), encoding="utf-8")
            paths = ["2026/README.md"]
            self.assertFalse(handbook.build_handbook(root, paths + [path])["sources"])
            with practice.open("a", encoding="utf-8") as stream:
                stream.write("# 新章\n1. 763 划分字母区间\n2. 763 划分字母区间：换一种理解\n")
            self.assertFalse(handbook.build_handbook(root, paths)["sources"])
            updated = handbook.build_handbook(root, paths + [path])
            self.assertEqual(updated["sources"], {"763": [{"kind": "current", "path": path}]})
            self.assertEqual([s["title"] for s in updated["sections"]], ["数组", "新章"])
            self.assertEqual([(e["id"], e["line"], e["note"]) for e in updated["sections"][1]["entries"]],
                             [("763", 4, ""), ("763", 5, "换一种理解")])

    def test_section_links_duplicates_and_fenced_content(self):
        route = list(handbook.sections("""# 目录约定
# [top 100](https://example.com/list)
[阅读](https://example.com/book)
1. 1 两数相加
   ```go
2. 代码里的编号
# 代码里的标题
   ```
# top 100
1. 1 两数相加: TODO"""))
        self.assertEqual([section["title"] for section in route], ["top 100", "top 100"])
        self.assertEqual(route[0]["links"], [
            {"title": "top 100", "url": "https://example.com/list"},
            {"title": "阅读", "url": "https://example.com/book"},
        ])
        self.assertEqual([item[0] for section in route for item in section["entries"]], [4, 10])
        self.assertIn("# 代码里的标题", route[0]["entries"][0][2])

    def test_matching_and_note_preservation(self):
        records = [{"questionId": i, "frontendQuestionId": i, "title": title} for i, title in [
            ("53", "最大子序和"),
            ("58", "最后一个单词的长度"), ("110", "平衡二叉树"),
            ("剑指 Offer 55 - II", "平衡二叉树"), ("738", "单调递增的数字"),
        ]]
        _, frontend, _, titles = catalog.metadata_indexes(records)
        custom = {"卡码网 58": {"title": "区间和"}, "卡码网 44": {"title": "开发商购买土地"}}

        def parse(raw, *body):
            return handbook.entry(7, raw, body, frontend, titles, custom)

        self.assertEqual(parse("58 区间和")["id"], "卡码网 58")
        self.assertEqual(parse("开发商购买土地")["id"], "卡码网 44")
        self.assertEqual(parse("58 最后一个单词的长度")["id"], "58")
        self.assertEqual(parse("53 最大子数组和")["id"], parse("53 最大子序和")["id"])
        self.assertEqual(parse("58 完全不同")["kind"], "unresolved")
        self.assertEqual(parse("平衡二叉树")["kind"], "unresolved")
        self.assertEqual(parse("二叉树的递归遍历-栈实现")["kind"], "concept")
        self.assertEqual(parse("95888 新题")["title"], "95888 新题")
        self.assertEqual(parse("738 从低位到高位循环遍历 n")["note"], "从低位到高位循环遍历 n")
        self.assertEqual(parse("58 最后一个单词的长度")["note"], "")
        self.assertEqual(parse("数组：58.最后一个单词的长度: TODO")["note"], "TODO")
        self.assertEqual(parse("新题: 保留：原文", "    - A", "      - B")["note"], "保留：原文\n- A\n  - B")

    def test_route_scope_and_source_locations(self):
        data = handbook.build_handbook(catalog.ROOT)
        lines = catalog.read(catalog.ROOT, "2026/README.md").splitlines()
        items = [item for section in data["sections"] for item in section["entries"]]
        self.assertEqual(len(items), len(list(catalog.note_entries("\n".join(lines)))))
        self.assertTrue(all(lines[item["line"] - 1].split(".", 1)[0].isdigit() for item in items))
        self.assertLessEqual(set(data["sources"]), {item["id"] for item in items if item["kind"] == "problem"})
        # Match executable lines in order, including both continue branches in 322.
        anchors = {
            "148": ("if left.Val <= right.Val {", "current.Next = left", "left = left.Next",
                    "current.Next = right", "right = right.Next", "if left != nil {",
                    "current.Next = left", "current.Next = right"),
            "518": ("dp[0] = 1", "for _, coin := range coins {", "for i := coin; i <= amount; i++ {",
                    "if dp[i-coin] == 0 {", "continue", "dp[i] += dp[i-coin]"),
            "377": ("dp[0] = 1", "for i := 1; i <= target; i++ {", "for _, num := range nums {",
                    "if i < num {", "continue", "dp[i] += dp[i-num]"),
            "322": ("if amount == 0 {", "return 0", "dp := make([]int, amount+1)", "dp[0] = 0",
                    "for i := 1; i <= amount; i++ {", "for _, coin := range coins {",
                    "if coin > i {", "continue", "if i != coin && dp[i-coin] == 0 {", "continue",
                    "if dp[i] == 0 {", "dp[i] = dp[i-coin] + 1", "} else {",
                    "dp[i] = min(dp[i], dp[i-coin]+1)", "if dp[amount] == 0 {", "return -1",
                    "return dp[amount]"),
        }
        self.assertEqual(set(data["snippets"]), set(anchors), "示例函数缺失，请核对手册讲解和代码")
        for identity, snippet in data["snippets"].items():
            remaining = [line.partition("//")[0].strip() for line in snippet["code"].splitlines()]
            for anchor in anchors[identity]:
                self.assertIn(anchor, remaining, f"{identity} 实现已变化，请核对手册讲解")
                remaining = remaining[remaining.index(anchor) + 1:]
            source = catalog.read(catalog.ROOT, snippet["path"]).splitlines()
            start = snippet["line"] - 1
            code = snippet["code"].splitlines()
            self.assertEqual(code, source[start:start + len(code)])
            self.assertTrue(code[0].startswith("func " + handbook.FUNCTIONS[identity] + "("))
            self.assertEqual(code[-1], "}")


if __name__ == "__main__":
    unittest.main()
