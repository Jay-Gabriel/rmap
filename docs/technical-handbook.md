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

### 2.3. Vẽ cảnh quan & địa danh bằng GPU Vector Tile Symbol Layers (`apps/web/src/rmap/index.ts`)
- **Vấn đề nếu dùng HTML DOM hoặc JS quét pixel sau khi kéo (`moveend`/`idle`):**
  - Đặt 40–60 thẻ `<div><img>` chồng lên bản đồ buộc CPU tính lại tọa độ 60 lần/giây → dễ giật lag.
  - Dùng JS gọi `queryRenderedFeatures` sau khi thả chuột chỉ đọc được pixel *trong* màn hình nên kéo sang vùng mới sẽ thấy cảnh vật "bật lên sau" (pop-in).
- **Giải pháp GPU Native (kiểu Google Maps / Mapbox):** Nạp bộ ảnh PNG đã tối ưu vào GPU Texture Atlas bằng `map.addImage(...)` 1 lần duy nhất (với `pixelRatio: 2`), sau đó gắn **trực tiếp 5 lớp WebGL Symbol Layer lên nguồn vector tile `osm`** + **2 lớp GeoJSON tĩnh**:
  1. `rmap-vn-places` (GeoJSON tĩnh): 10 địa danh đặc trưng Sài Gòn (`landmarks.json`), nạp ngay từ đầu, bật `icon-allow-overlap` và `icon-ignore-placement` để bấm vào không bao giờ bị ẩn.
  2. `rmap-vn-cat` (GeoJSON tĩnh): Bé mèo + dấu chân đi theo quán đang chọn qua `setCat([lng, lat])`.
  3. `rmap-vn-nature-landcover` (`osm` / `landcover`, zoom `8+`): Rừng (`forest`), đồng lúa (`rice`), bãi cát (`palm`), đồng cỏ (`tree`).
  4. `rmap-vn-nature-park` (`osm` / `park`, zoom `9+`): Cây xanh (`tree`) và cây hoa (`blossom`) xen kẽ theo tên công viên.
  5. `rmap-vn-nature-landuse` (`osm` / `landuse`, zoom `11+`): Vườn cây (`orchard`), đồng ruộng (`fields`), công viên (`blossom`), rừng thông (`pine`), khu dân cư (`home`), phố thương mại (`town`), khu công nghiệp (`factory`).
  6. `rmap-vn-water-art` (`osm` / `water`, zoom `12+`): Hoa sen (`lotus`) trên hồ và thuyền nhỏ (`boat`) trên sông.
  7. `rmap-vn-poi` (`osm` / `poi`, zoom `13+`): Chùa/đền (`pagoda`), chợ (`market`), trường học (`school`), công trình (`building`), đặt `icon-padding: 48` và tắt vẽ chữ trùng lặp trên map (bấm vào mới mở popup tên đầy đủ).

### 2.4. Cơ chế chống lag & hiện sẵn trên toàn 63 tỉnh thành Việt Nam
- **Không dùng vòng lặp JS khi kéo/zoom:** Toàn bộ việc chọn vị trí đặt icon bên trong từng công viên/cánh đồng/khu rừng (`polylabel`) và tính toán chống đè (`CollisionIndex`) chạy trực tiếp trong **WebWorker + WebGL GPU** của MapLibre ngay lúc ô bản đồ vừa tải về. Kéo đi bất kỳ tỉnh nào trong 63 tỉnh thành, cảnh vật đều đã nằm sẵn trên ô bản đồ, không bị "lướt tới đâu mới hiện".
- **Tránh bẫy hiệu năng trên lớp `building`:** Tuyệt đối **không gắn `symbol` layer lên `source-layer: 'building'`** (mỗi ô bản đồ Quận 1/Hà Nội có 20.000–40.000 khối nhà → sẽ tạo hàng trăm nghìn hộp va chạm gây khựng nặng). Nhà cửa giữ ở lớp đa giác `fill` cực nhẹ của `style.json`, còn icon nhà chibi chỉ đặt theo cụm ở lớp `landuse` (nhẹ hơn ~1.000 lần).
- **Lọc chuẩn MapLibre v4:** Toàn bộ `filter` dùng biểu thức `match` thay vì `in` với trường động `get`, đảm bảo `validateStyleMin` đạt **0 lỗi** và bọc `addSafeLayer` để một lớp nền lỗi không bao giờ làm mất lớp địa điểm.
- **Tối ưu cấu hình WebGL (`PlaceMap.web.tsx`):**
  - `pixelRatio: Math.min(devicePixelRatio, 1.5)`: Cắt 50–75% số điểm ảnh GPU phải vẽ trên màn hình Retina/2x–3x mà vẫn sắc nét.
  - `fadeDuration: 0`: Bỏ vòng lặp làm mờ dần 300ms mỗi lần zoom/kéo.
  - `dragRotate: false`, `pitchWithRotate: false`, `refreshExpiredTiles: false`: Giữ bản đồ phẳng 2D nhẹ nhất, không tải thừa tile ở chân trời 3D.

### 2.5. Pin quán ăn, Popup & Đồng bộ trạng thái (`PlaceMap.web.tsx`, `app/index.tsx`)
- **Single Source of Truth (`selectedId` & `filteredPlaces`):** Mọi bộ lọc và từ khóa tìm kiếm đi qua `useMemo` tạo 1 danh sách `filteredPlaces` dùng chung cho cả Sidebar và Bản đồ.
- **Hiện ghim quán ngay lập tức & Nhúng CSS MapLibre nội bộ:** Gọi `setMapReady(true)` ngay khi khởi tạo instance `Map` (không chờ toàn bộ vector tile tải xong) và nhúng trực tiếp CSS định vị `.maplibregl-marker`, `.maplibregl-popup`, `.maplibregl-canvas-container` vào `rmapWebCss.ts` để ghim quán review không bao giờ bị mất ngay cả khi CDN ngoài (`unpkg.com`) chậm hoặc lỗi.
- **Tái sử dụng Marker (`markersMapRef`):** Lưu `Map<placeId, Marker>` để không xóa đi tạo lại toàn bộ ghim khi người dùng gõ tìm kiếm; chỉ cập nhật DOM của đúng ghim đổi trạng thái `isSelected`.
- **Khóa mũi pin đúng tọa độ:** Bọc nội dung pin vào thẻ con `.rmap-pin-container` bên trong thẻ gốc `.maplibregl-marker`, và đặt nhãn tên quán ở `position: absolute` dưới mũi nhọn → bấm chọn hay zoom lên xuống pin không bị nhảy vị trí.
- **Clustering:** Khi thu nhỏ `zoom < 11`, tự động gom các quán gần nhau thành vòng tròn đếm số quán và ẩn popup để màn hình sạch gọn.
- **Đồng bộ Popup Quán ↔ Popup Địa danh:** Bấm vào địa danh gọi `onSelectPlace(null)` để trả `selectedId` về `null`; bấm nút `✕` trên popup quán cũng gọi `onSelectPlace(null)` để đóng popup + thu nhỏ pin + bỏ highlight Sidebar cùng lúc.
- **Lưu danh sách (`savedPlaces.ts`):** Lưu vào `localStorage`, tự rơi về bộ nhớ tạm (`memoryFallback`) nếu trình duyệt chặn lưu trữ.
- **Linh vật `oneko.js` (`OnekoCat.web.tsx`):** Sprite `oneko.gif` chỉ **3.3KB**, chạy ở 10fps theo `mousemove`, `pointer-events: none` để không cản click bản đồ.

### 2.6. Bài học thực tế với `react-native-web`
- **Lỗi bộ gõ tiếng Việt IME (Telex/Unikey/IBus):** Component `<TextInput>` của `react-native-web` và `<input value={...}>` dạng controlled dễ bị lặp chữ (`"hung"` → `"hunghung"`) do trùng sự kiện composition. **Cách xử lý:** Dùng thẻ `<input defaultValue="">` uncontrolled kết hợp `ref` + `onCompositionStart` / `onCompositionEnd` cho cả ô tìm kiếm quán lẫn ô tìm 63 tỉnh thành.

### 2.7. Định vị GPS & Vẽ đường đi trực tiếp bằng OSRM (`apps/web/src/lib/routing.ts`, `PlaceMap.web.tsx`)
- **Định vị đúng chuẩn riêng tư (`Browser Geolocation API`):** Chỉ gọi `navigator.geolocation.getCurrentPosition(...)` khi người dùng chủ động bấm nút **Định vị** hoặc **Chỉ đường** (yêu cầu HTTPS). Vị trí người dùng hiển thị bằng marker chấm xanh có vòng sóng pulse (`.rmap-user-dot`), không ghi tọa độ GPS ra log.
- **Tìm đường miễn phí với OSRM (`router.project-osrm.org`):** Gửi cặp tọa độ `[lng, lat]` của bạn và quán lên máy chủ OSRM (dữ liệu OpenStreetMap) để nhận về mảng tọa độ dọc theo đường phố thật (`GeoJSON LineString`), tổng mét (`distance`) và thời gian đi dự kiến (`duration`).
- **Chống treo mạng & chống bấm chồng (`AbortController` + Timeout 6,5s):** Mỗi lần chọn quán mới để chỉ đường, request cũ bị hủy ngay qua `AbortController`; quá 6,5 giây tự ngắt và gợi ý mở **Google Maps URLs** để dẫn đường giọng nói.
- **Vẽ tuyến đường bằng WebGL Line Layer:** Đổ mảng tọa độ vào 1 `GeoJSONSource` (`rmap-route`) và vẽ 2 lớp `line` chồng nhau trên GPU (`rmap-route-casing` màu trắng kem `10px` ở dưới + `rmap-route-line` màu coral `#FF6545` `6px` bo tròn ở trên, nằm dưới ghim quán ăn), sau đó gọi `map.fitBounds(...)` để tự thu phóng vừa khung cả người dùng lẫn quán.

---

## 3. Kỹ thuật Tối ưu Tốc độ & Nén ảnh

| Kỹ thuật | Chi tiết áp dụng | Tác dụng thực tế |
|---|---|---|
| **Nén & Resize ảnh bằng Python `Pillow`** | Hạ 10 địa danh về `240px`, 23 cảnh quan/công trình về `144px` bằng bộ lọc **`LANCZOS`** + `optimize=True`, cắt viền thừa bằng `getbbox()`, nạp với `pixelRatio: 2` | Giảm tổng 33 ảnh từ **6.2MB → 1.2MB** (nhẹ hơn 5.2 lần) và giảm **~50 lần VRAM GPU** (từ ~4MB xuống ~80KB/tấm) mà vẫn sắc nét trên màn Retina |
| **GPU Vector Tile Symbol Layers** | Gắn trực tiếp 5 lớp cảnh quan/POI vào nguồn `osm` thay vì DOM hay vòng lặp JS `moveend` | Cảnh vật hiện sẵn ngay khi kéo/zoom toàn quốc, 0% CPU JS tính toán tọa độ |
| **Chặn bẫy va chạm `building` + Tắt chữ POI phụ** | Không gắn `symbol` lên lớp `building`, chỉ gắn ở `landuse` và tăng `icon-padding` (`36–72px`) | Giảm hàng trăm nghìn phép kiểm tra va chạm mỗi frame, giữ 60 FPS kể cả ở trung tâm Quận 1 / Hà Nội |
| **Giới hạn `pixelRatio <= 1.5` & `fadeDuration: 0`** | Cấu hình trực tiếp trên `maplibregl.Map`, tắt xoay 3D (`dragRotate: false`) | Cắt 50–75% tải GPU trên màn hình Retina/2x–3x, zoom mượt không khựng |
| **Inline CSS MapLibre + Mount ghim sớm** | Nhúng CSS định vị marker/popup vào bundle và gọi `setMapReady(true)` ngay khi tạo map | Ghim quán review hiện tức thì, không bị mất khi CDN ngoài chậm |
| **Dynamic Code Splitting** | `await import('maplibre-gl')` để Metro tách `maplibre-gl` (797KB) thành chunk riêng | Header, thanh tìm kiếm và danh sách quán hiện lên ngay lập tức |
| **Cache ảnh & `AbortController`** | `IMAGE_CACHE` + `img.decode()` song song (`Promise.all`), hủy sạch bằng `AbortController` + `destroy()` khi unmount | Không tải lại ảnh khi chuyển màn hình, tránh rò rỉ bộ nhớ |

---

## 4. Kỹ thuật Backend & Hạ tầng (`infra/`, `apps/api/`)

- **Docker Compose (`infra/docker-compose.yml`):** Chạy MinIO nội bộ cùng `postgis/postgis:16-3.4-alpine` (cổng `5432`) và `redis:7-alpine` (cổng `6379`) có `healthcheck` và `volumes` giữ dữ liệu bền vững; gắn `./postgres` vào `/docker-entrypoint-initdb.d` để tự nạp `01_schema.sql` và `02_seed.sql` lần đầu.
- **PostgreSQL + PostGIS:** Lưu tọa độ quán bằng kiểu `GEOGRAPHY(Point, 4326)` có chỉ mục **GiST** để lọc bán kính (`ST_DWithin`) và sắp xếp khoảng cách (`ST_Distance`) tính theo mét thực tế. Dùng SQL View `public_places_summary` tự động tính `video_count`, `reviewer_count` (`COUNT(DISTINCT reviewer_id)`) và chỉ công khai quán còn ít nhất 1 video hợp lệ.
- **Connection Pool (`pg.Pool`):** Giữ sẵn tối đa 10 kết nối TCP tái sử dụng tới Postgres thay vì bắt tay TCP mới cho mỗi request.
- **Redis Cache & Graceful Degradation (`ioredis`):** Tắt `enableOfflineQueue: false`, đặt timeout ngắn `1500ms` và bắt sự kiện `.on('error')` để khi Redis tắt, server **không crash** mà trả `HTTP 200` (`status: "degraded"`) và đọc thẳng từ Postgres.
- **Graceful Shutdown (`server.ts`):** Lắng nghe `SIGINT`/`SIGTERM` để ngừng nhận request mới, đợi request đang chạy xong rồi mới đóng `pgPool.end()` và ngắt Redis.

---

## 5. Bảo mật, Độ tin cậy & Chuẩn ISO/IEC 25010:2023

- **Chống XSS & tiêm URL độc hại:** Toàn bộ DOM của marker và popup được tạo bằng `document.createElement` + `textContent` (không dùng `innerHTML` hay `eval`). Mọi link mở ngoài (`Linking.openURL` tới Google Maps, TikTok, ShopeeFood) đều qua hàm kiểm tra bắt buộc `https://`.
- **Validate dữ liệu đầu vào & `localStorage`:** Kiểm tra tọa độ hữu hạn (`isValidCoord`), lọc URL ảnh (`sanitizeImageUrl`), và xác thực dữ liệu `localStorage` (`sanitizeSavedMap`) để tránh lỗi khi dữ liệu cục bộ bị hỏng.
- **Bảo mật Backend (`apps/api`):** Tắt header `X-Powered-By`, gắn security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`), không trả `err.message` nội bộ ra endpoint `/health`, bắt buộc có `DATABASE_URL` khi chạy `NODE_ENV=production`, và có force-exit timeout 10 giây khi `shutdown()`.
- **Quyền riêng tư & Bản quyền (Luật BVDLCN 91/2025):** Không xin quyền GPS khi mới mở trang; không ghi tọa độ GPS ra log; không chứa secret/token ở frontend; giữ nguyên attribution của OpenFreeMap, OpenMapTiles và OpenStreetMap.

---

## 6. CI/CD & Deploy tự động (GitHub Pages)

- **[apps/web/app.config.js](file:///home/jay/Projects/rmap/apps/web/app.config.js):** Đọc biến `EXPO_BASE_URL` động — ở local không set thì chạy ở `/`, khi deploy lên GitHub Pages set `EXPO_BASE_URL=/rmap` để toàn bộ bundle và asset `./rmap/...` khớp đúng đường dẫn `/rmap/`.
- **[.github/workflows/deploy-web-pages.yml](file:///home/jay/Projects/rmap/.github/workflows/deploy-web-pages.yml):** Mỗi khi push lên nhánh `main`, GitHub Actions tự cài gói, chạy `EXPO_BASE_URL=/rmap npx expo export --platform web`, tạo `404.html` + `.nojekyll` và phát hành tự động lên **https://jay-gabriel.github.io/rmap/**.

### 8. Trang Reviewer (M2), Trang Quán (M3) & Báo sai (M4)
- **Expo Router Dynamic Routes (`app/reviewers/[slug].tsx`, `app/places/[id].tsx`):** Cho phép mở trực tiếp link chia sẻ từ bio TikTok hoặc tin nhắn bạn bè mà không cần đăng nhập; tự hiển thị trang báo lỗi 404 thân thiện khi `slug`/`id` không tồn tại.
- **Đồng bộ 2 chiều qua URL Query (`?reviewer=`, `?collection=`, `?place=`):** Bấm *"Xem bản đồ N quán"* từ M2 hoặc *"Xem trên bản đồ"* từ M3 sẽ quay lại bản đồ M1 kèm bộ lọc đúng reviewer/bộ sưu tập hoặc tự động bay camera tới đúng quán.
- Tách trang công khai khỏi /manage. Mọi phiên quản lý dùng cookie HttpOnly, quyền theo tài khoản và UUID. API không tin vai trò từ trình duyệt. Chỉ danh sách đã lưu tiếp tục dùng localStorage.
- Video TikTok cần URL bài gốc theo mẫu https://www.tiktok.com/@handle/video/123. Chỉ đưa video đã xác minh vào kết quả. Báo sai dùng request_id để tránh trùng.

### Vận hành hồ sơ

1. Với cơ sở dữ liệu mới, áp dụng 01_schema.sql rồi 03_profiles.sql. Chỉ dùng 02_seed.sql ở môi trường mẫu. Với cơ sở đã chạy 01, sao lưu và áp dụng riêng 03 một lần bằng psql với ON_ERROR_STOP. Không xóa volume.
2. Chạy npm install tại từng app. Cấu hình API theo .env.example, dùng cùng site cho web và API, CORS_ORIGIN là origin web, WEB_BASE_URL gồm cả tiền tố đường dẫn nếu có. Đặt EXPO_PUBLIC_API_URL gồm /v1 khi build web. Mặc định bản dev gọi http://localhost:4000/v1 và bản xuất tĩnh gọi /v1. GitHub Pages riêng lẻ không chạy backend.
3. Đăng ký redirect URI Google trùng GOOGLE_CALLBACK. Đặt SMTP_URL và MAIL_FROM của dịch vụ được phép. Cấp admin đầu tiên bằng INSERT INTO accounts(email,admin) VALUES ('admin@example.invalid',true) với email Google thực của quản trị viên viết thường. Mời đối tác từ /manage, lời mời hết hạn sau 7 ngày. Đăng nhập lại để nhận thêm phạm vi mới.
4. Tạo bucket riêng tư trước khi tải ảnh. Cấu hình S3_ENDPOINT không kèm bucket và không có dấu / cuối. Dùng tài khoản chỉ có quyền đọc và ghi trên bucket đó. Compose có MinIO cục bộ cổng 9000. Thay khóa mẫu ngoài môi trường dev.
5. API dùng npm run dev, web dùng npm run dev. Kiểm tra /health và /v1/catalog. Cần đối chiếu nguồn, địa chỉ, ảnh, quyền sử dụng, bài gốc, ngày đăng và liên kết giao hàng trước khi duyệt. Ảnh đã từng công khai có thể còn truy cập bằng URL cũ sau khi thay.
6. Chạy npm run build trong apps/api, đặt TEST_DATABASE_URL trỏ PostgreSQL cục bộ có tên kết thúc bằng _test. Chạy node tests/profile.mjs. Test tạo và xóa database riêng, cần quyền tạo database. Workflow Profile acceptance mô tả cách chạy kiểm thử ảnh và trình duyệt với tài khoản thử.
7. Giữ bản mới trong môi trường tách biệt đến khi được phép phát hành. Khi cần quay lại, chuyển lưu lượng về bản trước và giữ nguyên dữ liệu để đối soát.

### Đăng nhập mẫu cục bộ

Trong apps/api, chạy npm run dev:demo với database cục bộ rmap_profile_dev đã nạp ba tệp SQL trong infra/postgres theo thứ tự. Trong apps/web chạy npm run dev rồi mở /manage. Chọn Mây, An, chủ hai chi nhánh Hiên Nắng hoặc admin. Đăng xuất để đổi tài khoản. Các thay đổi ghi vào database thử. Chạy lại API bằng npm run dev để tắt đăng nhập mẫu và vô hiệu hóa phiên mẫu. Không dùng tài nguyên production cho chế độ này.
