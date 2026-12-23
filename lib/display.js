// Quy tắc hiển thị phía máy chủ, chép từ catalog.js (shown, edition, specs, colorInfo) để trang sản phẩm
// khớp với popup trong thư viện. Sửa quy tắc ở catalog.js thì sửa cả ở đây (tests/parity.spec.mjs sẽ báo lệch).
const { references, swatches } = require("../specs.js");
const { PRICE_LIST_LABEL } = require("../products-data.js");

const COMBINED = "JNV-A10V/18V";
const familyCode = n => "JNV-A" + n + "V";
const alnum = s => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const safeUrl = u => /^https?:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "";

function manualLink(value) {
  const text = String(value || "").trim().replace(/[\u200B-\u200D\uFEFF]/g, "");
  const link = text.match(/https?:\/\/[^\s<>"']+/i)?.[0] ||
    (text.match(/(?:^|[^\w.-])((?:drive\.google\.com|docs\.google\.com|www\.tiger-forest\.com)\/[^\s<>"']+)/i)?.[1] || "");
  if (!link) return "";
  try {
    const url = new URL(/^https?:/i.test(link) ? link : "https://" + link);
    return url.username || url.password ? "" : url.href;
  } catch { return ""; }
}
function legacyNote(p) {
  if (!/^JNP-(1000|1800)$/.test(p.code)) return "";
  const note = (p.manualUrl || "").trim();
  return /^-?\s*Nấu cơm\s*-\s*Nấu cháo\s*-\s*Hấp\s*-\s*Giữ ấm tự động\s*$/iu.test(note) ? note : "";
}
function ownContent(p) {
  if (!p) return p;
  const note = legacyNote(p);
  return note ? { ...p, highlights: p.highlights || note.replace(/\s+-\s+/g, "\n- "), manualUrl: "" } : p;
}
const highlightLines = text => String(text || "").split(/\r?\n/).map(l => l.replace(/^[-*•✓]+\s*/, "").trim()).filter(Boolean);

function view(product, { catalog, byId, galleries = {}, size = 0 }) {
  const model = catalog.models["m_" + alnum(product.code)] || {};
  const variant = catalog.variants[product.id] || {};
  // shown()
  const o = { ...ownContent(product) };
  const shared = ownContent(byId.get(model.source));
  if (shared && shared.code === product.code && product.id !== shared.id) {
    for (const k of model.share || [])
      if (["manualUrl", "videoUrl", "highlights"].includes(k) && !o[k] && !variant.na?.includes(k)) o[k] = shared[k];
  }
  // edition()
  const isCombined = product.code === COMBINED;
  const n = isCombined && [10, 18].includes(size) ? size : 0;
  let lines = highlightLines(o.highlights);
  if (n) {
    const start = lines.findIndex(x => /^JNV-A10V\s*:/i.test(x)), split = lines.findIndex(x => /^JNV-A18V\s*:/i.test(x));
    if (start === 0 && split > 0) lines = n === 10 ? lines.slice(0, split) : lines.slice(split);
  }
  // specs()
  let s = { ...references[product.code]?.spec };
  if (/^Nồi cơm cao tần/.test(product.cat)) s["Công nghệ"] = product.cat.includes("áp suất") ? "IH áp suất" : "IH";
  if (isCombined) { s["JNV-A10V"] = "1 L · 500 W · 2,4 kg"; s["JNV-A18V"] = "1,8 L · 670 W · 3,1 kg"; }
  Object.assign(s, model.spec || {});
  if (n) {
    const [capacity, power, weight] = String(s[familyCode(n)] || "").split("·").map(x => x.trim());
    delete s["JNV-A10V"]; delete s["JNV-A18V"];
    Object.assign(s, { "Dung tích": capacity, "Công suất": power, "Khối lượng": weight });
  }
  s = Object.fromEntries(Object.entries(s).filter(([, v]) => v));
  // colorInfo()
  const preset = swatches[product.color] || [];
  const code = n ? familyCode(n) : product.code;
  return {
    id: product.id, size: n, code,
    name: n ? product.name.replace(product.code, code) : product.name,
    cat: product.cat,
    catName: catalog.cats.find(c => c.key === product.cat)?.name || product.cat,
    color: product.color,
    colorLabel: variant.label || preset[0] || "",
    noVat: product.noVat, vat: product.vat,
    highlights: lines, specs: s,
    manualUrl: manualLink(o.manualUrl),
    videoUrl: safeUrl(o.videoUrl),
    images: galleries[product.id] || []
  };
}

function priceLabel(catalog) {
  return catalog && catalog.date ? "Áp dụng từ " + catalog.date.split("-").reverse().join("/") : PRICE_LIST_LABEL;
}

module.exports = { view, priceLabel, manualLink };
