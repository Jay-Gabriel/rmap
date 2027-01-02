# Runbook vận hành production

Tài liệu cho issue #32: tắt máy, sao lưu, phục hồi và rollback. Mọi lệnh dưới đây dựa trên các tệp có trong repo (`infra/docker-compose.prod.yml`, `infra/nginx.prod.conf`, `infra/postgres/*.sql`, `scripts/golive-check.mjs`).

> **Trạng thái:** chưa có máy chủ, tên miền hay quyền triển khai production (issue #27). Các bước có ghi *chưa áp dụng* chỉ chạy được sau khi có máy chủ. Không tự điền tên miền, mật khẩu hay nhà cung cấp.

## 1. Thành phần production (theo `infra/docker-compose.prod.yml`)

| Dịch vụ | Image / build | Volume | Ghi chú |
| --- | --- | --- | --- |
| `postgres` | `postgis/postgis:16-3.4-alpine` | `rmap_pg_prod` → `/var/lib/postgresql/data` | SQL khởi tạo chỉ chạy với volume mới: `01_schema.sql`, `03_profiles.sql`, `04_branch_links.sql` |
| `redis` | `redis:7-alpine` | `rmap_redis_prod` → `/data` | `--appendonly yes` |
| `api` | build từ `../apps/api` | — | `env_file: .env.prod`, cổng nội bộ 4000 |
| `web` | `nginx:1.27-alpine` | `${WEB_DIST_DIR:-../apps/web/dist}` → `/usr/share/nginx/html` (ro) | Cổng `${HTTP_PORT:-80}`; nginx nghe 80 |

HTTPS chưa có trong `infra/nginx.prod.conf` (chỉ `listen 80`). Cấu hình Caddy nằm ở PR #23 (`feat/golive-prod-https`), chưa gộp — *chưa áp dụng* cho tới khi gộp.

Biến bắt buộc khi chạy: `POSTGRES_PASSWORD`, `DATABASE_URL` (compose dừng nếu thiếu). Các biến khác trong `.env.prod` — xem `infra/.env.prod.example` (không chép giá trị vào tài liệu).

## 2. Tắt và bật lại

Chạy từ thư mục gốc trên máy chủ, dùng cùng tệp compose và cùng `.env.prod`:

```sh
docker compose -f infra/docker-compose.prod.yml stop
docker compose -f infra/docker-compose.prod.yml down
docker compose -f infra/docker-compose.prod.yml up -d --wait
```

- `stop` dừng container, giữ container và volume.
- `down` xóa container và mạng, **giữ volume** (`rmap_pg_prod`, `rmap_redis_prod`). Không thêm `-v` trừ khi chủ đích xóa dữ liệu.
- `up -d --wait` chờ healthcheck của `postgres`, `redis`, `api` (theo `depends_on`).

Kiểm tra sau khi bật lại:

```sh
docker compose -f infra/docker-compose.prod.yml ps
curl -fsS http://127.0.0.1:${HTTP_PORT:-80}/health
```

## 3. Sao lưu

Volume dữ liệu: `rmap_pg_prod` (Postgres/PostGIS) và `rmap_redis_prod` (Redis AOF). Chỉ Postgres là nguồn dữ liệu cần phục hồi; Redis có thể dựng lại từ AOF hoặc bỏ trống (cache).

Sao lưu Postgres bằng `pg_dump` chạy trong container:

```sh
docker compose -f infra/docker-compose.prod.yml exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "rmap-$(date -u +%Y%m%dT%H%M%SZ).dump"
```

- `-Fc` tạo bản dump nén để dùng với `pg_restore`.
- Ghi ra file ngoài thư mục repo; kiểm tra file không rỗng (`ls -l`) và không chứa `.env`/mật khẩu.
- Tần suất và nơi lưu bản sao ngoài máy chủ: **chưa quyết định** (cần chủ vận hành chọn nơi lưu).

Sao lưu cấu hình (không gồm mật khẩu):

```sh
tar czf "rmap-config-$(date -u +%Y%m%dT%H%M%SZ).tgz" \
  infra/docker-compose.prod.yml infra/nginx.prod.conf infra/postgres
```

## 4. Phục hồi

Giả định đã có bản dump `rmap-<timestamp>.dump` từ mục 3. Khôi phục vào volume hiện tại sẽ **ghi đè dữ liệu** — cần chủ vận hành đồng ý trước.

```sh
docker compose -f infra/docker-compose.prod.yml stop api web
docker compose -f infra/docker-compose.prod.yml exec -T postgres \
  sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < rmap-<timestamp>.dump
docker compose -f infra/docker-compose.prod.yml up -d --wait
curl -fsS http://127.0.0.1:${HTTP_PORT:-80}/health
```

- `--clean --if-exists` xóa các đối tượng hiện có trước khi nạp lại; `--no-owner` tránh lỗi vai trò.
- Dừng `api`/`web` trước để không có ghi trong lúc phục hồi.
- Nếu volume hỏng hẳn: tạo volume mới (`docker volume rm rmap_pg_prod` rồi `up` để SQL khởi tạo chạy lại), sau đó chạy `pg_restore` như trên. Xóa volume là mất dữ liệu hiện tại — chỉ làm khi đã có bản dump kiểm chứng được.

Kiểm tra sau phục hồi: `/health` trả 200; chạy `scripts/golive-check.mjs` với `--api-url` trỏ vào API:

```sh
node scripts/golive-check.mjs --api-url http://127.0.0.1:${HTTP_PORT:-80}
```

(`--skip-live` bỏ qua probe catalog trực tiếp; xem `scripts/golive-check.mjs`.)

## 5. Rollback

- **Cấu hình:** trả lại bản `rmap-config-*.tgz` gần nhất, rồi `up -d --wait`.
- **Mã API:** `docker compose -f infra/docker-compose.prod.yml build api` sau khi checkout commit trước đó, rồi `up -d --wait`. Image chưa gắn thẻ phiên bản cố định trong compose (`build: ../apps/api`), nên rollback mã là build lại từ commit đã biết tốt.
- **Dữ liệu:** nếu bản mới đã ghi dữ liệu sai, phục hồi theo mục 4 từ bản dump trước thay đổi.

## 6. Việc còn mở

- Máy chủ, tên miền, HTTPS, quyền triển khai: issue #27 — *chưa áp dụng* cho tới khi có.
- Nơi lưu bản sao lưu ngoài máy chủ và tần suất: chưa quyết định.
- Chưa có bài kiểm chạy thử sao lưu → phục hồi trên môi trường thật (chưa có máy chủ).
