const test = require("node:test"), assert = require("node:assert");
const fs = require("node:fs"), path = require("node:path");
const { createProductHandler } = require("../api/product.js");
const { createSitemapHandler } = require("../api/sitemap.js");
const { RAW_PRODUCTS } = require("../products-data.js");

const data = ({ drop = [], ok = true } = {}) => async () => ({
  ok,
  catalog: { models: {}, variants: {}, cats: [], date: "" },
  galleries: { 14: ["https://img/1.webp"] },
  products: RAW_PRODUCTS.filter(r => !drop.includes(r[0])).map(r => ({ id: r[0], cat: r[1], name: r[2], code: r[3], color: r[4], noVat: r[5], vat: r[6], highlights: "", manualUrl: "", videoUrl: "", updatedAt: r[0] === 14 ? "2026-12-01T08:00:00Z" : "" }))
});
const req = (slug, headers = { host: "tigerproduct.vercel.app" }) => ({ query: slug === undefined ? {} : { slug }, headers });
function fakeRes() {
  return { statusCode: 200, headers: {}, body: "", setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b = "") { this.body = b; } };
}
async function call(handler, r) { const res = fakeRes(); await handler(r, res); return res; }

test("trang sản phẩm 200 có cache dài", async () => {
  const res = await call(createProductHandler({ load: data() }), req("jpf-a55w-k"));
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.headers["content-type"], "text/html; charset=utf-8");
  assert.strictEqual(res.headers["cache-control"], "public, s-maxage=300, stale-while-revalidate=86400");
  assert.ok(res.body.includes("<h1>Nồi cơm điện Tiger JPF-A55W K</h1>"));
  assert.ok(res.body.includes('<link rel="canonical" href="https://tigerproduct.vercel.app/san-pham/jpf-a55w-k">'));
  const related = res.body.split("Sản phẩm cùng danh mục")[1] || "";
  assert.ok(related.includes('href="/san-pham/'));
  assert.ok(!related.includes('href="/san-pham/jpf-a55w-k"'));
  assert.ok((related.match(/<a /g) || []).length <= 6);
});

test("SITE_URL được ưu tiên", async () => {
  process.env.SITE_URL = "https://tiger.vn/";
  try {
    const res = await call(createProductHandler({ load: data() }), req("jpf-a55w-k"));
    assert.ok(res.body.includes('href="https://tiger.vn/san-pham/jpf-a55w-k"'));
  } finally { delete process.env.SITE_URL; }
});

test("x-forwarded-host được dùng khi có", async () => {
  const res = await call(createProductHandler({ load: data() }), req("jpf-a55w-k", { host: "internal", "x-forwarded-host": "abc.vercel.app" }));
  assert.ok(res.body.includes('href="https://abc.vercel.app/san-pham/jpf-a55w-k"'));
});

test("JNV theo dung tích", async () => {
  const res = await call(createProductHandler({ load: data() }), req("jnv-a18v-k"));
  assert.strictEqual(res.statusCode, 200);
  assert.ok(res.body.includes('href="/#sp-8-18"'));
});

test("link viết hoa hoặc có / cuối chuyển 301", async () => {
  const res = await call(createProductHandler({ load: data() }), req("JPF-A55W-K/"));
  assert.strictEqual(res.statusCode, 301);
  assert.strictEqual(res.headers.location, "/san-pham/jpf-a55w-k");
});

test("slug sai trả 404", async () => {
  const res = await call(createProductHandler({ load: data() }), req("khong-co"));
  assert.strictEqual(res.statusCode, 404);
  assert.strictEqual(res.headers["cache-control"], "public, s-maxage=60");
  assert.ok(res.body.includes("Không tìm thấy sản phẩm"));
  assert.strictEqual((await call(createProductHandler({ load: data() }), req(undefined))).statusCode, 404);
});

test("sản phẩm đã xóa trả 404", async () => {
  const res = await call(createProductHandler({ load: data({ drop: [3] }) }), req("jnp-1800-fk"));
  assert.strictEqual(res.statusCode, 404);
});

test("Supabase lỗi vẫn trả trang, cache ngắn", async () => {
  const res = await call(createProductHandler({ load: data({ ok: false }) }), req("jpf-a55w-k"));
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.headers["cache-control"], "public, s-maxage=60");
});

test("load ném lỗi trả 503 chứ không sập", async () => {
  const res = await call(createProductHandler({ load: async () => { throw new Error("x"); } }), req("jpf-a55w-k"));
  assert.strictEqual(res.statusCode, 503);
});

test("sitemap đủ trang, bỏ SP đã xóa", async () => {
  const res = await call(createSitemapHandler({ load: data({ drop: [3] }) }), req(undefined));
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.headers["content-type"], "application/xml; charset=utf-8");
  assert.strictEqual((res.body.match(/<loc>/g) || []).length, 117);
  assert.ok(!res.body.includes("jnp-1800-fk"));
  assert.ok(res.body.includes("<loc>https://tigerproduct.vercel.app/san-pham/jpf-a55w-k</loc><lastmod>2026-12-01</lastmod>"));
  const full = await call(createSitemapHandler({ load: data() }), req(undefined));
  assert.strictEqual((full.body.match(/<loc>/g) || []).length, 118);
});

test("vercel.json và robots.txt", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "../vercel.json"), "utf8"));
  assert.deepStrictEqual(cfg.rewrites, [
    { source: "/san-pham/:slug", destination: "/api/product?slug=:slug" },
    { source: "/san-pham/:slug/", destination: "/api/product?slug=:slug/" },
    { source: "/sitemap.xml", destination: "/api/sitemap" }
  ]);
  const robots = fs.readFileSync(path.join(__dirname, "../robots.txt"), "utf8");
  assert.ok(robots.includes("User-agent: *") && robots.includes("Disallow: /api/"));
  assert.ok(robots.includes("Sitemap: https://tigerproduct.vercel.app/sitemap.xml"));
});
