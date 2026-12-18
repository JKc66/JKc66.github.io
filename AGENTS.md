# AGENTS.md

Rules for coding agents working on jawadk.me, Jawad Khan's personal site. Read README.md for the full layout.

## Stack

- Plain HTML, CSS and JS. No framework.
- Source lives in `src/`; `bun run build` writes the deployable site to `.build/`. Never edit `.build/`.
- `edge/` is the Cloudflare Worker in front of GitHub Pages (markdown versions, REST API, MCP server).
- `cli/` is the `jawadk` npm package.

## Commands

- Build: `bun run build`
- Test: `bun test`
- Format and lint: `bun run check:write`

Run the build and the tests before you open a pull request.

## Rules

- Every page has an English and an Arabic version. Change both, and keep their JSON-LD the same.
- Arabic copy follows the arabic-ui skill: https://github.com/JKc66/arabic-ui. No word-for-word translation from English.
- Keep `src/static/robots.txt`, `/llms.txt` and `/ai.txt` in sync (`tools/agents.js` builds the last two).
- Only state facts the site, the CV or a project's own repo already states. Do not invent numbers, awards or quotes.
- Check every changed page on a phone width (360 px) and on desktop.
