// Build the static site from src/ and assets/ into .build/.
// Usage: bun tools/build.js

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import {
  injectHead,
  loadLastmod,
  mdPathFor,
  pageInfo,
  profileFrom,
  projectFacts,
  toMarkdown,
  writeAgentFiles,
} from "./agents.js";
import { renderCv } from "./cv.js";
import { applyGithubStats, loadSnapshot, summarize } from "./github-stats.js";
import { applyStoreStats, fetchStoreStats } from "./store-stats.js";
import { fetchSubprojectDates } from "./subproject-dates.js";

// Content files a page's text is built from, beyond its own HTML: a commit to one of these
// also moves the page's sitemap date. (Styles, scripts and the shared nav and footer don't.)
const PAGE_SOURCES = {
  "cv/index.html": ["src/content/cv.yaml"],
  "cv/ar/index.html": ["src/content/cv-ar.yaml"],
};

export const ROOT = process.cwd();
export const SRC_DIR = join(ROOT, "src");
export const PAGES_DIR = join(SRC_DIR, "pages");
export const PARTIALS_DIR = join(SRC_DIR, "partials");
export const STYLES_DIR = join(SRC_DIR, "styles");
export const SCRIPTS_DIR = join(SRC_DIR, "scripts");
export const STATIC_DIR = join(SRC_DIR, "static");
export const ASSETS_DIR = join(ROOT, "assets");
export const BUILD_DIR = join(ROOT, ".build");

function walkFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walkFiles(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

export async function bundleCss(entrypoint) {
  const res = await Bun.build({
    entrypoints: [entrypoint],
    minify: true,
    external: ["/assets/*"],
  });
  if (!res.success) {
    throw new Error(`CSS build failed (${entrypoint}):\n${res.logs.map((l) => l.message).join("\n")}`);
  }
  return (await res.outputs[0].text()).trim();
}

export async function bundleJs(entrypoint) {
  const res = await Bun.build({
    entrypoints: [entrypoint],
    minify: true,
    target: "browser",
    format: "iife",
  });
  if (!res.success) {
    throw new Error(`JS build failed (${entrypoint}):\n${res.logs.map((l) => l.message).join("\n")}`);
  }
  return (await res.outputs[0].text()).trim();
}

function indentBlock(block, pad = "    ") {
  return block
    .split("\n")
    .map((line, i) => (i === 0 || !line ? line : pad + line))
    .join("\n");
}

function replaceRequired(html, re, replacement, label, page) {
  if (!re.test(html)) {
    throw new Error(`Missing ${label} placeholder in ${page}`);
  }
  return html.replace(re, () => replacement);
}

// The same page in the other language: /x/ <-> /ar/x/, and the CV's own pair /cv/ <-> /cv/ar/.
export function translationOf(urlPath) {
  if (urlPath === "/cv/") return "/cv/ar/";
  if (urlPath === "/cv/ar/") return "/cv/";
  // A missing page has no translation: its switch goes to the other home page.
  if (urlPath === "/404.html") return "/ar/";
  if (urlPath === "/ar/404.html") return "/";
  return urlPath.startsWith("/ar/") ? urlPath.slice(3) : `/ar${urlPath}`;
}

// Point the nav's language link at this page's translation, and add hreflang links to the head.
export function linkTranslation(html, urlPath, ownPages) {
  const other = translationOf(urlPath);
  if (!ownPages.has(other)) return html;
  const isAr = urlPath.startsWith("/ar/") || urlPath === "/cv/ar/";
  const [en, ar] = isAr ? [other, urlPath] : [urlPath, other];
  html = html.replace(/(<a class="lang" href=")[^"]*(")/, `$1${other}$2`);
  if (!/<link rel="alternate" hreflang=/.test(html) && !urlPath.endsWith("404.html")) {
    const links = [
      `<link rel="alternate" hreflang="en" href="https://jawadk.me${en}">`,
      `<link rel="alternate" hreflang="ar" href="https://jawadk.me${ar}">`,
      `<link rel="alternate" hreflang="x-default" href="https://jawadk.me${en}">`,
    ];
    html = html.replace(
      /(\n(\s*)<link rel="canonical"[^>]*>)/,
      (_m, line, pad) => `${line}\n${pad}${links.join(`\n${pad}`)}`,
    );
  }
  return html;
}

export async function buildSite() {
  const [mainCss, css404, cvCss, themeInitJs, mainJs, js404, cvJs] = await Promise.all([
    bundleCss(join(STYLES_DIR, "main.css")),
    bundleCss(join(STYLES_DIR, "404.css")),
    bundleCss(join(STYLES_DIR, "cv.css")),
    bundleJs(join(SCRIPTS_DIR, "theme-init.js")),
    bundleJs(join(SCRIPTS_DIR, "main.js")),
    bundleJs(join(SCRIPTS_DIR, "not-found.js")),
    bundleJs(join(SCRIPTS_DIR, "cv.js")),
  ]);

  const storeStats = await fetchStoreStats();
  const github = summarize(loadSnapshot());

  const nav = indentBlock(readFileSync(join(PARTIALS_DIR, "nav.html"), "utf8").trim());
  const footer = indentBlock(readFileSync(join(PARTIALS_DIR, "footer.html"), "utf8").trim());
  const navAr = indentBlock(readFileSync(join(PARTIALS_DIR, "nav.ar.html"), "utf8").trim());
  const footerAr = indentBlock(readFileSync(join(PARTIALS_DIR, "footer.ar.html"), "utf8").trim());

  rmSync(BUILD_DIR, { recursive: true, force: true });
  mkdirSync(BUILD_DIR, { recursive: true });

  const pageFiles = walkFiles(PAGES_DIR)
    .filter((file) => file.endsWith(".html"))
    .sort();

  const ownPages = new Set(pageFiles.map((f) => `/${relative(PAGES_DIR, f).replace(/index\.html$/, "")}`));
  const agentPages = [];
  // lastmod: the last git commit that touched each page's source (or the content it is built from);
  // for subprojects, the last commit to the folder their repo publishes (see subproject-dates.js);
  // the sitemap's hand-kept date otherwise (a checkout without history, or GitHub unreachable).
  const sitemapSrc = readFileSync(join(STATIC_DIR, "sitemap.xml"), "utf8");
  const lastmod = loadLastmod(sitemapSrc);
  const ownPaths = new Set();
  for (const file of pageFiles) {
    const rel = relative(PAGES_DIR, file);
    const urlPath = `/${rel.replace(/index\.html$/, "")}`;
    ownPaths.add(urlPath);
    const sources = [relative(ROOT, file), ...(PAGE_SOURCES[rel] ?? [])];
    const date = Bun.spawnSync(["git", "log", "-1", "--format=%cs", "--", ...sources], { cwd: ROOT })
      .stdout.toString()
      .trim();
    if (date) lastmod[urlPath] = date;
  }
  Object.assign(lastmod, await fetchSubprojectDates(lastmod, ownPaths));
  const cvText = {
    "cv/index.html": renderCv(readFileSync(join(SRC_DIR, "content", "cv.yaml"), "utf8"), "en"),
    "cv/ar/index.html": renderCv(readFileSync(join(SRC_DIR, "content", "cv-ar.yaml"), "utf8"), "ar"),
  };

  for (const srcPath of pageFiles) {
    const relPath = relative(PAGES_DIR, srcPath);
    const outPath = join(BUILD_DIR, relPath);
    const isCv = relPath === "cv/index.html" || relPath === "cv/ar/index.html";
    const is404 = relPath === "404.html" || relPath === "ar/404.html";
    const isAr = relPath.startsWith("ar/");

    let html = readFileSync(srcPath, "utf8");
    html = replaceRequired(
      html,
      /<script id="theme-init"><\/script>/,
      `<script>${themeInitJs}</script>`,
      '<script id="theme-init">',
      relPath,
    );
    html = replaceRequired(
      html,
      /<style id="css"><\/style>/,
      `<style id="css">${isCv ? cvCss : mainCss}</style>`,
      '<style id="css">',
      relPath,
    );
    html = replaceRequired(
      html,
      /<script id="js"><\/script>/,
      `<script id="js">${isCv ? cvJs : mainJs}</script>`,
      '<script id="js">',
      relPath,
    );
    // The CV download button falls back to this size when the server sends no usable Content-Length
    if (isCv) {
      const pdf = html.match(/<a class="btn solid" href="\/(cv(?:-ar)?\.pdf)/)?.[1];
      if (!pdf) throw new Error(`Missing CV download link in ${relPath}`);
      const size = statSync(join(STATIC_DIR, pdf)).size;
      html = html.replace('<a class="btn solid"', `<a class="btn solid" data-size="${size}"`);
    }

    if (!isCv) {
      html = replaceRequired(
        html,
        /<header class="nav"><\/header>/,
        isAr ? navAr : nav,
        '<header class="nav">',
        relPath,
      );
      html = replaceRequired(
        html,
        /<footer class="foot"><\/footer>/,
        isAr ? footerAr : footer,
        '<footer class="foot">',
        relPath,
      );
    }

    if (is404) {
      html = replaceRequired(
        html,
        /<style id="p404"><\/style>/,
        `<style id="p404">${css404}</style>`,
        '<style id="p404">',
        relPath,
      );
      html = replaceRequired(
        html,
        /<script id="p404-js"><\/script>/,
        `<script id="p404-js">${js404}</script>`,
        '<script id="p404-js">',
        relPath,
      );
    }

    // The language switch opens the same page in the other language, and search engines get the pair.
    if (!isCv) html = linkTranslation(html, `/${relPath.replace(/index\.html$/, "")}`, ownPages);

    html = applyStoreStats(html, storeStats);
    html = applyGithubStats(html, github, isAr ? "ar" : "en");

    if (isCv) {
      html = replaceRequired(
        html,
        /<div class="vh" id="cv-text"><\/div>/,
        `<div class="vh" id="cv-text">\n${cvText[relPath].html}\n</div>`,
        "cv-text",
        relPath,
      );
    }

    // Public pages get a markdown version; collected now, written after every page is known.
    if (!is404) {
      agentPages.push({ urlPath: `/${relPath.replace(/index\.html$/, "")}`, html, outPath });
      continue;
    }

    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, html);
  }

  const workLinksFor = (re, suffix) =>
    agentPages
      .filter((p) => re.test(p.urlPath))
      .map((p) => ({
        title: pageInfo(p.html).title.replace(suffix, ""),
        url: `https://jawadk.me${p.urlPath}`,
      }));
  const workLinks = workLinksFor(/^\/work\/[^/]+\/$/, /(?: case study)?, Jawad Khan$/);
  const workLinksAr = workLinksFor(/^\/ar\/work\/[^/]+\/$/, /^دراسة حالة |، جواد خان$/g);
  for (const page of agentPages) {
    const { urlPath } = page;
    const isAr = urlPath.startsWith("/ar/");
    const isWork = /^\/(?:ar\/)?work\/[^/]+\/$/.test(urlPath);
    const related = urlPath.startsWith("/cv/") ? [] : isAr ? workLinksAr : workLinks;
    const markdown = toMarkdown(page.html, { urlPath, lastmod, related });
    const html = injectHead(page.html, urlPath, { article: isWork, home: urlPath === "/" || urlPath === "/ar/" });
    mkdirSync(dirname(page.outPath), { recursive: true });
    writeFileSync(page.outPath, html);
    const mdOut = join(BUILD_DIR, mdPathFor(urlPath));
    mkdirSync(dirname(mdOut), { recursive: true });
    writeFileSync(mdOut, markdown);
    Object.assign(page, {
      info: pageInfo(html),
      markdown,
      lastUpdated: lastmod[urlPath],
      text: markdown
        .replace(/[#*_>`[\]()-]+/g, " ")
        .replace(/https?:\/\/\S+/g, "")
        .replace(/\s+/g, " ")
        .trim(),
      facts: isWork ? projectFacts(page.html) : undefined,
    });
  }

  const homeHtml = agentPages.find((p) => p.urlPath === "/").html;
  writeAgentFiles(BUILD_DIR, agentPages, {
    profile: profileFrom(homeHtml),
    today: new Date().toISOString().slice(0, 10),
  });

  if (existsSync(STATIC_DIR)) {
    cpSync(STATIC_DIR, BUILD_DIR, { recursive: true });
    const sitemap = sitemapSrc.replace(/<loc>([^<]+)<\/loc>(\s*)<lastmod>[^<]+<\/lastmod>/g, (m, loc, ws) =>
      lastmod[new URL(loc).pathname] ? `<loc>${loc}</loc>${ws}<lastmod>${lastmod[new URL(loc).pathname]}</lastmod>` : m,
    );
    writeFileSync(join(BUILD_DIR, "sitemap.xml"), sitemap);
  }

  if (existsSync(ASSETS_DIR)) {
    cpSync(ASSETS_DIR, join(BUILD_DIR, "assets"), {
      recursive: true,
      filter: (src) => src !== join(ASSETS_DIR, "src"),
    });
  }

  return {
    pages: pageFiles.map((f) => relative(PAGES_DIR, f)),
    sizes: {
      mainCss: mainCss.length,
      css404: css404.length,
      cvCss: cvCss.length,
      themeInitJs: themeInitJs.length,
      mainJs: mainJs.length,
      js404: js404.length,
      cvJs: cvJs.length,
    },
  };
}

if (import.meta.main) {
  const result = await buildSite();
  console.log(
    `Built ${result.pages.length} pages -> .build/ ` +
      `(main CSS ${result.sizes.mainCss} B, main JS ${result.sizes.mainJs} B, ` +
      `CV CSS ${result.sizes.cvCss} B, CV JS ${result.sizes.cvJs} B)`,
  );
}
