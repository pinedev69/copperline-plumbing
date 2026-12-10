#!/usr/bin/env node
// Renders the raster brand assets from the SVG/HTML sources with headless Chromium:
//   og.jpg (1200x630 share card), favicon.ico (16/32/48), favicon-32.png, apple-touch-icon.png,
//   icon-192.png, icon-512.png and logo.png (used by JSON-LD).
// Needs Playwright (dev-only, not a site dependency):  npm i -D playwright && npx playwright install chromium
//   node tools/brand-assets.cjs
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ROOT = path.join(__dirname, "..");
const STATIC = path.join(ROOT, "src", "static");
const IMG = path.join(STATIC, "assets", "img");
const fontUrl = (f) => "file:///" + path.join(STATIC, "assets", "fonts", f).replace(/\\/g, "/");
const fileUrl = (f) => "file:///" + f.replace(/\\/g, "/");
const logo = fs.readFileSync(path.join(ROOT, "src", "partials", "logo.html"), "utf8");
const fonts = `@font-face{font-family:Archivo;font-weight:100 900;font-stretch:62% 125%;src:url("${fontUrl("archivo-latin-wdth-normal.woff2")}")}
@font-face{font-family:"DM Sans";font-weight:100 1000;src:url("${fontUrl("dm-sans-latin-wght-normal.woff2")}")}`;
const base = `${fonts}*{margin:0;box-sizing:border-box}body{background:transparent}
.logo{display:block;width:100%;height:auto}.logo-word{font-family:Archivo;font-weight:900;fill:var(--w,#0c1a2b)}.logo-sub{font-family:ui-monospace,Consolas,monospace;font-weight:700;fill:var(--s,#a8471a)}`;

function ico(pngs) {
  // ICO container with embedded PNGs (supported by every current browser)
  const header = Buffer.alloc(6); header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length); let offset = 6 + dir.length;
  pngs.forEach(({ size, buf }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o); dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt8(0, o + 2); dir.writeUInt8(0, o + 3); dir.writeUInt16LE(1, o + 4); dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(buf.length, o + 8); dir.writeUInt32LE(offset, o + 12); offset += buf.length;
  });
  return Buffer.concat([header, dir, ...pngs.map((p) => p.buf)]);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  // load from a real file so file:// fonts and images are allowed
  const tmp = path.join(os.tmpdir(), "copperline-brand.html");
  const show = async (html) => { fs.writeFileSync(tmp, "<!doctype html><meta charset=utf-8>" + html); await page.goto(fileUrl(tmp)); await page.evaluate(() => document.fonts.ready); };

  // icons from the mark tile
  const mark = fs.readFileSync(path.join(IMG, "mark.svg"), "utf8").replace(/width="512" height="512"/, 'width="100%" height="100%"');
  const icon = async (size) => {
    await page.setViewportSize({ width: size, height: size });
    await show(`<style>*{margin:0}html,body{width:${size}px;height:${size}px;background:transparent}svg{display:block}</style>${mark}`);
    return page.screenshot({ omitBackground: true });
  };
  const sizes = { "icon-512.png": 512, "icon-192.png": 192, "apple-touch-icon.png": 180, "favicon-32.png": 32 };
  for (const [name, s] of Object.entries(sizes)) fs.writeFileSync(path.join(IMG, name), await icon(s));
  const icoPngs = [];
  for (const s of [16, 32, 48]) icoPngs.push({ size: s, buf: await icon(s) });
  fs.writeFileSync(path.join(STATIC, "favicon.ico"), ico(icoPngs));

  // logo.png (transparent, 2x)
  await page.setViewportSize({ width: 1240, height: 320 });
  await show(`<style>${base}html,body{width:1240px;height:320px}</style>${logo}`);
  await page.evaluate(() => document.fonts.ready);
  fs.writeFileSync(path.join(IMG, "logo.png"), await page.screenshot({ omitBackground: true }));

  // og.jpg share card
  await page.setViewportSize({ width: 1200, height: 630 });
  await show(`<style>${base}
html,body{width:1200px;height:630px;overflow:hidden}
body{background:linear-gradient(rgba(160,200,230,.07) 1px,transparent 1px) 0 0/32px 32px,linear-gradient(90deg,rgba(160,200,230,.07) 1px,transparent 1px) 0 0/32px 32px,#0c1a2b;color:#f5f3ee;font-family:"DM Sans";position:relative}
.copy{position:absolute;left:64px;top:56px;width:600px;display:grid;gap:26px}
.plate{width:300px;padding:14px 18px;border-radius:12px;background:#f5f3ee}
.eyebrow{font:700 17px/1 ui-monospace,Consolas,monospace;letter-spacing:.16em;color:#5fd0dc;text-transform:uppercase}
h1{font:900 82px/.9 Archivo;font-stretch:84%;text-transform:uppercase;letter-spacing:-.01em}
h1 span{color:#f0945c}
.phone{justify-self:start;display:inline-flex;align-items:center;gap:12px;padding:16px 26px;border-radius:999px;background:#a8471a;font:800 30px/1 Archivo;font-stretch:90%}
.art{position:absolute;right:-30px;top:40px;width:560px;height:560px;border-radius:18px;overflow:hidden;box-shadow:0 30px 60px -20px #000;border:1px solid rgba(160,200,230,.2)}
.art img{width:100%;height:100%}
</style>
<div class="copy"><div class="plate">${logo}</div><p class="eyebrow">Plumber · Maryville, TN · 24/7</p><h1>Fixed right <span>the first time.</span></h1><p class="phone">(865) 555-0142</p></div>
<div class="art"><img src="${fileUrl(path.join(IMG, "house-blueprint.svg"))}"></div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(STATIC, "og.jpg"), type: "jpeg", quality: 86 });
  await browser.close();
  console.log("brand assets written");
})();
