// "My year in code", calendar view: a GitHub-style day grid plus a strip of six facts.
// Pure function over the summary from tools/github-stats.js; github.js puts it on the page.

import { AR_COUNT, arCount, esc, fmt, niceDate, textFor } from "./github-view.js";

const TEXT = {
  en: {
    days: (n, of, p) => `I pushed code on <b>${fmt(n)} of ${fmt(of)} days</b> (${p}%)`,
    pace: (x, y) => `, <b>${x}×</b> my weekly pace in ${y}`,
    allDays: (n, since) => `Busy on <b>${fmt(n)} days</b> since ${since}.`,
    allBig: (y) => ` ${y} alone is more than all the years before it put together.`,
    less: "Less",
    more: "More",
    cell: (date, n) => `${date}: ${n}`,
    busiest: "Busiest day",
    topLang: "Top language",
    dayNote: (n) => `${fmt(n)} contributions`,
    langNote: (p) => `${p}% of public commits`,
    streakNote: (from, to) => `${from} to ${to}`,
    daysWord: (n) => `${n} days`,
    none: "None",
  },
  ar: {
    days: (n, of, p) => `رفعتُ شيفرة في <b>${arCount(n, AR_COUNT.day)} من ${fmt(of)}</b> (${p}%)`,
    pace: (x, y) => `، أي <b>${x}×</b> وتيرتي الأسبوعية في ${y}`,
    allDays: (n, since) => `نشطتُ في <b>${arCount(n, AR_COUNT.day)}</b> منذ ${since}.`,
    allBig: (y) => ` وسنة ${y} وحدها تفوق ما قبلها من السنوات مجتمعة.`,
    less: "أقل",
    more: "أكثر",
    cell: (date, n) => `${date}: ${n}`,
    busiest: "أنشط يوم",
    topLang: "اللغة الأولى",
    dayNote: (n) => arCount(n, AR_COUNT.contribution),
    langNote: (p) => `${p}% من المساهمات العامة`,
    streakNote: (from, to) => `من ${from} إلى ${to}`,
    daysWord: (n) => arCount(n, AR_COUNT.day),
    none: "لا يوجد",
  },
};

const DAY_MS = 86400000;
const level = (n) => (n === 0 ? 0 : n < 5 ? 1 : n < 12 ? 2 : n < 25 ? 3 : 4);
const isoOf = (t) => new Date(t).toISOString().slice(0, 10);

// One year as a grid: a column per week, Sunday on top, like GitHub's own chart.
function yearGrid(view, year, t, c) {
  const counts = view.daily[year] || [];
  const start = Date.UTC(Number(year), 0, 1);
  const pad = new Date(start).getUTCDay();
  const cells = [];
  let lastMonth = -1;
  for (let i = 0; i < pad; i++) cells.push(`<i class="x" style="grid-row:${i + 2}"></i>`);
  counts.forEach((n, d) => {
    const date = new Date(start + d * DAY_MS);
    const row = date.getUTCDay();
    const col = Math.floor((d + pad) / 7) + 1;
    const month = date.getUTCMonth();
    if (row === 0 && month !== lastMonth && date.getUTCDate() <= 7) {
      lastMonth = month;
      cells.push(`<span class="m" style="grid-column:${col}">${t.months[month]}</span>`);
    }
    const tip = esc(c.cell(niceDate(t, isoOf(date)), n));
    cells.push(
      `<i class="l${level(n)}" style="grid-row:${row + 2};grid-column:${col};--d:${col * 12}ms" title="${tip}"></i>`,
    );
  });
  return `<div class="grid">${cells.join("")}</div>`;
}

function headline(view, key, c) {
  const v = view.views[key];
  if (key === "all") {
    const totals = view.yearTotals;
    const last = totals[totals.length - 1];
    const before = totals.slice(0, -1).reduce((a, b) => a + b, 0);
    const big = totals.length > 1 && last > before ? c.allBig(view.years[view.years.length - 1]) : "";
    return c.allDays(v.active, view.since) + big;
  }
  const ratio = v.prevPerWeek ? v.perWeek / v.prevPerWeek : 0;
  const pace = ratio >= 1 ? c.pace(ratio.toFixed(1), Number(key) - 1) : "";
  return `${c.days(v.active, v.span, Math.round((v.active / v.span) * 100))}${pace}.`;
}

function facts(view, key, t, c) {
  const v = view.views[key];
  const top = Math.max(...v.weekdays);
  const day = v.weekdays.indexOf(top);
  const peak = v.hours.indexOf(Math.max(...v.hours));
  const lang = v.languages[0];
  const { opened, merged } = v.prs;
  const date = (iso) => `${niceDate(t, iso)} ${iso.slice(0, 4)}`;
  const rows = [
    [
      t.streak,
      c.daysWord(v.streak.days),
      v.streak.days ? c.streakNote(niceDate(t, v.streak.from), niceDate(t, v.streak.to)) : "",
    ],
    [c.busiest, fmt(v.busiest.n), v.busiest.date ? date(v.busiest.date) : ""],
    [t.day, top ? t.weekdaysShort[day] : "–", c.dayNote(top)],
    [t.hour, t.hourLabel(peak), t.hourNote],
    [c.topLang, lang ? lang[0] : c.none, lang ? c.langNote(lang[1]) : ""],
    [t.prs, fmt(merged), opened ? t.prsNote(Math.round((merged / opened) * 100), fmt(opened)) : t.noPrs],
  ];
  return rows.map(([k, b, s]) => `<div><dt>${k}</dt><dd>${b}<small>${s}</small></dd></div>`).join("");
}

export function renderCalendar(view, key, lang) {
  const t = textFor(lang);
  const c = TEXT[lang] || TEXT.en;
  const v = view.views[key];
  const title = key === "all" ? t.totalAll(view.since) : t.totalIn(key, v.partial);
  const grids =
    key === "all"
      ? [...view.years]
          .reverse()
          .map((y) => `<div class="cal-yr"><span>${y}</span>${yearGrid(view, String(y), t, c)}</div>`)
          .join("")
      : yearGrid(view, key, t, c);
  const legend = [0, 1, 2, 3, 4].map((l) => `<i class="l${l}"></i>`).join("");
  return `<div class="gh-cal"><div class="cal-top"><div><b class="cal-big" data-count="${v.total}">${fmt(v.total)}</b><span class="k">${title}</span></div><p>${headline(view, key, c)}</p></div><div class="cal-scroll">${grids}</div><div class="cal-legend"><span>${c.less}</span>${legend}<span>${c.more}</span></div><dl class="cal-facts">${facts(view, key, t, c)}</dl></div>`;
}
