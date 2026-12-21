# jawadk.me

Personal site of Jawad Khan. Plain HTML, CSS, and JS, built into `.build/` and deployed to GitHub Pages via GitHub Actions behind Cloudflare.

## Structure

- `src/pages/` — Clean page HTML (`index.html`, `cv/index.html`, `404.html`, `work/*/index.html`, `developers/`, `mcp/`, `privacy/`), with the Arabic version of each under `ar/` (the CV's is `cv/ar/`). The build points each page's language switch at its translation.
- `src/partials/` — Shared `<header>` and `<footer>` fragments (`en` and `ar`).
- `src/styles/` — Modular CSS (`tokens.css`, `base.css`, `nav.css`, `hero.css`, `how.css`, `work.css`, `wins.css`, `github.css`, `experience.css`, `contact.css`, `footer.css`, `case-study.css`, `rtl.css`, `motion.css`, `404.css`, `cv.css`) imported via `main.css`.
- `src/scripts/` — Modular JS (`theme-init.js`, `main.js`, `theme.js`, `nav.js`, `instagram.js`, `reveal.js`, `board.js`, `github.js`, `github-view.js`, `footer.js`, `not-found.js`, `cv.js`).
- `src/static/` — Root static files (`CNAME`, `robots.txt`, `sitemap.xml`, `site.webmanifest`, favicons, `cv.pdf`, and `cv/pdfjs/`).
- `assets/` — Self-hosted fonts, logos, OG images, and responsive WebP media (`assets/src/` keeps unshipped originals and is excluded from `.build/`).
- `src/data/github.json` — GitHub activity for the "My year in code" section. The build only reads it.
- `tools/github-stats.js` — Updates `src/data/github.json` from GitHub when you run it by hand (see Commands).
- `tools/build.js` — Bundles and minifies CSS & JS with Bun, injects shared partials into each page, and emits the deployable site to `.build/`.

## Commands

- **Build to `.build/`:** `bun run build`
- **Format & lint (Biome):** `bun run check:write` (or `bun run check` in CI)
- **Format only (Biome):** `bun run format`
- **Verify integrity & build:** `bun test`
- **Update GitHub numbers:** `GITHUB_TOKEN=$(gh auth token) bun tools/github-stats.js`, then commit `src/data/github.json`

## Design & Assets

- **Design:** Warm off-white by day (`#f7f6f3`) and near-black by night (`#111111`), Newsreader serif headings over DM Sans (with Readex Pro for Arabic), one blue accent, and high-voltage yellow for the tools ribbon, wins, and signal traces.
- **Performance:** `bun run build` inlines minified CSS, JS, and theme initialization directly into `.build/*.html` so nothing blocks first paint.
- **GitHub Pages:** `.github/workflows/deploy.yml` runs `bun run build`, runs `bun test`, and publishes `.build/` using `actions/deploy-pages`.
- **Caching:** Everything under `/assets/` has a content hash in its name, so it is safe to cache for a year via Cloudflare Cache Rules (`jawadk.me/assets/*`).
