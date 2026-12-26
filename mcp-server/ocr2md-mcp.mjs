#!/usr/bin/env node
// Lightweight zero-dependency local MCP Server (stdio JSON-RPC 2.0) for OCR2MD.
// Does NOT make network requests, does NOT write files to disk, does NOT require credentials.

import { formatPages, redactPii, buildObsidianZip } from "./core.mjs";

const SERVER_INFO = { name: "ocr2md-local-mcp", version: "0.1.0-m1" };
const PROTOCOL_VERSION = "2024-11-05";

const TOOLS = [
  {
    name: "ocr2md_format_pages",
    description: "Convert an array of extracted page texts into clean Markdown, LaTeX, or CSV locally with strict page range validation and optional PII redaction.",
    inputSchema: {
      type: "object",
      properties: {
        pages: { type: "array", items: { type: "string" }, description: "Ordered page text strings (index 0 = page 1)." },
        mode: { type: "string", enum: ["markdown", "latex", "csv"], default: "markdown" },
        pageRange: { type: "string", default: "all", description: "e.g. 'all', '1-3', or '2,4'." },
        stripPageNumbers: { type: "boolean", default: true },
        pageBreaks: { type: "boolean", default: false },
        redactPii: { type: "boolean", default: false },
        customTerms: { type: "string", default: "" }
      },
      required: ["pages"]
    }
  },
  {
    name: "ocr2md_redact_pii",
    description: "Locally redact emails, phone numbers, US SSN / PRC ID numbers, Luhn-valid payment cards, IPv4 addresses, and custom sensitive terms before sending text to an AI assistant.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string" },
        customTerms: { type: "string", default: "", description: "Comma-separated extra terms to replace with [REDACTED]." },
        email: { type: "boolean", default: true },
        phone: { type: "boolean", default: true },
        id: { type: "boolean", default: true },
        card: { type: "boolean", default: true },
        ip: { type: "boolean", default: true }
      },
      required: ["text"]
    }
  },
  {
    name: "ocr2md_build_obsidian_zip",
    description: "Package Markdown, YAML Properties with Unicode tags, and optional assets into a base64-encoded standard .zip archive (in memory; no disk writes).",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        markdown: { type: "string" },
        tags: { type: "string", default: "pdf, obsidian", description: "Comma-separated tags; Chinese/Unicode supported and deduplicated." },
        redactPii: { type: "boolean", default: false },
        customTerms: { type: "string", default: "" },
        assets: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              base64: { type: "string" },
              text: { type: "string" }
            },
            required: ["name"]
          }
        }
      },
      required: ["title", "markdown"]
    }
  }
];

function sendMessage(msg, useContentLength) {
  const payload = JSON.stringify(msg);
  if (useContentLength) {
    const byteLen = Buffer.byteLength(payload, "utf8");
    process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${payload}`);
  } else {
    process.stdout.write(`${payload}\n`);
  }
}

function handleRequest(req, useContentLength) {
  const { id, method, params } = req || {};
  if (method === "notifications/initialized" || id === undefined || id === null) {
    return;
  }
  if (method === "initialize") {
    return sendMessage({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO
      }
    }, useContentLength);
  }
  if (method === "ping") {
    return sendMessage({ jsonrpc: "2.0", id, result: {} }, useContentLength);
  }
  if (method === "tools/list") {
    return sendMessage({ jsonrpc: "2.0", id, result: { tools: TOOLS } }, useContentLength);
  }
  if (method === "tools/call") {
    const toolName = params && params.name;
    const args = (params && params.arguments) || {};
    try {
      let data;
      if (toolName === "ocr2md_format_pages") {
        data = formatPages(Array.isArray(args.pages) ? args.pages : [], args);
        if (!data.ok) {
          return sendMessage({
            jsonrpc: "2.0",
            id,
            result: { isError: true, content: [{ type: "text", text: JSON.stringify(data) }] }
          }, useContentLength);
        }
      } else if (toolName === "ocr2md_redact_pii") {
        data = redactPii(args.text || "", args);
      } else if (toolName === "ocr2md_build_obsidian_zip") {
        data = buildObsidianZip(args);
      } else {
        return sendMessage({
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Unknown tool: ${toolName}` }
        }, useContentLength);
      }
      return sendMessage({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: JSON.stringify(data) }] }
      }, useContentLength);
    } catch (err) {
      return sendMessage({
        jsonrpc: "2.0",
        id,
        result: { isError: true, content: [{ type: "text", text: String(err && err.message ? err.message : err) }] }
      }, useContentLength);
    }
  }
  return sendMessage({
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` }
  }, useContentLength);
}

let buffer = Buffer.alloc(0);
process.stdin.on("data", (chunk) => {
  buffer = Buffer.concat([buffer, chunk]);
  while (buffer.length > 0) {
    const str = buffer.toString("utf8");
    const clMatch = str.match(/^Content-Length:\s*(\d+)\r?\n\r?\n/i);
    if (clMatch) {
      const headerBytes = Buffer.byteLength(clMatch[0], "utf8");
      const contentBytes = parseInt(clMatch[1], 10);
      if (buffer.length < headerBytes + contentBytes) break;
      const body = buffer.slice(headerBytes, headerBytes + contentBytes).toString("utf8");
      buffer = buffer.slice(headerBytes + contentBytes);
      try { handleRequest(JSON.parse(body), true); } catch {}
      continue;
    }
    const nl = buffer.indexOf(10); // \n
    if (nl === -1) break;
    const line = buffer.slice(0, nl).toString("utf8").trim();
    buffer = buffer.slice(nl + 1);
    if (!line) continue;
    try { handleRequest(JSON.parse(line), false); } catch {}
  }
});
