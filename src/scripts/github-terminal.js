// "My year in code", terminal view: the same numbers as a command's output.
// It reads like real terminal output, so it stays in English on both pages.
// Pure function over the summary from tools/github-stats.js; github.js types it out line by line.

import { fmt } from "./github-view.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const BLOCKS = "▁▂▃▄▅▆▇█";
const WIDTH = 36;

const span = (cls, s) => `<span class="${cls}">${s}</span>`;
const pad = (s, n) => String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);
const hour = (h) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
const date = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;

function spark(list) {
  const max = Math.max(...list, 1);
  return list.map((n) => (n ? BLOCKS[Math.min(7, Math.round((n / max) * 7))] : " ")).join("");
}

function bar(n, max) {
  const on = Math.round((n / max) * WIDTH);
  return "█".repeat(on) + span("d", "░".repeat(WIDTH - on));
}

// Each line of output, as HTML. The last one is the prompt with a blinking cursor.
export function terminalLines(view, key) {
  const v = view.views[key];
  const isAll = key === "all";
  const prompt = `${span("p", `jawad@${view.user.toLowerCase()}`)}:${span("b", "~")}$ `;
  const label = isAll ? `since ${view.since}` : `in ${key}${v.partial ? " so far" : ""}`;
  const labels = isAll ? view.years.map(String) : MONTHS;
  const max = Math.max(...v.bars, 1);
  const ratio = v.prevPerWeek ? v.perWeek / v.prevPerWeek : 0;
  const peakDay = v.weekdays.indexOf(Math.max(...v.weekdays));
  const peakHour = v.hours.indexOf(Math.max(...v.hours));
  const sep = `   ${span("d", "·")}   `;
  const name = (s) => `  ${span("d", pad(s, 7))}  `;

  const lines = [
    `${prompt}${span("c", `git wrapped --user ${view.user} --year ${isAll ? "all" : key}`)}`,
    "",
    `  ${span("h", fmt(v.total))} contributions ${label}${sep}${fmt(v.active)} active days (${Math.round((v.active / v.span) * 100)}%)`,
    "",
    ...labels.map((l, i) => {
      const best = i === v.best;
      const row = `  ${pad(l, 5)}${span(best ? "y" : "", bar(v.bars[i], max))} ${lpad(fmt(v.bars[i]), 5)}`;
      return best ? `${row}  ${span("y", "← best")}` : row;
    }),
    "",
    `${name("streak")}${span("pk", `${v.streak.days} days`)} in a row${v.streak.days ? `, ${date(v.streak.from)} to ${date(v.streak.to)}` : ""}`,
    `${name("pace")}${v.perWeek}/week${ratio >= 1 ? `  ${span("y", `${ratio.toFixed(1)}×`)} vs ${Number(key) - 1}` : ""}`,
  ];
  if (v.busiest.date)
    lines.push(`${name("busiest")}${v.busiest.n} on ${date(v.busiest.date)} ${v.busiest.date.slice(0, 4)}`);
  lines.push(`${name("days")}M T W T F S S`);
  lines.push(`           ${spark(v.weekdays).split("").join(" ")}  → ${DAYS[peakDay]}`);
  lines.push(`${name("hours")}${spark(v.hours)}  → ${hour(peakHour)} Riyadh`);
  if (v.languages.length) {
    const langs = v.languages.slice(0, 4).map(([n, p], i) => (i ? `${n} ${p}%` : span("h", `${n} ${p}%`)));
    lines.push(`${name("langs")}${langs.join(`  ${span("d", "·")}  `)}`);
  }
  lines.push(
    `${name("PRs")}${v.prs.merged} merged of ${v.prs.opened}${sep}★ ${view.profile.stars} on ${view.profile.repos} repos`,
  );
  lines.push("");
  lines.push(`${prompt}<span class="cur"></span>`);
  return lines;
}

export function renderTerminal(view, key) {
  return `<div class="gh-term" dir="ltr"><div class="term-bar"><span class="term-dots"><i></i><i></i><i></i></span><span class="term-title">jawad@${view.user.toLowerCase()}: ~</span></div><pre class="term-out">${terminalLines(
    view,
    key,
  )
    .map((l) => `<span class="ln">${l || " "}</span>`)
    .join("")}</pre></div>`;
}
