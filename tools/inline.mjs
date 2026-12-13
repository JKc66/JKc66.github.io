// Copy the shared parts into every page:
//   styles.css (minified)  -> <style id="css">
//   site.js (minified)     -> <script id="js">
//   tools/nav.html         -> <header class="nav">
//   tools/footer.html      -> <footer class="foot">
// Inlining removes render-blocking requests on first load.
// Run from the repo root after editing any of them:  node tools/inline.mjs
// JS minifying uses esbuild through npx (fetched on first run).
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const PAGES = ['index.html', '404.html', 'work/circuitvision/index.html', 'work/misbar/index.html', 'work/alshhbaa/index.html', 'work/nadhir/index.html', 'ar/index.html'];

const css = readFileSync('styles.css', 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')          // comments
  .replace(/\s+/g, ' ')                       // runs of whitespace
  .replace(/\s*([{}:;,>])\s*/g, '$1')         // space around punctuation
  .replace(/;}/g, '}')
  .replace(/\(\s*([^)]*?)\s*\)/g, '($1)')
  .trim();

const js = execFileSync('npx', ['-y', 'esbuild@0.24.0', '--minify', '--loader=js', '--target=es2019'], { input: readFileSync('site.js') })
  .toString().trim();

const nav = readFileSync('tools/nav.html', 'utf8').trim();
const footer = readFileSync('tools/footer.html', 'utf8').trim();
const navAr = readFileSync('tools/nav.ar.html', 'utf8').trim();
const footerAr = readFileSync('tools/footer.ar.html', 'utf8').trim();

for (const page of PAGES) {
  let html = readFileSync(page, 'utf8');
  const swap = (re, text, what) => {
    if (!re.test(html)) throw new Error(`No ${what} in ${page}`);
    html = html.replace(re, () => text);
  };
  swap(/<style id="css">[\s\S]*?<\/style>/, `<style id="css">${css}</style>`, '<style id="css">');
  swap(/<script id="js">[\s\S]*?<\/script>/, `<script id="js">${js}</script>`, '<script id="js">');
  const ar = page.startsWith('ar/');
  swap(/<header class="nav"[\s\S]*?<\/header>/, ar ? navAr : nav, '<header class="nav">');
  swap(/<footer class="foot">[\s\S]*?<\/footer>/, ar ? footerAr : footer, '<footer class="foot">');
  writeFileSync(page, html);
  console.log(`${page}: ${css.length} B CSS, ${js.length} B JS`);
}
