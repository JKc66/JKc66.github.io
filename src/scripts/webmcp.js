// WebMCP: read-only tools that let an AI agent in the browser look up this portfolio.
// https://webmachinelearning.github.io/webmcp/

const CASE_STUDIES = ["circuitvision", "misbar", "nadhir", "whatsrecall", "alshhbaa", "agent-skills"];

const text = async (path) => {
  const res = await fetch(path, { headers: { Accept: "text/markdown" } });
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`);
  return res.text();
};
const reply = (body) => ({ content: [{ type: "text", text: body }] });
const readOnly = { readOnlyHint: true, untrustedContentHint: false };

const TOOLS = [
  {
    name: "get_profile",
    description:
      "Get Jawad Khan's portfolio overview as markdown: who he is, skills, selected work, experience, awards and contact links. Use this first for any question about him.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: readOnly,
    execute: async () => reply(await text("/index.md")),
  },
  {
    name: "list_case_studies",
    description:
      "List Jawad Khan's project case studies with a one-line summary and URL for each. Use it to find which project answers a question, then call get_case_study.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: readOnly,
    execute: async () => {
      const llms = await text("/llms.txt");
      const section = llms.split("## Case studies")[1]?.split("\n## ")[0] ?? "";
      return reply(section.trim());
    },
  },
  {
    name: "get_case_study",
    description:
      "Get the full case study for one of Jawad Khan's projects as markdown: problem, approach, his role, stack, results and links.",
    inputSchema: {
      type: "object",
      properties: {
        project: { type: "string", enum: CASE_STUDIES, description: "Project slug, for example 'misbar'." },
      },
      required: ["project"],
      additionalProperties: false,
    },
    annotations: readOnly,
    execute: async ({ project }) => {
      if (!CASE_STUDIES.includes(project)) throw new Error(`Unknown project. Use one of: ${CASE_STUDIES.join(", ")}`);
      return reply(await text(`/work/${project}/index.md`));
    },
  },
  {
    name: "get_contact",
    description: "Get the ways to contact or hire Jawad Khan: email, GitHub, LinkedIn and his CV.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: readOnly,
    execute: async () =>
      reply(
        [
          "Email: contact@jawadk.me",
          "GitHub: https://github.com/JKc66",
          "LinkedIn: https://www.linkedin.com/in/jkc66/",
          "CV (PDF): https://jawadk.me/cv.pdf",
        ].join("\n"),
      ),
  },
];

export function initWebMcp() {
  const mc = document.modelContext ?? navigator.modelContext;
  if (!mc?.registerTool) return;
  for (const tool of TOOLS) {
    try {
      Promise.resolve(mc.registerTool(tool)).catch(() => {});
    } catch {
      // An agent host that rejects one tool should not break the page.
    }
  }
}
