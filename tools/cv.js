// The CV as text, from src/content/cv.yaml and cv-ar.yaml (copied from the Jawad_CV repo, the source of
// cv.pdf and cv-ar.pdf). The /cv/ and /cv/ar/ pages show the PDF; this text is its accessible equivalent
// and its markdown version.

// Section keys and wording per language. The YAML names its sections in its own language.
const LANGS = {
  en: {
    keys: {
      summary: "summary",
      experience: "experience",
      education: "education",
      projects: "projects",
      awards: "awards",
      skills: "skills",
    },
    titles: {
      summary: "Summary",
      experience: "Experience",
      education: "Education",
      projects: "Projects",
      awards: "Awards",
      skills: "Skills",
    },
    comma: ", ",
    present: "present",
    contactMd: (cv, phone) => `Email: ${cv.email} · Phone/WhatsApp: ${phone} · Website: ${cv.website}`,
    contactHtml: (cv, phone) => `Email ${cv.email}, phone and WhatsApp ${phone}.`,
  },
  ar: {
    keys: {
      summary: "نبذة",
      experience: "الخبرة العملية",
      education: "التعليم",
      projects: "المشاريع",
      awards: "الجوائز",
      skills: "المهارات",
    },
    comma: "، ",
    present: "الآن",
    contactMd: (cv, phone) => `البريد: ${cv.email} · الهاتف وواتساب: ${phone} · الموقع: ${cv.website}`,
    contactHtml: (cv, phone) => `البريد: ${cv.email}، الهاتف وواتساب: ${phone}.`,
  },
};
LANGS.ar.titles = LANGS.ar.keys;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// The YAML uses markdown inline syntax: **bold** and [text](url).
const inlineHtml = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

export function renderCv(yamlText, lang = "en") {
  const t = LANGS[lang];
  const { cv, locale } = Bun.YAML.parse(yamlText);
  const s = Object.fromEntries(Object.entries(t.keys).map(([id, key]) => [id, cv.sections[key]]));
  for (const [id, items] of Object.entries(s)) {
    if (!items?.length) throw new Error(`CV (${lang}): missing section "${t.keys[id]}"`);
  }
  const phone = cv.phone ?? cv.custom_connections.find((c) => c.fontawesome_icon === "phone").placeholder;

  const month = (d) => {
    if (!d) return "";
    if (d === "present") return t.present;
    const [y, m] = String(d).split("-");
    return m ? `${locale.month_abbreviations[m - 1]} ${y}` : y;
  };
  const span = (e) => [month(e.start_date), month(e.end_date || e.date)].filter(Boolean).join(" – ");
  // Some entries have no dates: no empty brackets for them.
  const dated = (name, date) => (date ? `${name} (${date})` : name);

  // The title and the location are optional: the CV header can leave them out.
  const about = [cv.headline, cv.location].filter(Boolean);
  const md = [[`**${cv.name}**`, ...about].join(" · "), "", t.contactMd(cv, phone)];
  const html = [
    `<p>${[`<strong>${esc(cv.name)}</strong>`, ...about.map(esc)].join(t.comma)}. ${esc(t.contactHtml(cv, phone))}</p>`,
  ];

  const section = (id, line) => {
    md.push("", `## ${t.titles[id]}`);
    html.push(`<h2>${esc(t.titles[id])}</h2>`);
    for (const it of s[id]) {
      const head = line(it);
      const bullets = it.highlights ?? [];
      md.push("", `### ${head}`, ...bullets.map((b) => `- ${b}`));
      html.push(`<h3>${inlineHtml(head)}</h3>`);
      if (bullets.length) html.push(`<ul>${bullets.map((b) => `<li>${inlineHtml(b)}</li>`).join("")}</ul>`);
    }
  };

  md.push("", `## ${t.titles.summary}`, "", ...s.summary);
  html.push(`<h2>${esc(t.titles.summary)}</h2>`, ...s.summary.map((p) => `<p>${inlineHtml(p)}</p>`));
  section("experience", (e) => dated(`${e.position}${t.comma}${e.company}`, span(e)));
  section("education", (e) => dated(`${e.area}${t.comma}${e.institution}`, span(e)));
  section("projects", (e) => dated(e.name, span(e)));
  section("awards", (e) => dated(e.name, month(e.date)));
  md.push("", `## ${t.titles.skills}`, "", ...s.skills.map((k) => `- **${k.label}:** ${k.details}`));
  html.push(
    `<h2>${esc(t.titles.skills)}</h2>`,
    `<ul>${s.skills.map((k) => `<li><strong>${esc(k.label)}:</strong> ${esc(k.details)}</li>`).join("")}</ul>`,
  );
  return { markdown: md.join("\n"), html: html.join("\n") };
}
