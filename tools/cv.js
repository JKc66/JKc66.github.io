// The CV as text, from src/content/cv.yaml (copied from the Jawad_CV repo, the source of cv.pdf).
// The /cv/ page shows the PDF; this text is its accessible equivalent and its markdown version.

const month = (d) => {
  if (!d) return "";
  if (d === "present") return "present";
  const [y, m] = String(d).split("-");
  return m
    ? new Date(Date.UTC(+y, +m - 1)).toLocaleString("en", { month: "short", year: "numeric", timeZone: "UTC" })
    : y;
};
const span = (e) => [month(e.start_date), month(e.end_date || e.date)].filter(Boolean).join(" – ");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// The YAML uses markdown inline syntax: **bold** and [text](url).
const inlineHtml = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

export function renderCv(yamlText) {
  const { cv } = Bun.YAML.parse(yamlText);
  const s = cv.sections;
  const md = [
    `**${cv.name}** · ${cv.headline} · ${cv.location}`,
    "",
    `Email: ${cv.email} · Phone/WhatsApp: ${cv.phone} · Website: ${cv.website}`,
  ];
  const html = [
    `<p><strong>${esc(cv.name)}</strong>, ${esc(cv.headline)}, ${esc(cv.location)}. Email ${esc(cv.email)}, phone and WhatsApp ${esc(cv.phone)}.</p>`,
  ];

  const section = (title, items, line) => {
    if (!items?.length) return;
    md.push("", `## ${title}`);
    html.push(`<h2>${esc(title)}</h2>`);
    for (const it of items) {
      const { head, bullets = [] } = line(it);
      md.push("", `### ${head}`, ...bullets.map((b) => `- ${b}`));
      html.push(`<h3>${inlineHtml(head)}</h3>`);
      if (bullets.length) html.push(`<ul>${bullets.map((b) => `<li>${inlineHtml(b)}</li>`).join("")}</ul>`);
    }
  };

  md.push("", "## Summary", "", ...s.summary);
  html.push("<h2>Summary</h2>", ...s.summary.map((p) => `<p>${inlineHtml(p)}</p>`));
  section("Experience", s.experience, (e) => ({
    head: `${e.position}, ${e.company} (${span(e)})`,
    bullets: e.highlights,
  }));
  section("Education", s.education, (e) => ({
    head: `${e.area}, ${e.institution} (${span(e)})`,
    bullets: e.highlights,
  }));
  section("Projects", s.projects, (e) => ({ head: `${e.name} (${span(e)})`, bullets: e.highlights }));
  section("Awards", s.awards, (e) => ({ head: `${e.name} (${month(e.date)})`, bullets: e.highlights }));
  md.push("", "## Skills", "", ...s.skills.map((k) => `- **${k.label}:** ${k.details}`));
  html.push(
    "<h2>Skills</h2>",
    `<ul>${s.skills.map((k) => `<li><strong>${esc(k.label)}:</strong> ${esc(k.details)}</li>`).join("")}</ul>`,
  );
  return { markdown: md.join("\n"), html: html.join("\n") };
}
