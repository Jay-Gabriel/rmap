BEGIN;
-- Do not expose existing menu URLs until they have been reviewed.
ALTER TABLE places ADD google_photos_url text, ADD branch_links_verified boolean NOT NULL DEFAULT false;
DROP VIEW public_places_summary;
CREATE VIEW public_places_summary AS
 SELECT p.*,count(v.id)::int video_count,count(DISTINCT v.reviewer_id)::int reviewer_count
 FROM places p JOIN live_clips v ON v.place_id=p.id
 WHERE p.status='published' AND p.verified_at IS NOT NULL AND p.verified_by IS NOT NULL
 AND btrim(p.name)<>'' AND btrim(p.address)<>'' AND btrim(p.maps_query)<>''
 AND p.lat BETWEEN -90 AND 90 AND p.lng BETWEEN -180 AND 180
 GROUP BY p.id;
COMMIT;
