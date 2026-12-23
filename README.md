# RMap

Bản đồ tìm và xác minh địa điểm ăn uống / cà phê theo video review tại TP.HCM.

## Mục tiêu MVP 1 (4 tuần · Web-first)

- Tập trung bản **Web MVP 1** bằng **Expo Web** (sẵn sàng mở rộng sang App ở MVP 2).
- Backend dùng chung **Node.js + TypeScript + Express**, **PostgreSQL + PostGIS**, **Redis**, **OpenTelemetry** và **k3d/Helm** trên local.
- Chuẩn hóa dữ liệu khu vực thử nghiệm (20–25 cơ sở thật) có hỗ trợ **AI tóm tắt thông tin quán & gợi ý gắn nhãn bộ lọc** (có bước duyệt thủ công trước khi công khai).

## Cấu trúc thư mục dự kiến

```text
rmap/
├── docs/            # Product Brief, PRD, UX Specs, Database & API Design
├── apps/
│   ├── web/         # Expo Router + React Native Web (M1–M4)
│   └── api/         # Node.js / TypeScript / Express API + PostGIS + Redis
├── packages/
│   └── shared/      # Kiểu dữ liệu & schema dùng chung Web/API
├── infra/           # Docker Compose, OpenTelemetry/Jaeger, k3d/Helm
└── scripts/         # Pipeline nhập/chuẩn hóa dữ liệu & AI tóm tắt/nhãn
```

## Lộ trình 4 tuần

- **Tuần 1:** Chốt tài liệu sản phẩm (Brief, PRD, UX Specs), dựng khung Expo Web (dữ liệu mẫu), dựng Docker Compose (Node.js, Postgres/PostGIS, Redis) & thiết kế database.
- **Tuần 2:** Chuẩn hóa dữ liệu địa điểm thật + AI tóm tắt & gắn nhãn bộ lọc, hoàn thiện API MVP 1, tracking hành vi người dùng & deploy BE lên cloud.
- **Tuần 3:** Nối Web với API thật, Đã lưu (`localStorage`), điều hướng Google Maps/ShopeeFood/TikTok, tích hợp Redis cache + OpenTelemetry tracing + k3d/Helm local, Go live Web MVP 1 lên cloud.
- **Tuần 4:** Test người dùng thật (mobile & desktop), phân tích tracking, sửa lỗi, tổng hợp feedback & lên kế hoạch MVP 2.
