CREATE TABLE "rehearsal_facilities" (
 "id" TEXT PRIMARY KEY, "name" VARCHAR(200) NOT NULL UNIQUE,
 "map_url" TEXT, "active" BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE "rehearsal_rooms" (
 "id" TEXT PRIMARY KEY, "facility_id" TEXT NOT NULL REFERENCES "rehearsal_facilities"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "name" VARCHAR(200) NOT NULL, "active" BOOLEAN NOT NULL DEFAULT true,
 UNIQUE("facility_id", "name")
);
ALTER TABLE "rehearsals" ADD COLUMN "room_id" TEXT REFERENCES "rehearsal_rooms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE "rehearsal_notice_settings" (
 "performance_id" BIGINT PRIMARY KEY REFERENCES "performances"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "enabled" BOOLEAN NOT NULL DEFAULT false, "target_id" VARCHAR(64)
);
CREATE TABLE "rehearsal_notice_deliveries" (
 "id" TEXT PRIMARY KEY, "performance_id" BIGINT NOT NULL REFERENCES "performances"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "day" VARCHAR(10) NOT NULL, "recipient" VARCHAR(64) NOT NULL, "text" TEXT NOT NULL,
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "sent_at" TIMESTAMP(3),
 UNIQUE("performance_id", "day")
);
-- Keep every rehearsal and its original display string; only add a room association.
CREATE TEMPORARY TABLE "venue_import" AS
SELECT id, location,
 COALESCE(parts[1], suffix[1], btrim(location)) AS facility,
 COALESCE(parts[2], suffix[2] || suffix[3], '部屋指定なし') AS room
FROM (
 SELECT id, location,
  regexp_match(btrim(location), '^(.*)[(（〈【]([^()（）〈〉【】]+)[)）〉】]$') AS parts,
  regexp_match(btrim(location), '^(.*(?:集会所|地域センター))(和室|洋室)([A-ZＡ-Ｚ0-9０-９]*)$') AS suffix
 FROM rehearsals WHERE btrim(location) <> ''
) parsed;
INSERT INTO rehearsal_facilities(id,name)
 SELECT (md5('facility:' || facility)::uuid)::text, facility FROM venue_import GROUP BY facility;
INSERT INTO rehearsal_rooms(id,facility_id,name)
 SELECT (md5('room:' || facility || ':' || room)::uuid)::text, (md5('facility:' || facility)::uuid)::text, room
 FROM venue_import GROUP BY facility,room;
UPDATE rehearsals r SET room_id=(md5('room:' || v.facility || ':' || v.room)::uuid)::text FROM venue_import v WHERE r.id=v.id;
DROP TABLE venue_import;
