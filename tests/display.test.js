const test = require("node:test"), assert = require("node:assert");
const { view, priceLabel } = require("../lib/display.js");
const { RAW_PRODUCTS } = require("../products-data.js");

const base = () => RAW_PRODUCTS.map(r => ({ id: r[0], cat: r[1], name: r[2], code: r[3], color: r[4], noVat: r[5], vat: r[6], highlights: "", manualUrl: "", videoUrl: "", updatedAt: "" }));
const ctx = (products, catalog = { models: {}, variants: {}, cats: [], date: "" }, galleries = {}) =>
  ({ catalog, byId: new Map(products.map(p => [p.id, p])), galleries });
const get = (ps, id) => ps.find(p => p.id === id);

test("JPF-A55W K: thông số, công nghệ, màu", () => {
  const ps = base();
  const v = view(get(ps, 14), { ...ctx(ps, undefined, { 14: ["images/products/JPFA55W_K.jpg"] }) });
  assert.strictEqual(v.code, "JPF-A55W");
  assert.strictEqual(v.specs["Dung tích"], "0,54 L");
  assert.strictEqual(v.specs["Công nghệ"], "IH");
  assert.strictEqual(v.colorLabel, "Đen");
  assert.strictEqual(v.noVat, "9,909,091");
  assert.strictEqual(v.vat, "10,701,818");
  assert.strictEqual(v.catName, "Nồi cơm cao tần");
  assert.deepStrictEqual(v.images, ["images/products/JPFA55W_K.jpg"]);
});

test("JNV gộp tách theo dung tích", () => {
  const ps = base();
  get(ps, 8).highlights = "JNV-A10V: a\nx\nJNV-A18V: b\ny";
  const v10 = view(get(ps, 8), { ...ctx(ps), size: 10 });
  assert.strictEqual(v10.code, "JNV-A10V");
  assert.strictEqual(v10.size, 10);
  assert.ok(v10.name.includes("JNV-A10V") && !v10.name.includes("/18V"));
  assert.strictEqual(v10.specs["Dung tích"], "1 L");
  assert.strictEqual(v10.specs["JNV-A18V"], undefined);
  assert.deepStrictEqual(v10.highlights, ["JNV-A10V: a", "x"]);
  const v18 = view(get(ps, 8), { ...ctx(ps), size: 18 });
  assert.strictEqual(v18.specs["Dung tích"], "1,8 L");
  assert.deepStrictEqual(v18.highlights, ["JNV-A18V: b", "y"]);
});

test("nội dung dùng chung và ngoại lệ na", () => {
  const ps = base();
  get(ps, 14).highlights = "- Nấu ngon\n- Giữ ấm";
  const catalog = { models: { m_JPFA55W: { source: 14, share: ["highlights"] } }, variants: {}, cats: [], date: "" };
  assert.deepStrictEqual(view(get(ps, 15), ctx(ps, catalog)).highlights, ["Nấu ngon", "Giữ ấm"]);
  catalog.variants[15] = { na: ["highlights"] };
  assert.deepStrictEqual(view(get(ps, 15), ctx(ps, catalog)).highlights, []);
});

test("nhãn màu và thông số từ danh mục mở rộng", () => {
  const ps = base();
  const catalog = { models: { m_JPFA55W: { spec: { "Màu lòng nồi": "Đen", "Dung tích": "0,54 lít" } } }, variants: { 14: { label: "Đen nhám" } }, cats: [{ key: "Nồi cơm cao tần", name: "Nồi cơm IH" }], date: "" };
  const v = view(get(ps, 14), ctx(ps, catalog));
  assert.strictEqual(v.colorLabel, "Đen nhám");
  assert.strictEqual(v.specs["Màu lòng nồi"], "Đen");
  assert.strictEqual(v.specs["Dung tích"], "0,54 lít");
  assert.strictEqual(v.catName, "Nồi cơm IH");
});

test("link HDSD lấy từ chữ dán vào", () => {
  const ps = base();
  get(ps, 14).manualUrl = "Xem tại drive.google.com/file/d/abc/view";
  get(ps, 14).videoUrl = "javascript:alert(1)";
  const v = view(get(ps, 14), ctx(ps));
  assert.strictEqual(v.manualUrl, "https://drive.google.com/file/d/abc/view");
  assert.strictEqual(v.videoUrl, "");
});

test("ghi chú cũ của JNP chuyển thành điểm nổi bật", () => {
  const ps = base();
  get(ps, 1).manualUrl = "- Nấu cơm - Nấu cháo - Hấp - Giữ ấm tự động";
  const v = view(get(ps, 1), ctx(ps));
  assert.strictEqual(v.manualUrl, "");
  assert.ok(v.highlights.includes("Nấu cơm"));
});

test("nhãn kỳ giá", () => {
  assert.strictEqual(priceLabel({ date: "2026-05-01" }), "Áp dụng từ 01/05/2026");
  assert.strictEqual(priceLabel({ date: "" }), "Bảng giá T5/2026");
});
