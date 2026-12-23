// Nạp dữ liệu sản phẩm phía máy chủ: danh sách gốc + Supabase (REST, khóa công khai chỉ đọc).
// Ghép giống loadAllData() trong index.html. Supabase lỗi thì dùng danh sách gốc và ảnh mặc định.
const { RAW_PRODUCTS, LOCAL_IMAGE_KEYS } = require("../products-data.js");

const SUPABASE_URL = "https://lifaynficplosymtsvua.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_k_bZYSYxIdaJWKE1jY9egw_1ATcFJsG";
const CATALOG_PREFIX = "tiger-library/catalog";
const CACHE_MS = 60 * 1000;
const TIMEOUT_MS = 4000;          // Supabase treo thì bỏ, dùng danh sách gốc
const EMPTY_CATALOG = () => ({ models: {}, variants: {}, cats: [], date: "" });

const alnum = s => String(s || "").replace(/[^a-z0-9]/gi, "").toUpperCase();
const localKey = p => alnum(p.color) ? alnum(p.code) + "_" + alnum(p.color) : alnum(p.code);

let cache = null;
function resetCache() { cache = null; }

function product(base, row = {}) {
  const pick = (k, rk = k) => String(row[rk] ?? base[k] ?? "");
  return {
    id: Number(row.id ?? base.id),
    cat: String(row.cat || base.cat || ""),
    name: String(row.name || base.name || ""),
    code: String(row.code || base.code || ""),
    color: pick("color"),
    noVat: pick("noVat", "no_vat"),
    vat: pick("vat"),
    highlights: pick("highlights"),
    manualUrl: pick("manualUrl", "manual_url"),
    videoUrl: pick("videoUrl", "video_url"),
    updatedAt: String(row.updated_at || "")
  };
}

// Trả { catalog, ok }: chưa có file danh mục là bình thường (ok); lỗi mạng/máy chủ thì ok=false để không lưu đệm lâu.
async function loadCatalog(get, url) {
  try {
    const list = await get(url + "/storage/v1/object/list/product-manuals", {
      method: "POST",
      body: JSON.stringify({ prefix: CATALOG_PREFIX, limit: 1, offset: 0, sortBy: { column: "name", order: "desc" } })
    });
    const name = (Array.isArray(list) ? list : []).map(f => f && f.name).find(n => /^\d{10}\.json$/.test(n || ""));
    if (!name) return { catalog: EMPTY_CATALOG(), ok: true };
    const c = await get(url + "/storage/v1/object/public/product-manuals/" + CATALOG_PREFIX + "/" + name);
    if (!c || typeof c.models !== "object" || !c.models || typeof c.variants !== "object" || !c.variants || !Array.isArray(c.cats)) return { catalog: EMPTY_CATALOG(), ok: true };
    return { catalog: { models: c.models, variants: c.variants, cats: c.cats, date: String(c.date || "") }, ok: true };
  } catch { return { catalog: EMPTY_CATALOG(), ok: false }; }
}

async function loadData({ fetchImpl = fetch, url = SUPABASE_URL, key = SUPABASE_ANON_KEY, timeoutMs = TIMEOUT_MS } = {}) {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
  const headers = { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" };
  const get = async (u, opts = {}) => {
    const r = await fetchImpl(u, { ...opts, headers, signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  };
  const settle = p => p.then(v => ({ v }), e => ({ e }));
  const [prodRes, imgRes, cat] = await Promise.all([
    settle(get(url + "/rest/v1/products?select=*")),
    settle(get(url + "/rest/v1/product_images?select=product_id,images")),
    loadCatalog(get, url)
  ]);

  const map = new Map();
  RAW_PRODUCTS.forEach(r => map.set(r[0], product({ id: r[0], cat: r[1], name: r[2], code: r[3], color: r[4], noVat: r[5], vat: r[6] })));
  if (!prodRes.e) (Array.isArray(prodRes.v) ? prodRes.v : []).forEach(row => {
    const id = Number(row.id);
    if (!Number.isFinite(id)) return;
    if (row.is_deleted) map.delete(id);
    else map.set(id, product(map.get(id) || {}, row));
  });
  const products = [...map.values()].sort((a, b) => a.id - b.id);

  const galleries = {}, rowIds = new Set();
  if (!imgRes.e) (Array.isArray(imgRes.v) ? imgRes.v : []).forEach(row => {
    const id = Number(row.product_id);
    rowIds.add(id);
    if (Array.isArray(row.images)) galleries[id] = row.images.filter(Boolean).map(String);
  });
  products.forEach(p => {
    if (!rowIds.has(p.id) && LOCAL_IMAGE_KEYS.has(localKey(p))) galleries[p.id] = ["images/products/" + localKey(p) + ".jpg"];
  });

  const data = { products, galleries, catalog: cat.catalog, ok: !prodRes.e && !imgRes.e && cat.ok };
  if (data.ok) cache = { at: Date.now(), data };
  return data;
}

module.exports = { loadData, resetCache, SUPABASE_URL, SUPABASE_ANON_KEY };
