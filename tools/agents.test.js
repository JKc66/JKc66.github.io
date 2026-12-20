import { beforeAll, describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LIMITS, mcpToolList, TOOLS, toolByName } from "./agent-tools.js";
import { BUILD_DIR, buildSite } from "./build.js";

let catalog;
const read = (rel) => readFileSync(join(BUILD_DIR, rel), "utf8");

beforeAll(async () => {
  await buildSite();
  catalog = JSON.parse(read("data/catalog.json"));
});

describe("agent read catalog", () => {
  test("every public page has a markdown version, in both URL forms", () => {
    for (const page of [
      "/",
      "/ar/",
      "/cv/",
      "/cv/ar/",
      "/mcp/",
      "/privacy/",
      "/work/",
      ...catalog.projects.map((p) => new URL(p.url).pathname),
    ]) {
      expect(existsSync(join(BUILD_DIR, page, "index.md"))).toBe(true);
      if (page !== "/") expect(existsSync(join(BUILD_DIR, `${page.slice(0, -1)}.md`))).toBe(true);
    }
    expect(read("work/misbar.md").startsWith("# Misbar case study, Jawad Khan")).toBe(true);
  });

  test("discovery files list exactly the server's tools", () => {
    const names = TOOLS.map((t) => t.name).sort();
    expect(JSON.parse(read(".well-known/mcp.json")).tools.sort()).toEqual(names);
    expect(
      JSON.parse(read(".well-known/mcp/server-card.json"))
        .tools.map((t) => t.name)
        .sort(),
    ).toEqual(names);
    expect(
      mcpToolList()
        .map((t) => t.name)
        .sort(),
    ).toEqual(names);
  });

  test("OpenAPI covers one REST path per tool", () => {
    const spec = JSON.parse(read("openapi.json"));
    for (const t of TOOLS) {
      expect(spec.paths[t.rest.path].get.operationId).toBe(t.name);
    }
    expect(Object.keys(spec.paths).length).toBe(TOOLS.length);
  });

  test("limits are capped", () => {
    expect(
      toolByName.search_portfolio.run(catalog, { query: "the and model", limit: 999 }).results.length,
    ).toBeLessThanOrEqual(LIMITS.search);
    expect(toolByName.list_projects.run(catalog, { limit: 999 }).projects.length).toBeLessThanOrEqual(LIMITS.projects);
  });

  test("tools return the same facts as the pages", () => {
    const misbar = toolByName.get_project.run(catalog, { slug: "misbar" });
    expect(misbar.facts.result).toContain("1st place");
    expect(toolByName.get_profile.run(catalog).name).toBe("Jawad Khan");
    expect(() => toolByName.get_project.run(catalog, { slug: "nope" })).toThrow();
  });

  test("no private fields in the catalog", () => {
    const text = JSON.stringify(catalog);
    expect(text).not.toMatch(/"(token|password|userId|secret)"/i);
  });
});
