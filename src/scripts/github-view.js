// Markup for the "My year in code" section. Pure functions over the summary from tools/github-stats.js,
// used by the build (first paint) and by github.js in the browser (year switch).

const TEXT = {
  en: {
    years: "Year",
    all: "All time",
    view: "View",
    modes: { tiles: "Tiles", calendar: "Calendar", terminal: "Terminal" },
    totalIn: (y, partial) => `Contributions in ${y}${partial ? " so far" : ""}`,
    totalAll: (since) => `Contributions since ${since}`,
    bestMonth: (m, n) => `Best month: ${m}, ${n}`,
    bestYear: (y, n) => `Best year: ${y}, ${n}`,
    barTip: (label, n) => `${label}: ${n} contributions`,
    streak: "Longest streak",
    streakNote: (from, to) => `days in a row, ${from} to ${to}`,
    pace: "Weekly pace",
    paceUp: (now, prev, y) => `${now} a week, up from ${prev} in ${y}`,
    paceDown: (now, prev, y) => `${now} a week, down from ${prev} in ${y}`,
    paceAvg: "a week on average",
    day: "Favourite day",
    hour: "Peak hour",
    hourNote: "Riyadh time",
    langs: "Languages",
    noLangs: "No language data",
    prs: "Pull requests merged",
    prsNote: (pct, opened) => `${pct}% of ${opened} opened`,
    noPrs: "None opened",
    stars: "Stars",
    starsNote: (n) => `on ${n} public repos`,
    everyYear: (since) => `Every year since ${since}`,
    inAll: "in all",
    note: (n) => `Contributions include private work. Hours and languages come from ${n} public commits.`,
    fromCommits: "Daily numbers here come from public commits.",
    updated: (d) => `Updated ${d}.`,
    months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    monthTicks: ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"],
    weekdays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    weekdaysShort: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    hourLabel: (h) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`,
    hourTicks: ["12 AM", "6 AM", "12 PM", "6 PM", "11 PM"],
    date: (d, m) => `${d} ${m}`,
  },
  ar: {
    years: "السنة",
    all: "كل السنوات",
    view: "طريقة العرض",
    modes: { tiles: "البطاقات", calendar: "التقويم", terminal: "الطرفية" },
    totalIn: (y, partial) => `مساهماتي في ${y}${partial ? " حتى الآن" : ""}`,
    totalAll: (since) => `مساهماتي منذ ${since}`,
    bestMonth: (m, n) => `أفضل شهر: ${m}، ${n}`,
    bestYear: (y, n) => `أفضل سنة: ${y}، ${n}`,
    barTip: (label, n) => `${label}: ${arCount(n, AR_COUNT.contribution)}`,
    streak: "أطول سلسلة",
    streakNote: (from, to, n) => `${arNoun(n, AR_COUNT.day)} على التوالي، من ${from} إلى ${to}`,
    pace: "الوتيرة الأسبوعية",
    paceUp: (now, prev, y) => `${now} في الأسبوع، مقابل ${prev} في ${y}`,
    paceDown: (now, prev, y) => `${now} في الأسبوع، مقابل ${prev} في ${y}`,
    paceAvg: "كل أسبوع في المتوسط",
    day: "أنشط يوم",
    hour: "ساعة الذروة",
    hourNote: "بتوقيت الرياض",
    langs: "اللغات",
    noLangs: "لا توجد بيانات للغات",
    prs: "طلبات الدمج المقبولة",
    prsNote: (pct, opened) => `${pct}% من ${arCount(opened, AR_COUNT.request)}`,
    noPrs: "لا توجد طلبات",
    stars: "النجوم",
    starsNote: (n) => `على ${arCount(n, AR_COUNT.publicRepo)}`,
    everyYear: (since) => `كل سنة منذ ${since}`,
    inAll: "إجمالًا",
    note: (n) => `تشمل المساهمات العمل الخاص، وأُخذت الساعات واللغات من ${arCount(n, AR_COUNT.publicContribution)}.`,
    fromCommits: "وأُخذت الأرقام اليومية هنا من المساهمات العامة.",
    updated: (d) => `آخر تحديث: ${d}.`,
    months: [
      "يناير",
      "فبراير",
      "مارس",
      "أبريل",
      "مايو",
      "يونيو",
      "يوليو",
      "أغسطس",
      "سبتمبر",
      "أكتوبر",
      "نوفمبر",
      "ديسمبر",
    ],
    monthTicks: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"],
    weekdays: ["الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"],
    weekdaysShort: ["الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"],
    hourLabel: (h) => `${h % 12 || 12} ${h < 12 ? "ص" : "م"}`,
    hourTicks: ["12 ص", "6 ص", "12 م", "6 م", "11 م"],
    date: (d, m) => `${d} ${m}`,
  },
};

// GitHub's own language colours.
const LANG_COLORS = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Python: "#3572a5",
  "Jupyter Notebook": "#da5b0b",
  "C++": "#f34b7d",
  Shell: "#89e051",
};

export const fmt = (n) => n.toLocaleString("en-US");

// Arabic counted nouns follow six plural categories (CLDR): 0, 1, 2, 3–10, 11–99 and 100+.
// Each entry is [zero, one, two, few, many, other]; {n} marks where the number goes.
export const AR_COUNT = {
  day: ["{n} يوم", "يوم واحد", "يومين", "{n} أيام", "{n} يومًا", "{n} يوم"],
  contribution: ["{n} مساهمة", "مساهمة واحدة", "مساهمتين", "{n} مساهمات", "{n} مساهمةً", "{n} مساهمة"],
  publicContribution: [
    "{n} مساهمة عامة",
    "مساهمة عامة واحدة",
    "مساهمتين عامتين",
    "{n} مساهمات عامة",
    "{n} مساهمةً عامةً",
    "{n} مساهمة عامة",
  ],
  request: ["{n} طلب", "طلب واحد", "طلبين", "{n} طلبات", "{n} طلبًا", "{n} طلب"],
  publicRepo: [
    "{n} مستودع عام",
    "مستودع عام واحد",
    "مستودعين عامّين",
    "{n} مستودعات عامة",
    "{n} مستودعًا عامًّا",
    "{n} مستودع عام",
  ],
};
const toNum = (n) => Number(String(n).replace(/,/g, ""));
export function arForm(n) {
  const v = toNum(n);
  const r = v % 100;
  if (v === 0) return 0;
  if (v === 1) return 1;
  if (v === 2) return 2;
  if (r >= 3 && r <= 10) return 3;
  if (r >= 11) return 4;
  return 5;
}
// "15 يومًا", "3 أيام", "يومين". The number keeps its own formatting (1,608).
export const arCount = (n, forms) => forms[arForm(n)].replace("{n}", typeof n === "number" ? fmt(n) : n);
// The noun alone, for when the number is shown on its own just before it.
export const arNoun = (n, forms) => {
  const f = arForm(n);
  return [forms[5], forms[5], forms[5], forms[3], forms[4], forms[5]][f].replace("{n}", "").trim();
};
const pct = (n, max) => (max ? ((n / max) * 100).toFixed(1) : "0");
export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

export function niceDate(t, iso) {
  const [, m, d] = iso.split("-");
  return t.date(Number(d), t.months[Number(m) - 1]);
}

export function textFor(lang) {
  return TEXT[lang] || TEXT.en;
}

// The three ways to see the same numbers. Tiles is the main one; the others are in github-calendar.js
// and github-terminal.js.
export const MODES = ["tiles", "calendar", "terminal"];
const MODE_ICONS = { tiles: "i-tiles", calendar: "i-calendar", terminal: "i-terminal" };

export function renderModes(mode, lang) {
  const t = textFor(lang);
  const buttons = MODES.map(
    (m) =>
      `<button type="button" data-mode="${m}" aria-pressed="${m === mode}" aria-label="${t.modes[m]}" title="${t.modes[m]}"><svg class="ic" aria-hidden="true"><use href="#${MODE_ICONS[m]}" /></svg></button>`,
  ).join("");
  return `<div class="gh-modes" role="group" aria-label="${t.view}">${buttons}</div>`;
}

// The year buttons above the tiles.
export function renderSwitch(view, key, lang) {
  const t = textFor(lang);
  const keys = [...view.years.map(String), "all"];
  const buttons = keys
    .map((k) => {
      const label = k === "all" ? t.all : k;
      return `<button type="button" data-year="${k}" aria-pressed="${k === key}">${label}</button>`;
    })
    .join("");
  return `<div class="gh-years" role="group" aria-label="${t.years}">${buttons}</div>`;
}

function bigTile(view, v, t) {
  const isAll = v.key === "all";
  const labels = isAll ? view.years.map(String) : t.months;
  const ticks = isAll ? view.years.map((y) => `’${String(y).slice(2)}`) : t.monthTicks;
  const max = Math.max(...v.bars);
  const bars = v.bars
    .map(
      (n, i) =>
        `<i class="${i === v.best ? "hi" : ""}" style="--h:${pct(n, max)}%" data-tip="${esc(t.barTip(labels[i], fmt(n)))}"><b>${ticks[i]}</b></i>`,
    )
    .join("");
  const title = isAll ? t.totalAll(view.since) : t.totalIn(v.key, v.partial);
  const best = isAll
    ? t.bestYear(labels[v.best], fmt(v.bars[v.best]))
    : t.bestMonth(labels[v.best], fmt(v.bars[v.best]));
  return `<div class="t t-big"><span class="k">${title}</span><b data-count="${v.total}">${fmt(v.total)}</b><div class="mbars${isAll ? " few" : ""}">${bars}</div><p class="rd" aria-live="polite">${best}</p></div>`;
}

function streakTile(v, t) {
  const s = v.streak;
  const dots = Array.from({ length: Math.min(s.days, 60) }, () => "<i></i>").join("");
  const note = s.days ? t.streakNote(niceDate(t, s.from), niceDate(t, s.to), s.days) : "";
  return `<div class="t t-streak"><span class="k">${t.streak}</span><b>${s.days}</b><em>${note}</em><div class="dots">${dots}</div></div>`;
}

function paceTile(v, t) {
  const prev = v.prevPerWeek;
  if (!prev) {
    return `<div class="t t-pace"><span class="k">${t.pace}</span><b>${fmt(v.perWeek)}</b><em>${t.paceAvg}</em></div>`;
  }
  const ratio = v.perWeek / prev;
  const big = ratio >= 1 ? `${ratio.toFixed(1)}×` : fmt(v.perWeek);
  const note = (ratio >= 1 ? t.paceUp : t.paceDown)(fmt(v.perWeek), fmt(prev), Number(v.key) - 1);
  return `<div class="t t-pace"><span class="k">${t.pace}</span><b>${big}</b><em>${note}</em></div>`;
}

function dayTile(v, t) {
  const max = Math.max(...v.weekdays);
  const best = v.weekdays.indexOf(max);
  const rows = v.weekdays
    .map(
      (n, i) =>
        `<span class="${i === best ? "hi" : ""}"><em>${t.weekdaysShort[i]}</em><i style="--w:${pct(n, max)}%"></i><b>${fmt(n)}</b></span>`,
    )
    .join("");
  return `<div class="t t-day"><span class="k">${t.day}</span><b>${max ? t.weekdays[best] : "–"}</b><div class="wbars">${rows}</div></div>`;
}

function hourTile(v, t) {
  const max = Math.max(...v.hours);
  const peak = v.hours.indexOf(max);
  const bars = v.hours
    .map((n, h) => `<i class="${h === peak ? "hi" : ""}" style="--h:${pct(n, max)}%" title="${t.hourLabel(h)}"></i>`)
    .join("");
  const ticks = t.hourTicks.map((x) => `<span>${x}</span>`).join("");
  return `<div class="t t-hour"><span class="k">${t.hour}</span><b>${max ? t.hourLabel(peak) : "–"}</b><em>${t.hourNote}</em><div class="hbars">${bars}</div><div class="hax">${ticks}</div></div>`;
}

function langTile(v, t) {
  if (!v.languages.length) {
    return `<div class="t t-lang"><span class="k">${t.langs}</span><b>–</b><em>${t.noLangs}</em></div>`;
  }
  const color = (name) => LANG_COLORS[name] || "#8b8b8b";
  const bar = v.languages
    .map(([name, p]) => `<i style="--p:${p};--c:${color(name)}" title="${name} ${p}%"></i>`)
    .join("");
  const key = v.languages
    .slice(0, 4)
    .map(([name, p]) => `<li><i style="--c:${color(name)}"></i>${name} <b>${p}%</b></li>`)
    .join("");
  return `<div class="t t-lang"><span class="k">${t.langs}</span><b>${v.languages[0][0]}</b><div class="lbar">${bar}</div><ul class="lkey">${key}</ul></div>`;
}

function prTile(v, t) {
  const { opened, merged } = v.prs;
  const note = opened ? t.prsNote(Math.round((merged / opened) * 100), fmt(opened)) : t.noPrs;
  return `<div class="t t-pr"><span class="k">${t.prs}</span><b>${fmt(merged)}</b><em>${note}</em></div>`;
}

function starTile(view, t) {
  const p = view.profile;
  return `<div class="t t-star"><span class="k">${t.stars}</span><b>${fmt(p.stars)}</b><em>${t.starsNote(p.repos)}</em></div>`;
}

function yearsTile(view, key, t) {
  const max = Math.max(...view.yearTotals);
  const rows = view.years
    .map(
      (y, i) =>
        `<button type="button" class="yr" data-year="${y}" aria-pressed="${String(y) === key}"><b>${y}</b><i style="--w:${pct(view.yearTotals[i], max)}%"></i><em>${fmt(view.yearTotals[i])}</em></button>`,
    )
    .join("");
  const all = view.views.all.total;
  const link = `<a href="https://github.com/${view.user}"><svg class="ic" aria-hidden="true"><use href="#i-gh" /></svg><span>github.com/${view.user}</span><svg class="ic ext" aria-hidden="true"><use href="#i-arrow" /></svg></a>`;
  return `<div class="t t-years"><span class="k">${t.everyYear(view.since)}</span><div class="yrs">${rows}</div><p class="tot"><b>${fmt(all)}</b> ${t.inAll} ${link}</p></div>`;
}

// The tiles for one year ("2026") or for every year ("all").
export function renderTiles(view, key, lang) {
  const t = textFor(lang);
  const v = view.views[key];
  return [
    bigTile(view, v, t),
    streakTile(v, t),
    paceTile(v, t),
    dayTile(v, t),
    hourTile(v, t),
    langTile(v, t),
    prTile(v, t),
    starTile(view, t),
    yearsTile(view, key, t),
  ].join("");
}

export function renderNote(view, key, lang) {
  const t = textFor(lang);
  const v = view.views[key];
  const updated = t.updated(`${niceDate(t, view.asOf)} ${view.asOf.slice(0, 4)}`);
  return `${t.note(fmt(v.commits))}${v.fromCommits ? ` ${t.fromCommits}` : ""} ${updated}`;
}

// First paint, done by the build: the tiles for the newest year. github.js swaps in the other views.
export function renderGithub(view, key, lang) {
  const bar = `<div class="gh-bar">${renderSwitch(view, key, lang)}${renderModes("tiles", lang)}</div>`;
  return `${bar}<div class="gh-body" data-mode="tiles"><div class="bento">${renderTiles(view, key, lang)}</div></div><p class="gh-note">${renderNote(view, key, lang)}</p>`;
}
