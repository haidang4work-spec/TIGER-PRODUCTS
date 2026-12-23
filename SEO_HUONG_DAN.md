# Trang sản phẩm trên Google: việc cần làm sau khi lên web

Mỗi sản phẩm giờ có một trang riêng, ví dụ `https://tigerproduct.vercel.app/san-pham/jpf-a55w-k`.
Trang có sẵn tên, ảnh, mã, màu, **Giá -VAT** và **Giá +VAT 8%**, điểm nổi bật, thông số, link sách hướng dẫn
và video, nên Google đọc được, và khi dán link vào Zalo hay Facebook sẽ hiện ảnh kèm tên.
Giá, ảnh và nội dung lấy trực tiếp từ Supabase. Admin sửa trong thư viện thì trang sản phẩm tự cập nhật sau khoảng 5 phút.

## 1. Kiểm tra bản xem trước trên Vercel

Khi có pull request, Vercel dựng một bản xem trước. Mở link bản đó rồi kiểm tra:

- `/san-pham/jpf-a55w-k`: hiện đủ ảnh, hai giá, thông số. Bấm "Mở trong thư viện" thì quay về đúng popup sản phẩm.
- `/sitemap.xml`: liệt kê trang chủ và toàn bộ trang sản phẩm.
- `/robots.txt`: có dòng `Sitemap:`.
- Trong thư viện: bấm tên sản phẩm vẫn mở popup như cũ. Ctrl/Cmd + bấm thì mở trang sản phẩm ở tab mới.
- Nút "🔗 Link" và "Sao chép thông tin" giờ cho link `/san-pham/...`. Các link cũ dạng `#sp-14` đã gửi trước đây vẫn mở được.

## 2. Gửi sitemap cho Google (làm một lần)

1. Vào [Google Search Console](https://search.google.com/search-console), chọn trang `tigerproduct.vercel.app` (trang đã được xác minh sẵn).
2. Mục **Sơ đồ trang web (Sitemaps)** → nhập `sitemap.xml` → **Gửi**.
3. Mục **Kiểm tra URL**: dán link một trang sản phẩm → **Yêu cầu lập chỉ mục**.
4. Sau vài ngày, mục **Trang (Pages)** sẽ cho biết bao nhiêu trang đã vào Google.

Muốn thử thẻ dữ liệu sản phẩm thì dùng [Kiểm tra kết quả nhiều định dạng](https://search.google.com/test/rich-results) với link một trang sản phẩm.

## 3. Khi chuyển sang tên miền riêng

1. Trên Vercel, vào Settings → Environment Variables, thêm `SITE_URL` = `https://tên-miền-mới` (không có dấu `/` ở cuối).
2. Sửa dòng `Sitemap:` trong `robots.txt` và hai thẻ `canonical`, `og:url`, `og:image` ở đầu `index.html` sang tên miền mới.
3. Thêm tên miền mới vào Search Console rồi gửi lại sitemap.

## 4. Giúp trang lên hạng tốt hơn

- Mỗi sản phẩm nên có ảnh thật, vài dòng **điểm nổi bật** và **sách hướng dẫn PDF**. Trang càng nhiều nội dung riêng thì càng dễ lên Google.
- Tên sản phẩm nên có loại sản phẩm và mã, ví dụ "Nồi cơm điện Tiger JPF-A55W K".
- Sản phẩm xóa trong thư viện sẽ tự biến khỏi sitemap, và trang của nó báo "Không tìm thấy" (Google sẽ bỏ dần).

## Ghi chú kỹ thuật

- Trang sản phẩm do `api/product.js` sinh, sitemap do `api/sitemap.js`; đường dẫn khai báo trong `vercel.json`.
- Quy tắc hiển thị phía máy chủ (`lib/display.js`) là bản chép của `catalog.js`. Sửa một bên thì sửa cả bên kia, rồi chạy `node tests/parity.spec.js`.
- Nếu Supabase lỗi, trang vẫn hiện bằng danh sách giá gốc trong `products-data.js` và chỉ được lưu đệm 1 phút.
