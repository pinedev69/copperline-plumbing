#!/usr/bin/env node
// Visual + technical QA for the built site.
// Usage: node tools/qa.mjs [baseUrl] [outDir] [pages...]   (pages default to the sitemap + /404)
//   - full-page screenshots at desktop (1440) and mobile (390) after scrolling (so reveals fire)
//   - reports console errors, failed requests, broken images and horizontal overflow
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync } from "node:fs";

const base = process.argv[2] || "http://localhost:4173";
const out = process.argv[3] || "qa-shots";
// no pages given: read them from the built sitemap (+ the 404 page)
let pages = process.argv.slice(4);
if (!pages.length) {
  const xml = await (await fetch(`${base}/sitemap.xml`)).text();
  pages = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).concat("/404");
}
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
let problems = 0;
for (const vp of [{ name: "d", width: 1440, height: 900 }, { name: "m", width: 390, height: 844, mobile: true }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
  for (const p of pages) {
    const page = await ctx.newPage();
    const errs = [];
    page.on("console", (m) => m.type() === "error" && errs.push(`console: ${m.text()}`));
    page.on("pageerror", (e) => errs.push(`pageerror: ${e.message}`));
    page.on("requestfailed", (r) => !r.url().includes("google.com/maps") && errs.push(`failed: ${r.url()}`));
    page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/404") && errs.push(`${r.status()}: ${r.url()}`));
    await page.goto(base + p, { waitUntil: "networkidle" });
    // scroll through so IntersectionObserver reveals and lazy images fire
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 400) { window.scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => setTimeout(r, 90)); }
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    await page.waitForTimeout(1200);
    const info = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      broken: Array.from(document.images).filter((i) => i.getAttribute("src") && i.complete && i.naturalWidth === 0).map((i) => i.src),
      h1: document.querySelectorAll("h1").length,
      title: document.title,
    }));
    if (info.overflow > 1) errs.push(`horizontal overflow ${info.overflow}px`);
    info.broken.forEach((b) => errs.push(`broken image ${b}`));
    if (info.h1 !== 1) errs.push(`h1 count ${info.h1}`);
    const name = `${vp.name}${p === "/" ? "-home" : p.replace(/\//g, "-")}`;
    await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    console.log(`${errs.length ? "✗" : "✓"} ${vp.name} ${p.padEnd(18)} ${info.title}`);
    errs.forEach((e) => console.log(`    ${e}`));
    problems += errs.length;
    await page.close();
  }
  await ctx.close();
}
await browser.close();
console.log(problems ? `${problems} problem(s)` : "all clear");
process.exitCode = problems ? 1 : 0;
