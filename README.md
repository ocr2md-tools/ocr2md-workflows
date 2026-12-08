# OCR2MD Workflows — Local PDF-to-Markdown, Obsidian & LaTeX Utilities

Companion scripts, workflow checklists, and sample files for **[OCR2MD](https://ocr2md.com/)** — a free, zero-upload browser workbench built on `pdf.js` for converting digital text-layer PDFs locally in your browser.

## Browser-Local Tools (Zero File Uploads, No Signup)

Every converter below runs strictly in local browser memory using the PDF's embedded text layer:

| Workflow | Tool Page | Best For |
| --- | --- | --- |
| **Full Document → Markdown** | [PDF to Markdown Converter](https://ocr2md.com/) | Headings (`#`/`##`/`###`), GFM tables, bullet/numbered lists, hyphen repair, page-number removal |
| **Tables → GFM / CSV / TSV** | [PDF Table to Markdown](https://ocr2md.com/pdf-table-to-markdown) | Financial reports, specs, and invoices with per-table selection & adjustable column-gap sensitivity |
| **Papers & Books → Vault Notes** | [PDF to Obsidian](https://ocr2md.com/pdf-to-obsidian) | Auto-generated YAML frontmatter properties, shifted headings (`H1 → H2`), callouts, and safe filenames |
| **Academic Text → TeX Source** | [PDF to LaTeX](https://ocr2md.com/pdf-to-latex) | Clean `\section` structure, `itemize`/`enumerate` lists, and escaped `tabular` environments |
| **Markdown → Vector PDF** | [Markdown to PDF](https://ocr2md.com/markdown-to-pdf) | Reverse local export with GFM tables, Obsidian callouts, code blocks, and KaTeX math |

## Honest Boundary: Digital Text PDFs vs. Scanned PDFs

Browser-local parsing works only on **digital PDFs with selectable text**. For scanned image-only PDFs, handwriting, or rasterized formulas, you need a Vision OCR engine rather than text-layer extraction.

Use the helper script below to inspect your PDF folder before deciding whether to run local browser conversion or an OCR pipeline:

- Estimate managed vs. self-hosted OCR costs: [AI OCR Guide & Cost Calculator](https://ocr2md.com/ai-ocr)
- Run open-source MIT OCR locally in Python: [IBM Docling Setup Guide](https://ocr2md.com/docling-guide)
- Compare Vision OCR pricing & inputs: [Mistral OCR vs DeepSeek-OCR 2](https://ocr2md.com/mistral-ocr-vs-deepseek-ocr)

## Included Local Helper Scripts

### 1. Pre-flight Text-Layer Scanner (`scripts/check_pdf_text_layer.py`)

Checks a PDF (using `pypdf`) to report which pages have selectable text versus likely scanned images:

```bash
pip install pypdf
python3 scripts/check_pdf_text_layer.py path/to/document.pdf
```

### 2. Obsidian Frontmatter Normalizer (`scripts/normalize_obsidian_md.py`)

Sanitizes filenames, ensures consistent `tags` / `source` YAML frontmatter keys, and checks GFM table row integrity before moving `.md` files into your Obsidian vault:

```bash
python3 scripts/normalize_obsidian_md.py exported-note.md --tag research --tag pdf-notes
```

## License

MIT
