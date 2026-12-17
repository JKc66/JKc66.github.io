// Sitemap dates for the subproject pages (jawadk.me/<repo>/), which other repos publish.
// The deploy workflow sets LIVE_STATS=1: each date then comes from the last commit to the
// folder that repo's GitHub Pages serves. Anywhere else, or if GitHub can't be read,
// the hand-kept date in src/static/sitemap.xml stays.

const API = "https://api.github.com";
const OWNER = "JKc66";

// Top-level paths like /CircuitVision/ are subprojects; this repo's own pages come from git.
export function subprojectRepos(lastmod, ownPaths) {
  return Object.keys(lastmod)
    .filter((path) => /^\/[^/]+\/$/.test(path) && !ownPaths.has(path))
    .map((path) => ({ path, repo: path.slice(1, -1) }));
}

export async function fetchSubprojectDates(lastmod, ownPaths) {
  if (process.env.LIVE_STATS !== "1") return {};
  const headers = { accept: "application/vnd.github+json", "user-agent": "jawadk.me build" };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const get = async (url) => {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };

  const out = {};
  for (const { path, repo } of subprojectRepos(lastmod, ownPaths)) {
    try {
      // The Pages source (branch and folder) needs a token to read; without it, the default branch.
      const pages = await get(`${API}/repos/${OWNER}/${repo}/pages`).catch(() => ({}));
      const branch = pages.source?.branch;
      const dir = (pages.source?.path ?? "/").replace(/^\/+/, "");
      const query = new URLSearchParams({
        per_page: "1",
        ...(branch ? { sha: branch } : {}),
        ...(dir ? { path: dir } : {}),
      });
      const [commit] = await get(`${API}/repos/${OWNER}/${repo}/commits?${query}`);
      const date = commit?.commit?.committer?.date?.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) throw new Error("no commit date");
      out[path] = date;
      console.log(`Subproject date ${path}: ${date}`);
    } catch (err) {
      console.log(`Subproject date ${path}: kept ${lastmod[path]} (${err.message})`);
    }
  }
  return out;
}
