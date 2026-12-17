// Tell IndexNow engines (Bing, Yandex, Seznam...) which pages exist, after a deploy.
// Usage: bun tools/indexnow.js   (reads the URLs from src/static/sitemap.xml)
// The key is public by design: it is served at https://jawadk.me/<key>.txt to prove we own the site.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const STATIC = join(process.cwd(), "src", "static");
const key = readdirSync(STATIC)
  .find((f) => /^[0-9a-f]{32}\.txt$/.test(f))
  ?.slice(0, -4);
const urlList = [...readFileSync(join(STATIC, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => m[1])
  .filter((u) => u.startsWith("https://jawadk.me/"));

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: "jawadk.me", key, keyLocation: `https://jawadk.me/${key}.txt`, urlList }),
});
console.log(`IndexNow: ${res.status} for ${urlList.length} URLs`);
