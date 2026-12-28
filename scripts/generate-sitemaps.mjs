/**
 * Regenerate the static sitemaps in public/ from the LIVE site.
 *
 * Why this exists (Dec 2026): the sitemaps were generated once (Nov 24)
 * and never refreshed, so they kept listing UUID post URLs even after the
 * Nov 26 slug migration made /posts/<slug> canonical, and they missed
 * every post published after Nov 24 (incl. the 17 Nov 30 serial finales).
 * There was no script for this in the repo - the "daily refresh" lived
 * outside it and stopped running. This script is the replacement, and it
 * runs automatically before every build (package.json "prebuild"), so each
 * Cloudflare deploy ships fresh sitemaps.
 *
 * How it works - no secrets, no database access:
 *   1. Reads the previous public/sitemap-posts.xml for the UUID -> lastmod
 *      map (those lastmods are the posts' updated_at values).
 *   2. Fetches the live /feed pages for the current published-post list:
 *      slug + published date per post.
 *   3. Resolves each old UUID through the live site's own 308 redirect
 *      (/posts/<uuid> -> /posts/<slug>) to get the canonical slug URL.
 *   4. Series lastmod = published date of each series' latest episode
 *      (its episode page canonicalizes to /posts/<slug>, looked up in the
 *      feed map). Falls back to the previous lastmod on any failure.
 *   5. Static pages keep their previous changefreq/priority; their
 *      lastmod becomes the generation date (they are re-emitted each
 *      deploy, and the homepage genuinely changes most deploys).
 *
 * Soft failure by design: any fetch error keeps the existing files
 * untouched and exits 0, so a build never breaks because the live site
 * (or network) hiccuped. Run manually with: node scripts/generate-sitemaps.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(ROOT, "public");
const BASE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://nazmhub.pages.dev").replace(
  /\/$/,
  ""
);
const UA = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
};

async function fetchWithRetry(url, opts = {}, attempts = 3) {
  let lastErr = null;
  for (let a = 0; a < attempts; a++) {
    try {
      const res = await fetch(url, { ...opts, headers: UA });
      if (res.ok || res.status === 308 || res.status === 301) return res;
      lastErr = new Error("HTTP " + res.status);
    } catch (err) {
      lastErr = err;
    }
    await new Promise((r) => setTimeout(r, 500 * (a + 1)));
  }
  throw lastErr || new Error("fetch failed");
}

const MONTHS = {
  Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06",
  Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12",
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

/** Parse <url><loc>...</loc><lastmod>...</lastmod> pairs from a sitemap file. */
function parseSitemap(xml) {
  const out = [];
  const re = /<url>\s*<loc>([^<]*)<\/loc>\s*<lastmod>([^<]*)<\/lastmod>/g;
  let m;
  while ((m = re.exec(xml)) !== null) {
    out.push({ loc: m[1].trim(), lastmod: m[2].trim() });
  }
  return out;
}

function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
}

function urlEntry(loc, lastmod, changefreq, priority) {
  return (
    "<url>\n<loc>" + esc(loc) + "</loc>\n<lastmod>" + lastmod +
    "</lastmod>\n<changefreq>" + changefreq + "</changefreq>\n<priority>" +
    priority + "</priority>\n</url>"
  );
}

function writeSitemap(file, entries) {
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    entries.join("\n") +
    "\n</urlset>\n";
  writeFileSync(join(PUBLIC, file), xml);
}

/** Feed cards show dates like "Nov 30, 2026" near each story link. */
function parseFeedPage(html) {
  const posts = new Map(); // slug -> YYYY-MM-DD
  const re = /href=\\?"\/posts\/([A-Za-z0-9][A-Za-z0-9-]*)/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const slug = m[1];
    if (posts.has(slug)) continue;
    const seg = html.slice(m.index, m.index + 2500);
    const d = seg.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2}), (20\d{2})/);
    if (d) {
      posts.set(
        slug,
        d[3] + "-" + MONTHS[d[1]] + "-" + String(Number(d[2])).padStart(2, "0")
      );
    }
  }
  return posts;
}

async function pool(items, size, fn) {
  const results = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      try {
        results[idx] = await fn(items[idx]);
      } catch {
        results[idx] = null;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  return results;
}

async function main() {
  const prevPostsPath = join(PUBLIC, "sitemap-posts.xml");
  const prevSeriesPath = join(PUBLIC, "sitemap-series.xml");
  if (!existsSync(prevPostsPath) || !existsSync(prevSeriesPath)) {
    console.log("generate-sitemaps: previous sitemaps missing, keeping files as-is.");
    return;
  }
  const prevPosts = parseSitemap(readFileSync(prevPostsPath, "utf8"));
  const prevSeries = parseSitemap(readFileSync(prevSeriesPath, "utf8"));
  if (prevPosts.length === 0) {
    console.log("generate-sitemaps: previous posts sitemap empty, keeping files as-is.");
    return;
  }

  // 1. Fetch all live feed pages (slug -> published date).
  const first = await fetchWithRetry(BASE + "/feed?page=1");
  const firstHtml = await first.text();
  const feedPosts = parseFeedPage(firstHtml);
  const totalPages = Number((firstHtml.match(/Page 1 of (\d+)/) || [])[1] || "1");
  const rest = await pool(
    Array.from({ length: Math.max(0, totalPages - 1) }, (_, k) => k + 2),
    6,
    async (page) => {
      const res = await fetchWithRetry(BASE + "/feed?page=" + page);
      return parseFeedPage(await res.text());
    }
  );
  for (const pageMap of rest) {
    if (!pageMap) throw new Error("a feed page failed to load");
    for (const [slug, date] of pageMap) feedPosts.set(slug, date);
  }
  if (feedPosts.size === 0) throw new Error("no posts found in live feed");

  // 2. Previous sitemap entries: slug URLs are kept as-is (idempotent
  // across runs); UUID URLs are resolved via the live 308 redirect to
  // their slug. An entry that still fails to resolve after retries is
  // kept as-is rather than dropping a published post from the sitemap.
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const posts = []; // { slug, lastmod } — slug may rarely stay a UUID on failure
  const seenSlugs = new Set();
  const uuidEntries = [];
  for (const p of prevPosts) {
    const id = p.loc.replace(BASE + "/posts/", "");
    if (UUID_RE.test(id)) uuidEntries.push({ uuid: id, lastmod: p.lastmod });
    else if (id) {
      posts.push({ slug: id, lastmod: p.lastmod });
      seenSlugs.add(id);
    }
  }
  const resolved = await pool(uuidEntries, 12, async ({ uuid, lastmod }) => {
    try {
      const res = await fetchWithRetry(BASE + "/posts/" + uuid, { redirect: "manual" });
      const loc = res.headers.get("location") || "";
      const m = loc.match(/^\/posts\/([A-Za-z0-9][A-Za-z0-9-]*)$/);
      if (m) return { slug: m[1], lastmod };
    } catch {
      // fall through to keeping the UUID entry below
    }
    return { slug: uuid, lastmod }; // unresolved: keep old entry, do not drop
  });
  for (const r of resolved) {
    if (!r) continue;
    posts.push(r);
    seenSlugs.add(r.slug);
  }
  // 3. Posts published since the last generation have no UUID entry yet.
  for (const [slug, date] of feedPosts) {
    if (!seenSlugs.has(slug)) posts.push({ slug, lastmod: date });
  }
  posts.sort((a, b) => (a.lastmod < b.lastmod ? 1 : a.lastmod > b.lastmod ? -1 : 0));

  // 4. Series lastmod = latest episode's published date.
  const seriesIds = prevSeries
    .map((s) => s.loc.replace(BASE + "/series/", ""))
    .filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  const oldSeriesLastmod = new Map(prevSeries.map((s) => [s.loc, s.lastmod]));
  const series = await pool(seriesIds, 6, async (id) => {
    const fallback = oldSeriesLastmod.get(BASE + "/series/" + id) || today();
    try {
      const res = await fetchWithRetry(BASE + "/series/" + id);
      const html = await res.text();
      const eps = [...html.matchAll(new RegExp("/series/" + id + "/(\\d+)", "g"))]
        .map((m) => Number(m[1]))
        .filter((n) => n > 0);
      if (eps.length === 0) return { id, lastmod: fallback };
      const latest = Math.max(...eps);
      const epRes = await fetchWithRetry(BASE + "/series/" + id + "/" + latest);
      const epHtml = await epRes.text();
      const can = epHtml.match(/rel="canonical" href="[^"]*\/posts\/([A-Za-z0-9][A-Za-z0-9-]*)/);
      const date = can ? feedPosts.get(can[1]) : undefined;
      return { id, lastmod: date || fallback };
    } catch {
      return { id, lastmod: fallback };
    }
  });

  // 5. Static pages (same set/changefreq/priority as before; lastmod = today).
  const genDate = today();
  const staticPages = [
    ["", "daily", "1"],
    ["/feed", "daily", "0.9"],
    ["/kids", "daily", "0.9"],
    ["/poems", "daily", "0.9"],
    ["/kids/moral-stories", "weekly", "0.8"],
    ["/kids/bedtime", "weekly", "0.8"],
    ["/kids/kindness", "weekly", "0.8"],
    ["/kids/adventure", "weekly", "0.8"],
    ["/kids/educational", "weekly", "0.8"],
    ["/kids/science-nature", "weekly", "0.8"],
    ["/kids/animal-stories", "weekly", "0.8"],
    ["/kids/fairy-tales", "weekly", "0.8"],
    ["/series", "daily", "0.9"],
    ["/download", "weekly", "0.7"],
    ["/about", "monthly", "0.6"],
    ["/author/aurora-writes", "monthly", "0.6"],
    ["/privacy", "monthly", "0.5"],
    ["/contact", "monthly", "0.5"],
  ];

  // Kids poems (Nazm / Poem): slugs come from the same data file the site
  // renders (lib/poems.json), so a poem added by the daily routine enters
  // the sitemap on the next deploy with no script change.
  let poemEntries = [];
  try {
    const poems = JSON.parse(readFileSync(join(ROOT, "lib", "poems.json"), "utf8"));
    poemEntries = poems
      .filter((p) => p && typeof p.slug === "string" && p.slug)
      .map((p) =>
        urlEntry(BASE + "/poems/" + p.slug, p.published || genDate, "weekly", "0.8")
      );
  } catch {
    poemEntries = [];
  }

  const postEntries = posts.map((p) =>
    urlEntry(BASE + "/posts/" + p.slug, p.lastmod, "weekly", "0.7")
  );
  const seriesEntries = series.map((s) =>
    urlEntry(BASE + "/series/" + s.id, s.lastmod, "weekly", "0.8")
  );
  const staticEntries = staticPages.map(([path, freq, pri]) =>
    urlEntry(BASE + path, genDate, freq, pri)
  );

  writeSitemap("sitemap-posts.xml", postEntries);
  writeSitemap("sitemap-series.xml", seriesEntries);
  writeSitemap("sitemap.xml", [...staticEntries, ...poemEntries, ...postEntries, ...seriesEntries]);

  const maxPost = posts.map((p) => p.lastmod).sort().pop();
  const maxSeries = series.map((s) => s.lastmod).sort().pop();
  const indexXml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    "<sitemap>\n<loc>" + BASE + "/sitemap-posts.xml</loc>\n<lastmod>" + maxPost + "</lastmod>\n</sitemap>\n" +
    "<sitemap>\n<loc>" + BASE + "/sitemap-series.xml</loc>\n<lastmod>" + maxSeries + "</lastmod>\n</sitemap>\n" +
    "</sitemapindex>\n";
  writeFileSync(join(PUBLIC, "sitemap-index.xml"), indexXml);

  console.log(
    "generate-sitemaps: " + posts.length + " posts, " + series.length +
    " series, " + staticEntries.length + " static URLs written."
  );
}

try {
  await main();
} catch (err) {
  // Soft failure: keep the existing sitemaps, never break the build.
  console.log("generate-sitemaps: skipped (" + (err && err.message ? err.message : err) + ")");
}
