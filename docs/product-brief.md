# RMap — Product Brief (MVP 1)

*Phiên bản: 1.0 · Cập nhật: 23/12/2026 · Quy mô: 1 người · Thời gian: 4 tuần · Địa bàn: TP.HCM · Ngân sách tiền mặt: 0 đồng*

## 1. Tóm tắt sản phẩm

**RMap** là bản đồ web giúp người xem video review đồ ăn và cà phê tại TP.HCM **tìm đúng chi nhánh xuất hiện trong clip**, lọc quán theo nhu cầu thực tế và mở thẳng chỉ đường trước khi lên đường.

Thay vì để người dùng tự đoán địa chỉ giữa nhiều cơ sở cùng tên hoặc lục lại kho clip đã lưu trên TikTok, RMap đặt **link video gốc** cạnh **hồ sơ từng chi nhánh riêng biệt** (`place_id` bất biến), kèm địa chỉ đã đối chiếu, ngày kiểm tra gần nhất và nút mở Google Maps / ShopeeFood / TikTok.

## 2. Vấn đề & Bằng chứng hiện có

Khảo sát nhanh 12 người quen (18–26 tuổi, chủ yếu đi ăn uống tại TP.HCM, mẫu thuận tiện) cho thấy **7/12 người** gặp ít nhất một trong ba vấn đề ở bước tra cứu quán từ video:

| Vấn đề | Số người / 12 | Ví dụ hành vi |
|---|---:|---|
| Xác định đúng chi nhánh trong clip | 4/12 | Ghim TikTok dẫn sai địa chỉ, nhầm chi nhánh của chuỗi, tên trên clip lệch tên Maps |
| Tìm lại quán khi quên tên (chỉ nhớ món/khu vực) | 2/12 | Lưu trên 100 clip lẫn nhiều chủ đề, tìm lại ra quá nhiều kết quả nên bỏ cuộc |
| Thông tin cũ không còn dùng được | 3/12 | Quán đã đóng cửa hoặc giá khuyến mãi khai trương trong clip đã hết hạn |

**Giới hạn của lời hứa:** RMap chỉ giúp tìm lại đúng quán cũ nếu đúng chi nhánh đó có trong danh mục. Nếu người dùng chọn một quán tương tự trong khu vực, kết quả đó được ghi riêng là **khám phá quán mới**, không tính là tìm lại quán cũ.

## 3. Chiến lược MVP 1 (4 tuần · Web-first)

- **Tập trung bản Web trước:** Xây dựng bằng **Expo Web (Expo Router + React Native Web)** để người xem mở trực tiếp từ bio TikTok, tin nhắn hoặc cộng đồng mà **không cần cài app hay đăng nhập**, đồng thời giữ sẵn nền tảng mở rộng sang App ở MVP 2.
- **Backend & Hạ tầng chuẩn hóa:** Một API Node.js/TypeScript/Express, PostgreSQL + PostGIS (Supabase), Redis cache, OpenTelemetry tracing, và k3d/Helm trên môi trường local.
- **Dữ liệu kiểm chứng + AI hỗ trợ biên tập:** Trong mẫu 1.358 điểm ăn uống từ OpenStreetMap quanh trung tâm TP.HCM, chỉ 130 điểm (9,57%) có đủ tên + số nhà + đường + giờ mở cửa và 0 điểm có ảnh. Vì vậy MVP 1 chuẩn hóa **20–25 cơ sở thật** trong một khu vực bán kính 2–3 km, sử dụng **AI tóm tắt thông tin quán và gợi ý nhãn bộ lọc** ở bước biên tập (luôn có người duyệt trước khi công khai).

## 4. Nhóm người dùng mục tiêu

| Vai trò | Nhu cầu chính | Dấu hiệu cần kiểm chứng |
|---|---|---|
| **Người xem đang chốt quán** | Phân vân giữa nhiều chi nhánh cùng thương hiệu, sợ đi nhầm hoặc quán đóng cửa | Chọn đúng chi nhánh ngay lần đầu; tự mở lại khi có dịp đi ăn khác |
| **Người tìm quán theo món / khu vực** | Quên tên quán hoặc muốn xem quanh mình có quán nào có video review thật | Lọc ra được quán phù hợp trên bản đồ/danh sách dù từ chối GPS |
| **Reviewer địa phương** | Gom các clip đã quay thành bản đồ cá nhân, vẫn kéo lượt xem về bài TikTok gốc | Tự chia sẻ link bộ sưu tập cho khán giả, tiếp tục dùng hoặc gửi thêm clip |

## 5. Lộ trình 4 tuần & Sản phẩm bàn giao

**Sản phẩm bàn giao:** Bộ tài liệu sản phẩm (`docs/`), mã nguồn hoàn chỉnh (Web + API + Infra + AI pipeline), và bản Web MVP 1 hoạt động công khai trên cloud.

| Tuần | Mục tiêu chính | Đầu ra cụ thể |
|---|---|---|
| **Tuần 1** | Chốt tài liệu sản phẩm, dựng UI Web & nền tảng BE | Product Brief, PRD, UX Specs; khung Expo Web (M1–M4) chạy dữ liệu mẫu (5–10 quán); Docker Compose (Node.js, Postgres/PostGIS, Redis) & thiết kế DB |
| **Tuần 2** | Implement BE MVP 1, dữ liệu thật & AI | Dữ liệu chuẩn hóa 20–25 quán thật; tính năng AI tóm tắt thông tin quán & gợi ý nhãn lọc; hoàn thiện 6 API + tracking hành vi; deploy BE lên cloud |
| **Tuần 3** | Hoàn thiện Web MVP 1 & Go live | Nối Web với API thật, Đã lưu (`localStorage`), điều hướng Google Maps / ShopeeFood / TikTok, xử lý lỗi; Redis cache + OpenTelemetry + k3d/Helm local; Go live Web MVP 1 trên cloud |
| **Tuần 4** | Test thực tế & hoàn thiện theo feedback | Người dùng thật test trên điện thoại & máy tính; phân tích dữ liệu tracking; sửa lỗi, tổng hợp feedback và chốt kế hoạch MVP 2 (App + scale BE) |

## 6. Tiêu chí hoàn thành & Ra quyết định sau Tuần 4

- **Hoàn thành kỹ thuật:** Bản Web MVP 1 chạy HTTPS công khai; người dùng không cần đăng nhập vẫn tìm, lọc, nhận gợi ý, lưu, xem chi tiết, mở đúng đích Google Maps/ShopeeFood/TikTok và gửi báo sai; hệ thống tracking ghi nhận được hành vi thực tế; chạy được demo Redis + OpenTelemetry + k3d/Helm trên local.
- **Đo lường người dùng (tách nhóm có hướng dẫn và nhóm tự tìm đến):**
  - Mục tiêu 8–10 người test có đối chứng (Web RMap vs cách tìm cũ trên cùng đề).
  - Mục tiêu 40–50 người dùng tự do mở web qua reviewer / cộng đồng địa phương.
  - Mốc chẩn đoán nội bộ: ≥60% người vào bản đồ/bộ sưu tập mở ít nhất 1 hồ sơ quán; ≥25% lượt xem hồ sơ bấm video hoặc chỉ đường; ≥15% tự quay lại trong 7 ngày; công bảo trì ≤2 giờ/tuần.
- **Quyết định lên MVP 2:** Tiếp tục mở rộng sang App và scale BE nếu người dùng chọn đúng chi nhánh tốt hơn (hoặc ngang bằng nhưng nhanh hơn), có người tự dùng lại và có kênh phân phối hoạt động. Nếu chỉ bộ sưu tập reviewer hiệu quả thì thu hẹp phạm vi; nếu ghim Maps sẵn có luôn tốt hơn thì dừng đầu tư luồng hiện tại.
