// Link thật cho từng sản phẩm: /san-pham/<mã>-<màu>. Dùng chung cho trình duyệt (window.TigerSlug) và máy chủ.
(function (root) {
  const COMBINED = "JNV-A10V/18V";            // một dòng dữ liệu cho 2 dung tích
  const familyCode = n => "JNV-A" + n + "V";

  function slugify(code, color) {
    return [code, color].map(x => String(x || "").trim()).filter(Boolean).join("-")
      .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function buildRoutes(products) {
    const used = new Set(), routes = [];
    [...products].sort((a, b) => a.id - b.id).forEach(p => {
      if (!String(p.code || "").replace(/[^a-z0-9]/gi, "")) return;
      const editions = p.code === COMBINED ? [10, 18].map(n => [familyCode(n), n]) : [[p.code, 0]];
      editions.forEach(([code, size]) => {
        let slug = slugify(code, p.color);
        if (used.has(slug)) slug += "-" + p.id;
        used.add(slug);
        routes.push({ slug, id: p.id, size });
      });
    });
    return routes;
  }

  function productPath(routes, id, size) {
    const own = routes.filter(r => r.id === id);
    if (!own.length) return "";
    const hit = own.find(r => r.size === size) || own.find(r => r.size === 10) || own[0];
    return "/san-pham/" + hit.slug;
  }

  const api = { slugify, buildRoutes, productPath };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TigerSlug = api;
})(typeof window !== "undefined" ? window : globalThis);
