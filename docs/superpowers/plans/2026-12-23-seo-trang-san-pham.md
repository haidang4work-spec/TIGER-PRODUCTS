# Trang sản phẩm tìm được trên Google — Kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mỗi sản phẩm có link thật `/san-pham/<slug>` trả HTML đầy đủ (meta, Open Graph, JSON-LD, 2 giá), kèm `sitemap.xml` và `robots.txt`; trang thư viện dùng link mới.

**Architecture:** Hai hàm Vercel Node (`api/product.js`, `api/sitemap.js`) đọc Supabase qua REST bằng khóa công khai, ghép dữ liệu bằng các module trong `lib/`, trả HTML/XML có cache tại Vercel. Dữ liệu gốc (`RAW_PRODUCTS`, `LOCAL_IMAGE_KEYS`, `PRICE_LIST_LABEL`) và `specs.js` được dùng chung giữa trình duyệt và hàm. Không framework, không thư viện npm.

**Tech Stack:** HTML/JS thuần, Vercel Node Functions (CommonJS), Supabase REST, `node:test` (Node 22) để test, Playwright (có sẵn) để so khớp với trang thư viện.

**Spec:** `docs/superpowers/specs/2026-12-23-seo-trang-san-pham-design.md`

## Global Constraints

- Không thêm thư viện npm, không thêm `package.json`, không bước build. Test chạy bằng `node --test tests/`.
- Khóa Supabase dùng lại đúng `SUPABASE_URL` / `SUPABASE_ANON_KEY` trong `index.html` (khóa công khai, chỉ đọc).
- Đường dẫn: `/san-pham/<slug>`; slug = `mã-màu` viết thường, ký tự không phải `a-z0-9` thành `-`, bỏ `-` ở đầu/cuối.
- Mã gộp `JNV-A10V/18V` → 2 trang mỗi màu theo mã thật `JNV-A10V`, `JNV-A18V`.
- Trùng slug: sản phẩm STT lớn hơn dùng `<slug>-<id>`.
- Tiêu đề trang: `<Tên SP> | Tiger Việt Nam`. Hiện **cả hai giá**: "Giá -VAT" và "Giá +VAT 8%". JSON-LD `offers` dùng giá +VAT, `priceCurrency: "VND"`; không có giá thì bỏ `offers`.
- Cache: dữ liệu đủ → `public, s-maxage=300, stale-while-revalidate=86400`; Supabase lỗi hoặc 404 → `public, s-maxage=60`.
- Gốc tuyệt đối: `process.env.SITE_URL` (bỏ `/` cuối) nếu có, ngược lại `https://` + `x-forwarded-host` hoặc `host`.
- Link cũ `/#sp-<id>` và `/#sp-<id>-10|18` phải tiếp tục mở popup.
- Mọi chữ trên trang bằng tiếng Việt.

## Review Focus

1. Tên/điểm nổi bật chứa `<`, `"`, `</script>` → được escape trong HTML và JSON-LD, trang không vỡ (test trong Task 5).
2. Admin thêm sản phẩm có mã rỗng → không sinh route, sitemap và trang khác không lỗi (test trong Task 2).
3. Ảnh mặc định là đường dẫn tương đối `images/products/...` → `og:image` và JSON-LD phải là URL tuyệt đối (test trong Task 5).
4. Supabase lỗi một phần (ảnh được, bảng `products` lỗi) → vẫn trả 200 bằng danh sách gốc, cache 60 giây (test trong Task 3 và Task 6).
5. Mở link viết hoa hoặc có `/` cuối (`/san-pham/JPF-A55W-K/`) → chuyển 301 về slug chuẩn viết thường (test trong Task 6).

---

### Task 1: Tách dữ liệu dùng chung khỏi `index.html`

**Files:**
- Create: `products-data.js`
- Modify: `index.html` (bỏ khai báo `RAW_PRODUCTS`, `LOCAL_IMAGE_KEYS`, `PRICE_LIST_LABEL` trong script nội tuyến; thêm `<script src="products-data.js"></script>` trước script nội tuyến)
- Modify: `specs.js` (thêm export cho Node ở cuối file)
- Modify: `CLAUDE.md` (mục Cấu trúc: `RAW_PRODUCTS` và `LOCAL_IMAGE_KEYS` giờ nằm trong `products-data.js`)
- Test: `tests/shared-data.test.js`

**Interfaces:**
- Produces: `products-data.js` chạy được cả hai nơi. Trình duyệt: gán `window.RAW_PRODUCTS` (mảng 115 dòng `[id, cat, name, code, color, noVat, vat]`), `window.LOCAL_IMAGE_KEYS` (`Set<string>`), `window.PRICE_LIST_LABEL` (`"Bảng giá T5/2026"`). Node: `module.exports = { RAW_PRODUCTS, LOCAL_IMAGE_KEYS, PRICE_LIST_LABEL }`.
- Produces: `specs.js` trong Node: `module.exports = { references, swatches, tigerSite }` (chỉ khi `typeof module !== "undefined"`); trình duyệt giữ nguyên các biến toàn cục.

- [ ] **Step 1: Viết test hỏng**

```js
// tests/shared-data.test.js
const test = require("node:test"), assert = require("node:assert");
const { RAW_PRODUCTS, LOCAL_IMAGE_KEYS, PRICE_LIST_LABEL } = require("../products-data.js");
const { references, swatches } = require("../specs.js");
test("dữ liệu gốc dùng chung", () => {
  assert.strictEqual(RAW_PRODUCTS.length, 115);
  assert.deepStrictEqual(RAW_PRODUCTS[13], [14,"Nồi cơm cao tần","Nồi cơm điện Tiger JPF-A55W K","JPF-A55W","K","9,909,091","10,701,818"]);
  assert.ok(LOCAL_IMAGE_KEYS instanceof Set && LOCAL_IMAGE_KEYS.has("JPFA55W_K"));
  assert.strictEqual(PRICE_LIST_LABEL, "Bảng giá T5/2026");
});
test("specs.js nạp được trong Node", () => {
  assert.strictEqual(references["JPF-A55W"].spec["Dung tích"], "0,54 L");
  assert.deepStrictEqual(swatches.K, ["Đen", "292e36"]);
});
```

- [ ] **Step 2: Chạy, thấy hỏng** — `node --test tests/shared-data.test.js` → FAIL "Cannot find module '../products-data.js'".
- [ ] **Step 3: Tạo `products-data.js`** (chuyển nguyên văn 3 khai báo từ `index.html`, bọc theo dạng UMD), sửa `index.html`, thêm export vào `specs.js`, cập nhật `CLAUDE.md`.
- [ ] **Step 4: Chạy test** — `node --test tests/shared-data.test.js` → PASS.
- [ ] **Step 5: Kiểm tra trang không đổi** — phục vụ bằng `python3 -m http.server 8765`, mở bằng Playwright (Supabase chặn/giả lập): không lỗi JS, dòng thống kê "115" sản phẩm, có ảnh mặc định, nhãn giá hiện "Bảng giá T5/2026".
- [ ] **Step 6: Commit** — `git add products-data.js index.html specs.js CLAUDE.md tests/shared-data.test.js && git commit -m "Tách dữ liệu sản phẩm gốc ra file dùng chung"`

### Task 2: Slug và danh sách route

**Files:**
- Create: `lib/slug.js` (UMD: Node `module.exports`, trình duyệt `window.TigerSlug`)
- Test: `tests/slug.test.js`

**Interfaces:**
- Produces: `slugify(code: string, color: string): string`
- Produces: `buildRoutes(products: Array<{id:number, code:string, color:string}>): Array<{slug:string, id:number, size:0|10|18}>` — sắp theo `id` tăng dần; mã rỗng (sau `alnum`) bị bỏ qua; `JNV-A10V/18V` sinh 2 route `size` 10 và 18 với mã `JNV-A10V`/`JNV-A18V`; trùng slug thì cái sau thêm `-<id>`.
- Produces: `productPath(routes, id: number, size?: number): string` — trả `"/san-pham/<slug>"`, không thấy thì `""`. Với sản phẩm JNV mà `size` không phải 10/18 thì dùng route size 10.

- [ ] **Step 1: Viết test hỏng**

```js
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
});
test("trùng slug và mã rỗng", () => {
  const routes = buildRoutes([{ id: 201, code: "X-1", color: "K" }, { id: 200, code: "X-1", color: "K" }, { id: 202, code: " - ", color: "" }]);
  assert.deepStrictEqual(routes.map(r => r.slug), ["x-1-k", "x-1-k-201"]);
});
```

- [ ] **Step 2: Chạy, thấy hỏng** — `node --test tests/slug.test.js` → FAIL module not found.
- [ ] **Step 3: Viết `lib/slug.js`** theo Interfaces.
- [ ] **Step 4: Chạy test** → PASS.
- [ ] **Step 5: Commit** — `git add lib/slug.js tests/slug.test.js && git commit -m "Thêm slug và danh sách route sản phẩm"`

### Task 3: Nạp dữ liệu phía máy chủ

**Files:**
- Create: `lib/data.js`
- Test: `tests/data.test.js`

**Interfaces:**
- Consumes: `products-data.js` (Task 1).
- Produces: `loadData({ fetchImpl = fetch, url = SUPABASE_URL, key = SUPABASE_ANON_KEY } = {}): Promise<{ products: Product[], galleries: Record<number, string[]>, catalog: {models, variants, cats, date}, ok: boolean }>`
  - `Product` = `{ id, cat, name, code, color, noVat, vat, highlights, manualUrl, videoUrl, updatedAt }` (chuỗi; `updatedAt` = `updated_at` hoặc `""`).
  - Ghép như `loadAllData` trong `index.html`: dòng gốc làm nền; dòng Supabase ghi đè (`cat/name/code` dùng `||`, các trường còn lại dùng `??`); `is_deleted` → loại khỏi `products`. Sắp theo `id`.
  - `galleries[id]`: mảng ảnh khác rỗng (lọc `null`) từ `product_images`; sản phẩm không có dòng ảnh và có trong `LOCAL_IMAGE_KEYS` → `["images/products/<KEY>.jpg"]` (đường dẫn tương đối, KEY = `ALNUM(code)_ALNUM(color)` hoặc `ALNUM(code)` khi không màu).
  - Gọi REST với header `apikey` và `Authorization: Bearer <key>`: `GET {url}/rest/v1/products?select=*`, `GET {url}/rest/v1/product_images?select=product_id,images`.
  - Danh mục mở rộng: `POST {url}/storage/v1/object/list/product-manuals` body `{"prefix":"tiger-library/catalog","limit":1,"offset":0,"sortBy":{"column":"name","order":"desc"}}`; tên file phải khớp `^\d{10}\.json$`; tải `GET {url}/storage/v1/object/public/product-manuals/tiger-library/catalog/<tên>`; thiếu `models`/`variants`/mảng `cats` → dùng `{models:{},variants:{},cats:[],date:""}`. Lỗi danh mục **không** làm `ok=false`.
  - `ok=false` khi `products` hoặc `product_images` lỗi (HTTP không 2xx hoặc fetch ném lỗi); khi đó phần lỗi dùng danh sách gốc / ảnh mặc định.
  - Cache trong bộ nhớ của module 60 giây khi `ok` (xuất thêm `resetCache()` để test).

- [ ] **Step 1: Viết test hỏng** với `fakeFetch(routes)` trả `Response` giả theo URL:
  - `test("ghép giá Supabase và ẩn SP đã xóa")`: dòng `{id:14, vat:"11,000,000", no_vat:"10,185,185"}` và `{id:3, is_deleted:true}` → `products.find(p=>p.id===14).vat === "11,000,000"`, tên vẫn là tên gốc, không còn `id 3`, `products.length === 114`, `ok === true`.
  - `test("ảnh Supabase và ảnh mặc định")`: `product_images` có `{product_id:14, images:["https://a/1.webp", null, "https://a/2.webp", null]}` → `galleries[14]` là `["https://a/1.webp","https://a/2.webp"]`; `galleries[1]` là `["images/products/JNP1000_FK.jpg"]`.
  - `test("bảng products lỗi vẫn trả danh sách gốc")`: `/rest/v1/products` trả 500 → `ok === false`, `products.length === 115`, giá id 14 là `"10,701,818"`.
  - `test("nạp danh mục mở rộng")`: list trả `[{name:"0000000003.json"}]`, file trả `{models:{m_JPFA55W:{spec:{"Màu lòng nồi":"Đen"}}},variants:{},cats:[],date:"2026-05-01"}` → `catalog.date === "2026-05-01"`; file thiếu `models` → `catalog.models` là `{}` và `ok` vẫn `true`.
- [ ] **Step 2: Chạy, thấy hỏng** — `node --test tests/data.test.js`.
- [ ] **Step 3: Viết `lib/data.js`.** Hằng `SUPABASE_URL`/`SUPABASE_ANON_KEY` khai báo trong file này (copy đúng giá trị từ `index.html`).
- [ ] **Step 4: Chạy test** → PASS.
- [ ] **Step 5: Commit** — `git add lib/data.js tests/data.test.js && git commit -m "Nạp dữ liệu sản phẩm phía máy chủ"`

### Task 4: Quy tắc hiển thị (giống popup thư viện)

**Files:**
- Create: `lib/display.js`
- Test: `tests/display.test.js`

**Interfaces:**
- Consumes: `specs.js` (Task 1), `Product` và `catalog` (Task 3).
- Produces: `view(product: Product, { catalog, byId: Map<number, Product>, galleries, size = 0 }): View` với
  `View = { id, size, code, name, cat, catName, color, colorLabel, noVat, vat, highlights: string[], specs: Record<string,string>, manualUrl, videoUrl, images: string[] }`.
  Chuyển nguyên quy tắc từ `catalog.js`: `manualLink`, `legacyNote`, `ownContent`, `shown` (nội dung dùng chung theo `catalog.models[m_<ALNUM code>].source/share`, `variants[id].na`), `edition` (tách JNV theo `size`, `code` thành `JNV-A10V`/`JNV-A18V`), `specs` (references + "Công nghệ" cho danh mục "Nồi cơm cao tần" + JNV + `model.spec`, bỏ giá trị rỗng), `colorInfo` (nhãn từ `variants[id].label` hoặc `swatches`), `catName`. `highlights` tách dòng như `highlightLines` trong `index.html`. `images` = `galleries[id] || []`.
- Produces: `priceLabel(catalog): string` — `"Áp dụng từ dd/mm/yyyy"` khi có `catalog.date`, ngược lại `PRICE_LIST_LABEL`.

- [ ] **Step 1: Viết test hỏng**
  - `view(JPF-A55W K)`: `specs["Dung tích"] === "0,54 L"`, `specs["Công nghệ"] === "IH"`, `colorLabel === "Đen"`, `code === "JPF-A55W"`.
  - `view(id 8, size 10)`: `code === "JNV-A10V"`, `name` chứa `"JNV-A10V"`, `specs["Dung tích"] === "1 L"`; highlights `"JNV-A10V: a\nx\nJNV-A18V: b\ny"` → size 10 cho `["JNV-A10V: a","x"]`.
  - Nội dung dùng chung: catalog `models.m_JPFA55W = {source:14, share:["highlights"]}`, SP 15 không highlights, SP 14 có → `view(15).highlights` bằng của 14; `variants[15] = {na:["highlights"]}` → rỗng.
  - `manualUrl`: `"Xem tại drive.google.com/file/d/abc/view"` → `"https://drive.google.com/file/d/abc/view"`.
  - Ghi chú cũ JNP: `manualUrl "- Nấu cơm - Nấu cháo - Hấp - Giữ ấm tự động"` trên JNP-1000 → `manualUrl === ""`, `highlights` gồm `"Nấu cơm"`.
  - `priceLabel({date:"2026-05-01"}) === "Áp dụng từ 01/05/2026"`, `priceLabel({date:""}) === "Bảng giá T5/2026"`.
- [ ] **Step 2: Chạy, thấy hỏng.**
- [ ] **Step 3: Viết `lib/display.js`.**
- [ ] **Step 4: Chạy test** → PASS.
- [ ] **Step 5: Commit** — `git add lib/display.js tests/display.test.js && git commit -m "Quy tắc hiển thị sản phẩm phía máy chủ"`

### Task 5: Sinh HTML trang sản phẩm, trang 404, sitemap

**Files:**
- Create: `lib/render.js`
- Test: `tests/render.test.js`

**Interfaces:**
- Consumes: `View` (Task 4).
- Produces: `renderProductPage(view: View, { origin: string, path: string, priceLabel: string, related: Array<{ path, name, image, vat }> }): string`
  - `<title>${name} | Tiger Việt Nam</title>`; `meta description` ≤ 160 ký tự gồm tên, mã, màu, tối đa 2 điểm nổi bật, "Giá … đ (gồm VAT)"; `link rel=canonical` = `origin + path`; `og:type=product`, `og:title`, `og:description`, `og:url`, `og:image` (ảnh đầu, đổi thành tuyệt đối theo `origin` nếu tương đối; không ảnh thì `origin + "/tiger-logo.png"`), `twitter:card=summary_large_image`.
  - JSON-LD `Product`: `name`, `sku` và `mpn` = `code` (+ ` ` + `color` nếu có), `brand {"@type":"Brand","name":"Tiger"}`, `image` (mảng URL tuyệt đối), `description`, `offers {"@type":"Offer","price":"<số +VAT không dấu phẩy>","priceCurrency":"VND","availability":"https://schema.org/InStock","url"}` chỉ khi có giá +VAT. Chuỗi JSON phải thay `<` bằng `\u003c`.
  - `BreadcrumbList` JSON-LD: Thư viện (`origin + "/"`) → `catName` → tên SP.
  - Thân trang: `<h1>` tên, ảnh có `alt`, "Mã: …", "Màu: … · <nhãn>", "Giá -VAT: … đ", "Giá +VAT 8%: … đ" (thiếu giá: "Liên hệ"), `priceLabel`, danh sách điểm nổi bật, bảng thông số, link sách HDSD / video (chỉ `http(s)`, `rel="noopener"`), nút "Mở trong thư viện" → `/#sp-<id>` (thêm `-<size>` khi `size`), mục "Sản phẩm cùng danh mục" với link `related`. CSS nội tuyến, màu `#0b5394`.
- Produces: `renderNotFound(origin: string): string` — "Không tìm thấy sản phẩm", link về `/`, có `<meta name="robots" content="noindex">`.
- Produces: `renderSitemap(origin: string, entries: Array<{ path: string, lastmod?: string }>): string` — XML `urlset` chuẩn sitemaps.org, mục đầu là `origin + "/"`, `lastmod` dạng `YYYY-MM-DD` khi có, escape `&`.

- [ ] **Step 1: Viết test hỏng** với một `View` mẫu của JPF-A55W K:
  - Có `<title>Nồi cơm điện Tiger JPF-A55W K | Tiger Việt Nam</title>`, `rel="canonical" href="https://x.vn/san-pham/jpf-a55w-k"`, chuỗi `9,909,091` và `10,701,818`.
  - `og:image` với ảnh `images/products/JPFA55W_K.jpg` → `https://x.vn/images/products/JPFA55W_K.jpg`.
  - Tách mọi `<script type="application/ld+json">` rồi `JSON.parse`: có `@type === "Product"`, `offers.price === "10701818"`, `offers.priceCurrency === "VND"`; có `BreadcrumbList`.
  - `vat: ""` → không có `offers`, thân trang có "Liên hệ".
  - Tên `Nồi <b>"A"</b>` và highlight `</script><script>alert(1)</script>` → HTML không chứa `<b>` hay `<script>alert`, JSON-LD vẫn parse được.
  - `renderSitemap("https://x.vn", [{path:"/san-pham/a",lastmod:"2026-12-01T10:00:00Z"},{path:"/san-pham/b&c"}])` chứa 3 `<loc>`, `<lastmod>2026-12-01</lastmod>`, `b&amp;c`.
  - `renderNotFound` chứa `noindex` và `Không tìm thấy sản phẩm`.
- [ ] **Step 2: Chạy, thấy hỏng.**
- [ ] **Step 3: Viết `lib/render.js`.**
- [ ] **Step 4: Chạy test** → PASS.
- [ ] **Step 5: Commit** — `git add lib/render.js tests/render.test.js && git commit -m "Sinh HTML trang sản phẩm, trang 404 và sitemap"`

### Task 6: Hàm Vercel, cấu hình đường dẫn, robots.txt

**Files:**
- Create: `api/product.js`, `api/sitemap.js`, `lib/site.js`, `vercel.json`, `robots.txt`
- Test: `tests/api.test.js`

**Interfaces:**
- Consumes: `loadData` (Task 3), `buildRoutes` (Task 2), `view`/`priceLabel` (Task 4), `renderProductPage`/`renderNotFound`/`renderSitemap` (Task 5).
- Produces: `lib/site.js`: `siteOrigin(req): string` theo Global Constraints.
- Produces: `api/product.js`: `module.exports = createProductHandler({ load: loadData })`, và `module.exports.createProductHandler`. Handler `(req, res)` kiểu Vercel Node (`req.query.slug`, `res.statusCode`, `res.setHeader`, `res.end`).
  - slug chuẩn hóa = viết thường, bỏ `/` cuối; khác slug gốc mà có route → 301 `Location: /san-pham/<slug chuẩn>`.
  - Có route → 200, `Content-Type: text/html; charset=utf-8`, `related` = tối đa 6 SP cùng `cat` (route của chúng, ảnh đầu, giá +VAT), bỏ chính nó.
  - Không có route → 404 với `renderNotFound`.
  - Cache theo Global Constraints (dựa vào `ok`).
- Produces: `api/sitemap.js`: `createSitemapHandler({ load })` tương tự; `Content-Type: application/xml; charset=utf-8`; `lastmod` = `updatedAt` của sản phẩm.
- `vercel.json`: `{"rewrites":[{"source":"/san-pham/:slug","destination":"/api/product?slug=:slug"},{"source":"/san-pham/:slug/","destination":"/api/product?slug=:slug/"},{"source":"/sitemap.xml","destination":"/api/sitemap"}]}`.
- `robots.txt`: `User-agent: *`, `Allow: /`, `Disallow: /api/`, `Sitemap: https://tigerproduct.vercel.app/sitemap.xml` (ghi chú trong hướng dẫn: đổi khi dùng tên miền riêng).

- [ ] **Step 1: Viết test hỏng** với `load` giả trả dữ liệu từ `RAW_PRODUCTS` và `fakeRes()` ghi lại status/header/body:
  - `slug=jpf-a55w-k` → 200, body chứa `<h1>` tên SP, header `Cache-Control` = `public, s-maxage=300, stale-while-revalidate=86400`; `host: tigerproduct.vercel.app` → canonical `https://tigerproduct.vercel.app/san-pham/jpf-a55w-k`; `SITE_URL=https://tiger.vn/` → canonical bắt đầu `https://tiger.vn/san-pham/`.
  - `slug=JPF-A55W-K/` → 301, `Location: /san-pham/jpf-a55w-k`.
  - `slug=khong-co` → 404, `s-maxage=60`.
  - SP id 3 bị loại trong dữ liệu giả → `slug=jnp-1800-fk` trả 404.
  - `load` trả `ok:false` → 200, `s-maxage=60`.
  - Sitemap: 200, đếm `<loc>` = 118 (trang chủ + 117), không có `jnp-1800-fk` khi id 3 bị loại.
  - `vercel.json` parse được và có 3 rewrite đúng như trên.
- [ ] **Step 2: Chạy, thấy hỏng** — `node --test tests/api.test.js`.
- [ ] **Step 3: Viết `lib/site.js`, `api/product.js`, `api/sitemap.js`, `vercel.json`, `robots.txt`.**
- [ ] **Step 4: Chạy toàn bộ test** — `node --test tests/` → tất cả PASS.
- [ ] **Step 5: Commit** — `git add api lib/site.js vercel.json robots.txt tests/api.test.js && git commit -m "Thêm hàm Vercel cho trang sản phẩm, sitemap và robots.txt"`

### Task 7: Trang thư viện dùng link mới + thẻ meta trang chủ

**Files:**
- Modify: `index.html` (nạp `lib/slug.js`; thẻ meta trang chủ; `copyProductLink`, `buildShareText` dùng link mới)
- Modify: `catalog.js` (tên SP ở danh sách/lưới thành `<a>`; bản sao chép ngắn ở dòng ~253 dùng link mới)
- Test: `tests/library.spec.mjs` (Playwright, chạy bằng `node tests/library.spec.mjs`)

**Interfaces:**
- Consumes: `window.TigerSlug.buildRoutes`, `productPath` (Task 2).
- Produces: hàm toàn cục `productUrl(id: number, size?: number): string` trong `index.html` = `location.origin + productPath(routes, id, size)`; `routes` dựng lại sau mỗi lần `loadAllData`/thêm/sửa/xóa SP. Không có route → trả link cũ `location.origin + location.pathname + productHash(id)`.
- Tên SP trong danh sách/lưới: `<a class="prod-link|card-title" href="/san-pham/<slug>" onclick="if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&event.button===0){event.preventDefault();openModal(id)}">` — bấm thường mở popup, Ctrl/Cmd+bấm mở tab mới.
- `<head>` trang chủ: `meta description` = "Thư viện sản phẩm Tiger Việt Nam: nồi cơm điện, bình thủy, bình giữ nhiệt, hộp cơm… kèm giá, thông số, sách hướng dẫn và video."; `link rel=canonical` `https://tigerproduct.vercel.app/`; `og:title`, `og:description`, `og:image` (`/tiger-logo.png`), `og:type=website`.

- [ ] **Step 1: Viết test Playwright hỏng** (phục vụ thư mục bằng `python3 -m http.server`, chặn/giả lập Supabase như bộ thử cũ):
  - Link tên "Nồi cơm điện Tiger JPF-A55W K" có `href="/san-pham/jpf-a55w-k"`; bấm thường → popup mở, URL vẫn chứa `#sp-14`.
  - Bấm "🔗 Link" trong popup → clipboard là `http://localhost:<port>/san-pham/jpf-a55w-k`.
  - "Sao chép thông tin" chứa `/san-pham/jpf-a55w-k`.
  - Mở `/#sp-14` → popup JPF-A55W K; mở `/#sp-8-18` → nút "🔗 Link" cho `/san-pham/jnv-a18v-k`.
  - Có `meta[name=description]` và `meta[property="og:image"]`; không có lỗi JS.
- [ ] **Step 2: Chạy, thấy hỏng** — `node tests/library.spec.mjs`.
- [ ] **Step 3: Sửa `index.html` và `catalog.js`.**
- [ ] **Step 4: Chạy test** → PASS; chạy lại `node --test tests/` → PASS.
- [ ] **Step 5: Commit** — `git add index.html catalog.js tests/library.spec.mjs && git commit -m "Thư viện dùng link sản phẩm mới, thêm thẻ meta trang chủ"`

### Task 8: So khớp với popup thư viện + hướng dẫn Search Console

**Files:**
- Create: `tests/parity.spec.mjs` (Playwright)
- Create: `SEO_HUONG_DAN.md`
- Modify: `CLAUDE.md` (mục Kiểm tra: `node --test tests/` và hai file `.spec.mjs`; mục Cấu trúc: `api/`, `lib/`, `vercel.json`)

**Interfaces:**
- Consumes: mọi module trên.

- [ ] **Step 1: Viết `tests/parity.spec.mjs`**: cùng một bộ dữ liệu Supabase giả cho cả hai phía (trình duyệt qua route Playwright, máy chủ qua `load` giả). Với mỗi route trong `buildRoutes` (117 trang): mở popup thư viện (`openModal(id, size)`) và lấy tên, 2 giá, nhãn màu, các dòng điểm nổi bật, các cặp thông số; so với `view(...)` cùng sản phẩm. In số trang khớp / lệch, lệch thì in chi tiết và thoát mã 1.
- [ ] **Step 2: Chạy** — `node tests/parity.spec.mjs` → "117/117 khớp". Có lệch thì sửa `lib/display.js` (Task 4) cho tới khi khớp, kèm test đơn vị cho trường hợp lệch.
- [ ] **Step 3: Viết `SEO_HUONG_DAN.md`**: kiểm tra bản xem trước Vercel (mở `/san-pham/jpf-a55w-k`, `/sitemap.xml`, `/robots.txt`); gửi sitemap trong Search Console (Sitemaps → nhập `sitemap.xml` → Gửi); kiểm tra 1 URL bằng "Kiểm tra URL"; thử chia sẻ link qua Zalo; dùng tên miền riêng thì đặt biến `SITE_URL` trên Vercel và sửa dòng `Sitemap:` trong `robots.txt` cùng canonical trang chủ; gợi ý nội dung: ảnh, điểm nổi bật, PDF cho từng SP giúp lên hạng.
- [ ] **Step 4: Cập nhật `CLAUDE.md`.**
- [ ] **Step 5: Kiểm tra cuối** — `node --test tests/`, `node tests/library.spec.mjs`, `node tests/parity.spec.mjs` đều đạt; chụp ảnh trang sản phẩm (máy tính + điện thoại) để xem bố cục.
- [ ] **Step 6: Commit** — `git add tests/parity.spec.mjs SEO_HUONG_DAN.md CLAUDE.md && git commit -m "So khớp trang sản phẩm với thư viện, thêm hướng dẫn Search Console"`
