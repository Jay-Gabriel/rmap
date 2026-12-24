# RMap — Product Requirements Document (PRD · MVP 1)

*Phiên bản: 1.0 · Cập nhật: 23/12/2026 · Phạm vi: Web MVP 1 (Expo Web) + Shared Backend + AI Data Pipeline*

## 1. Phạm vi MVP 1

### Trong phạm vi (In-scope)
- **Web MVP 1** dựng bằng Expo Router + React Native Web, tối ưu cho trình duyệt di động (Chrome Android, Safari iOS, in-app browser TikTok) và máy tính.
- **4 màn hình cốt lõi:** Bản đồ & Danh sách + Đã lưu (M1), Trang Reviewer & Bộ sưu tập (M2), Hồ sơ Chi nhánh (M3), Form Báo sai (M4).
- **Tìm gần đây, bộ lọc đa tiêu chí, gợi ý có giải thích** (cho cả người mới và người đã lưu quán).
- **Lưu danh sách cá nhân trên thiết bị** (`localStorage`: Thích / Quan tâm) không cần đăng nhập.
- **Điều hướng sang ứng dụng ngoài:** Google Maps URLs, ShopeeFood (khi có URL đã xác minh), TikTok (link bài gốc).
- **AI hỗ trợ chuẩn hóa dữ liệu (Tuần 2):** Tóm tắt thông tin quán từ nguồn được phép dùng và gợi ý nhãn bộ lọc (món, mục đích, đặc điểm) ở bước biên tập — bắt buộc người quản trị duyệt trước khi xuất bản.
- **Hệ thống tracking hành vi** (chỉ ghi khi người dùng đồng ý, tách nhóm test có hướng dẫn và người dùng tự do).
- **Hạ tầng:** API Node.js/TypeScript/Express, PostgreSQL + PostGIS, Redis cache, OpenTelemetry + Jaeger, k3d/Helm local, deploy Web & API HTTPS lên cloud.

### Ngoài phạm vi (Out-of-scope cho MVP 1)
- Ứng dụng di động native / Expo Go / phát hành App Store & Google Play (dời sang **MVP 2**).
- Đăng nhập Google / tài khoản người xem, đồng bộ danh sách lưu giữa nhiều thiết bị.
- Top trending, bảng xếp hạng theo lượt xem, bình chọn nhóm.
- Smart Keyword Tags tự động sinh thẳng lên giao diện công khai từ review chưa duyệt.
- Thu thập video tự động từ TikTok.

## 2. Phân quyền

| Vai trò | Quyền trong MVP 1 |
|---|---|
| **Người xem (Guest)** | Đọc dữ liệu đã xuất bản, tìm/lọc, lưu trên trình duyệt, mở link ngoài, gửi báo sai. Không cần đăng nhập. |
| **Reviewer** | Quản lý hồ sơ được giao, bộ sưu tập và clip của mình qua bản nháp chờ duyệt. |
| **Chủ quán** | Đề xuất tạo, sửa, tạm đóng và gỡ chi nhánh được giao. Không có quyền xóa review bất lợi. |
| **Quản trị viên (Admin)** | Nhập/chuẩn hóa dữ liệu, chạy công cụ AI tóm tắt & gắn nhãn, duyệt xuất bản, tạm ẩn chỉ đường hoặc gỡ clip, xử lý `reports`. |

## 3. Yêu cầu chức năng (F1 – F7)

### F1 — Trang Reviewer & Bộ sưu tập
- Mở trực tiếp từ đường dẫn chia sẻ (`/reviewers/{slug}`), hiển thị tên reviewer, khu vực, danh sách bộ sưu tập theo chủ đề và tổng số cơ sở **duy nhất** (không đếm trùng khi 1 quán thuộc nhiều bộ).
- Chọn bộ sưu tập nào thì bản đồ/danh sách chỉ hiển thị các cơ sở thuộc bộ đó và còn ít nhất 1 thẻ video hợp lệ của chính reviewer đó.
- Bộ sưu tập bị ẩn không hiển thị; bộ trống gợi ý chuyển sang bộ khác.

### F2 — Hồ sơ chi nhánh & Gắn video đúng cơ sở
- Đơn vị dữ liệu cốt lõi là **một chi nhánh thực tế** có `place_id` nội bộ bất biến (tách riêng với tên thương hiệu và ID ngoài có thể thay đổi).
- Hai chi nhánh cùng thương hiệu (kể cả trên cùng một tuyến đường) phải hiển thị tách biệt với `branch_label` và địa chỉ phân biệt rõ.
- Mỗi thẻ video chuẩn hóa theo `video_key` (mã bài TikTok); mỗi cặp `(place_id, video_key)` là duy nhất để chống trùng.
- **Điều kiện công khai một cơ sở:** Có tên, địa chỉ phân biệt được, tọa độ & đích chỉ đường đã đối chiếu, ngày kiểm tra (`verified_at`), trạng thái `published`, và **ít nhất 1 thẻ video hợp lệ**. Khi gỡ thẻ cuối cùng, cơ sở tự ẩn khỏi kết quả tìm kiếm/bản đồ công khai nhưng giữ `place_id` để danh sách đã lưu báo trạng thái phù hợp.

### F3 — Tìm gần đây & Bộ lọc nâng cao
- **Vị trí:** Chỉ xin quyền GPS khi người dùng bấm *"Gần tôi"* (yêu cầu HTTPS). Nếu từ chối GPS, hết thời gian chờ hoặc sai số lớn → cho chọn khu vực/mốc công cộng và hiển thị khoảng cách là *"cách mốc đã chọn"*.
- **Truy vấn không gian:** PostGIS `geography(Point, 4326)` có chỉ mục GiST; lọc bán kính bằng `ST_DWithin` và sắp xếp khoảng cách bằng `ST_Distance` (chú ý thứ tự `ST_MakePoint(lng, lat)`).
- **Bộ lọc:**
  1. **Từ khóa:** Tìm theo món, tên quán, tên cũ (`aliases`), đường, khu vực; hỗ trợ có dấu và không dấu (xử lý riêng `Đ/đ`).
  2. **Khoảng giá (VND):** Chuẩn hóa theo đơn vị (món / đồ uống / người). Lọc theo trần giá chỉ khớp quán có ít nhất 1 mức giá còn hiệu lực nằm trong ngân sách; giá chưa biết không bị coi là `0`; khuyến mãi hết hạn không dùng cho lọc giá hiện tại.
  3. **Mục đích:** Nhãn đã duyệt (hẹn hò, học/làm việc, tụ tập, chụp ảnh, gia đình, nhậu đêm). Chọn nhiều mục đích → khớp ít nhất 1 (OR).
  4. **Tiện ích (3 trạng thái: `yes` / `no` / `unknown`):** Bãi đỗ ô tô, điều hòa, chỗ chơi trẻ em, cho mang thú cưng. Chọn nhiều tiện ích → phải thỏa **tất cả** (AND); quán có trạng thái `unknown` không được tự coi là `yes`.
  5. **Đang mở cửa:** Tính theo múi giờ `Asia/Ho_Chi_Minh`, ưu tiên ngoại lệ ngày nghỉ hơn lịch tuần, xử lý đúng ca qua nửa đêm (ví dụ 18:00–02:00 vẫn đang mở lúc 01:00 hôm sau). Quán thiếu giờ hiển thị *"Chưa rõ giờ"* và không gắn nhãn *"Đang mở"*.
- **Tính nhất quán:** Bản đồ và danh sách luôn dùng chung một tập kết quả `place_id`. Khi người dùng đổi bộ lọc nhanh trên mạng chậm, phản hồi cũ không được ghi đè phản hồi mới.

### F4 — Gợi ý quán (Người mới & Người đã dùng)
- **Người mới (chưa có lịch sử lưu):** Chỉ lấy quán đã duyệt, thỏa bộ lọc bắt buộc. Xếp hạng theo: (1) khoảng cách đến vị trí/mốc đã chọn, (2) mức độ khớp nhãn vừa chọn, (3) độ mới của `verified_at`. Ở mục gợi ý, ưu tiên đa dạng thương hiệu ở top đầu (tối đa 1 chi nhánh/thương hiệu ở các vị trí đầu trừ khi người dùng tìm đúng tên thương hiệu).
- **Người đã dùng (có danh sách Đã lưu trên trình duyệt):** Tính trọng số sở thích từ nhãn món/mục đích của các quán đã lưu (*Thích* có trọng số cao hơn *Quan tâm*) để tăng ưu tiên cho ứng viên phù hợp trong tập đã lọc. Bỏ lưu thì tính lại ngay. Sở thích cũ không được lấn át bộ lọc hiện tại.
- **Giải thích được:** Mỗi thẻ gợi ý hiển thị lý do ngắn từ dữ liệu thật (ví dụ: *"Gần mốc bạn chọn · Có điều hòa đã xác minh"*). Không dùng Top trending ẩn.

### F5 — Hồ sơ chi nhánh & Điều hướng ứng dụng ngoài
- Hiển thị: tên quán, nhãn chi nhánh, địa chỉ chuẩn, tóm tắt ngắn (đã duyệt), khoảng giá tham khảo + ghi chú *"Giá trong clip có thể đã thay đổi"*, ngày kiểm tra (`verified_at`), danh sách thẻ video (tác giả, ngày đăng, ghi chú món/góc ngồi). Nếu vào từ trang reviewer nào, đưa thẻ của reviewer đó lên đầu.
- **3 nút điều hướng ngoài (chỉ mở link HTTPS đã duyệt, giữ bộ lọc khi quay lại):**
  1. **Chỉ đường (Google Maps):** Dùng Google Maps URLs (`api=1`, `destination` đã encode, kèm `destination_place_id` nếu đã xác minh). Nếu cơ sở đang bị tạm khóa chỉ đường (nghi sai địa chỉ/đóng cửa) → ẩn nút và thông báo.
  2. **Mở ShopeeFood:** Chỉ hiện khi có URL HTTPS công khai đã xác nhận đúng chi nhánh; không tự đoán URL từ ID.
  3. **Xem trên TikTok:** Dẫn thẳng về URL bài gốc của tác giả, không nhúng iframe nặng và không thay bằng trang hashtag.
- Hỗ trợ nút **Sao chép địa chỉ** và **Sao chép liên kết chi nhánh**.

### F6 — Đã lưu (`localStorage`) & Báo sai
- **Đã lưu:** Mỗi `place_id` có 1 trạng thái (`liked` = Thích, hoặc `interested` = Quan tâm). Thao tác trùng không tạo bản ghi lặp; hỗ trợ đổi trạng thái, bỏ lưu và hoàn tác nhanh. Ghi chú rõ *"Lưu trên thiết bị này"*.
- Khi mở tab **Đã lưu**, client gọi `POST /v1/places/resolve` để kiểm tra trạng thái mới nhất của các `place_id` đã lưu: quán đã ẩn/hết clip hiện *"Không còn khả dụng"*; khi mất mạng hiện dữ liệu lưu cục bộ kèm cảnh báo chưa cập nhật và không dùng địa chỉ chưa xác minh để chỉ đường.
- **Báo sai:** Chọn lý do (`wrong_branch`, `closed`, `price_or_name_changed`, `broken_video`, `other`) + ghi chú tùy chọn. Gửi kèm `request_id` (UUID) để chống tạo trùng khi mạng chập chờn và giới hạn tần suất (rate limit). Báo sai không tự động ẩn quán ngay mà vào hàng chờ duyệt quản trị (mục tiêu xử lý trong 24h).

### F7 — Chuẩn hóa dữ liệu & AI tóm tắt, gắn nhãn bộ lọc (Tuần 2)
- **Pipeline nhập dữ liệu:** Nguồn (OSM BBBike/Geofabrik, reviewer, quán) → bảng tạm → chuẩn hóa tên/địa chỉ/mã địa bàn → phát hiện ứng viên trùng (dựa trên địa chỉ + tọa độ, không gộp chỉ vì trùng tên) → duyệt thủ công → xuất bản. Nhập lặp an toàn bằng `ON CONFLICT`.
- **Tính năng AI biên tập:**
  - Đầu vào: Chỉ sử dụng văn bản/mô tả có quyền sử dụng (ghi chú reviewer, mô tả chính thức của quán, metadata đã đối chiếu); lưu nguồn và ngày lấy.
  - Đầu ra (trạng thái `draft`, chờ duyệt): (1) 1–2 câu tóm tắt ngắn gọn về quán/món nổi bật/không gian, (2) danh sách gợi ý nhãn bộ lọc (`cuisine_tags`, `purpose_tags`) kèm căn cứ trích dẫn từ văn bản đầu vào.
  - **Ràng buộc an toàn:** AI **không được tự bịa** giá, giờ mở cửa, địa chỉ, hay suy diễn tiện ích (bãi ô tô, thú cưng, điều hòa) nếu văn bản nguồn không nêu rõ. Không gửi dữ liệu cá nhân người dùng lên model bên ngoài. Ưu tiên model cục bộ (Ollama / Qwen3) hoặc Gemini 2.5 Flash-Lite khi cần và được phép.

## 4. Hợp đồng API MVP 1 (6 endpoints cốt lõi)

| Endpoint | Mục đích | Xử lý lỗi & biên |
|---|---|---|
| `POST /v1/places/search` | Tìm theo tọa độ/mốc, bán kính, bộ lọc, sở thích cục bộ; trả tập `place_id`, khoảng cách, lý do gợi ý, số trường chưa rõ | Từ chối tọa độ sai, giá âm, khoảng giá đảo; mất Redis fallback thẳng PostGIS |
| `GET /v1/places/:id` | Lấy hồ sơ đầy đủ của chi nhánh, thẻ video công khai, trạng thái xác minh & link ngoài hợp lệ | Trả 404 nếu `draft`/`hidden`; không tự redirect sang chi nhánh khác cùng tên |
| `GET /v1/reviewers/:slug` | Lấy thông tin reviewer, bộ sưu tập công khai và số cơ sở duy nhất | Ẩn bộ hết quyền, loại trùng cơ sở |
| `POST /v1/places/resolve` | Xác minh trạng thái hiện tại của danh sách `place_id` đang lưu trong `localStorage` | Giới hạn tối đa 50 ID/lần; không log toàn bộ danh sách cá nhân |
| `POST /v1/reports` | Ghi nhận báo sai từ người dùng | Idempotent theo `request_id`; có rate limit; trả mã xác nhận |
| `POST /v1/events` | Ghi nhận sự kiện tracking hành vi (page view, filter, open place, click Maps/ShopeeFood/TikTok, copy link, save) | Chỉ ghi khi có consent; lỗi tracking không làm hỏng trải nghiệm chính |

## 5. Yêu cầu phi chức năng, Hạ tầng & Quyền riêng tư

- **Hiệu năng & Khả năng phục hồi:** Cache dữ liệu công khai bằng Redis (có TTL và xóa cache khi cập nhật dữ liệu); mất Redis hệ thống vẫn trả kết quả từ PostgreSQL. Đo riêng thời gian cold start nếu backend dùng gói cloud miễn phí (Render Free).
- **Observability & K8s local:** Tích hợp OpenTelemetry → Collector → Jaeger để trace request qua API → Redis → PostgreSQL. Đóng gói chạy thử local bằng `k3d` + `Helm` (readiness/liveness probe, không lưu secrets vào chart/git).
- **Bảo mật & Quyền riêng tư:** Bật RLS trên Supabase nếu có truy cập trực tiếp; khóa quản trị chỉ giữ phía server; CORS giới hạn đúng domain Web. **Tuyệt đối không ghi** tọa độ GPS chính xác, tham số SQL, token hoặc nội dung báo sai vào log/trace/cache dùng chung. Không lưu lịch sử di chuyển; tuân thủ nguyên tắc bảo vệ dữ liệu cá nhân theo Luật 91/2025/QH15.

## Tự quản có kiểm duyệt

Admin mời email Google và cấp quyền từng hồ sơ hoặc chi nhánh. Đối tác lưu nháp, xem trước và gửi duyệt. Admin khác người gửi kiểm tra nguồn, quyền ảnh, chi nhánh và ngày đăng clip trước khi duyệt. Từ chối phải có lý do. Bản công khai giữ nguyên trong lúc chờ. Khi có thay đổi đồng thời, bản cũ phải được đối chiếu lại. Lưu lịch sử từng quyết định.
