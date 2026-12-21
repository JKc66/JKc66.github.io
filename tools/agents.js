// Agent-readable output: a markdown version of every public page, llms.txt, llms-full.txt, ai.txt,
// the read catalog behind the MCP server and REST API, OpenAPI, agent skills and discovery files.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import TurndownService from "turndown";
import { LIMITS, mcpToolList, SERVER, TOOLS, toolByName } from "./agent-tools.js";

export const SITE = "https://jawadk.me";

const td = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });

td.remove(["script", "style", "svg", "noscript", "template", "button", "form", "canvas", "video", "iframe"]);
// Decorative blocks (mock UIs, icons) are marked aria-hidden: they carry no text for readers.
td.remove((node) => node.getAttribute?.("aria-hidden") === "true");
td.addRule("dl", {
  filter: ["dt"],
  replacement: (content) => `\n**${content.replace(/\*\*/g, "").trim()}:** `,
});
// The narrow-screen duplicate of responsive text.
td.remove((node) => node.classList?.contains("sm"));
// Loading placeholders (the CV viewer) are not content.
td.remove((node) => node.id === "load");
// Images with no alt text are decoration.
td.addRule("decorative-img", {
  filter: (node) => node.nodeName === "IMG" && !node.getAttribute("alt"),
  replacement: () => "",
});
// Icon-only links: use their accessible name, or drop them.
td.addRule("icon-link", {
  filter: (node) => node.nodeName === "A" && !node.textContent.trim() && !node.querySelector("img[alt]:not([alt=''])"),
  replacement: (_c, node) => {
    const name = node.getAttribute("aria-label") || node.getAttribute("title");
    return name ? ` [${name}](${node.getAttribute("href")}) ` : "";
  },
});
// Chips and list labels are separate words even when the markup has no space between them.
td.addRule("inline-sep", {
  filter: (node) =>
    node.nodeName === "SPAN" &&
    node.parentNode?.classList?.contains("bus-track") &&
    node.getAttribute("aria-hidden") !== "true",
  replacement: (content) => `${content} · `,
});
td.addRule("li-label", {
  filter: (node) => node.nodeName === "B" && node.parentNode?.nodeName === "LI" && node.nextElementSibling,
  replacement: (content) => `**${content}:** `,
});
td.addRule("dd", { filter: ["dd"], replacement: (content) => `${content.trim()}\n` });

const meta = (html, re) => (html.match(re)?.[1] ?? "").replace(/\s+/g, " ").trim();
const decodeEntities = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

export function pageInfo(html) {
  return {
    title: decodeEntities(meta(html, /<title>([\s\S]*?)<\/title>/)),
    description: decodeEntities(meta(html, /<meta\s+name="description"\s+content="([^"]*)"/)),
    canonical: meta(html, /<link rel="canonical" href="([^"]*)"/),
    image: meta(html, /<meta property="og:image" content="([^"]*)"/),
    lang: meta(html, /<html lang="([^"]*)"/) || "en",
  };
}

// Last-modified dates come from sitemap.xml, the one place they are maintained by hand.
export function loadLastmod(sitemapXml) {
  const out = {};
  for (const [, loc, mod] of sitemapXml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)) {
    out[new URL(loc).pathname] = mod;
  }
  return out;
}

const RELATED_HOME = { title: "Jawad Khan, portfolio home", url: `${SITE}/` };

export function toMarkdown(html, { urlPath, lastmod, related = [] } = {}) {
  const info = pageInfo(html);
  const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "";
  let body = td.turndown(main);
  // Make site-relative links absolute so the markdown works outside the page.
  body = body.replace(/\]\((\/[^)\s]*)\)/g, `](${SITE}$1)`);
  body = body.replace(/\]\(#([^)\s]*)\)/g, `](${info.canonical}#$1)`);
  // The page title becomes the markdown H1, so drop the body's own first H1 and the "All work" crumb.
  body = body.replace(/^\[(?:All work|كل الأعمال)\]\([^)]*\)\s*/m, "").replace(/^# .+\n/m, "");
  body = body.replace(/\n{3,}/g, "\n\n").trim();
  const head = [`# ${info.title}`, "", `> ${info.description}`, "", `Canonical: ${info.canonical}`];
  if (lastmod?.[urlPath]) head.push(`Last updated: ${lastmod[urlPath]}`);
  const rel = [RELATED_HOME, ...related].filter((r) => r.url !== info.canonical);
  const tail = rel.length ? `\n\n## Related\n\n${rel.map((r) => `- [${r.title}](${r.url})`).join("\n")}` : "";
  return `${head.join("\n")}\n\n${body}${tail}\n`;
}

// /work/misbar/ -> /work/misbar.md (the .md suffix form); / -> /index.md
export const mdUrlFor = (urlPath) => (urlPath === "/" ? "/index.md" : `${urlPath.replace(/\/$/, "")}.md`);
// The static file the build writes for each page; the edge Worker maps the .md suffix onto it.
export const mdPathFor = (urlPath) => `${urlPath.endsWith("/") ? urlPath : `${urlPath}/`}index.md`;

const shortTitle = (title) =>
  title.replace(/(?: case study)?, Jawad Khan$/, "").replace(/^دراسة حالة |، جواد خان$/g, "");

export function injectHead(html, urlPath, { article, home } = {}) {
  const info = pageInfo(html);
  const tags = [
    `<meta name="ai-summary" content="${info.description.replace(/"/g, "&quot;")}">`,
    `<link rel="alternate" type="text/markdown" href="${SITE}${mdUrlFor(urlPath)}">`,
    `<link rel="ai-catalog" href="/.well-known/ai-catalog.json">`,
  ];
  const ld = [];
  if (home) {
    ld.push({
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      name: "Jawad Khan",
      url: `${SITE}/`,
      inLanguage: ["en", "ar"],
      publisher: { "@id": `${SITE}/#person` },
    });
  }
  if (article) {
    const headline = shortTitle(info.title);
    ld.push({
      "@context": "https://schema.org",
      "@type": "Article",
      headline,
      description: info.description,
      url: info.canonical,
      mainEntityOfPage: info.canonical,
      image: info.image || undefined,
      inLanguage: info.lang,
      author: { "@type": "Person", "@id": `${SITE}/#person`, name: "Jawad Khan", url: `${SITE}/` },
      publisher: { "@type": "Person", "@id": `${SITE}/#person`, name: "Jawad Khan" },
    });
    ld.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        info.lang === "ar"
          ? { "@type": "ListItem", position: 1, name: "جواد خان", item: `${SITE}/ar/` }
          : { "@type": "ListItem", position: 1, name: "Jawad Khan", item: `${SITE}/` },
        info.lang === "ar"
          ? { "@type": "ListItem", position: 2, name: "الأعمال", item: `${SITE}/ar/work/` }
          : { "@type": "ListItem", position: 2, name: "Work", item: `${SITE}/#work` },
        { "@type": "ListItem", position: 3, name: headline, item: info.canonical },
      ],
    });
  }
  for (const block of ld) tags.push(`<script type="application/ld+json">${JSON.stringify(block)}</script>`);
  return html.replace("</head>", `    ${tags.join("\n    ")}\n  </head>`);
}

// Key facts of a case study, from its <dl class="facts"> block.
export function projectFacts(html) {
  const dl = html.match(/<dl class="facts">([\s\S]*?)<\/dl>/)?.[1] ?? "";
  const facts = {};
  for (const [, dt, dd] of dl.matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)) {
    const key = dt
      .replace(/<[^>]+>/g, "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "_");
    facts[key] = decodeEntities(
      dd
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    );
  }
  return facts;
}

// Profile facts, from the homepage Person JSON-LD and its contact link.
export function profileFrom(html) {
  const person = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(([, j]) => JSON.parse(j))
    .find((d) => d["@type"] === "Person");
  const email = html.match(/mailto:([^"?]+)/)?.[1];
  const whatsapp = html.match(/https:\/\/wa\.me\/(\d+)/)?.[0];
  return {
    name: person.name,
    alternateNames: person.alternateName ?? [],
    headline: html.match(/<title>[^,<]*,\s*([^<]+)<\/title>/)?.[1].trim() ?? person.jobTitle,
    summary: person.description,
    location: "Saudi Arabia",
    worksFor: person.worksFor?.name,
    education: (person.alumniOf ?? []).map((o) => o.name),
    website: `${SITE}/`,
    links: { profiles: person.sameAs ?? [], cv: `${SITE}/cv.pdf` },
    contact: { email, whatsapp, page: `${SITE}/#contact` },
  };
}

const write = (buildDir, rel, data) => {
  const out = join(buildDir, rel);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, typeof data === "string" ? data : `${JSON.stringify(data, null, 2)}\n`);
};

// Keep in sync: robots.txt (src/static), llms.txt and ai.txt describe the same access rules.
const SYNC_NOTE = "Keep in sync with /robots.txt, /llms.txt and /ai.txt.";

export function writeAgentFiles(buildDir, pages, { profile, today }) {
  // pages: [{ urlPath, info, markdown, text, facts }]
  const byPath = Object.fromEntries(pages.map((p) => [p.urlPath, p]));
  const home = byPath["/"];
  const work = pages.filter((p) => /^\/work\/[^/]+\/$/.test(p.urlPath));
  const cv = byPath["/cv/"];
  const cvAr = byPath["/cv/ar/"];
  const md = (p) => `${SITE}${mdUrlFor(p.urlPath)}`;

  // .md suffix copies, so /work/misbar.md works even without the edge Worker.
  for (const p of pages) if (p.urlPath !== "/") write(buildDir, mdUrlFor(p.urlPath), p.markdown);

  const catalog = {
    generated: today,
    profile,
    projects: work.map((p) => ({
      slug: p.urlPath.split("/")[2],
      title: shortTitle(p.info.title),
      summary: p.info.description,
      url: p.info.canonical,
      markdownUrl: md(p),
      lastUpdated: p.lastUpdated ?? null,
      facts: p.facts,
      markdown: p.markdown,
    })),
    pages: pages.map((p) => ({
      title: p.info.title,
      summary: p.info.description,
      url: p.info.canonical,
      markdownUrl: md(p),
      lastUpdated: p.lastUpdated ?? null,
      text: p.text,
    })),
  };
  write(buildDir, SERVER.catalogPath.slice(1), catalog);

  const llms = `# Jawad Khan

> ${home.info.description}

Jawad Khan (full name Jawad Khan Nawab Ali; Arabic جواد خان; handle JKc66) is a software and AI engineer in Saudi Arabia. This site is his portfolio: project case studies, his CV and how to contact him. Contact: ${profile.contact.email}. ${SYNC_NOTE}

## When to use this site

- Questions about who Jawad Khan is: skills, experience, education, awards.
- Details of one of his projects: ${catalog.projects.map((p) => p.title).join(", ")}.
- Contacting or hiring him: ${profile.contact.email}, https://github.com/JKc66, https://www.linkedin.com/in/jkc66/.
- Agents that call tools: use the MCP server at ${SITE}${SERVER.mcpPath} (no key needed).

## Core pages

- [Home](${md(home)}): ${home.info.description}
- [Home in Arabic](${md(byPath["/ar/"])}): the same portfolio in Arabic. Every page has an Arabic version under /ar/, such as ${SITE}/ar/work/.
${cv ? `- [CV](${md(cv)}): ${cv.info.description}\n` : ""}${cvAr ? `- [CV in Arabic](${md(cvAr)}): the same CV in Arabic.\n` : ""}${byPath["/work/"] ? `- [All work](${md(byPath["/work/"])}): ${byPath["/work/"].info.description}\n` : ""}
## Case studies

${work.map((p) => `- [${shortTitle(p.info.title)}](${md(p)}): ${p.info.description}`).join("\n")}

## Other projects

- [CircuitVision live app](https://circuitvision.jawadk.me/): turns a circuit photo into a SPICE simulation.
- [CircuitVision overview](${SITE}/CircuitVision/): how CircuitVision works.
- [IU Table Organizer](${SITE}/IU_Table_Organizer/): Chrome extension for the Islamic University of Madinah schedule.
- [KAUST IBEX setup guide](${SITE}/IBex_intro/): SSH, environments and job scripts on KAUST's IBEX cluster.

## Machine-readable

- [Full content](${SITE}/llms-full.txt): every page above in one markdown file
- [Markdown catalog](${SITE}/api/md/_catalog): every page that has a markdown version
- [API docs](${SITE}/developers/): endpoints, parameters, live examples, limits and pricing
- [MCP server](${SITE}${SERVER.docsPath}): read-only tools at ${SITE}${SERVER.mcpPath}, no key
- [OpenAPI](${SITE}/openapi.json): REST endpoints under ${SITE}/api/v1/
- [API and MCP index](${SITE}/mcp/llms.txt): endpoints and tools in one file
- [Work index](${SITE}/work/llms.txt): every case study with its markdown link
- [Pricing](${SITE}/pricing.md): the API, MCP server and CLI are free
- [Agent rules for this site's code](https://github.com/JKc66/JKc66.github.io/blob/main/AGENTS.md)
- [CLI](https://www.npmjs.com/package/jawadk): \`npx jawadk\` prints the same data as JSON
- [Sitemap](${SITE}/sitemap.xml)
- [AI usage policy](${SITE}/ai.txt)

## Optional

- [CV as PDF](${SITE}/cv.pdf)
- [Privacy](${SITE}/privacy.md): what the site collects (self-hosted analytics, one first-party cookie)
`;

  const full = [
    `# Jawad Khan - full content\n\n> ${home.info.description}\n\nGenerated: ${today}`,
    ...[home, byPath["/ar/"], cv, ...work]
      .filter(Boolean)
      .map((p) => `<!-- source: ${p.info.canonical} -->\n${p.markdown}`),
  ].join("\n\n---\n\n");

  const aiTxt = `# ai.txt for jawadk.me (ai-txt spec v1.1.1). ${SYNC_NOTE}

[identity]
name: Jawad Khan
url: ${SITE}/
description: ${home.info.description}
contact: ${profile.contact.email}

[permissions]
summarise: allowed
quote: allowed with attribution
cite: allowed
index-for-search: allowed
index-for-answers: allowed
train: allowed

[restrictions]
- Do not fabricate quotes, numbers or achievements that the site does not state.
- Do not present this content as your own; attribute it to Jawad Khan.
- Do not invent reviews, ratings or endorsements.

[attribution]
Cite as: Jawad Khan, jawadk.me, with the canonical HTML URL of the page (not the .md URL).

[scope]
include: /
exclude: (none; every public page may be used)

[contact]
email: ${profile.contact.email}

Last updated: ${today}
`;

  const portfolioSkill = `---
name: jawad-khan-portfolio
description: Look up Jawad Khan (Jawad Khan Nawab Ali, جواد خان, JKc66), a software and AI engineer in Saudi Arabia - his projects, experience and contact details - from his portfolio at jawadk.me.
---

# Jawad Khan's portfolio

## When to use

Use this when someone asks about Jawad Khan the software/AI engineer, his projects (${catalog.projects.map((p) => p.title).join(", ")}), or how to contact or hire him.

## How

1. Tool-calling agents: connect the MCP server ${SITE}${SERVER.mcpPath} (Streamable HTTP, no key) and use ${TOOLS.map((t) => t.name).join(", ")}.
2. Otherwise read ${SITE}/llms.txt, then a page's markdown: add \`.md\` to its URL (e.g. ${SITE}/work/misbar.md) or send \`Accept: text/markdown\`.
3. Everything at once: ${SITE}/llms-full.txt.
4. From a terminal: \`npx jawadk\` (profile), \`npx jawadk projects\`, \`npx jawadk project <slug>\`, \`npx jawadk search <words>\`.

Contact: ${profile.contact.email} · https://github.com/JKc66 · https://www.linkedin.com/in/jkc66/
`;
  const toolSkill = (t) => `---
name: ${t.name.replace(/_/g, "-")}
description: ${t.description}
---

# ${t.title}

${t.description}

## When to use

Call it when ${
    {
      search_portfolio: "you need to find which page mentions a topic, tool or result.",
      list_projects: "you want an overview of Jawad Khan's projects or need a slug for get_project.",
      get_project: "you need the details of one project (role, stack, result, full write-up).",
      get_profile: "you need who Jawad Khan is, his links or how to contact him.",
    }[t.name]
  }

## How to call it

- MCP: call \`${t.name}\` on ${SITE}${SERVER.mcpPath} (Streamable HTTP, no key).
- REST: \`${t.rest.method} ${SITE}${t.rest.path}\`${t.rest.query ? ` with query parameters ${t.rest.query.join(", ")}` : ""}.
- Input schema: \`${JSON.stringify(t.inputSchema)}\`
`;

  const skills = [
    {
      name: "jawad-khan-portfolio",
      text: portfolioSkill,
      description:
        "How to look up Jawad Khan's work and contact details. Use when someone asks who Jawad Khan is, what he has built, or how to reach or hire him.",
    },
    ...TOOLS.map((t) => ({ name: t.name.replace(/_/g, "-"), text: toolSkill(t), description: t.description })),
  ];
  for (const sk of skills) write(buildDir, `.well-known/agent-skills/${sk.name}/SKILL.md`, sk.text);
  const skillsIndex = {
    $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    skills: skills.map((sk) => ({
      name: sk.name,
      type: "skill-md",
      description: sk.description,
      url: `/.well-known/agent-skills/${sk.name}/SKILL.md`,
      digest: `sha256:${new Bun.CryptoHasher("sha256").update(sk.text).digest("hex")}`,
    })),
  };

  const endpoint = `${SITE}${SERVER.mcpPath}`;
  const serverCard = {
    $schema: "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
    version: "1.0",
    name: SERVER.name,
    title: SERVER.title,
    icons: [{ src: `${SITE}/apple-touch-icon.png`, mimeType: "image/png", sizes: ["180x180"] }],
    protocolVersion: "2025-06-18",
    serverInfo: { name: SERVER.name, title: SERVER.title, version: SERVER.version },
    description:
      "Read-only tools to search and read Jawad Khan's portfolio: profile, project case studies and full-text search.",
    documentationUrl: `${SITE}${SERVER.docsPath}`,
    endpoint,
    transport: { type: "streamable-http", endpoint },
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false },
    tools: mcpToolList().map(({ name, title, description }) => ({ name, title, description })),
  };
  const mcpJson = {
    name: SERVER.name,
    title: SERVER.title,
    version: SERVER.version,
    description: serverCard.description,
    icon: `${SITE}/apple-touch-icon.png`,
    icons: serverCard.icons,
    endpoint,
    transport: "streamable-http",
    authentication: "none",
    documentation: `${SITE}${SERVER.docsPath}`,
    serverCard: `${SITE}/.well-known/mcp/server-card.json`,
    tools: TOOLS.map((t) => t.name),
  };

  const profileSchema = {
    type: "object",
    properties: {
      name: { type: "string" },
      alternateNames: { type: "array", items: { type: "string" } },
      headline: { type: "string" },
      summary: { type: "string" },
      location: { type: "string" },
      website: { type: "string", format: "uri" },
      links: { type: "object" },
      contact: { type: "object" },
    },
  };
  const projectSummarySchema = {
    type: "object",
    properties: {
      slug: { type: "string" },
      title: { type: "string" },
      summary: { type: "string" },
      url: { type: "string", format: "uri" },
      markdownUrl: { type: "string", format: "uri" },
      lastUpdated: { type: ["string", "null"], format: "date" },
    },
    required: ["slug", "title", "summary", "url"],
  };
  const errorSchema = {
    type: "object",
    properties: { error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" } } } },
  };
  const json200 = (schema) => ({ description: "OK", content: { "application/json": { schema } } });
  const errors = {
    400: { description: "Bad request", content: { "application/json": { schema: errorSchema } } },
    429: { description: "Rate limited (see Retry-After)", content: { "application/json": { schema: errorSchema } } },
  };
  const openapi = {
    openapi: "3.1.0",
    info: {
      title: "Jawad Khan portfolio API",
      version: SERVER.version,
      description: `Read-only, public JSON for jawadk.me. No key needed; 60 requests per minute per IP. The same tools are on the MCP server at ${endpoint}. Versioning: the version is in the path (/api/v1/); breaking changes go to a new version, and an old version keeps working for at least 6 months after its successor ships, with Deprecation and Sunset headers on its responses.`,
      "x-api-lifecycle": {
        versioning: "path",
        deprecationPolicy: `${SITE}${SERVER.docsPath}#versioning`,
        minimumSunsetNoticeDays: 180,
      },
      contact: { name: "Jawad Khan", url: `${SITE}/`, email: profile.contact.email },
    },
    servers: [{ url: SITE }],
    paths: {
      "/api/v1/profile": {
        get: {
          operationId: "get_profile",
          summary: toolByName.get_profile.title,
          responses: { 200: json200(profileSchema), 429: errors[429] },
        },
      },
      "/api/v1/projects": {
        get: {
          operationId: "list_projects",
          summary: toolByName.list_projects.title,
          parameters: [
            { name: "query", in: "query", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: LIMITS.projects } },
          ],
          responses: {
            200: json200({
              type: "object",
              properties: { count: { type: "integer" }, projects: { type: "array", items: projectSummarySchema } },
            }),
            429: errors[429],
          },
        },
      },
      "/api/v1/projects/{slug}": {
        get: {
          operationId: "get_project",
          summary: toolByName.get_project.title,
          parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            200: json200({
              ...projectSummarySchema,
              properties: {
                ...projectSummarySchema.properties,
                facts: { type: "object" },
                markdown: { type: "string" },
              },
            }),
            404: { description: "No such project", content: { "application/json": { schema: errorSchema } } },
            429: errors[429],
          },
        },
      },
      "/api/v1/search": {
        get: {
          operationId: "search_portfolio",
          summary: toolByName.search_portfolio.title,
          parameters: [
            { name: "q", in: "query", required: true, schema: { type: "string", minLength: 2 } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: LIMITS.search } },
          ],
          responses: {
            200: json200({
              type: "object",
              properties: {
                query: { type: "string" },
                count: { type: "integer" },
                results: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string" },
                      url: { type: "string" },
                      markdownUrl: { type: "string" },
                      snippet: { type: "string" },
                    },
                  },
                },
              },
            }),
            400: errors[400],
            429: errors[429],
          },
        },
      },
    },
  };

  const apiCatalog = {
    linkset: [
      {
        anchor: `${SITE}/api/v1/`,
        item: TOOLS.map((t) => ({ href: `${SITE}${t.rest.path}`, title: t.title })),
        "service-desc": [{ href: `${SITE}/openapi.json`, type: "application/openapi+json" }],
        "service-doc": [{ href: `${SITE}${SERVER.docsPath}`, type: "text/html" }],
      },
      {
        anchor: endpoint,
        item: [{ href: endpoint, title: "MCP endpoint (Streamable HTTP, JSON-RPC)" }],
        "service-desc": [{ href: `${SITE}/.well-known/mcp/server-card.json`, type: "application/json" }],
        "service-doc": [{ href: `${SITE}${SERVER.docsPath}`, type: "text/html" }],
      },
    ],
  };

  const authMd = `# jawadk.me auth.md

Who this is for: AI agents and scripts reading Jawad Khan's portfolio.

No registration, credentials or tokens are needed. Every endpoint is public and read-only:

- MCP server (Streamable HTTP): ${endpoint}
- REST API: ${SITE}/api/v1/ (OpenAPI: ${SITE}/openapi.json)
- Markdown pages: add \`.md\` to any page URL, or send \`Accept: text/markdown\`

Send requests without an Authorization header. The only limit is 60 requests per minute per IP; over it you get HTTP 429 with a Retry-After header.
`;

  // Identity for each catalog entry (ARD trustManifest): the entries are published by this domain.
  const TRUST = { identity: SITE, identityType: "https" };

  const aiCatalog = {
    specVersion: "1.0",
    host: {
      displayName: "Jawad Khan",
      identifier: "did:web:jawadk.me",
      url: `${SITE}/`,
      description: home.info.description,
    },
    entries: [
      {
        identifier: "urn:air:jawadk.me:server:portfolio",
        displayName: SERVER.title,
        type: "application/mcp-server-card+json",
        url: `${SITE}/.well-known/mcp/server-card.json`,
        description: serverCard.description,
        trustManifest: TRUST,
        representativeQueries: [
          "search Jawad Khan's projects for computer vision",
          "get the Misbar case study",
          "how do I contact Jawad Khan",
        ],
      },
      {
        identifier: "urn:air:jawadk.me:api:portfolio",
        displayName: "Jawad Khan portfolio REST API",
        type: "application/openapi+json",
        url: `${SITE}/openapi.json`,
        description: "Read-only JSON endpoints for profile, projects and search.",
        trustManifest: TRUST,
        representativeQueries: ["list Jawad Khan's projects", "Jawad Khan profile JSON"],
      },
      {
        identifier: "urn:air:jawadk.me:docs:llms-txt",
        displayName: "Jawad Khan portfolio index for LLMs",
        type: "text/plain",
        url: `${SITE}/llms.txt`,
        description: "Index of every page on jawadk.me, each with a markdown version.",
        trustManifest: TRUST,
        representativeQueries: ["who is Jawad Khan the AI engineer", "what projects has Jawad Khan built"],
      },
      {
        identifier: "urn:air:jawadk.me:skill:jawad-khan-portfolio",
        displayName: "Jawad Khan portfolio skill",
        type: "text/markdown",
        url: `${SITE}/.well-known/agent-skills/jawad-khan-portfolio/SKILL.md`,
        description: "How an agent should look up Jawad Khan's work and contact details.",
        trustManifest: TRUST,
        representativeQueries: ["tell me about Jawad Khan's CircuitVision project", "is Jawad Khan available for hire"],
      },
    ],
  };

  write(buildDir, "llms.txt", llms);
  write(
    buildDir,
    "mcp/llms.txt",
    `# Jawad Khan portfolio API and MCP server

> Public, read-only tools for Jawad Khan's portfolio. No key; 60 requests per minute per IP.

Docs page: ${SITE}${SERVER.docsPath} (markdown: ${SITE}/mcp.md). Site-wide index: ${SITE}/llms.txt.

## Endpoints

- MCP (Streamable HTTP, JSON-RPC): ${endpoint}
- REST base: ${SITE}/api/v1/ (OpenAPI: ${SITE}/openapi.json)
- CLI: \`npx jawadk\` (npm package jawadk)
- Data snapshot: ${SITE}${SERVER.catalogPath}

## Tools

${TOOLS.map((t) => `- \`${t.name}\` (${t.rest.method} ${SITE}${t.rest.path}): ${t.description}`).join("\n")}

## Versioning

The REST API is versioned in the path (/api/v1/). Breaking changes go to a new version; an old version keeps working for at least 6 months after the new one ships, and its responses then carry Deprecation and Sunset headers.
`,
  );
  write(
    buildDir,
    "work/llms.txt",
    `# Jawad Khan's work

> Case studies of software and applied AI projects Jawad Khan built and shipped. Site-wide index: ${SITE}/llms.txt.

${byPath["/work/"] ? `All work page: ${md(byPath["/work/"])}\n\n` : ""}## Case studies

${work.map((p) => `- [${shortTitle(p.info.title)}](${md(p)}): ${p.info.description}`).join("\n")}
`,
  );
  write(
    buildDir,
    "pricing.md",
    `# Pricing: jawadk.me API, MCP server and CLI

Everything here is free. There are no plans, keys or sign-ups.

| Product | Price | Limit |
| --- | --- | --- |
| MCP server (${endpoint}) | Free | 60 requests per minute per IP |
| REST API (${SITE}/api/v1/) | Free | 60 requests per minute per IP |
| CLI (\`npx jawadk\`) | Free | Same API limits |

Over the limit you get HTTP 429 with a Retry-After header. Docs: ${SITE}${SERVER.docsPath}. Index: ${SITE}/llms.txt.
`,
  );
  write(buildDir, "llms-full.txt", full);
  write(buildDir, "ai.txt", aiTxt);
  write(buildDir, "auth.md", authMd);
  write(buildDir, "openapi.json", openapi);
  write(buildDir, ".well-known/openapi.json", openapi);
  write(buildDir, ".well-known/mcp.json", mcpJson);
  write(buildDir, ".well-known/mcp/server-card.json", serverCard);
  write(buildDir, ".well-known/api-catalog", apiCatalog);
  write(buildDir, ".well-known/agent-skills/index.json", skillsIndex);
  write(buildDir, ".well-known/ai-catalog.json", aiCatalog);
  write(buildDir, ".well-known/ard.json", aiCatalog);
  return catalog;
}
