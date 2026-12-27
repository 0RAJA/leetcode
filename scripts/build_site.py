#!/usr/bin/env python3
"""Package the offline explorer for Pages without changing the source files."""

import hashlib
import json
from pathlib import Path
import re
import shutil
import tempfile


ROOT = Path(__file__).resolve().parents[1]
DATA = "window.LEETCODE_DATA = "
STYLESHEET = '<link rel="stylesheet" href="style.css">'
START, END = "<!-- catalog:start -->", "<!-- catalog:end -->"
SCRIPTS = ("learning-paths.js", "study-model.js", "assets.js", "app.js")
MARKER = ".build-site"


def js_value(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")


def write_script(directory, prefix, text):
    content = text.encode("utf-8")
    name = prefix + hashlib.sha256(content).hexdigest()[:16] + ".js"
    (directory / name).write_bytes(content)
    return name


def split_catalog(site):
    raw = (site / "data.js").read_text(encoding="utf-8")
    catalog = json.loads(raw.partition(DATA)[2].strip().removesuffix(";"))
    # A neutral backlink only needs IDs. Keep the handbook itself off the startup path.
    route = site / "handbook/route.js"
    if route.is_file():
        raw = route.read_text(encoding="utf-8")
        handbook = json.loads(raw.partition("window.HANDBOOK_2026 = ")[2].strip().removesuffix(";"))
        catalog["handbookIds"] = sorted(handbook["sources"])
    details = site / "details"
    details.mkdir()
    for problem in catalog["problems"]:
        detail = {"id": problem["id"]}
        if "statement" in problem:
            detail["statement"] = problem.pop("statement")
        detail["codes"] = [source.pop("code") for source in problem["sources"]]
        name = write_script(details, "", f"window.registerProblemDetail({js_value(detail)});\n")
        problem["detailUrl"] = f"details/{name}"

    parts = [DATA + js_value(catalog) + ";"]
    parts.extend((site / name).read_text(encoding="utf-8") for name in SCRIPTS)
    return write_script(site, "catalog-", "\n;\n".join(parts) + "\n")


def package_index(site):
    index = site / "index.html"
    html = index.read_text(encoding="utf-8")
    if any(html.count(tag) != 1 for tag in (STYLESHEET, START, END)) or html.index(START) > html.index(END):
        raise ValueError("Expected one style.css link and one catalog block in index.html")
    css = (site / "style.css").read_text(encoding="utf-8")
    if "</style" in css.lower():
        raise ValueError("Cannot inline a closing style tag")
    bundle = split_catalog(site)
    script = f'<script defer src="{bundle}" onerror="catalogFailed()"></script>'
    html = html.split(START)[0] + script + html.split(END)[1]
    index.write_text(html.replace(STYLESHEET, f"<style>\n{css}\n</style>"), encoding="utf-8")


def package_handbook(site):
    """The lesson markup and its scripts change together. Bypass stale browser entries on edits."""
    index = site / "handbook/index.html"
    if not index.exists():
        return

    def version(match):
        content = (index.parent / match["name"]).read_bytes()
        return match[0][:-1] + "?v=" + hashlib.sha256(content).hexdigest()[:16] + '"'

    local = r'(?:src|href)="(?P<name>[-\w]+\.(?:js|css)|\.\./learning-paths\.js)"'
    html = re.sub(local, version, index.read_text(encoding="utf-8"))
    index.write_text(html, encoding="utf-8")


def build_site(source: Path, target: Path) -> None:
    if target.is_symlink():
        raise ValueError(f"Refusing to replace symlink {target}")
    source, target = source.resolve(), target.resolve()
    if source.is_relative_to(target) or target.is_relative_to(source):
        raise ValueError("Source and output directories must be separate")
    if target.exists() and any(target.iterdir()) and not (target / MARKER).is_file():
        raise ValueError(f"Refusing to replace unmanaged directory {target}")

    # Finish packaging before replacing a previous build, including any stale hashes.
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as work:
        site = Path(work) / "site"
        shutil.copytree(source, site)
        package_index(site)
        package_handbook(site)
        (site / MARKER).touch()
        if target.exists():
            shutil.rmtree(target)
        site.rename(target)


if __name__ == "__main__":
    build_site(ROOT / "docs/explorer", ROOT / ".cache/pages")
