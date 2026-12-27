# OCR2MD Workflows — Local PDF-to-Markdown, Obsidian, LaTeX & MCP Utilities

[![Glama MCP server](https://glama.ai/mcp/servers/ocr2md-tools/ocr2md-workflows/badges/score.svg)](https://glama.ai/mcp/servers/ocr2md-tools/ocr2md-workflows)

Companion scripts, workflow checklists, sample files, and a zero-dependency local MCP server for **[OCR2MD](https://ocr2md.com/)** — a free, privacy-first browser workbench that converts digital PDFs locally on `pdf.js` and offers optional browser-local WASM OCR (`Tesseract.js`) for short scanned documents.

## Browser-Local Tools (Zero File Uploads, No Signup)

Every converter below runs strictly inside your browser without uploading PDFs to external servers:

| Workflow | Tool Page | Best For |
| --- | --- | --- |
| **Full Document → Markdown** | [PDF to Markdown Converter](https://ocr2md.com/) | Headings (`#`/`##`/`###`), GFM tables, lists, CMap CJK decoding, side-by-side page preview, local PII redaction, and optional local WASM OCR for short scans |
| **Tables → GFM / CSV / TSV** | [PDF Table to Markdown](https://ocr2md.com/pdf-table-to-markdown) | Financial reports, specs, and invoices with per-table selection (preserved across option toggles) & column-gap sensitivity |
| **Papers & Books → Vault Notes** | [PDF to Obsidian](https://ocr2md.com/pdf-to-obsidian) | YAML frontmatter with Unicode-safe deduplicated tags, callouts, shifted headings (`H1 → H2`), and one-click `.zip` bundle export with page snapshots |
| **Academic Text → TeX Source** | [PDF to LaTeX](https://ocr2md.com/pdf-to-latex) | Clean `\section` structure, `itemize`/`enumerate` lists, and escaped `tabular` environments |
| **Markdown → Vector PDF** | [Markdown to PDF](https://ocr2md.com/markdown-to-pdf) | Reverse local export with GFM tables, Obsidian callouts, code blocks, Unicode `<title>` preservation, draft-replace undo, and KaTeX math |

## Honest Boundary: Browser-Local vs. Batch Vision OCR

- **Digital text PDFs**: Parsed instantaneously in local browser memory with zero API cost.
- **Short scanned PDFs**: Handled directly in the browser via optional lazy-loaded `Tesseract.js` WASM OCR (`eng` and `chi_sim+eng`, default 5 pages per click, max 10 per run) with zero file uploads.
- **Large scanned batches, handwriting, or complex rasterized formulas**: Managed Vision OCR APIs or self-hosted Python pipelines are faster and more accurate than browser CPU memory.

Guides and comparisons:

- Browse all tutorials & benchmarks: [Document Parsing & OCR Guides](https://ocr2md.com/blog)
- Estimate managed vs. self-hosted OCR costs: [AI OCR Guide & Cost Calculator](https://ocr2md.com/ai-ocr)
- Run open-source MIT OCR locally in Python: [IBM Docling Setup Guide](https://ocr2md.com/docling-guide)
- Compare Vision OCR pricing & inputs: [Mistral OCR vs DeepSeek-OCR 2](https://ocr2md.com/mistral-ocr-vs-deepseek-ocr)

## Included Local Helper Scripts & MCP Server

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

### 3. Lightweight Local MCP Server (`mcp-server/`)

Zero-dependency, in-memory `stdio` MCP server (JSON-RPC 2.0, Node.js `>= 18`, no network access or arbitrary disk writes) exposing:

- `ocr2md_format_pages` — Clean Markdown / LaTeX / CSV formatting with strict page range validation and optional PII redaction.
- `ocr2md_redact_pii` — Local redaction for emails, phones, SSN/PRC IDs, Luhn-checked payment cards, IPv4 addresses, and custom terms.
- `ocr2md_build_obsidian_zip` — In-memory `.zip` archive builder with Unicode YAML tags and optional attachments.

See [`mcp-server/README.md`](mcp-server/README.md) for tool schemas and client configuration.

## License

MIT
