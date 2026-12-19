// Live Chrome Web Store numbers for elements marked data-stats="<key>".
// The deploy workflow sets LIVE_STATS=1. Anywhere else, or if the store can't be read,
// the page keeps the floor written in its HTML (for example "300+ users").
// Live user counts are also shown as a floor, rounded down to the hundred.

export const STORE_ITEMS = {
  iu: "https://chromewebstore.google.com/detail/iu-table-organizer/oopkbojbjpdehknlnajbgedjjgafjbec",
};

export function parseStoreStats(html) {
  const text = html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|\s+/g, " ");
  const users = text.match(/(\d[\d,]*)\+?\s*users\b/);
  const rating = text.match(/\b([0-5]\.\d)\b\D{0,120}?(\d[\d,]*)\s*ratings?\b/);
  if (!users || !rating) return null;
  const toInt = (s) => Number.parseInt(s.replace(/,/g, ""), 10);
  const stats = { users: toInt(users[1]), rating: rating[1], ratings: toInt(rating[2]) };
  return stats.users > 0 && stats.ratings > 0 ? stats : null;
}

export async function fetchStoreStats() {
  if (process.env.LIVE_STATS !== "1") return {};
  const out = {};
  for (const [key, url] of Object.entries(STORE_ITEMS)) {
    try {
      const res = await fetch(url, {
        headers: { "accept-language": "en-US,en;q=0.9", "user-agent": "Mozilla/5.0 (jawadk.me build)" },
        signal: AbortSignal.timeout(15000),
      });
      const stats = res.ok ? parseStoreStats(await res.text()) : null;
      if (stats) out[key] = stats;
      console.log(`Store stats ${key}: ${stats ? JSON.stringify(stats) : `kept floor (HTTP ${res.status})`}`);
    } catch (err) {
      console.log(`Store stats ${key}: kept floor (${err.message})`);
    }
  }
  return out;
}

// Round a count down to the nearest hundred with a "+", so the page says "300+" and not "355".
export function floorPlus(n) {
  if (n < 100) return String(n);
  return `${(Math.floor(n / 100) * 100).toLocaleString("en-US")}+`;
}

// Swap the numbers inside each data-stats element, in order: users, rating, number of ratings.
export function applyStoreStats(html, stats) {
  const marked = /(<(\w+)[^>]*\sdata-stats="(\w+)"[^>]*>)([\s\S]*?)(<\/\2>)/g;
  return html.replace(marked, (all, open, _tag, key, body, close) => {
    const s = stats[key];
    if (!s) return all;
    const values = [floorPlus(s.users), s.rating, String(s.ratings)];
    let i = 0;
    const next = body.replace(/\d[\d,.]*\+?/g, (m) => (i < values.length ? values[i++] : m));
    return `${open}${next}${close}`;
  });
}
