"""Check Pages packaging independently of the offline catalog generator."""

import hashlib
import json
from pathlib import Path
import re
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

    def test_lazy_notebook_follows_declared_order_and_fingerprints(self):
        index = self.source / "index.html"
        names = ["route.js", "model.js", "lessons.js", "transfer.js", "book.js"]
        tag = '<section id="notebook" hidden\n data-style="book.css" data-scripts="' + " ".join(names) + '"></section>'
        index.write_text(index.read_text() + tag)
        directory = self.source / "handbook"
        redirect = '<script>location.replace("../index.html" + location.hash)</script>'
        (directory / "index.html").write_text(redirect)
        style = directory / "book.css"
        style.write_text(".lesson { color: blue }")
        for name in names[1:]:
            (directory / name).write_text(f"(run)() // {name}")

        def check():
            catalog, _ = self.build()
            js = "\n;\n".join((directory / name).read_text() for name in names) + "\n"
            script_name = "book-" + hashlib.sha256(js.encode()).hexdigest()[:16] + ".js"
            style_name = "book-" + hashlib.sha256(style.read_bytes()).hexdigest()[:16] + ".css"
            output = self.site / "handbook"
            html = (self.site / "index.html").read_text()
            self.assertIn(tag.replace("book.css", style_name).replace(" ".join(names), script_name), html)
            self.assertEqual((output / script_name).read_text(), js)
            self.assertEqual((output / style_name).read_bytes(), style.read_bytes())
            for text in (html, catalog.read_text()):
                self.assertNotIn("(run)()", text)
                self.assertNotIn(style.read_text(), text)
                self.assertNotIn("window.HANDBOOK_2026", text)
            self.assertEqual((output / "index.html").read_text(), redirect)
            for name in names + ["book.css"]:
                self.assertEqual((output / name).read_bytes(), (directory / name).read_bytes())
            self.assertIn(tag, index.read_text())
            return script_name, style_name

        script, css = check()
        style.write_text(".lesson { color: orange }")
        same_script, new_css = check()
        self.assertEqual(same_script, script)
        self.assertNotEqual(new_css, css)
        (directory / "lessons.js").write_text("(run)() // updated lesson")
        new_script, same_css = check()
        self.assertNotEqual(new_script, script)
        self.assertEqual(same_css, new_css)

    def test_notebook_requires_local_asset_names(self):
        index = self.source / "index.html"
        index.write_text(index.read_text() + '<section id="notebook" data-style="book.css" '
                         'data-scripts="../app.js"></section>')
        with self.assertRaisesRegex(ValueError, "notebook"):
            self.build()

    def test_studies_do_not_expand_the_initial_catalog_or_book_bundle(self):
        directory = self.source / "handbook"
        (directory / "book.css").write_text("#notebook {color:blue}")
        (directory / "studies.css").write_text("#studies {color:red}")
        (directory / "study-data.js").write_text("window.HANDBOOK_STUDIES = {key: '仅专题正文'};")
        (directory / "studies.js").write_text("window.mountStudies = function () {};")
        index = self.source / "index.html"
        index.write_text(index.read_text() + '<section id="notebook" data-style="book.css" '
                         'data-scripts="route.js" data-study-style="studies.css" '
                         'data-study-scripts="study-data.js studies.js"></section>')
        catalog, _ = self.build()
        html = (self.site / "index.html").read_text()
        book, = (self.site / "handbook").glob("book-*.js")
        name = re.search(r'data-study-scripts="(study-[a-f0-9]{16}\.js)"', html)[1]
        bundle = (self.site / "handbook" / name).read_text()
        self.assertIn("仅专题正文", bundle)
        self.assertIn("mountStudies", bundle)
        for text in (html, catalog.read_text(), book.read_text()):
            self.assertNotIn("仅专题正文", text)
        (directory / "study-data.js").write_text("window.HANDBOOK_STUDIES = {};")
        self.build()
        self.assertTrue(book.exists())
        self.assertFalse((self.site / "handbook" / name).exists())

    def test_direct_visit_can_read_the_intro_before_the_bundle_arrives(self):
        index = self.source / "index.html"
        index.write_text(index.read_text() + '<section id="notebook" hidden data-style="book.css" '
                         'data-scripts="route.js"><!-- lesson:intro --></section>')
        directory = self.source / "handbook"
        (directory / "book.css").write_text("#notebook { color: blue }")
        intro = '<header data-intro="coins">\n<h1>组合与顺序</h1>\n<p>先看用量。</p></header>'
        (directory / "articles.html").write_text('<article>' + intro + '<p>正文与演示</p></article>')
        self.build()
        html = (self.site / "index.html").read_text()
        self.assertIn(intro, html)
        self.assertNotIn('正文与演示', html)
        self.assertNotIn(intro, index.read_text())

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
