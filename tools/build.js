// Build the static site from src/ and assets/ into .build/.
// Usage: bun tools/build.js

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { injectHead, mdPathFor, pageInfo, toMarkdown, writeAgentFiles } from "./agents.js";
import { applyGithubStats, loadSnapshot, summarize } from "./github-stats.js";
import { applyStoreStats, fetchStoreStats } from "./store-stats.js";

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

  const agentPages = [];

  for (const srcPath of pageFiles) {
    const relPath = relative(PAGES_DIR, srcPath);
    const outPath = join(BUILD_DIR, relPath);
    const isCv = relPath === "cv/index.html" || relPath === "cv/ar/index.html";
    const is404 = relPath === "404.html";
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

    html = applyStoreStats(html, storeStats);
    html = applyGithubStats(html, github, isAr ? "ar" : "en");

    // Public pages get a markdown twin (index.md) that agents can read.
    if (!isCv && !is404) {
      const urlPath = `/${relPath.replace(/index\.html$/, "")}`;
      const markdown = toMarkdown(html);
      html = injectHead(html, urlPath, { article: urlPath.startsWith("/work/") });
      const mdOut = join(BUILD_DIR, mdPathFor(urlPath));
      mkdirSync(dirname(mdOut), { recursive: true });
      writeFileSync(mdOut, markdown);
      agentPages.push({ urlPath, info: pageInfo(html), markdown });
    }

    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, html);
  }

  writeAgentFiles(BUILD_DIR, agentPages);

  if (existsSync(STATIC_DIR)) {
    cpSync(STATIC_DIR, BUILD_DIR, { recursive: true });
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
