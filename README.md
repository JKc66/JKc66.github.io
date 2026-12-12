# jawadk.me

Personal site of Jawad Khan. Plain HTML and CSS, served by GitHub Pages behind Cloudflare.

## Editing

- **Styles:** edit `styles.css`, then run `node tools/inline.mjs`. It copies the CSS, minified, into the `<style id="css">` block of `index.html` and `work/circuitvision/index.html`, so no stylesheet blocks the first paint.
- **Images:** put the full-size source in `assets/`, add it to `JOBS` in `tools/images.py`, run `python3 tools/images.py`, and use the printed `assets/img/name-<width>.<hash>.webp` files in a `srcset`. A changed image always gets a new name.
- **Fonts:** self-hosted in `assets/fonts/`, with a hash in each name.
- **CV:** built from the `Jawad_CV` repo with RenderCV, then `./update_site_cv.sh` copies `cv.pdf` here and bumps the version in `cv/index.html`.
- **Social preview:** `assets/og.png` is a screenshot of `tools/og.html` at 1200×630.

## Caching

Everything under `/assets/` has a content hash in its name, so it is safe to cache for a year. GitHub Pages can't set that header; add a Cloudflare Cache Rule for `jawadk.me/assets/*` with Browser TTL 1 year and Edge TTL 1 month.
