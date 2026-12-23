// Sinh HTML trang sản phẩm công khai, trang 404 và sitemap.xml. Không phụ thuộc trình duyệt.
const SITE_NAME = "Tiger Việt Nam";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const json = o => JSON.stringify(o).replace(/</g, "\\u003c");
const abs = (origin, u) => /^https?:\/\//i.test(u) ? u : origin + "/" + String(u || "").replace(/^\/+/, "");
const http = u => /^https?:\/\//i.test(String(u || "")) ? String(u) : "";
const digits = s => String(s || "").replace(/\D/g, "");
const money = s => s ? esc(s) + " đ" : "Liên hệ";
const cut = (s, n) => s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s;

const CSS = `*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#1f2937;background:#f5f7fa;line-height:1.5}
a{color:#0b5394}header{background:#0b5394;color:#fff;padding:10px 16px}header a{color:#fff;text-decoration:none;font-weight:600;display:inline-flex;align-items:center;gap:8px}
header img{height:28px;background:#fff;border-radius:4px;padding:2px}main{max-width:1040px;margin:0 auto;padding:16px}nav.crumbs{font-size:13px;color:#6b7280;margin-bottom:8px}
.card{background:#fff;border-radius:10px;box-shadow:0 1px 3px rgba(0,0,0,.08);padding:16px}.top{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px}
.photos img{width:100%;aspect-ratio:1;object-fit:contain;background:#fff;border:1px solid #e5e7eb;border-radius:8px}.thumbs{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
.thumbs img{width:72px;height:72px}.nophoto{aspect-ratio:1;display:flex;align-items:center;justify-content:center;background:#f3f4f6;border-radius:8px;color:#9ca3af}
h1{font-size:22px;margin:0 0 6px}.meta{color:#4b5563;margin:0 0 12px}.prices{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}
.price{border:1px solid #dbe4ef;border-radius:8px;padding:10px}.price span{display:block;font-size:13px;color:#6b7280}.price b{font-size:20px;color:#0b5394}
.period{font-size:13px;color:#6b7280}.btn{display:inline-block;background:#0b5394;color:#fff;text-decoration:none;padding:9px 16px;border-radius:6px;font-weight:600;margin:6px 8px 0 0}
.btn.ghost{background:#fff;color:#0b5394;border:1px solid #0b5394}h2{font-size:17px;margin:20px 0 8px}ul.hl{padding-left:20px;margin:0}
dl{display:grid;grid-template-columns:max-content 1fr;gap:6px 16px;margin:0}dt{color:#6b7280}dd{margin:0;font-weight:500}
.related{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}.related a{text-decoration:none;color:#1f2937;background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:8px;display:block}
.related img{width:100%;aspect-ratio:1;object-fit:contain}.related small{display:block;color:#0b5394;font-weight:600}footer{text-align:center;color:#9ca3af;font-size:12px;padding:24px}
@media(max-width:720px){.top{grid-template-columns:1fr}h1{font-size:19px}.price b{font-size:17px}}`;

function shell({ title, head, body }) {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${head}
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>${CSS}</style>
</head>
<body>
<header><a href="/"><img src="/tiger-logo.png" alt="Tiger">Thư viện sản phẩm Tiger</a></header>
<main>
${body}
</main>
<footer>© Tiger Marketing Việt Nam</footer>
</body>
</html>
`;
}

function renderProductPage(v, { origin, path, priceLabel, related = [] }) {
  const url = origin + path;
  const images = v.images.map(u => abs(origin, u));
  const colorText = [v.color, v.colorLabel].filter(Boolean).join(" · ");
  const title = v.name + " | " + SITE_NAME;
  const description = cut([v.name, "Mã " + v.code + (v.color ? " màu " + (v.colorLabel || v.color) : ""),
    ...v.highlights.slice(0, 2), v.vat ? "Giá " + v.vat + " đ (gồm VAT)" : ""].filter(Boolean).join(". ") + ".", 160);
  const product = {
    "@context": "https://schema.org", "@type": "Product", name: v.name,
    sku: [v.code, v.color].filter(Boolean).join(" "), mpn: [v.code, v.color].filter(Boolean).join(" "),
    brand: { "@type": "Brand", name: "Tiger" }, category: v.catName, description, url
  };
  if (images.length) product.image = images;
  if (digits(v.vat)) product.offers = { "@type": "Offer", price: digits(v.vat), priceCurrency: "VND", availability: "https://schema.org/InStock", url };
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Thư viện sản phẩm", item: origin + "/" },
    { "@type": "ListItem", position: 2, name: v.catName, item: origin + "/" },
    { "@type": "ListItem", position: 3, name: v.name, item: url }] };
  const ogImage = images[0] || origin + "/tiger-logo.png";
  const head = `<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="product">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:locale" content="vi_VN">
<meta property="og:title" content="${esc(v.name)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(v.name)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<script type="application/ld+json">${json(product)}</script>
<script type="application/ld+json">${json(crumbs)}</script>`;
  const alt = esc(v.name);
  const photos = images.length
    ? `<img src="${esc(images[0])}" alt="${alt}">` + (images.length > 1 ? `<div class="thumbs">${images.slice(1).map((u, i) => `<img src="${esc(u)}" alt="${alt} – ảnh ${i + 2}" loading="lazy">`).join("")}</div>` : "")
    : `<div class="nophoto">Chưa có ảnh</div>`;
  const specs = Object.entries(v.specs);
  const manual = http(v.manualUrl), video = http(v.videoUrl);
  const hash = "/#sp-" + v.id + (v.size ? "-" + v.size : "");
  const body = `<nav class="crumbs"><a href="/">Thư viện sản phẩm</a> › ${esc(v.catName)}</nav>
<article class="card">
<div class="top">
<div class="photos">${photos}</div>
<div>
<h1>${esc(v.name)}</h1>
<p class="meta">Mã: <b>${esc(v.code)}</b>${colorText ? ` · Màu: <b>${esc(colorText)}</b>` : ""} · ${esc(v.catName)}</p>
<div class="prices">
<div class="price"><span>Giá -VAT</span><b>${money(v.noVat)}</b></div>
<div class="price"><span>Giá +VAT 8%</span><b>${money(v.vat)}</b></div>
</div>
<div class="period">${esc(priceLabel)}</div>
<a class="btn" href="${esc(hash)}">Mở trong thư viện</a>${manual ? `<a class="btn ghost" href="${esc(manual)}" target="_blank" rel="noopener">Sách hướng dẫn (PDF)</a>` : ""}${video ? `<a class="btn ghost" href="${esc(video)}" target="_blank" rel="noopener">Video</a>` : ""}
</div>
</div>
${v.highlights.length ? `<h2>Điểm nổi bật</h2>\n<ul class="hl">${v.highlights.map(h => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
${specs.length ? `<h2>Thông số</h2>\n<dl>${specs.map(([k, val]) => `<dt>${esc(k)}</dt><dd>${esc(val)}</dd>`).join("")}</dl>` : ""}
</article>
${related.length ? `<h2>Sản phẩm cùng danh mục</h2>\n<div class="related">${related.map(r => `<a href="${esc(r.path)}">${r.image ? `<img src="${esc(abs(origin, r.image))}" alt="${esc(r.name)}" loading="lazy">` : ""}${esc(r.name)}<small>${money(r.vat)}</small></a>`).join("")}</div>` : ""}`;
  return shell({ title, head, body });
}

function renderNotFound(origin) {
  return shell({
    title: "Không tìm thấy sản phẩm | " + SITE_NAME,
    head: `<meta name="robots" content="noindex">`,
    body: `<div class="card"><h1>Không tìm thấy sản phẩm</h1><p>Sản phẩm này không còn hoặc đường dẫn bị sai.</p><a class="btn" href="${esc(origin)}/">Về thư viện sản phẩm</a></div>`
  });
}

function renderSitemap(origin, entries) {
  const url = (loc, lastmod) => `<url><loc>${esc(loc)}</loc>${/^\d{4}-\d{2}-\d{2}/.test(lastmod || "") ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ""}</url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[url(origin + "/"), ...entries.map(e => url(origin + e.path, e.lastmod))].join("\n")}
</urlset>
`;
}

module.exports = { renderProductPage, renderNotFound, renderSitemap, esc };
