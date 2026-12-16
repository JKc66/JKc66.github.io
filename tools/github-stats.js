// GitHub activity for the "My year in code" section on the home page.
//
// src/data/github.json is the committed data; the build only reads it, so builds never call GitHub.
// Update it by hand when you want fresh numbers:  GITHUB_TOKEN=$(gh auth token) bun tools/github-stats.js
// Each part is refreshed from GitHub and keeps the current data if GitHub can't be read:
//   - contribution calendars (public and private work), one page per year
//   - pull requests, stars and repos (search API)
//   - public commits for this year and last year (search API, needs GITHUB_TOKEN), for hours and languages

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderGithub } from "../src/scripts/github-view.js";

export const SNAPSHOT_PATH = join(import.meta.dir, "..", "src", "data", "github.json");
const API = "https://api.github.com";
const UA = "Mozilla/5.0 (jawadk.me build)";
const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;

export function loadSnapshot(path = SNAPSHOT_PATH) {
  return JSON.parse(readFileSync(path, "utf8"));
}

// ---------- parsing ----------

// Reads GitHub's contribution calendar fragment: <td data-date id> cells and their <tool-tip for=id> labels.
export function parseCalendar(html) {
  const heading = html.match(/([\d,]+)\s+contributions?\s+in\s+(?:the\s+last\s+year|\d{4})/i);
  const ids = new Map();
  for (const m of html.matchAll(/<td\b[^>]*>/g)) {
    const date = m[0].match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    const id = m[0].match(/\bid="([^"]+)"/)?.[1];
    if (date && id) ids.set(id, date);
  }
  const days = {};
  for (const m of html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const date = ids.get(m[1]);
    const n = m[2].match(/^\s*([\d,]+)\s+contributions?\b/i);
    if (date && n) days[date] = Number.parseInt(n[1].replace(/,/g, ""), 10);
  }
  if (!heading || !ids.size) return null;
  const total = Number.parseInt(heading[1].replace(/,/g, ""), 10);
  const sum = Object.values(days).reduce((a, b) => a + b, 0);
  return sum === total ? { total, days } : null;
}

// Hour (Riyadh time) and repo of each public commit, as returned by search/commits.
export function commitFacts(items, repoLanguages) {
  const hours = Array(24).fill(0);
  const languages = {};
  for (const item of items) {
    const at = new Date(Date.parse(item.commit.author.date) + RIYADH_OFFSET_MS);
    hours[at.getUTCHours()]++;
    const lang = repoLanguages[item.repository.full_name.toLowerCase()];
    if (lang) languages[lang] = (languages[lang] || 0) + 1;
  }
  const sorted = Object.fromEntries(Object.entries(languages).sort((a, b) => b[1] - a[1]));
  return { count: items.length, hours, languages: sorted };
}

// ---------- summaries for the page ----------

const sumOf = (list) => list.reduce((a, b) => a + b, 0);
const indexOfMax = (list) => list.indexOf(Math.max(...list));
const DAY_MS = 86400000;

function dayList(days) {
  return Object.entries(days)
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => (a < b ? -1 : 1));
}

function longestStreak(days) {
  let best = { days: 0, from: null, to: null };
  let run = null;
  let prev = 0;
  for (const [date, _n] of dayList(days)) {
    const t = Date.parse(date);
    run = run && t - prev === DAY_MS ? { ...run, days: run.days + 1, to: date } : { days: 1, from: date, to: date };
    if (run.days > best.days) best = run;
    prev = t;
  }
  return best;
}

function weekdays(days) {
  const out = Array(7).fill(0); // Monday first
  for (const [date, n] of dayList(days)) out[(new Date(date).getUTCDay() + 6) % 7] += n;
  return out;
}

function languageShare(languages) {
  const total = sumOf(Object.values(languages));
  if (!total) return [];
  return Object.entries(languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, n]) => [name, Math.round((n / total) * 100)]);
}

function dailyCounts(days, year, asOf) {
  const start = Date.UTC(year, 0, 1);
  const end = Math.min(Date.UTC(year, 11, 31), Date.parse(asOf));
  const out = [];
  for (let t = start; t <= end; t += DAY_MS) out.push(days[new Date(t).toISOString().slice(0, 10)] || 0);
  return out;
}

function mergeCounts(list) {
  const out = {};
  for (const obj of list) for (const [k, v] of Object.entries(obj)) out[k] = (out[k] || 0) + v;
  return out;
}

// Turns the snapshot (raw counts) into what each year's view shows.
export function summarize(data) {
  const asOf = data.asOf;
  const thisYear = Number(asOf.slice(0, 4));
  const keys = Object.keys(data.years).sort();
  const weeksIn = (year) => {
    const start = Date.parse(`${year}-01-01`);
    const end = year === thisYear ? Date.parse(asOf) + DAY_MS : Date.parse(`${year + 1}-01-01`);
    return (end - start) / (7 * DAY_MS);
  };

  const views = {};
  for (const key of keys) {
    const y = data.years[key];
    const year = Number(key);
    const months = Array(12).fill(0);
    for (const [date, n] of dayList(y.days)) months[Number(date.slice(5, 7)) - 1] += n;
    const busiest = dayList(y.days).reduce((a, d) => (d[1] > a[1] ? d : a), [null, 0]);
    const prev = data.years[String(year - 1)];
    views[key] = {
      key,
      total: y.total,
      partial: year === thisYear,
      bars: months,
      best: indexOfMax(months),
      streak: longestStreak(y.days),
      busiest: { date: busiest[0], n: busiest[1] },
      weekdays: weekdays(y.days),
      perWeek: Math.round(y.total / weeksIn(year)),
      prevPerWeek: prev ? Math.round(prev.total / weeksIn(year - 1)) : null,
      hours: y.commits.hours,
      commits: y.commits.count,
      languages: languageShare(y.commits.languages),
      prs: y.prs,
      fromCommits: y.daysSource === "commits",
      active: dayList(y.days).filter(([, n]) => n > 0).length,
      span: Math.round(weeksIn(year) * 7),
    };
  }

  const all = keys.map((k) => data.years[k]);
  const allDays = mergeCounts(all.map((y) => y.days));
  const allTotal = sumOf(all.map((y) => y.total));
  const firstWeeks = sumOf(keys.map((k) => weeksIn(Number(k))));
  const busiest = dayList(allDays).reduce((a, d) => (d[1] > a[1] ? d : a), [null, 0]);
  const yearTotals = keys.map((k) => data.years[k].total);
  views.all = {
    key: "all",
    total: allTotal,
    partial: false,
    bars: yearTotals,
    best: indexOfMax(yearTotals),
    streak: longestStreak(allDays),
    busiest: { date: busiest[0], n: busiest[1] },
    weekdays: weekdays(allDays),
    perWeek: Math.round(allTotal / firstWeeks),
    prevPerWeek: null,
    hours: keys.map((k) => data.years[k].commits.hours).reduce((a, h) => a.map((v, i) => v + h[i])),
    commits: sumOf(all.map((y) => y.commits.count)),
    languages: languageShare(mergeCounts(all.map((y) => y.commits.languages))),
    prs: {
      opened: sumOf(all.map((y) => y.prs.opened)),
      merged: sumOf(all.map((y) => y.prs.merged)),
    },
    fromCommits: all.some((y) => y.daysSource === "commits"),
    active: sumOf(keys.map((k) => views[k].active)),
    span: sumOf(keys.map((k) => views[k].span)),
  };

  return {
    user: data.user,
    since: Number(keys[0]),
    years: keys.map(Number),
    yearTotals,
    profile: data.profile,
    asOf,
    views,
    // Daily counts for the calendar view: one number per day from 1 January, kept short for the page.
    daily: Object.fromEntries(keys.map((k) => [k, dailyCounts(data.years[k].days, Number(k), asOf)])),
  };
}

// ---------- live refresh ----------

async function getText(url, headers = {}) {
  const res = await fetch(url, { headers: { "user-agent": UA, ...headers }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function searchClient(token) {
  const headers = { accept: "application/vnd.github+json", ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const gap = token ? 2200 : 6500; // search API: 30 calls a minute with a token, 10 without
  let last = 0;
  return async (path) => {
    await sleep(Math.max(0, last + gap - Date.now()));
    last = Date.now();
    return JSON.parse(await getText(`${API}/${path}`, headers));
  };
}

async function fetchCommits(search, user, year, asOf) {
  const items = [];
  for (let m = 1; m <= 12; m++) {
    const from = `${year}-${String(m).padStart(2, "0")}-01`;
    if (from > asOf) break;
    const to = new Date(Date.UTC(year, m, 0)).toISOString().slice(0, 10);
    for (let page = 1; page <= 10; page++) {
      const q = encodeURIComponent(`author:${user} author-date:${from}..${to}`);
      const res = await search(`search/commits?q=${q}&per_page=100&page=${page}`);
      items.push(...res.items);
      if (res.items.length < 100) break;
    }
  }
  const seen = new Set();
  return items.filter((c) => !seen.has(c.sha) && seen.add(c.sha));
}

async function refreshPart(label, fn) {
  try {
    const out = await fn();
    console.log(`GitHub stats ${label}: refreshed`);
    return out;
  } catch (err) {
    console.log(`GitHub stats ${label}: kept current data (${err.message})`);
    return null;
  }
}

export async function fetchGithubData(snapshot = loadSnapshot(), now = new Date()) {
  const data = structuredClone(snapshot);
  const user = data.user;
  const asOf = new Date(now.getTime() + RIYADH_OFFSET_MS).toISOString().slice(0, 10);
  const thisYear = Number(asOf.slice(0, 4));
  const token = process.env.GITHUB_TOKEN;
  const search = searchClient(token);
  const blank = () => ({
    total: 0,
    days: {},
    daysSource: "calendar",
    commits: { count: 0, hours: Array(24).fill(0), languages: {} },
    prs: { opened: 0, merged: 0 },
  });

  for (let year = Number(Object.keys(data.years).sort()[0]); year <= thisYear; year++) {
    const key = String(year);
    const cal = await refreshPart(`calendar ${key}`, async () => {
      const html = await getText(`https://github.com/users/${user}/contributions?from=${key}-01-01&to=${key}-12-31`);
      const parsed = parseCalendar(html);
      if (!parsed) throw new Error("calendar did not add up");
      return parsed;
    });
    if (cal)
      data.years[key] = { ...(data.years[key] || blank()), total: cal.total, days: cal.days, daysSource: "calendar" };
    if (!data.years[key]) data.years[key] = blank();
  }

  const repos = await refreshPart("repos", () =>
    search(`search/repositories?q=${encodeURIComponent(`user:${user} fork:true`)}&per_page=100`),
  );
  const repoLanguages = {};
  if (repos) {
    const own = repos.items.filter((r) => !r.fork);
    data.profile = { repos: own.length, stars: sumOf(own.map((r) => r.stargazers_count)) };
    for (const r of repos.items) if (r.language) repoLanguages[r.full_name.toLowerCase()] = r.language;
  }

  for (const key of Object.keys(data.years)) {
    const prs = await refreshPart(`pull requests ${key}`, async () => {
      const range = `created:${key}-01-01..${key}-12-31`;
      const q = (extra) => encodeURIComponent(`author:${user} type:pr ${extra}${range}`);
      const opened = await search(`search/issues?q=${q("")}&per_page=1`);
      const merged = await search(`search/issues?q=${q("is:merged ")}&per_page=1`);
      return { opened: opened.total_count, merged: merged.total_count };
    });
    if (prs) data.years[key].prs = prs;
  }

  if (token && repos) {
    for (const year of [thisYear - 1, thisYear]) {
      const key = String(year);
      if (!data.years[key]) continue;
      const commits = await refreshPart(`commits ${key}`, async () =>
        commitFacts(await fetchCommits(search, user, year, asOf), repoLanguages),
      );
      if (commits) data.years[key].commits = commits;
    }
  }

  data.asOf = asOf;
  return data;
}

// ---------- page ----------

const PLACEHOLDER = /<div class="gh-app reveal" data-gh><\/div>/;

// Server-renders the newest year and embeds every year's view for the year switch.
export function applyGithubStats(html, view, lang) {
  if (!PLACEHOLDER.test(html)) return html;
  const json = JSON.stringify(view).replace(/</g, "\\u003c");
  const key = String(view.years[view.years.length - 1]);
  const app = `<div class="gh-app reveal" data-gh data-lang="${lang}">${renderGithub(view, key, lang)}</div>`;
  return html.replace(PLACEHOLDER, () => `${app}<script type="application/json" id="gh-data">${json}</script>`);
}

if (import.meta.main) {
  const data = await fetchGithubData();
  writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`Wrote ${SNAPSHOT_PATH} (as of ${data.asOf})`);
}
