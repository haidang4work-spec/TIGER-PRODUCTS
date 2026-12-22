# Khóa quyền Admin trên Supabase

Khi đăng nhập, trang web hỏi Supabase (hàm `is_admin` ở bước 3) xem tài khoản có phải Admin không. **Nếu chưa làm bước 3, mọi tài khoản đăng nhập được đều là Admin**; khi Supabase còn cho phép tự đăng ký, người ngoài có thể tự tạo tài khoản rồi sửa/xóa sản phẩm, ảnh, tài liệu. Làm 3 bước dưới đây (khoảng 10 phút) trên trang quản trị Supabase.

> Khóa `sb_publishable_...` nằm trong `index.html` là khóa công khai, để lộ là bình thường. Thứ bảo vệ dữ liệu là **quy tắc phân quyền (RLS)** ở bước 3.

---

## Bước 1 — Tắt tự đăng ký tài khoản

1. Vào <https://supabase.com/dashboard> → chọn project.
2. Menu **Authentication** → **Sign In / Providers** (bản cũ: *Authentication → Providers → Email* hoặc *Settings*).
3. Tắt **Allow new users to sign up** → **Save**.

Từ nay tài khoản Admin chỉ tạo được bằng tay: **Authentication → Users → Add user**.

## Bước 2 — Kiểm tra danh sách tài khoản

**Authentication → Users**: xóa mọi tài khoản lạ, chỉ giữ email của Admin.

## Bước 3 — Chỉ email Admin mới được ghi dữ liệu

Vào **SQL Editor** → **New query**, dán đoạn dưới, **sửa email ở dòng `insert`** thành email Admin thật (nhiều email thì thêm nhiều dòng), rồi bấm **Run**.

```sql
-- 1) Bảng danh sách email Admin (trình duyệt không đọc được bảng này)
create table if not exists public.admin_users (
  email text primary key
);
alter table public.admin_users enable row level security;

insert into public.admin_users (email) values
  ('email-admin@congty.vn')          -- <== SỬA THÀNH EMAIL ADMIN THẬT
  -- , ('email-admin-2@congty.vn')
on conflict do nothing;

-- Hàm kiểm tra người đang đăng nhập có phải Admin không
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- 2) Bảng sản phẩm & bảng ảnh: ai cũng XEM được, chỉ Admin được GHI
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename in ('products', 'product_images')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

alter table public.products enable row level security;
alter table public.product_images enable row level security;

create policy "Xem san pham"   on public.products for select using (true);
create policy "Admin them SP"  on public.products for insert to authenticated with check (public.is_admin());
create policy "Admin sua SP"   on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admin xoa SP"   on public.products for delete to authenticated using (public.is_admin());

create policy "Xem anh"        on public.product_images for select using (true);
create policy "Admin them anh" on public.product_images for insert to authenticated with check (public.is_admin());
create policy "Admin sua anh"  on public.product_images for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admin xoa anh"  on public.product_images for delete to authenticated using (public.is_admin());

-- 3) Kho file (ảnh & PDF): ai cũng xem, chỉ Admin tải lên / sửa / xóa
do $$
declare r record;
begin
  for r in select policyname from pg_policies
           where schemaname = 'storage' and tablename = 'objects'
             and (coalesce(qual, '') || coalesce(with_check, '')) ~ '(product-photos|product-manuals)'
  loop
    execute format('drop policy %I on storage.objects', r.policyname);
  end loop;
end $$;

create policy "Xem file san pham" on storage.objects for select
  using (bucket_id in ('product-photos', 'product-manuals'));
create policy "Admin tai file len" on storage.objects for insert to authenticated
  with check (bucket_id in ('product-photos', 'product-manuals') and public.is_admin());
create policy "Admin sua file" on storage.objects for update to authenticated
  using (bucket_id in ('product-photos', 'product-manuals') and public.is_admin())
  with check (bucket_id in ('product-photos', 'product-manuals') and public.is_admin());
create policy "Admin xoa file" on storage.objects for delete to authenticated
  using (bucket_id in ('product-photos', 'product-manuals') and public.is_admin());
```

### Kiểm tra lại các quy tắc còn sót

Chạy câu này. Nếu còn dòng nào ở `storage.objects` cho phép `authenticated` ghi mà **không** nhắc tên bucket (quy tắc chung cho mọi bucket), cần xóa hoặc thu hẹp nó (**Storage → Policies**):

```sql
select schemaname, tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, cmd;
```

## Thử lại sau khi làm

1. Mở web, **không đăng nhập**: xem sản phẩm, ảnh, PDF bình thường.
2. Đăng nhập bằng email Admin: sửa giá, tải ảnh → lưu được.
3. (Tùy chọn) Tạo tạm 1 user khác trong **Authentication → Users**, đăng nhập thử → trang báo *"Tài khoản … chưa có trong danh sách Admin"* và không mở chế độ Admin. Thử xong thì xóa user đó.

Thêm Admin mới sau này: tạo user ở **Authentication → Users**, rồi chạy
`insert into public.admin_users (email) values ('email-moi@congty.vn');`

## Báo "chưa có trong danh sách Admin"?

Xem tài khoản nào đã là Admin:

```sql
select u.email,
       exists (select 1 from public.admin_users a
               where lower(a.email) = lower(u.email)) as la_admin
from auth.users u;
```

Email nào hiện `false` mà đúng là Admin thì thêm bằng câu `insert` ở trên, rồi đăng nhập lại.
