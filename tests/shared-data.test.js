const test = require("node:test"), assert = require("node:assert");
const { RAW_PRODUCTS, LOCAL_IMAGE_KEYS, PRICE_LIST_LABEL } = require("../products-data.js");
const { references, swatches } = require("../specs.js");

test("dữ liệu gốc dùng chung", () => {
  assert.strictEqual(RAW_PRODUCTS.length, 115);
  assert.deepStrictEqual(RAW_PRODUCTS[13], [14, "Nồi cơm cao tần", "Nồi cơm điện Tiger JPF-A55W K", "JPF-A55W", "K", "9,909,091", "10,701,818"]);
  assert.ok(LOCAL_IMAGE_KEYS instanceof Set && LOCAL_IMAGE_KEYS.has("JPFA55W_K"));
  assert.strictEqual(PRICE_LIST_LABEL, "Bảng giá T5/2026");
});

test("specs.js nạp được trong Node", () => {
  assert.strictEqual(references["JPF-A55W"].spec["Dung tích"], "0,54 L");
  assert.deepStrictEqual(swatches.K, ["Đen", "292e36"]);
});
