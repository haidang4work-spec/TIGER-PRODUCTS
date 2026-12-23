// Vercel: /sitemap.xml → trang chủ + mọi trang sản phẩm còn bán.
const { loadData } = require("../lib/data.js");
const { buildRoutes } = require("../lib/slug.js");
const { renderSitemap } = require("../lib/render.js");
const { siteOrigin, send, CACHE_LONG, CACHE_SHORT } = require("../lib/site.js");

const XML = "application/xml; charset=utf-8";

function createSitemapHandler({ load = loadData } = {}) {
  return async function handler(req, res) {
    let data;
    try { data = await load(); }
    catch { return send(res, 503, "text/plain; charset=utf-8", "no-store", "Tạm thời không tạo được sitemap."); }
    const byId = new Map(data.products.map(p => [p.id, p]));
    const entries = buildRoutes(data.products).map(r => ({ path: "/san-pham/" + r.slug, lastmod: byId.get(r.id).updatedAt }));
    send(res, 200, XML, data.ok ? CACHE_LONG : CACHE_SHORT, renderSitemap(siteOrigin(req), entries));
  };
}

module.exports = createSitemapHandler();
module.exports.createSitemapHandler = createSitemapHandler;
