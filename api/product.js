// Vercel: /san-pham/<slug> → trang sản phẩm HTML đầy đủ cho Google và khi chia sẻ link.
const { loadData } = require("../lib/data.js");
const { buildRoutes } = require("../lib/slug.js");
const { view, priceLabel } = require("../lib/display.js");
const { renderProductPage, renderNotFound } = require("../lib/render.js");
const { siteOrigin, send, CACHE_LONG, CACHE_SHORT } = require("../lib/site.js");

const HTML = "text/html; charset=utf-8";

function createProductHandler({ load = loadData } = {}) {
  return async function handler(req, res) {
    const origin = siteOrigin(req);
    const raw = String((req.query && req.query.slug) || "");
    const slug = raw.toLowerCase().replace(/\/+$/, "");
    let data;
    try { data = await load(); }
    catch { return send(res, 503, HTML, "no-store", renderNotFound(origin)); }
    const routes = buildRoutes(data.products);
    const route = routes.find(r => r.slug === slug);
    if (!route) return send(res, 404, HTML, CACHE_SHORT, renderNotFound(origin));
    if (raw !== slug) {
      res.statusCode = 301;
      res.setHeader("Location", "/san-pham/" + slug);
      res.setHeader("Cache-Control", CACHE_SHORT);
      return res.end();
    }
    const byId = new Map(data.products.map(p => [p.id, p]));
    const ctx = { catalog: data.catalog, byId, galleries: data.galleries };
    const v = view(byId.get(route.id), { ...ctx, size: route.size });
    const related = routes
      .filter(r => r.slug !== slug && byId.get(r.id).cat === v.cat)
      .slice(0, 6)
      .map(r => { const x = view(byId.get(r.id), { ...ctx, size: r.size }); return { path: "/san-pham/" + r.slug, name: x.name, image: x.images[0] || "", vat: x.vat }; });
    const html = renderProductPage(v, { origin, path: "/san-pham/" + slug, priceLabel: priceLabel(data.catalog), related });
    send(res, 200, HTML, data.ok ? CACHE_LONG : CACHE_SHORT, html);
  };
}

module.exports = createProductHandler();
module.exports.createProductHandler = createProductHandler;
