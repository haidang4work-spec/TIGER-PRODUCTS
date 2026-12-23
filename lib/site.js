// Gốc tuyệt đối của trang (dùng cho canonical, og:url, sitemap). SITE_URL trên Vercel được ưu tiên.
function siteOrigin(req) {
  const fixed = String(process.env.SITE_URL || "").trim().replace(/\/+$/, "");
  if (fixed) return fixed;
  const h = req.headers || {};
  const host = String(h["x-forwarded-host"] || h.host || "localhost").split(",")[0].trim();
  return "https://" + host;
}
const send = (res, status, type, cache, body) => {
  res.statusCode = status;
  res.setHeader("Content-Type", type);
  res.setHeader("Cache-Control", cache);
  res.end(body);
};
const CACHE_LONG = "public, s-maxage=300, stale-while-revalidate=86400";
const CACHE_SHORT = "public, s-maxage=60";
module.exports = { siteOrigin, send, CACHE_LONG, CACHE_SHORT };
