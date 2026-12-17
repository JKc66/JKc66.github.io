// WebMCP: the same read-only tools as the MCP server (tools/agent-tools.js), for AI agents in the browser.
// https://webmachinelearning.github.io/webmcp/

import { SERVER, TOOLS } from "../../tools/agent-tools.js";

let catalog;
const loadCatalog = async () => {
  if (!catalog) {
    const res = await fetch(SERVER.catalogPath);
    if (!res.ok) throw new Error(`Could not load the portfolio catalog (${res.status})`);
    catalog = await res.json();
  }
  return catalog;
};

export function initWebMcp() {
  const mc = document.modelContext ?? navigator.modelContext;
  if (!mc?.registerTool) return;
  for (const tool of TOOLS) {
    try {
      Promise.resolve(
        mc.registerTool({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
          annotations: { readOnlyHint: true, untrustedContentHint: false },
          execute: async (args) => {
            const result = tool.run(await loadCatalog(), args ?? {});
            return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
          },
        }),
      ).catch(() => {});
    } catch {
      // An agent host that rejects one tool should not break the page.
    }
  }
}
