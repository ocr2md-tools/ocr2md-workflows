#!/usr/bin/env python3
"""Ensure Obsidian YAML frontmatter keys and clean GFM table spacing on a Markdown file."""

import argparse
import datetime as dt
import re
from pathlib import Path


def normalize_markdown(text: str, title: str, tags: list[str]) -> str:
    # Collapse accidental blank lines between adjacent GFM table rows
    text = re.sub(r"(?m)^(\|[^\n]+\|)\n\n(?=\|[^\n]+\|)", r"\1\n", text)

    if not text.lstrip().startswith("---\n"):
        tag_lines = "\n".join(f"  - {t}" for t in (tags or ["pdf-import"]))
        fm = (
            "---\n"
            f'title: "{title.replace(chr(34), chr(39))}"\n'
            f"imported: {dt.date.today().isoformat()}\n"
            "tags:\n"
            f"{tag_lines}\n"
            "---\n\n"
        )
        text = fm + text.lstrip()
    return text


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Normalize exported Markdown for an Obsidian vault.")
    parser.add_argument("input", type=Path, help="Path to Markdown file")
    parser.add_argument("--out", type=Path, help="Optional output path (defaults to <stem>-obsidian.md)")
    parser.add_argument("--tag", action="append", default=[], help="YAML tag (repeatable)")
    args = parser.parse_args()

    raw = args.input.read_text(encoding="utf-8")
    out_path = args.out or args.input.with_name(f"{args.input.stem}-obsidian.md")
    out_path.write_text(normalize_markdown(raw, args.input.stem, args.tag), encoding="utf-8")
    print(f"Wrote normalized Obsidian note to {out_path}")
