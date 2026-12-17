#!/usr/bin/env node
// jawadk: read Jawad Khan's portfolio (https://jawadk.me) from the terminal. Prints JSON from the public,
// read-only API (https://jawadk.me/openapi.json). No key, no dependencies.

const API = process.env.JAWADK_API || "https://jawadk.me/api/v1";
const [cmd = "profile", ...rest] = process.argv.slice(2);
const arg = rest.join(" ").trim();

const HELP = `jawadk - Jawad Khan's portfolio from the terminal (https://jawadk.me)

Usage:
  npx jawadk                 profile: who Jawad Khan is and how to reach him
  npx jawadk projects [word] list projects, optionally filtered
  npx jawadk project <slug>  one case study (e.g. misbar, circuitvision)
  npx jawadk search <words>  full-text search over the site
  npx jawadk mcp             config to add the MCP server to an AI client

Output is JSON. API docs: https://jawadk.me/mcp/`;

const routes = {
  profile: () => "/profile",
  projects: () => `/projects${arg ? `?query=${encodeURIComponent(arg)}` : ""}`,
  project: () => (arg ? `/projects/${encodeURIComponent(arg)}` : null),
  search: () => (arg ? `/search?q=${encodeURIComponent(arg)}` : null),
};

if (cmd === "help" || cmd === "-h" || cmd === "--help") {
  console.log(HELP);
} else if (cmd === "mcp") {
  console.log(JSON.stringify({ mcpServers: { jawadk: { url: "https://jawadk.me/api/mcp" } } }, null, 2));
} else if (!routes[cmd] || !routes[cmd]()) {
  console.error(HELP);
  process.exit(2);
} else {
  const res = await fetch(API + routes[cmd](), { headers: { accept: "application/json", "user-agent": "jawadk-cli" } });
  const body = await res.json().catch(() => ({ error: { code: "bad_response", message: `HTTP ${res.status}` } }));
  console.log(JSON.stringify(body, null, 2));
  if (!res.ok) process.exit(1);
}
