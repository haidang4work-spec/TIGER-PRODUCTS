const test = require("node:test"), assert = require("node:assert");
const { slugify, buildRoutes, productPath } = require("../lib/slug.js");
const { RAW_PRODUCTS } = require("../products-data.js");
const rows = RAW_PRODUCTS.map(r => ({ id: r[0], code: r[3], color: r[4] }));

test("slugify", () => {
  assert.strictEqual(slugify("JNP-1000", "FK"), "jnp-1000-fk");
  assert.strictEqual(slugify("COK-B40W", ""), "cok-b40w");
  assert.strictEqual(slugify(" MCZ-G040 ", "AN"), "mcz-g040-an");
});

test("route cho 115 sản phẩm, JNV tách 2 dung tích", () => {
  const routes = buildRoutes(rows);
  assert.strictEqual(routes.length, 117);
  assert.deepStrictEqual(routes.find(r => r.slug === "jnv-a10v-k"), { slug: "jnv-a10v-k", id: 8, size: 10 });
  assert.deepStrictEqual(routes.find(r => r.slug === "jnv-a18v-w"), { slug: "jnv-a18v-w", id: 9, size: 18 });
  assert.strictEqual(new Set(routes.map(r => r.slug)).size, 117);
  assert.strictEqual(productPath(routes, 14), "/san-pham/jpf-a55w-k");
  assert.strictEqual(productPath(routes, 8, 18), "/san-pham/jnv-a18v-k");
  assert.strictEqual(productPath(routes, 8), "/san-pham/jnv-a10v-k");
  assert.strictEqual(productPath(routes, 9999), "");
});

test("trùng slug và mã rỗng", () => {
  const routes = buildRoutes([{ id: 201, code: "X-1", color: "K" }, { id: 200, code: "X-1", color: "K" }, { id: 202, code: " - ", color: "" }]);
  assert.deepStrictEqual(routes.map(r => r.slug), ["x-1-k", "x-1-k-201"]);
});
