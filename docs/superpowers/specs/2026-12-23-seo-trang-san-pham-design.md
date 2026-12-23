# Thiết kế: Trang sản phẩm tìm được trên Google (SEO)

Ngày: 2026-12-23 · Trạng thái: đã thống nhất hướng với chủ dự án

## Mục đích

Khách hàng và đại lý gõ **mã model** (vd "JPF-A55W", "hướng dẫn sử dụng MCZ-G040") trên Google thì ra đúng trang sản phẩm Tiger. Gửi link sản phẩm qua Zalo/Facebook phải hiện ảnh, tên và giá.

Hiện trạng chặn cả hai việc:
- Link sản phẩm có dạng `/#sp-14`. Google bỏ qua phần sau `#`, nên cả 115 sản phẩm chỉ là 1 trang.
- Nội dung do JavaScript vẽ ra. Zalo/Facebook không chạy JS, Google chạy chậm và không chắc chắn.
- Chưa có thẻ mô tả, thẻ ảnh chia sẻ (Open Graph), `sitemap.xml`, `robots.txt`, link chuẩn (canonical) hay dữ liệu sản phẩm có cấu trúc.

Trang đã gắn mã xác minh Google Search Console và chạy trên Vercel (`tigerproduct.vercel.app`).

## Mục tiêu

1. Mỗi sản phẩm có một link thật, ổn định, đọc được: `/san-pham/<mã>-<màu>`, ví dụ `/san-pham/jpf-a55w-k`.
2. Mở link đó (người, Googlebot, Zalo) nhận ngay HTML đầy đủ nội dung, không cần JS.
3. Có `sitemap.xml` tự cập nhật theo dữ liệu, `robots.txt`, canonical, Open Graph và dữ liệu có cấu trúc `Product` (schema.org).
4. Giá hiển thị là **giá mới nhất** trên Supabase. Admin sửa xong không phải làm thêm bước nào.

## Không làm (non-goals)

- Không viết lại trang thư viện (`index.html`, `catalog.js`, `manage.js`) sang framework.
- Không đổi cấu trúc dữ liệu Supabase, không thêm bảng.
- Không làm trang danh mục hay trang blog riêng (có thể tính sau).

## Điều không được xảy ra (anti-goals)

- Link `#sp-…` cũ đang lưu trong Zalo bị hỏng.
- Trang công khai lộ chức năng quản trị hoặc khóa bí mật (chỉ dùng khóa công khai `sb_publishable_…` có sẵn, chỉ đọc).
- Trang sản phẩm hiện giá/thông tin khác với trang thư viện.
- Sản phẩm đã xóa vẫn nằm trong sitemap hoặc vẫn mở được như bình thường.

## Quyết định của chủ dự án

- Hướng làm: **hàm Vercel sinh trang sản phẩm theo yêu cầu** (phương án A bên dưới).
- Giá: trang công khai hiện **cả hai giá**, Giá -VAT và Giá +VAT 8%.

## Các phương án đã cân nhắc

| | Phương án | Đánh đổi | Kết luận |
|---|---|---|---|
| **A** | Hàm Vercel (`api/`) đọc Supabase khi có người mở, trả HTML đầy đủ, cache ở Vercel vài phút | Giá luôn mới; thêm thư mục `api/`; lần mở đầu sau khi hết cache chậm hơn chút | **Đã chọn** |
| B | Script dựng sẵn 115 file HTML mỗi lần deploy | Nhanh nhất; nhưng giá trên trang chậm hơn Supabase cho tới lần deploy sau, cần bước build | Loại: giá dễ lệch |
| C | Viết lại bằng Next.js/Astro | Bài bản nhất; viết lại hơn 3.000 dòng | Loại: quá sức so với nhu cầu |
| — | Chỉ đổi `#` thành đường dẫn và để JS tự gắn thẻ | Zalo/Facebook vẫn không thấy ảnh/tên | Loại |

## Thiết kế

### Đường dẫn

- `/san-pham/<slug>`: trang một sản phẩm. `slug` = `mã-màu` viết thường, ký tự không phải chữ/số thay bằng `-` (vd `JNP-1000` + `FK` → `jnp-1000-fk`; `COK-B40W` không màu → `cok-b40w`).
- Riêng mã gộp `JNV-A10V/18V` (2 dung tích dùng chung một dòng dữ liệu) tách thành **2 trang** theo mã thật: `jnv-a10v-k`, `jnv-a18v-k`, `jnv-a10v-w`, `jnv-a18v-w`. Mỗi trang lấy phần điểm nổi bật và thông số đúng dung tích, giống cách trang thư viện đang tách (`edition` trong `catalog.js`).
- Nếu sau này Admin thêm sản phẩm trùng mã + màu, sản phẩm có STT lớn hơn dùng slug có thêm STT (`…-<id>`) để không đụng nhau.
- `/sitemap.xml`: liệt kê trang chủ và mọi trang sản phẩm đang hoạt động, kèm `lastmod` nếu có `updated_at`.
- `/robots.txt`: cho phép tất cả, khai báo đường dẫn sitemap.
- Slug không tồn tại hoặc sản phẩm đã xóa: trả mã **404** với trang báo "Không tìm thấy sản phẩm" và link về thư viện.

### Nội dung trang sản phẩm (HTML máy chủ)

- `<title>`: `<Tên SP> | Tiger Việt Nam`; `<meta name="description">`: tên, mã, màu, vài điểm nổi bật đầu tiên, giá +VAT (khoảng 150 ký tự).
- `<link rel="canonical">` trỏ đúng `/san-pham/<slug>`.
- Open Graph và Twitter card: tiêu đề, mô tả, ảnh đầu tiên (ảnh Supabase, hoặc ảnh mặc định trong `images/products/`).
- JSON-LD `Product`: tên, mã (`sku`/`mpn`), thương hiệu Tiger, ảnh, mô tả, `offers` với giá +VAT, `priceCurrency: VND`. Sản phẩm chưa có giá thì bỏ `offers`.
- Phần thân: logo + tên thư viện, đường dẫn phân cấp (Thư viện → Danh mục → Sản phẩm), một `<h1>` là tên SP, ảnh (tối đa 4, có `alt`), mã/màu (kèm tên màu), **Giá -VAT và Giá +VAT 8%**, nhãn kỳ áp dụng giá, điểm nổi bật, bảng thông số, link sách HDSD và video, nút **"Mở trong thư viện"** (về `/#sp-<id>` để dùng đầy đủ chức năng), vài sản phẩm cùng danh mục (link thật).
- Giao diện gọn, cùng màu thương hiệu, đọc tốt trên điện thoại; không tải Supabase JS phía trình duyệt.

### Nguồn dữ liệu và quy tắc ghép

Trang máy chủ phải cho ra cùng nội dung với popup trong thư viện. Nguồn:
1. Danh sách gốc `RAW_PRODUCTS` và danh sách ảnh mặc định `LOCAL_IMAGE_KEYS` (hiện nằm trong `index.html`).
2. Bảng Supabase `products` (ghi đè danh sách gốc, `is_deleted` để ẩn) và `product_images`.
3. File danh mục mở rộng mới nhất trong kho `product-manuals`, thư mục `tiger-library/catalog/` (thông số bổ sung, tên màu, nội dung dùng chung giữa các màu, tên danh mục, ngày áp dụng giá).
4. `specs.js`: thông số tham khảo và bảng tên màu.

Để không phải giữ hai bản dữ liệu, `RAW_PRODUCTS` và `LOCAL_IMAGE_KEYS` được chuyển sang một file dữ liệu dùng chung, nạp được cả trên trình duyệt lẫn trong hàm Vercel; `specs.js` cũng nạp được ở cả hai nơi. Các quy tắc hiển thị (nội dung dùng chung, gộp thông số, ghi chú cũ của JNP, tách JNV) được viết lại phía máy chủ theo đúng quy tắc trong `catalog.js`, và được kiểm tra bằng cách so kết quả hai bên cho toàn bộ sản phẩm.

Hàm đọc Supabase bằng REST với khóa công khai có sẵn, không thêm thư viện npm. Dữ liệu được cache tại Vercel (`s-maxage` vài phút, `stale-while-revalidate` dài) để trang nhanh và không gọi Supabase liên tục. Supabase lỗi: dùng danh sách gốc và vẫn trả trang (không trả lỗi 500 cho Google), nhưng cache ngắn hơn.

### Thay đổi trên trang thư viện hiện có

- Tên sản phẩm trong danh sách/lưới trở thành link thật `<a href="/san-pham/<slug>">`; bấm thường vẫn mở popup như bây giờ, nên người dùng không thấy khác. Google lần theo được 115 link.
- Nút **"🔗 Link"** và **"Sao chép thông tin"** dùng link mới `/san-pham/<slug>` (khi gửi Zalo sẽ có ảnh xem trước).
- Link cũ `/#sp-<id>` vẫn mở popup như cũ.
- Trang chủ có thêm `<meta name="description">`, Open Graph, canonical.

### Cấu hình Vercel

- `vercel.json`: chuyển `/san-pham/:slug` và `/sitemap.xml` tới hàm trong `api/`.
- `robots.txt` là file tĩnh.
- Địa chỉ gốc dùng cho canonical/sitemap lấy từ biến môi trường `SITE_URL` nếu có, nếu không thì lấy từ tên miền của yêu cầu.

## Kiểm tra

- Chạy hàm cục bộ với Supabase giả lập: mọi slug trả 200 và đủ thẻ; slug sai và sản phẩm đã xóa trả 404; Supabase lỗi vẫn trả trang.
- So nội dung trang máy chủ với popup thư viện (tên, 2 giá, màu, điểm nổi bật, thông số, ảnh) cho cả 115 sản phẩm + 4 trang JNV.
- Kiểm tra `sitemap.xml` hợp lệ, `robots.txt`, JSON-LD hợp lệ.
- Trang thư viện: không lỗi JS, link `#sp-` cũ vẫn mở popup, bấm tên SP vẫn mở popup.
- Sau khi tạo pull request, chủ dự án mở bản xem trước Vercel để thử trên Supabase thật.

## Việc chủ dự án làm sau khi lên

- Gửi `https://<tên miền>/sitemap.xml` trong Google Search Console (kèm hướng dẫn từng bước).
- Nếu dùng tên miền riêng, đặt biến `SITE_URL` trên Vercel.

## Để người làm tự quyết

- Bố cục và CSS chi tiết của trang sản phẩm (gọn, cùng màu thương hiệu).
- Thời gian cache cụ thể (gợi ý: 5 phút, stale 1 ngày).
- Số sản phẩm liên quan hiển thị (gợi ý: 6).
