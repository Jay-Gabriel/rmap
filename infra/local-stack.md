# RMap trên máy cá nhân

Node 22, npm và Docker Compose v2 trở lên. Chạy từ thư mục gốc. Đặt
`RMAP_LOCAL_PASSWORD` (16–128 ký tự chữ ASCII, số, dấu gạch dưới hoặc gạch ngang) trong shell và giữ cùng mật khẩu khi dùng
lại volume. Không đưa mật khẩu vào Git. Có thể tạo lần đầu bằng
`export RMAP_LOCAL_PASSWORD="$(openssl rand -hex 24)"`.

```sh
docker compose -f infra/compose.local.yml up -d --wait
(cd apps/api && npm install --no-package-lock && npm run build)
(cd apps/web && npm install --no-package-lock && EXPO_BASE_URL='' EXPO_PUBLIC_API_URL=/v1 npm run build)
node apps/api/tools/local-stack.mjs
```

Mở http://127.0.0.1:18086 và kiểm tra /health. Web và API cùng cổng.
PostGIS ở 127.0.0.1:15439 và Redis ở 127.0.0.1:16389. Danh mục ban đầu
trống. Bản này tắt tài khoản mẫu, đăng nhập Google, email và kho ảnh ngoài.
Dùng môi trường thử riêng trong CI cho dữ liệu giả và luồng chủ quán.

Trước khi nhập dữ liệu, có thể chạy `node apps/api/tests/local-stack.mjs`
thay cho lệnh khởi động cuối. Bài kiểm cần cổng 18086 trống và DB mới.
Nó kiểm tra kết nối, dữ liệu trống, API, trang web và khởi động lại hai lần.
Nếu đổi mật khẩu sau khi tạo volume, cần đồng bộ mật khẩu PostgreSQL trước.

Dừng web bằng Ctrl+C rồi chạy `docker compose -f infra/compose.local.yml down`.
Lệnh này giữ volume. Các SQL khởi tạo chỉ chạy với volume mới. Bộ cấu hình
này độc lập với `infra/docker-compose.yml` chứa dữ liệu demo.
