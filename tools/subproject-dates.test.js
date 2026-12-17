import { expect, test } from "bun:test";
import { subprojectRepos } from "./subproject-dates.js";

test("subproject paths are top-level sitemap paths that are not this repo's pages", () => {
  const lastmod = { "/": "d", "/cv/": "d", "/work/misbar/": "d", "/CircuitVision/": "d", "/IBex_intro/": "d" };
  const own = new Set(["/", "/cv/", "/work/misbar/"]);
  expect(subprojectRepos(lastmod, own)).toEqual([
    { path: "/CircuitVision/", repo: "CircuitVision" },
    { path: "/IBex_intro/", repo: "IBex_intro" },
  ]);
});
