import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import {
  ASSETS_DIR,
  BUILD_DIR,
  buildSite,
  bundleCss,
  bundleJs,
  PAGES_DIR,
  ROOT,
  SCRIPTS_DIR,
  STYLES_DIR,
} from "./build.js";

const SKIP_DIRS = new Set([".git", ".agents", ".build", "node_modules", "pdfjs", "src"]);
const CODE_EXTS = new Set([".html", ".css", ".js", ".mjs", ".py"]);

function walk(dir, out = [], skip = SKIP_DIRS) {
  for (const name of readdirSync(dir)) {
    if (skip.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out, skip);
    else if (CODE_EXTS.has(extname(name))) out.push(p);
  }
  return out;
}

describe("site integrity", () => {
  test("never contains reduced-motion rules or media checks", () => {
    const hits = [];
    for (const dir of [join(ROOT, "src"), join(ROOT, "tools")]) {
      for (const file of walk(dir, [], new Set(["pdfjs", "static"]))) {
        if (file.endsWith("tools/site.test.js")) continue;
        const text = readFileSync(file, "utf8");
        if (/prefers-reduced-motion|reduced-motion|reducedMotion/i.test(text)) {
          hits.push(file.slice(ROOT.length + 1));
        }
      }
    }
    expect(hits).toEqual([]);
  });

  test("all referenced /assets/ images, fonts, and OG cards exist on disk", () => {
    const missing = [];
    const sourceFiles = walk(join(ROOT, "src"), [], new Set(["static"]));
    for (const file of sourceFiles) {
      const content = readFileSync(file, "utf8");
      for (const m of content.matchAll(/(?:https:\/\/jawadk\.me)?(\/assets\/[^"')\s?]+)/g)) {
        if (!existsSync(join(ASSETS_DIR, m[1].slice("/assets/".length)))) {
          missing.push(`${file.slice(ROOT.length + 1)} -> ${m[1]}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  test("builds cleanly into .build/ with matching inlined CSS, JS, partials, and static assets", async () => {
    const result = await buildSite();
    expect(result.pages).toContain("index.html");
    expect(result.pages).toContain("404.html");
    expect(result.pages).toContain("ar/index.html");
    expect(result.pages).toContain("cv/index.html");
    expect(result.pages).toContain("cv/ar/index.html");
    expect(result.pages).toContain("work/circuitvision/index.html");
    expect(result.pages).toContain("work/misbar/index.html");
    expect(result.pages).toContain("work/alshhbaa/index.html");
    expect(result.pages).toContain("work/nadhir/index.html");
    expect(result.pages).toContain("work/whatsrecall/index.html");
    expect(result.pages).toContain("work/agent-skills/index.html");

    const expectedMainCss = await bundleCss(join(STYLES_DIR, "main.css"));
    const expectedCvCss = await bundleCss(join(STYLES_DIR, "cv.css"));
    const expected404Css = await bundleCss(join(STYLES_DIR, "404.css"));
    const expectedMainJs = await bundleJs(join(SCRIPTS_DIR, "main.js"));
    const expectedCvJs = await bundleJs(join(SCRIPTS_DIR, "cv.js"));
    const expected404Js = await bundleJs(join(SCRIPTS_DIR, "not-found.js"));

    for (const rel of result.pages) {
      const outPath = join(BUILD_DIR, rel);
      expect(existsSync(outPath)).toBe(true);
      const html = readFileSync(outPath, "utf8");

      if (rel === "cv/index.html" || rel === "cv/ar/index.html") {
        expect(html.match(/<style id="css">([\s\S]*?)<\/style>/)?.[1]).toBe(expectedCvCss);
        expect(html.match(/<script id="js">([\s\S]*?)<\/script>/)?.[1]).toBe(expectedCvJs);
      } else {
        expect(html.match(/<style id="css">([\s\S]*?)<\/style>/)?.[1]).toBe(expectedMainCss);
        expect(html.match(/<script id="js">([\s\S]*?)<\/script>/)?.[1]).toBe(expectedMainJs);
        expect(html).toContain('<header class="nav" id="top">');
        expect(html).toContain('<footer class="foot">');
      }

      if (rel === "404.html") {
        expect(html.match(/<style id="p404">([\s\S]*?)<\/style>/)?.[1]).toBe(expected404Css);
        expect(html.match(/<script id="p404-js">([\s\S]*?)<\/script>/)?.[1]).toBe(expected404Js);
      }
    }

    for (const required of [
      "CNAME",
      "robots.txt",
      "sitemap.xml",
      "site.webmanifest",
      "favicon.ico",
      "favicon.svg",
      "apple-touch-icon.png",
      "cv.pdf",
      "cv-ar.pdf",
      "cv/pdfjs/pdf.min.js",
      "cv/pdfjs/pdf.worker.min.js",
      "assets/og.jpg",
      "assets/fonts/newsreader-500.5613e2fc.woff2",
    ]) {
      expect(existsSync(join(BUILD_DIR, required))).toBe(true);
    }

    // Agent-readable output: llms.txt, discovery files and a markdown twin per public page.
    for (const required of [
      "llms.txt",
      "llms-full.txt",
      "index.md",
      "ar/index.md",
      ".well-known/agent-skills/index.json",
      ".well-known/ai-catalog.json",
    ]) {
      expect(existsSync(join(BUILD_DIR, required))).toBe(true);
    }
    const llms = readFileSync(join(BUILD_DIR, "llms.txt"), "utf8");
    expect(llms.startsWith("# Jawad Khan")).toBe(true);
    for (const [, url] of llms.matchAll(/\]\((https:\/\/jawadk\.me\/[^)]*\.md)\)/g)) {
      expect(existsSync(join(BUILD_DIR, url.replace("https://jawadk.me/", "")))).toBe(true);
    }
    const home = readFileSync(join(BUILD_DIR, "index.html"), "utf8");
    expect(home).toContain('<link rel="alternate" type="text/markdown" href="https://jawadk.me/index.md">');
    expect(readFileSync(join(BUILD_DIR, "work/misbar/index.html"), "utf8")).toContain('"@type":"Article"');

    // Search: every page of ours in the sitemap must be indexable, and both CVs must carry their text.
    const sitemap = readFileSync(join(BUILD_DIR, "sitemap.xml"), "utf8");
    const listed = [...sitemap.matchAll(/<loc>https:\/\/jawadk\.me\/([^<]*)<\/loc>/g)].map(([, p]) => `${p}index.html`);
    for (const rel of result.pages.filter((p) => !p.endsWith("404.html"))) {
      expect(listed).toContain(rel);
      expect(readFileSync(join(BUILD_DIR, rel), "utf8")).not.toMatch(/<meta name="robots" content="[^"]*noindex/);
    }
    expect(readFileSync(join(BUILD_DIR, "cv/index.html"), "utf8")).toContain("<h2>Experience</h2>");
    expect(readFileSync(join(BUILD_DIR, "cv/ar/index.html"), "utf8")).toContain("<h2>الخبرة العملية</h2>");

    // Every page has an Arabic version, and the language switch opens it (and back).
    for (const rel of result.pages.filter((p) => !p.startsWith("ar/") && !p.startsWith("cv/"))) {
      const ar = `ar/${rel}`;
      expect(result.pages).toContain(ar);
      if (rel === "404.html") continue;
      const url = `/${rel.replace(/index\.html$/, "")}`;
      expect(readFileSync(join(BUILD_DIR, rel), "utf8")).toContain(`<a class="lang" href="/ar${url}"`);
      const arHtml = readFileSync(join(BUILD_DIR, ar), "utf8");
      expect(arHtml).toContain('<html lang="ar" dir="rtl">');
      expect(arHtml).toContain(`<a class="lang" href="${url}"`);
      expect(arHtml).toContain(`<link rel="alternate" hreflang="ar" href="https://jawadk.me/ar${url}">`);
    }

    expect(existsSync(join(BUILD_DIR, "assets/src"))).toBe(false);
    expect(walk(PAGES_DIR).length).toBe(result.pages.length);
  });
});
