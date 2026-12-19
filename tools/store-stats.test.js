import { expect, test } from "bun:test";
import { applyStoreStats, floorPlus, parseStoreStats } from "./store-stats.js";

test("reads users and rating from Chrome Web Store text", () => {
  const page =
    "<div>5.0</div><p>Ratings are updated daily and may not reflect the most recent reviews.</p>" +
    "<span>3 ratings</span><div>1,333users</div>";
  expect(parseStoreStats(page)).toEqual({ users: 1333, rating: "5.0", ratings: 3 });
  expect(parseStoreStats("<p>nothing here</p>")).toBeNull();
});

test("swaps numbers only inside data-stats elements", () => {
  const html = '<p>12 apps</p><p class="role" data-stats="iu"><b>300+ users</b> · 5.0 stars from 3 ratings</p>';
  const out = applyStoreStats(html, { iu: { users: 1333, rating: "4.8", ratings: 12 } });
  expect(out).toBe('<p>12 apps</p><p class="role" data-stats="iu"><b>1,300+ users</b> · 4.8 stars from 12 ratings</p>');
  expect(applyStoreStats(html, {})).toBe(html);
});

test("shows user counts as a floor", () => {
  expect(floorPlus(355)).toBe("300+");
  expect(floorPlus(1333)).toBe("1,300+");
  expect(floorPlus(42)).toBe("42");
});
