import fs from "node:fs/promises";
import path from "node:path";

export const TTL_DAYS = Object.freeze({
  programme: 30, admission: 14, fees: 14, intake: 7, scholarship: 7,
  news: 3, graduation: 7, opportunity: 7, contact: 30, about: 30,
  general_education: 180
});
const DAY = 86400000;
const VALID_CATEGORIES = new Set(Object.keys(TTL_DAYS));
const VALID_SOURCES = new Set(["official_website", "official_document", "official_social", "owner_confirmed", "owner_website", "general_guidance"]);

function date(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
export function freshnessOf(entry, now = new Date()) {
  const verified = date(entry.fetchedAt || entry.verifiedAt || entry.source?.checkedAt);
  if (!verified) return "unverified";
  const age = now.getTime() - verified.getTime();
  if (age < -DAY) return "unverified";
  const ttl = (TTL_DAYS[entry.category] || 14) * DAY;
  if (entry.expiresAt && date(entry.expiresAt)?.getTime() < now.getTime()) return "expired";
  if (age > ttl * 2) return "expired";
  if (age > ttl) return "stale";
  return "fresh";
}
function validate(entry) {
  return Boolean(
    entry && typeof entry.id === "string" && entry.id.trim() &&
    VALID_CATEGORIES.has(entry.category) &&
    typeof entry.title === "string" && entry.title.trim() &&
    typeof entry.summary === "string" && entry.summary.trim() &&
    Array.isArray(entry.tags) && entry.source &&
    VALID_SOURCES.has(entry.source.type) &&
    typeof entry.source.label === "string" && entry.source.label.trim() &&
    (entry.source.type === "general_guidance" || /^https:\/\//.test(entry.source.url || "")) &&
    (date(entry.verifiedAt) || date(entry.fetchedAt)) && typeof entry.verifiedBy === "string" && entry.verifiedBy.trim()
  );
}
const normalise = value => String(value || "").toLowerCase()
  .replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
const STOP = new Set(["the","and","for","with","what","how","can","you","are","is","at","to","of","in","a","an","i","my","do","does","from","on","about","please"]);
const SYNONYMS = {
  course: ["programme","program","degree"], programme: ["course","program","degree"],
  requirements: ["entry","admission","qualify"], fees: ["tuition","cost","payment"],
  intake: ["semester","start","enrol"], graduation: ["graduation","ceremony","graduate"],
  career: ["job","work","profession","employment"], results: ["grades","uace","uce","points"]
};
function termsFor(query) {
  const terms = new Set(normalise(query).filter(term => !STOP.has(term)));
  for (const [term, synonyms] of Object.entries(SYNONYMS)) if (terms.has(term)) synonyms.forEach(item => terms.add(item));
  return terms;
}

export async function createKnowledge(knowledgeDir) {
  let entries = [];
  try {
    for (const filename of ["index.json", "auto-index.json"]) {
      try {
        const raw = await fs.readFile(path.join(knowledgeDir, filename), "utf8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) entries.push(...parsed.filter(validate));
      } catch (error) {
        if (error.code !== "ENOENT") console.error("Knowledge file could not be loaded:", filename, error.message);
      }
    }
  } catch (error) {
    if (error.code !== "ENOENT") console.error("Knowledge file could not be loaded:", error.message);
  }
  const active = entries.filter(entry => entry.active !== false);
  function search(query, { limit = 5, categories = null, includeStale = false } = {}) {
    const terms = termsFor(query);
    const scored = [];
    for (const entry of active) {
      if (categories?.length && !categories.includes(entry.category)) continue;
      const freshness = freshnessOf(entry);
      if (freshness === "expired" || freshness === "unverified" || (!includeStale && freshness === "stale")) continue;
      const title = termsFor(entry.title);
      const tags = termsFor((entry.tags || []).join(" "));
      const body = termsFor(entry.summary);
      let score = 0;
      for (const term of terms) {
        if (title.has(term)) score += 5;
        if (tags.has(term)) score += 3;
        if (body.has(term)) score += 1;
      }
      if (score > 0) scored.push({ ...entry, freshness, score });
    }
    return scored.sort((a,b) => b.score - a.score).slice(0, limit);
  }
  function highlight(query, shownIds = []) {
    return search(query, { limit: 8 }).find(entry =>
      !shownIds.includes(entry.id) &&
      ["news","graduation","opportunity","intake","scholarship"].includes(entry.category)
    ) || null;
  }
  return Object.freeze({
    search, highlight,
    get: id => active.find(entry => entry.id === id && freshnessOf(entry) === "fresh") || null,
    all: () => active.map(entry => ({ id: entry.id, category: entry.category, title: entry.title, freshness: freshnessOf(entry) })),
    stats: () => ({ total: active.length, fresh: active.filter(e => freshnessOf(e) === "fresh").length, stale: active.filter(e => freshnessOf(e) === "stale").length })
  });
}
