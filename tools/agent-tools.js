// The public read catalog: one list of tools shared by the MCP server and REST API (edge Worker),
// WebMCP in the browser, OpenAPI, /.well-known/mcp.json and the agent skills. Handlers are pure:
// they read the catalog that the build writes to /data/catalog.json from the same pages as the HTML.

export const SERVER = {
  name: "jawadk-portfolio",
  title: "Jawad Khan portfolio",
  version: "1.0.0",
  mcpPath: "/api/mcp",
  docsPath: "/mcp/",
  catalogPath: "/data/catalog.json",
};

export const LIMITS = { search: 10, projects: 25 };

const clamp = (n, max, dflt) => Math.max(1, Math.min(max, Number.isFinite(+n) && +n > 0 ? Math.floor(+n) : dflt));
const words = (s) =>
  String(s || "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1);

function snippet(text, terms) {
  const lower = text.toLowerCase();
  const at = terms.map((t) => lower.indexOf(t)).find((i) => i >= 0) ?? 0;
  const start = Math.max(0, at - 80);
  return `${start > 0 ? "…" : ""}${text
    .slice(start, start + 240)
    .replace(/\s+/g, " ")
    .trim()}…`;
}

const projectSummary = ({ slug, title, summary, url, markdownUrl, lastUpdated }) => ({
  slug,
  title,
  summary,
  url,
  markdownUrl,
  lastUpdated,
});

const str = { type: "string" };
const projectItem = {
  type: "object",
  properties: { slug: str, title: str, summary: str, url: str, markdownUrl: str, lastUpdated: str },
  required: ["slug", "title", "url"],
};
const OUTPUT = {
  search_portfolio: {
    type: "object",
    properties: {
      query: str,
      count: { type: "integer" },
      results: {
        type: "array",
        items: {
          type: "object",
          properties: { title: str, url: str, markdownUrl: str, snippet: str },
          required: ["title", "url"],
        },
      },
    },
    required: ["query", "count", "results"],
  },
  list_projects: {
    type: "object",
    properties: { count: { type: "integer" }, projects: { type: "array", items: projectItem } },
    required: ["count", "projects"],
  },
  get_project: {
    type: "object",
    properties: { ...projectItem.properties, facts: { type: "object" }, markdown: str },
    required: ["slug", "title", "url"],
  },
  get_profile: {
    type: "object",
    properties: {
      name: str,
      alternateNames: { type: "array", items: str },
      headline: str,
      summary: str,
      location: str,
      website: str,
      worksFor: str,
      education: { type: "array", items: str },
      links: { type: "object" },
      contact: { type: "object" },
    },
    required: ["name"],
  },
};

export class ToolError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export const TOOLS = [
  {
    name: "search_portfolio",
    title: "Search Jawad Khan's portfolio",
    description: `Full-text search over every public page of jawadk.me (portfolio home, case studies, CV). Use it when you need to find which page mentions a topic, tool or skill. Returns up to ${LIMITS.search} matches, each with title, URL, markdown URL and a snippet. Public data, same as the website.`,
    rest: { method: "GET", path: "/api/v1/search", query: ["q", "limit"] },
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 2, description: "Words to search for, e.g. 'YOLO solar panels'." },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: LIMITS.search,
          default: 5,
          description: `How many matches to return, 1 to ${LIMITS.search}.`,
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
    run(catalog, { query, limit }) {
      const terms = words(query);
      if (!terms.length) throw new ToolError("bad_query", "query needs at least one word of 2+ characters");
      const hits = catalog.pages
        .map((p) => {
          const title = p.title.toLowerCase();
          const summary = p.summary.toLowerCase();
          const text = p.text.toLowerCase();
          let score = 0;
          for (const t of terms) {
            if (title.includes(t)) score += 5;
            if (summary.includes(t)) score += 3;
            score += Math.min(5, text.split(t).length - 1);
          }
          return { score, page: p };
        })
        .filter((h) => h.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, clamp(limit, LIMITS.search, 5));
      return {
        query,
        count: hits.length,
        results: hits.map(({ page }) => ({
          title: page.title,
          url: page.url,
          markdownUrl: page.markdownUrl,
          snippet: snippet(page.text, terms),
        })),
      };
    },
  },
  {
    name: "list_projects",
    title: "List Jawad Khan's projects",
    description: `List the project case studies on jawadk.me with a one-line summary each, optionally filtered by words. Use it first to see what he has built and to get slugs for get_project. Returns up to ${LIMITS.projects} projects with slug, title, summary and URLs. Public data, same as the website.`,
    rest: { method: "GET", path: "/api/v1/projects", query: ["query", "limit"] },
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Optional filter, e.g. 'computer vision'." },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: LIMITS.projects,
          default: LIMITS.projects,
          description: `How many projects to return, 1 to ${LIMITS.projects}.`,
        },
      },
      additionalProperties: false,
    },
    run(catalog, { query, limit } = {}) {
      const terms = words(query);
      const items = catalog.projects.filter((p) => {
        if (!terms.length) return true;
        const hay = `${p.title} ${p.summary} ${Object.values(p.facts).join(" ")}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
      return {
        count: Math.min(items.length, clamp(limit, LIMITS.projects, LIMITS.projects)),
        projects: items.slice(0, clamp(limit, LIMITS.projects, LIMITS.projects)).map(projectSummary),
      };
    },
  },
  {
    name: "get_project",
    title: "Get one project case study",
    description:
      "Get one project case study by slug: summary, key facts (context, role, team, stack, result, links) and the full write-up as markdown. Use it after list_projects when you need the details of one project. Public data, same as the website.",
    rest: { method: "GET", path: "/api/v1/projects/{slug}" },
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Project slug from list_projects, e.g. 'misbar' or 'circuitvision'.",
        },
      },
      required: ["slug"],
      additionalProperties: false,
    },
    run(catalog, { slug }) {
      const p = catalog.projects.find((x) => x.slug === String(slug || "").toLowerCase());
      if (!p) {
        const known = catalog.projects.map((x) => x.slug).join(", ");
        throw new ToolError("not_found", `No project '${slug}'. Known slugs: ${known}`, 404);
      }
      return p;
    },
  },
  {
    name: "get_profile",
    title: "Get Jawad Khan's profile",
    description:
      "Get Jawad Khan's profile: who he is, headline, location, summary, public links (GitHub, LinkedIn, Kaggle, CV) and how to contact him. Use it first when asked who Jawad Khan is or how to reach him. Public data, same as the website.",
    rest: { method: "GET", path: "/api/v1/profile" },
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run(catalog) {
      return catalog.profile;
    },
  },
];

for (const t of TOOLS) t.outputSchema = OUTPUT[t.name];

export const toolByName = Object.fromEntries(TOOLS.map((t) => [t.name, t]));

// MCP tools/list entries (no handlers, no REST metadata).
export const mcpToolList = () =>
  TOOLS.map(({ name, title, description, inputSchema, outputSchema }) => ({
    name,
    title,
    description,
    inputSchema,
    outputSchema,
    annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }));
