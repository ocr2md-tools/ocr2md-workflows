# OCR2MD Lightweight Local MCP Server

Zero-dependency, in-memory `stdio` MCP server (JSON-RPC 2.0) providing OCR2MD formatting, PII redaction, and Obsidian ZIP packaging tools for local AI clients.

- **No external dependencies**: Requires only Node.js `>= 18` (standard library only).
- **Private by design**: No network requests, no API keys or credentials, no arbitrary filesystem reads or writes.
- **Protocol support**: Standard newline-delimited JSON and `Content-Length` framed JSON-RPC 2.0 over `stdio` (MCP protocol `2024-11-05`).

## Provided Tools

### 1. `ocr2md_format_pages`
Converts an ordered array of extracted page texts into clean Markdown, LaTeX, or CSV with strict page range validation and optional local PII redaction.

- `pages` (`string[]`, required): Ordered page text strings (`index 0` = page 1).
- `mode` (`"markdown" | "latex" | "csv"`, default `"markdown"`).
- `pageRange` (`string`, default `"all"`): e.g. `"all"`, `"1-3"`, or `"2,4"`.
- `stripPageNumbers` (`boolean`, default `true`).
- `pageBreaks` (`boolean`, default `false`).
- `redactPii` (`boolean`, default `false`).
- `customTerms` (`string`, default `""`): Comma-separated extra terms to replace with `[REDACTED]`.

### 2. `ocr2md_redact_pii`
Locally redacts sensitive data before passing text to an LLM or external tool.

- `text` (`string`, required).
- `customTerms` (`string`, default `""`).
- `email` (`boolean`, default `true`).
- `phone` (`boolean`, default `true`).
- `id` (`boolean`, default `true`): US SSN and 18-digit PRC ID patterns.
- `card` (`boolean`, default `true`): Payment card numbers verified with Luhn check.
- `ip` (`boolean`, default `true`): IPv4 addresses.

### 3. `ocr2md_build_obsidian_zip`
Packages Markdown, YAML Properties with Unicode-safe deduplicated tags, and optional attachments into a base64-encoded standard `.zip` archive in memory (no disk writes).

- `title` (`string`, required).
- `markdown` (`string`, required).
- `tags` (`string`, default `"pdf, obsidian"`): Comma-separated tags (Unicode supported and deduplicated).
- `redactPii` (`boolean`, default `false`).
- `customTerms` (`string`, default `""`).
- `assets` (`Array<{ name: string; base64?: string; text?: string }>`, optional).

## Running & Client Configuration

Run directly with Node.js:

```bash
node mcp-server/ocr2md-mcp.mjs
```

Example MCP client entry (update the path to where you cloned this repository):

```json
{
  "mcpServers": {
    "ocr2md-local": {
      "command": "node",
      "args": ["/path/to/ocr2md-workflows/mcp-server/ocr2md-mcp.mjs"]
    }
  }
}
```

## Notes & Scope

- These tools operate on extracted page text arrays and strings rather than parsing raw binary PDFs directly inside Node.js.
- Browser-based PDF parsing, optional local WASM OCR (`Tesseract.js` for short scans), and live side-by-side preview are available free at [ocr2md.com](https://ocr2md.com/).
- See also: [PDF Table to Markdown](https://ocr2md.com/pdf-table-to-markdown) and [PDF to Obsidian](https://ocr2md.com/pdf-to-obsidian).

## License

MIT
