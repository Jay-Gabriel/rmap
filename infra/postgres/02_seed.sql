-- Dữ liệu mẫu giả lập cho Tuần 1 (6 chi nhánh quanh Quận 1 & Bình Thạnh, TP.HCM)
-- Lưu ý: Toàn bộ tên quán, địa chỉ và link TikTok dưới đây là dữ liệu giả lập chỉ dùng để kiểm kỹ thuật.

INSERT INTO reviewers (id, slug, name, tiktok_handle, area, status) VALUES
  ('11111111-1111-1111-1111-111111111111', 'may-di-choi', 'Mây Đi Chơi', '@maydichoi', 'Quận 1, TP.HCM', 'published'),
  ('22222222-2222-2222-2222-222222222222', 'an-ghe-qua', 'An Ghé Qua', '@anghequa', 'TP.HCM', 'published');

INSERT INTO collections (id, reviewer_id, slug, title, description, status) VALUES
  ('aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', 'ca-phe-thu-tha', 'Cà phê thư thả & làm việc', 'Các chi nhánh sáng, có bàn ngồi lâu', 'published'),
  ('aaaaaaa2-aaaa-aaaa-aaaa-aaaaaaaaaaa2', '11111111-1111-1111-1111-111111111111', 'an-trua-quan-1', 'Quán ăn trưa quanh Quận 1', 'Dễ tìm đúng cơ sở, không nhầm hẻm', 'published');

INSERT INTO places (
  id, name, brand_name, branch_label, aliases, search_text, category, area,
  raw_address, address, lat, lng, location, maps_query, directions_enabled,
  opening_hours_json, price_min_vnd, price_max_vnd, price_unit, price_type,
  featured_dishes, summary_text, cuisine_tags, purpose_tags, amenities_json,
  shopeefood_url, verified_at, verified_by, status
) VALUES
  -- 1 & 2: Hai chi nhánh cùng chuỗi "Hiên Nắng" (test không gộp nhầm chi nhánh)
  (
    'bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
    'Hiên Nắng · Bờ Kênh', 'Hiên Nắng', 'Bờ Kênh', ARRAY['Hien Nang Q1'],
    'hien nang bo kenh ca phe muoi quan 1 hoang sa', 'cafe', 'Quận 1',
    '123 Hoàng Sa, Q1', '123 Hoàng Sa, Phường Đa Kao, Quận 1, TP.HCM',
    10.7890, 106.6975, ST_SetSRID(ST_MakePoint(106.6975, 10.7890), 4326)::geography,
    'Hiên Nắng Bờ Kênh, 123 Hoàng Sa, Quận 1, TP.HCM', true,
    '{"tz":"Asia/Ho_Chi_Minh","weekly":{"mon":[["07:30","22:00"]],"tue":[["07:30","22:00"]],"wed":[["07:30","22:00"]],"thu":[["07:30","22:00"]],"fri":[["07:30","22:30"]],"sat":[["07:30","22:30"]],"sun":[["07:30","22:00"]]}}'::jsonb,
    45000, 75000, 'drink', 'dine_in',
    ARRAY['Cà phê muối', 'Matcha latte'],
    'Không gian sáng, nhiều bàn sát cửa sổ nhìn ra kênh, nổi bật cà phê muối ít ngọt.',
    ARRAY['ca-phe', 'tra'], ARRAY['hoc-lam-viec', 'hen-ho'],
    '{"car_parking":"unknown","air_conditioning":"yes","kids_play_area":"no","pet_friendly":"no"}'::jsonb,
    'https://shopeefood.vn/ho-chi-minh/hien-nang-bo-kenh-demo', now() - interval '2 days', 'admin', 'published'
  ),
  (
    'bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2',
    'Hiên Nắng · Sân Gạch', 'Hiên Nắng', 'Sân Gạch', ARRAY['Hien Nang Binh Thanh'],
    'hien nang san gach ca phe binh thanh dien bien phu', 'cafe', 'Bình Thạnh',
    '45 Điện Biên Phủ, Bình Thạnh', '45 Điện Biên Phủ, Phường 15, Bình Thạnh, TP.HCM',
    10.7992, 106.7068, ST_SetSRID(ST_MakePoint(106.7068, 10.7992), 4326)::geography,
    'Hiên Nắng Sân Gạch, 45 Điện Biên Phủ, Bình Thạnh, TP.HCM', true,
    '{"tz":"Asia/Ho_Chi_Minh","weekly":{"mon":[["08:00","21:30"]],"tue":[["08:00","21:30"]],"wed":[["08:00","21:30"]],"thu":[["08:00","21:30"]],"fri":[["08:00","22:00"]],"sat":[["08:00","22:00"]],"sun":[["08:00","21:30"]]}}'::jsonb,
    45000, 79000, 'drink', 'dine_in',
    ARRAY['Cold brew cam sả', 'Bánh sừng bò'],
    'Có khoảng sân gạch ngoài trời rộng, chụp ảnh đẹp buổi sáng.',
    ARRAY['ca-phe', 'banh-ngot'], ARRAY['chup-anh', 'tu-tap'],
    '{"car_parking":"yes","air_conditioning":"yes","kids_play_area":"no","pet_friendly":"yes"}'::jsonb,
    NULL, now() - interval '3 days', 'admin', 'published'
  ),
  -- 3: Quán ăn trưa có 2 video của 1 reviewer (test video_count=2, reviewer_count=1)
  (
    'bbbbbbb3-bbbb-bbbb-bbbb-bbbbbbbbbbb3',
    'Cơm Tre · Lê Lợi', 'Cơm Tre', 'Đường Lê Lợi', ARRAY['Com Tre Q1'],
    'com tre le loi com trua van phong quan 1', 'restaurant', 'Quận 1',
    '88 Lê Lợi, Q1', '88 Lê Lợi, Phường Bến Thành, Quận 1, TP.HCM',
    10.7735, 106.7005, ST_SetSRID(ST_MakePoint(106.7005, 10.7735), 4326)::geography,
    'Cơm Tre, 88 Lê Lợi, Quận 1, TP.HCM', true,
    '{"tz":"Asia/Ho_Chi_Minh","weekly":{"mon":[["10:30","14:30"],["17:00","21:00"]],"tue":[["10:30","14:30"],["17:00","21:00"]],"wed":[["10:30","14:30"],["17:00","21:00"]],"thu":[["10:30","14:30"],["17:00","21:00"]],"fri":[["10:30","14:30"],["17:00","21:00"]],"sat":[["10:30","21:00"]],"sun":[["10:30","21:00"]]}}'::jsonb,
    55000, 95000, 'dish', 'dine_in',
    ARRAY['Cơm sườn nướng', 'Canh chua cá lóc'],
    'Cơm phần văn phòng phục vụ nhanh, tách rõ khung giờ trưa và tối.',
    ARRAY['com', 'mon-viet'], ARRAY['gia-dinh', 'tu-tap'],
    '{"car_parking":"no","air_conditioning":"yes","kids_play_area":"no","pet_friendly":"no"}'::jsonb,
    'https://shopeefood.vn/ho-chi-minh/com-tre-le-loi-demo', now() - interval '1 day', 'admin', 'published'
  ),
  -- 4: Quán nhậu đêm mở qua nửa đêm (18:00 - 02:00)
  (
    'bbbbbbb4-bbbb-bbbb-bbbb-bbbbbbbbbbb4',
    'Ốc Đêm · Bến Nghé', 'Ốc Đêm', 'Bến Nghé', ARRAY['Oc Dem Q1'],
    'oc dem ben nghe hai san nhau dem quan 1', 'restaurant', 'Quận 1',
    '19 Thái Văn Lung, Q1', '19 Thái Văn Lung, Phường Bến Nghé, Quận 1, TP.HCM',
    10.7798, 106.7048, ST_SetSRID(ST_MakePoint(106.7048, 10.7798), 4326)::geography,
    'Ốc Đêm Bến Nghé, 19 Thái Văn Lung, Quận 1, TP.HCM', true,
    '{"tz":"Asia/Ho_Chi_Minh","weekly":{"mon":[["18:00","02:00"]],"tue":[["18:00","02:00"]],"wed":[["18:00","02:00"]],"thu":[["18:00","02:00"]],"fri":[["18:00","02:00"]],"sat":[["18:00","02:00"]],"sun":[["18:00","02:00"]]}}'::jsonb,
    60000, 180000, 'dish', 'dine_in',
    ARRAY['Ốc hương sốt trứng muối', 'Nghêu hấp Thái'],
    'Quán ốc mở khuya tới 2 giờ sáng, phù hợp đi nhóm đông.',
    ARRAY['oc', 'hai-san'], ARRAY['nhau-dem', 'tu-tap'],
    '{"car_parking":"unknown","air_conditioning":"no","kids_play_area":"no","pet_friendly":"unknown"}'::jsonb,
    NULL, now() - interval '4 days', 'admin', 'published'
  ),
  -- 5: Quán thiếu giờ & thiếu giá (test trạng thái Chưa rõ)
  (
    'bbbbbbb5-bbbb-bbbb-bbbb-bbbbbbbbbbb5',
    'Góc Nhỏ · Đa Kao', 'Góc Nhỏ', 'Hẻm Nguyễn Đình Chiểu', ARRAY[]::TEXT[],
    'goc nho da kao hem nguyen dinh chieu ca phe quan 1', 'cafe', 'Quận 1',
    '12/4 Nguyễn Đình Chiểu, Q1', '12/4 Nguyễn Đình Chiểu, Phường Đa Kao, Quận 1, TP.HCM',
    10.7865, 106.6952, ST_SetSRID(ST_MakePoint(106.6952, 10.7865), 4326)::geography,
    'Góc Nhỏ, 12/4 Nguyễn Đình Chiểu, Quận 1, TP.HCM', true,
    NULL, NULL, NULL, NULL, NULL,
    ARRAY['Bạc xỉu'],
    'Quán nhỏ trong hẻm yên tĩnh, đang chờ chủ quán xác nhận lại giờ mở cửa và bảng giá.',
    ARRAY['ca-phe'], ARRAY['hoc-lam-viec'],
    '{"car_parking":"unknown","air_conditioning":"unknown","kids_play_area":"unknown","pet_friendly":"unknown"}'::jsonb,
    NULL, now() - interval '5 days', 'admin', 'published'
  ),
  -- 6: Quán đang tạm khóa chỉ đường để xác minh báo sai (directions_enabled = false)
  (
    'bbbbbbb6-bbbb-bbbb-bbbb-bbbbbbbbbbb6',
    'Bún Bò Cũ · Trần Hưng Đạo', 'Bún Bò Cũ', 'Trần Hưng Đạo', ARRAY['Bun Bo Cu Q1'],
    'bun bo cu tran hung dao mon nuoc quan 1', 'restaurant', 'Quận 1',
    '210 Trần Hưng Đạo, Q1', '210 Trần Hưng Đạo, Phường Nguyễn Cư Trinh, Quận 1, TP.HCM',
    10.7642, 106.6915, ST_SetSRID(ST_MakePoint(106.6915, 10.7642), 4326)::geography,
    'Bún Bò Cũ, 210 Trần Hưng Đạo, Quận 1, TP.HCM', false,
    '{"tz":"Asia/Ho_Chi_Minh","weekly":{"mon":[["06:30","13:30"]],"tue":[["06:30","13:30"]],"wed":[["06:30","13:30"]],"thu":[["06:30","13:30"]],"fri":[["06:30","13:30"]],"sat":[["06:30","14:00"]],"sun":[["06:30","14:00"]]}}'::jsonb,
    50000, 75000, 'dish', 'dine_in',
    ARRAY['Bún bò tái nạm'],
    'Đang xác minh lại thông tin chuyển mặt bằng từ báo sai của người dùng.',
    ARRAY['bun', 'mon-nuoc'], ARRAY['gia-dinh'],
    '{"car_parking":"no","air_conditioning":"no","kids_play_area":"no","pet_friendly":"no"}'::jsonb,
    NULL, now() - interval '10 days', 'admin', 'published'
  );

INSERT INTO video_cards (place_id, reviewer_id, video_key, tiktok_url, note, posted_at, verified_by_author, status) VALUES
  -- Hiên Nắng Bờ Kênh: 2 video từ 2 reviewer khác nhau
  ('bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '11111111-1111-1111-1111-111111111111', '7400000000000000001', 'https://www.tiktok.com/@maydichoi/video/7400000000000000001', 'Bàn sát cửa sổ, cà phê muối ít ngọt', '2026-10-15', true, 'published'),
  ('bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '22222222-2222-2222-2222-222222222222', '7400000000000000002', 'https://www.tiktok.com/@anghequa/video/7400000000000000002', 'Lối vào giàn cây dễ nhận diện mặt tiền', '2026-11-02', true, 'published'),
  -- Hiên Nắng Sân Gạch: 1 video
  ('bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2', '11111111-1111-1111-1111-111111111111', '7400000000000000003', 'https://www.tiktok.com/@maydichoi/video/7400000000000000003', 'Khoảng sân gạch ngoài trời rộng', '2026-11-10', true, 'published'),
  -- Cơm Tre Lê Lợi: 2 video từ CÙNG 1 reviewer (video_count=2, reviewer_count=1)
  ('bbbbbbb3-bbbb-bbbb-bbbb-bbbbbbbbbbb3', '11111111-1111-1111-1111-111111111111', '7400000000000000004', 'https://www.tiktok.com/@maydichoi/video/7400000000000000004', 'Cơm sườn nướng trưa văn phòng', '2026-10-20', true, 'published'),
  ('bbbbbbb3-bbbb-bbbb-bbbb-bbbbbbbbbbb3', '11111111-1111-1111-1111-111111111111', '7400000000000000005', 'https://www.tiktok.com/@maydichoi/video/7400000000000000005', 'Quay lại thử canh chua cá lóc', '2026-11-18', true, 'published'),
  -- Ốc Đêm, Góc Nhỏ, Bún Bò Cũ: mỗi nơi 1 video
  ('bbbbbbb4-bbbb-bbbb-bbbb-bbbbbbbbbbb4', '22222222-2222-2222-2222-222222222222', '7400000000000000006', 'https://www.tiktok.com/@anghequa/video/7400000000000000006', 'Ốc hương sốt trứng muối mở khuya', '2026-11-25', true, 'published'),
  ('bbbbbbb5-bbbb-bbbb-bbbb-bbbbbbbbbbb5', '11111111-1111-1111-1111-111111111111', '7400000000000000007', 'https://www.tiktok.com/@maydichoi/video/7400000000000000007', 'Quán nhỏ đầu hẻm yên tĩnh', '2026-12-01', true, 'published'),
  ('bbbbbbb6-bbbb-bbbb-bbbb-bbbbbbbbbbb6', '22222222-2222-2222-2222-222222222222', '7400000000000000008', 'https://www.tiktok.com/@anghequa/video/7400000000000000008', 'Bún bò buổi sáng Trần Hưng Đạo', '2026-09-12', false, 'published');

INSERT INTO collection_places (collection_id, place_id, position) VALUES
  ('aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 1),
  ('aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbb2', 2),
  ('aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'bbbbbbb5-bbbb-bbbb-bbbb-bbbbbbbbbbb5', 3),
  ('aaaaaaa2-aaaa-aaaa-aaaa-aaaaaaaaaaa2', 'bbbbbbb3-bbbb-bbbb-bbbb-bbbbbbbbbbb3', 1);
