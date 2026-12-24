# RMap — Sổ tay Kỹ thuật (Technical Handbook)

*Cập nhật: 24/12/2026 · Tài liệu giải thích toàn bộ công nghệ, cơ chế hoạt động và bài học kỹ thuật thực tế của hệ thống RMap.*

---

## 1. Kiến trúc tổng thể (Monorepo)

```text
rmap/
├── docs/              # Product Brief, PRD, UX Specs, Missing Assets, Sổ tay kỹ thuật
├── infra/             # Docker Compose + Schema PostgreSQL/PostGIS + Seed mẫu
├── apps/
│   ├── api/           # Backend API (Node.js + TypeScript + Express + pg.Pool + Redis)
│   └── web/           # Frontend Web (Expo Router + React Native Web + MapLibre GL)
└── .github/workflows/ # CI/CD tự động build & deploy Web lên GitHub Pages
```

---

## 2. Kỹ thuật Frontend & Bản đồ (`apps/web`)

### 2.1. Expo Router + React Native Web
- **Vì sao chọn:** Viết 1 bộ code React/TypeScript bằng component chuẩn (`View`, `Text`, `Pressable`) nhưng chạy được ngay trên trình duyệt (MVP 1) và sẵn sàng mở rộng sang App Android/iOS (MVP 2) mà chỉ cần thay đúng file bản đồ (`PlaceMap.web.tsx` → `PlaceMap.native.tsx`).
- **Định tuyến theo file:** Thư mục `apps/web/app/` tự ánh xạ thành đường dẫn URL (`app/index.tsx` → `/`).

### 2.2. Bản đồ Vector Màu nước (MapLibre GL JS + OpenFreeMap)
- **Không dùng ảnh bản đồ tĩnh, không cần API key trả phí:** Dùng **MapLibre GL JS (v4.7.1)** đọc dữ liệu vector trực tuyến từ **OpenFreeMap** (`https://tiles.openfreemap.org/planet`) kết hợp bảng màu watercolor tùy biến tại `apps/web/public/rmap/style.json` (nền kem `#FFF2DE`, đường `#FFFCF5`, sông `#91CFDF`, công viên `#BBDDA6`, nhà `#F2D8B9`).
- **Tải theo vùng nhìn:** Bản đồ chỉ tải đúng các ô dữ liệu (vector tiles) của khu vực bạn đang mở, hỗ trợ kéo đi toàn Việt Nam mà không phải tải cả nước cùng lúc.

### 2.3. Vẽ cảnh quan & địa danh bằng WebGL Symbol Layer (`apps/web/src/rmap/index.ts`)
- **Vấn đề nếu dùng HTML DOM:** Đặt 40–60 thẻ `<div><img>` chồng lên bản đồ buộc CPU tính lại tọa độ 60 lần/giây và trình duyệt phải ghép DOM lên trên WebGL → rất dễ giật lag.
- **Giải pháp WebGL Native:** Nạp toàn bộ **33 ảnh PNG** vào bộ nhớ card màn hình (GPU Texture Atlas) bằng `map.addImage(...)` 1 lần duy nhất, rồi vẽ bằng **3 WebGL Symbol Layers**:
  1. `rmap-vn-art`: Cảnh quan thiên nhiên & công trình nền (rừng, cây thông, bụi hoa, ruộng lúa, đồng cỏ, dừa biển, thuyền, sen, nhà, xưởng), xếp **dưới lớp tên đường** để không che chữ.
  2. `rmap-vn-places`: 10 địa danh đặc trưng Sài Gòn (`landmarks.json`, `priority = 0`) + công trình POI toàn quốc (`pagoda`, `school`, `market`, `building`, `priority = 5`). Bật `icon-allow-overlap` và `icon-ignore-placement` để bấm vào không bao giờ bị ẩn mất địa danh.
  3. `rmap-vn-cat`: Bé mèo + dấu chân đi theo quán đang chọn qua `setCat([lng, lat])`.

### 2.4. Thuật toán tự phân bố cảnh quan toàn Việt Nam (Không nhảy vị trí)
- **7 Hidden Probe Layers (`opacity: 0`):** Vẽ ẩn 7 lớp dữ liệu của OpenFreeMap (`landuse`, `landcover`, `park`, `water`, `building`, `transportation`, `waterway`) để hàm `pickTerrainAsset()` đọc loại đất tại từng điểm:
  - Gặp đường (`transportation`) hoặc kênh nhỏ (`waterway`) → **bỏ qua** (không đặt cây giữa đường).
  - Gặp mặt nước (`water`) → đặt thuyền (`boat`) hoặc hoa sen (`lotus`).
  - Gặp bãi biển (`beach`/`sand`) → đặt `beach` hoặc dừa (`palm`).
  - Gặp ruộng (`farmland`), vườn cây (`orchard`), rừng (`forest`/`wood`), công viên (`park`) → đặt đúng hình tương ứng.
- **Lưới toàn cầu Web Mercator + Hàm băm cố định (`hashCoords`):**
  - Chia bản đồ thành các ô lưới cố định theo mức zoom (`n = 2^(floor(z) + 3)`), dùng phép toán bit `Math.imul(x, 73856093) ^ Math.imul(y, 19349663)` thay cho `Math.random()`.
  - **Kết quả:** Kéo bản đồ đi chỗ khác rồi quay lại ở cùng mức zoom, mọi cây/ruộng/nhà vẫn đứng đúng tọa độ cũ.
- **Điều chỉnh theo 5 tầng zoom:** `5–8` (tỉnh/địa hình), `9–11` (rừng/cảnh quan), `12–14` (nhà/công viên/địa danh), `15–17` (chi tiết khu phố & quán ăn), `18+` (giảm mật độ & độ mờ trang trí để dễ đọc địa chỉ).

### 2.5. Pin quán ăn, Popup & Đồng bộ trạng thái (`PlaceMap.web.tsx`, `app/index.tsx`)
- **Single Source of Truth (`selectedId` & `filteredPlaces`):** Mọi bộ lọc và từ khóa tìm kiếm đi qua `useMemo` tạo 1 danh sách `filteredPlaces` dùng chung cho cả Sidebar và Bản đồ.
- **Tái sử dụng Marker (`markersMapRef`):** Lưu `Map<placeId, Marker>` để không xóa đi tạo lại toàn bộ ghim khi người dùng gõ tìm kiếm; chỉ cập nhật DOM của đúng ghim đổi trạng thái `isSelected`.
- **Khóa mũi pin đúng tọa độ:** Bọc nội dung pin vào thẻ con `.rmap-pin-container` bên trong thẻ gốc `.maplibregl-marker` (không ghi đè `position: absolute` của MapLibre), và đặt nhãn tên quán ở `position: absolute` dưới mũi nhọn → bấm chọn hay zoom lên xuống pin không bị nhảy vị trí.
- **Clustering:** Khi thu nhỏ `zoom < 11`, tự động gom các quán gần nhau thành vòng tròn đếm số quán và ẩn popup để màn hình sạch gọn.
- **Đồng bộ Popup Quán ↔ Popup Địa danh:** Bấm vào địa danh gọi `onSelectPlace(null)` để trả `selectedId` về `null`; bấm nút `✕` trên popup quán cũng gọi `onSelectPlace(null)` để đóng popup + thu nhỏ pin + bỏ highlight Sidebar cùng lúc.
- **Lưu danh sách (`savedPlaces.ts`):** Lưu vào `localStorage`, tự rơi về bộ nhớ tạm (`memoryFallback`) nếu trình duyệt chặn lưu trữ.
- **Linh vật `oneko.js` (`OnekoCat.web.tsx`):** Sprite `oneko.gif` chỉ **3.3KB**, chạy ở 10fps theo `mousemove`, `pointer-events: none` để không cản click bản đồ.

### 2.6. Bài học thực tế với `react-native-web`
- **Lỗi bộ gõ tiếng Việt IME (Telex/Unikey/IBus):** Component `<TextInput>` của `react-native-web` dễ bị lặp chữ (`"hung"` → `"hunghung"`) do trùng sự kiện composition. **Cách xử lý:** Dùng thẻ `<input>` HTML thuần (có `autoFocus`) cho các ô tìm kiếm trên Web.

---

## 3. Kỹ thuật Tối ưu Tốc độ & Nén ảnh

| Kỹ thuật | Chi tiết áp dụng | Tác dụng thực tế |
|---|---|---|
| **Nén & Resize ảnh bằng Python `Pillow`** | Hạ 10 địa danh về `240px`, 23 cảnh quan/công trình về `144px` bằng bộ lọc **`LANCZOS`** + `optimize=True`, cắt viền thừa bằng `getbbox()`, nạp với `pixelRatio: 2` | Giảm tổng 33 ảnh từ **6.2MB → 1.2MB** (nhẹ hơn 5.2 lần) và giảm **~50 lần VRAM GPU** (từ ~4MB xuống ~80KB/tấm) mà vẫn sắc nét trên màn Retina |
| **WebGL Symbol Layer** | Vẽ toàn bộ cảnh quan/địa danh trên GPU thay vì DOM | 0% CPU khi kéo/zoom, giữ 60fps |
| **Giới hạn ngân sách quét (`idle`)** | Chỉ tính lưới khi người dùng dừng kéo map, giới hạn tối đa **420 điểm** (140 ở zoom 18+) và so sánh `signature` để không vẽ lặp | Mỗi lần tính mất < 5ms, không khựng khi kéo |
| **Dynamic Code Splitting** | `await import('maplibre-gl')` để Metro tách `maplibre-gl` (797KB) thành chunk riêng | Header, thanh tìm kiếm và danh sách quán hiện lên ngay lập tức |
| **Cache ảnh & `AbortController`** | `IMAGE_CACHE` + `img.decode()` song song (`Promise.all`), hủy sạch bằng `AbortController` + `destroy()` khi unmount | Không tải lại ảnh khi chuyển màn hình, tránh rò rỉ bộ nhớ |

---

## 4. Kỹ thuật Backend & Hạ tầng (`infra/`, `apps/api/`)

- **Docker Compose (`infra/docker-compose.yml`):** Chạy 2 container cô lập `postgis/postgis:16-3.4-alpine` (cổng `5432`) và `redis:7-alpine` (cổng `6379`) có `healthcheck` và `volumes` giữ dữ liệu bền vững; gắn `./postgres` vào `/docker-entrypoint-initdb.d` để tự nạp `01_schema.sql` và `02_seed.sql` lần đầu.
- **PostgreSQL + PostGIS:** Lưu tọa độ quán bằng kiểu `GEOGRAPHY(Point, 4326)` có chỉ mục **GiST** để lọc bán kính (`ST_DWithin`) và sắp xếp khoảng cách (`ST_Distance`) tính theo mét thực tế. Dùng SQL View `public_places_summary` tự động tính `video_count`, `reviewer_count` (`COUNT(DISTINCT reviewer_id)`) và chỉ công khai quán còn ít nhất 1 video hợp lệ.
- **Connection Pool (`pg.Pool`):** Giữ sẵn tối đa 10 kết nối TCP tái sử dụng tới Postgres thay vì bắt tay TCP mới cho mỗi request.
- **Redis Cache & Graceful Degradation (`ioredis`):** Tắt `enableOfflineQueue: false`, đặt timeout ngắn `1500ms` và bắt sự kiện `.on('error')` để khi Redis tắt, server **không crash** mà trả `HTTP 200` (`status: "degraded"`) và đọc thẳng từ Postgres.
- **Graceful Shutdown (`server.ts`):** Lắng nghe `SIGINT`/`SIGTERM` để ngừng nhận request mới, đợi request đang chạy xong rồi mới đóng `pgPool.end()` và ngắt Redis.

---

## 5. Bảo mật & Quyền riêng tư

- **Chống XSS tuyệt đối:** Toàn bộ DOM của marker và popup được tạo bằng `document.createElement` + `textContent` (không dùng `innerHTML` hay `eval` với dữ liệu).
- **Validate dữ liệu đầu vào:** Kiểm tra tọa độ hữu hạn (`isValidCoord`) và lọc URL ảnh (`sanitizeImageUrl` chỉ nhận `https://`, `./`, `/`).
- **Quyền riêng tư & Bản quyền:** Không xin quyền GPS khi mới mở trang (chỉ hỏi khi người dùng chủ động bấm nút Định vị); không chứa secret/token ở frontend; giữ nguyên attribution của OpenFreeMap, OpenMapTiles và OpenStreetMap.

---

## 6. CI/CD & Deploy tự động (GitHub Pages)

- **[apps/web/app.config.js](file:///home/jay/Projects/rmap/apps/web/app.config.js):** Đọc biến `EXPO_BASE_URL` động — ở local không set thì chạy ở `/`, khi deploy lên GitHub Pages set `EXPO_BASE_URL=/rmap` để toàn bộ bundle và asset `./rmap/...` khớp đúng đường dẫn `/rmap/`.
- **[.github/workflows/deploy-web-pages.yml](file:///home/jay/Projects/rmap/.github/workflows/deploy-web-pages.yml):** Mỗi khi push lên nhánh `main`, GitHub Actions tự cài gói, chạy `EXPO_BASE_URL=/rmap npx expo export --platform web`, tạo `404.html` + `.nojekyll` và phát hành tự động lên **https://jay-gabriel.github.io/rmap/**.
