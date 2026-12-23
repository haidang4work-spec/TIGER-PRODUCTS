// Thử trang thư viện dùng link /san-pham/ mới. Chạy: node tests/library.spec.js
const assert = require("node:assert");
const { chromium } = require("playwright");
const { startServer, fakeSupabase } = require("./browser-harness.js");

const state = {
  products: [{ id: 14, highlights: "Công nghệ IH\nLòng nồi dày" }, { id: 3, is_deleted: true }],
  images: []
};

(async () => {
  const { server, origin } = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const step = async (name, fn) => { try { await fn(); console.log("✓", name); } catch (e) { errors.push(name); console.log("✗", name, "\n ", e.message.split("\n")[0]); } };
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
    await fakeSupabase(context, state);
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const jsErrors = [];
    page.on("pageerror", e => jsErrors.push(e.message));
    await page.goto(origin + "/index.html");
    await page.waitForFunction(() => document.querySelectorAll("#appContent .prod-link, #appContent .card-title").length > 50);
    const clip = () => page.evaluate(() => navigator.clipboard.readText());

    await step("tên sản phẩm là link thật", async () => {
      const a = page.locator('a.prod-link:has-text("Nồi cơm điện Tiger JPF-A55W K")').first();
      assert.strictEqual(await a.getAttribute("href"), "/san-pham/jpf-a55w-k");
      await a.click();
      await page.waitForSelector("#productModal.open, #productModal[open], .modal.open", { timeout: 3000 }).catch(() => {});
      assert.ok(page.url().includes("#sp-14"), "URL " + page.url());
      assert.ok(page.url().startsWith(origin + "/index.html"), "vẫn ở trang thư viện");
    });
    await step("nút Link sao chép link mới", async () => {
      await page.evaluate(() => copyProductLink(14));
      assert.strictEqual(await clip(), origin + "/san-pham/jpf-a55w-k");
    });
    await step("Sao chép thông tin có link mới", async () => {
      await page.evaluate(() => copyProductInfo(14));
      assert.ok((await clip()).includes(origin + "/san-pham/jpf-a55w-k"));
    });
    await step("link cũ #sp-14 vẫn mở popup", async () => {
      await page.goto("about:blank");
      await page.goto(origin + "/index.html#sp-14");
      await page.waitForFunction(() => activeProductId === 14, null, { timeout: 5000 });
      assert.strictEqual(await page.textContent("#mTitle"), "Nồi cơm điện Tiger JPF-A55W K");
    });
    await step("link cũ #sp-8-18 mở JNV-A18V, link mới đúng dung tích", async () => {
      await page.goto("about:blank");
      await page.goto(origin + "/index.html#sp-8-18");
      await page.waitForFunction(() => activeProductId === 8, null, { timeout: 5000 });
      assert.ok((await page.textContent("#mTitle")).includes("JNV-A18V"));
      await page.evaluate(() => copyProductLink(8));
      assert.strictEqual(await clip(), origin + "/san-pham/jnv-a18v-k");
    });
    await step("thẻ meta trang chủ", async () => {
      assert.ok((await page.getAttribute('meta[name="description"]', "content")).includes("Tiger"));
      assert.strictEqual(await page.getAttribute('meta[property="og:image"]', "content"), "https://tigerproduct.vercel.app/og-image.png");
      assert.strictEqual(await page.getAttribute('link[rel="canonical"]', "href"), "https://tigerproduct.vercel.app/");
    });
    await step("không lỗi JavaScript", async () => assert.deepStrictEqual(jsErrors, []));
  } finally {
    await browser.close();
    server.close();
  }
  console.log(errors.length ? "THẤT BẠI: " + errors.length : "TẤT CẢ ĐẠT");
  process.exit(errors.length ? 1 : 0);
})();
