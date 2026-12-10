// Cloudflare config for the cf CLI. The site is plain static files in dist/ (built by build.mjs),
// deployed as an assets-only Worker with:  npm run deploy  (node build.mjs && cf deploy dist)
export default {
  worker: {
    name: "copperline-plumbing",
    compatibilityDate: "2026-12-03",
    assets: {
      htmlHandling: "auto-trailing-slash", // /services serves services.html
      notFoundHandling: "404-page", // unknown URLs get dist/404.html with a 404 status
    },
  },
};
