// Copy styles.css, minified, into the <style id="css"> block of every page.
// Inlining removes the render-blocking stylesheet request on first load.
// Run from the repo root after editing styles.css:  node tools/inline.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const PAGES = ['index.html', 'work/circuitvision/index.html'];

const css = readFileSync('styles.css', 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')          // comments
  .replace(/\s+/g, ' ')                       // runs of whitespace
  .replace(/\s*([{}:;,>])\s*/g, '$1')         // space around punctuation
  .replace(/;}/g, '}')
  .replace(/\(\s*([^)]*?)\s*\)/g, '($1)')
  .trim();

for (const page of PAGES) {
  const html = readFileSync(page, 'utf8');
  const out = html.replace(/<style id="css">[\s\S]*?<\/style>/, () => `<style id="css">${css}</style>`);
  if (out === html && !html.includes(`<style id="css">${css}</style>`)) throw new Error(`No <style id="css"> block in ${page}`);
  writeFileSync(page, out);
  console.log(`${page}: ${css.length} bytes of CSS inlined`);
}
