# jawadk.me

Personal site of Jawad Khan. Plain HTML and CSS, served by GitHub Pages behind Cloudflare.

## Editing

- **Shared parts:** edit `styles.css`, `site.js` or `tools/footer.html`, then run `node tools/inline.mjs`. It copies the CSS and JS, minified (JS through esbuild via npx), and the footer into every page listed in `PAGES` (home, the three case studies and `404.html`), so nothing blocks the first paint.
- **Design:** neutral black and white backgrounds with one blue accent (`#7aa2ff` dark, `#2457d6` light) and soft rounded corners. The hero is an inline SVG landscape, mountains above the clouds, with a sun by day and a moon and stars by night; it crossfades when the theme changes. Motion uses transform and opacity only and pauses off-screen.
- **Images:** put the full-size source in `assets/` or `assets/src/`, add it to `JOBS` in `tools/images.py`, run `python3 tools/images.py`, and use the printed `assets/img/name-<width>.<hash>.webp` files in a `srcset`. A changed image always gets a new name.
- **Fonts:** self-hosted in `assets/fonts/`, with a hash in each name.
- **CV:** built from the `Jawad_CV` repo with RenderCV, then `./update_site_cv.sh` copies `cv.pdf` here and bumps the version in `cv/index.html`.
- **Social preview:** `assets/og.png` is a screenshot of `tools/og.html` at 1200×630, served from the local server. Bump the `?v=` on `og:image` when it changes.
- **404:** `404.html` is GitHub Pages' not-found page.

## Caching

Everything under `/assets/` has a content hash in its name, so it is safe to cache for a year. GitHub Pages can't set that header; add a Cloudflare Cache Rule for `jawadk.me/assets/*` with Browser TTL 1 year and Edge TTL 1 month.
