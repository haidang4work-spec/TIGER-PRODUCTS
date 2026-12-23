const test = require("node:test"), assert = require("node:assert");
const { loadData, resetCache } = require("../lib/data.js");
const { fakeFetch } = require("./helpers.js");
const opts = f => ({ fetchImpl: f, url: "https://db.test", key: "k" });

test.beforeEach(() => resetCache());

test("ghép giá Supabase và ẩn SP đã xóa", async () => {
  const f = fakeFetch({
    "/rest/v1/products": [{ id: 14, vat: "11,000,000", no_vat: "10,185,185", updated_at: "2026-12-01T00:00:00Z" }, { id: 3, is_deleted: true }],
    "/rest/v1/product_images": []
  });
  const d = await loadData(opts(f));
  const p = d.products.find(x => x.id === 14);
  assert.strictEqual(p.vat, "11,000,000");
  assert.strictEqual(p.noVat, "10,185,185");
  assert.strictEqual(p.name, "Nồi cơm điện Tiger JPF-A55W K");
  assert.strictEqual(p.updatedAt, "2026-12-01T00:00:00Z");
  assert.ok(!d.products.some(x => x.id === 3));
  assert.strictEqual(d.products.length, 114);
  assert.strictEqual(d.ok, true);
  const h = f.calls.find(c => c.url.includes("/rest/v1/products")).opts.headers;
  assert.strictEqual(h.apikey, "k");
  assert.strictEqual(h.Authorization, "Bearer k");
});

test("ảnh Supabase và ảnh mặc định", async () => {
  const f = fakeFetch({
    "/rest/v1/products": [],
    "/rest/v1/product_images": [{ product_id: 14, images: ["https://a/1.webp", null, "https://a/2.webp", null] }]
  });
  const d = await loadData(opts(f));
  assert.deepStrictEqual(d.galleries[14], ["https://a/1.webp", "https://a/2.webp"]);
  assert.deepStrictEqual(d.galleries[1], ["images/products/JNP1000_FK.jpg"]);
  assert.deepStrictEqual(d.galleries[29], ["images/products/COKB40W.jpg"]);
});

test("bảng products lỗi vẫn trả danh sách gốc", async () => {
  const f = fakeFetch({ "/rest/v1/products": { status: 500, body: { message: "boom" } }, "/rest/v1/product_images": [] });
  const d = await loadData(opts(f));
  assert.strictEqual(d.ok, false);
  assert.strictEqual(d.products.length, 115);
  assert.strictEqual(d.products.find(x => x.id === 14).vat, "10,701,818");
});

test("mạng lỗi hoàn toàn vẫn trả danh sách gốc", async () => {
  const f = fakeFetch({ "db.test": new Error("Failed to fetch") });
  const d = await loadData(opts(f));
  assert.strictEqual(d.ok, false);
  assert.strictEqual(d.products.length, 115);
  assert.deepStrictEqual(d.galleries[1], ["images/products/JNP1000_FK.jpg"]);
});

test("nạp danh mục mở rộng", async () => {
  const cat = { models: { m_JPFA55W: { spec: { "Màu lòng nồi": "Đen" } } }, variants: {}, cats: [], date: "2026-05-01" };
  const f = fakeFetch({
    "/storage/v1/object/list/product-manuals": [{ name: "0000000003.json" }],
    "/storage/v1/object/public/product-manuals/tiger-library/catalog/0000000003.json": cat,
    "/rest/v1/": []
  });
  const d = await loadData(opts(f));
  assert.strictEqual(d.catalog.date, "2026-05-01");
  assert.strictEqual(d.catalog.models.m_JPFA55W.spec["Màu lòng nồi"], "Đen");
  const list = f.calls.find(c => c.url.includes("/object/list/"));
  assert.strictEqual(list.opts.method, "POST");
  assert.strictEqual(JSON.parse(list.opts.body).prefix, "tiger-library/catalog");
});

test("danh mục hỏng bị bỏ qua, không làm ok=false", async () => {
  const f = fakeFetch({
    "/storage/v1/object/list/product-manuals": [{ name: "0000000004.json" }],
    "/storage/v1/object/public/": { variants: {}, cats: [] },
    "/rest/v1/": []
  });
  const d = await loadData(opts(f));
  assert.deepStrictEqual(d.catalog, { models: {}, variants: {}, cats: [], date: "" });
  assert.strictEqual(d.ok, true);
});

test("danh mục lỗi mạng làm ok=false để không lưu đệm lâu", async () => {
  const f = fakeFetch({ "/storage/v1/object/list/product-manuals": { status: 500, body: {} }, "/rest/v1/": [] });
  const d = await loadData(opts(f));
  assert.strictEqual(d.ok, false);
  assert.deepStrictEqual(d.catalog, { models: {}, variants: {}, cats: [], date: "" });
  resetCache();
  const g = fakeFetch({ "/storage/v1/object/list/product-manuals": [{ name: "0000000004.json" }], "/storage/v1/object/public/": { status: 503, body: {} }, "/rest/v1/": [] });
  assert.strictEqual((await loadData(opts(g))).ok, false);
});

test("chưa có file danh mục vẫn ok", async () => {
  const f = fakeFetch({ "/storage/v1/object/list/product-manuals": [], "/rest/v1/": [] });
  assert.strictEqual((await loadData(opts(f))).ok, true);
});

test("Supabase treo thì hết giờ và dùng danh sách gốc", { timeout: 3000 }, async () => {
  const hang = (url, o) => new Promise((_, reject) => o.signal && o.signal.addEventListener("abort", () => reject(o.signal.reason)));
  const keepAlive = setInterval(() => {}, 1000); // bộ đếm của AbortSignal.timeout không giữ tiến trình sống
  const t0 = Date.now();
  const d = await loadData({ fetchImpl: hang, url: "https://db.test", key: "k", timeoutMs: 50 }).finally(() => clearInterval(keepAlive));
  assert.ok(Date.now() - t0 < 2000);
  assert.strictEqual(d.ok, false);
  assert.strictEqual(d.products.length, 115);
});
