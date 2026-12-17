import { expect, test } from "bun:test";
import { renderCalendar } from "../src/scripts/github-calendar.js";
import { renderTerminal, terminalLines } from "../src/scripts/github-terminal.js";
import { renderGithub } from "../src/scripts/github-view.js";
import { applyGithubStats, commitFacts, loadSnapshot, parseCalendar, summarize } from "./github-stats.js";

const cell = (i, date) =>
  `<td tabindex="0" data-ix="${i}" data-date="${date}" id="contribution-day-component-${i}" data-level="1" role="gridcell" class="ContributionCalendar-day"></td>`;
const tip = (i, text) =>
  `<tool-tip id="tooltip-${i}" for="contribution-day-component-${i}" popover="manual" class="sr-only">${text}</tool-tip>`;

test("reads daily counts from GitHub's contribution calendar", () => {
  const html = `<h2 class="f4 text-normal mb-2">\n  1,003 contributions\n  in 2025\n</h2>${cell(0, "2025-01-05")}${cell(1, "2025-01-06")}${cell(2, "2025-01-07")}${tip(0, "No contributions on January 5th.")}${tip(1, "1 contribution on January 6th.")}${tip(2, "1,002 contributions on January 7th.")}`;
  expect(parseCalendar(html)).toEqual({ total: 1003, days: { "2025-01-06": 1, "2025-01-07": 1002 } });
  // A page that doesn't add up is not trusted.
  expect(parseCalendar(html.replace("1,003 contributions", "9 contributions"))).toBeNull();
  expect(parseCalendar("<p>nothing</p>")).toBeNull();
});

test("counts commit hours in Riyadh time and languages by repo", () => {
  const items = [
    { commit: { author: { date: "2026-03-14T14:10:00Z" } }, repository: { full_name: "JKc66/A" } },
    { commit: { author: { date: "2026-03-14T23:30:00+02:00" } }, repository: { full_name: "JKc66/B" } },
  ];
  const out = commitFacts(items, { "jkc66/a": "TypeScript" });
  expect(out.count).toBe(2);
  expect(out.hours[17]).toBe(1);
  expect(out.hours[0]).toBe(1);
  expect(out.languages).toEqual({ TypeScript: 1 });
});

const commits = { count: 0, hours: Array(24).fill(0), languages: {} };
const fixture = {
  user: "JKc66",
  asOf: "2026-01-14",
  profile: { repos: 2, stars: 5 },
  years: {
    2025: {
      total: 104,
      days: { "2025-03-01": 1, "2025-03-02": 2, "2025-03-03": 1, "2025-06-10": 100 },
      daysSource: "calendar",
      commits,
      prs: { opened: 4, merged: 3 },
    },
    2026: { total: 20, days: { "2026-01-05": 20 }, daysSource: "commits", commits, prs: { opened: 0, merged: 0 } },
  },
};

test("summarizes each year and all time", () => {
  const view = summarize(fixture);
  expect(view.years).toEqual([2025, 2026]);
  const y25 = view.views["2025"];
  expect(y25.streak).toEqual({ days: 3, from: "2025-03-01", to: "2025-03-03" });
  expect(y25.busiest).toEqual({ date: "2025-06-10", n: 100 });
  expect(y25.bars[2]).toBe(4);
  expect(y25.best).toBe(5);
  expect(y25.weekdays[6]).toBe(2); // 2 Mar 2025 was a Sunday
  expect(y25.prevPerWeek).toBeNull();
  const y26 = view.views["2026"];
  expect(y26.partial).toBe(true);
  expect(y26.perWeek).toBe(10); // 20 in the first two weeks
  expect(y26.fromCommits).toBe(true);
  expect(view.views.all.total).toBe(124);
  expect(view.views.all.bars).toEqual([104, 20]);
  expect(view.views.all.prs).toEqual({ opened: 4, merged: 3 });
});

test("puts the section into the page with every year embedded", () => {
  const view = summarize(fixture);
  const page = '<main><div class="gh-app reveal" data-gh></div></main>';
  const out = applyGithubStats(page, view, "en");
  expect(out).toContain('data-year="2026" aria-pressed="true"');
  expect(out).toContain('data-year="all" aria-pressed="false"');
  expect(out).toContain("Contributions in 2026 so far");
  const json = out.match(/<script type="application\/json" id="gh-data">([\s\S]*?)<\/script>/)[1];
  expect(JSON.parse(json).views["2025"].total).toBe(104);
  expect(applyGithubStats("<p>no section</p>", view, "en")).toBe("<p>no section</p>");
});

test("the committed snapshot renders in English and Arabic for every year", () => {
  const data = loadSnapshot();
  const view = summarize(data);
  for (const key of Object.keys(data.years)) {
    expect(view.views[key].total).toBe(data.years[key].total);
    if (data.years[key].daysSource === "calendar") {
      expect(view.views[key].bars.reduce((a, b) => a + b, 0)).toBe(data.years[key].total);
    }
  }
  for (const key of [...Object.keys(data.years), "all"]) {
    expect(renderGithub(view, key, "en")).toContain('class="bento"');
    expect(renderGithub(view, key, "ar")).toContain("كل السنوات");
    expect(renderCalendar(view, key, "en")).toContain('class="cal-facts"');
    expect(renderCalendar(view, key, "ar")).toContain("أطول سلسلة");
    expect(renderTerminal(view, key)).toContain("git wrapped --user JKc66");
  }
});

test("keeps active days and a day-by-day list for the calendar", () => {
  const view = summarize(fixture);
  expect(view.views["2025"].active).toBe(4);
  expect(view.views["2025"].span).toBe(365);
  expect(view.views["2026"].span).toBe(14); // 1 to 14 January
  expect(view.views.all.active).toBe(5);
  expect(view.daily["2025"]).toHaveLength(365);
  expect(view.daily["2025"][59]).toBe(1); // 1 March
  expect(view.daily["2026"]).toHaveLength(14);
  expect(view.daily["2026"][4]).toBe(20);
});

test("draws the calendar and the terminal from the same numbers", () => {
  const view = summarize(fixture);
  const cal = renderCalendar(view, "2025", "en");
  // 1 January 2025 was a Wednesday: three blank cells first, then 365 days.
  expect(cal.match(/<i class="x"/g)).toHaveLength(3);
  expect(cal.match(/<i class="l\d" style/g)).toHaveLength(365);
  expect(cal).toContain("I pushed code on <b>4 of 365 days</b> (1%)");
  expect(cal).toContain('title="10 Jun: 100"');
  expect(renderCalendar(view, "all", "en").match(/class="cal-yr"/g)).toHaveLength(2);
  expect(renderCalendar(view, "2025", "ar")).toContain("رفعتُ شيفرة في");

  const lines = terminalLines(view, "2025");
  expect(lines[0]).toContain("--year 2025");
  expect(lines.some((l) => l.includes("Jun") && l.includes("← best"))).toBe(true);
  expect(lines.at(-1)).toContain('class="cur"');
});

test("counts Arabic nouns with the right plural form", async () => {
  const { arCount, AR_COUNT } = await import("../src/scripts/github-view.js");
  expect(arCount(1, AR_COUNT.day)).toBe("يوم واحد");
  expect(arCount(2, AR_COUNT.day)).toBe("يومين");
  expect(arCount(5, AR_COUNT.day)).toBe("5 أيام");
  expect(arCount(28, AR_COUNT.day)).toBe("28 يومًا");
  expect(arCount(100, AR_COUNT.day)).toBe("100 يوم");
  expect(arCount(1608, AR_COUNT.day)).toBe("1,608 أيام");
  expect(arCount("1,215", AR_COUNT.day)).toBe("1,215 يومًا");
});
