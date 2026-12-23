const test = require("node:test"), assert = require("node:assert");
const { renderProductPage, renderNotFound, renderSitemap } = require("../lib/render.js");

const sample = (over = {}) => ({
  id: 14, size: 0, code: "JPF-A55W", name: "Nồi cơm điện Tiger JPF-A55W K", cat: "Nồi cơm cao tần", catName: "Nồi cơm cao tần",
  color: "K", colorLabel: "Đen", noVat: "9,909,091", vat: "10,701,818",
  highlights: ["Nấu ngon", "Lòng nồi dày"], specs: { "Dung tích": "0,54 L", "Công nghệ": "IH" },
  manualUrl: "https://drive.google.com/x", videoUrl: "", images: ["images/products/JPFA55W_K.jpg"], ...over
});
const opts = (over = {}) => ({ origin: "https://x.vn", path: "/san-pham/jpf-a55w-k", priceLabel: "Bảng giá T5/2026",
  related: [{ path: "/san-pham/jpf-a55w-w", name: "Nồi cơm điện Tiger JPF-A55W W", image: "https://a/1.webp", vat: "10,701,818" }], ...over });
const ld = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));

test("thẻ đầu trang và hai giá", () => {
  const html = renderProductPage(sample(), opts());
  assert.ok(html.startsWith("<!DOCTYPE html>"));
  assert.ok(html.includes("<title>Nồi cơm điện Tiger JPF-A55W K | Tiger Việt Nam</title>"));
  assert.ok(html.includes('<link rel="canonical" href="https://x.vn/san-pham/jpf-a55w-k">'));
  assert.ok(html.includes('<meta property="og:image" content="https://x.vn/images/products/JPFA55W_K.jpg">'));
  assert.ok(html.includes('<meta property="og:type" content="product">'));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'));
  assert.ok(html.includes("Giá -VAT") && html.includes("9,909,091"));
  assert.ok(html.includes("Giá +VAT 8%") && html.includes("10,701,818"));
  assert.ok(html.includes("Bảng giá T5/2026"));
  assert.ok(html.includes('href="/#sp-14"'));
  assert.ok(html.includes('href="/san-pham/jpf-a55w-w"'));
  assert.ok(html.includes("<dt>Dung tích</dt><dd>0,54 L</dd>"));
  const desc = html.match(/<meta name="description" content="([^"]*)">/)[1];
  assert.ok(desc.length <= 160 && desc.includes("JPF-A55W"));
});

test("JSON-LD sản phẩm và breadcrumb", () => {
  const [prod, crumbs] = ld(renderProductPage(sample(), opts()));
  assert.strictEqual(prod["@type"], "Product");
  assert.strictEqual(prod.sku, "JPF-A55W K");
  assert.deepStrictEqual(prod.brand, { "@type": "Brand", name: "Tiger" });
  assert.deepStrictEqual(prod.image, ["https://x.vn/images/products/JPFA55W_K.jpg"]);
  assert.strictEqual(prod.offers.price, "10701818");
  assert.strictEqual(prod.offers.priceCurrency, "VND");
  assert.strictEqual(crumbs["@type"], "BreadcrumbList");
  assert.strictEqual(crumbs.itemListElement.length, 3);
});

test("chưa có giá và chưa có ảnh", () => {
  const html = renderProductPage(sample({ vat: "", noVat: "", images: [] }), opts());
  assert.strictEqual(ld(html)[0].offers, undefined);
  assert.ok(html.includes("Liên hệ"));
  assert.ok(html.includes('<meta property="og:image" content="https://x.vn/og-image.png">'));
});

test("JNV theo dung tích trỏ đúng popup", () => {
  assert.ok(renderProductPage(sample({ id: 8, size: 18 }), opts()).includes('href="/#sp-8-18"'));
});

test("chữ lạ được escape, JSON-LD vẫn đọc được", () => {
  const html = renderProductPage(sample({ name: 'Nồi <b>"A"</b>', highlights: ["</script><script>alert(1)</script>"] }), opts());
  assert.ok(!html.includes('<b>"A"</b>') && !html.includes("<script>alert"));
  assert.ok(html.includes("<h1>Nồi &lt;b&gt;&quot;A&quot;&lt;/b&gt;</h1>"));
  assert.strictEqual(ld(html)[0].name, 'Nồi <b>"A"</b>');
});

test("link tài liệu lạ không được hiện", () => {
  const html = renderProductPage(sample({ manualUrl: "javascript:alert(1)" }), opts());
  assert.ok(!html.includes("javascript:"));
});

test("sitemap", () => {
  const xml = renderSitemap("https://x.vn", [{ path: "/san-pham/a", lastmod: "2026-12-01T10:00:00Z" }, { path: "/san-pham/b&c" }]);
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.strictEqual((xml.match(/<loc>/g) || []).length, 3);
  assert.ok(xml.includes("<loc>https://x.vn/</loc>"));
  assert.ok(xml.includes("<lastmod>2026-12-01</lastmod>"));
  assert.ok(xml.includes("b&amp;c"));
});

test("trang không tìm thấy", () => {
  const html = renderNotFound("https://x.vn");
  assert.ok(html.includes('<meta name="robots" content="noindex">'));
  assert.ok(html.includes("Không tìm thấy sản phẩm"));
});

test("logo đầu trang không bị đặt trên nền trắng", () => {
  const html = renderProductPage(sample(), opts());
  assert.ok(!/header img\{[^}]*background:#fff/.test(html));
});
