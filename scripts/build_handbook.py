#!/usr/bin/env python3
"""Generate the offline handbook route from 2026/README.md."""

import argparse
import json
import re
import subprocess
import textwrap
import unicodedata

import build_catalog as catalog


OUTPUT = "docs/explorer/handbook/route.js"
STUDIES = "docs/explorer/handbook/study-data.js"
FUNCTIONS = {"148": "mergeSortedLists", "518": "change", "377": "combinationSum4", "322": "coinChange"}
CONCEPTS = {"二叉树的递归遍历", "二叉树的递归遍历-栈实现"}
# Historical wording in the route differs from the editor's metadata.
ALIASES = {"19": "删除链表的倒数第N个节点", "53": "最大子数组和", "160": "链表相交",
           "238": "除了自身以外数组的乘积", "309": "买卖股票的最佳时机含冷冻期"}


def sections(markdown):
    """Keep occurrences and line numbers, including bare titles and repeated IDs."""
    section = {"title": "刷题笔记", "links": [], "entries": []}
    fence = None
    for line, raw in enumerate(markdown.splitlines(), 1):
        marker = re.match(r"^\s*(`{3,}|~{3,})", raw)
        if marker and not fence:
            fence = marker.group(1)
        elif fence and re.fullmatch(r"\s*" + fence + fence[0] + r"*\s*", raw):
            fence = None
        heading = not fence and re.match(r"^#{1,3}\s+(.+)", raw)
        numbered = not fence and re.match(r"^\d+\.\s+(.+)", raw)
        if heading:
            if section["entries"]:
                yield section
            section = {"title": heading.group(1).strip(), "links": [], "entries": []}
        if numbered:
            section["entries"].append((line, numbered.group(1), []))
        elif not heading and section["entries"]:
            section["entries"][-1][2].append(raw)
        elif not fence:
            link = re.fullmatch(r"\[([^]]+)\]\((https?://\S+)\)", section["title"] if heading else raw.strip())
            if link:
                title, url = link.groups()
                section["links"].append({"title": title, "url": url})
                if heading:
                    section["title"] = title
    if section["entries"]:
        yield section


def key(title):
    return catalog.normalized(unicodedata.normalize("NFKC", title))


def entry(line, raw, body, frontend, titles, custom):
    heading, *rest = re.split(r"[:：]", catalog.entry_heading(raw), maxsplit=1)
    inline = rest[0] if rest else ""
    number = re.match(r"^(?:第)?(\d+)(?:题|[.、\s])[.、\s]*", heading)
    title = heading[number.end():].strip() if number else heading.strip()
    identity = number.group(1) if number else None
    kind = "problem"
    # The catalog also accepts prefixes. Require a full title to avoid e.g. 区间和的个数.
    matches = {i for i in catalog.configured_note_ids(heading, custom, custom)
               if key(title) == key(custom[i]["title"])}
    if matches:
        identity = next(iter(matches)) if len(matches) == 1 else None
    elif identity:
        official = frontend.get(identity, {}).get("title")
        if identity == "738" and official and title.startswith("从低位到高位循环遍历"):
            inline, title = title, official
        elif not title or not official or key(title) not in (key(official), key(ALIASES.get(identity, ""))):
            identity = None
    elif title in CONCEPTS:
        kind = "concept"
        identity = "concept:" + title
    elif len(titles.get(catalog.normalized(title), [])) == 1:
        identity = catalog.entry_identity(title, frontend, titles)
    if not identity:
        kind = "unresolved"
        title = heading.strip()
        identity = "unresolved:" + title
    note = (inline.strip() + "\n" + textwrap.dedent("\n".join(body))).strip()
    return {"id": identity, "title": title, "note": note, "line": line, "kind": kind}


def snippet(root, path, name):
    # gofmt places a top-level function's closing brace at column zero.
    source = catalog.read(root, path)
    match = re.search(r"^func " + name + r"\(.*?^\}$", source, re.MULTILINE | re.DOTALL)
    if match:
        return {"path": path, "line": source.count("\n", 0, match.start()) + 1, "code": match.group()}


def build_handbook(root, paths=None):
    records = catalog.read_json(root, "leetcode/editor/cn/all.json")
    _, frontend, _, titles = catalog.metadata_indexes(records)
    configured = catalog.read_json(root, "catalog.config.json").get("sources", {})
    custom = {row["id"]: row for row in configured.values()}
    route = list(sections(catalog.read(root, "2026/README.md")))
    for section in route:
        section["entries"] = [entry(*item, frontend, titles, custom) for item in section["entries"]]
    ids = {item["id"] for section in route for item in section["entries"] if item["kind"] == "problem"}
    sources, snippets = {}, {}
    for problem in catalog.build_catalog(root, paths)["problems"]:
        identity = problem["id"]
        if identity not in ids:
            continue
        for source in problem["sources"]:
            path = source["path"]
            kind = "current" if source["kind"] == "current" else "legacy"
            sources.setdefault(identity, []).append({"path": path, "kind": kind})
            if kind == "current" and identity in FUNCTIONS and identity not in snippets:
                result = snippet(root, path, FUNCTIONS[identity])
                if result:
                    snippets[identity] = result
    return {"sections": route, "sources": sources, "snippets": snippets}


def collect_studies(directory, entries):
    """Validate authored lessons against public IDs, preserving repeated notes separately."""
    outlines, bodies, covered = [], {}, set()
    valid = {entry["id"] for entry in entries}

    def strings(values, size):
        return isinstance(values, list) and len(values) == size and all(
            isinstance(value, str) and value.strip() for value in values)

    for path in sorted(directory.glob("*.json")):
        lessons = json.loads(path.read_text(encoding="utf-8"))
        for lesson in lessons:
            slug = lesson["key"]
            steps, example = lesson["steps"], lesson["example"]
            if not re.fullmatch(r"[a-z][a-z0-9-]*", slug) or slug in bodies:
                raise ValueError(f"{path}: invalid or duplicate topic {slug}")
            if not (strings([lesson["title"], lesson["group"], lesson["lead"]], 3)
                    and strings(lesson["change"], 2) and strings(lesson["practice"], 3)
                    and len(example) == 2 and strings([example[0]], 1)
                    and len(example[1]) >= 2 and all(strings(row, 2) for row in example[1])
                    and steps and all(strings(step, 2) for step in steps)):
                raise ValueError(f"{path}: incomplete study {slug}")
            ids = [item[0] for item in steps]
            for identity in ids:
                if identity not in valid or identity in covered:
                    raise ValueError(f"{path}: unknown or repeated entry {identity} in {slug}")
                covered.add(identity)
            outlines.append(dict(key=slug, group=lesson["group"], title=lesson["title"], ids=ids))
            bodies[slug] = {k: lesson[k] for k in ("lead", "steps", "example", "change", "practice")}
    return outlines, bodies


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="fail if route.js is stale or missing")
    args = parser.parse_args()
    data = build_handbook(catalog.ROOT)
    items = [item for section in data["sections"] for item in section["entries"]]
    data["studyIndex"], studies = collect_studies(catalog.ROOT / "docs/explorer/handbook/topics", items)
    # Static, authored HTML only. Personal Markdown is escaped separately in the reader.
    data["articles"] = (catalog.ROOT / "docs/explorer/handbook/articles.html").read_text(encoding="utf-8")
    if (catalog.ROOT / ".git").exists():
        revision = subprocess.run(["git", "rev-parse", "--verify", "--quiet", "HEAD"],
                                  cwd=catalog.ROOT, capture_output=True, text=True)
        if revision.returncode == 0:
            data["revision"] = revision.stdout.strip()
            # Line links into HEAD would be misleading for edited or newly staged files.
            changed = subprocess.run(
                ["git", "diff", "--name-only", "-z", "HEAD", "--", "2026/README.md", "leetcode"],
                cwd=catalog.ROOT, check=True, capture_output=True, text=True
            )
            referenced = {"2026/README.md"} | {
                src["path"] for group in data["sources"].values() for src in group
            }
            local = referenced.intersection(changed.stdout.split("\0"))
            if local:
                data["localFiles"] = sorted(local)
    for output, name, value in [(OUTPUT, "HANDBOOK_2026", data), (STUDIES, "HANDBOOK_STUDIES", studies)]:
        payload = json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
        content = f"// Generated by scripts/build_handbook.py; do not edit.\nwindow.{name} = {payload};\n"
        target = catalog.ROOT / output
        if not target.exists() or target.read_bytes() != content.encode():
            if args.check:
                print(f"{output} 缺失或过期，请运行 python3 -B scripts/build_handbook.py")
                return 1
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content.encode())
    print(f"{OUTPUT} · {len(items)} 条路线记录 · {len(data['sources'])} 道题有关联代码")
    print(f"{STUDIES} · {len(studies)} 个分步研读专题")
    for item in items:
        if item["kind"] == "unresolved":
            print(f"2026/README.md:{item['line']} 待核对题号 · {item['title']}")
        elif item["kind"] == "problem" and item["id"] not in data["sources"]:
            print(f"2026/README.md:{item['line']} 未关联代码 · {item['id']} {item['title']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
