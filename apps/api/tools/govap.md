# Nhập bản nháp Gò Vấp

Từ thư mục gốc, dùng PostgreSQL cục bộ có PostGIS. Tạo DB riêng trống
`rmap_govap_test` và đặt TEST_DATABASE_URL trỏ đến DB đó trên localhost
hoặc 127.0.0.1. Không thêm tham số truy vấn. Chỉ khởi tạo schema lần đầu.

```sh
cat infra/postgres/{01_schema,03_profiles,04_branch_links}.sql | psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1
cd apps/api
npm install
node tools/import-govap.mjs
node --test tests/govap.mjs
```

Bộ kiểm thử cần quyền tạo DB tạm. Lệnh nhập đọc catalog trong repo và
govap-sources.json, không gọi mạng bên ngoài. Lần chạy lại giữ nguyên lô
đã nhập, kể cả chỉnh sửa thủ công. Kiểm tra số lượng và mã địa điểm chỉ
nhằm tránh nhập trùng. Muốn thử bản nguồn mới hãy dùng DB trống khác
tên dạng `rmap_govap_2_test`. Giữ DB cũ để đối chiếu.

```sql
SELECT p.name, p.address, s.catalog_price, s.reference
FROM govap_draft_sources s JOIN places p ON p.id=s.place_id
WHERE s.reference IS NOT NULL OR s.catalog_price IS NOT NULL
ORDER BY p.name;
```

Giá từ catalog là gợi ý chưa kiểm chứng. reference lưu mẫu món và giá
VND theo phạm vi branch (chi nhánh), brand (thương hiệu) hoặc online
(đặt trực tuyến). Cần kiểm địa chỉ, giờ nhận món, giá tại bàn và phụ phí
trước khi sử dụng. Trạng thái hoạt động mặc định của schema không xác nhận
quán đang mở. Lệnh này không duyệt hoặc xuất bản dữ liệu.
