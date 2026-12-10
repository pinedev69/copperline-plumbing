#!/usr/bin/env node
// Zero-dependency static site builder.
//   node build.mjs          -> builds ./dist from ./src + ./site.config.json
//
// Page files (src/pages/*.html) start with a JSON front-matter block:
//   ---
//   { "title": "...", "description": "...", "nav": "menu" }
//   ---
// Template tags available in pages, partials and the layout:
//   {{> partial-name}}      include src/partials/partial-name.html
//   {{site.phoneDisplay}}   any value from site.config.json (dot paths)
//   {{page.title}}          any value from the page front matter
//   {{hoursList}}           <li> rows for the weekly hours (today is highlighted by JS)
//   {{hoursInline}}         short text, e.g. "Wed–Sun 1–8 PM"
//   {{jsonld}}              LocalBusiness structured data for the page
//   {{bizData}}             JSON the browser script uses for the live open/closed badge
//   {{year}}                current year
//   {{v}}                   short content hash of site.css + site.js (cache-busting query)
//   {{mapsUrl}} {{directionsUrl}} {{mapsEmbed}}   Google Maps links built from site.mapsQuery
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, copyFileSync, rmSync, existsSync } from "node:fs";
import { join, dirname, extname, basename } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, "src");
const OUT = join(ROOT, "dist");
const site = JSON.parse(readFileSync(join(ROOT, "site.config.json"), "utf8"));

const assetVersion = createHash("sha1")
  .update(readFileSync(join(SRC, "static/assets/css/site.css")))
  .update(readFileSync(join(SRC, "static/assets/js/site.js")))
  .digest("hex").slice(0, 8);

const get = (obj, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const to12 = (t) => {
  const [h, m] = t.split(":").map(Number);
  const hr = ((h + 11) % 12) + 1;
  return m ? `${hr}:${String(m).padStart(2, "0")}` : `${hr}`;
};
const ampm = (t) => (Number(t.split(":")[0]) >= 12 ? "PM" : "AM");
const range = (d) => (d.closed ? "Closed" : `${to12(d.open)}–${to12(d.close)} ${ampm(d.close)}`);

function hoursList() {
  return site.hours
    .map((d, i) => `<li data-day="${i}"><span>${d.day}</span><span>${range(d)}</span></li>`)
    .join("\n");
}

function hoursInline() {
  // group consecutive days (week starting Monday) that share the same hours
  const order = [1, 2, 3, 4, 5, 6, 0];
  const groups = [];
  for (const i of order) {
    const d = site.hours[i];
    const r = range(d);
    const last = groups[groups.length - 1];
    if (last && last.r === r) last.days.push(d.short);
    else groups.push({ r, days: [d.short] });
  }
  return groups
    .filter((g) => g.r !== "Closed")
    .map((g) => `${g.days.length > 1 ? `${g.days[0]}–${g.days[g.days.length - 1]}` : g.days[0]} ${g.r}`)
    .join(", ");
}

function jsonld(page) {
  const a = site.address;
  const dayMap = { Sunday: "Sunday", Monday: "Monday", Tuesday: "Tuesday", Wednesday: "Wednesday", Thursday: "Thursday", Friday: "Friday", Saturday: "Saturday" };
  const data = {
    "@context": "https://schema.org",
    "@type": site.schemaType || "LocalBusiness",
    "@id": `${site.url}/#business`,
    name: site.name,
    slogan: site.tagline,
    description: site.description,
    url: site.url,
    telephone: `+1-${site.phone}`,
    email: site.email,
    image: [`${site.url}/og.jpg`],
    logo: `${site.url}/assets/img/logo.png`,
    ...(site.schema || {}), // per-business extras: priceRange, servesCuisine, hasMenu, areaServed...
    address: { "@type": "PostalAddress", streetAddress: a.street, addressLocality: a.city, addressRegion: a.region, postalCode: a.postal, addressCountry: a.country },
    openingHoursSpecification: site.hours.filter((d) => !d.closed).map((d) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: dayMap[d.day], opens: d.open, closes: d.close })),
    sameAs: Object.values(site.social || {}),
  };
  if (site.awards) data.award = site.awards;
  const graph = [data];
  if (page.breadcrumb) {
    graph.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${site.url}/` },
        { "@type": "ListItem", position: 2, name: page.breadcrumb, item: `${site.url}${page.path}` },
      ],
    });
  }
  if (page.faq) graph.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: page.faq.map(([q, ans]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: ans } })) });
  return graph.map((g) => `<script type="application/ld+json">${JSON.stringify(g)}</script>`).join("\n");
}

function render(tpl, ctx, depth = 0) {
  if (depth > 8) throw new Error("include depth exceeded");
  tpl = tpl.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) => render(readFileSync(join(SRC, "partials", `${name}.html`), "utf8"), ctx, depth + 1));
  return tpl.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, key) => {
    if (key === "hoursList") return hoursList();
    if (key === "hoursInline") return hoursInline();
    if (key === "jsonld") return jsonld(ctx.page);
    if (key === "year") return String(new Date().getFullYear());
    if (key === "v") return assetVersion;
    if (key === "mapsUrl") return esc(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapsQuery)}`);
    if (key === "directionsUrl") return esc(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(site.mapsQuery)}`);
    if (key === "mapsEmbed") return esc(`https://www.google.com/maps?q=${encodeURIComponent(site.mapsQuery)}&output=embed`);
    if (key === "bizData") return JSON.stringify({ tz: site.timezone, hours: site.hours, special: site.specialHours || [] }).replace(/</g, "\\u003c");
    if (key === "body") return ctx.body;
    const v = get(ctx, key);
    if (v === undefined) throw new Error(`Unknown template value {{${key}}} in ${ctx.page.file}`);
    return key.startsWith("page.") || key.startsWith("site.") ? esc(v) : String(v);
  });
}

function copyDir(from, to) {
  mkdirSync(to, { recursive: true });
  for (const f of readdirSync(from)) {
    const s = join(from, f), d = join(to, f);
    statSync(s).isDirectory() ? copyDir(s, d) : copyFileSync(s, d);
  }
}

// ---- build ----
if (existsSync(OUT)) rmSync(OUT, { recursive: true });
copyDir(join(SRC, "static"), OUT);
const layout = readFileSync(join(SRC, "layout.html"), "utf8");
const urls = [];
for (const file of readdirSync(join(SRC, "pages")).filter((f) => extname(f) === ".html")) {
  const raw = readFileSync(join(SRC, "pages", file), "utf8");
  const m = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n/);
  if (!m) throw new Error(`${file}: missing front matter`);
  const page = JSON.parse(m[1]);
  const slug = basename(file, ".html");
  page.file = file;
  page.path = slug === "index" ? "/" : `/${slug}`;
  page.canonical = `${site.url}${page.path}`;
  page.ogImage = page.ogImage || "/og.jpg";
  page.bodyClass = page.bodyClass || `page-${slug}`;
  const ctx = { site, page, body: "" };
  ctx.body = render(raw.slice(m[0].length), ctx);
  let html = render(layout, ctx);
  // mark the current nav item
  if (page.nav) html = html.replace(new RegExp(`data-nav="${page.nav}"`, "g"), `data-nav="${page.nav}" aria-current="page"`);
  writeFileSync(join(OUT, file), html);
  if (!page.noindex) urls.push({ loc: page.canonical, priority: slug === "index" ? "1.0" : "0.8" });
  console.log(`built ${file.padEnd(24)} ${(html.length / 1024).toFixed(1)} KB`);
}
const today = new Date().toISOString().slice(0, 10);
writeFileSync(
  join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${u.loc}</loc><lastmod>${today}</lastmod><priority>${u.priority}</priority></url>`)
    .join("\n")}\n</urlset>\n`
);
writeFileSync(join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
console.log(`dist ready: ${urls.length} indexed pages`);
