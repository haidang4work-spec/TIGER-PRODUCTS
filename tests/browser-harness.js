// Bộ thử trình duyệt dùng chung: máy chủ tĩnh cho thư mục dự án + Supabase giả (đọc) qua Playwright.
// supabase-js lấy từ CDN; nếu máy không ra được CDN thì đặt SUPABASE_JS=<đường dẫn supabase.js (bản UMD)>.
const http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".txt": "text/plain" };

function startServer() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end("not found"); }
      res.setHeader("Content-Type", TYPES[path.extname(file)] || "application/octet-stream");
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, origin: "http://localhost:" + server.address().port }));
  });
}

// state: { products: [...hàng bảng products], images: [...hàng product_images], catalog?: {models, variants, cats, date} }
async function fakeSupabase(context, state) {
  const H = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "content-type": "application/json" };
  const local = process.env.SUPABASE_JS;
  await context.route("**/cdn.jsdelivr.net/npm/@supabase/**", r => local ? r.fulfill({ path: local, contentType: "application/javascript" }) : r.continue());
  await context.route("**/*.supabase.co/**", r => {
    const u = r.request().url();
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 200, headers: H });
    if (state.catalog && u.includes("/storage/v1/object/list/")) return r.fulfill({ headers: H, body: JSON.stringify([{ name: "0000000005.json" }]) });
    if (state.catalog && u.includes("/storage/v1/object/") && u.endsWith("/0000000005.json")) return r.fulfill({ headers: H, body: JSON.stringify(state.catalog) });
    if (u.includes("/rest/v1/product_images")) return r.fulfill({ headers: H, body: JSON.stringify(state.images || []) });
    if (u.includes("/rest/v1/products")) return r.fulfill({ headers: H, body: JSON.stringify(state.products || []) });
    return r.fulfill({ headers: H, body: "[]" });
  });
}

module.exports = { startServer, fakeSupabase, ROOT };

// Cùng dữ liệu giả cho phía máy chủ (lib/data.js nhận fetchImpl).
function fakeFetch(state) {
  return async (url, opts = {}) => {
    const json = b => new Response(JSON.stringify(b), { status: 200, headers: { "content-type": "application/json" } });
    if (url.includes("/rest/v1/product_images")) return json(state.images || []);
    if (url.includes("/rest/v1/products")) return json(state.products || []);
    if (state.catalog && url.includes("/storage/v1/object/list/")) return json([{ name: "0000000005.json" }]);
    if (state.catalog && url.endsWith("/0000000005.json")) return json(state.catalog);
    return json([]);
  };
}
module.exports.fakeFetch = fakeFetch;
