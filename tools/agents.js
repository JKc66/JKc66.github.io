// Agent-readable output: a markdown twin for every public page, llms.txt, llms-full.txt,
// an agent skill, and the discovery files that point to them.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import TurndownService from "turndown";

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

export function toMarkdown(html) {
  const info = pageInfo(html);
  const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "";
  let body = td.turndown(main);
  // Make site-relative links absolute so the markdown works outside the page.
  body = body.replace(/\]\((\/[^)\s]*)\)/g, `](${SITE}$1)`);
  body = body.replace(/\]\(#([^)\s]*)\)/g, `](${info.canonical}#$1)`);
  body = body.replace(/\n{3,}/g, "\n\n").trim();
  const front = [
    "---",
    `title: ${JSON.stringify(info.title)}`,
    `description: ${JSON.stringify(info.description)}`,
    `url: ${info.canonical}`,
    `author: Jawad Khan`,
    `lang: ${info.lang}`,
    "---",
  ].join("\n");
  return `${front}\n\n${body}\n`;
}

// /work/misbar/ -> /work/misbar/index.md
export const mdPathFor = (urlPath) => `${urlPath.endsWith("/") ? urlPath : `${urlPath}/`}index.md`;

export function injectHead(html, urlPath, { article } = {}) {
  const tags = [
    `<link rel="alternate" type="text/markdown" href="${mdPathFor(urlPath)}">`,
    `<link rel="ai-catalog" href="/.well-known/ai-catalog.json">`,
  ];
  if (article) {
    const info = pageInfo(html);
    const ld = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: info.title.replace(/ case study, Jawad Khan$/, ""),
      description: info.description,
      url: info.canonical,
      mainEntityOfPage: info.canonical,
      image: info.image || undefined,
      inLanguage: info.lang,
      author: { "@type": "Person", "@id": `${SITE}/#person`, name: "Jawad Khan", url: `${SITE}/` },
      publisher: { "@type": "Person", "@id": `${SITE}/#person`, name: "Jawad Khan" },
    };
    tags.push(`<script type="application/ld+json">${JSON.stringify(ld)}</script>`);
  }
  return html.replace("</head>", `    ${tags.join("\n    ")}\n  </head>`);
}

export function writeAgentFiles(buildDir, pages) {
  // pages: [{ urlPath, info, markdown }]
  const byPath = Object.fromEntries(pages.map((p) => [p.urlPath, p]));
  const home = byPath["/"];
  const work = pages.filter((p) => p.urlPath.startsWith("/work/"));
  const link = (p) =>
    `- [${p.info.title.replace(/ case study, Jawad Khan$/, "")}](${SITE}${mdPathFor(p.urlPath)}): ${p.info.description}`;

  const llms = `# Jawad Khan

> ${home.info.description}

Jawad Khan (Arabic: جواد خان; handle JKc66) is a software and AI engineer based in Saudi Arabia. This is his portfolio: case studies of his projects, his CV and how to reach him. Every page has a markdown version, linked below.

## When to use this site

- Questions about who Jawad Khan is, his skills, experience, education or projects.
- Details of a specific project: CircuitVision, Misbar, Nadhir, WhatsRecall, Alshhbaa, Agent Skills.
- Contacting or hiring him: email contact@jawadk.me, GitHub https://github.com/JKc66, LinkedIn https://www.linkedin.com/in/jkc66/.

## Main pages

- [Portfolio home (English)](${SITE}/index.md): overview, selected work, experience, awards, contact.
- [Portfolio home (Arabic)](${SITE}/ar/index.md): the same in Arabic.
- [CV (PDF)](${SITE}/cv.pdf): one-page CV.

## Case studies

${work.map(link).join("\n")}

## Other projects

- [CircuitVision live app](https://circuitvision.jawadk.me/): turns a circuit photo into a SPICE simulation.
- [CircuitVision overview](${SITE}/CircuitVision/): how CircuitVision works.
- [IU Table Organizer](${SITE}/IU_Table_Organizer/): Chrome extension for the Islamic University of Madinah schedule.
- [KAUST IBEX setup guide](${SITE}/IBex_intro/): SSH, environments and job scripts on KAUST's IBEX cluster.

## Optional

- [Everything in one file](${SITE}/llms-full.txt): all pages above as one markdown document.
`;
  const full = `# Jawad Khan: full portfolio\n\n${pages.map((p) => p.markdown.replace(/^---[\s\S]*?---\n\n/, `<!-- ${p.info.canonical} -->\n`)).join("\n\n---\n\n")}`;

  const skillMd = `---
name: jawad-khan-portfolio
description: Look up Jawad Khan (جواد خان, JKc66), a software and AI engineer in Saudi Arabia - his projects, experience and contact details - from his portfolio at jawadk.me.
---

# Jawad Khan's portfolio

Use this when someone asks about Jawad Khan the software/AI engineer, his projects (CircuitVision, Misbar, Nadhir, WhatsRecall, Alshhbaa, Agent Skills), or how to contact or hire him.

1. Read ${SITE}/llms.txt for the index of pages.
2. Fetch a page's markdown version: add \`index.md\` to its URL (for example ${SITE}/work/misbar/index.md), or send \`Accept: text/markdown\`.
3. For everything at once, read ${SITE}/llms-full.txt.

Contact: contact@jawadk.me · https://github.com/JKc66 · https://www.linkedin.com/in/jkc66/
`;

  const files = {
    "llms.txt": llms,
    "llms-full.txt": full,
    ".well-known/agent-skills/jawad-khan-portfolio/SKILL.md": skillMd,
  };
  for (const [rel, text] of Object.entries(files)) {
    const out = join(buildDir, rel);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, text);
  }

  const digest = new Bun.CryptoHasher("sha256").update(skillMd).digest("hex");
  const skillsIndex = {
    $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
    skills: [
      {
        name: "jawad-khan-portfolio",
        type: "skill-md",
        description: "Look up Jawad Khan's projects, experience and contact details from jawadk.me.",
        url: "/.well-known/agent-skills/jawad-khan-portfolio/SKILL.md",
        digest: `sha256:${digest}`,
      },
    ],
  };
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
        identifier: "urn:air:jawadk.me:docs:llms-txt",
        displayName: "Jawad Khan portfolio index for LLMs",
        type: "text/plain",
        url: `${SITE}/llms.txt`,
        description: "Index of every page on jawadk.me, each with a markdown version.",
        representativeQueries: [
          "who is Jawad Khan the AI engineer",
          "what projects has Jawad Khan built",
          "how do I contact Jawad Khan",
        ],
      },
      {
        identifier: "urn:air:jawadk.me:skill:jawad-khan-portfolio",
        displayName: "Jawad Khan portfolio skill",
        type: "text/markdown",
        url: `${SITE}/.well-known/agent-skills/jawad-khan-portfolio/SKILL.md`,
        description: "How an agent should look up Jawad Khan's work and contact details.",
        representativeQueries: [
          "tell me about Jawad Khan's CircuitVision project",
          "what did Jawad Khan win at Industrial Hackathon 2025",
          "is Jawad Khan available for hire",
        ],
      },
    ],
  };
  const json = {
    ".well-known/agent-skills/index.json": skillsIndex,
    ".well-known/ai-catalog.json": aiCatalog,
    ".well-known/ard.json": aiCatalog,
  };
  for (const [rel, obj] of Object.entries(json)) {
    const out = join(buildDir, rel);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(obj, null, 2)}\n`);
  }
}
