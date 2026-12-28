# Bản thử Ocean Park 1

Chạy từ thư mục gốc với Node 22 và các phụ thuộc phát triển đã cài trong hai ứng dụng.

```sh
(cd apps/web && EXPO_PUBLIC_OP1_PREVIEW=1 npm run build)
node --test apps/api/tests/op1.mjs
node apps/api/tools/serve-op1.mjs ~/Downloads/rmap-op1-audit/preview.json
```

Mở http://127.0.0.1:4187 trên máy thử. Dừng bằng Ctrl+C. Bản dựng thông thường dùng TP.HCM.
Chỉ dùng bản dựng thử với máy chủ này. Cơ sở dữ liệu và báo sai nằm trong RAM, mất khi dừng.
Ghi lại nhận xét trước khi tắt. Không đưa thư mục dist thử lên máy chủ công khai.

Tệp JSON chứa 1–25 dòng đã xem xét, mỗi dòng gồm poi (chuỗi ID TikTok), name, branch,
address, lat, lng (số), url gốc, note và decision bằng preview-only. Chỉ chọn khi tên và
địa chỉ khớp ghim. Xác minh tại cửa, nội dung clip và ngày đăng trước khi đưa vào quy trình
duyệt thật. Ngày trên bản thử suy từ ID video theo giờ Việt Nam. Hướng đi chỉ dùng để thử
tọa độ. Không có thao tác xuất bản. Bảng và view dùng lược đồ PostgreSQL của ứng dụng.

## Phiên thử có hướng dẫn

Mời 5–10 người tự nguyện trên máy thử. Không thu tên hay GPS. Chia đều desktop và mobile.
Đọc yêu cầu “Hãy tìm một quán phù hợp ở Ocean Park 1, xem nguồn video, lưu quán và mở chỉ đường”.
Bấm giờ từ khi hiện bản đồ đến khi chọn được quán. Dừng ở 3 phút nếu chưa chọn được.
Ghi mã phiên, thiết bị, số giây, quán, đúng cửa hay chưa rõ, lỗi địa chỉ, video hữu ích 1–5,
lỗi thao tác và ý kiến. Chưa mở rộng khi còn ghép sai cửa hoặc chưa có phản hồi thực.
