// Cloudflare Worker in front of the GitHub Pages site (route jawadk.me/*).
// - Markdown: /<page>.md, Accept: text/markdown (q-values honoured) and /api/md/<path> all return a page's
//   markdown version (built as <page>/index.md). */* and browsers always get HTML.
// - Read catalog: REST under /api/v1/ and an MCP server at /api/mcp, both using tools/agent-tools.js on the
//   catalog the build writes to /data/catalog.json. Public, read-only, rate limited per IP.
// - Every HTML page gets Link headers for agent discovery and a set of security headers.

import { mcpToolList, SERVER, TOOLS, ToolError, toolByName } from "../../tools/agent-tools.js";

const ORIGIN = "https://jawadk.me";
const DESCRIBED_BY = [
  '</llms.txt>; rel="describedby"; type="text/plain"',
  '</llms-full.txt>; rel="describedby"; type="text/plain"',
  '</ai.txt>; rel="describedby"; type="text/plain"',
  '</openapi.json>; rel="service-desc"; type="application/openapi+json"',
  `<${SERVER.docsPath}>; rel="service-doc"; type="text/html"`,
  '</.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
  '</.well-known/mcp/server-card.json>; rel="mcp-server-card"; type="application/json"',
  '</sitemap.xml>; rel="sitemap"; type="application/xml"',
];
// Pages this repo builds markdown for. Other paths (/CircuitVision/, /IBex_intro/ ...) are separate repos.
const MD_PAGES = /^\/(ar\/)?(cv\/(ar\/)?|developers\/|mcp\/|privacy\/|work\/([a-z0-9-]+\/)?)?$/;
const SECURITY = {
  "strict-transport-security": "max-age=31536000",
  "x-content-type-options": "nosniff",
  "x-frame-options": "SAMEORIGIN",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "content-security-policy-report-only":
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://analytics.jawadk.me; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' https://analytics.jawadk.me https://api.github.com; frame-ancestors 'self'",
};
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, HEAD, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-protocol-version, mcp-session-id",
  "access-control-expose-headers": "mcp-protocol-version, x-markdown-tokens, link",
};
const MCP_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const MAX_MCP_BATCH = 20;
const MAX_MCP_BYTES = 64 * 1024;

// ---------- helpers

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
      // IETF RateLimit headers: 60 requests per 60-second window, per IP.
      "ratelimit-policy": '"per-ip";q=60;w=60',
      "x-ratelimit-limit": "60",
      ...CORS,
      ...extra,
    },
  });
const apiError = (code, message, status, extra) => json({ error: { code, message } }, status, extra);

function qOf(accept, type) {
  let best = 0;
  for (const part of accept.split(",")) {
    const [range, ...params] = part.trim().toLowerCase().split(";");
    const q = Number(params.map((p) => p.trim()).find((p) => p.startsWith("q="))?.slice(2) ?? 1);
    const [t, s] = type.split("/");
    if (range === type || range === `${t}/*` || range === "*/*") {
      // Exact matches win over wildcards with the same q.
      best = Math.max(best, range === type ? q + 0.0001 : q);
    }
    if (range === `${t}/${s}`) best = Math.max(best, q + 0.0001);
  }
  return best;
}
// AI agents fetching a page for a person. They get markdown unless they name text/html in Accept.
const AGENT_UA = /\b(Claude-User|Perplexity-User|ChatGPT-User|OAI-SearchBot|Claude-SearchBot|PerplexityBot)\b/i;
// Markdown when text/markdown is preferred over text/html (so */* and browsers get HTML), or for an AI
// agent that accepts any format.
const wantsMarkdown = (req) => {
  const accept = req.headers.get("accept") || "";
  if (AGENT_UA.test(req.headers.get("user-agent") || "") && !/text\/html/i.test(accept)) return true;
  return /text\/markdown/i.test(accept) && qOf(accept, "text/markdown") > qOf(accept, "text/html");
};

let catalogCache;
async function loadCatalog() {
  if (catalogCache && Date.now() - catalogCache.at < 300_000) return catalogCache.data;
  const res = await fetch(`${ORIGIN}${SERVER.catalogPath}`, { cf: { cacheTtl: 300 } });
  if (!res.ok) throw new ToolError("catalog_unavailable", "The portfolio catalog could not be loaded.", 503);
  catalogCache = { at: Date.now(), data: await res.json() };
  return catalogCache.data;
}

async function rateLimited(req, env) {
  if (!env.RATE_LIMIT) return false;
  const { success } = await env.RATE_LIMIT.limit({ key: req.headers.get("cf-connecting-ip") || "anon" });
  return !success;
}

// ---------- markdown

async function markdownResponse(req, pagePath, { negotiated } = {}) {
  const dir = pagePath.endsWith("/") ? pagePath : `${pagePath}/`;
  if (!MD_PAGES.test(dir)) return htmlAsMarkdown(req, dir);
  const res = await fetch(`${ORIGIN}${dir}index.md`, { cf: { cacheTtl: 3600 } });
  if (!res.ok) return markdown404(req, pagePath);
  const body = await res.text();
  const headers = {
    "content-type": "text/markdown; charset=utf-8",
    "x-markdown-tokens": String(Math.ceil(body.length / 4)),
    "x-robots-tag": "noindex, follow",
    "content-location": `${ORIGIN}${dir}`,
    link: [`<${ORIGIN}${dir}>; rel="canonical"`, ...DESCRIBED_BY].join(", "),
    "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    ...CORS,
  };
  if (res.headers.get("last-modified")) headers["last-modified"] = res.headers.get("last-modified");
  if (negotiated) headers.vary = "Accept";
  return new Response(req.method === "HEAD" ? null : body, { headers });
}

// Pages from other repos (/CircuitVision/, /IBex_intro/ ...) have no built markdown: make a plain one
// from the HTML (title, description, headings, paragraphs, list items, code).
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (t) =>
  t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENTITIES[e.toLowerCase()] ?? m),
  );
async function htmlAsMarkdown(req, dir) {
  const res = await fetch(`${ORIGIN}${dir}`, { cf: { cacheTtl: 3600 } });
  if (!res.ok || !(res.headers.get("content-type") || "").includes("text/html")) return markdown404(req, dir);
  let title = "";
  let description = "";
  const blocks = [];
  let cur = null;
  let skip = 0;
  const open = (e) => {
    cur = { tag: e.tagName, text: "" };
    blocks.push(cur);
    e.onEndTag(() => (cur = null));
  };
  await new HTMLRewriter()
    .on("title", { text: (t) => void (title += t.text) })
    .on('meta[name="description"]', { element: (e) => void (description = e.getAttribute("content") || "") })
    .on("script, style, noscript, svg, template", { element: (e) => (skip++, e.onEndTag(() => skip--)) })
    .on("h1, h2, h3, h4, p, li, pre, blockquote, figcaption", { element: open })
    .onDocument({ text: (t) => void (cur && !skip && (cur.text += t.text)) })
    .transform(res)
    .text();
  const md = blocks
    .map(({ tag, text }) => {
      const t = tag === "pre" ? decode(text).trim() : decode(text).replace(/\s+/g, " ").trim();
      if (!t) return "";
      if (/^h[1-4]$/.test(tag)) return `${"#".repeat(Math.max(2, +tag[1]))} ${t}`;
      if (tag === "li") return `- ${t}`;
      if (tag === "pre") return `\`\`\`\n${t}\n\`\`\``;
      if (tag === "blockquote") return `> ${t}`;
      return t;
    })
    .filter(Boolean)
    .filter((b, i, all) => all.indexOf(b) === i)
    .join("\n\n");
  const body = `# ${decode(title).trim() || dir}\n\n${description ? `> ${decode(description).trim()}\n\n` : ""}Canonical: ${ORIGIN}${dir}\n\n${md}\n`;
  return new Response(req.method === "HEAD" ? null : body, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "x-markdown-tokens": String(Math.ceil(body.length / 4)),
      "x-robots-tag": "noindex, follow",
      "content-location": `${ORIGIN}${dir}`,
      link: [`<${ORIGIN}${dir}>; rel="canonical"`, ...DESCRIBED_BY].join(", "),
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
      vary: "Accept",
      ...CORS,
    },
  });
}

function markdown404(req, path) {
  const body = `# Page not found\n\nThere is no page at ${path} on jawadk.me.\n\n- Index of every page: ${ORIGIN}/llms.txt\n- Sitemap: ${ORIGIN}/sitemap.xml\n- Home: ${ORIGIN}/index.md\n`;
  return new Response(req.method === "HEAD" ? null : body, {
    status: 404,
    headers: { "content-type": "text/markdown; charset=utf-8", "x-robots-tag": "noindex", link: DESCRIBED_BY.join(", "), ...CORS },
  });
}

// ---------- REST

async function rest(req, url) {
  const catalog = await loadCatalog();
  const p = url.pathname.replace(/\/+$/, "");
  const q = Object.fromEntries(url.searchParams);
  const call = (name, args) => json(toolByName[name].run(catalog, args));
  if (p === "/api/v1" || p === "/api/v1/index") {
    return json({ openapi: `${ORIGIN}/openapi.json`, mcp: `${ORIGIN}${SERVER.mcpPath}`, docs: `${ORIGIN}${SERVER.docsPath}` });
  }
  if (p === "/api/v1/profile") return call("get_profile", {});
  if (p === "/api/v1/projects") return call("list_projects", { query: q.query, limit: q.limit });
  if (p.startsWith("/api/v1/projects/")) return call("get_project", { slug: decodeURIComponent(p.split("/")[4] || "") });
  if (p === "/api/v1/search") return call("search_portfolio", { query: q.q ?? q.query, limit: q.limit });
  return apiError("not_found", `No endpoint ${p}. See ${ORIGIN}/openapi.json`, 404);
}

async function mdCatalog() {
  const catalog = await loadCatalog();
  return json({
    count: catalog.pages.length,
    pages: catalog.pages.map(({ title, url, markdownUrl, lastUpdated }) => ({ title, url, markdownUrl, lastUpdated })),
  });
}

// ---------- MCP (Streamable HTTP, stateless, JSON responses)

const rpcResult = (id, result) => ({ jsonrpc: "2.0", id, result });
const rpcError = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handleRpc(msg) {
  const { id, method, params = {} } = msg ?? {};
  if (msg?.jsonrpc !== "2.0" || typeof method !== "string") return rpcError(id, -32600, "Invalid request");
  if (id === undefined) return null; // notification (e.g. notifications/initialized): no reply
  switch (method) {
    case "initialize": {
      const version = MCP_VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : MCP_VERSIONS[0];
      return rpcResult(id, {
        protocolVersion: version,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: SERVER.name, title: SERVER.title, version: SERVER.version, websiteUrl: `${ORIGIN}/` },
        instructions:
          "Read-only tools for Jawad Khan's portfolio (software and AI engineer, Saudi Arabia). Start with get_profile or list_projects; use get_project for details and search_portfolio to find a topic. All data is public and matches jawadk.me.",
      });
    }
    case "ping":
      return rpcResult(id, {});
    case "tools/list":
      return rpcResult(id, { tools: mcpToolList() });
    case "tools/call": {
      const tool = toolByName[params.name];
      if (!tool) return rpcError(id, -32602, `Unknown tool: ${params.name}. Tools: ${TOOLS.map((t) => t.name).join(", ")}`);
      try {
        const result = tool.run(await loadCatalog(), params.arguments ?? {});
        return rpcResult(id, { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result });
      } catch (e) {
        return rpcResult(id, { content: [{ type: "text", text: e.message }], isError: true });
      }
    }
    case "resources/list":
      return rpcResult(id, { resources: [] });
    case "prompts/list":
      return rpcResult(id, { prompts: [] });
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

async function mcp(req) {
  if (req.method === "GET") {
    return apiError("method_not_allowed", `POST JSON-RPC to this endpoint. Docs: ${ORIGIN}${SERVER.docsPath}`, 405, { allow: "POST, OPTIONS" });
  }
  if (req.method === "DELETE") return new Response(null, { status: 405, headers: CORS });
  let body;
  try {
    const raw = await req.text();
    if (raw.length > MAX_MCP_BYTES) return json(rpcError(null, -32600, "Request body too large."), 413);
    body = JSON.parse(raw);
  } catch {
    return json(rpcError(null, -32700, "Parse error"), 400);
  }
  const headers = { "mcp-protocol-version": req.headers.get("mcp-protocol-version") || MCP_VERSIONS[0] };
  if (Array.isArray(body)) {
    if (body.length === 0) return json(rpcError(null, -32600, "Empty batch."), 400);
    if (body.length > MAX_MCP_BATCH) {
      return json(rpcError(null, -32600, `Batch too large (max ${MAX_MCP_BATCH} requests).`), 400);
    }
    const out = (await Promise.all(body.map(handleRpc))).filter(Boolean);
    return out.length ? json(out, 200, headers) : new Response(null, { status: 202, headers: CORS });
  }
  const out = await handleRpc(body);
  return out ? json(out, 200, { ...headers, "cache-control": "no-store" }) : new Response(null, { status: 202, headers: CORS });
}

// ---------- router

const isPage = (path) => path.endsWith("/") || !/\.[a-z0-9]+$/i.test(path);
const withSecurity = (res) => {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY)) out.headers.set(k, v);
  return out;
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;

    if (path.startsWith("/api/")) {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...CORS, "access-control-max-age": "86400" } });
      if (await rateLimited(req, env)) return apiError("rate_limited", "Too many requests: 60 per minute per IP.", 429, { "retry-after": "60" });
      try {
        if (path === SERVER.mcpPath || path === `${SERVER.mcpPath}/`) return await mcp(req);
        if (path === "/api/md/_catalog") return await mdCatalog();
        if (path.startsWith("/api/md/")) return await markdownResponse(req, path.slice("/api/md".length) || "/");
        if (req.method !== "GET" && req.method !== "HEAD") return apiError("method_not_allowed", "Read-only API: use GET.", 405);
        return await rest(req, url);
      } catch (e) {
        if (e instanceof ToolError) return apiError(e.code, e.message, e.status);
        return apiError("internal", "Something went wrong.", 500);
      }
    }

    if (req.method !== "GET" && req.method !== "HEAD") return fetch(req);

    // Files that need a content type GitHub Pages cannot set.
    if (path === "/.well-known/api-catalog") {
      const res = await fetch(req);
      return new Response(res.body, { status: res.status, headers: { "content-type": "application/linkset+json", ...CORS } });
    }

    // /work/misbar.md -> markdown of /work/misbar/ (real .md files such as SKILL.md and auth.md pass through).
    if (path.endsWith(".md")) {
      const page = path === "/index.md" ? "/" : path.endsWith("/index.md") ? path.slice(0, -8) : `${path.slice(0, -3)}/`;
      if (MD_PAGES.test(page)) return markdownResponse(req, page);
      const res = await fetch(req);
      if (res.ok) {
        const out = new Response(res.body, res);
        out.headers.set("content-type", "text/markdown; charset=utf-8");
        for (const [k, v] of Object.entries(CORS)) out.headers.set(k, v);
        return out;
      }
      return htmlAsMarkdown(req, page);
    }

    if (isPage(path) && wantsMarkdown(req)) return markdownResponse(req, path, { negotiated: true });

    const res = await fetch(req);
    const type = res.headers.get("content-type") || "";
    if (res.status === 404 && !/text\/html/i.test(req.headers.get("accept") || "")) return markdown404(req, path);
    if (!type.includes("text/html")) return res;
    const out = withSecurity(res);
    const dir = path.endsWith("/") ? path : `${path}/`;
    const alt = MD_PAGES.test(dir) ? [`<${dir === "/" ? "/index.md" : `${dir.slice(0, -1)}.md`}>; rel="alternate"; type="text/markdown"`] : [];
    out.headers.set("link", [...alt, ...DESCRIBED_BY].join(", "));
    out.headers.set("vary", "Accept");
    return out;
  },
};
