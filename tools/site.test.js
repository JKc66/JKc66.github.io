import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { minifyCss, minifyJs } from "./inline.js";

const ROOT = process.cwd();
const PAGES = [
  "index.html",
  "404.html",
  "work/circuitvision/index.html",
  "work/misbar/index.html",
  "work/alshhbaa/index.html",
  "work/nadhir/index.html",
  "ar/index.html",
];
const ALL_HTML = [...PAGES, "cv/index.html"];
const SKIP_DIRS = new Set([".git", ".agents", "node_modules", "pdfjs"]);
const CODE_EXTS = new Set([".html", ".css", ".js", ".mjs", ".py"]);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (CODE_EXTS.has(extname(name))) out.push(p);
  }
  return out;
}

describe("site integrity", () => {
  test("never contains reduced-motion rules or media checks", () => {
    const hits = [];
    for (const file of walk(ROOT)) {
      if (file.endsWith("tools/site.test.js")) continue;
      const text = readFileSync(file, "utf8");
      if (/prefers-reduced-motion|reduced-motion|reducedMotion/i.test(text)) {
        hits.push(file.slice(ROOT.length + 1));
      }
    }
    expect(hits).toEqual([]);
  });

  test("all referenced /assets/ images, fonts, and OG cards exist on disk", () => {
    const missing = [];
    const docs = [
      ...ALL_HTML.map((f) => [f, readFileSync(f, "utf8")]),
      ["styles.css", readFileSync("styles.css", "utf8")],
    ];
    for (const [doc, content] of docs) {
      for (const m of content.matchAll(/(?:https:\/\/jawadk\.me)?(\/assets\/[^"')\s?]+)/g)) {
        if (!existsSync(join(ROOT, m[1].slice(1)))) missing.push(`${doc} -> ${m[1]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  test("inlined CSS and JS match styles.css and site.js on every page", async () => {
    const expectedCss = minifyCss(readFileSync("styles.css", "utf8"));
    const expectedJs = await minifyJs();
    for (const page of PAGES) {
      const html = readFileSync(page, "utf8");
      expect(html.match(/<style id="css">([\s\S]*?)<\/style>/)?.[1]).toBe(expectedCss);
      expect(html.match(/<script id="js">([\s\S]*?)<\/script>/)?.[1]).toBe(expectedJs);
    }
  });
});
