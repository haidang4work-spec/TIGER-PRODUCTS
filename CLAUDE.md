# TIGER-PRODUCTS

Trang web bảng giá sản phẩm Tiger (Tiger Marketing Việt Nam). Trả lời người dùng bằng tiếng Việt.

## Quy trình làm việc: dùng plugin Superpowers

Mọi công việc trong dự án này phải theo các skill của plugin **Superpowers**. Gọi skill phù hợp **trước** khi làm, kể cả trước khi hỏi lại hay đọc code:

- Đầu mỗi phiên: `superpowers:using-superpowers`.
- Thêm hoặc sửa tính năng, giao diện, hành vi: `superpowers:brainstorming` → `superpowers:writing-plans` → `superpowers:executing-plans`.
- Gặp lỗi hoặc kết quả lạ: `superpowers:systematic-debugging` trước khi đề xuất cách sửa.
- Trước khi báo "xong", commit hoặc tạo pull request: `superpowers:verification-before-completion` (chạy kiểm tra thật, có bằng chứng).
- Trước khi merge: `superpowers:requesting-code-review`; khi nhận góp ý: `superpowers:receiving-code-review`.
- Kết thúc một nhánh: `superpowers:finishing-a-development-branch`.

Nếu plugin chưa được bật trong phiên, nói rõ với người dùng thay vì bỏ qua.

## Cấu trúc dự án

- `index.html`: trang thư viện (HTML, CSS, JS chính), dùng thêm `catalog.js`, `manage.js`, `specs.js`.
- `products-data.js`: dữ liệu gốc dùng chung cho trình duyệt và máy chủ: `RAW_PRODUCTS`, `LOCAL_IMAGE_KEYS`, `PRICE_LIST_LABEL` (kỳ bảng giá).
- Dữ liệu sống (giá cập nhật, ảnh, tài liệu) lưu trên Supabase: bảng `products`, `product_images`; kho file `product-photos`, `product-manuals`. Chỉ Admin đăng nhập mới được ghi.
- `images/products/`: ảnh mặc định, tên file `MÃ_MÀU.jpg` (chữ và số in hoa, ví dụ `JNP1000_FK.jpg`). Chỉ hiện khi sản phẩm chưa có dòng ảnh nào trên Supabase; danh sách tên nằm trong `LOCAL_IMAGE_KEYS` ở `products-data.js`, thêm ảnh mới thì cập nhật cả hai.
- `SUPABASE_BAO_MAT.md`: hướng dẫn khóa quyền Admin trên Supabase.

## Kiểm tra thay đổi

Không có bộ test. Phục vụ thư mục bằng `python3 -m http.server`, mở `index.html` trong trình duyệt (Playwright) và kiểm tra: không lỗi JavaScript, ảnh không hỏng, giao diện danh sách và lưới ảnh hiển thị đúng.
