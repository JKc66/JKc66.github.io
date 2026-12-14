// Copy shared assets into every HTML page (CSS, JS, nav, footer):
//   bun tools/inline.js
import { readFileSync, writeFileSync } from "node:fs";

const PAGES = [
  "index.html",
  "404.html",
  "work/circuitvision/index.html",
  "work/misbar/index.html",
  "work/alshhbaa/index.html",
  "work/nadhir/index.html",
  "work/whatsrecall/index.html",
  "work/agent-skills/index.html",
  "ar/index.html",
];

export function minifyCss(raw) {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{}:;,>])\s*/g, "$1")
    .replace(/;}/g, "}")
    .replace(/\(\s*([^)]*?)\s*\)/g, "($1)")
    .trim();
}

export async function minifyJs() {
  const res = await Bun.build({
    entrypoints: ["./site.js"],
    minify: true,
    target: "browser",
    format: "esm",
  });
  if (!res.success) {
    throw new Error(res.logs.map((l) => l.message).join("\n"));
  }
  return (await res.outputs[0].text()).trim();
}

if (import.meta.main) {
  const css = minifyCss(readFileSync("styles.css", "utf8"));
  const js = await minifyJs();
  const indent = (block, pad = "    ") =>
    block
      .split("\n")
      .map((line, i) => (i === 0 || !line ? line : pad + line))
      .join("\n");
  const nav = indent(readFileSync("tools/nav.html", "utf8").trim());
  const footer = indent(readFileSync("tools/footer.html", "utf8").trim());
  const navAr = indent(readFileSync("tools/nav.ar.html", "utf8").trim());
  const footerAr = indent(readFileSync("tools/footer.ar.html", "utf8").trim());

  for (const page of PAGES) {
    let html = readFileSync(page, "utf8");
    const swap = (re, text, what) => {
      if (!re.test(html)) throw new Error(`No ${what} in ${page}`);
      html = html.replace(re, () => text);
    };
    swap(/<style id="css">[\s\S]*?<\/style>/, `<style id="css">${css}</style>`, '<style id="css">');
    swap(/<script id="js">[\s\S]*?<\/script>/, `<script id="js">${js}</script>`, '<script id="js">');
    const ar = page.startsWith("ar/");
    swap(/<header class="nav"[\s\S]*?<\/header>/, ar ? navAr : nav, '<header class="nav">');
    swap(/<footer class="foot">[\s\S]*?<\/footer>/, ar ? footerAr : footer, '<footer class="foot">');
    writeFileSync(page, html);
    console.log(`${page}: ${css.length} B CSS, ${js.length} B JS`);
  }
}
