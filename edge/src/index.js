// Cloudflare Worker in front of the GitHub Pages site (route jawadk.me/*).
// Agents that ask for markdown (Accept: text/markdown, or Claude-User/ChatGPT-User/Perplexity-User
// without asking for HTML) get the page's markdown twin (<page>/index.md). Everyone else gets the
// normal page, with Link headers that point agents at the machine-readable files.

const AGENT_UA = /(Claude-User|ChatGPT-User|Perplexity-User)/i;
const LINKS = [
  '</llms.txt>; rel="describedby"; type="text/plain"',
  '</.well-known/ai-catalog.json>; rel="service-desc"; type="application/json"',
  '</.well-known/agent-skills/index.json>; rel="service-doc"; type="application/json"',
  '</sitemap.xml>; rel="sitemap"; type="application/xml"',
];

// Pages built by this repo; other paths (/CircuitVision/, /IBex_intro/ ...) are separate repos with no twin.
const HAS_TWIN = /^\/(ar\/|work\/[a-z0-9-]+\/)?$/;
const isPage = (path) => path.endsWith("/") || !/\.[a-z0-9]+$/i.test(path);

function wantsMarkdown(req) {
  const accept = req.headers.get("accept") || "";
  if (/text\/markdown/i.test(accept)) return true;
  return AGENT_UA.test(req.headers.get("user-agent") || "") && !/text\/html/i.test(accept);
}

export default {
  async fetch(req) {
    const url = new URL(req.url);
    if ((req.method !== "GET" && req.method !== "HEAD") || !isPage(url.pathname)) return fetch(req);

    if (wantsMarkdown(req)) {
      const dir = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
      const md = await fetch(new URL(`${dir}index.md`, url), { cf: { cacheTtl: 600 } });
      if (md.ok) {
        const body = await md.text();
        const headers = new Headers({
          "content-type": "text/markdown; charset=utf-8",
          vary: "Accept, User-Agent",
          "cache-control": "public, max-age=600",
          "x-markdown-tokens": String(Math.ceil(body.length / 4)),
          link: [`<${url.origin}${url.pathname}>; rel="canonical"`, ...LINKS].join(", "),
        });
        return new Response(req.method === "HEAD" ? null : body, { headers });
      }
    }

    const res = await fetch(req);
    if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
    const out = new Response(res.body, res);
    out.headers.set("vary", "Accept, User-Agent");
    const dir = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
    const alt = HAS_TWIN.test(dir) ? [`<${dir}index.md>; rel="alternate"; type="text/markdown"`] : [];
    out.headers.set("link", [...alt, ...LINKS].join(", "));
    return out;
  },
};
