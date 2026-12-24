# RMap — UX Specifications (Web MVP 1)

*Phiên bản: 1.0 · Cập nhật: 23/12/2026 · Nền tảng: Expo Web (Mobile-first Web & Desktop Web)*

## 1. Nguyên tắc trải nghiệm

1. **Vào thẳng nội dung, không rào cản:** Mở link từ bio TikTok, tin nhắn hay nhóm Facebook là xem ngay bản đồ, bộ sưu tập hoặc hồ sơ chi nhánh — không ép đăng nhập, không popup cài app.
2. **Không bao giờ để nhầm chi nhánh:** Tên thương hiệu luôn đi kèm nhãn chi nhánh (`branch_label`) hoặc tên đường; tách biệt rõ ràng giữa các cơ sở cùng chuỗi.
3. **Minh bạch độ tin cậy:** Luôn tách biệt **ngày đăng video**, **ngày kiểm tra cơ sở** và trạng thái **Chưa rõ** (giờ, giá, tiện ích) — không điền đại hay ẩn thông tin thiếu.
4. **Giữ trạng thái khi đi ra ngoài:** Khi người dùng bấm sang TikTok / Google Maps rồi quay lại tab RMap, giữ nguyên khu vực, bộ lọc và ghim đang xem.
5. **Thân thiện với trình duyệt trong TikTok (in-app browser) & mạng 4G:** Không nhúng iframe TikTok nặng; khi nền bản đồ lỗi hoặc chậm, chế độ **Danh sách** vẫn dùng được ngay.

## 2. Luồng người dùng chính (User Flows)

### Luồng A — Tìm quán theo món / gần đây (M1 → M3)
1. Mở trang chủ M1 → chọn khu vực/mốc công cộng (hoặc bấm *"Gần tôi"* để xin GPS).
2. Gõ từ khóa món/đường hoặc mở bộ lọc (Giá, Mục đích, Tiện ích, Đang mở).
3. Xem kết quả đồng bộ trên **Bản đồ** hoặc **Danh sách** (có lý do gợi ý ngắn).
4. Bấm chọn 1 chi nhánh → mở **M3 Hồ sơ chi nhánh** → xem tóm tắt, mở clip gốc TikTok để đối chiếu → bấm **Chỉ đường Google Maps** / **ShopeeFood** / **Lưu**.

### Luồng B — Vào từ Bio Reviewer hoặc Link chia sẻ chi nhánh (M2/M3)
1. Từ bio TikTok → mở thẳng **M2 Trang Reviewer** → chọn bộ sưu tập → xem bản đồ/danh sách chỉ gồm quán thuộc bộ đó → mở **M3** (thẻ video của reviewer đó hiện đầu tiên).
2. Từ tin nhắn bạn bè / bình luận → mở thẳng **M3 Hồ sơ chi nhánh** → đối chiếu video & địa chỉ → bấm chỉ đường ngay.

### Luồng C — Xem lại Đã lưu & Báo sai (M1 Đã lưu / M4)
1. Tại M1, chuyển sang chế độ **Đã lưu** (lọc Thích / Quan tâm) → hệ thống đối chiếu trạng thái mới nhất từ server → chọn quán đi ăn hoặc bỏ lưu.
2. Nếu phát hiện sai chi nhánh, quán đóng cửa, clip hỏng hoặc hết ưu đãi → bấm **Báo sai** tại M3 → mở **M4** → chọn lý do + ghi chú → gửi và nhận xác nhận.

## 3. Đặc tả 4 màn hình cốt lõi (M1 – M4)

| Mã | Màn hình | Route dự kiến | Mục đích |
|---|---|---|---|
| **M1** | Bản đồ, Danh sách & Đã lưu | `/` | Tìm kiếm, lọc đa tiêu chí, chuyển Bản đồ / Danh sách / Đã lưu, xem gợi ý |
| **M2** | Trang Reviewer | `/reviewers/[slug]` | Xem kho quán và bộ sưu tập của 1 reviewer |
| **M3** | Hồ sơ Chi nhánh | `/places/[id]` | Đối chiếu chi nhánh qua clip gốc, xem tóm tắt AI đã duyệt, mở chỉ đường/ShopeeFood/TikTok |
| **M4** | Báo sai | Modal / Sheet từ M3 | Báo nhầm chi nhánh, đóng cửa, đổi giá/tên hoặc clip lỗi |

### 3.1. Wireframe M1 — Bản đồ, Danh sách & Đã lưu

```text
+----------------------------------------------------------+
| RMAP   [Khu vực: Quận 1 v]   [Gần tôi]   [Đã lưu (3)]    |
+----------------------------------------------------------+
| [🔍 Tìm món, tên quán, đường, không gian...            ] |
| [Bộ lọc (2)] [Đang mở] [< 100k] [Học/Làm việc] [Điều hòa]|
+----------------------------------------------------------+
| Hiển thị 12 chi nhánh · Cách mốc Quận 1  [Bản đồ|Danh sách]
+----------------------------------------------------------+
|  (Chế độ Danh sách — hoặc Bottom Sheet trên Bản đồ)      |
|                                                          |
|  [Ảnh bìa]  Hiên Nắng · Bờ Kênh                 [♡] [★]  |
|             Cà phê · ~45k–75k · Đang mở · 650m           |
|             2 video · 2 reviewer                         |
|             Lý do: Gần mốc bạn chọn · Có điều hòa        |
|                                                          |
|  [Ảnh bìa]  Hiên Nắng · Sân Gạch                [♡] [★]  |
|             Cà phê · Chưa rõ giá · Chưa rõ giờ · 1.4km   |
|             1 video · 1 reviewer                         |
+----------------------------------------------------------+
```

- **Bộ lọc chi tiết (Drawer/Modal):**
  - **Khoảng cách / Khu vực:** 1 km, 2 km, 3 km, 5 km (khi có GPS hoặc mốc).
  - **Ngân sách (VND):** Chọn trần giá (ví dụ ≤50k, ≤100k, ≤200k).
  - **Mục đích (chọn nhiều - OR):** Hẹn hò, Học/làm việc, Tụ tập, Chụp ảnh, Gia đình, Nhậu đêm.
  - **Tiện ích (chọn nhiều - AND):** Bãi đỗ ô tô, Điều hòa, Chỗ chơi trẻ em, Thú cưng.
  - **Trạng thái:** Chỉ hiện quán đang mở cửa.
  - Có nút *"Xóa bộ lọc"* và *"Áp dụng (N quán)"*.
- **Chế độ Đã lưu (trong M1):**
  - Chuyển nhanh giữa `Tất cả`, `Thích (★)`, `Quan tâm (♡)`.
  - Hiện ghi chú nhỏ *"Danh sách được lưu trên thiết bị này"*.
  - Có thanh hoàn tác (*Undo*) trong 5 giây khi vừa bỏ lưu.
- **Responsive:**
  - **Mobile Web (< 768px):** Bản đồ chiếm nửa trên hoặc toàn màn hình + nút chuyển nhanh `Bản đồ | Danh sách` (không trộn thao tác quẹt ngang với thao tác kéo bản đồ; luôn có nút bấm thay quẹt).
  - **Desktop Web (≥ 768px):** Chia 2 cột — trái là danh sách + bộ lọc, phải là bản đồ Leaflet tương tác đồng bộ.

### 3.2. Wireframe M2 — Trang Reviewer

```text
+----------------------------------------------------------+
| ← Quay lại bản đồ                                        |
| MÂY ĐI CHƠI · TP.HCM                                     |
| @maydichoi · 6 chi nhánh đã review                       |
| [Xem tất cả trên bản đồ]                                 |
+----------------------------------------------------------+
| Bộ sưu tập                                               |
|  ┌────────────────────────────────────────────────────┐  |
|  │ Cà phê làm việc yên tĩnh                  2 quán → │  |
|  └────────────────────────────────────────────────────┘  |
|  ┌────────────────────────────────────────────────────┐  |
|  │ Quán ăn trưa quanh Quận 1                 4 quán → │  |
|  └────────────────────────────────────────────────────┘  |
+----------------------------------------------------------+
```

### 3.3. Wireframe M3 — Hồ sơ Chi nhánh

```text
+----------------------------------------------------------+
| ← Quay lại                                   [♡] [★] [↗] |
+----------------------------------------------------------+
| [Ảnh bìa đã duyệt — hoặc thẻ chữ nếu chưa có ảnh]        |
|                                                          |
| HIÊN NẮNG · BỜ KÊNH                                      |
| Cà phê · 123 Đường X, Phường Y, Quận 1                   |
| [Sao chép địa chỉ] · Kiểm tra lần cuối: 20/12/2026       |
|                                                          |
| Giờ mở cửa: 07:30 – 22:00 (Đang mở)                      |
| Giá tham khảo: 45.000đ – 75.000đ / đồ uống               |
| ⚠ Giá trong clip có thể đã thay đổi.                     |
|                                                          |
| Tóm tắt (đã kiểm duyệt):                                 |
| "Quán sáng, nhiều bàn sát cửa sổ, nổi bật cà phê muối."  |
| Nhãn: [Học/Làm việc] [Điều hòa ✓] [Bãi ô tô: Chưa rõ]    |
+----------------------------------------------------------+
| VIDEO REVIEW (2 video · 2 reviewer)                      |
|  • Mây đi chơi · Đăng 10/2026                            |
|    "Bàn sát cửa sổ, cà phê muối ít ngọt" [Xem TikTok ↗]  |
|  • An ghé qua · Đăng 11/2026                             |
|    "Lối vào giàn cây dễ nhận biết"       [Xem TikTok ↗]  |
+----------------------------------------------------------+
| [Chỉ đường Google Maps]  [Mở ShopeeFood]   [Báo sai]     |
+----------------------------------------------------------+
```

### 3.4. Wireframe M4 — Form Báo sai

```text
+----------------------------------------------------------+
| BÁO SAI · HIÊN NẮNG · BỜ KÊNH                        [✕] |
+----------------------------------------------------------+
| Chọn vấn đề bạn gặp:                                     |
|  ( ) Nhầm chi nhánh / Sai địa chỉ                        |
|  ( ) Quán đã đóng cửa / Tạm ngừng                        |
|  ( ) Đổi tên hoặc hết khuyến mãi / sai giá               |
|  ( ) Video TikTok lỗi / không mở được                    |
|  ( ) Khác                                                |
|                                                          |
| Ghi chú thêm (không bắt buộc):                           |
| [______________________________________________________] |
|                                                          |
|                        [Hủy]       [Gửi báo sai]         |
+----------------------------------------------------------+
```

## 4. Xử lý các trạng thái đặc biệt (Edge Cases)

| Tình huống | Cách hiển thị & hành vi |
|---|---|
| **Bộ lọc trả rỗng** | Giữ nguyên bộ lọc đang chọn, hiện *"Chưa có quán phù hợp trong khu vực này"*, liệt kê chip bộ lọc để bấm bỏ từng điều kiện hoặc nút mở rộng bán kính. Không tự động bỏ tiện ích hay nới giá. |
| **Từ chối GPS / lỗi vị trí** | Không chặn màn hình; hiện gợi ý chọn khu vực/mốc công cộng và ghi khoảng cách là *"cách mốc đã chọn"*. |
| **Lỗi tải nền bản đồ (OSM/Leaflet)** | Hiển thị thông báo nhỏ trên khung bản đồ và tự chuyển/ưu tiên chế độ **Danh sách** để người dùng vẫn xem và chỉ đường bình thường. |
| **Đang tải (kể cả cold start API)** | Hiện skeleton danh sách, không khóa thao tác chuyển bộ lọc; nếu tải >5 giây hiện dòng trấn an *"Đang đánh thức máy chủ thử nghiệm..."*. |
| **Mất mạng (Offline)** | M1 Đã lưu vẫn xem được danh sách cục bộ kèm banner *"Bạn đang ngoại tuyến — thông tin có thể chưa cập nhật"*; khóa nút chỉ đường cho quán chưa xác minh; báo sai cho phép gửi lại bằng cùng `request_id`. |
| **Quán bị tạm ẩn / hết clip** | Trong Đã lưu hiển thị *"Không còn khả dụng"*, ẩn nội dung đã gỡ và ẩn nút chỉ đường. Truy cập link trực tiếp trả trạng thái không còn khả dụng kèm nút quay về bản đồ. |
| **Nghi sai địa chỉ / đang kiểm tra báo sai** | Tạm ẩn nút **Chỉ đường Google Maps** kèm ghi chú *"Đang xác minh lại địa chỉ"*; nếu chỉ báo hết khuyến mãi thì hiện cảnh báo giá và vẫn giữ nút chỉ đường. |
| **Trình duyệt chặn `localStorage`** | Thông báo giới hạn và dùng bộ nhớ tạm trong phiên hiện tại (in-memory fallback), không làm vỡ trang. |

## 5. Kịch bản kiểm thử thực tế (Tuần 4)

- **Thiết bị bắt buộc kiểm tra:** Chrome Android, Safari iOS, in-app browser của TikTok, trình duyệt Desktop (Chrome/Safari).
- **Test có đối chứng (8–10 người):** Luân phiên 3 đề (thương hiệu có nhiều chi nhánh) giữa **Web RMap** và **Cách tìm cũ** (đảo thứ tự và địa điểm). Đo: (1) chọn đúng chi nhánh ngay lần đầu, (2) thời gian ở các cặp cùng đúng, (3) các câu hỏi/vướng mắc phát sinh.
- **Test tự do (40–50 người):** Gắn UTM theo nguồn (bio reviewer, tin nhắn, nhóm cộng đồng, Threads), đo tỷ lệ mở hồ sơ quán, tỷ lệ bấm video/chỉ đường và tỷ lệ tự quay lại sau 7 ngày.

## Cập nhật trang cá nhân và khu quản lý

M2 có header riêng, ảnh bìa, avatar, giới thiệu, ba thống kê mở ba tab tương ứng. Tổng quan hiển thị mỗi bộ một lần và các clip mới. Bấm bộ mở M1 theo đúng tác giả và chủ đề. M3 ưu tiên clip của tác giả đã chọn, tách sao chép địa chỉ khỏi chia sẻ liên kết.
Khu quản lý tách khỏi trang khách, có menu thu gọn trên mobile. Khi thay ảnh từ máy hoặc URL phải xác nhận quyền sử dụng và xem trước. Video chỉ cần link gốc, chi nhánh và ghi chú tùy chọn. Không nhập thời lượng. Admin đối chiếu ngày đăng.
