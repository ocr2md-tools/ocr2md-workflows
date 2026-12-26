// Zero-dependency shared core for OCR2MD local MCP server.
// Matches theme/script.js behavior for page range validation, PII redaction, formatting, and Obsidian ZIP packaging.

export function parsePageRangeStrict(spec, total) {
  const maxTotal = Math.max(0, parseInt(total, 10) || 0);
  const raw = String(spec == null ? "" : spec).trim().toLowerCase();
  const exampleHint = maxTotal > 0 ? `1-${Math.min(maxTotal, 5)}` : "1";
  const baseErr = maxTotal === 1
    ? "This document has 1 page. Enter 1 or all."
    : `This document has ${maxTotal} pages. Enter a range such as ${exampleHint} or all.`;

  if (maxTotal <= 0) return { ok: false, pages: [], normalized: raw, error: "No pages supplied." };
  if (!raw || raw === "all") {
    return { ok: true, pages: Array.from({ length: maxTotal }, (_, i) => i + 1), normalized: "all", error: "" };
  }

  const set = new Set();
  for (const part of raw.split(",")) {
    const token = part.trim();
    if (!token) return { ok: false, pages: [], normalized: raw, error: baseErr };
    const m = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) {
      const a = parseInt(m[1], 10);
      const b = parseInt(m[2], 10);
      if (a < 1 || b < 1 || a > maxTotal || b > maxTotal || a > b) {
        return { ok: false, pages: [], normalized: raw, error: baseErr };
      }
      for (let k = a; k <= b; k++) set.add(k);
    } else if (/^\d+$/.test(token)) {
      const n = parseInt(token, 10);
      if (n < 1 || n > maxTotal) return { ok: false, pages: [], normalized: raw, error: baseErr };
      set.add(n);
    } else {
      return { ok: false, pages: [], normalized: raw, error: baseErr };
    }
  }
  const pages = Array.from(set).sort((x, y) => x - y);
  return pages.length ? { ok: true, pages, normalized: raw, error: "" } : { ok: false, pages: [], normalized: raw, error: baseErr };
}

function luhnCheck(numStr) {
  const digits = numStr.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = parseInt(digits.charAt(i), 10);
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function redactPii(text, opts = {}) {
  let out = String(text == null ? "" : text);
  const counts = { email: 0, phone: 0, id: 0, card: 0, ip: 0, custom: 0 };

  if (opts.customTerms) {
    const terms = String(opts.customTerms).split(/[,，]/).map((t) => t.trim()).filter(Boolean);
    for (const term of terms) {
      const re = new RegExp(escapeRegExp(term), "gi");
      out = out.replace(re, () => { counts.custom++; return "[REDACTED]"; });
    }
  }
  if (opts.email !== false) {
    out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, () => { counts.email++; return "[REDACTED_EMAIL]"; });
  }
  if (opts.card !== false) {
    out = out.replace(/\b(?:\d[ -]*?){13,19}\b/g, (m) => {
      if (luhnCheck(m)) { counts.card++; return "[REDACTED_CARD]"; }
      return m;
    });
  }
  if (opts.id !== false) {
    out = out.replace(/\b\d{3}-\d{2}-\d{4}\b/g, () => { counts.id++; return "[REDACTED_ID]"; });
    out = out.replace(/\b\d{17}[\dXx]\b/g, () => { counts.id++; return "[REDACTED_ID]"; });
  }
  if (opts.phone !== false) {
    out = out.replace(/(?:\+?\d{1,3}[\s.-])?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])\d{3,4}[\s.-]\d{4}\b/g, () => { counts.phone++; return "[REDACTED_PHONE]"; });
    out = out.replace(/\b1[3-9]\d{9}\b/g, () => { counts.phone++; return "[REDACTED_PHONE]"; });
  }
  if (opts.ip !== false) {
    out = out.replace(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, () => { counts.ip++; return "[REDACTED_IP]"; });
  }
  const totalHits = counts.email + counts.phone + counts.id + counts.card + counts.ip + counts.custom;
  return { text: out, totalHits, counts };
}

const LATEX_ESC_MAP = {
  "\\": "\\textbackslash{}",
  "%": "\\%",
  "&": "\\&",
  "#": "\\#",
  "_": "\\_",
  "{": "\\{",
  "}": "\\}",
  "$": "\\$",
  "~": "\\textasciitilde{}",
  "^": "\\textasciicircum{}"
};

function toLatexEsc(str) {
  return String(str == null ? "" : str).replace(/[\\&%#_{}$~^]/g, (ch) => LATEX_ESC_MAP[ch]);
}

export function formatPages(pages, opts = {}) {
  const mode = opts.mode || "markdown";
  const rangeRes = parsePageRangeStrict(opts.pageRange || "all", pages.length);
  if (!rangeRes.ok) {
    return { ok: false, error: rangeRes.error };
  }
  const selected = rangeRes.pages.map((p) => ({ pageNum: p, text: String(pages[p - 1] ?? "") }));
  const tablesCsv = [];
  const blocks = [];

  for (let i = 0; i < selected.length; i++) {
    const pg = selected[i];
    const lines = pg.text.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) {
      blocks.push(mode === "latex"
        ? `% Page ${pg.pageNum}: No selectable text layer.`
        : `> **Note (Page ${pg.pageNum}):** No text supplied.`);
      continue;
    }
    const pageOut = [];
    for (const line of lines) {
      if (opts.stripPageNumbers && /^(page\s*)?\d+(\s*of\s*\d+)?$/i.test(line)) continue;
      if (/\t|\s{2,}/.test(line) && line.split(/\t|\s{2,}/).filter(Boolean).length >= 2) {
        const cols = line.split(/\t|\s{2,}/).map((c) => c.trim()).filter(Boolean);
        tablesCsv.push(cols.map((c) => `"${c.replace(/"/g, '""')}"`).join(","));
        pageOut.push(mode === "latex"
          ? `${cols.map(toLatexEsc).join(" & ")} \\\\`
          : `| ${cols.map((c) => c.replace(/\|/g, "\\|")).join(" | ")} |`);
      } else {
        pageOut.push(mode === "latex" ? toLatexEsc(line) : line);
      }
    }
    if (opts.pageBreaks && i > 0) blocks.push(mode === "latex" ? "\\newpage" : "---");
    blocks.push(pageOut.join("\n"));
  }

  let output = mode === "csv" ? tablesCsv.join("\n") : blocks.join("\n\n");
  let pii = { totalHits: 0, counts: {} };
  if (opts.redactPii) {
    const r = redactPii(output, { customTerms: opts.customTerms || "" });
    output = r.text;
    pii = { totalHits: r.totalHits, counts: r.counts };
  }

  return {
    ok: true,
    mode,
    selectedPages: rangeRes.pages,
    output,
    tablesCsv: tablesCsv.join("\n"),
    piiRedacted: pii.totalHits,
    piiCounts: pii.counts
  };
}

export function normalizeTagsUnicode(rawTags) {
  const seen = new Set();
  const out = [];
  for (const part of String(rawTags || "").split(/[,，]/)) {
    const cleaned = part
      .trim()
      .replace(/^#+/, "")
      .replace(/[^\p{L}\p{N}/_-]+/gu, "-")
      .replace(/-+/g, "-")
      .replace(/^[-/]+|[-/]+$/g, "");
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out.length ? out : ["pdf"];
}

let crcTable = null;
function crc32(bytes) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      crcTable[i] = c >>> 0;
    }
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

export function buildZipBytes(entries) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(String(entry.name || "file.txt").replace(/^\/+/, ""));
    const dataBytes = entry.data instanceof Uint8Array ? entry.data : enc.encode(String(entry.data ?? ""));
    const crc = crc32(dataBytes);

    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034B50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lfh.set(nameBytes, 30);
    localParts.push(lfh, dataBytes);

    const cfh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cfh.buffer);
    cv.setUint32(0, 0x02014B50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cfh.set(nameBytes, 46);
    centralParts.push(cfh);

    offset += lfh.length + dataBytes.length;
  }

  const cdSize = centralParts.reduce((a, x) => a + x.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054B50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + cdSize + eocd.length);
  let pos = 0;
  for (const p of localParts) { out.set(p, pos); pos += p.length; }
  for (const p of centralParts) { out.set(p, pos); pos += p.length; }
  out.set(eocd, pos);
  return out;
}

export function buildObsidianZip(args = {}) {
  const rawTitle = String(args.title || "Imported Note").trim() || "Imported Note";
  const safeName = rawTitle.replace(/[\\/:*?"<>|#^[\]]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 72) || "Imported Note";
  const tags = normalizeTagsUnicode(args.tags || "pdf, obsidian");
  const today = new Date().toISOString().slice(0, 10);
  const yaml = [
    "---",
    `title: "${rawTitle.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`,
    `created: ${today}`,
    "tags:",
    ...tags.map((t) => `  - ${t}`),
    "status: inbox",
    "---"
  ].join("\n");

  let body = String(args.markdown || "").trim();
  let piiRedacted = 0;
  if (args.redactPii) {
    const r = redactPii(body, { customTerms: args.customTerms || "" });
    body = r.text;
    piiRedacted = r.totalHits;
  }

  const entries = [];
  const links = [];
  if (Array.isArray(args.assets)) {
    for (const asset of args.assets) {
      if (!asset || !asset.name) continue;
      const cleanRel = `assets/${String(asset.name).replace(/^.*[\\/]/, "").replace(/[^\p{L}\p{N}._-]+/gu, "-")}`;
      const bytes = asset.base64
        ? Uint8Array.from(Buffer.from(asset.base64, "base64"))
        : new TextEncoder().encode(String(asset.text || ""));
      entries.push({ name: cleanRel, data: bytes });
      links.push(`![[${cleanRel}]]`);
    }
  }

  const noteMd = `${yaml}\n\n${body}${links.length ? `\n\n## Assets\n\n${links.join("\n\n")}\n` : "\n"}`;
  entries.unshift({ name: `${safeName}.md`, data: noteMd });

  const zipBytes = buildZipBytes(entries);
  return {
    ok: true,
    filename: `${safeName}-obsidian.zip`,
    fileCount: entries.length,
    files: entries.map((e) => e.name),
    tags,
    piiRedacted,
    byteLength: zipBytes.byteLength,
    zipBase64: Buffer.from(zipBytes).toString("base64")
  };
}
