# Danh sách Asset cần bổ sung cho Bản đồ RMap Toàn Việt Nam

*Cập nhật: 24/12/2026 · Đối chiếu trực tiếp với 33 asset PNG trong `RMap-VN.zip`*

## 1. Asset đã có trong `apps/web/public/rmap/assets/` (33 file)

- **10 địa danh TP.HCM:** `ben-thanh`, `notre-dame`, `palace`, `bitexco`, `landmark81`, `tan-dinh`, `opera`, `city-hall`, `post`, `wharf`
- **Cảnh quan toàn quốc (13):** `tree`, `blossom`, `forest`, `bush`, `pine`, `palm`, `fields`, `rice`, `orchard`, `garden`, `beach`, `lotus`, `boat`
- **Công trình toàn quốc (7):** `home`, `town`, `building`, `factory`, `school`, `market`, `pagoda`
- **Linh vật mèo (3):** `run`, `peek`, `paws`

## 2. Asset địa hình & công trình chung còn thiếu

| Nhóm | Asset đề xuất | Phương án dự phòng hiện tại |
|---|---|---|
| Núi / đỉnh núi (`mountain_peak`) | `mountain.png` | Dùng `pine.png` & `forest.png` tại vùng rừng núi |
| Nhà thờ chung (`place_of_worship` Thiên Chúa giáo ngoài TP.HCM) | `church.png` | Hiện gộp chung vào `pagoda.png` khi chưa phân tách tôn giáo |

## 3. Asset địa danh đặc trưng toàn quốc (chờ bổ sung PNG + tọa độ xác minh vào `apps/web/src/rmap/landmarks.json`)

| Tỉnh / Thành | Địa danh | Tên file đề xuất |
|---|---|---|
| Hà Nội | Hồ Gươm · Tháp Rùa | `thap-rua.png` |
| Hà Giang | Cột cờ Lũng Cú | `lung-cu.png` |
| Hưng Yên | Phố Hiến | `pho-hien.png` |
| Ninh Bình | Tràng An | `trang-an.png` |
| Huế | Đại Nội Huế | `dai-noi.png` |
| Đà Nẵng | Cầu Rồng | `cau-rong.png` |
| Hội An | Chùa Cầu | `chua-cau.png` |
| Đà Lạt | Quảng trường Lâm Viên | `lam-vien.png` |
| Cần Thơ | Chợ nổi Cái Răng | `cai-rang.png` |

> **Cách mở rộng:** Chỉ cần thêm file PNG nền trong suốt vào `apps/web/public/rmap/assets/` và thêm 1 đối tượng vào `apps/web/src/rmap/landmarks.json` (không cần sửa logic bản đồ).
