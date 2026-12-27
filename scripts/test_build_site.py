"""Check Pages packaging independently of the offline catalog generator."""

import json
from pathlib import Path
import tempfile
import unittest

from build_site import build_site


class BuildSiteTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.source = Path(work.name) / "explorer"
        self.site = Path(work.name) / "pages"
        self.source.mkdir()
        (self.source / "index.html").write_text("""<link rel="stylesheet" href="style.css">
<!-- catalog:start -->
<script src="vendor/highlight/highlight.min.js"></script>
<script src="data.js"></script>
<!-- catalog:end -->
<main></main>""", encoding="utf-8")
        (self.source / "style.css").write_text("body { color: red }", encoding="utf-8")
        for name in ("learning-paths.js", "study-model.js", "assets.js", "app.js"):
            path = self.source / name
            path.parent.mkdir(exist_ok=True)
            path.write_text(f"// {name}", encoding="utf-8")
        (self.source / "handbook").mkdir()
        (self.source / "handbook/route.js").write_text(
            'window.HANDBOOK_2026 = {"sources":{"1":[]}};', encoding="utf-8")
        self.data = {"schemaVersion": 1, "unindexed": ["other.go"], "problems": [
            {"id": "1", "statement": {"text": "题面 </script>"}, "practiceOrder": 4,
             "notes": [{"text": "思路 </ScRiPt>"}], "sources": [
                 {"path": "new.go", "tests": ["new_test.go"], "code": "first </script>"},
                 {"path": "old.go", "tests": [], "code": "second"}]},
            {"id": "剑指 Offer 03/1", "notes": [], "sources": [{"path": "alt.go", "code": "third"}]},
        ]}

    def build(self):
        raw = "// Generated\nwindow.LEETCODE_DATA = " + json.dumps(self.data) + ";\n"
        (self.source / "data.js").write_text(raw, encoding="utf-8")
        build_site(self.source, self.site)
        self.assertEqual((self.site / "data.js").read_text(encoding="utf-8"), raw)
        bundle, = self.site.glob("catalog-*.js")
        js = bundle.read_text(encoding="utf-8")
        self.assertNotIn("</script", js.lower())
        data = json.loads(js.splitlines()[0].removeprefix("window.LEETCODE_DATA = ").removesuffix(";"))
        return bundle, data

    def test_round_trip_and_startup(self):
        bundle, data = self.build()
        html = (self.site / "index.html").read_text(encoding="utf-8")
        self.assertEqual(html, f"""<style>
body {{ color: red }}
</style>
<script defer src="{bundle.name}" onerror="catalogFailed()"></script>
<main></main>""")
        self.assertTrue((self.site / "handbook/route.js").is_file())
        self.assertEqual(data.pop("handbookIds"), ["1"])
        self.assertFalse((self.source / "details").exists())
        self.assertIn("data.js", (self.source / "index.html").read_text(encoding="utf-8"))
        parts = bundle.read_text(encoding="utf-8").strip().split("\n;\n")
        self.assertEqual(parts[1:], ["// learning-paths.js", "// study-model.js", "// assets.js", "// app.js"])
        for problem in data["problems"]:
            url = problem.pop("detailUrl")
            self.assertRegex(url, r"^details/[0-9a-f]{16}\.js$")
            raw = (self.site / url).read_text(encoding="utf-8").strip()
            self.assertNotIn("</script", raw.lower())
            detail = json.loads(raw.removeprefix("window.registerProblemDetail(").removesuffix(");"))
            self.assertEqual(detail["id"], problem["id"])
            self.assertNotIn("statement", problem)
            if "statement" in detail:
                problem["statement"] = detail["statement"]
            for source, code in zip(problem["sources"], detail["codes"], strict=True):
                self.assertNotIn("code", source)
                source["code"] = code
        self.assertEqual(data, self.data)

    def test_lesson_cache_keys_follow_contents_and_keep_navigation(self):
        raw = ('<link rel="stylesheet" href="book.css"><script defer src="../learning-paths.js"></script>'
               '<script defer src="route.js"></script><a href="../index.html#problem=518">518</a>')
        index = self.source / "handbook/index.html"
        index.write_text(raw)
        style = self.source / "handbook/book.css"
        style.write_text("body {}")
        self.build()
        output = self.site / "handbook/index.html"
        first = output.read_text()
        self.assertEqual(first.count("?v="), 3)
        self.assertIn('../index.html#problem=518"', first)
        style.write_text("body {color: red}")
        self.build()
        self.assertNotEqual(first, output.read_text())
        self.assertEqual(first.split("<script")[1:], output.read_text().split("<script")[1:])
        self.assertEqual(index.read_text(), raw)

    def test_rebuild_removes_only_obsolete_hashes(self):
        bundle, data = self.build()
        self.assertEqual(self.build(), (bundle, data))
        self.data["problems"][0]["sources"][0]["code"] += " updated"
        _, updated = self.build()
        self.assertFalse(bundle.exists())
        self.assertFalse((self.site / data["problems"][0]["detailUrl"]).exists())
        self.assertEqual(data["problems"][1], updated["problems"][1])

    def test_protect_source_unmanaged_files_and_last_successful_build(self):
        bundle, _ = self.build()
        for target in (self.source, self.source.parent, self.source / "nested", self.source / "handbook"):
            with self.assertRaises(ValueError):
                build_site(self.source, target)
        other = self.site.parent / "other"
        other.mkdir()
        (other / "file").touch()
        with self.assertRaises(ValueError):
            build_site(self.source, other)
        (self.source / "index.html").write_text("no markers", encoding="utf-8")
        with self.assertRaises(ValueError):
            build_site(self.source, self.site)
        self.assertTrue(bundle.is_file())


if __name__ == "__main__":
    unittest.main()
