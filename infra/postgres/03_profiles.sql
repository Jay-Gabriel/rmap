BEGIN;
CREATE TABLE accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL,
 subject text UNIQUE, admin boolean NOT NULL DEFAULT false
);
CREATE TABLE invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('reviewer','place')), target uuid NOT NULL,
 invited_by uuid NOT NULL REFERENCES accounts, expires timestamptz NOT NULL DEFAULT now()+interval '7 days',
 accepted timestamptz
);
CREATE TABLE grants (
 actor uuid REFERENCES accounts, kind text CHECK(kind IN ('reviewer','place')), target uuid,
 PRIMARY KEY(actor,kind,target)
);
CREATE TABLE sessions (
 token text PRIMARY KEY, actor uuid NOT NULL REFERENCES accounts, expires timestamptz NOT NULL
);
CREATE TABLE assets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor uuid NOT NULL REFERENCES accounts,
 source text NOT NULL, created_at timestamptz DEFAULT now(), published boolean DEFAULT false
);
ALTER TABLE reviewers ADD bio text, ADD avatar uuid REFERENCES assets, ADD cover uuid REFERENCES assets,
 ADD verified boolean DEFAULT false, ADD featured uuid REFERENCES places;
ALTER TABLE collections ADD cover uuid REFERENCES assets, ADD removed boolean DEFAULT false;
ALTER TABLE places ADD cover uuid REFERENCES assets, ADD shop_verified boolean DEFAULT false;
CREATE TABLE revisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor uuid NOT NULL REFERENCES accounts,
 kind text NOT NULL CHECK(kind IN ('reviewer','collection','video','place')),
 scope uuid NOT NULL, target uuid NOT NULL, original jsonb, body jsonb NOT NULL,
 operation text CHECK(operation IN ('save','remove')) NOT NULL,
 status text NOT NULL CHECK(status IN ('draft','pending','approved','rejected')),
 reason text, decided_by uuid REFERENCES accounts, decided_at timestamptz,
 submitted timestamptz DEFAULT now(), parent uuid REFERENCES revisions,
 CHECK(actor<>decided_by)
);
CREATE UNIQUE INDEX pending_change ON revisions(kind,target) WHERE status='pending';
CREATE UNIQUE INDEX one_retry ON revisions(parent) WHERE parent IS NOT NULL;
CREATE VIEW live_clips AS
 SELECT v.* FROM video_cards v JOIN reviewers r ON r.id=v.reviewer_id
 WHERE r.status='published' AND v.status='published' AND v.verified_by_author
 AND v.tiktok_url ~ '^https://(www[.])?tiktok[.]com/@[A-Za-z0-9_.]+/video/[0-9]+$'
 AND split_part(v.tiktok_url,'/video/',2)=v.video_key;
DROP VIEW public_places_summary;
CREATE VIEW public_places_summary AS
 SELECT p.*,count(v.id)::int video_count,count(DISTINCT v.reviewer_id)::int reviewer_count
 FROM places p JOIN live_clips v ON v.place_id=p.id
 WHERE p.status='published' AND p.verified_at IS NOT NULL AND p.verified_by IS NOT NULL
 AND btrim(p.name)<>'' AND btrim(p.address)<>'' AND btrim(p.maps_query)<>''
 AND p.lat BETWEEN -90 AND 90 AND p.lng BETWEEN -180 AND 180
 GROUP BY p.id;
COMMIT;
