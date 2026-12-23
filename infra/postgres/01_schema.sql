CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Reviewers
CREATE TABLE reviewers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tiktok_handle TEXT NOT NULL,
  area TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Bộ sưu tập của reviewer
CREATE TABLE collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reviewer_id UUID NOT NULL REFERENCES reviewers(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (reviewer_id, slug)
);

-- 3. Hồ sơ từng chi nhánh quán (1 dòng = 1 chi nhánh thực tế)
CREATE TABLE places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  branch_label TEXT NOT NULL,
  aliases TEXT[] NOT NULL DEFAULT '{}',
  search_text TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('restaurant', 'cafe', 'fast_food')),
  area TEXT NOT NULL,
  raw_address TEXT NOT NULL,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  location GEOGRAPHY(Point, 4326) NOT NULL,
  coord_source TEXT NOT NULL DEFAULT 'manual',
  operating_status TEXT NOT NULL DEFAULT 'open' CHECK (operating_status IN ('open', 'temporarily_closed', 'permanently_closed')),
  maps_query TEXT NOT NULL,
  google_place_id TEXT,
  directions_enabled BOOLEAN NOT NULL DEFAULT true,
  opening_hours_json JSONB,
  menu_url TEXT,
  price_min_vnd INTEGER CHECK (price_min_vnd IS NULL OR price_min_vnd >= 0),
  price_max_vnd INTEGER CHECK (price_max_vnd IS NULL OR price_max_vnd >= 0),
  price_unit TEXT CHECK (price_unit IS NULL OR price_unit IN ('dish', 'drink', 'person')),
  price_type TEXT CHECK (price_type IS NULL OR price_type IN ('dine_in', 'delivery', 'promo')),
  price_valid_until DATE,
  featured_dishes TEXT[] NOT NULL DEFAULT '{}',
  cover_image_url TEXT,
  cover_image_source TEXT,
  summary_text TEXT,
  cuisine_tags TEXT[] NOT NULL DEFAULT '{}',
  purpose_tags TEXT[] NOT NULL DEFAULT '{}',
  amenities_json JSONB NOT NULL DEFAULT '{"car_parking":"unknown","air_conditioning":"unknown","kids_play_area":"unknown","pet_friendly":"unknown"}'::jsonb,
  shopeefood_shop_id TEXT,
  shopeefood_url TEXT,
  osm_type TEXT,
  osm_id BIGINT,
  verified_at TIMESTAMPTZ,
  verified_by TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (price_min_vnd IS NULL OR price_max_vnd IS NULL OR price_min_vnd <= price_max_vnd)
);

CREATE INDEX idx_places_location ON places USING GIST (location);
CREATE INDEX idx_places_status ON places (status);
CREATE UNIQUE INDEX idx_places_osm_unique ON places (osm_type, osm_id) WHERE osm_type IS NOT NULL AND osm_id IS NOT NULL;

-- 4. Liên kết bộ sưu tập <-> chi nhánh
CREATE TABLE collection_places (
  collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, place_id)
);

-- 5. Thẻ video review gốc
CREATE TABLE video_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES reviewers(id) ON DELETE CASCADE,
  video_key TEXT NOT NULL,
  tiktok_url TEXT NOT NULL,
  note TEXT,
  posted_at DATE NOT NULL,
  verified_by_author BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (place_id, video_key)
);

CREATE INDEX idx_video_cards_place_status ON video_cards (place_id, status);

-- 6. Báo sai (chống trùng theo request_id)
CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID UNIQUE NOT NULL,
  place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  card_id UUID REFERENCES video_cards(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (reason IN ('wrong_branch', 'closed', 'price_or_name_changed', 'broken_video', 'other')),
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Tracking hành vi (chỉ ghi khi có consent, không lưu GPS/PII)
CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL,
  test_group TEXT NOT NULL DEFAULT 'organic' CHECK (test_group IN ('guided', 'organic')),
  utm_source TEXT,
  entry_type TEXT,
  event_name TEXT NOT NULL,
  place_id UUID REFERENCES places(id) ON DELETE SET NULL,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Nháp AI tóm tắt & gợi ý nhãn (tách khỏi dữ liệu đã duyệt)
CREATE TABLE ai_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  source_url TEXT,
  source_text TEXT NOT NULL,
  draft_summary TEXT,
  draft_cuisine_tags TEXT[] NOT NULL DEFAULT '{}',
  draft_purpose_tags TEXT[] NOT NULL DEFAULT '{}',
  evidence_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  model_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Lịch sử thay đổi kiểm chứng
CREATE TABLE change_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  actor TEXT NOT NULL,
  before_json JSONB,
  after_json JSONB,
  reason TEXT,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- View công khai: tự đếm video_count, reviewer_count và chỉ trả quán còn >= 1 clip hợp lệ
CREATE VIEW public_places_summary AS
SELECT
  p.*,
  COUNT(vc.id)::INT AS video_count,
  COUNT(DISTINCT vc.reviewer_id)::INT AS reviewer_count
FROM places p
JOIN video_cards vc
  ON vc.place_id = p.id
  AND vc.status = 'published'
WHERE p.status = 'published'
GROUP BY p.id;
