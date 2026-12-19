import fs from "node:fs/promises";
import path from "node:path";

const SOURCES = [
  {
    name: "Victoria University official website",
    type: "official_website",
    host: "vu.ac.ug",
    seeds: [
      "https://vu.ac.ug/",
      "https://vu.ac.ug/admissions/",
      "https://vu.ac.ug/?page=fees",
      "https://vu.ac.ug/programmes/under-graduate",
      "https://vu.ac.ug/programmes/post-graduate",
      "https://vu.ac.ug/programmes/academic-upgrading",
      "https://vu.ac.ug/programmes/short-courses",
      "https://vu.ac.ug/academics",
      "https://vu.ac.ug/news-blog/all-news",
      "https://vu.ac.ug/contact-us"
    ]
  },
  {
    name: "Davis VU recruitment website",
    type: "owner_website",
    host: "ssemakuladavisisrael-bit.github.io",
    seeds: ["https://ssemakuladavisisrael-bit.github.io/davis-vu-application-assitants/"]
  }
];
const MAX_PAGES_PER_SOURCE = 60;
const MAX_HTML_BYTES = 1200000;
const FETCH_TIMEOUT_MS = 8000;
const RELEVANT = /programme|course|admission|apply|fee|tuition|intake|academic|upgrad|short.course|news|event|graduat|career|student|about|contact|marketing|campaign/i;

function decodeEntities(value) {
  return value.replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}
function cleanHtml(html) {
  return decodeEntities(html
    .replace(/<(script|style|noscript|svg|iframe|nav|footer|header)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--([\s\S]*?)-->/g, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/section|\/article|\/tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " "))
    .replace(/[\t\r ]+/g, " ")
    .replace(/\n\s*/g, "\n")
    .split("\n").map(line => line.trim()).filter(Boolean)
    .join("\n").slice(0, 18000);
}
function pageTitle(html, url) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  return match ? cleanHtml(match[1]).slice(0, 180) : new URL(url).pathname.split("/").filter(Boolean).at(-1) || "Victoria University website";
}
export function categoryFor(url, title, text = "") {
  // Route/title signals take priority. Programme pages often contain a
  // "Tuition & Fees" section, which must not cause the whole page to be
  // misclassified as a fees page.
  const identity = (url + " " + title).toLowerCase();
  if (/fee|tuition|payment|cost/.test(identity)) return "fees";
  if (/intake|application deadline|apply now|application open/.test(identity)) return "intake";
  if (/admission|entry requirement|eligibility/.test(identity)) return "admission";
  if (/graduat|ceremony|convocation/.test(identity)) return "graduation";
  if (/scholarship|bursary|loan scheme/.test(identity)) return "scholarship";
  if (/news|event|hiring|job advert|announcement/.test(identity)) return "news";
  if (/career|opportunit|attachment|internship|employment/.test(identity)) return "opportunity";
  if (/programme|program|course|diploma|bachelor|master|certificate/.test(identity)) return "programme";
  if (/contact|telephone|email|location/.test(identity)) return "contact";

  const body = String(text).slice(0, 1800).toLowerCase();
  if (/scholarship|bursary|loan scheme/.test(body)) return "scholarship";
  if (/news|event|hiring|job advert|announcement/.test(body)) return "news";
  if (/career|opportunit|attachment|internship|employment/.test(body)) return "opportunity";
  if (/admission|entry requirement|eligibility/.test(body)) return "admission";
  if (/fee|tuition|payment|cost/.test(body)) return "fees";
  return "about";
}
function linksFrom(html, baseUrl, host, basePath) {
  const found = [];
  for (const match of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>/gi)) {
    try {
      const url = new URL(decodeEntities(match[1]), baseUrl);
      if (url.protocol !== "https:" || url.hostname !== host) continue;
      url.hash = "";
      url.search = "";
      if (basePath && !url.pathname.startsWith(basePath)) continue;
      if (!RELEVANT.test(url.pathname)) continue;
      if (/\.(jpg|jpeg|png|gif|webp|svg|pdf|zip|docx?|xlsx?|pptx?)$/i.test(url.pathname)) continue;
      found.push(url.toString().replace(/\/$/, "") || url.origin);
    } catch {}
  }
  return [...new Set(found)];
}
async function fetchPage(url, expectedHost) {
  const response = await fetch(url, {
    headers: { "User-Agent": "VU-Student-AI-KnowledgeSync/1.0", "Accept": "text/html,application/xhtml+xml" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    redirect: "follow"
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const finalUrl = new URL(response.url);
  if (finalUrl.protocol !== "https:" || finalUrl.hostname !== expectedHost) throw new Error("Redirect outside the approved source host blocked");
  const type = response.headers.get("content-type") || "";
  if (!type.includes("text/html") && !type.includes("application/xhtml+xml")) return null;
  const html = await response.text();
  if (Buffer.byteLength(html, "utf8") > MAX_HTML_BYTES) throw new Error("Page exceeded size limit");
  return { html, url: response.url, lastModified: response.headers.get("last-modified") || null };
}
export async function syncSources(knowledgeDir) {
  await fs.mkdir(knowledgeDir, { recursive: true });
  const records = [];
  const report = [];
  for (const source of SOURCES) {
    const queue = [...source.seeds];
    const seen = new Set();
    let fetched = 0;
    while (queue.length && seen.size < MAX_PAGES_PER_SOURCE) {
      const batch = [];
      while (queue.length && batch.length < 5 && seen.size < MAX_PAGES_PER_SOURCE) {
        const url = queue.shift();
        if (seen.has(url)) continue;
        seen.add(url);
        batch.push(url);
      }
      const pages = await Promise.all(batch.map(async url => {
        try { return { url, page: await fetchPage(url, source.host) }; }
        catch (error) {
          console.warn("VU source sync skipped:", url, error.message);
          return { url, page: null };
        }
      }));
      for (const { page } of pages) {
        if (!page) continue;
        fetched += 1;
        const pageText = cleanHtml(page.html);
        if (pageText.length >= 120) {
          const title = pageTitle(page.html, page.url);
          const category = categoryFor(page.url, title, pageText);
          const fetchedAt = new Date().toISOString();
          records.push({
            id: `web-${Buffer.from(page.url).toString("base64url").slice(0, 48)}`,
            category, title, summary: pageText, tags: [category, source.name, new URL(page.url).pathname],
            source: { type: source.type, label: source.name, url: page.url, checkedAt: fetchedAt, lastModified: page.lastModified },
            fetchedAt, verifiedBy: "automated_website_sync", active: true
          });
        }
        const basePath = source.host.includes("github.io") ? "/davis-vu-application-assitants/" : "";
        for (const link of linksFrom(page.html, page.url, source.host, basePath)) {
          if (!seen.has(link) && queue.length < MAX_PAGES_PER_SOURCE * 2) queue.push(link);
        }
      }
    }
    report.push({ source: source.name, pagesFetched: fetched });
  }
  const target = path.join(knowledgeDir, "auto-index.json");
  const temporary = target + ".tmp";
  await fs.writeFile(temporary, JSON.stringify(records, null, 2));
  await fs.rename(temporary, target);
  return { records: records.length, sources: report, checkedAt: new Date().toISOString() };
}
