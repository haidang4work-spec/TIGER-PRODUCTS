// So khớp trang sản phẩm phía máy chủ (lib/display.js) với popup trong thư viện (catalog.js) trên cùng dữ liệu.
// Chạy: node tests/parity.spec.js
const assert = require("node:assert");
const { chromium } = require("playwright");
const { startServer, fakeSupabase, fakeFetch } = require("./browser-harness.js");
const { loadData, resetCache } = require("../lib/data.js");
const { buildRoutes } = require("../lib/slug.js");
const { view } = require("../lib/display.js");

const state = {
  products: [
    { id: 14, highlights: "- Công nghệ IH\n• Lòng nồi dày 7 lớp", manual_url: "Xem: drive.google.com/file/d/abc/view", video_url: "https://youtu.be/dQw4w9WgXcQ", vat: "11,000,000", updated_at: "2026-12-01T00:00:00Z" },
    { id: 8, highlights: "JNV-A10V: Nồi 1 lít\nNấu nhanh\nJNV-A18V: Nồi 1,8 lít\nGia đình 4-6 người" },
    { id: 1, manual_url: "- Nấu cơm - Nấu cháo - Hấp - Giữ ấm tự động" },
    { id: 20, video_url: "javascript:alert(1)", name: "Tên <b>đặc biệt</b> & \"lạ\"" },
    { id: 3, is_deleted: true },
    { id: 200, cat: "Nồi cơm cao tần", name: "Nồi mới Tiger X-1 K", code: "X-1", color: "K", no_vat: "1,000", vat: "1,080" }
  ],
  images: [{ product_id: 14, images: ["https://img.test/1.webp", null, "https://img.test/2.webp", null] }, { product_id: 2, images: [null, null, null, null] }],
  catalog: {
    models: { m_JPFA55W: { source: 14, share: ["highlights", "manualUrl"], spec: { "Màu lòng nồi": "Đen" } } },
    variants: { 15: { label: "Trắng ngà" }, 16: { na: ["highlights"] } },
    cats: [{ key: "Nồi cơm cao tần", name: "Nồi cơm IH" }],
    date: "2026-06-01"
  }
};

(async () => {
  resetCache();
  const data = await loadData({ fetchImpl: fakeFetch(state), url: "https://x.supabase.co", key: "k" });
  const byId = new Map(data.products.map(p => [p.id, p]));
  const routes = buildRoutes(data.products);
  const { server, origin } = await startServer();
  const browser = await chromium.launch();
  let bad = 0;
  try {
    const context = await browser.newContext();
    await fakeSupabase(context, state);
    const page = await context.newPage();
    const jsErrors = [];
    page.on("pageerror", e => jsErrors.push(e.message));
    await page.goto(origin + "/index.html");
    await page.waitForFunction(() => typeof dataReady !== "undefined" && dataReady && catalog.date === "2026-06-01", null, { timeout: 10000 });
    const browserViews = await page.evaluate(list => list.map(([id, size]) => {
      const p = edition(shown(findProduct(id)), size);
      return { id, size: p.size || 0, code: viewCode(p), name: p.name, catName: catName(p.cat), color: p.color, colorLabel: colorInfo(p)[0],
        noVat: p.noVat, vat: p.vat, highlights: highlightLines(p), specs: specs(p), manualUrl: p.manualUrl || "", videoUrl: safeUrl(p.videoUrl),
        images: getGallery(id).filter(Boolean) };
    }), routes.map(r => [r.id, r.size]));
    routes.forEach((r, i) => {
      const s = view(byId.get(r.id), { catalog: data.catalog, byId, galleries: data.galleries, size: r.size });
      const { cat, ...server } = s;
      server.images = server.images.map(u => /^https?:/.test(u) ? u : origin + "/" + u);
      try { assert.deepStrictEqual(server, browserViews[i]); }
      catch (e) { bad++; console.log("✗", r.slug, "\n", e.message.split("\n").slice(0, 14).join("\n")); }
    });
    // Popup thật hiển thị đúng tiêu đề
    await page.evaluate(() => openModal(8, 18));
    assert.ok((await page.textContent("#mTitle")).includes("JNV-A18V"));
    if (jsErrors.length) { bad++; console.log("Lỗi JS:", jsErrors); }
    assert.ok(routes.some(r => r.slug === "x-1-k"), "SP mới thêm có trang");
    assert.ok(!routes.some(r => r.id === 3), "SP đã xóa không có trang");
  } finally {
    await browser.close();
    server.close();
  }
  console.log((routes.length - bad) + "/" + routes.length + " khớp");
  process.exit(bad ? 1 : 0);
})();
