#!/usr/bin/env python3
"""Classify PDF pages as digital text-layer vs. likely scanned image pages."""

import argparse
from pathlib import Path
from pypdf import PdfReader


def inspect_pdf(pdf_path: Path, min_chars: int = 30) -> None:
    reader = PdfReader(str(pdf_path))
    total = len(reader.pages)
    digital_pages = []
    scanned_pages = []

    for idx, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if len(text) >= min_chars:
            digital_pages.append(idx)
        else:
            scanned_pages.append(idx)

    print(f"File: {pdf_path.name} ({total} pages)")
    print(f"  Digital text-layer pages: {len(digital_pages)}/{total}")
    print(f"  Likely scanned/image pages (<{min_chars} chars): {len(scanned_pages)}/{total}")
    if scanned_pages:
        preview = ", ".join(map(str, scanned_pages[:20]))
        suffix = " ..." if len(scanned_pages) > 20 else ""
        print(f"  Scanned page numbers: {preview}{suffix}")
    if not scanned_pages:
        print("  Recommendation: Ready for zero-upload local extraction (https://ocr2md.com/)")
    elif not digital_pages:
        print("  Recommendation: Fully scanned PDF — use Vision OCR / Docling (https://ocr2md.com/docling-guide)")
    else:
        print("  Recommendation: Hybrid PDF — extract digital pages locally and route scanned pages to OCR (https://ocr2md.com/ai-ocr)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Check whether a PDF has a usable text layer.")
    parser.add_argument("pdf", type=Path, help="Path to local PDF file")
    parser.add_argument("--min-chars", type=int, default=30, help="Minimum chars per page to count as text-layer")
    args = parser.parse_args()
    inspect_pdf(args.pdf, min_chars=args.min_chars)
